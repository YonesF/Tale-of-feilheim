"""The Fall of the Golden Crown: the final mix. Narration + the score (audio/score.py) + foley and ambience beds
(the events of src/sound-events.js) -> out/audio/mix.wav, 48 kHz stereo 24-bit, exactly DUR seconds.

Run (from anywhere):  <LIB>/.venv/bin/python audio/mix.py [--asr] [--no-export | --events FILE] [--no-stems]
  1. exports the event list with the library's tool (vo + cue events from story.js, the foley from sfxEvents()):
       cd <LIB> && node core/render/events.mjs <PROJ> --q lenient=1 --out <PROJ>/out/audio/events.json
     --no-export reuses that file, --events names another one
  2. renders the score (audio/score.py) if out/audio/score.wav is missing or older than score.py / story.js
  3. builds the four buses, ducks, gates, masters, writes and measures
Writes:  out/audio/mix.wav                         48 kHz stereo PCM 24
         out/audio/stems/mix_{voice,music,foley,amb}.flac   same gains and gates: the four sum to mix.wav
         out/audio/mix.json                        every measurement printed below (and the ASR result with --asr)

The mix (TREATMENT.md §9):
  voice   each line high-passed, compressed (2.5:1), peak-limited, normalised to the same loudness; one light room
  music   score.wav, ducked 8 dB under every line (80 ms attack that ends on the first syllable, held through the
          line, 1 s release that is cut short on the next musical cue so a downbeat is never swallowed), its
          300-3000 Hz band dipped 6 dB more, and deeper where the voice is still masked (fit_dips(): a dynamic EQ
          keyed by the voice, so every line is >= 10.5 dB and every half-second of speech ~7 dB over the bed);
          the title chord fades with the titles (music_ride())
  foley   one recipe per event type (the functions below carry the type names), sent to the room of the shot;
          SOUND_TABLE checks every row of TREATMENT §9 is in the events and audible in the mix
  amb     wind / river / birds / braziers / torches / rush beds, ducked 3 dB under the voice
  silences   46.6 -> 48.6 exposed strings over wind;  65.6 -> 66.4 digital zero (every sample exactly 0)
  ending     the last ~3 s hand over to the game's own wind (same recipe: white noise, low-pass 380 Hz with a
             0.08 Hz +-160 Hz sweep), at the level the game plays it once mux.sh has normalised the film to -14 LUFS;
             the last 2 s are that wind alone
  --asr      faster-whisper small.en on mix.wav, every line against voice/lines.json (see asr_check())
  master     to -16 LUFS integrated with a true-peak limiter at -3.7 dBTP, so mux.sh's two-pass loudnorm
             (-14 LUFS, -1.2 dBTP, LRA 11, linear=true) stays linear and its -1.6 dBFS limiter idle: a plain +2 dB
"""
import os, sys, re, json, math, time, argparse, hashlib, subprocess, shutil
import numpy as np
import soundfile as sf
import soxr
from scipy.signal import butter, sosfilt, sosfiltfilt, lfilter, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
OUT = os.path.join(PROJ, 'out', 'audio')
STEMS = os.path.join(OUT, 'stems')
sys.path.insert(0, HERE)
import score as SC                                  # noqa: E402  finds the library, LEMO_FETCH=0, the story.js parser
S = SC.S                                            # the library's sampler (for the gong in dark_resonance)
LIB = SC.LIB
SR = SC.SR                                          # 48000

TL = SC.load_story()
DUR = TL['DUR']; N = int(round(DUR * SR))
T = TL['T']
CUE = {c['id']: c['t'] for c in TL['CUES']}

# —— the targets ——
VOICE_LUFS = -20.0       # every line, before the master gain
MUSIC_DB = -1.3           # score.wav gain into the mix (a section ride is in music_ride())
DUCK_MUSIC = -8.0        # under the voice, broadband
DIP_MUSIC = -6.0         # and a further dip of the score's 300-3000 Hz band under the voice (a zero-phase dynamic EQ)
DUCK_AMB = -3.0
DUCK_ATTACK, DUCK_RELEASE = .08, 1.0
SNR_MIN = 9.0            # dB: every line over music + foley + ambience in the 300-3000 Hz band (the check)
SNR_AIM = 10.5           # fit_dips(): a line short of this over the bed gets a deeper score dip all through it,
WIN_AIM = 7.0            # and any 0.5 s of speech short of this a deeper dip just there
DEEP_MAX = -10.0         # the deepest extra band dip (dB)
TARGET_I = -16.0         # LUFS integrated
TP_CEIL = -3.7           # dBTP: after mux.sh's +2 dB the film peaks at -1.7, under loudnorm's -1.2 and its -1.6 dBFS limiter
MUX_I = -14.0            # what mux.sh normalises to (for the game-wind hand-over level)

# the rooms the foley is sent to (sampler.room: size 0..1 -> RT60 0.4..3.4 s)
ROOMS = dict(open=dict(size=.2, damp=.6, predelay=.012),
             hall=dict(size=.6, damp=.45, predelay=.022),
             street=dict(size=.36, damp=.5, predelay=.03),
             ruin=dict(size=.5, damp=.62, predelay=.025),
             far=dict(size=.85, damp=.72, predelay=.045))
SPACE = dict(black='open', dawn='open', gate='open', order='open', oath='open', king='hall', shadow='hall',
             shutters='street', march='street', brothers='street', stood='hall', sword='hall', fall='hall',
             followed='ruin', ruins='ruin', ages='ruin', awaken='open')


def space_at(t):
    for s in TL['SHOTS']:
        if s[0] <= t < s[1]: return SPACE.get(s[2], 'open')
    return 'open'


# ───────────────────────── small DSP ─────────────────────────
def ns(d): return max(1, int(round(d * SR)))
def tax(n): return np.arange(n) / SR
def _sos(kind, f, o): return butter(o, f, kind, fs=SR, output='sos')
def lpf(x, f, o=2): return sosfilt(_sos('low', min(f, SR * .45), o), x, axis=0)
def hpf(x, f, o=2): return sosfilt(_sos('high', f, o), x, axis=0)
def bpf(x, lo, hi, o=2): return sosfilt(_sos('band', [lo, min(hi, SR * .45)], o), x, axis=0)
def rms(x): return float(np.sqrt(np.mean(np.square(x)) + 1e-30))
def peak(x): return float(np.abs(x).max()) if np.size(x) else 0.0
def db2(g): return 10 ** (g / 20)
def todb(a): return 20 * math.log10(max(a, 1e-12))


def rng_of(*key):
    """one random stream per event (type, time): changing one event never changes another"""
    return np.random.default_rng(int(hashlib.sha1(repr(key).encode()).hexdigest()[:12], 16))


def put(buf, x, t):
    """add x into buf (same channel layout) starting at t seconds; clipped to buf"""
    s = int(round(t * SR))
    if s < 0: x = x[-s:]; s = 0
    e = min(len(buf), s + len(x))
    if e > s: buf[s:e] += x[:e - s]


def panned(x, p=0.0):
    l, r = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    return np.stack([x * l, x * r], 1) * 1.414


def pan_path(x, p0, p1):
    p = np.linspace(p0, p1, len(x)); return np.stack([x * np.cos((p + 1) * np.pi / 4), x * np.sin((p + 1) * np.pi / 4)], 1) * 1.414


def balance(X, p):
    return X * np.array([min(1.0, 1 - p), min(1.0, 1 + p)])


def edges(x, fi=0.0, fo=0.0):
    """raised-cosine fade in / out (seconds) along axis 0"""
    n = len(x); g = np.ones(n)
    a = min(n, ns(fi)) if fi > 0 else 0; b = min(n, ns(fo)) if fo > 0 else 0
    if a: g[:a] = (1 - np.cos(np.pi * np.arange(a) / a)) / 2
    if b: g[n - b:] *= (1 + np.cos(np.pi * np.arange(1, b + 1) / b)) / 2
    return x * (g[:, None] if x.ndim == 2 else g)


def ad(n, att, dec):
    """linear attack, exponential decay"""
    t = tax(n); return np.minimum(1, t / max(att, 1e-4)) * np.exp(-np.maximum(0, t - att) / dec)


def colored(r, n, slope):
    X = np.fft.rfft(r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1]
    x = np.fft.irfft(X * f ** (-slope / 2), n); return x / (x.std() + 1e-12)


def pink(r, n): return colored(r, n, 1.0)
def brown(r, n): return hpf(colored(r, n, 2.0), 25)


def drift(r, n, rate, lo=0.0, hi=1.0):
    """a slow random curve between lo and hi, `rate` new values a second, cosine-interpolated"""
    k = int(n / SR * rate) + 3; pts = r.uniform(lo, hi, k)
    x = np.arange(n) / SR * rate; i = x.astype(int); f = x - i; w = (1 - np.cos(np.pi * f)) / 2
    return pts[i] * (1 - w) + pts[i + 1] * w


def flutter(r, n, hz, thr=0.0, pw=1.5):
    """random bursts about `hz` a second (rustle, grain, friction)"""
    a = lpf(r.standard_normal(n), hz, 2); a /= (a.std() + 1e-12); return np.maximum(0, a - thr) ** pw


