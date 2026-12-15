"""The open fifth. Sampled chamber score for the locked 17 tableaux."""
import os, sys, re, json, math, argparse
import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
OUT = os.path.join(PROJ, 'out', 'audio')


def find_lib():
    """The Lemo-Opuscar library: $LIB, else the folder above the running .venv, else ~/lemo-opuscar"""
    cands = [os.environ.get('LIB')]
    p = os.path.dirname(os.path.abspath(sys.executable))
    for _ in range(4):
        cands.append(p); p = os.path.dirname(p)
    cands.append(os.path.join(os.path.expanduser('~'), 'lemo-opuscar'))
    for c in cands:
        if c and os.path.isfile(os.path.join(c, 'core', 'audio', 'sampler.py')): return os.path.abspath(c)
    sys.exit('score.py: cannot find the Lemo-Opuscar library; set LIB=<library folder>')


LIB = find_lib()
os.environ.setdefault('LEMO_FETCH', '0')          # never download: the CC0 packs vsco2ce and vcsl are already there
sys.path.insert(0, os.path.join(LIB, 'core', 'audio'))
import sampler as S                                # noqa: E402
from sfx import SR, add, lp, hp, bp, limit         # noqa: E402
from scipy.signal import sosfilt, butter           # noqa: E402


# ───────────────────────── the timeline (src/story.js is the single source of truth) ─────────────────────────
def load_story(path=os.path.join(PROJ, 'src', 'story.js')):
    """Parse DUR, T, VO, CUES and SHOTS out of story.js (plain JS literals) → dict"""
    src = open(path, encoding='utf-8').read()
    src = re.sub(r'//[^\n]*', '', src)

    def grab(name, o, c):
        i = src.index(f'export const {name}'); j = src.index(o, i); depth = 0
        for k in range(j, len(src)):
            if src[k] == o: depth += 1
            elif src[k] == c:
                depth -= 1
                if depth == 0: return src[j:k + 1]
        raise ValueError(name)

    def js(s):
        s = s.replace("'", '"')
        s = re.sub(r'([{,]\s*)([A-Za-z_]\w*)\s*:', r'\1"\2":', s)
        s = re.sub(r',\s*([}\]])', r'\1', s)
        return json.loads(s)
    return dict(DUR=float(re.search(r'export const DUR\s*=\s*([\d.]+)', src).group(1)),
                T=js(grab('T', '{', '}')), VO=js(grab('VO', '[', ']')), CUES=js(grab('CUES', '[', ']')),
                SHOTS=js(grab('SHOTS', '[', ']')))


# ───────────────────────── small DSP ─────────────────────────
def ramp_db(n, d0, d1):
    """gain curve from d0 dB to d1 dB over n samples (a crescendo on a held note)"""
    return (10 ** (np.linspace(d0, d1, n) / 20)).astype(np.float32)


def peaking(x, f0, gain_db, q=1.0):
    """RBJ peaking EQ (axis 0)"""
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f0 / SR; al = np.sin(w) / (2 * q)
    b = np.array([1 + al * A, -2 * np.cos(w), 1 - al * A]); a = np.array([1 + al / A, -2 * np.cos(w), 1 - al / A])
    sos = np.concatenate([b / a[0], a / a[0]])[None, :]
    return sosfilt(sos, x, axis=0)


def muted(x):
    """a stopped / muted horn colour: thin the low end, a nasal bump, a little brass buzz"""
    y = hp(x, 260, 2); y = peaking(y, 1500, 7, 1.4); y = peaking(y, 650, -3, 1.0); y = lp(y, 4200, 2)
    g = np.abs(y).max() + 1e-9
    return (np.tanh(y / g * 1.6) / np.tanh(1.6) * g).astype(np.float32)


def warp(x, semis):
    """tape-style pitch bend: read x at a rate 2**(semis/12) (semis: one value per output sample). x mono or (N,2)"""
    r = 2.0 ** (np.asarray(semis, float) / 12)
    pos = np.concatenate([[0.0], np.cumsum(r[:-1])])
    import soxr
    x2 = soxr.resample(x, SR, 2 * SR, quality='HQ')          # read from a 2x oversampled copy: linear reads stay clean
    grid = np.arange(len(x2)); out = []
    for c in range(x2.shape[1] if x2.ndim == 2 else 1):
        col = x2[:, c] if x2.ndim == 2 else x2
        out.append(np.interp(np.minimum(pos * 2, len(x2) - 1), grid, col))
    y = np.stack(out, 1) if x2.ndim == 2 else out[0]
    return y.astype(np.float32)


