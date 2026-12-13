// Props that recur across tableaux, drawn once here so every shot shows the same object:
// the captain's lantern (the protected amber light), the Royal Order's sun device, and its banner (golden and torn).
import { canvas, path, cel, line, ribbon, flutter, rgba, mix, rng, TAU } from '../cel.js';
import { AMBER, CRIMSON } from '../pal.js';

// ——— The lantern ———
// Local units: the lantern is 100 tall from the top of its ring (0,0) to the bottom of its base (0,100).
// (x, y) = the ring's top in screen px; o.s = screen px per 100 units; o.rot = swing (rad, about the ring);
// o.lit = flame 0..1 (0 = dark glass, used only where the story wants it); o.t = time for the flicker;
// o.ember = 0..1 a low ember instead of a full flame (the waking, T17). P = a colour model from pal.js.
// The flame and its glow are protected colours: they never take the shot's lighting.
export function lantern(g, e, P, x, y, o = {}) {
  const s = (o.s ?? 60) / 100, rot = o.rot ?? 0, lit = o.lit ?? 1, t = o.t ?? 0;
  const fl = 1 + .08 * Math.sin(t * 19) + .05 * Math.sin(t * 31 + 1.3);        // flicker on ones
  const B = P.brass, line_ = B.l;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const lw = 2.4 / Math.max(.35, s);
  // ring and hook
  g.strokeStyle = line_; g.lineWidth = 5; g.beginPath(); g.arc(0, 6, 7, 0, TAU); g.stroke();
  g.strokeStyle = B.f; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 6, 7, 0, TAU); g.stroke();
  // cap: dome + flared rim
  cel(g, [[-20, 26, 1], [-14, 15], [0, 11], [14, 15], [20, 26, 1]], { f: B.f, s: B.s, so: [5, 3], h: B.h, ho: [-3, -2], l: line_, lw });
  cel(g, [[-26, 26, 1], [26, 26, 1], [22, 32, 1], [-22, 32, 1]], { f: B.f, s: B.s, so: [4, 2], l: line_, lw });
  // glass body
  // the glass is backlit by its flame (透過光): a flat warm fill, a hard brighter core around the flame, a darker far side
  const glow = lit * (o.ember != null ? .35 + .5 * o.ember : 1);
  const glass = lit > 0 ? mix('#3a2a24', '#e0903a', glow) : '#34364a';
  cel(g, [[-20, 32, 1], [20, 32, 1], [20, 76, 1], [-20, 76, 1]], { f: glass, s: lit > 0 ? mix(glass, '#2a1408', .45) : '#22232f', so: [9, 0],
    h: lit > 0 ? mix(glass, AMBER.f, .7) : glass, hi: lit > 0 ? [[[-11, 46], [-4, 40], [4, 40], [11, 46], [11, 70], [-11, 70]]] : [], l: line_, lw });
  // flame (protected): teardrop + core
  if (lit > 0) {
    const fh = (o.ember != null ? 8 + 14 * o.ember : 22) * fl * lit;
    cel(g, [[0, 66 - fh * 1.2], [7, 62 - fh * .3], [6, 68], [0, 71], [-6, 68], [-7, 62 - fh * .3]], { f: AMBER.f, l: mix(AMBER.deep, '#5a2a0a', .4), lw: lw * .7 });
    cel(g, [[0, 66 - fh * .7], [3.5, 64 - fh * .1], [0, 69], [-3.5, 64 - fh * .1]], { f: AMBER.core });
  }
  // bars and base
  for (const bx of [-20, -7, 7, 20]) line(g, [[bx, 32], [bx, 76]], line_, Math.abs(bx) > 10 ? 3.2 : 2.2);
  for (const bx of [-7, 7]) line(g, [[bx, 33], [bx, 75]], B.f, 1.2);
  cel(g, [[-24, 76, 1], [24, 76, 1], [18, 90, 1], [-18, 90, 1]], { f: B.f, s: B.s, so: [4, 3], h: B.h, ho: [-2, -2], l: line_, lw });
  cel(g, [[-12, 90, 1], [12, 90, 1], [9, 100, 1], [-9, 100, 1]], { f: B.s, l: line_, lw });
  g.restore();
  // glow on the emissive canvas, at the flame's screen position
  if (lit > 0 && e) {
    const [fx, fy] = lanternFlame(x, y, o);
    const r = (o.glowR ?? .95) * 100 * s * (o.ember != null ? .5 + .5 * o.ember : 1) * fl;
    const gr = e.createRadialGradient(fx, fy, 0, fx, fy, r);
    gr.addColorStop(0, rgba(AMBER.core, .7 * lit)); gr.addColorStop(.3, rgba(AMBER.glow, .3 * lit)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    e.save(); e.globalCompositeOperation = 'lighter'; e.fillStyle = gr; e.fillRect(fx - r, fy - r, r * 2, r * 2); e.restore();
  }
}
// Where the flame is, in screen px, for a lantern drawn with the same (x, y, o): to place light on nearby cels.
export function lanternFlame(x, y, o = {}) { const s = (o.s ?? 60) / 100, rot = o.rot ?? 0; return [x - Math.sin(rot) * 62 * s, y + Math.cos(rot) * 62 * s]; }

