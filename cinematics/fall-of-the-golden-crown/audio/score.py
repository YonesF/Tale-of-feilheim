"""The Fall of the Golden Crown: the original dark-fantasy chamber score, played on CC0 sampled instruments
(VSCO 2 CE and VCSL, through the library's core/audio/sampler.py). Nothing is downloaded (LEMO_FETCH=0).

Run (from anywhere):  <LIB>/.venv/bin/python audio/score.py [--stems]
Writes:  out/audio/score.wav   48 kHz stereo float32, exactly DUR seconds (story.js), peak about -1 dBFS
         out/audio/score.json  the cue map as built (sections, harmony, instruments, motifs, note count)
         out/audio/stems/score_<bus>.flac  with --stems (one per instrument group, same gain as in score.wav)

The timeline is read from src/story.js (DUR, T, CUES, SHOTS), so the cues land where the picture is cut.
A 60 bpm grid (one beat = 1 s, bars of 4 from the A cue at 1.6 s) carries the music to the fall; free time after.

Cue map (TREATMENT.md §8, timed by story.js):
  A  Dawn       1.6   C major colour, F–G–Am (the game's peaceful harmony): harp sweep and arpeggios, string pad,
                      tubular bells, a horn swell on the cut to the gate
  B  Order     11.6   the Oath motif on solo horn (G–C rising fourth, D–E–F three steps up, a G–F–E–F turn),
                      Am–C–F–G, a soft timpani roll, the harp rising as the gauntlet opens
  C  Crown     23.6   the royal anthem harmony D–A–Bm–G on organ and brass, the Crown line on trumpet (slow, falling);
     C_bend    31.6   the home chord sags a semitone (organ and brass), the strings hold D: a cluster on "shadow",
                      a low string swell and a violin cluster on the crimson glint
  D  Waning    33.6   the tension harmony Dm–Bb–Gm–A: low string ostinato in eighths, a muted horn, a detuned bell;
                      cut off unresolved on A
  E  Silence   46.6   nothing until 49.0
  F  Rebellion 49.0   D minor: a low D pedal, timpani eighths turning to sixteenths, the Oath motif in D minor on
                      low brass, rising strings, two brass stabs on the clashes
  G  Fall      58.6   full density, a chord a beat (Dm–Bb–Gm–A), the climax on Bb (deceptive) at 62.2 with tam-tam,
                      bass drum and a cymbal crescendo; decay to a pianissimo Dm; cut to digital zero at 65.6
  H  Ages      68.6   one bell on G, a drone on C (organ pedal, cellos, violas), soft organ F/C – Fm/C – open C–G;
                      the last bell as Feilheim stands
  I  Awakening 81.6   harp harmonics, a bowed-vibraphone halo, the Oath motif on solo flute broken on its fourth note
                      (E, ~88.6), a soft C chord at 90.4, nothing after ~94.0
"""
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


# ───────────────────────── harmony ─────────────────────────
PAD = {   # cellos, violas, violins II, violins I (the golden age)
    'F': ('F2', 'C4', 'F4', 'A4'), 'G': ('G2', 'B3', 'D4', 'G4'), 'Am': ('A2', 'C4', 'E4', 'A4'), 'C': ('C3', 'C4', 'E4', 'G4')}
ARP = {   # harp, triplet quavers: up seven, down five = one bar
    'F': ['F3', 'A3', 'C4', 'F4', 'A4', 'C5', 'F5', 'C5', 'A4', 'F4', 'C4', 'A3'],
    'G': ['G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5', 'D5', 'B4', 'G4', 'D4', 'B3'],
    'Am': ['A3', 'C4', 'E4', 'A4', 'C5', 'E5', 'A5', 'E5', 'C5', 'A4', 'E4', 'C4'],
    'C': ['C4', 'E4', 'G4', 'C5', 'E5', 'G5', 'C6', 'G5', 'E5', 'C5', 'G4', 'E4']}
HARP_BASS = {'F': 'F2', 'G': 'G2', 'Am': 'A2', 'C': 'C3'}


def pad(sc, t, dur, ch, vel, att=.9, rel=.9, bus='strings'):
    b, va, v2, v1 = PAD[ch]
    sc.n(bus, t + jit(5), 'cellos', b, dur, vel, .3, attack=att, release=rel)
    sc.n(bus, t + jit(5), 'violas', va, dur, vel * .92, .12, attack=att, release=rel)
    sc.n(bus, t + jit(5), 'violins', v2, dur, vel * .9, -.2, attack=att, release=rel)
    sc.n(bus, t + jit(5), 'violins', v1, dur, vel * .9, -.38, attack=att, release=rel)