def raw_sample(inst, name_rx):
    """one specific recording of an instrument (e.g. the 4-second cymbal crescendo), mono 48 kHz, level as hit()"""
    import soxr
    I = S.load(inst)
    z = next(z for z in I.zones if re.search(name_rx, os.path.basename(z['f'])))
    x, sr = sf.read(os.path.join(S.ROOT, z['f']), dtype='float32', always_2d=True)
    x = x.mean(1)[z['on']:]
    if sr != SR: x = soxr.resample(x, sr, SR, quality='HQ').astype(np.float32)
    return x * np.float32(I.vgain.get(z.get('var'), 1.0) if I.kind == 'hit' else I.gain)


def peak_time(x, win=.05):
    w = int(win * SR); e = np.convolve(x.astype(np.float64) ** 2, np.ones(w) / w, 'same'); return int(np.argmax(e)) / SR


# ───────────────────────── the score as events per bus ─────────────────────────
class Score:
    def __init__(s, dur):
        s.dur = dur; s.ev = {}; s.custom = {}; s.count = 0

    def n(s, bus, t, inst, pitch, dur, vel, pan=0.0, gain=1.0, attack=None, release=None, cresc=None, fx=None, var=None):
        """one note on a bus. cresc=(dB at start, dB at end) shapes a held note; fx(x)→x processes it on its own"""
        e = dict(t=float(t), inst=inst, pitch=pitch, dur=float(dur), vel=float(np.clip(vel, .01, 1)), pan=float(pan), gain=float(gain))
        if attack: e['attack'] = float(attack)
        if release is not None: e['release'] = float(release)
        if var: e['var'] = var
        s.count += 1
        if cresc or fx:
            e['cresc'], e['fx'] = cresc, fx; s.custom.setdefault(bus, []).append(e)
        else:
            s.ev.setdefault(bus, []).append(e)

    def hit(s, bus, t, inst, var, vel, pan=0.0, gain=1.0, dur=None):
        s.n(bus, t, inst, var, dur or 0, vel, pan, gain)
        s.ev[bus][-1]['dur'] = dur                      # unpitched: pitch = variant, dur = optional cut

    def clip(s, bus, t, x, gain=1.0, pan=0.0):
        """a prepared mono clip (a whole recording, a processed note)"""
        s.custom.setdefault(bus, []).append(dict(t=float(t), clip=x, gain=gain, pan=pan)); s.count += 1

    def render(s, extra=6.0):
        n = int(round((s.dur + extra) * SR)); out = {}
        for bus in sorted(set(s.ev) | set(s.custom)):
            evs = sorted(s.ev.get(bus, []), key=lambda e: e['t'])
            buf = S.render(evs, dur=s.dur + extra, master=False) if evs else np.zeros((n, 2), np.float32)
            buf = buf[:n] if len(buf) >= n else np.pad(buf, ((0, n - len(buf)), (0, 0)))
            for e in s.custom.get(bus, []):
                if 'clip' in e:
                    x = e['clip']
                else:
                    kw = {k: e[k] for k in ('attack', 'release') if k in e}
                    x = S.note(e['inst'], e['pitch'], e['dur'], e['vel'], var=e.get('var'), **kw)
                    if e.get('cresc'): x = x * ramp_db(len(x), *e['cresc'])
                    if e.get('fx'): x = e['fx'](x)
                add(buf, x, e['t'], e['gain'], e['pan'])
            out[bus] = buf
        return out


# deterministic humanising
_hum = np.random.default_rng(1213)
def jit(ms=8): return float(_hum.uniform(-ms, ms) / 1000)
def vj(a=.04): return float(_hum.uniform(-a, a))


def timp(sc, bus, t, pitch, dur, vel, pan=0.0, release=.8):
    """a timpani stroke at a controlled level: the five recorded drums and their layers differ by up to 20 dB,
    so the layer is picked by touch (soft / hard) and the stroke is scaled to a peak of -32 + 26*vel dBFS"""
    db = -32 + 26 * vel
    sc.n(bus, t, 'timpani', pitch, dur, .45 if vel < .62 else .9, pan, release=release,
         fx=lambda x, db=db: x * np.float32(10 ** (db / 20) / (np.abs(x).max() + 1e-9)))