// ——— The sun device of the Royal Order ———
// A sun in splendour: a disc with sixteen rays, alternately straight and flame-waved. (cx, cy) centre, r = ray radius.
// col = { f, s, l } (gold); bg = the field colour behind it (for the disc's inner ring).
export function sunDevice(g, cx, cy, r, col, o = {}) {
  const n = 16, rd = r * .42;
  g.save(); g.translate(cx, cy); g.rotate(o.rot ?? 0);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU - Math.PI / 2, a1 = a - TAU / n / 2.2, a2 = a + TAU / n / 2.2;
    const long = i % 2 === 0 ? r : r * .78;
    pts.push([Math.cos(a1) * rd * 1.12, Math.sin(a1) * rd * 1.12, 1]);
    if (i % 2 === 0) pts.push([Math.cos(a) * long, Math.sin(a) * long, 1]);
    else { const am = a + .07; pts.push([Math.cos(am - .1) * long * .75, Math.sin(am - .1) * long * .75], [Math.cos(a) * long, Math.sin(a) * long, 1], [Math.cos(am + .02) * long * .82, Math.sin(am + .02) * long * .82]); }
    pts.push([Math.cos(a2) * rd * 1.12, Math.sin(a2) * rd * 1.12, 1]);
  }
  const lw = o.lw ?? Math.max(1.2, r * .04);
  cel(g, pts, { f: col.f, s: col.s, so: [r * .05, r * .06], l: col.l, lw });
  cel(g, (() => { const p = new Path2D(); p.arc(0, 0, rd, 0, TAU); return p; })(), { f: col.f, s: col.s, so: [r * .06, r * .07], h: col.h, ho: [-r * .04, -r * .05], l: col.l, lw });
  if (o.bg) { g.strokeStyle = o.bg; g.lineWidth = Math.max(1, r * .035); g.beginPath(); g.arc(0, 0, rd * .74, 0, TAU); g.stroke(); }
  g.restore();
}