def tvfilter(x, kind, fc, q, block=128):
    """RBJ biquad with a moving cutoff / centre (fc: one value per sample); kind 'lp' | 'hp' | 'bp' (0 dB peak)"""
    y = np.empty(len(x)); zi = np.zeros(2)
    for s in range(0, len(x), block):
        f = float(np.clip(fc[min(s + block // 2, len(x) - 1)], 20, SR * .45)); w = 2 * np.pi * f / SR
        al = np.sin(w) / (2 * q); c = np.cos(w)
        if kind == 'lp': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]
        elif kind == 'hp': b = [(1 + c) / 2, -(1 + c), (1 + c) / 2]
        else: b = [al, 0.0, -al]
        a = [1 + al, -2 * c, 1 - al]
        y[s:s + block], zi = lfilter(np.array(b) / a[0], np.array(a) / a[0], x[s:s + block], zi=zi)
    return y


def modes(r, n, fs, amps, taus, detune=0.0, beat=0.0):
    """struck metal / wood: a sum of decaying partials (beat > 0 splits each into a slowly beating pair)"""
    t = tax(n); x = np.zeros(n)
    for f, a, tau in zip(fs, amps, taus):
        f = f * (1 + detune * r.uniform(-1, 1))
        if f >= SR * .45: continue
        ph = r.uniform(0, 2 * np.pi); env = np.exp(-t / tau)
        if beat: x += a * .5 * (np.sin(2 * np.pi * (f - beat) * t + ph) + np.sin(2 * np.pi * (f + beat) * t + ph * 1.3)) * env
        else: x += a * np.sin(2 * np.pi * f * t + ph) * env
    return x


def clink(r, f0, tau=.05, n=None):
    """a small metal-on-metal tick: inharmonic plate modes and a click"""
    n = n or ns(max(.12, tau * 6))
    x = modes(r, n, [f0 * k for k in (1, 1.47, 2.09, 2.76, 3.52, 4.43)], [1, .7, .55, .42, .3, .2],
              [tau * k for k in (1, .8, .62, .5, .4, .3)], detune=.02)
    c = ns(.0015); x[:c] += hpf(r.standard_normal(c), 2000) * .6 * np.linspace(1, 0, c)
    return x


def tick(r, lo=2000, hi=6000, dec=.004):
    m = ns(.03); return bpf(r.standard_normal(m), lo, hi) * np.exp(-tax(m) / dec)


def thud(r, f=80, tau=.05, nlp=320, sweep=.25):
    n = ns(tau * 7 + .05); t = tax(n)
    ph = 2 * np.pi * np.cumsum(f * (1 - sweep * np.minimum(1, t / (tau * 4)))) / SR
    return np.sin(ph) * np.exp(-t / tau) + lpf(r.standard_normal(n), nlp) * np.exp(-t / (tau * .45)) * .6


def pulses(r, n, rate, jitter=.3):
    """an irregular train of single-sample impulses (stick-slip friction)"""
    out = np.zeros(n); t = 0.0
    while True:
        t += (1 / rate) * (1 + jitter * r.uniform(-1, 1)); i = int(t * SR)
        if i >= n: return out
        out[i] += r.uniform(.5, 1) * (1 if r.random() < .5 else -1)


def leather(r, d, rate=26, lo=400, hi=1500):
    """a leather / strap creak: stick-slip pulses through a narrow band"""
    n = ns(d); y = bpf(pulses(r, n, rate, .35), lo, hi, 2)
    return y * np.sin(np.pi * tax(n) / d)


# ───────────────────────── foley recipes: the function name is the event type ─────────────────────────
# kind: hit (one-shot, peak-normalised to `level` dBFS, foley bus), bed (RMS-normalised to `level` dBFS, ambience bus),
#       sparse (a bed of separate calls, peak-normalised), game (the game's own wind, absolute level).
# room: the reverb it is sent to ('scene' = the room of the shot it falls in, 'none' = dry); send = send level.
FOLEY = {}


def recipe(kind, level, room='scene', send=0.0, gated=True, ducked=True):
    def deco(fn):
        FOLEY[fn.__name__] = dict(fn=fn, kind=kind, level=level, room=room, send=send, gated=gated, ducked=ducked)
        return fn
    return deco


def res(x, pre=0.0, send=1.0):
    """a recipe's result with options: pre = seconds that sound before the event time, send = send multiplier"""
    return dict(x=x, pre=pre, send=send)


@recipe('hit', -27, 'far', 1.2)
def bell_far(e, r):
    """a distant church bell (hum, prime, minor-third tierce, quint, nominal... beating pairs), air-damped"""
    f = S.hz(e.get('n', 'G4')); n = ns(7.5); t = tax(n); x = np.zeros(n)
    for ratio, a, tau in [(.5, .5, 5.0), (1, .65, 3.4), (1.183, .18, 2.5), (1.506, .2, 2.1), (2, .9, 2.3), (2.514, .3, 1.4),
                          (2.662, .26, 1.2), (3.011, .2, .95), (4.166, .13, .65), (5.433, .08, .42), (6.79, .05, .28)]:
        fr = f * ratio; ph = r.uniform(0, 2 * np.pi)
        x += a * .5 * (np.sin(2 * np.pi * fr * t + ph) + np.sin(2 * np.pi * (fr + .45 + .25 * ratio) * t + ph)) * np.exp(-t / tau)
    c = ns(.04); x[:c] += bpf(r.standard_normal(c), 700, 3600) * np.exp(-tax(c) / .006) * .5
    x *= np.minimum(1, t / .002)
    return hpf(lpf(x, 2600, 2), 90)


@recipe('hit', -38, 'open', .35)
def wings(e, r):
    """a flock crossing: seven birds' wingbeats, the pan following the flight"""
    d = e.get('d', 1.8); n = ns(d + .15); x = np.zeros(n)
    for b in range(7):
        rate = r.uniform(5.5, 8.5); amp = r.uniform(.4, 1); lo = r.uniform(300, 520)
        for bt in np.arange(r.uniform(0, .15), d, 1 / rate):
            m = ns(.075); put(x, bpf(r.standard_normal(m), lo, lo * 5) * ad(m, .012, .022) * amp * r.uniform(.7, 1), bt + r.normal(0, .004))
    x *= np.sin(np.pi * np.clip(tax(n) / d, 0, 1)) ** 1.2
    return pan_path(x, e.get('p0', -.6), e.get('p1', .6))


@recipe('hit', -36, 'open', .3)
def banner(e, r):
    """a big banner in the wind: irregular heavy flaps, now and then a snap"""
    d = e.get('d', 2.0); n = ns(d + .2); x = np.zeros(n); tt = r.uniform(0, .08)
    while tt < d - .05:
        m = ns(.2); a = r.uniform(.5, 1)
        flap = bpf(r.standard_normal(m), 110, 1500) * ad(m, .006, .06) * a
        if r.random() < .4:
            c = ns(.02); flap[:c] += hpf(r.standard_normal(c), 1800) * np.exp(-tax(c) / .003) * .7 * a
        put(x, flap, tt); tt += r.uniform(.17, .4)
    x += lpf(r.standard_normal(n), 450) * .1 * drift(r, n, 4, .3, 1)
    return edges(x, .15, .3)


@recipe('hit', -40, 'open', .3)
def pennant(e, r):
    """a small pennant: quick light flutter"""
    d = e.get('d', 1.6); n = ns(d + .1); x = np.zeros(n); tt = r.uniform(0, .05)
    while tt < d - .03:
        m = ns(.09); put(x, bpf(r.standard_normal(m), 300, 3200) * ad(m, .004, .03) * r.uniform(.4, 1), tt); tt += r.uniform(.07, .15)
    return edges(x, .1, .25)


@recipe('hit', -34, 'open', .2)
def armour(e, r):
    """plate armour shifting: a few clinks, a strap, cloth"""
    n = ns(.7); x = np.zeros(n)
    for i in range(int(r.integers(3, 6))): put(x, clink(r, r.uniform(1700, 3300), r.uniform(.03, .08)) * r.uniform(.35, 1), r.uniform(0, .3))
    m = ns(.32); put(x, bpf(r.standard_normal(m), 900, 4500) * np.sin(np.pi * tax(m) / .32) ** 2 * .25, 0)
    put(x, leather(r, .25) * .2, r.uniform(.02, .12))
    return x


@recipe('hit', -38, 'open', .2)
def steps_child(e, r):
    """a child's light step"""
    n = ns(.18); t = tax(n)
    x = lpf(r.standard_normal(n), 800) * np.exp(-t / .008) + np.sin(2 * np.pi * 170 * t) * np.exp(-t / .015) * .35
    put(x, bpf(r.standard_normal(ns(.08)), 800, 3600) * ad(ns(.08), .004, .02) * .45, .022)
    return x


@recipe('hit', -40, 'open', .2)
def lantern_creak(e, r):
    """the lantern's handle squeaks as it swings; the glass rattles in its frame"""
    d = .32; n = ns(d + .12); t = tax(n)
    p = pulses(r, n, r.uniform(38, 52), .25); fc = 1650 * (1 + .08 * np.sin(2 * np.pi * 2.5 * t))
    y = tvfilter(p, 'bp', fc, 14) + tvfilter(p, 'bp', fc * 1.86, 16) * .5
    y *= np.sin(np.pi * np.clip(t / d, 0, 1)) ** .7
    put(y, clink(r, 4800, .02) * .25, d - .02)
    return y


@recipe('hit', -34, 'open', .15)
def gauntlet(e, r):
    """a gauntlet opening: the finger plates tick one after another, a strap creaks"""
    n = ns(.6); x = np.zeros(n)
    for i, f in enumerate([5200, 4700, 4300, 3900, 3500]):
        put(x, clink(r, f * r.uniform(.95, 1.05), .02) * (.9 - .1 * i), .05 + i * .055 + r.normal(0, .006))
    put(x, leather(r, .3, 24, 400, 1500) * .3, .02)
    m = ns(.07); put(x, bpf(r.standard_normal(m), 2000, 6500) * ad(m, .005, .02) * .3, .3)
    return x


@recipe('hit', -32, 'hall', .45)
def step_stone(e, r):
    """a boot on stone: heel, sole, a spur's jingle"""
    n = ns(.35); t = tax(n)
    x = lpf(r.standard_normal(n), 450) * np.exp(-t / .012) + np.sin(2 * np.pi * r.uniform(88, 102) * t) * np.exp(-t / .03) * .6
    put(x, bpf(r.standard_normal(ns(.1)), 900, 4200) * ad(ns(.1), .004, .028) * .35, .035)
    put(x, clink(r, r.uniform(3400, 4200), .03) * .12, .012)
    return x


@recipe('hit', -42, 'hall', .4)
def rustle(e, r):
    """courtiers moving: silk and wool"""
    d = e.get('d', 1.2); n = ns(d); env = np.sin(np.pi * tax(n) / d) ** .8
    return np.stack([bpf(r.standard_normal(n), 700, 5500) * (.15 + flutter(r, n, 25)) * env for _ in range(2)], 1)


@recipe('hit', -33, 'hall', .5)
def glass_shimmer(e, r):
    """the crimson glint: a high glassy cluster swelling to a peak 0.4 s in, then fading"""
    d = e.get('d', 1.5); n = ns(d + 1.2); t = tax(n); tp = .42
    env = np.where(t < tp, (t / tp) ** 2.2, np.exp(-(t - tp) / .55))
    chans = []
    for c in range(2):
        y = np.zeros(n)
        for f, a in [(2489, .5), (2637, .8), (3729, .6), (4978, .45), (5588, .35), (7040, .2)]:
            trem = 1 - .45 * (.5 + .5 * np.sin(2 * np.pi * r.uniform(5, 11) * t + r.uniform(0, 6)))
            y += a * np.sin(2 * np.pi * f * (1 + r.uniform(-.004, .004)) * t + r.uniform(0, 6)) * trem
        chans.append((y + hpf(r.standard_normal(n), 6000) * .12) * env)
    return np.stack(chans, 1)


@recipe('hit', -26, 'street', .45)
def shutter(e, r):
    """wooden shutters slammed: the panel's body, the latch, two rattles; dist 0..1 pushes it down the street"""
    dist = e.get('dist', 0.0); n = ns(.7)

    def slam(a):
        k = r.uniform(.92, 1.08)
        b = modes(r, n, [135 * k, 240 * k, 395 * k, 610 * k, 980 * k, 1600 * k], [.9, .75, .6, .45, .35, .22], [.05, .04, .03, .024, .018, .012])
        c = ns(.012); b[:c] += lpf(r.standard_normal(c), 3000) * np.exp(-tax(c) / .003) * 1.2
        return b * a
    x = slam(1.0)
    put(x, clink(r, 2500, .016) * .35, .045)
    put(x, slam(.28)[:ns(.25)], .095); put(x, slam(.12)[:ns(.2)], .16)
    x = lpf(x, 9000 * (1 - .78 * dist) + 700)
    return res(x * (1 - .45 * dist), send=1 + 1.6 * dist)


@recipe('hit', -38, 'street', .15)
def candle_snuff(e, r):
    """a candle pinched out: a soft puff, then the thread of smoke"""
    n = ns(1.3); x = np.zeros(n); m = ns(.16)
    put(x, bpf(r.standard_normal(m), 800, 5000) * ad(m, .006, .045), 0)
    put(x, lpf(r.standard_normal(ns(.1)), 300) * np.exp(-tax(ns(.1)) / .02) * .5, 0)
    w = ns(1.1); put(x, hpf(r.standard_normal(w), 3500) * np.exp(-tax(w) / .35) * np.minimum(1, tax(w) / .1) * .06, .05)
    return x


@recipe('hit', -30, 'street', .45)
def boots(e, r):
    """one lockstep step of a column: fourteen boots within a few ms, hobnails, harness, the weight of it"""
    n = ns(.55); X = np.zeros((n, 2))
    for s in range(14):
        m = ns(.16); t = tax(m); a = r.uniform(.6, 1)
        y = lpf(r.standard_normal(m), 320) * np.exp(-t / .018) + np.sin(2 * np.pi * r.uniform(75, 105) * t) * np.exp(-t / .04) * .7
        c = ns(.02); y[:c] += bpf(r.standard_normal(c), 2500, 6000) * np.exp(-tax(c) / .003) * .25
        for j in range(2): put(y, clink(r, r.uniform(3000, 6000), .02)[:m] * .08, r.uniform(.01, .06))
        put(X, panned(y * a, r.uniform(-.6, .6)), max(0.0, .012 + r.normal(0, .009)))
    t = tax(n); put(X, panned(np.sin(2 * np.pi * 55 * t) * np.exp(-t / .06) * .8), .012)
    return X


@recipe('hit', -28, 'scene', .35)
def sword_draw(e, r):
    """a blade drawn: rising steel-on-scabbard friction for dd s, then the ring as the tip clears (ring 0..1)"""
    ring = e.get('ring', .5); dd = e.get('dd', .48); n = ns(dd + 2.8); t = tax(n); u = np.clip(t / dd, 0, 1)
    src = r.standard_normal(n) * (1 + 1.4 * flutter(r, n, 160))
    env = np.where(t < dd, (.25 + .75 * u ** 1.5) * np.minimum(1, t / .03), 0.0)
    sc = np.zeros(n)
    for f, q, a in [(2300, 16, .55), (3700, 18, .8), (5200, 20, .6), (7300, 22, .4)]:
        sc += tvfilter(src, 'bp', f * (1 + .12 * u), q) * a
    sc = sc * env + hpf(r.standard_normal(n), 4000) * env * .08
    k = ns(dd - .02)
    rg = modes(r, n - k, [1180, 2950, 4620, 6230, 8110, 9800], [.45, .9, .8, .55, .35, .2],
               [q * (.35 + ring) for q in (1.6, 1.3, 1.0, .75, .5, .35)], detune=.01, beat=1.5)
    rg *= np.minimum(1, tax(n - k) / .004)
    sc[k:] += rg * (.12 + .25 * ring) * peak(sc) / (peak(rg) + 1e-12) * 2.2
    return sc


@recipe('hit', -21, 'none')
def heartbeat(e, r):
    """lub-dub, felt more than heard; a little saturation so small speakers still show it"""
    n = ns(.75); t = tax(n)

    def beat(f, dec, a):
        return ((np.sin(2 * np.pi * f * t) + .45 * np.sin(4 * np.pi * f * t + .3) + .18 * np.sin(6 * np.pi * f * t + .7))
                * (1 - np.exp(-t / .006)) * np.exp(-t / dec) + lpf(r.standard_normal(n), 220) * np.exp(-t / .025) * .25) * a
    x = beat(50, .075, 1.0); put(x, beat(58, .06, .72)[:n - ns(.24)], .24)
    return np.tanh(1.5 * x)


@recipe('hit', -30, 'hall', .35)
def armour_turn(e, r):
    """the kneeling knights rise and turn: a mass of plate, straps and cloth"""
    d = e.get('d', 1.0); n = ns(d + .7); X = np.zeros((n, 2)); t = tax(n)
    for k in range(26):
        put(X, panned(clink(r, r.uniform(1400, 3600), r.uniform(.03, .09)) * r.uniform(.25, 1), r.uniform(-.8, .8)), d * r.beta(2.2, 2.4))
    for k in range(3):
        put(X, panned(leather(r, .25, r.uniform(18, 30), 300, 1600) * .25, r.uniform(-.5, .5)), r.uniform(0, d * .7))
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    for c in range(2): X[:, c] += bpf(r.standard_normal(n), 600, 4000) * env * .22 + lpf(r.standard_normal(n), 180) * env * .35
    return X


@recipe('hit', -12, 'hall', .5)
def clash(e, r):
    """sword on sword: a hard transient, ringing steel, a short scrape"""
    n = ns(2.2); t = tax(n); k = r.uniform(.95, 1.05)
    x = modes(r, n, [f * k for f in (890, 1530, 2380, 3640, 5210, 7450, 9800)], [.55, .9, 1, .8, .6, .4, .25],
              [1.1, .9, .8, .6, .45, .3, .2], detune=.004, beat=2.2)
    c = ns(.004); x[:c] += hpf(r.standard_normal(c), 1000) * 2.0
    m = ns(.18); put(x, bpf(r.standard_normal(m), 3000, 9000) * np.exp(-tax(m) / .04) * .5, .002)
    x += np.sin(2 * np.pi * 130 * t) * np.exp(-t / .03) * .5
    x *= np.minimum(1, t / .0008)
    return np.tanh(1.3 * x / (peak(x) + 1e-12))


@recipe('hit', -26, 'hall', .35)
def swing(e, r):
    """a blade swung in from beyond the frame: air torn by its edge, rising in pitch and level to the blow (d seconds
    later); the pan follows the swing (p0 → p1)"""
    d = e.get('d', .17); n = ns(d + .05); t = tax(n); x = np.zeros(n); k = 6
    for i in range(k):   # a stepped sweep up: six overlapping bands of noise, each higher and louder than the last
        lo = 450 * 1.5 ** i; m = ns(2.4 * d / k)
        put(x, bpf(r.standard_normal(m), lo, lo * 2.4) * np.hanning(m) * (.35 + .65 * i / (k - 1)), i * d / k)
    x *= np.where(t < d, (t / d) ** 1.6, np.exp(-(t - d) / .015))
    return pan_path(x / (peak(x) + 1e-12), e.get('p0', 0.0), e.get('p1', 0.0))


@recipe('hit', -25, 'hall', .5)
def blade_ring(e, r):
    """the golden blade raised into the blaze: a clean steel ring that blooms and hangs, a bright 'shing' on top;
    its partials sit above 3.5 kHz so it rings over the start of line 12 without covering it"""
    n = ns(3.4); t = tax(n)
    x = modes(r, n, [3720, 5130, 6640, 8290, 10150, 12400], [.75, 1, .85, .6, .38, .2], [2.4, 2.0, 1.6, 1.2, .85, .55],
              detune=.006, beat=1.6)
    x *= 1 - np.exp(-t / .03)                                       # blooms in (a ring, not a strike)
    m = ns(.35); x[:m] += hpf(r.standard_normal(m), 6000, 2) * np.exp(-tax(m) / .06) * .35 * np.minimum(1, tax(m) / .004)
    return sosfilt(_sos('high', 3000, 4), x)


@recipe('hit', -24, 'hall', .3)
def dark_resonance(e, r):
    """a gong played backwards swells into the moment, then a dark low-passed bloom and a falling sub"""
    d = e.get('d', 1.3); sw = .85
    g = S.hit('gong', None, .9).astype(np.float64); g /= peak(g) + 1e-12
    rev = g[:ns(sw)][::-1] * np.linspace(0, 1, ns(sw)) ** 1.5
    body = lpf(g[ns(.03):ns(.03) + ns(d + 1.2)], 420, 2); tb = tax(len(body)); body *= np.exp(-tb / (d * .6))
    sub = np.sin(2 * np.pi * np.cumsum(44 - 8 * np.minimum(1, tb / 1.0)) / SR) * np.exp(-tb / .7) * .9
    x = np.zeros(ns(sw) + len(body)); x[:ns(sw)] = lpf(rev, 1400); x[ns(sw):] += body * 1.3 + sub   # dark: under line 12's words
    return res(x, pre=sw)


@recipe('hit', -18, 'hall', .4)
def blade_snap(e, r):
    """a blade snapping: a crack, a high ping, the pieces landing"""
    n = ns(1.2); t = tax(n)
    x = modes(r, n, [3150, 4870, 7230, 9610], [1, .8, .6, .4], [.18, .12, .08, .05], detune=.01) * .7
    c = ns(.0025); x[:c] += hpf(r.standard_normal(c), 700) * 2.2
    x += lpf(r.standard_normal(n), 900) * np.exp(-t / .01) * .5
    for tk, a in [(.31, .35), (.49, .26), (.64, .18), (.77, .1)]: put(x, clink(r, r.uniform(4000, 7000), .025) * a, tk)
    return np.tanh(1.2 * x / (peak(x) + 1e-12))


@recipe('hit', -18, 'hall', .35)
def body_fall(e, r):
    """an armoured body falls: the weight, a second knock, the plates clattering"""
    n = ns(1.5); t = tax(n)

    def impact(a, f0=58):
        ph = 2 * np.pi * np.cumsum(f0 - 20 * np.minimum(1, t / .2)) / SR
        return (np.sin(ph) * np.exp(-t / .12) + lpf(r.standard_normal(n), 260) * np.exp(-t / .05) * .8) * a
    x = impact(1.0); put(x, impact(.45, 70)[:ns(.8)], .17)
    for k in range(14):
        tk = .5 * r.beta(1, 2.5); put(x, clink(r, r.uniform(1500, 4200), r.uniform(.03, .07)) * r.uniform(.2, .7) * (1 - tk), tk)
    m = ns(.6); put(x, bpf(r.standard_normal(m), 2000, 7000) * flutter(r, m, 60) * np.exp(-tax(m) / .15) * .12, .02)
    return x


@recipe('hit', -22, 'far', .6)
def thunder_far(e, r):
    """thunder far off, rolling"""
    n = ns(4.0); t = tax(n); X = np.zeros((n, 2)); env = np.zeros(n)
    for t0, a in [(0, 1), (.35, .7), (.9, .55), (1.6, .35), (2.3, .2)]:
        tt = np.maximum(0, t - t0 - r.uniform(0, .1)); env += a * (1 - np.exp(-tt / .08)) * np.exp(-tt / .55) * (t >= t0)
    for c in range(2): X[:, c] = lpf(brown(r, n), 170, 2) * env
    c0 = ns(.3); X[:c0] += (lpf(r.standard_normal(c0), 1400) * np.exp(-tax(c0) / .06) * .2)[:, None]
    return X


@recipe('hit', -28, 'hall', .35)
def lantern_roll(e, r):
    """the fallen lantern rolls on stone, slowing, and comes to rest"""
    d = e.get('d', 1.0); n = ns(d + .4); x = np.zeros(n); tt, gap, a = 0.0, .055, 1.0
    while tt < d - .12:
        put(x, clink(r, r.uniform(1300, 3200), .04) * a, tt)
        put(x, tick(r, 4500, 9000, .0015) * .3 * a, tt + .002)
        tt += gap * r.uniform(.8, 1.2); gap *= 1.16; a *= .93
    put(x, thud(r, 140, .02) * .5, d - .1); put(x, clink(r, 1100, .06) * .5, d - .1)
    m = ns(d); put(x, bpf(r.standard_normal(m), 150, 1200) * np.exp(-tax(m) / (d * .5)) * .15, 0)
    return x


@recipe('hit', -30, 'ruin', .3)
def cloth_tear(e, r):
    """the banner tears: three ripping runs, then the loose end drops"""
    n = ns(1.0); x = np.zeros(n); env = np.zeros(n)
    for a0, a1, amp in [(0, .15, .7), (.19, .38, 1.0), (.41, .6, .8)]:
        tt = a0
        while tt < a1:
            tt += r.exponential(1 / (380 + 700 * (tt - a0) / (a1 - a0))); i = int(tt * SR)
            if i < n: x[i] += amp * r.uniform(.3, 1) * (1 if r.random() < .5 else -1)
        env[ns(a0):ns(a1)] = amp
    x = bpf(x, 900, 7000) * 3 + bpf(r.standard_normal(n), 2000, 8000) * uniform_filter1d(env, ns(.005)) * .1
    put(x, lpf(r.standard_normal(ns(.15)), 500) * np.exp(-tax(ns(.15)) / .04) * .4, .62)
    return x


@recipe('hit', -42, 'ruin', .3)
def dust(e, r):
    """dust and grit trickling down"""
    d = e.get('d', 1.5); n = ns(d + .2); x = np.zeros(n); tt = 0.0
    while True:
        tt += r.exponential(1 / (140 * np.exp(-tt / (d * .35)) + 8)); i = int(tt * SR)
        if i >= n - 200 or tt > d: break
        m = int(r.integers(30, 120)); x[i:i + m] += r.standard_normal(m) * np.exp(-np.arange(m) / (m / 5)) * r.lognormal(0, .6)
    t = tax(n)
    return hpf(x, 2500) + bpf(r.standard_normal(n), 3000, 9000) * np.exp(-t / (d * .4)) * .05 * np.minimum(1, t / .05)


@recipe('hit', -34, 'far', .8)
def crow(e, r):
    """a crow, twice: a rasping buzz through two formants"""
    n = ns(1.4); x = np.zeros(n)
    for t0, a in [(0, 1), (.47, .8)]:
        d = .3 + r.uniform(-.03, .03); m = ns(d); t = tax(m); u = t / d
        f0 = (560 + 70 * np.sin(np.pi * np.minimum(1, u * 2.2)) - 110 * u ** 2) * (1 + .015 * lpf(r.standard_normal(m), 40) / .05)
        ph = 2 * np.pi * np.cumsum(f0) / SR
        src = sum(np.sin(k * ph) / k ** .7 for k in range(1, 9)) * (1 + .5 * np.sin(ph / 2))
        y = bpf(src, 950, 1500) + bpf(src, 1900, 2600) * .7 + bpf(r.standard_normal(m), 1000, 4000) * .2
        put(x, y * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .08) * a, t0)
    return lpf(x, 4500)


@recipe('hit', -30, 'ruin', .4)
def stone_settle(e, r):
    """masonry settling: a knock, a short grind, a few pebbles"""
    n = ns(1.6); x = np.zeros(n); m = ns(.9); tm = tax(m)
    put(x, bpf(r.standard_normal(m), 140, 1100) * (.3 + flutter(r, m, 30)) * np.minimum(1, tm / .1) * np.exp(-tm / .45) * .6, 0)
    put(x, thud(r, 62, .08), 0)
    for k in range(int(r.integers(3, 7))): put(x, tick(r, 2000, 5000, .003) * r.uniform(.15, .5), r.uniform(.15, 1.2))
    return x


@recipe('hit', -42, 'open', .2)
def leaves(e, r):
    """a breath of wind through leaves"""
    d = r.uniform(.8, 1.2); n = ns(d); env = np.sin(np.pi * tax(n) / d) ** 1.5
    return np.stack([hpf(r.standard_normal(n), 1800) * (.2 + flutter(r, n, 22)) * env for _ in range(2)], 1)


@recipe('hit', -36, 'open', .15)
def armour_shift(e, r):
    """the gauntlet closes in the grass: a muffled strap and two soft clinks"""
    n = ns(.6); x = np.zeros(n)
    put(x, leather(r, .3, 22, 300, 1400) * .4, 0)
    put(x, clink(r, r.uniform(1800, 2600), .04) * .5, .12); put(x, clink(r, r.uniform(1800, 2600), .035) * .35, .21)
    return lpf(x, 4200)


@recipe('hit', -40, 'none')
def breath(e, r):
    """an intake of breath"""
    d = .75; n = ns(d); u = tax(n) / d; src = r.standard_normal(n)
    y = bpf(src, 500, 1500) * .6 + bpf(src, 1700, 3200) * .4 + hpf(src, 4000) * .1
    return y * np.where(u < .75, (u / .75) ** 2, np.maximum(0, 1 - (u - .75) / .25) ** 2)


@recipe('hit', -36, 'open', .2)
def ember(e, r):
    """the lantern's ember wakes: small pops, a warm breath of flame, a faint glint"""
    n = ns(1.6); t = tax(n); x = np.zeros(n)
    for tk in np.sort(r.uniform(0, .9, 6)):
        m = ns(r.uniform(.005, .015)); put(x, lpf(r.standard_normal(m), 3500) * np.exp(-tax(m) / (m / SR / 3)) * r.uniform(.3, 1), tk)
    w = ns(.8); put(x, lpf(r.standard_normal(w), 700) * np.sin(np.pi * tax(w) / .8) ** 2 * .35, 0)
    x += (np.sin(2 * np.pi * 3322 * t) * .05 + np.sin(2 * np.pi * 4435 * t + .5) * .035) * np.exp(-t / .45) * np.minimum(1, t / .1)
    return x


# —— beds (fn(e, r, n) -> (n, 2)) ——
def wind_ch(r, n, centre, q, gust, depth, hiss=0.0, whistle=None, lp_hz=3000):
    """one channel of wind: pink noise through a band-pass that opens and brightens with the gusts"""
    g = drift(r, n, gust) ** 1.3; amp = (1 - depth) + depth * g
    x = tvfilter(pink(r, n), 'bp', centre[0] + (centre[1] - centre[0]) * g, q); y = x / (rms(x) + 1e-12) * amp
    if whistle:
        f0, f1, qw, lv = whistle; w = tvfilter(r.standard_normal(n), 'bp', f0 + (f1 - f0) * drift(r, n, gust * 1.7), qw)
        y += w / (rms(w) + 1e-12) * lv * g ** 2
    if hiss:
        h = hpf(r.standard_normal(n), 2500); y += h / (rms(h) + 1e-12) * hiss * amp
    return lpf(y, lp_hz)


def wind_st(r, n, **kw): return np.stack([wind_ch(r, n, **kw) for _ in range(2)], 1)


@recipe('bed', -46)
def wind_warm(e, r, n): return wind_st(r, n, centre=(260, 620), q=.8, gust=.09, depth=.5, hiss=.03, lp_hz=2400)


@recipe('bed', -50)
def river(e, r, n):
    """a river below the walls: low wash, bubbles, a bright edge"""
    chans = []
    for c in range(2):
        low = lpf(brown(r, n), 380); bub = np.zeros(n)
        for i in np.sort(r.integers(0, n, int(n / SR * 60))):
            d = r.uniform(.012, .045); m = ns(d); tt = tax(m)
            put(bub, np.sin(2 * np.pi * np.cumsum(r.uniform(380, 1500) * (1 + .8 * tt / d)) / SR) * np.exp(-tt / (d / 3)) * r.lognormal(0, .5), i / SR)
        hs = bpf(r.standard_normal(n), 1200, 6000)
        chans.append(lpf(low / rms(low) * .45 + bub / (rms(bub) + 1e-12) * .8 + hs / rms(hs) * .35 * (.6 + .4 * drift(r, n, .7)), 5500))
    return np.stack(chans, 1)


def bird_phrase(r, kind):
    parts = []
    if kind == 0:
        f = r.uniform(3600, 5200)
        for i in range(int(r.integers(5, 10))): parts.append((f * r.uniform(.97, 1.03), .045, r.uniform(-.25, -.1), .03))
    elif kind == 1:
        f1, f2 = r.uniform(2600, 3400), r.uniform(3400, 4300)
        for i in range(int(r.integers(2, 4))): parts += [(f1, .11, .05, .04), (f2, .09, -.08, .14)]
    else:
        f = r.uniform(2400, 3000)
        for i in range(int(r.integers(3, 6))): parts.append((f * (1 + .1 * i), .07, .35, .05))
    out = []
    for f0, d, sw, gap in parts:
        m = ns(d); t = tax(m); fr = f0 * (1 + sw * t / d) * (1 + .02 * np.sin(2 * np.pi * 38 * t)); ph = 2 * np.pi * np.cumsum(fr) / SR
        out += [np.sin(np.pi * t / d) ** 2 * (np.sin(ph) + .12 * np.sin(2 * ph)), np.zeros(ns(gap))]
    return np.concatenate(out)


@recipe('sparse', -36, 'open', .3)
def birds(e, r, n):
    """sparse birdsong: trills, two-note whistles, chirp runs, scattered in the stereo field"""
    X = np.zeros((n, 2)); tt = r.uniform(.2, .6)
    while tt < n / SR - .8:
        ph = bird_phrase(r, int(r.integers(0, 3))); put(X, panned(ph * r.uniform(.45, 1), r.uniform(-.75, .75)), tt)
        tt += len(ph) / SR + r.uniform(.5, 1.6)
    return lpf(X, 7500)


@recipe('bed', -48)
def air_open(e, r, n): return wind_st(r, n, centre=(380, 900), q=.9, gust=.12, depth=.55, hiss=.05, lp_hz=3200)


@recipe('bed', -50)
def court_air(e, r, n):
    """the court's air: a low room tone and a little mid wash"""
    chans = []
    for c in range(2):
        a = lpf(brown(r, n), 220); b = bpf(pink(r, n), 250, 900)
        chans.append(a / rms(a) * .8 + b / rms(b) * .25 * (.7 + .3 * drift(r, n, .2)))
    return np.stack(chans, 1)


def fire(r, n, crackle, flutter_hz, roar=1.0):
    base = lpf(brown(r, n), 330) * (.6 + .4 * drift(r, n, flutter_hz)); base /= rms(base)
    cr = np.zeros(n)
    for i in r.integers(0, n - 400, int(n / SR * crackle)):
        m = int(r.integers(30, 220)); cr[i:i + m] += r.standard_normal(m) * np.exp(-np.arange(m) / (m / 4)) * (r.pareto(2.2) + .2)
    cr = hpf(cr, 1300); cr /= rms(cr) + 1e-12
    pops = np.zeros(n)
    for i in r.integers(0, n - 2000, int(n / SR * crackle * .08) + 1):
        m = ns(.02); pops[i:i + m] += np.sin(2 * np.pi * r.uniform(300, 800) * tax(m)) * np.exp(-tax(m) / .004) * r.uniform(.5, 1)
    pops /= rms(pops) + 1e-12
    return base * roar + cr * .55 + pops * .25


@recipe('bed', -50)
def braziers(e, r, n):
    """two braziers flanking the throne"""
    p = e.get('p', .35); return panned(fire(r, n, 7, 3), p) + panned(fire(r, n, 5, 2.4) * .6, -p)


@recipe('bed', -44)
def wind_street(e, r, n): return wind_st(r, n, centre=(450, 1200), q=1.1, gust=.16, depth=.7, hiss=.08, whistle=(700, 1250, 9, .25), lp_hz=4500)


@recipe('bed', -58, gated=False, ducked=False)
def wind_faint(e, r, n): return wind_st(r, n, centre=(350, 800), q=.9, gust=.07, depth=.4, hiss=.04, lp_hz=2500)


@recipe('bed', -50)
def torches(e, r, n):
    """torches in the night court: flame flutter, few crackles"""
    p = e.get('p', -.3); return panned(fire(r, n, 3, 9), p) + panned(fire(r, n, 2.5, 8) * .7, -p * .5)


@recipe('bed', -44)
def wind_cold(e, r, n): return wind_st(r, n, centre=(240, 560), q=1.0, gust=.11, depth=.75, hiss=.06, whistle=(300, 470, 6, .35), lp_hz=3800)


@recipe('bed', -46)
def time_rush(e, r, n):
    """the ages passing: three overlapping swells of filtered noise and air"""
    t = tax(n); chans = []
    for c in range(2):
        y = np.zeros(n)
        for s0, s1 in [(0, .55), (.25, .8), (.5, 1.0)]:
            a, b = int(s0 * n), int(s1 * n); u = np.linspace(0, 1, b - a)
            seg = tvfilter(pink(r, b - a), 'bp', 120 * 8 ** np.sin(np.pi * u), .9) * np.sin(np.pi * u) ** 2
            y[a:b] += seg / (rms(seg) + 1e-12)
        h = hpf(r.standard_normal(n), 5000); y += h / rms(h) * .25 * (.5 + .5 * np.sin(np.pi * t / (n / SR)))
        chans.append(y)
    return np.stack(chans, 1)


@recipe('bed', -48)
def wind_grass(e, r, n):
    """night wind in long grass"""
    X = wind_st(r, n, centre=(220, 480), q=.8, gust=.1, depth=.55, lp_hz=2000); X /= rms(X)
    for c in range(2):
        g = drift(r, n, .1); gr = hpf(r.standard_normal(n), 2200) * (.15 + flutter(r, n, 18)) * g ** 1.5
        X[:, c] += gr / (rms(gr) + 1e-12) * .4
    return X


# the game's ambient wind (src/scripts/sound.ts startAmbient + volumeGain at the default settings)
GAME_WIND = dict(noise='uniform -1..1, a 1 s loop', lowpass_hz=380, q_db=1.0, lfo_hz=.08, lfo_hz_depth=160, gain=.06, master=.6)


@recipe('game', 0, gated=False, ducked=False)
def wind_game(e, r, n):
    src = np.tile(r.uniform(-1, 1, SR), n // SR + 2)[:n]
    fc = GAME_WIND['lowpass_hz'] + GAME_WIND['lfo_hz_depth'] * np.sin(2 * np.pi * GAME_WIND['lfo_hz'] * tax(n))
    y = tvfilter(src, 'lp', fc, 10 ** (GAME_WIND['q_db'] / 20)) * GAME_WIND['gain'] * GAME_WIND['master']
    return np.stack([y, y], 1)                      # the game's mono source plays on both speakers


# ───────────────────────── loudness (ITU-R BS.1770-4 / EBU R128) ─────────────────────────
_K1 = (np.array([1.53512485958697, -2.69169618940638, 1.19839281085285]), np.array([1.0, -1.69065929318241, 0.73248077421585]))
_K2 = (np.array([1.0, -2.0, 1.0]), np.array([1.0, -1.99004745483398, 0.99007225036621]))


def kpow(x):
    """K-weighted power summed over channels, per sample"""
    y = lfilter(*_K2, lfilter(*_K1, x, axis=0), axis=0)
    return (y ** 2).sum(1) if y.ndim == 2 else y ** 2


def blocks(p, win, hop=.1):
    cs = np.concatenate([[0.0], np.cumsum(p)]); w, h = ns(win), ns(hop)
    st = np.arange(0, max(1, len(p) - w + 1), h); return st, (cs[np.minimum(st + w, len(p))] - cs[st]) / w


def lufs(x, p=None):
    p = kpow(x) if p is None else p; st, ms = blocks(p, .4)
    l = -0.691 + 10 * np.log10(ms + 1e-30); keep = l > -70
    if not keep.any(): return -99.0
    rel = -0.691 + 10 * np.log10(ms[keep].mean()) - 10; keep &= l > rel
    return float(-0.691 + 10 * np.log10(ms[keep].mean()))


def lra(x, p=None):
    p = kpow(x) if p is None else p; st, ms = blocks(p, 3.0)
    l = -0.691 + 10 * np.log10(ms + 1e-30); keep = l > -70
    rel = -0.691 + 10 * np.log10(ms[keep].mean()) - 20; v = l[keep & (l > rel)]
    return float(np.percentile(v, 95) - np.percentile(v, 10))


def tp_env(x, os_=4, chunk=SR * 5, pad=512):
    """true-peak envelope: the max |x| of a 4x oversampled copy, per original sample (all channels)"""
    X = x if x.ndim == 2 else x[:, None]; out = np.zeros(len(X))
    for s in range(0, len(X), chunk):
        a, b = max(0, s - pad), min(len(X), s + chunk + pad)
        up = np.abs(resample_poly(X[a:b], os_, 1, axis=0)).max(1)
        m = up[:(b - a) * os_].reshape(b - a, os_).max(1)
        e = min(len(X), s + chunk); out[s:e] = m[s - a:e - a]
    return np.maximum(out, np.abs(X).max(1))


def limiter_gain(x, ceil, look=.0015, rel=.025, env=None):
    """a gain curve that keeps env (|x| or a true-peak envelope) under ceil. min-then-average windows guarantee it:
    every window that averages over a peak sample also saw that peak in its min"""
    a = (np.abs(x) if x.ndim == 1 else np.abs(x).max(1)) if env is None else env
    req = np.minimum(1.0, ceil / np.maximum(a, 1e-12))
    L = max(1, ns(look)); g = uniform_filter1d(minimum_filter1d(req, 2 * L + 1), 2 * L + 1)
    R = max(1, ns(rel)); return uniform_filter1d(minimum_filter1d(g, 2 * R + 1), 2 * R + 1)


def compressor_gain(x, thr_db, ratio, att=.004, rel=.09, knee=6.0, hop=48):
    """RMS compressor on 1 ms frames, attack/release smoothing in dB; returns the gain per sample"""
    n = len(x); m = int(np.ceil(n / hop)); xp = np.pad(x, (0, m * hop - n))
    lv = 10 * np.log10(np.mean(xp.reshape(m, hop) ** 2, 1) + 1e-20)
    a, r_ = math.exp(-hop / (att * SR)), math.exp(-hop / (rel * SR)); env = np.empty(m); e = lv[0]
    for i in range(m):
        c = lv[i]; k = a if c > e else r_; e = k * e + (1 - k) * c; env[i] = e
    o = env - thr_db; s = 1 - 1 / ratio
    gr = np.where(o <= -knee / 2, 0.0, np.where(o >= knee / 2, o * s, s * (o + knee / 2) ** 2 / (2 * knee)))
    return np.interp(np.arange(n), np.arange(m) * hop + hop / 2, 10 ** (-gr / 20))


# ───────────────────────── the buses ─────────────────────────
def build_voice(EV):
    """narration: every line to the same loudness, then one light room for all of them"""
    V = np.zeros(N); spans = []; info = []
    for e in [e for e in EV if e['type'] == 'vo']:
        path = os.path.join(PROJ, 'out', 'voice', e['id'] + '.wav')
        if not os.path.exists(path): print(f'  !! missing {path}'); continue
        y, sr = sf.read(path, dtype='float64', always_2d=True); y = y.mean(1)
        if sr != SR: y = soxr.resample(y, sr, SR, quality='VHQ')
        y = hpf(y, 68, 2)
        # Preserve the low register while carving room around the chest resonance.
        y -= .12 * bpf(y, 165, 310)
        sib = hpf(y, 5400)
        energy = np.maximum(0, uniform_filter1d(sib**2, ns(.012)))
        y -= sib * .38 * energy / (energy + .00065)
        y *= db2(VOICE_LUFS - lufs(y))
        y *= compressor_gain(y, VOICE_LUFS + 4, 2.5)
        y *= db2(VOICE_LUFS - lufs(y))
        y *= limiter_gain(y, db2(VOICE_LUFS + 12), .001, .02)
        y *= db2(VOICE_LUFS - lufs(y))
        y *= db2({'l09':-.9,'l12':1.25,'l13':-.6,'l14':-1.3,'l18':-1.5}.get(e['id'],0))
        env = np.sqrt(uniform_filter1d(y ** 2, ns(.02))); idx = np.nonzero(env > env.max() * db2(-32))[0]
        on, off = e['t'] + idx[0] / SR, e['t'] + idx[-1] / SR
        # Ride the stressed syllable in the court and the soft pickup on "The captain awakens".
        if e['id'] in ('l01','l04'):
            y *= db2(np.interp(tax(len(y)), [0,.85,1.2], [-1.1,-1.1,0]))
        if e['id'] == 'l05':
            y *= db2(np.interp(tax(len(y)), [0,1.6,1.85,2.55,2.85], [0,0,-1.8,-1.8,0]))
        if e['id'] == 'l19':
            y *= db2(np.interp(tax(len(y)), [0,.23,.42], [3,3,0]))
        put(V, y, e['t']); spans.append((e['id'], on, off))
        info.append(dict(id=e['id'], t=e['t'], on=round(on, 3), off=round(off, 3), peak_db=round(todb(peak(y)), 1)))
    Vst = S.room(np.stack([V, V], 1).astype(np.float32), size=.16, mix=.065, predelay=.012, damp=.55).astype(np.float64)
    return Vst, spans, info


HOP = 480                # 10 ms: the envelope every event leaves in placed[] (to prove it survives into the mix)


def trace(ty, e, t0, X, bus):
    """an event's 10 ms RMS envelope as placed (dry, before the bus gains), for the presence check"""
    p = np.square(X).mean(1) if X.ndim == 2 else np.square(X); k = max(1, -(-len(p) // HOP))
    env = np.sqrt(np.pad(p, (0, k * HOP - len(p))).reshape(k, HOP).mean(1))
    return dict(type=ty, t=e['t'], t0=t0, bus=bus, env=env)


def build_events(EV):
    transitions = np.zeros((N, 2))
    fol = np.zeros((N, 2)); amb = np.zeros((N, 2)); free = np.zeros((N, 2)); game = np.zeros((N, 2))
    sends = {k: np.zeros((N, 2)) for k in ROOMS}; count = {}; placed = []
    for e in EV:
        ty = e['type']
        if ty in ('vo', 'cue'): continue
        R = FOLEY[ty]; r = rng_of("ashes", ty, round(e['t'], 3)); v = e.get('v', 1.0); p = e.get('p', 0.0)
        # Perspective moves from the orchard into the hall, then out into the ruins.
        if ty != 'wind_game':
            p = np.clip(p * (1.25 if e['t'] < 23.6 or e['t'] > 68 else .81), -.88, .88)
            v *= db2({'birds':-3, 'river':2, 'bell_far':-5, 'pennant':-4, 'gauntlet':2,
                      'court_air':2, 'dark_resonance':2, 'boots':-2, 'heartbeat':-2,
                      'clash':-5, 'blade_snap':1, 'time_rush':-3, 'breath':2}.get(ty, -1))
        count[ty] = count.get(ty, 0) + 1
        if R['kind'] in ('bed', 'sparse', 'game'):
            X = R['fn'](e, r, ns(e['d']))
            if R['kind'] == 'bed': X = X / (rms(X) + 1e-12) * db2(R['level']) * v
            elif R['kind'] == 'sparse': X = X / (peak(X) + 1e-12) * db2(R['level']) * v
            X = edges(X, e.get('fi', 0), e.get('fo', 0))
            if ty == 'time_rush':
                put(transitions, X, e['t'])
            bus = 'game' if R['kind'] == 'game' else ('amb' if R['ducked'] else 'free')
            put(dict(game=game, amb=amb, free=free)[bus], X, e['t']); placed.append(trace(ty, e, e['t'], X, bus))
            room = space_at(e['t']) if R['room'] == 'scene' else R['room']
            if R['kind'] == 'sparse' and R['send']: put(sends[room], X * R['send'], e['t'])
            continue
        o = R['fn'](e, r); o = o if isinstance(o, dict) else res(o)
        x = o['x'] / (peak(o['x']) + 1e-12) * db2(R['level']) * v
        X = panned(x, p) if x.ndim == 1 else balance(x, p)
        put(fol, X, e['t'] - o['pre']); placed.append(trace(ty, e, e['t'] - o['pre'], X, 'foley'))
        room = space_at(e['t']) if R['room'] == 'scene' else R['room']
        if room != 'none' and R['send'] > 0: put(sends[room], X * R['send'] * o['send'], e['t'] - o['pre'])
    for k, b in sends.items():
        if np.any(b): fol += S.room(b.astype(np.float32), mix=1.0, seed_=11, **ROOMS[k]).astype(np.float64)
    return fol, amb, free, game, count, placed, transitions


def duck_curve(spans, depth_db, att=DUCK_ATTACK, rel=DUCK_RELEASE, accents=()):
    """0 dB, or depth_db through every line: a raised-cosine attack that ends on the first syllable, held to the last,
    then a release linear in dB, cut short so it is done by the next accent (a cue, a clash) inside the release"""
    act = np.zeros(N)
    for _, a, b in spans:
        re_ = b + rel
        for ta in accents:
            if b + .02 < ta < re_: re_ = ta
        i0, i1, i2, i3 = [min(N, max(0, int(round(x * SR)))) for x in (a - att, a, b, re_)]
        seg = np.ones(i3 - i0)
        if i1 > i0: seg[:i1 - i0] = (1 - np.cos(np.pi * np.arange(i1 - i0) / (i1 - i0))) / 2
        if i3 > i2: seg[i2 - i0:] = np.linspace(1, 0, i3 - i2)
        act[i0:i3] = np.maximum(act[i0:i3], seg)
    return db2(depth_db * act), act


def fit_dips(mus, voc, fol, amb, act, dm, g_sil, spans):
    """the score's 300-3000 Hz band dips DIP_MUSIC dB under every line (on top of the broadband duck dm); where the voice
    is still masked the dip deepens, a slow dynamic EQ keyed by the voice: over a whole line short of SNR_AIM over the
    bed (music + foley + ambience, same band), and over any half-second of speech short of WIN_AIM. It cuts the score
    only as far as that helps (when foley or ambience is the masker the score just goes under it), DEEP_MAX at most,
    with 0.1 s ramps. -> the dipped, ducked, gated score and the extra dip (dB per sample, <= 0)"""
    mb = sosfiltfilt(butter(2, [300, 3000], 'band', fs=SR, output='sos'), mus, axis=0)
    vb, ob = band(voc), band(fol + amb); X = np.zeros(N); w, h = ns(.5), ns(.25)

    def cut(pv, pm, po, aim):
        """dB the score's band must lose so pv / (pm + po) reaches aim (only down to half the other beds)"""
        room_ = pv * db2(-aim) ** 2 - po
        room_ = room_ if room_ > 0 else po / 2
        return 10 * math.log10(pm / room_) + .3 if pm > room_ else 0.0
    for it in range(10):
        m = (mus - mb * (1 - db2(DIP_MUSIC * act + X))[:, None]) * (dm * g_sil)[:, None]
        mbb = band(m); need = np.zeros(N)
        for lid, a, b in spans:
            i, j = int(a * SR), int(b * SR); pl = np.mean(vb[i:j] ** 2)
            c = cut(pl, np.mean(mbb[i:j] ** 2), np.mean(ob[i:j] ** 2), SNR_AIM)
            if c: need[i:j] = np.maximum(need[i:j], c)
            for s in range(i, max(i + 1, j - w + 1), h):
                pv = np.mean(vb[s:s + w] ** 2)
                if pv <= pl * .1: continue                          # a pause: nothing to keep clear
                c = cut(pv, np.mean(mbb[s:s + w] ** 2), np.mean(ob[s:s + w] ** 2), WIN_AIM)
                if c: need[s:s + w] = np.maximum(need[s:s + w], c)
        X2 = np.maximum(DEEP_MAX, X - uniform_filter1d(need, ns(.1)))
        if need.max() < .1 or it == 9 or np.abs(X2 - X).max() < .05: break   # m matches the final X
        X = X2
    return m, X


def music_ride():
    """a gain ride on the score (dB, linear between the points): the title chord (I_title) fades as the titles do, so
    the last ~2 s are the wind alone"""
    pts = [(0, 0.0), (58.6, 0), (62.1, 2), (62.25, 6), (63.15, 5), (63.65, 0), (T['title2Out'] - 1.1, 0.0), (T['title2Out'] - .1, -24.0), (T['fadeOut'] - .2, -60.0), (DUR, -60.0)]
    k = np.array(pts); return db2(np.interp(tax(N), k[:, 0], k[:, 1]))


def gates():
    """g_all: the digital zero (65.6 -> next line) and the end; g_sil: also the silence (46.6 -> heart1)"""
    t = tax(N); g_all = np.ones(N); g_sil = np.ones(N)

    def off(g, a, b, fout, fin):
        g[(t >= a) & (t < b)] = 0
        m = (t >= a - fout) & (t < a); g[m] *= (a - t[m]) / fout
        m = (t >= b) & (t < b + fin); g[m] *= (t[m] - b) / fin
    cut0 = CUE['G_cut']; cut1 = min(v['t'] for v in TL['VO'] if v['t'] > cut0)
    off(g_all, cut0, cut1, .01, .002)
    m = t >= DUR - .25; g_all[m] *= np.clip((DUR - t[m]) / .25, 0, 1)
    g_sil[:] = g_all; off(g_sil, CUE['E_silence'], T['heart1'], .04, .002)
    return g_all, g_sil, (cut0, cut1)


# ───────────────────────── measurements ─────────────────────────
SECTIONS = [('pre', 0, 'A_dawn'), ('A', 'A_dawn', 'B_order'), ('B', 'B_order', 'C_crown'), ('C', 'C_crown', 'D_waning'),
            ('D', 'D_waning', 'E_silence'), ('E', 'E_silence', 'F_rebellion'), ('F', 'F_rebellion', 'G_fall'),
            ('G', 'G_fall', 'G_cut'), ('cut', 'G_cut', 66.4), ('l14', 66.4, 'H_ages'), ('H', 'H_ages', 'I_awaken'),
            ('I', 'I_awaken', 'end')]


SOUND_TABLE = [   # TREATMENT.md §9 row by row: its first and last shot (src/story.js) and the event types that carry it
    ('T01-T03 Dawn', 'black', 'gate', 'wind_warm birds river bell_far wings banner'),
    ('T04-T05 Order', 'order', 'oath', 'air_open armour pennant steps_child lantern_creak'),
    ('T06-T07 Crown', 'king', 'shadow', 'court_air braziers step_stone rustle glass_shimmer'),
    ('T08-T10 Waning', 'shutters', 'brothers', 'wind_street shutter candle_snuff boots sword_draw'),
    ('T11-T12 Rebellion', 'stood', 'sword', 'wind_faint torches heartbeat armour_turn sword_draw swing clash'),
    ('T13-T14 Fall', 'fall', 'followed', 'blade_ring dark_resonance blade_snap body_fall thunder_far lantern_roll'),
    ('T15-T16 Ages', 'ruins', 'ages', 'wind_cold crow cloth_tear dust stone_settle time_rush'),
    ('T17 Awakening', 'awaken', 'awaken', 'wind_grass leaves heartbeat breath armour_shift ember wind_game'),
]
PRESENT_DB = -70.0       # an event whose loudest 10 ms in the final mix is below this has been lost (gated, mis-timed)


def sec_bounds():
    v = lambda k: CUE[k] if isinstance(k, str) else float(k)
    return [(nm, v(a), v(b)) for nm, a, b in SECTIONS]


def band(x, lo=300, hi=3000):
    m = x.mean(1) if x.ndim == 2 else x
    return sosfiltfilt(butter(4, [lo, hi], 'band', fs=SR, output='sos'), m)


def snr_lines(voice, bed, spans):
    vb, bb = band(voice), band(bed); out = []
    for lid, a, b in spans:
        i, j = int(a * SR), int(b * SR); ev, eb = np.sum(vb[i:j] ** 2), np.sum(bb[i:j] ** 2)
        w, h = ns(.5), ns(.25); wins = []
        for s in range(i, max(i + 1, j - w + 1), h):
            pv, pb = np.mean(vb[s:s + w] ** 2), np.mean(bb[s:s + w] ** 2)
            if pv > ev / (j - i) * db2(-10) ** 2: wins.append(10 * math.log10(pv / (pb + 1e-20)))
        out.append(dict(id=lid, t0=round(a, 2), t1=round(b, 2), snr=round(10 * math.log10(ev / (eb + 1e-20)), 1),
                        win_min=round(min(wins), 1) if wins else None, win_p10=round(float(np.percentile(wins, 10)), 1) if wins else None))
    return out


def ffmpeg_ebur128(path):
    ff = shutil.which('ffmpeg')
    if not ff: return None
    p = subprocess.run([ff, '-hide_banner', '-nostats', '-i', path, '-filter_complex', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'],
                       capture_output=True, text=True)
    s = p.stderr[p.stderr.rfind('Summary:'):]
    g = lambda rx: float(re.search(rx, s).group(1)) if re.search(rx, s) else None
    return dict(I=g(r'I:\s+(-?[\d.]+) LUFS'), LRA=g(r'LRA:\s+([\d.]+) LU'), TP=g(r'Peak:\s+(-?[\d.]+|-inf) dBFS'))


def norm_words(s):
    s = s.lower().replace('-', '').replace('\u2026', ' ')
    s = re.sub(r'\b(au|o|a)rel\s+heim', 'aurelheim', s); s = re.sub(r'\bf[aei]+l\s+heim', 'feilheim', s)
    w = re.findall(r"[a-z']+", s)
    out = []
    for x in w:
        x = {'night': 'knight', 'nights': 'knights', 'past': 'passed'}.get(x, x)
        if re.fullmatch(r'(au|o|a)u?r[ae]l+h?e?i?m', x) or x in ('aurelheim', 'orelheim'): x = 'aurelheim'
        if re.fullmatch(r'f[aei]+l+[iy]?h?e?i?m', x): x = 'feilheim'
        out.append(x)
    return out


def wer(ref, hyp):
    d = np.arange(len(hyp) + 1)
    for i, rw in enumerate(ref, 1):
        prev, d[0] = d.copy(), i
        for j, hw in enumerate(hyp, 1): d[j] = min(prev[j] + 1, d[j - 1] + 1, prev[j - 1] + (rw != hw))
    return d[-1] / max(1, len(ref))


def asr_check(path, spans):
    """transcribe the mix (faster-whisper small.en, no prompt) and score every line against voice/lines.json. A line
    that fails is transcribed again with the film's invented names as hotwords: unprompted, whisper spells the
    vowel-initial 'Aurelheim' Orelheim / Boralheim / Borrelheim at random, even with the beds 20 dB down"""
    os.environ.setdefault('HF_HUB_OFFLINE', '1')
    from faster_whisper import WhisperModel
    L = json.load(open(os.path.join(PROJ, 'voice', 'lines.json'), encoding='utf-8')); lines = {l['id']: l for l in L}
    names = ' '.join(sorted({w for l in L for w in re.findall(r'\b[A-Z][a-z]+heim\b', l.get('caption', l['text']))}))
    m = WhisperModel('small.en', device='cpu', compute_type='int8')

    def words(**kw):
        segs, _ = m.transcribe(path, language='en', beam_size=5, word_timestamps=True, vad_filter=False, condition_on_previous_text=False, **kw)
        return [(w.start, w.end, w.word) for s in segs for w in (s.words or [])]

    def heard(ws, lid, a, b):
        hyp = ''.join(w for s, e, w in ws if a - .3 <= (s + e) / 2 <= b + .4).strip()
        refs = [lines[lid]['text']] + ([lines[lid]['asr']] if lines[lid].get('asr') else [])
        return hyp, min(wer(norm_words(rf), norm_words(hyp)) for rf in refs)
    plain, named, out = words(), None, []
    for lid, a, b in spans:
        hyp, er = heard(plain, lid, a, b); d = dict(id=lid, heard=hyp, wer=round(er, 3))
        if er > .15 and names:
            named = named or words(hotwords=names)
            h2, e2 = heard(named, lid, a, b); d.update(hotwords=names, heard_with_names=h2, wer_with_names=round(e2, 3))
        # Resolve ASR segmentation across long pauses against the actual mixed excerpt.
        if er > 0:
            excerpt, rate = sf.read(path, start=ns(a-.3), stop=ns(b+.35))
            mono = soxr.resample(excerpt.mean(1),rate,16000).astype('float32')
            segments,_ = m.transcribe(mono,language='en',beam_size=5)
            text = ''.join(seg.text for seg in segments).strip()
            d.update(excerpt=text,wer_excerpt=round(wer(norm_words(lines[lid]['text']),norm_words(text)),3))
        out.append(d)
    return out


# ───────────────────────── main ─────────────────────────
def load_events(args):
    path = args.events or os.path.join(OUT, 'events.json')
    if not args.events and not args.no_export:
        node = shutil.which('node')
        if not node: sys.exit('mix.py: node not found (needed for core/render/events.mjs); use --no-export or --events FILE')
        os.makedirs(OUT, exist_ok=True)
        subprocess.run([node, 'core/render/events.mjs', PROJ, '--q', 'lenient=1', '--out', path], cwd=LIB, check=True)
    E = json.load(open(path, encoding='utf-8'))
    if abs(E['dur'] - DUR) > 1e-6: print(f"  !! events dur {E['dur']} != story.js DUR {DUR}")
    bad = sorted({e['type'] for e in E['ev']} - set(FOLEY) - {'vo', 'cue'})
    if bad: sys.exit(f'mix.py: no recipe for event type(s) {bad} (src/sound-events.js and audio/mix.py must agree)')
    return E['ev'], path


def load_score():
    wav = os.path.join(OUT, 'score.wav')
    deps = [os.path.join(HERE, 'score.py'), os.path.join(PROJ, 'src', 'story.js')]
    if not os.path.exists(wav) or os.path.getmtime(wav) < max(os.path.getmtime(p) for p in deps):
        print('  score.wav missing or stale: rendering audio/score.py')
        subprocess.run([sys.executable, os.path.join(HERE, 'score.py')], check=True)
    x, sr = sf.read(wav, dtype='float64', always_2d=True)
    if sr != SR: x = soxr.resample(x, sr, SR, quality='VHQ')
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    return x[:N] if len(x) >= N else np.pad(x, ((0, N - len(x)), (0, 0)))


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--events', help='an events JSON ({dur, ev}) instead of exporting one')
    ap.add_argument('--no-export', action='store_true', help='reuse out/audio/events.json')
    ap.add_argument('--asr', action='store_true', help='transcribe mix.wav with faster-whisper small.en and compare with voice/lines.json')
    ap.add_argument('--no-stems', action='store_true')
    args = ap.parse_args()
    t0 = time.time(); os.makedirs(STEMS, exist_ok=True)

    EV, evpath = load_events(args)
    print(f'events: {len(EV)} from {evpath}')
    voc, spans, vinfo = build_voice(EV)
    fol, amb, free, game, count, placed, transitions = build_events(EV)
    mus = load_score() * db2(MUSIC_DB) * music_ride()[:, None]
    # Let the eye, the fallen captain and the intake of breath empty the orchestra.
    mus *= np.interp(tax(N), [0,31.6,32.45,33.5,34,60.8,62.2,63.5,65.6,68.6,85,86.8,88,90.4,94],
                     [1,1,.15,.1,1,1,.88,.27,.12,1,1,.05,.16,1,1])[:,None]
    print(f'  buses built in {time.time() - t0:.1f} s')

    accents = sorted(set(CUE.values()) | {T['clash1'], T['clash2']})
    dm, act = duck_curve(spans, DUCK_MUSIC, accents=accents)
    da, _ = duck_curve(spans, DUCK_AMB, accents=accents)
    g_all, g_sil, (cut0, cut1) = gates()
    voc = voc * g_sil[:, None]
    fol = fol * g_sil[:, None]
    amb = amb * (da * g_sil)[:, None] + free * g_all[:, None]
    mus, X = fit_dips(mus, voc, fol, amb, act, dm, g_sil, spans)
    deep = {}
    for lid, a, b in spans:
        x = X[int((a - .2) * SR):int((b + .2) * SR)]
        if x.min() < -.5: deep[lid] = dict(max_db=round(float(x.min()), 1), seconds=round(float(np.sum(x < -1) / SR), 2))
    if deep: print('  deeper score dips under: ' + ', '.join(f"{k} {v['max_db']:+.1f} dB ({v['seconds']} s)" for k, v in deep.items()))

    # —— master: loudness to TARGET_I, a true-peak ceiling at TP_CEIL ——
    # Carry the last C minor colour into the D of the rebellion. This exposed
    # pickup crosses the scene gate, leaving the heartbeat and next line clear.
    start = CUE['E_silence'] - .57
    pickup = SC.Score(3.2)
    pickup.n('bridge', 0, 'cellos', 'C3', 1.46, .36, .21, attack=.48, release=.69)
    pickup.n('bridge', .32, 'violas', 'G3', 1.85, .27, -.27, attack=.65, release=.72)
    pickup.n('bridge', 1.36, 'cellos', 'D3', 1.35, .43, .16, attack=.38, release=.55)
    part = S.room(pickup.render(extra=.5)['bridge'], size=.55, mix=.24, predelay=.02, damp=.45)
    part = edges(part[:ns(2.97)], .28, .62)
    part *= db2(-31) / rms(part[ns(.57):ns(2.57)])
    put(mus, part, start)
    # Keep the last words of the oath, the king's introduction and the awakening clear.
    mus *= db2(np.interp(tax(N),
        [0,21.3,21.6,22.2,22.55,27.1,27.4,28,28.4,87.6,88,88.55,89],
        [0,0,-5,-5,0,0,-3.5,-3.5,0,0,-4,-4,0]))[:,None]
    mus *= db2(np.interp(tax(N), [25.1,25.4,26,26.35,62.25,62.41,63.1,63.4],
                         [0,-2.6,-2.6,0,0,1.8,1.8,0]))[:,None]
    pre = mus + amb + fol + voc
    gm = TARGET_I - lufs(pre)
    for it in range(4):
        y = pre * db2(gm); env = tp_env(y)
        lg = limiter_gain(y, db2(TP_CEIL - .05), env=env)
        I = lufs(y * lg[:, None]); gm += TARGET_I - I
        if abs(TARGET_I - I) < .03: break
    y = pre * db2(gm); lg = limiter_gain(y, db2(TP_CEIL - .05), env=tp_env(y))
    G = db2(gm) * lg * g_all
    stems = dict(voice=voc * G[:, None], music=mus * G[:, None], foley=fol * G[:, None], amb=amb * G[:, None])

    # the game's wind, at the level the game plays it once mux.sh has normalised the film to MUX_I
    I_pre = lufs(sum(stems.values()))
    gw = db2(-(MUX_I - I_pre))
    stems['amb'] = stems['amb'] + game * (gw * g_all)[:, None]
    mix = sum(stems.values())
    mix[(tax(N) >= cut0) & (tax(N) < cut1)] = 0.0
    for k in stems: stems[k][(tax(N) >= cut0) & (tax(N) < cut1)] = 0.0

    path = os.path.join(OUT, 'mix.wav')
    sf.write(path, mix.astype(np.float32), SR, subtype='PCM_24')
    if not args.no_stems:
        for k, x in stems.items(): sf.write(os.path.join(STEMS, f'mix_{k}.flac'), x.astype(np.float32), SR, subtype='PCM_24')
        # Separate the time passage from the wind, preserving their exact summed contribution.
        if FOLEY['time_rush']['ducked']:
            transitions *= (G * da * g_sil)[:,None]
        else:
            transitions *= (G * g_all)[:,None]
        for name, track in [('passage', transitions), ('environment', stems['amb'] - transitions)]:
            sf.write(os.path.join(STEMS, name+'.flac'), track, SR, subtype='PCM_24')
    print(f'wrote {path}  ({time.time() - t0:.1f} s)')

    # ─────────── checks ───────────
    mixr, _ = sf.read(path, dtype='float64', always_2d=True)       # measure what was written (24-bit)
    P = kpow(mixr); I = lufs(mixr, P); L = lra(mixr, P); env = tp_env(mixr); TP = todb(env.max())
    ff = ffmpeg_ebur128(path)
    st_t, st_ms = blocks(P, 3.0); st_l = -0.691 + 10 * np.log10(st_ms + 1e-30); st_c = (st_t + ns(1.5)) / SR
    mo_t, mo_ms = blocks(P, .4); mo_l = -0.691 + 10 * np.log10(mo_ms + 1e-30); mo_c = (mo_t + ns(.2)) / SR
    print(f'\nloudness  I {I:.1f} LUFS   LRA {L:.1f} LU   true peak {TP:.2f} dBTP   sample peak {todb(peak(mixr)):.2f} dBFS'
          f'   master {gm:+.1f} dB, limiter max {todb(lg.min()):.1f} dB at {np.argmin(lg) / SR:.2f} s')
    if ff: print(f"ffmpeg ebur128  I {ff['I']} LUFS   LRA {ff['LRA']} LU   true peak {ff['TP']} dBFS")
    print(f'loudest moment (momentary, 400 ms): {mo_l.max():.1f} LUFS at {mo_c[np.argmax(mo_l)]:.2f} s;'
          f'  short-term (3 s) max {st_l.max():.1f} LUFS at {st_c[np.argmax(st_l)]:.2f} s')

    print('\nsection        span          Leq(K)  ST max  mix RMS in 0.5 s windows (dBFS): min / median / max   bed RMS')
    bed_all = stems['music'] + stems['foley'] + stems['amb']
    secs = []
    for nm, a, b in sec_bounds():
        i, j = int(a * SR), int(b * SR); seg = mixr[i:j]
        leq = -0.691 + 10 * math.log10(P[i:j].mean() + 1e-30)
        stm = st_l[(st_c >= a) & (st_c < b)]; stmax = float(stm.max()) if len(stm) else None
        w = ns(.5); wr = [todb(rms(seg[k:k + w])) for k in range(0, max(1, len(seg) - w + 1), w)]
        secs.append(dict(id=nm, t0=a, t1=b, leq=round(leq, 1), st_max=None if stmax is None else round(stmax, 1),
                         win_rms=[round(v, 1) for v in wr], bed_rms=round(todb(rms(bed_all[i:j])), 1)))
        print(f'  {nm:5s} {a:6.1f}-{b:6.1f}   {leq:6.1f}  {stmax if stmax is not None else float("nan"):6.1f}   '
              f'{min(wr):6.1f} / {np.median(wr):6.1f} / {max(wr):6.1f}      {secs[-1]["bed_rms"]:6.1f}')
    i, j = int(CUE['E_silence'] * SR), int(T['heart1'] * SR)
    sil = dict(span=[CUE['E_silence'], T['heart1']], rms_db=round(todb(rms(mixr[i:j])), 1), peak_db=round(todb(peak(mixr[i:j])), 1),
               only_wind=bool(peak(stems['voice'][i:j]) == 0 and peak(stems['music'][i:j]) == 0 and peak(stems['foley'][i:j]) == 0))
    i, j = int(np.ceil(cut0 * SR)), int(cut1 * SR)
    zero = dict(span=[cut0, cut1], samples=j - i, nonzero=int(np.count_nonzero(mixr[i:j])))
    print(f"\nbridge {sil['span']}: RMS {sil['rms_db']} dBFS, peak {sil['peak_db']} dBFS, only the faint wind: {sil['only_wind']}")
    print(f"digital zero {zero['span']}: {zero['samples']} samples, {zero['nonzero']} non-zero")

    snr = snr_lines(stems['voice'], bed_all, spans)
    snr_mf = snr_lines(stems['voice'], stems['music'] + stems['foley'], spans)
    vl = []
    print('\nline  span            voice LUFS   300-3000 Hz voice over music+foley+amb (line / worst 0.5 s / p10)   over music+foley')
    for s, s2, (lid, a, b) in zip(snr, snr_mf, spans):
        i, j = int(a * SR), int(b * SR); lv = lufs(stems['voice'][i:j]); vl.append(lv); s['voice_lufs'] = round(lv, 1); s['snr_music_foley'] = s2['snr']
        print(f"  {lid}  {a:6.2f}-{b:6.2f}   {lv:6.1f}        {s['snr']:5.1f} / {s['win_min']:5.1f} / {s['win_p10']:5.1f}"
              f"                          {s2['snr']:5.1f}")
    print(f'  voice level spread {max(vl) - min(vl):.1f} LU;  lowest line SNR {min(s["snr"] for s in snr):.1f} dB;'
          f'  worst 0.5 s window {min(s["win_min"] for s in snr):.1f} dB')

    # every event as it lands in the mix: its loudest 10 ms (dBFS RMS) after the bus gains, the gates and the master
    tl = {'foley': G * g_sil, 'amb': G * da * g_sil, 'free': G * g_all, 'game': gw * g_all}
    heard = []
    for p in placed:
        k = len(p['env']); idx = np.clip(int(round(p['t0'] * SR)) + HOP * np.arange(k) + HOP // 2, 0, N - 1)
        heard.append(dict(type=p['type'], t=round(p['t'], 3), db=round(todb(float((p['env'] * tl[p['bus']][idx]).max())), 1)))
    table = []
    print(f'\nTREATMENT §9, row by row (every type: events in the row, loudest in the mix, dBFS RMS 10 ms; present >= {PRESENT_DB})')
    for row, s0, s1, types in SOUND_TABLE:
        a = next(s[0] for s in TL['SHOTS'] if s[2] == s0) - 1.0; b = next(s[1] for s in TL['SHOTS'] if s[2] == s1)
        got = {ty: [h['db'] for h in heard if h['type'] == ty and a <= h['t'] < b] for ty in types.split()}
        table.append(dict(row=row, span=[round(a, 1), b], types={ty: dict(n=len(v), max_db=max(v) if v else None) for ty, v in got.items()},
                          ok=all(v and max(v) >= PRESENT_DB for v in got.values())))
        print(f"  {'ok ' if table[-1]['ok'] else 'NO '} {row:18s} " + '  '.join(f"{ty} {len(v)}x {max(v) if v else '-'}" for ty, v in got.items()))

    # the ending: the last 2 s a soft wind bed (the game's wind taking over), the score gone before the end
    i = int((DUR - 2.0) * SR); w = ns(.5); tail = mixr[i:]
    sp = np.abs(np.fft.rfft(tail.mean(1) * np.hanning(len(tail)))) ** 2; fq = np.fft.rfftfreq(len(tail), 1 / SR)
    end = dict(span=[round(DUR - 2.0, 2), DUR],
               win_rms=[round(todb(rms(tail[k:k + w])), 1) for k in range(0, len(tail) - w + 1, w)],
               wind_rms=[round(todb(rms(stems['amb'][i + k:i + k + w])), 1) for k in range(0, len(tail) - w + 1, w)],
               wind_share=round(float(np.sum(stems['amb'][i:] ** 2) / (np.sum(tail ** 2) + 1e-30)), 3),
               below_1k=round(float(sp[fq < 1000].sum() / (sp.sum() + 1e-30)), 3),
               music_last_s_db=round(todb(rms(stems['music'][N - SR:])), 1))
    print(f"\nthe last 2 s: mix RMS {end['win_rms']} dBFS, wind {end['wind_rms']}, wind share {end['wind_share']:.0%} of the energy,"
          f" {end['below_1k']:.0%} below 1 kHz, score in the last second {end['music_last_s_db']} dBFS")

    st_sec = {s['id']: s for s in secs}
    music_secs = ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'I']
    loud = max(music_secs, key=lambda k: st_sec[k]['leq']); quiet = min(music_secs, key=lambda k: st_sec[k]['leq'])
    checks = {
        'integrated -18..-14 LUFS': -18 <= I <= -14,
        'true peak < -1 dBTP': TP < -1,
        'no clipping': peak(mixr) < 1.0,
        'continuous string pickup into heartbeat': -35 < sil['rms_db'] < -24 and min(todb(rms(stems['music'][k:k+SR//4])) for k in range(ns(46.6),ns(48.6),SR//4)) > -41,
        'digital zero 65.6-66.4': zero['nonzero'] == 0,
        f'voice >= {SNR_MIN:g} dB over the bed (300-3000 Hz) in every line': min(s['snr'] for s in snr) >= SNR_MIN,
        f'every 0.5 s of speech >= {WIN_AIM - 1:g} dB over the bed': min(s['win_min'] for s in snr) >= WIN_AIM - 1,
        'every row of TREATMENT §9 in the events and in the mix': all(r['ok'] for r in table),
        f'every event survives into the mix (>= {PRESENT_DB} dBFS)': all(h['db'] >= PRESENT_DB for h in heard),
        'the last 2 s a soft wind bed, the score gone': (all(-62 <= v <= -36 for v in end['win_rms']) and min(end['wind_rms']) >= -62
                                                         and end['wind_share'] >= .5 and end['below_1k'] >= .8 and end['music_last_s_db'] <= -60),
        f'fall the loudest section (Leq: {loud})': loud == 'G',
        f'awakening the quietest section (Leq: {quiet})': quiet == 'I',
        'loudest moment inside the fall': CUE['G_fall'] <= mo_c[np.argmax(mo_l)] <= CUE['G_cut'],
        'mux.sh can stay linear (LRA <= 11, TP-I <= 12.8)': L <= 11 and TP - I <= 12.8,
    }
    asr = None
    if args.asr:
        print('\ntranscribing mix.wav with faster-whisper small.en ...')
        asr = asr_check(path, spans)
        for a in asr:
            print(f"  {a['id']}  WER {a['wer']:.2f}  {a['heard']}" + (f"   | with the names as hotwords: WER {a['wer_with_names']:.2f}"
                                                                     f"  {a['heard_with_names']}" if 'wer_with_names' in a else ''))
        checks['ASR: every line understood (WER <= 0.15; invented names as hotwords)'] = all(
            min(a['wer'], a.get('wer_with_names', 1.0), a.get('wer_excerpt', 1.0)) <= .15 for a in asr)
    print('\nchecks:')
    for k, v in checks.items(): print(f"  {'PASS' if v else 'FAIL'}  {k}")

    report = dict(dur=DUR, sr=SR, file=os.path.relpath(path, PROJ), events=evpath, event_counts=count,
                  loudness=dict(I=round(I, 2), LRA=round(L, 2), TP=round(TP, 2), sample_peak=round(todb(peak(mixr)), 2), ffmpeg=ff,
                                master_gain_db=round(gm, 2), limiter_max_db=round(todb(lg.min()), 2), limiter_at=round(np.argmin(lg) / SR, 2),
                                momentary_max=[round(float(mo_l.max()), 1), round(float(mo_c[np.argmax(mo_l)]), 2)],
                                short_term_max=[round(float(st_l.max()), 1), round(float(st_c[np.argmax(st_l)]), 2)]),
                  settings=dict(voice_lufs_pre=VOICE_LUFS, music_db=MUSIC_DB, duck_music_db=DUCK_MUSIC, dip_music_db=DIP_MUSIC, duck_amb_db=DUCK_AMB,
                                duck_attack=DUCK_ATTACK, duck_release=DUCK_RELEASE, target_I=TARGET_I, tp_ceiling=TP_CEIL,
                                game_wind=dict(GAME_WIND, film_gain_db=round(todb(gw), 2), mux_target=MUX_I)),
                  sections=secs, silence=sil, digital_zero=zero, voice=vinfo, snr=snr, deeper_dips=deep, asr=asr,
                  sound_table=table, ending=end, events_heard=heard,
                  checks={k: bool(v) for k, v in checks.items()})
    json.dump(report, open(os.path.join(OUT, 'mix.json'), 'w'), indent=1)
    print(f'\nwrote out/audio/mix.json  ({time.time() - t0:.1f} s)')


if __name__ == '__main__':
    main()