def compose(TL):
    sc = Score(TL['DUR'])
    # A rising fifth, a step down, then a sixth. The last return withholds the sixth.
    phrases = [
        (1.65, 5, [50,57,64,66], [62,69,67,71], .36),
        (6.65, 5, [47,54,62,66], [69,66,64,62], .41),
        (11.65,6,[43,55,59,62], [55,62,61,64], .49),
        (17.65,6,[45,52,59,61], [64,69,66,64], .34),
        (23.65,5,[50,57,62,66], [62,69,67,71], .53),
        (28.65,3,[46,53,61,65], [62,65,64], .35),
        (33.6, 5,[38,53,57,63], [50,57,56,53], .32),
        (38.6, 5,[37,52,55,62], [49,55,53,52], .4),
        (43.6, 2.65,[36,51,54,59], [48,54], .39),
        (49,3.6,[38,53,57,64], [50,57,55], .43),
        (52.6,3,[46,53,58,62], [58,65,64,67], .56),
        (55.6,3,[45,52,58,61], [64,67,65,61], .64),
        (58.6,3,[43,50,58,64], [62,69,67,70], .7),
        (61.6,1.85,[38,53,57,62], [65,62], .79),
        (68.65,4,[38,50,57,64], [62,69], .24),
        (72.65,5,[46,53,60,64], [67,65,62], .27),
        (77.65,3.8,[45,52,57,63], [64,63], .22),
        (81.65,5.4,[38,50,57,65], [50,57,55], .3),
        (88,4.65,[38,52,57,62], [62,69,67], .31),
    ]
    for t,d,ch,mel,v in phrases:
        battle = 49 <= t < 65
        for i,(inst,pitch) in enumerate(zip(['cellos','violas','violins','violins'],ch)):
            sc.n('strings',t+i*.045,inst,pitch,d-.2,v*(1-.11*i),.33-.23*i,
                 attack=min(d*.35,.82),release=.68,cresc=(-5,1 if battle else -2))
        lead = 'horn' if battle or t in (11.65,23.65) else 'cellos' if 30<t<49 or t==81.65 else 'harp'
        step=d/(len(mel)+1)
        for i,pitch in enumerate(mel):
            sc.n('brass' if lead=='horn' else 'winds',t+step*[.18,1.66,2.42,3.32][i]+jit(),
                 lead,pitch,step*(1.42 if i in (0,len(mel)-1) else .72),v+.04+vj(),-.16,release=.54)
        if t<29 or t>68:
            for j,k in enumerate([0,1,3,2,1,2,3] if t<29 else [0,1,2]):
                sc.n('harp',t+d*(j+.4)/8+jit(),'harp',ch[k]+12,1.6,v*.73+vj(),.38)
        if 33<t<46 or battle:
            for j in range(int(d*2)):
                if j%6 in (0,3,5) or battle:
                    sc.n('ostinato',t+.5*j+jit(),'contrabass_pizz',ch[0]+(7 if j%3 else 0),.39,v*.88,.21)
        if battle:
            timp(sc,'perc',t+.06,'D3',1,v*.83)
            sc.n('organ',t,'organ',ch[1],d,v,-.25,attack=.55)
    sc.n('bend',31.6,'horn',57,1.6,.45,.16)
    for t,p,v in [(8.61,69,.28),(21.6,76,.14),(32.4,63,.18),(62.2,62,.48),(79.15,69,.13),(90.4,64,.21)]:
        sc.n('bells',t,'tubular_bells',p,3,v,-.38,release=1.4)
    timp(sc,'perc',62.2,'D3',1.8,.79)
    return sc, phrases


BUS = {   # bus: (gain dB, reverb size, reverb mix, damp)
    'strings':   (0.0, .55, .24, .45),
    'ostinato':  (1.0, .5, .2, .5),
    'brass':     (-2.0, .6, .25, .5),
    'horn_solo': (4.0, .62, .28, .5),
    'mute':      (-6.0, .55, .26, .5),
    'trumpet':   (1.5, .62, .26, .5),
    'organ':     (-5.0, .85, .32, .4),
    'bend':      (-5.0, .85, .3, .4),
    'harp':      (-2.0, .66, .3, .4),
    'bells':     (4.0, .82, .4, .35),
    'harmonics': (5.0, .75, .4, .35),
    'perc':      (1.0, .6, .2, .5),
    'winds':     (0.0, .66, .3, .45),
}


def gate_curve(N, TL):
    """the score's silences: nothing before A, nothing from E to F, digital zero from G_cut to H, gone by ~94.0"""
    C = {c['id']: c['t'] for c in TL['CUES']}
    t = np.arange(N) / SR; g = np.ones(N, np.float32)
    def off(a, b, fin=.01, fout=.01):            # zero on [a, b), short fades outside it
        g[(t >= a) & (t < b)] = 0
        m = (t >= a - fout) & (t < a); g[m] *= ((a - t[m]) / fout)
        m = (t >= b) & (t < b + fin); g[m] *= ((t[m] - b) / fin)
    off(0, C['A_dawn'] - .05)
    off(C['E_silence'], C['F_rebellion'], fout=.06)
    off(C['G_cut'], C['H_ages'] - .02, fout=.012)
    end = 94.0
    m = t >= end - .8; g[m] *= np.clip((end - t[m]) / .8, 0, 1) ** 2
    return g


