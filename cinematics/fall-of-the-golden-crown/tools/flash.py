# Flash check over a whole film (WCAG 2.3.1 "Three Flashes or Below Threshold", the general and red flash thresholds).
# Usage: python flash.py <video> [out.json]
# Decodes the video at 640x360 (a third of 1080p), converts to linear light and measures, frame by frame:
#   the mean relative luminance of the whole frame and of 25 windows (213x120 at a stride of 107x60), each about
#   one 10-degree field of view at a normal viewing distance (WCAG's 341x256 px at 1024x768, scaled to 1080p);
#   the red ratio R/(R+G+B) and the u'v' chromaticity of each window (the WCAG 2.2 working definition of red).
# A transition is a change of relative luminance of 0.10 or more between alternating extremes (with hysteresis),
# with the darker state below 0.80; a flash is a pair of opposing transitions. WCAG allows no more than three flashes
# in any one second; the check reports the most transitions inside any 1 s window, full frame and per window.
# Run on the clean master and the game's MP4 (QA.md §5): $LIB/.venv/Scripts/python.exe -I tools/flash.py out/master-clean.mp4
import json, subprocess, sys
import numpy as np

src = sys.argv[1]
out = sys.argv[2] if len(sys.argv) > 2 else None
W, H, FPS = 640, 360, 24
cmd = ['ffmpeg', '-v', 'error', '-i', src, '-vf', f'scale={W}:{H}:flags=area,format=rgb24', '-f', 'rawvideo', '-']
p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
lut = np.array([(c / 255 / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4) for c in range(256)], dtype=np.float32)
WX, WY, SX, SY = 213, 120, 107, 60
wins = [(x, y) for y in range(0, H - WY + 1, SY) for x in range(0, W - WX + 1, SX)]
L, R = [], []
WL, WR, WG, WB = [], [], [], []
n = 0
while True:
    buf = p.stdout.read(W * H * 3)
    if len(buf) < W * H * 3: break
    im = np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    lin = lut[im]
    Y = lin[..., 0] * .2126 + lin[..., 1] * .7152 + lin[..., 2] * .0722
    L.append(float(Y.mean())); R.append(float(lin[..., 0].mean()))
    wl, wr, wg, wb = [], [], [], []
    for x, y in wins:
        s = (slice(y, y + WY), slice(x, x + WX))
        wl.append(float(Y[s].mean())); wr.append(float(lin[..., 0][s].mean())); wg.append(float(lin[..., 1][s].mean())); wb.append(float(lin[..., 2][s].mean()))
    WL.append(wl); WR.append(wr); WG.append(wg); WB.append(wb)
    n += 1
p.wait()
L, R = np.array(L), np.array(R)
WL, WR, WG, WB = map(np.array, (WL, WR, WG, WB))

def extrema(x, eps=0.004):
    idx = [0]; d = 0; ext = 0
    for i in range(1, len(x)):
        if d >= 0 and x[i] >= x[ext]: ext = i; d = 1 if x[i] > x[idx[-1]] + 1e-9 else d
        elif d <= 0 and x[i] <= x[ext]: ext = i; d = -1 if x[i] < x[idx[-1]] - 1e-9 else d
        if d == 1 and x[i] < x[ext] - eps: idx.append(ext); ext = i; d = -1
        elif d == -1 and x[i] > x[ext] + eps: idx.append(ext); ext = i; d = 1
    if idx[-1] != ext: idx.append(ext)
    return idx

def transitions(x, thr=0.10, dark=0.80):
    e = extrema(x); T = []
    for a, b in zip(e, e[1:]):
        dx = x[b] - x[a]
        if abs(dx) >= thr and min(x[a], x[b]) < dark: T.append((a, b, float(dx)))
    return T

def worst(T):
    best = (0, None)
    for a, b, dx in T:
        t0 = b / FPS; c = sum(1 for _, bb, _ in T if t0 <= bb / FPS < t0 + 1)
        if c > best[0]: best = (c, round(t0, 3))
    return best

def uv(r, g, b):
    X = .4124 * r + .3576 * g + .1805 * b; Yy = .2126 * r + .7152 * g + .0722 * b; Z = .0193 * r + .1192 * g + .9505 * b
    d = X + 15 * Yy + 3 * Z + 1e-9; return 4 * X / d, 9 * Yy / d

full = transitions(L)
rep = {'frames': n, 'seconds': round(n / FPS, 3), 'full_transitions': len(full), 'full_worst_1s': worst(full),
       'full_list': [(round(a / FPS, 3), round(b / FPS, 3), round(dx, 3)) for a, b, dx in full]}
wmax = (0, None, None); redmax = (0, None, None); per = []
for w in range(len(wins)):
    t = worst(transitions(WL[:, w]))
    if t[0] > wmax[0]: wmax = (t[0], t[1], w)
    ratio = WR[:, w] / (WR[:, w] + WG[:, w] + WB[:, w] + 1e-9); u, v = uv(WR[:, w], WG[:, w], WB[:, w])
    e = extrema(ratio, .01); RT = []
    for a, b in zip(e, e[1:]):
        if max(ratio[a], ratio[b]) >= .8 and np.hypot(u[a] - u[b], v[a] - v[b]) > .2: RT.append((a, b, float(ratio[b] - ratio[a])))
    t2 = worst(RT)
    if t2[0] > redmax[0]: redmax = (t2[0], t2[1], w)
rep['window_worst_1s'] = {'transitions': wmax[0], 'at': wmax[1], 'window': wmax[2], 'flashes': wmax[0] / 2}
rep['red_worst_1s'] = {'transitions': redmax[0], 'at': redmax[1], 'window': redmax[2], 'flashes': redmax[0] / 2}
rep['verdict'] = 'pass' if wmax[0] / 2 <= 3 and redmax[0] / 2 <= 3 else 'CHECK'
if out: json.dump(rep, open(out, 'w'), indent=1)
print(json.dumps({k: v for k, v in rep.items() if k != 'full_list'}))