// ——— The banner ———
// A long hanging banner with a swallow-tailed foot: sky blue, a gold border, the sun device. It hangs from a gold
// crossbar at (x, y) (top centre) with width w and height h, and ripples sideways along its height.
// o: { t (time; the ripple is a cycle on twos: pass q12(t)), wind 0..1, P (colour model), torn 0..1 (frayed foot,
//      holes, faded), crimson 0..1 (corrupted trim), seed, light [dx,dy] }
const [BC, BG] = canvas(900, 1800), [FC, FG] = canvas(900, 1800);   // FC: a torn banner's loose flap
export function banner(g, x, y, w, h, o = {}) {
  const P = o.P, t = o.t ?? 0, wind = o.wind ?? .5, torn = o.torn ?? 0, R = rng(o.seed ?? 7);
  const pad = 60, sc = Math.min(1, 780 / w, 1640 / h), W2 = w * sc, H2 = h * sc;
  BG.setTransform(1, 0, 0, 1, 0, 0); BG.clearRect(0, 0, 900, 1800);
  BG.save(); BG.translate(pad + W2 * .1, pad);
  const amp = W2 * .05 * (.4 + wind), ph = t * 5.2;
  const dx = v => Math.sin(v / H2 * 2.4 * Math.PI - ph) * amp * Math.pow(v / H2, .9);   // sway grows toward the foot
  const N = 18, Lp = [], Rp = [];
  for (let i = 0; i <= N; i++) { const v = i / N * H2 * .86; Lp.push([dx(v), v]); Rp.push([W2 + dx(v), v]); }
  const tail = H2 * .14, fv = H2 * .86;
  const foot = torn > 0
    ? Array.from({ length: 9 }, (_, i) => { const u = 1 - i / 8, vv = fv + tail * (i % 2 ? .25 : .7 + R() * .3) * (1 - torn * .5) + (R() - .5) * 18 * torn; return [W2 * u + dx(vv), vv, 1]; })
    : [[W2 + dx(fv + tail), fv + tail, 1], [W2 * .5 + dx(fv + tail * .35), fv + tail * .35, 1], [dx(fv + tail), fv + tail, 1]];
  // outline: top edge, the right edge down, the foot right → left, the left edge up
  const pts = [[Lp[0][0], 0, 1], [Rp[0][0], 0, 1], ...Rp.slice(1), ...foot, ...Lp.slice(1).reverse()];
  const fade = torn * .7, crim = o.crimson ?? 0;
  const sky = { f: mix(P.sky.f, '#3a3a4e', fade), s: mix(P.sky.s, '#24243a', fade), l: P.sky.l };
  const trim = { f: mix(mix(P.gold.f, CRIMSON.f, crim), '#6a6050', fade), s: mix(mix(P.gold.s, CRIMSON.deep, crim), '#3a3428', fade), h: mix(P.gold.h, '#8a8070', fade), l: P.gold.l };
  const Ppath = path(pts);
  // folds: hard shadow lenses that travel with the ripple
  const folds = [];
  for (let k = 0; k < 3; k++) {
    const fx = W2 * (.22 + k * .3), sw = W2 * .07 * (1 + .5 * Math.sin(ph + k * 2.1));
    const f = []; for (let i = 0; i <= 10; i++) { const v = i / 10 * (H2 * .98); f.push([fx + dx(v) + Math.sin(v / H2 * 6 - ph + k) * sw * .4 - sw * (.5 - Math.abs(i / 10 - .5)), v]); }
    for (let i = 10; i >= 0; i--) { const v = i / 10 * (H2 * .98); f.push([fx + dx(v) + Math.sin(v / H2 * 6 - ph + k) * sw * .4 + sw * (.5 - Math.abs(i / 10 - .5)) * .3, v]); }
    folds.push(f);
  }
  cel(BG, Ppath, { f: sky.f, s: sky.s, sh: folds, l: sky.l, lw: 3 });
  // border: an inset band following the outline (drawn as a thick stroke clipped inside)
  BG.save(); BG.clip(Ppath); BG.strokeStyle = trim.f; BG.lineWidth = W2 * .11; BG.lineJoin = 'round'; BG.stroke(Ppath);
  BG.strokeStyle = trim.s; BG.lineWidth = W2 * .025; BG.globalAlpha = .9; BG.translate(W2 * .012, 0); BG.stroke(Ppath); BG.restore();
  BG.strokeStyle = sky.l; BG.lineWidth = 3; BG.lineJoin = 'round'; BG.stroke(Ppath);
  // the device, carried by the ripple
  const dv = H2 * .36; sunDevice(BG, W2 * .5 + dx(dv), dv, W2 * .3, trim, { bg: sky.f, rot: Math.sin(ph) * .02 });
  // torn: a long rip up from the foot to about 45% of the height, its left flap shorter (torn off on a slant, which
  // takes the lower corner) and swung aside, a hole through the device's edge, frayed edges, wear holes (all cut
  // through), crimson moss creeping up from the foot
  if (torn > 0) {
    const jag = (x0, y0, x1, y1, n, amp) => { const p = []; for (let i = 0; i <= n; i++) { const u = i / n; p.push([x0 + (x1 - x0) * u + (i && i < n ? (R() - .5) * amp : 0), y0 + (y1 - y0) * u, 1]); } return p; };
    const blob = (hx, hy, hr, n = 9) => { const p = []; for (let k = 0; k < n; k++) { const a = k / n * TAU, rr = hr * (.55 + R() * .75); p.push([hx + Math.cos(a) * rr, hy + Math.sin(a) * rr * 1.3, 1]); } return p; };
    BG.save(); BG.globalCompositeOperation = 'destination-out';
    // the hole through the device's lower edge (about a fifth of the width), and smaller wear holes
    BG.fill(path(blob(W2 * .64 + dx(dv + W2 * .2), dv + W2 * .2, W2 * .1 * torn)));
    for (let i = 0; i < Math.round(2 + torn * 3); i++) BG.fill(path(blob(W2 * (.15 + R() * .7) + dx(H2 * .5), H2 * (.12 + R() * .5), W2 * (.025 + R() * .05) * torn, 7)));
    // frayed edges: small notches bitten out of both sides
    for (let i = 0; i < Math.round(10 * torn); i++) {
      const vy = H2 * (.08 + R() * .76), side = i % 2, d = W2 * (.02 + R() * .035), hh = 5 + R() * 12;
      const ex = side ? W2 + dx(vy) : dx(vy), sg = side ? -1 : 1;
      BG.fill(path([[ex - sg * 4, vy - hh, 1], [ex + sg * d, vy + (R() - .5) * hh, 1], [ex - sg * 4, vy + hh, 1]]));
    }
    // the rip: a ragged gap from the foot up to its top
    const rx = W2 * .43, ry = H2 * (1 - .55 * torn), yb = fv + tail + 60;
    const ripL = jag(rx, ry, rx - W2 * .045 + dx(fv), yb, 9, 9), ripR = jag(rx + 2, ry + 6, rx + W2 * .035 + dx(fv), yb, 9, 9);
    BG.fill(path([...ripL, ...ripR.reverse()]));
    BG.restore();
    // the left flap: lift it out, tear its foot off on a slant (the lower corner goes with it), hang it back swung aside
    const flap = [[-60, ry - 4, 1], [rx, ry - 4, 1], ...jag(rx, ry, rx - W2 * .045 + dx(fv), yb, 9, 0).slice(1), [-60, yb, 1]];
    FG.save(); FG.setTransform(1, 0, 0, 1, 0, 0); FG.clearRect(0, 0, 900, 1800);
    FG.setTransform(1, 0, 0, 1, pad + W2 * .1, pad); FG.clip(path(flap));
    FG.setTransform(1, 0, 0, 1, 0, 0); FG.drawImage(BC, 0, 0);
    FG.setTransform(1, 0, 0, 1, pad + W2 * .1, pad); FG.globalCompositeOperation = 'destination-out';
    FG.fill(path([...jag(-60, fv - H2 * .1 * torn, rx + 10, fv + tail * .15, 7, 16), [rx + 10, yb, 1], [-60, yb, 1]]));
    FG.restore();
    BG.save(); BG.globalCompositeOperation = 'destination-out'; BG.fill(path(flap)); BG.restore();
    BG.save(); BG.translate(rx, ry); BG.rotate(.075 * torn + .012 * Math.sin(ph * .7)); BG.translate(-rx, -ry);
    BG.drawImage(FC, -(pad + W2 * .1), -pad); BG.restore();
    if (o.moss) { BG.save(); BG.clip(Ppath); BG.globalCompositeOperation = 'source-atop';
      // lichen creeping up from the foot: low crusts of small overlapping lobes hugging the hem, dark wine on the cloth,
      // a little lighter on their tops (crusts, not drops: no bright points, nothing running down)
      const dark = mix(CRIMSON.deep, '#24101a', .5), top = mix(CRIMSON.deep, '#6a3e48', .3);
      for (let i = 0; i < 7; i++) {
        const my = fv + tail * (.12 + R() * .3), mx = W2 * (.06 + i / 6 * .88) + (R() - .5) * 30 + dx(my), wd = 30 + R() * 36;
        for (let k = 0; k < 14; k++) { const u = R() - .5, hi = k >= 10, ly = my - (hi ? 10 + R() * 8 : R() * 14) * (1 - Math.abs(u) * 1.6);
          BG.fillStyle = hi ? top : dark; BG.beginPath(); BG.ellipse(mx + u * wd, ly, 5 + R() * 6, 3 + R() * 3.5, R() * 3, 0, TAU); BG.fill(); }
      }
      BG.restore(); }
  }
  BG.restore();
  // crossbar with finials (not cut by the holes)
  // BC holds the banner at scale sc with its top-left at (pad + W2·0.1, pad): map that onto (x − w/2, y)
  g.drawImage(BC, x - w / 2 - (pad + W2 * .1) / sc, y - pad / sc, 900 / sc, 1800 / sc);
  const bw = w * 1.18, by = y - h * .012;
  cel(g, [[x - bw / 2, by - 8, 1], [x + bw / 2, by - 8, 1], [x + bw / 2, by + 8, 1], [x - bw / 2, by + 8, 1]], { f: o.torn ? mix(P.gold.f, '#5a5040', .5) : P.gold.f, s: P.gold.s, so: [0, 5], h: P.gold.h, ho: [0, -4], l: P.gold.l, lw: 2.5 });
  for (const sx of [-1, 1]) cel(g, [[x + sx * bw / 2, by - 14], [x + sx * (bw / 2 + 16), by, 1], [x + sx * bw / 2, by + 14], [x + sx * (bw / 2 - 8), by, 1]], { f: P.gold.f, s: P.gold.s, so: [0, 4], l: P.gold.l, lw: 2.2 });
}