def build(stems=False):
    TL = load_story()
    S.seed(1213)
    sc, built = compose(TL)
    print(f'score: {sc.count} notes; rendering…', flush=True)
    buses = sc.render()
    N = int(round(TL['DUR'] * SR))
    C = {c['id']: c['t'] for c in TL['CUES']}
    # the bend: the anthem's home chord sags a semitone, from C_bend + 0.3 s over 0.55 s (cosine)
    b = buses['bend']; t = np.arange(len(b)) / SR
    a0, a1 = C['C_bend'] + .3, C['C_bend'] + .85
    semis = -0.5 * (1 - np.cos(np.pi * np.clip((t - a0) / (a1 - a0), 0, 1)))
    i0 = int((C['C_bend'] - .05) * SR)
    seg = warp(b[i0:], semis[i0:]); b = b.copy(); b[i0:i0 + len(seg)] = seg[:len(b) - i0]
    fade = np.clip(1 - (t - (C['C_bend'] + 1.0)) / (C['D_waning'] - C['C_bend'] - 1.05), 0, 1) ** 1.5
    buses['bend'] = (b * fade[:, None]).astype(np.float32)
    out = np.zeros((N, 2), np.float32); wet = {}
    for name, x in buses.items():
        gdb, size, mix, damp = BUS[name]
        y = S.room(x, size=size, mix=mix, predelay=.02, damp=damp)[:N] * np.float32(10 ** (gdb / 20))
        y = hp(y, 32, 2).astype(np.float32)          # nothing useful below 32 Hz
        wet[name] = y; out += y
    g = gate_curve(N, TL)
    out *= g[:, None]
    for k in wet: wet[k] *= g[:, None]
    pk = np.abs(out).max(); norm = .89 / pk         # peak about -1 dBFS (the climax)
    out *= norm
    os.makedirs(OUT, exist_ok=True)
    sf.write(os.path.join(OUT, 'score.wav'), out.astype(np.float32), SR, subtype='FLOAT')
    if stems:
        os.makedirs(os.path.join(OUT, 'stems'), exist_ok=True)
        for k, y in wet.items(): sf.write(os.path.join(OUT, 'stems', f'score_{k}.flac'), np.clip(y * norm, -1, 1), SR, subtype='PCM_24')
    names = sorted({e['inst'] for evs in list(sc.ev.values()) + list(sc.custom.values()) for e in evs if 'inst' in e})
    info = dict(dur=TL['DUR'], sr=SR, notes=sc.count, grid='free phrases [start, length, harmony, melody, touch]', sections=built,
                instruments={n: S.lib_of(n) + '/' + (S.REG[n]['src'][0] if isinstance(S.REG[n]['src'], tuple) else S.REG[n]['src']).split('/', 1)[1] for n in names},
                credits=S.credits(names), bus_db={k: round(float(20 * np.log10(np.sqrt((v ** 2).mean()) * norm + 1e-12)), 1) for k, v in wet.items()})
    json.dump(info, open(os.path.join(OUT, 'score.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    r = lambda a, b_: 20 * np.log10(np.sqrt((out[int(a * SR):int(b_ * SR)] ** 2).mean()) + 1e-12)
    print('score.wav', f'{TL["DUR"]} s', 'peak', round(20 * np.log10(np.abs(out).max()), 2), 'dBFS')
    for nm, a, b_ in [('A', C['A_dawn'], C['B_order']), ('B', C['B_order'], C['C_crown']), ('C', C['C_crown'], C['D_waning']),
                      ('D', C['D_waning'], C['E_silence']), ('E', C['E_silence'], C['F_rebellion']), ('F', C['F_rebellion'], C['G_fall']),
                      ('G', C['G_fall'], C['G_cut']), ('cut', C['G_cut'], C['H_ages']), ('H', C['H_ages'], C['I_awaken']), ('I', C['I_awaken'], TL['DUR'])]:
        print(f'  {nm:4s} {a:5.1f}–{b_:5.1f}  {r(a, b_):6.1f} dBFS RMS')
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--stems', action='store_true', help='also write out/audio/stems/score_<bus>.flac')
    build(ap.parse_args().stems)