def harp_bar(sc, t0, t1, ch, vel, step=1 / 3, pan=-.42):
    seq = ARP[ch]; k = 0; t = t0
    while t < t1 - 1e-6:
        i = k % len(seq); u = i / (len(seq) - 1)
        v = vel * (.82 + .28 * math.sin(math.pi * min(1, i / 6)))
        sc.n('harp', t + jit(7), 'harp', seq[i], 1.8, v + vj(.03), pan + .3 * (u - .5))
        t += step; k += 1


def timp(sc, bus, t, pitch, dur, vel, pan=0.0, release=.8):
    """a timpani stroke at a controlled level: the five recorded drums and their layers differ by up to 20 dB,
    so the layer is picked by touch (soft / hard) and the stroke is scaled to a peak of -32 + 26*vel dBFS"""
    db = -32 + 26 * vel
    sc.n(bus, t, 'timpani', pitch, dur, .45 if vel < .62 else .9, pan, release=release,
         fx=lambda x, db=db: x * np.float32(10 ** (db / 20) / (np.abs(x).max() + 1e-9)))


def roll(sc, bus, t0, t1, pitch, v0, v1, rate=13.0, pan=0.0):
    """a timpani roll: single strokes, alternating hands, crescendo v0→v1"""
    n = max(2, int((t1 - t0) * rate))
    for i in range(n):
        u = i / (n - 1); t = t0 + (t1 - t0) * i / n
        timp(sc, bus, t + jit(4), pitch, .45, (v0 + (v1 - v0) * u ** 1.4) * (1 - .06 * (i % 2)), pan + .05 * (1 - 2 * (i % 2)), release=.9)


# ───────────────────────── the sections ─────────────────────────
def compose(TL):
    C = {c['id']: c['t'] for c in TL['CUES']}; T = TL['T']; DUR = TL['DUR']
    SH = {s[2]: (s[0], s[1]) for s in TL['SHOTS']}
    A, B, Cc, Cb, D = C['A_dawn'], C['B_order'], C['C_crown'], C['C_bend'], C['D_waning']
    E, F, G, Gx, Gcut = C['E_silence'], C['F_rebellion'], C['G_fall'], C['G_climax'], C['G_cut']
    H, I, It = C['H_ages'], C['I_awaken'], C['I_title']
    beat = lambda k: A + k                     # the 60 bpm grid from the A cue
    grid_after = lambda t: A + math.ceil(t - A - 1e-6)
    sc = Score(DUR)
    built = []                                 # the cue map as built (for score.json / the README)

    # —— A · Dawn ——————————————————————————————————————————————————————————
    # the gold line opens: a harp sweep up an F-major chord, the string pad breathes in
    for i, p in enumerate(['F2', 'A2', 'C3', 'F3', 'A3', 'C4', 'F4', 'A4', 'C5', 'F5', 'A5']):
        sc.n('harp', A + .02 + i * .07, 'harp', p, 2.4, .26 + .03 * i, -.55 + .09 * i)
    bars = [(beat(0), 'F'), (beat(4), 'G'), (beat(8), 'Am'), (beat(12), 'C'), (beat(16), 'F'), (beat(20), 'G')]
    for k, (t, ch) in enumerate(bars):
        t1 = bars[k + 1][0] if k + 1 < len(bars) else Cc
        vel = [.32, .35, .36, .36, .35, .4][k]
        pad(sc, t, t1 - t + .35, ch, vel, att=1.3 if k == 0 else .9)
        sc.n('harp', t + .01, 'harp', HARP_BASS[ch], 3.6, .42, -.45)
    harp_bar(sc, beat(1), beat(4), 'F', .40)                    # arpeggios under l01
    harp_bar(sc, beat(4), beat(8), 'G', .42)
    harp_bar(sc, beat(8), B, 'Am', .36)
    sc.n('bells', beat(4) + .02, 'tubular_bells', 'D5', 6.0, .36, .3, release=3)
    # the cut to the gate: a horn swell into the title
    gate0 = SH['gate'][0]
    for p, pn in [('G3', -.25), ('D4', -.15), ('B3', -.2)]:
        sc.n('brass', gate0, 'horn', p, beat(8) - gate0 + .1, .5, pn, attack=.75, cresc=(-6, 0))
    for p, pn in [('A3', -.25), ('E4', -.15), ('C4', -.2)]:
        sc.n('brass', beat(8), 'horn', p, B - beat(8) - .35, .5, pn, release=.7)
    built.append(dict(id='A_dawn', t=A, harmony='F | G | Am (C major colour)', instruments='harp (sweep, triplet arpeggios), violins, violas, cellos (pad), tubular bells, horns (swell on the cut to the gate)'))

    # —— B · Order: the Oath motif ——————————————————————————————————————————
    OATH = [(0.0, 'G3', .5, .56), (.5, 'C4', 1.5, .64), (2.0, 'D4', 1.0, .6), (3.0, 'E4', 1.0, .62), (4.0, 'F4', 1.0, .65),
            (5.0, 'G4', .25, .62), (5.25, 'F4', .25, .56), (5.5, 'E4', .25, .56), (5.75, 'F4', 2.3, .58)]
    for dt, p, d, v in OATH:
        sc.n('horn_solo', B + dt, 'horn', p, d + .06, v, -.12, release=.6 if d > 1 else .3)
    # the harp walks quietly in quavers under the horn
    for t0, t1, ch, pat in [(B, beat(12), 'Am', ['A3', 'E4', 'C5', 'E4']), (beat(12), beat(16), 'C', ['C4', 'G4', 'E5', 'G4']),
                            (beat(16), beat(20), 'F', ['F3', 'C4', 'A4', 'C4'])]:
        k = 0; t = t0
        while t < t1 - 1e-6:
            sc.n('harp', t + jit(6), 'harp', pat[k % 4], 1.4, .3 + (.05 if k % 4 == 0 else 0) + vj(.02), -.4 + .1 * (k % 4)); t += .5; k += 1
    sc.n('bells', beat(12) + .02, 'tubular_bells', 'G4', 6.0, .4, .32, release=3)
    roll(sc, 'perc', beat(15), beat(16), 'C3', .12, .42)
    timp(sc, 'perc', beat(16), 'F2', 1.5, .42, 0)
    # the gauntlet opens for the blossom: the harp rises, a glint of glockenspiel
    ho = T['handOpen']
    for i, p in enumerate(['G3', 'B3', 'D4', 'G4', 'B4', 'D5', 'G5']):
        sc.n('harp', ho + i * .1, 'harp', p, 2.2, .34 + .03 * i, -.5 + .12 * i)
    sc.n('bells', ho + .75, 'glockenspiel', 'D6', 1.5, .22, .35); sc.n('bells', ho + .98, 'glockenspiel', 'G6', 1.5, .2, .4)
    # the court's footsteps (J-cut) are foley; the music crescendos into the anthem
    roll(sc, 'perc', Cc - 1.0, Cc - .02, 'D3', .1, .5)
    built.append(dict(id='B_order', t=B, harmony='Am | C | F | G', instruments='horn solo (the Oath motif), harp quavers, string pad, tubular bell, timpani roll, harp + glockenspiel on the open hand',
                      motif='Oath: G3–C4 (rising fourth), D4–E4–F4 (three steps up), G4–F4–E4–F4 (a turn), held F4'))

    # —— C · Crown: the royal anthem ————————————————————————————————————————
    ORG = {'D': ['D3', 'A3', 'D4', 'F#4'], 'A': ['C#3', 'A3', 'C#4', 'E4'], 'Bm': ['B2', 'B3', 'D4', 'F#4'], 'G': ['B2', 'G3', 'B3', 'D4']}
    PED = {'D': 'D2', 'A': 'A1', 'Bm': 'B1', 'G': 'G1'}
    HRN = {'D': ['A3', 'D4', 'F#4'], 'A': ['A3', 'C#4', 'E4'], 'Bm': ['B3', 'D4', 'F#4'], 'G': ['B3', 'D4', 'G4']}
    TBN = {'D': ['D3', 'A3'], 'A': ['C#3', 'A3'], 'Bm': ['D3', 'B3'], 'G': ['D3', 'B3']}
    STR = {'D': ('D3', 'A3', 'F#4', 'D5'), 'A': ('C#3', 'A3', 'E4', 'C#5'), 'Bm': ('B2', 'B3', 'F#4', 'D5'), 'G': ('G2', 'B3', 'G4', 'D5')}
    crown = [('D', Cc), ('A', Cc + 2), ('Bm', Cc + 4), ('G', Cc + 6)]
    for ch, t in crown:
        d = 2.08
        for i, p in enumerate(ORG[ch]): sc.n('organ', t, 'organ', p, d, .5, -.3 + .2 * i, attack=.05, release=.5)
        sc.n('organ', t, 'organ_pedal', PED[ch], d, .55, 0, release=.6)
        for i, p in enumerate(HRN[ch]): sc.n('brass', t + jit(6), 'horn', p, d, .56, -.3 + .1 * i, release=.4)
        for i, p in enumerate(TBN[ch]): sc.n('brass', t + jit(6), 'trombone', p, d, .5, .25 + .08 * i, release=.4)
        sc.n('brass', t, 'tuba', PED[ch], d, .5, .35, release=.45)
        b, va, v2, v1 = STR[ch]
        for inst, p, pn, v in [('cellos', b, .3, .46), ('violas', va, .12, .4), ('violins', v2, -.2, .38), ('violins', v1, -.38, .42)]:
            sc.n('strings', t + jit(6), inst, p, d, v, pn, attack=.12, release=.5)
    CROWN_TUNE = [(0, 'D5', 1.0, .6), (1, 'F#5', .5, .64), (1.5, 'E5', .5, .58), (2, 'E5', 1.5, .62), (3.5, 'C#5', .5, .56),
                  (4, 'D5', 1.0, .6), (5, 'B4', 1.0, .56), (6, 'B4', .75, .58), (6.75, 'A4', .25, .54), (7, 'G4', 1.0, .56)]
    for dt, p, d, v in CROWN_TUNE:
        sc.n('trumpet', Cc + dt, 'trumpet', p, d + .04, v, .18, release=.35)
    timp(sc, 'perc', Cc, 'D3', 1.8, .62, 0); timp(sc, 'perc', Cc + 2, 'A2', 1.5, .45, 0)
    timp(sc, 'perc', Cc + 4, 'D3', 1.5, .45, 0)
    roll(sc, 'perc', Cb - 1.0, Cb - .02, 'A2', .15, .5)
    # the bend: home on D, and the whole anthem (organ + brass) sags a semitone; the strings hold their D
    d = D - Cb + .15
    for i, p in enumerate(ORG['D']): sc.n('bend', Cb, 'organ', p, d, .5, -.3 + .2 * i, release=.3)
    sc.n('bend', Cb, 'organ_pedal', 'D2', d, .55, 0, release=.3)
    for i, p in enumerate(HRN['D']): sc.n('bend', Cb, 'horn', p, d, .58, -.3 + .1 * i, release=.3)
    for i, p in enumerate(TBN['D']): sc.n('bend', Cb, 'trombone', p, d, .52, .25 + .08 * i, release=.3)
    sc.n('bend', Cb, 'tuba', 'D2', d, .5, .35, release=.3)
    sc.n('bend', Cb, 'trumpet', 'A4', d, .6, .18, release=.3)
    timp(sc, 'perc', Cb, 'D3', 2.0, .58, 0)
    for inst, p, pn, v in [('cellos', 'D3', .3, .5), ('violas', 'A3', .12, .46), ('violins', 'D5', -.38, .5)]:
        sc.n('strings', Cb, inst, p, D - Cb + .1, v, pn, attack=.1, release=.25)
    # on "shadow" / the eye: a low string swell and a violin cluster (C#6 D6 Eb6) flaring on the glint
    ec = T['eyeCut']
    for inst, p, pn in [('contrabass', 'D2', .4), ('cellos', 'D#2', .3), ('cellos', 'E2', .25)]:
        sc.n('strings', ec - .15, inst, p, D - ec + .2, .62, pn, attack=.45, release=.2, cresc=(-10, 0))
    for p, pn in [('C#6', -.45), ('D6', -.3), ('D#6', -.15)]:
        sc.n('strings', ec + .05, 'violins_trem', p, D - ec, .5, pn, attack=.3, release=.2, cresc=(-8, 0))
    built.append(dict(id='C_crown', t=Cc, harmony='D | A | Bm | G (2 beats each) | D bent a semitone at C_bend',
                      instruments='full organ + organ pedal, horns, trombones, tuba, trumpet (the Crown line), strings, timpani; C_bend: organ + brass sag to Db, strings hold D, low string swell + violin cluster C#6–D6–Eb6',
                      motif='Crown: D5 F#5 E5 | E5 C#5 | D5 B4 | B4 A4 G4 | A4 (bent to G#4)'))
    built.append(dict(id='C_bend', t=Cb, harmony='D → Db (whole anthem sags) against D in the strings', instruments='organ, brass (warped), strings'))

    # —— D · Waning: the tension harmony ————————————————————————————————————————
    WAN = [('Dm', D, 4), ('Bb', D + 4, 4), ('Gm', D + 8, 2), ('A', D + 10, E - (D + 10))]
    OST = {'Dm': ['D3', 'D3', 'F3', 'D3', 'A2', 'D3', 'F3', 'E3'], 'Bb': ['A#2', 'A#2', 'D3', 'A#2', 'F2', 'A#2', 'D3', 'C3'],
           'Gm': ['G2', 'G2', 'A#2', 'G2', 'D3', 'G2', 'A#2', 'A2'], 'A': ['A2', 'A2', 'C#3', 'A2', 'E3', 'A2', 'C#3', 'E3']}
    PIZ = {'Dm': ('D2', 'A1'), 'Bb': ('A#1', 'F2'), 'Gm': ('G1', 'D2'), 'A': ('A1', 'E2')}
    LOWPAD = {'Dm': ('D3', 'F3', 'A3'), 'Bb': ('D3', 'F3', 'A#3'), 'Gm': ('D3', 'G3', 'A#3'), 'A': ('C#3', 'E3', 'A3')}
    for ch, t0, L in WAN:
        n8 = int(round(L * 2))
        for k in range(n8):
            t = t0 + k * .5; u = (t - D) / (E - D)
            acc = .6 if k % 8 == 0 else (.5 if k % 2 == 0 else .4)
            sc.n('ostinato', t + jit(4), 'cellos_spic', OST[ch][k % 8], .3, acc + .12 * u + vj(.03), .28)
        for k in range(int(math.ceil(L / 2))):
            sc.n('ostinato', t0 + 2 * k + jit(3), 'contrabass_pizz', PIZ[ch][k % 2], .9, .55 + .1 * ((t0 - D) / (E - D)), .38)
        c1, c2, c3 = LOWPAD[ch]
        sc.n('strings', t0, 'cellos', c1, L + .3, .3, .3, attack=1.0, release=.6)
        sc.n('strings', t0, 'violas', c2, L + .3, .3, .1, attack=1.0, release=.6)
        sc.n('strings', t0, 'violas', c3, L + .3, .28, .0, attack=1.0, release=.6)
    MUTE_LINE = [(0, 'F4', 2.0), (2, 'E4', 2.0), (4, 'D4', 2.0), (6, 'F4', 2.0), (8, 'G4', 1.0), (9, 'A#4', 1.0), (10, 'A4', E - D - 10)]
    for dt, p, d in MUTE_LINE:
        sc.n('mute', D + dt, 'horn', p, d + .05, .5, -.18, release=.5, fx=muted)
    # a detuned bell: the dawn's bell, gone sour (two strikes a few cents apart beat against each other)
    sc.n('bells', D + .02, 'tubular_bells', 69 - .38, 7.0, .5, .3, release=3)
    sc.n('bells', D + .03, 'tubular_bells', 69 + .16, 7.0, .3, .22, release=3)
    sc.n('bells', D + 8.02, 'tubular_bells', 74 - .45, 5.0, .36, -.3, release=2.5)
    # brother against brother: an A chord swelling, cut off by the silence
    for p, pn in [('A2', .3), ('E3', .25)]:
        sc.n('brass', D + 10, 'trombone', p, E - D - 10 + .05, .45, pn, attack=1.0, release=.1, cresc=(-8, 0))
    for p, pn in [('E5', -.35), ('A5', -.45)]:
        sc.n('strings', D + 10, 'violins_trem', p, E - D - 10 + .05, .38, pn, attack=1.2, release=.1, cresc=(-10, 0))
    timp(sc, 'perc', D + 10, 'A2', 1.5, .4, 0)
    roll(sc, 'perc', E - 1.2, E - .05, 'A2', .12, .45)
    built.append(dict(id='D_waning', t=D, harmony='Dm | Bb | Gm | A (cut off unresolved at E_silence)',
                      instruments='cellos spiccato ostinato in quavers + contrabass pizzicato, muted horn (horn through a mute filter), low string pad, detuned tubular bells (A4 -38/+16 cents, D5 -45 cents), trombones + violin tremolo swell on A, timpani'))
    built.append(dict(id='E_silence', t=E, harmony='—', instruments='nothing (until F_rebellion)'))

    # —— F · Rebellion ————————————————————————————————————————————————————
    g0 = grid_after(F)                                    # 49.6: the next beat of the grid
    sc.n('strings', F, 'contrabass', 'D2', G - F + .3, .5, .4, attack=1.5, release=.3, cresc=(-12, 0))
    sc.n('strings', F, 'cellos', 'D3', G - F + .3, .5, .3, attack=1.5, release=.3, cresc=(-12, 0))
    sc.n('brass', g0, 'tuba', 'D2', G - g0 + .2, .5, .35, attack=1.0, release=.3, cresc=(-12, 0))
    six = g0 + 6                                          # timpani quavers → semiquavers
    t = g0; k = 0
    while t < six - 1e-6:
        u = (t - g0) / (six - g0)
        p = 'A2' if k % 4 == 2 else 'D3'
        timp(sc, 'perc', t + jit(3), p, .45, (.36 + .32 * u) * (1.0 if k % 2 == 0 else .84), 0, release=.8); t += .5; k += 1
    t = six
    while t < T['clash1'] - .02:
        u = (t - six) / (T['clash1'] - six)
        timp(sc, 'perc', t + jit(2), 'D3', .3, (.5 + .32 * u) * (1.0 if int(round((t - six) * 4)) % 4 == 0 else .85), 0, release=.6); t += .25
    # the Oath motif in D minor on low brass (trombones, horns an octave above)
    OATH_DM = [(0.0, 'A2', .5), (.5, 'D3', 1.5), (2.0, 'E3', 1.0), (3.0, 'F3', 1.0), (4.0, 'G3', 1.0),
               (5.0, 'A3', .25), (5.25, 'G3', .25), (5.5, 'F3', .25), (5.75, 'G3', T['clash1'] - (g0 + 2 + 5.75))]
    for dt, p, d in OATH_DM:
        u = dt / 6
        sc.n('brass', g0 + 2 + dt, 'trombone', p, d + .05, .5 + .25 * u, .25, release=.3)
        sc.n('brass', g0 + 2 + dt, 'horn', S.name(S.midi(p) + 12), d + .05, .5 + .25 * u, -.2, release=.3)
    RISE = [(0, 'D4'), (1, 'E4'), (2, 'F4'), (3, 'G4'), (4, 'A4'), (4.5, 'A#4'), (5, 'C5'), (5.5, 'C#5'), (6, 'D5')]
    for i, (dt, p) in enumerate(RISE):
        d = (RISE[i + 1][0] - dt + .08) if i + 1 < len(RISE) else (G - (g0 + 2 + dt) + .1)
        sc.n('strings', g0 + 2 + dt, 'violins_trem', p, d, .36 + .07 * i, -.35, attack=.1, release=.15)
        sc.n('strings', g0 + 2 + dt, 'violas', S.name(S.midi(p) - 12), d, .34 + .06 * i, .1, attack=.1, release=.15)
    for tc in (T['clash1'], T['clash2']):                  # brass stabs on the clashes
        for inst, p, pn in [('horn_stac', 'A3', -.3), ('horn_stac', 'C#4', -.2), ('horn_stac', 'E4', -.1), ('trombone_stac', 'A2', .25),
                            ('trombone_stac', 'E3', .3), ('trumpet_stac', 'A4', .15), ('trumpet_stac', 'C#5', .2)]:
            sc.n('brass', tc, inst, p, .4, .82, pn)
        timp(sc, 'perc', tc, 'A2', .8, .8, 0)
        sc.hit('perc', tc, 'bass_drum', None, .7, 0)
    built.append(dict(id='F_rebellion', t=F, harmony='D minor (D pedal) → A on the clashes',
                      instruments='contrabass + cellos + tuba pedal (crescendo), timpani quavers from the next beat then semiquavers, the Oath motif in D minor on trombones + horns, rising violin tremolo + violas, brass/timpani/bass-drum stabs on clash1 and clash2'))

    # —— G · Fall ————————————————————————————————————————————————————————
    FALL = [('Dm', G), ('Bb', G + 1), ('Gm', G + 2), ('A', G + 3)]
    V = {'Dm': dict(tuba='D2', tbn=['D3', 'A3'], hrn=['D4', 'F4', 'A4'], tpt=['A4', 'D5'], cb='D2', vc='D3', va=['A3', 'F4'], vn=['D5', 'F5', 'A5']),
         'Bb': dict(tuba='A#1', tbn=['F3', 'A#3'], hrn=['D4', 'F4', 'A#4'], tpt=['A#4', 'D5'], cb='A#1', vc='A#2', va=['D4', 'F4'], vn=['D5', 'F5', 'A#5']),
         'Gm': dict(tuba='G1', tbn=['D3', 'A#3'], hrn=['D4', 'G4', 'A#4'], tpt=['G4', 'D5'], cb='G1', vc='G2', va=['D4', 'G4'], vn=['G5', 'A#5', 'D6']),
         'A': dict(tuba='A1', tbn=['E3', 'A3'], hrn=['C#4', 'E4', 'A4'], tpt=['C#5', 'E5'], cb='A1', vc='A2', va=['E4', 'A4'], vn=['C#5', 'E5', 'A5'])}
    for i, (ch, t) in enumerate(FALL):
        # the wall under line 12 stays a step below the climax (gain gw), so the climax jumps out and the voice reads
        v = V[ch]; d = 1.05 if i < 3 else Gx - t + .02; lv = .6 + .05 * i; gw = .5 + .06 * i
        sc.n('brass', t, 'tuba', v['tuba'], d, lv, .35, gain=gw, release=.25)
        for j, p in enumerate(v['tbn']): sc.n('brass', t + jit(4), 'trombone', p, d, lv, .22 + .06 * j, gain=gw, release=.25)
        for j, p in enumerate(v['hrn']):
            sc.n('brass', t + jit(4), 'horn', p, d, lv - .05, -.3 + .08 * j, gain=gw, release=.25)
            sc.n('brass', t, 'horn_stac', p, .3, lv, -.3 + .08 * j, gain=gw)
        for j, p in enumerate(v['tpt']): sc.n('brass', t + jit(4), 'trumpet', p, d, lv - .08, .12 + .06 * j, gain=gw, release=.25)
        sc.n('strings', t, 'contrabass', v['cb'], d, lv, .4, gain=gw, release=.2)
        sc.n('strings', t, 'cellos', v['vc'], d, lv, .3, gain=gw, release=.2)
        for j, p in enumerate(v['va']): sc.n('strings', t, 'violas', p, d, lv - .05, .1, gain=gw, release=.2)
        for j, p in enumerate(v['vn']): sc.n('strings', t, 'violins_trem', p, d, lv - .05, -.25 - .07 * j, gain=gw, release=.2)
        sc.hit('perc', t, 'bass_drum', None, .55 + .08 * i, 0)
    t = G
    while t < Gx - .62:                                    # semiquavers on, then the roll into the climax
        u = (t - G) / (Gx - G)
        timp(sc, 'perc', t + jit(2), 'D3' if int(round((t - G) * 4)) % 8 != 6 else 'A2', .3, .72 + .2 * u, 0, release=.6); t += .25
    roll(sc, 'perc', Gx - .6, Gx - .02, 'A2', .55, .95, rate=16)
    cym = raw_sample('sus_cymbal', r'cresc_4s'); pk = peak_time(cym)
    cut = int((pk + .25) * SR); cym = cym[:cut].copy()          # the swell up to its peak (+ 0.25 s), the hit takes over
    cym[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR), dtype=np.float32) ** 2
    sc.clip('perc', Gx - pk, cym, .9, -.2)
    # the climax: Bb major (the deceptive cadence), fff
    CL = dict(tuba=['A#1'], tbn=['A#2', 'F3', 'A#3'], hrn=['D4', 'F4', 'A#4'], tpt=['F5', 'A#5'], cb=['A#1'], vc=['A#2', 'F3'],
              va=['D4', 'F4'], vn=['D5', 'F5', 'A#5'])
    hold = 1.25
    for inst, key, pn, rel in [('tuba', 'tuba', .35, 1.6), ('trombone', 'tbn', .25, 1.4), ('horn', 'hrn', -.25, 1.6), ('trumpet', 'tpt', .15, 1.2),
                               ('contrabass', 'cb', .4, 1.8), ('cellos', 'vc', .3, 1.8), ('violas', 'va', .1, 1.8), ('violins', 'vn', -.3, 1.8)]:
        bus = 'brass' if inst in ('tuba', 'trombone', 'horn', 'trumpet') else 'strings'
        for j, p in enumerate(CL[key]): sc.n(bus, Gx + jit(3), inst, p, hold, .97, pn + .05 * j, release=rel)
    for inst, p, pn in [('horn_stac', 'A#3', -.25), ('horn_stac', 'F4', -.2), ('trombone_stac', 'A#2', .25), ('trumpet_stac', 'A#4', .15)]:
        sc.n('brass', Gx, inst, p, .4, 1.0, pn)
    sc.hit('perc', Gx, 'gong', None, .95, 0, 1.0)
    sc.hit('perc', Gx, 'bass_drum', None, 1.0, 0)
    sc.hit('perc', Gx + .01, 'crash', None, .85, .25)
    timp(sc, 'perc', Gx, 'A#2', 2.5, 1.0, 0)
    # decay: a pianissimo D minor under "The captain fell.", cut to zero at G_cut
    for inst, p, pn in [('cellos', 'D3', .3), ('violas', 'A3', .1), ('violins', 'F4', -.2), ('violins', 'D5', -.38)]:
        sc.n('strings', Gx + 1.0, inst, p, Gcut - Gx - 1.0 + .1, .3, pn, attack=1.0, release=.2, cresc=(0, -9))
    built.append(dict(id='G_fall', t=G, harmony='Dm | Bb | Gm | A (a chord a beat) → Bb at G_climax (deceptive) → pp Dm',
                      instruments='full brass (tuba, trombones, horns + staccato accents, trumpets), strings (tremolo violins), timpani semiquavers + roll, bass drum, suspended-cymbal crescendo (4 s recording, peak on the climax), tam-tam, crash'))
    built.append(dict(id='G_climax', t=Gx, harmony='Bb major fff', instruments='tutti + tam-tam + bass drum + crash + timpani'))
    built.append(dict(id='G_cut', t=Gcut, harmony='—', instruments='digital zero until H_ages'))

    # —— H · Ages ————————————————————————————————————————————————————————
    sc.n('bells', H + .01, 'tubular_bells', 'G4', 9.0, .6, .2, release=4)
    sc.n('organ', H + .5, 'organ_pedal', 'C2', I - H - .2, .34, 0, attack=2.5, release=1.2)
    sc.n('strings', H + .8, 'cellos', 'C3', I - H - .5, .28, .3, attack=2.5, release=1.0)
    sc.n('strings', H + 1.2, 'violas', 'G3', I - H - .9, .22, .1, attack=2.5, release=1.0)
    a0 = SH['ages'][0]
    for t0, t1, notes in [(a0, T['agesSink'], ['C4', 'F4', 'A4']), (T['agesSink'], T['agesRise'], ['C4', 'F4', 'G#4']),
                          (T['agesRise'], I, ['C4', 'G4', 'C5'])]:
        for i, p in enumerate(notes):
            sc.n('organ', t0, 'organ_soft', p, t1 - t0 + .25, .3, -.25 + .25 * i, attack=1.1, release=1.2)
    sc.n('bells', T['agesRise'] + .02, 'tubular_bells', 'G4', 8.0, .42, .38, release=4)
    built.append(dict(id='H_ages', t=H, harmony='a drone on C; organ F/C | Fm/C (agesSink) | open C–G (agesRise)',
                      instruments='tubular bell G4 (H and agesRise), organ pedal C2, cellos C3 + violas G3 drone, soft organ'))

    # —— I · Awakening ——————————————————————————————————————————————————————
    def harmonic(x):            # a harp harmonic: the octave node damps the bright partials; soft attack
        y = lp(x, 2600, 2); k = int(.004 * SR); y[:k] *= np.linspace(0, 1, k); return y.astype(np.float32)
    for dt, p, v, pn in [(0.0, 'G5', .34, -.3), (1.25, 'E6', .28, -.15), (2.6, 'C6', .3, -.35), (3.9, 'D6', .26, -.2), (4.9, 'G5', .28, -.4)]:
        sc.n('harmonics', I + dt, 'harp', p, 2.8, v, pn, release=1.6, fx=harmonic)
    for p, pn in [('C5', .2), ('G5', .3)]:
        sc.n('winds', I + .3, 'vibraphone_bowed', p, 5.4, .15, pn, attack=2.5, release=1.6)
    em = T['ember']
    FL = [(em - .9, 'G4', .4, .48), (em - .5, 'C5', .5, .52), (em, 'D5', .4, .52)]
    for t, p, d, v in FL: sc.n('winds', t, 'flute', p, d + .03, v, -.08, release=.25)

    def broken(x):              # the fourth note gives out: it wavers, sags 40 cents, and the breath goes
        n = len(x); t = np.arange(n) / SR
        semis = -0.42 * np.clip((t - .24) / .2, 0, 1) ** 1.5 + .12 * np.sin(2 * np.pi * 6.5 * t) * np.clip((t - .12) / .2, 0, 1)
        y = warp(x, semis)[:n]
        env = np.clip(1 - (t - .3) / .32, 0, 1) ** 1.6; y = y * env.astype(np.float32)
        br = bp(np.random.default_rng(88).standard_normal(n), 1800, 7000) * np.exp(-np.abs(t - .42) / .1) * .02
        return (y + br.astype(np.float32)).astype(np.float32)
    sc.n('winds', em + .4, 'flute', 'E5', .75, .52, -.08, release=.1, fx=broken)
    it = It
    for i, p in enumerate(['C2', 'G2', 'C3', 'E3', 'G3', 'C4', 'E4', 'G4']):
        sc.n('harp', it + i * .075, 'harp', p, 2.6, .24 + .012 * i, -.45 + .1 * i, release=1.2)
    for inst, p, pn, v in [('cellos', 'C3', .3, .17), ('violas', 'G3', .1, .16), ('violins', 'E4', -.2, .15), ('violins', 'C5', -.38, .15)]:
        sc.n('strings', it + .05, inst, p, 2.0, v, pn, attack=1.0, release=1.3)
    sc.n('bells', it + .18, 'hand_chimes', 'G5', 2.5, .3, .3, release=1.5)
    built.append(dict(id='I_awaken', t=I, harmony='C (harp harmonics G5 E6 C6 D6 G5) → the Oath on flute G4–C5–D5–E5 (broken) → C major at I_title',
                      instruments='harp harmonics, bowed vibraphone halo, solo flute, harp rolled C chord + string pad pp + hand chime G5; nothing after ~94.0',
                      motif='Oath, solo flute: G4 C5 D5 E5 — the E wavers, sags and breaks off'))
    built.append(dict(id='I_title', t=It, harmony='C major', instruments='harp, strings, hand chime'))
    return sc, built


# ───────────────────────── mixing the score ─────────────────────────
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
    names = sorted({e['inst'] for evs in list(sc.ev.values()) + list(sc.custom.values()) for e in evs if 'inst' in e} | {'sus_cymbal'})
    info = dict(dur=TL['DUR'], sr=SR, notes=sc.count, grid='60 bpm, bar = 4 s from A_dawn', sections=built,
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
