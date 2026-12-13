// Derived from Lemo-Opuscar styles/cel-anime-80s/demo/head80.js (MIT; its copyright notice and licence are in ../LICENSE-lemo-opuscar.txt).
// King Aldric the Radiant (TREATMENT.md §1, §5): old; long white hair and beard in sharp locks over a darker
// under-layer with crisp highlight streaks; a tall gold crown of sun-ray points with a crimson jewel at its heart;
// ivory robes over gold plate (pauldrons, gorget), a mantle lined in sky blue; almond eyes under heavy white brows,
// grey-blue with a faint crimson tint. Noble and composed, never a ranting villain.
// Built the 80s way (the demo's head80: a long egg-shaped head, the cheekbone turn in 3/4, the nose as a shadow plane
// plus one stroke, tall layered irises with two highlights, coloured lines, never black), aged with a few hard
// wrinkle lines (crow's feet, a brow furrow, nasolabial folds), slightly hollow cheeks and a long straight nose.
//
//   aldricBust(g, e, P, o)    head and shoulders in 3/4 (T07 The Shadow)
//   aldricEye(g, e, P, o)     one eye in extreme close-up, filling the frame (T07, the crimson glint)
//   aldricThrone(g, e, P, o)  the full figure seated, frontal and symmetric, small in frame (T06 The Radiant King)
//
// All three draw the figure into a private buffer, then paste it onto g. If e (the emissive canvas) is given they also
// stamp the figure's silhouette into it (so a sun behind him never glows through him) and paint his own light (the
// crimson jewel, the glint) on top. Each returns { …screen points, glow(e) }: inside celLayer pass e = null and call
// r.glow(S.e) after the celLayer call (celLayer's own stamp would otherwise cover the jewel's glow).
// Positions: o.x, o.y (screen px of the local origin), o.s (scale), o.dir (1 faces screen-right, -1 mirrored); any
// transform already on g is honoured too (screen points are reported through it).
import { canvas, W, H, TAU, path, cel, line, mix, rgba, hash, airbrush } from '../cel.js';
import { CRIMSON } from '../pal.js';
import { flare } from '../fx.js';

const lerp = (a, b, u) => a + (b - a) * u;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

// ———————————————————————————————— shared drawing tools ————————————————————————————————

// cubic Bézier sampled into n points
export function bez(p0, p1, p2, p3, n = 9) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), m = 1 - u, a = m * m * m, b = 3 * m * m * u, c = 3 * m * u * u, d = u * u * u;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}
function frame(sp, i) {
  const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)];
  let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
  return [dx, dy, -dy, dx];   // tangent, then the normal to the left of travel
}
// A blade: a ribbon along the spine with width wf(u) that ends in a sharp tip; the root corners are sharp.
export function blade(sp, wf) {
  const n = sp.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const [, , nx, ny] = frame(sp, i), w = wf(i / (n - 1)) / 2;
    L.push([sp[i][0] + nx * w, sp[i][1] + ny * w]); R.push([sp[i][0] - nx * w, sp[i][1] - ny * w]);
  }
  const t = sp[n - 1];
  return [[L[0][0], L[0][1], 1], ...L.slice(1, n - 1), [t[0], t[1], 1], ...R.slice(1, n - 1).reverse(), [R[0][0], R[0][1], 1]];
}
// A lens: pointed at both ends, between u0 and u1 of the spine, shifted sideways by off (along the left normal).
export function lens(sp, wmax, off = 0, u0 = 0, u1 = 1) {
  const n = sp.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1); if (u < u0 - 1e-6 || u > u1 + 1e-6) continue;
    const k = Math.sin(clamp((u - u0) / (u1 - u0)) * Math.PI), [, , nx, ny] = frame(sp, i), c = [sp[i][0] + nx * off, sp[i][1] + ny * off];
    L.push([c[0] + nx * wmax * k / 2, c[1] + ny * wmax * k / 2]); R.push([c[0] - nx * wmax * k / 2, c[1] - ny * wmax * k / 2]);
  }
  if (L.length < 3) return null;
  L[0].push(1); L[L.length - 1].push(1);
  return [...L, ...R.reverse().slice(1, -1)];
}
// A tapered stroke (a calligraphic line) along a polyline, filled with col.
// A blade with a rounded root (a brow's inner end, a finger).
function roundBlade(sp, wf) {
  const B = blade(sp, wf), n = sp.length, [tx, ty, nx, ny] = frame(sp, 0), r = wf(0) / 2, cap = [];
  for (let k = 1; k < 8; k++) { const a = Math.PI * k / 8; cap.push([sp[0][0] - nx * r * Math.cos(a) - tx * r * Math.sin(a) * .9, sp[0][1] - ny * r * Math.cos(a) - ty * r * Math.sin(a) * .9]); }
  const body = B.map(p => [p[0], p[1]]); body[n - 1].push(1);
  return [...body, ...cap];
}
function taper(g, sp, col, w) { const p = lens(sp, w, 0, 0, 1); if (p) { g.fillStyle = col; g.fill(path(p)); } }

// ——— hair masses (the 80s treatment) ———
// A mass is the hair between two edge curves m.L and m.R (cubic Béziers [p0, p1, p2, p3], root → end) that ends in
// pointed lobes. m.tips: [[v, u, bend], …] from the L edge (v = 0) to the R edge (v = 1), u ≤ 1 how far each tip
// reaches, bend bows the lobe sideways; notches between the tips at m.notch (u; a number or one per gap).
// Inside: lock lines rising from the notches, a hard shadow tooth beside each, a zigzag sheen band (m.sheen [u0, u1])
// and highlight streaks; behind: a darker under-layer whose tips show in the notches (m.under !== false).
function massGeo(m, K, seed) {
  const n = 18, Ls = bez(...m.L, n), Rs = bez(...m.R, n), amp = K.windAmp * (m.sway ?? 6), ph = K.ph + seed * 1.71;
  const at = (u, v) => {
    const f = clamp(u) * (n - 1), i = Math.min(n - 2, Math.floor(f)), r = f - i;
    const lx = lerp(Ls[i][0], Ls[i + 1][0], r), ly = lerp(Ls[i][1], Ls[i + 1][1], r), rx = lerp(Rs[i][0], Rs[i + 1][0], r), ry = lerp(Rs[i][1], Rs[i + 1][1], r);
    const w = u * u * amp;   // the wind stirs the ends, never the roots
    // m.wave [amp, periods]: the whole mass flows in a gentle S (still at the root)
    const wv = m.wave ? m.wave[0] * Math.sin(u * m.wave[1] * TAU + seed * 2.3) * Math.sqrt(u) : 0;
    return [lerp(lx, rx, v) + wv + w * Math.sin(ph + v * 1.6), lerp(ly, ry, v) + w * .35 * Math.cos(ph * .8 + v * 2)];
  };
  const tips = m.tips, nt = tips.length, notchU = i => Array.isArray(m.notch) ? m.notch[i] : (m.notch ?? .62);
  const side = (u, v, d) => { const a = at(u, Math.max(0, v - .02)), b = at(u, Math.min(1, v + .02)); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L * d, (b[1] - a[1]) / L * d]; };
  const off = (p, u, v, d) => { const s = side(u, v, d); return [p[0] + s[0], p[1] + s[1]]; };
  // a lobe's side: from the tip back toward the notch, bowed by the tip's bend (both sides bow the same way: a hook)
  const bulge = (t, nu, nv, f) => { const u = lerp(t[1], nu, f), v = lerp(t[0], nv, f * .9); return off(at(u, v), u, v, (t[2] || 0) * (1 - f) * 1.2); };
  const tipPt = t => [...off(at(t[1], t[0]), t[1], t[0], (t[2] || 0) * 1.6), 1];
  const pts = [], notches = [];
  const t0 = tips[0];
  for (let k = 0; k < 7; k++) pts.push(at(t0[1] * k / 7 * .9, t0[0]));
  pts.push(bulge(t0, t0[1] * .82, t0[0], .4));
  pts.push(tipPt(t0));
  for (let i = 1; i < nt; i++) {
    const a = tips[i - 1], b = tips[i], nv = (a[0] + b[0]) / 2, nu = notchU(i - 1);
    pts.push(bulge(a, nu, nv, .35), bulge(a, nu, nv, .72));
    pts.push([...at(nu, nv), 1]); notches.push([nu, nv, b[0] - a[0]]);
    pts.push(bulge(b, nu, nv, .72), bulge(b, nu, nv, .35));
    pts.push(tipPt(b));
  }
  const tl = tips[nt - 1];
  pts.push(bulge(tl, tl[1] * .82, tl[0], .4));
  for (let k = 6; k >= 0; k--) pts.push(at(tl[1] * k / 7 * .9, tl[0]));
  // the root edge: straight (hidden under a crown or other hair) or a jagged hairline (m.rootJag teeth)
  if (m.rootJag || m.rootBow) {
    const nj = (m.rootJag || 4) * 2;
    for (let k = 1; k < nj; k++) { const v = tl[0] + (t0[0] - tl[0]) * k / nj, p = at(0, v), q = at(.06, v), L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1,
      d = (m.rootJag ? (k % 2 ? (m.jag ?? 12) : -2) : 0) + (m.rootBow ?? 0) * Math.sin(Math.PI * k / nj);
      pts.push([p[0] + (p[0] - q[0]) / L * d, p[1] + (p[1] - q[1]) / L * d, 1]); }
  }
  pts[0].push(1); pts[pts.length - 1].push(1);
  return { pts, at, notches, side };
}
function hairMass(g, K, C, m, seed = 0) {
  const lit = !m.dark, col = { f: lit ? C.f : C.s, s: lit ? C.s : C.u, h: lit ? C.h : C.s }, lw = m.lw ?? K.lwHair;
  const G = massGeo(m, K, seed), Pth = path(G.pts), lightV = (u, v) => { const d = G.side(u, v, 1); return d[0] * K.lx + d[1] * K.ly; };
  // the darker under-layer: a lock behind each notch whose point shows in the gap
  if (m.under !== false) G.notches.forEach(([nu, nv, dv], i) => {
    const sp = []; for (let k = 0; k <= 8; k++) sp.push(G.at(lerp(nu - .2, Math.min(1, nu + (m.underLen ?? .12)), k / 8), nv));
    const a = G.at(nu - .05, nv - dv * .3), b = G.at(nu - .05, nv + dv * .3), w = Math.hypot(a[0] - b[0], a[1] - b[1]);
    cel(g, blade(sp, u => w * Math.pow(1 - u, .7)), { f: C.u, l: C.l, lw: lw * .85 });
  });
  // which side of the mass faces away from the light: the shadow takes the lobes on that side, split along a lock line
  const vLight = lightV(.5, .5) > 0;   // true: the light is toward v = 1, the shadow toward v = 0
  const nN = G.notches.length, si = Math.min(nN - 1, m.split ?? (vLight ? 0 : nN - 1)), vs = nN ? G.notches[Math.max(0, si)][1] : .5;
  cel(g, Pth, { f: col.f, s: col.s, so: K.SO(m.so ?? 14), l: C.l, lw, rim: K.rim,
    clipFn: gg => {
      // the shadow: every lobe on the dark side of the split line, its edge running down that lock line to the notch
      if (m.shadow !== false && nN) {
        const sp = [], wob = m.wob ?? .02;
        const edge = u => vs + Math.sin(u * 9 + seed) * wob * (1 - u);
        if (!vLight) { for (let k = 0; k <= 14; k++) sp.push(G.at(k / 14, 1.02)); for (let k = 14; k >= 0; k--) sp.push(G.at(k / 14 * (G.notches[si][0] + .02), edge(k / 14))); }
        else { for (let k = 0; k <= 14; k++) sp.push(G.at(k / 14, -.02 + 0)); for (let k = 14; k >= 0; k--) sp.push(G.at(k / 14 * (G.notches[si][0] + .02), edge(k / 14))); }
        // extend past the ends so the shadow lobes are fully covered
        const ext = !vLight ? [G.at(1, 1), G.at(1, vs)] : [G.at(1, 0), G.at(1, vs)];
        const far = p => [p[0] + (p[0] - G.at(.8, vs)[0]) * 2, p[1] + (p[1] - G.at(.8, vs)[1]) * 2];
        const poly = !vLight ? [...sp.slice(0, 15), far(ext[0]), far(ext[1]), ...sp.slice(15)] : [...sp.slice(0, 15), far(ext[0]), far(ext[1]), ...sp.slice(15)];
        gg.fillStyle = col.s; gg.fill(path(poly.map(p => [p[0], p[1], 1])));
      }
      // hand-placed shadow (e.g. under the crown or the moustache): m.shade [u0, u1], a band with a toothed lower edge
      if (m.shade) {
        const [a, b] = m.shade, sp = [], N = 10;
        for (let k = 0; k <= N; k++) sp.push(G.at(a, k / N));
        const smooth = m.shadeTeeth === false;
        for (let k = N; k >= 0; k--) sp.push(G.at(b + (smooth ? Math.sin(k * 2.1 + seed) * .012 : (k % 2 ? .06 : -.01)), k / N));
        gg.fillStyle = col.s; gg.fill(path(sp.map(p => smooth ? p : [...p, 1])));
      }
      // the sheen: a zigzag band of light across the lit part only (the 80s angel ring)
      if (m.sheen && lit) {
        const [a, b] = m.sheen, sp = [], N = m.sheenTeeth ?? 8, v0 = vLight ? vs + .04 : 0, v1 = vLight ? 1 : vs - .04;
        for (let k = 0; k <= N; k++) sp.push(G.at(a + Math.sin(k * 1.9) * .006, lerp(v0, v1, k / N)));
        for (let k = N; k >= 0; k--) sp.push(G.at(b + (k % 2 ? .05 : -.01), lerp(v0, v1, k / N)));
        gg.fillStyle = C.h; gg.fill(path(sp.map(p => [...p, 1])));
      }
      // crisp highlight streaks down the middle of the lit lobes
      if (lit && m.streaks !== false) {
        const vv = []; const edges = [0, ...G.notches.map(n => n[1]), 1];
        for (let i = 0; i < edges.length - 1; i++) { const c = (edges[i] + edges[i + 1]) / 2; if (vLight ? c > vs : c < vs) vv.push(c); }
        vv.forEach((v, i) => {
          const sp = []; for (let k = 0; k <= 12; k++) sp.push(G.at(lerp(.06, .9, k / 12), v + (vLight ? -1 : 1) * .06));
          const st = lens(sp, m.streak ?? 7, 0, .1 + (i % 2) * .12, .7 + (i % 2) * .1);
          if (st) { gg.fillStyle = C.h; gg.fill(path(st)); }
        });
      }
      // lock lines rising from each notch, tapering out
      G.notches.forEach(([nu, nv], i) => {
        const u0 = m.lineFrom?.[i] ?? (nu * (.25 + hash(seed * 7 + i) * .3)), sp = [];
        for (let k = 0; k <= 12; k++) sp.push(G.at(lerp(u0, nu, k / 12), nv));
        const p = lens(sp, lw * 1.3, 0, 0, 1.25); if (p) { gg.fillStyle = mix(C.l, col.s, .15); gg.fill(path(p)); }
      });
      // finer flow lines between the lock lines (m.flow of them), softer in colour
      for (let k = 0; k < (m.flow ?? 0); k++) {
        const v = (k + .5) / m.flow + (hash(seed * 13 + k) - .5) * .08, u0 = .04 + hash(seed * 5 + k) * .22, u1 = .45 + hash(seed * 3 + k * 7) * .4, sp = [];
        if (G.notches.some(n => Math.abs(n[1] - v) < .05)) continue;
        for (let j = 0; j <= 10; j++) sp.push(G.at(lerp(u0, u1, j / 10), v));
        const p = lens(sp, lw * .8, 0, 0, 1); if (p) { gg.fillStyle = mix(C.l, (vLight ? v > vs : v < vs) ? col.f : col.s, .5); gg.fill(path(p)); }
      }
    } });
  return G;
}

// colour sets derived from a colour model P
function colours(P, o) {
  const hw = P.hairWhite;
  const hair = { f: hw.f, s: hw.s, h: mix(hw.h, '#ffffff', .5), l: hw.l, u: mix(hw.s, hw.l, .42) };
  const c = clamp(o.crimson ?? .15);
  const iris = {
    f: mix(P.eyeOld.f, CRIMSON.f, c * .36), s: mix(P.eyeOld.s, CRIMSON.deep, c * .42), h: mix(P.eyeOld.h, CRIMSON.core, c * .3),
    l: mix(P.eyeOld.l, '#2a0814', c * .5), pupil: mix(mix(P.eyeOld.l, P.eyeOld.s, .25), '#30060f', c * .6),
    ring: mix(P.eyeOld.f, CRIMSON.f, Math.min(1, c * 1.6)),   // the inner ring round the pupil: where the crimson shows first
  };
  const sclera = mix(P.cloth.f, P.skinOld.f, .22), lash = mix(P.skinOld.l, '#22141e', .45);
  return { hair, iris, sclera, lash, skin: P.skinOld, gold: P.gold, robe: P.robe, sky: P.sky, skyDeep: P.skyDeep, cloth: P.cloth, crimson: c };
}
// expressions: lid (lowered upper lids), brow [inner dy, outer dy, arch], look (iris offset), mouth, furrow (0..1)
const EXPR = {
  benevolent: { lid: .26, brow: [-4, 5, 7], look: [.25, .2], mouth: 'soft', furrow: .35 },
  cold: { lid: .48, brow: [11, -6, 0], look: [.5, .02], mouth: 'set', furrow: 1 },
};
function context(P, o, s) {
  const dir = o.dir ?? 1;
  let [lx, ly] = o.light ?? [.86, -.5]; lx *= dir;
  const n = Math.hypot(lx, ly) || 1; lx /= n; ly /= n;
  const rim = o.rim ? { c: o.rim.c, d: [(o.rim.d?.[0] ?? 3) * dir / s, (o.rim.d?.[1] ?? 2) / s] } : null;
  const E = { ...(EXPR[o.expr] || EXPR.benevolent) };
  if (o.lid != null) E.lid = o.lid;
  if (o.look) E.look = [o.look[0] * dir, o.look[1]];
  return { P, C: colours(P, o), dir, lx, ly, SO: k => [lx * k, ly * k], HO: k => [-lx * k, -ly * k], rim, E,
    ph: (o.wind ?? 0) * 2 * TAU, windAmp: o.wind == null ? 0 : (o.windAmp ?? 1), lwHair: 2.6, lw: 3.2 };
}

// The private buffer: the figure is drawn here (so overlays like the shadow band touch only the figure), then pasted.
let BUF = null;
function buffer(g) {
  const w = g.canvas.width, h = g.canvas.height;
  if (!BUF || BUF[0].width !== w || BUF[0].height !== h) BUF = canvas(w, h);
  const G = BUF[1];
  G.setTransform(1, 0, 0, 1, 0, 0); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.filter = 'none';
  G.clearRect(0, 0, w, h);
  G.setTransform(g.getTransform());
  return BUF;
}
function paste(g, e, C, occlude) {
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(C, 0, 0); g.restore();
  if (e && occlude !== false) { e.save(); e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'source-over'; e.filter = 'brightness(0)'; e.drawImage(C, 0, 0); e.restore(); }
}
// A rim of light round a figure's whole silhouette (the buffer's alpha): the union of the silhouette minus itself
// shifted by each offset (device px), filled with col and laid over the figure; box = [x, y, w, h] in device px.
let RIM_A = null, RIM_B = null;
function silRim(Cv, G, col, offs, box) {
  const w = Cv.width, h = Cv.height;
  if (!RIM_A || RIM_A[0].width !== w || RIM_A[0].height !== h) { RIM_A = canvas(w, h); RIM_B = canvas(w, h); }
  const [Ac, Ag] = RIM_A, [Bc, Bg] = RIM_B;
  const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1])), bw = Math.min(w - x0, Math.ceil(box[2]) + 2), bh = Math.min(h - y0, Math.ceil(box[3]) + 2);
  if (bw <= 0 || bh <= 0) return;
  for (const c of [Ag, Bg]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(x0, y0, bw, bh); }
  for (const [dx, dy] of offs) {
    Bg.globalCompositeOperation = 'source-over'; Bg.clearRect(x0, y0, bw, bh); Bg.drawImage(Cv, x0, y0, bw, bh, x0, y0, bw, bh);
    Bg.globalCompositeOperation = 'destination-out'; Bg.drawImage(Cv, x0, y0, bw, bh, x0 + dx, y0 + dy, bw, bh);
    Ag.drawImage(Bc, x0, y0, bw, bh, x0, y0, bw, bh);
  }
  Ag.globalCompositeOperation = 'source-in'; Ag.fillStyle = col; Ag.fillRect(x0, y0, bw, bh); Ag.globalCompositeOperation = 'source-over';
  G.save(); G.setTransform(1, 0, 0, 1, 0, 0); G.drawImage(Ac, x0, y0, bw, bh, x0, y0, bw, bh); G.restore();
}
const devPt = (M, x, y) => { const p = M.transformPoint(new DOMPoint(x, y)); return [p.x, p.y]; };
const devScale = M => Math.sqrt(Math.abs(M.a * M.d - M.b * M.c));

// ———————————————————————————————— the crown ————————————————————————————————
// A ring of gold around the head seen at yaw (0 = frontal; + turned toward screen-right), a little from below (the
// band's front is higher than its sides). cx = the ring's axis; cy = the band's lower edge at the front; R = radius.
// Sun-ray points rise from it: tall and short alternately, the front one tallest, with the crimson jewel at its foot.
// part 'back' draws the points behind the head (their inner faces, in shade); 'front' the band and the front points.
const SPIRES = (() => { const out = []; for (let k = -6; k < 6; k++) out.push({ phi: k * TAU / 12, tall: k % 2 === 0, front: k === 0 }); return out; })();
function crown(g, K, cr, part) {
  const { cx, cy, R, yaw, tilt, bh, hh } = cr, Rt = R * 1.06, Gd = K.C.gold, lw = cr.lw ?? K.lw * .9;
  const yb = th => cy + tilt * (1 - Math.cos(th)), xb = (th, r) => cx + r * Math.sin(th);
  const lit = K.lx > 0;
  const spire = (sp, back) => {
    const th = sp.phi + yaw, c = Math.cos(th), sn = Math.sin(th);
    if (back ? c > -.02 : c <= -.02) return;
    const h = hh * (sp.front ? 1 : sp.tall ? .72 : .42), w0 = R * (sp.front ? .3 : sp.tall ? .27 : .2), w = w0 * Math.max(.16, Math.abs(c));
    const bx = xb(th, Rt), by = yb(th) - bh + 3;
    // a sun ray: broad at the foot, the sides drawn in, a waist, then a long sharp point
    const pts = [[bx - w, by + 6, 1], [bx - w * .9, by - h * .08], [bx - w * .5, by - h * .26], [bx - w * .34, by - h * .5], [bx - w * .12, by - h * .86], [bx, by - h, 1],
      [bx + w * .12, by - h * .86], [bx + w * .34, by - h * .5], [bx + w * .5, by - h * .26], [bx + w * .9, by - h * .08], [bx + w, by + 6, 1]];
    if (back) { cel(g, pts, { f: mix(Gd.s, Gd.l, .12), s: mix(Gd.s, Gd.l, .4), so: [lit ? 6 : -6, 0], l: Gd.l, lw }); return; }
    // two facets meeting at a ridge that faces outward; the facet away from the light is in shade
    const rx = bx + w * .7 * sn, Pth = path(pts);
    const shadeFacet = lit ? [[bx - w * 1.3, by + 8, 1], [rx, by + 8, 1], [bx, by - h - 6, 1], [bx - w * 1.3, by - h, 1]]
      : [[rx, by + 8, 1], [bx + w * 1.3, by + 8, 1], [bx + w * 1.3, by - h, 1], [bx, by - h - 6, 1]];
    cel(g, Pth, { f: Gd.f, s: Gd.s, sh: [shadeFacet], l: Gd.l, lw, rim: K.rim,
      clipFn: gg => {
        // a specular streak along the ridge on the lit facet, and an engraved line up the middle of each facet
        const d = lit ? 1 : -1;
        gg.fillStyle = Gd.h; gg.fill(path([[rx + d * 2, by - h * .04, 1], [rx + d * w * .36, by - h * .1], [bx + d * w * .08, by - h * .6], [bx + d * 1, by - h * .92, 1]]));
      } });
    line(g, [[rx, by + 2], [bx, by - h + 4]], Gd.l, lw * .6);
    // a round boss at the foot of each tall point
    if (sp.tall && !sp.front && c > .2) { const b = new Path2D(); b.ellipse(bx, by - h * .1, w * .34, w0 * .34, 0, 0, TAU); cel(g, b, { f: Gd.h, s: Gd.s, so: [K.lx * 3, K.ly * 3], l: Gd.l, lw: lw * .7 }); }
  };
  if (part === 'back') { for (const sp of SPIRES) spire(sp, true); return; }
  // the band (front half), with mouldings, a row of studs, shade on the side away from the light, one specular stripe
  const N = 28, top = [], bot = [];
  for (let i = 0; i <= N; i++) { const th = -Math.PI / 2 + i / N * Math.PI; top.push([xb(th, Rt), yb(th) - bh]); bot.push([xb(th, R), yb(th)]); }
  const band = [...top.map((p, i) => i === 0 || i === N ? [...p, 1] : p), ...bot.reverse().map((p, i) => i === 0 || i === N ? [...p, 1] : p)];
  const thL = lit ? -.3 : .3;
  const strip = (a, b, f0, f1) => { const pts = []; for (let i = 0; i <= 10; i++) { const th = a + (b - a) * i / 10; pts.push([xb(th, lerp(R, Rt, f0)), yb(th) - bh * f0]); } for (let i = 10; i >= 0; i--) { const th = a + (b - a) * i / 10; pts.push([xb(th, lerp(R, Rt, f1)), yb(th) - bh * f1]); } return pts.map(p => [...p, 1]); };
  cel(g, band, { f: Gd.f, s: Gd.s, l: Gd.l, lw, rim: K.rim,
    sh: [lit ? strip(-Math.PI / 2, thL, -.3, 1.3) : strip(thL, Math.PI / 2, -.3, 1.3)],
    clipFn: gg => {
      // the specular stripe where the band faces the light, then the mouldings (raised rims) at top and bottom
      const a = lit ? .36 : -.62; gg.fillStyle = Gd.h; gg.fill(path(strip(a, a + .2, -.2, 1.2)));
      for (const [f0, f1, col] of [[0, .16, Gd.s], [.84, 1, Gd.s], [.16, .22, Gd.h], [.78, .84, Gd.h]]) { gg.fillStyle = col; gg.fill(path(strip(-1.6, 1.6, f0, f1))); }
    } });
  // studs: small round bosses along the band (not on the jewel)
  for (let k = -6; k <= 6; k++) {
    if (Math.abs(k) < 1) continue;
    const th = yaw + k * TAU / 26, c = Math.cos(th); if (c < .15) continue;
    const x = xb(th, lerp(R, Rt, .5)), y = yb(th) - bh * .5, r = bh * .12;
    const b = new Path2D(); b.ellipse(x, y, r * c, r, 0, 0, TAU);
    cel(g, b, { f: Gd.h, s: Gd.s, so: [K.lx * r * .5, K.ly * r * .5], l: Gd.l, lw: lw * .55 });
  }
  for (const sp of SPIRES) spire(sp, false);
  // the jewel's mount at the heart of the crown (the jewel itself is drawn by jewel(), protected)
  const jx = xb(yaw, lerp(R, Rt, .5)), jy = yb(yaw) - bh * .56, c0 = Math.cos(yaw), jw = bh * .4 * c0, jh = bh * .56;
  const m = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 1.22 : 1.5; m.push([jx + Math.sin(a) * jw * r, jy - Math.cos(a) * jh * (i % 2 ? 1.12 : 1.36), 1]); }
  cel(g, m, { f: Gd.f, s: Gd.s, so: K.SO(4), h: Gd.h, ho: K.HO(3), l: Gd.l, lw: lw * .8 });
  return { jewel: [jx, jy, jw, jh] };
}
// The crimson jewel (protected: CRIMSON never takes the lighting set). A cabochon: deep rim, crimson body, bright core,
// a hard white specular, one small catchlight.
function jewel(g, J, lw) {
  const [x, y, w, h] = J, E = new Path2D(); E.ellipse(x, y, w, h, 0, 0, TAU);
  g.fillStyle = CRIMSON.deep; g.fill(E);
  g.save(); g.clip(E);
  g.fillStyle = CRIMSON.f; g.beginPath(); g.ellipse(x - w * .06, y - h * .08, w * .86, h * .86, 0, 0, TAU); g.fill();
  g.fillStyle = mix(CRIMSON.f, CRIMSON.core, .6); g.beginPath(); g.ellipse(x + w * .14, y + h * .26, w * .52, h * .44, 0, 0, TAU); g.fill();
  g.fillStyle = CRIMSON.deep; g.beginPath(); g.ellipse(x - w * .62, y - h * .62, w * .9, h * .4, -.5, 0, TAU); g.fill();
  g.restore();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - w * .28, y - h * .36, w * .24, h * .14, -.6, 0, TAU); g.fill();
  g.beginPath(); g.arc(x + w * .34, y + h * .44, Math.max(1, w * .09), 0, TAU); g.fill();
  g.strokeStyle = mix(CRIMSON.deep, '#2a0610', .5); g.lineWidth = lw; g.stroke(E);
}
function jewelGlow(e, x, y, r, k = 1) {
  const gr = e.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(CRIMSON.core, .9 * k)); gr.addColorStop(.18, rgba(CRIMSON.glow, .55 * k)); gr.addColorStop(1, rgba(CRIMSON.deep, 0));
  e.save(); e.globalCompositeOperation = 'lighter'; e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2); e.restore();
}

// ———————————————————————————————— the bust (3/4) ————————————————————————————————
// Local units: the chin at (0,0), y down, the face looks to +x (screen-right when dir = 1). The head is about 400 tall
// (chin to the top of the skull at y ≈ -420), the crown's front point reaches y ≈ -600, the beard's tip y ≈ +400, the
// shoulders span x ≈ -540…+430 at y ≈ +60…+320, the drawing continues down to y = +900 (the frame cuts it).
export const BUST = { chin: [0, 0], eyeNear: [-34, -202], eyeFar: [101, -205], jewel: [80, -350], crownTop: [80, -600], beardTip: [0, 400], top: -610, bottom: 900 };

const FACE = [
  [-112, -382], [-150, -318], [-161, -258], [-158, -212], [-150, -176], [-140, -138], [-128, -96],
  [-104, -52], [-64, -16], [-14, 2], [34, -4], [70, -28], [96, -62], [112, -96],
  [122, -110], [134, -113, 1], [152, -124, 1], [145, -142], [136, -160],
  [137, -178], [130, -198], [127, -213], [139, -238], [136, -272], [121, -318], [84, -362], [10, -394], [-60, -398],
];
const CROWN3Q = { cx: -26, cy: -318, R: 176, yaw: .66, tilt: 12, bh: 58, hh: 236 };

function bustMantle(g, K) {
  const { C } = K, Gd = C.gold, lin = C.sky, lw = K.lw;
  // the mantle behind: its sky-blue lining seen past the arms on both sides and as a standing collar behind the neck
  cel(g, [[-262, 110], [-250, 0], [-214, -70, 1], [-120, 20], [60, 30], [190, -60, 1], [232, -2], [244, 100], [500, 300], [580, 900, 1], [-660, 900, 1], [-590, 300]],
    { f: lin.f, s: lin.s, l: lin.l, lw, rim: K.rim, sh: [
      [[-600, 420], [-560, 330], [-540, 560], [-560, 900], [-610, 900]], [[-250, 10], [-200, 30], [-176, 120], [-240, 140]],
      [[470, 400], [500, 360], [530, 620], [540, 900], [500, 900]], [[168, 0], [210, -20], [226, 100], [180, 110]]],
      hi: [[[-628, 520], [-606, 470], [-600, 700], [-616, 760]]] });
  // the collar's gold edge
  for (const pts of [[[-266, 112], [-254, 0], [-214, -72]], [[190, -62], [236, -2], [248, 102]]]) { line(g, pts, Gd.l, 14); line(g, pts, Gd.f, 9); line(g, pts.map(([x, y]) => [x - 2, y - 2]), Gd.h, 3); }
}

function bustTorso(g, K) {
  const { C } = K, Gd = C.gold, Rb = C.robe, lw = K.lw;
  // the ivory robe over the chest (the beard hides the middle), folds in hard shadow, a gold-embroidered border
  // turned a little less than the head: the front opening sits right of the chin, the far half narrower
  cel(g, [[-262, 130], [-120, 92], [0, 98], [120, 92], [206, 116], [300, 900, 1], [-372, 900, 1]],
    { f: Rb.f, s: Rb.s, so: K.SO(12), h: Rb.h, l: Rb.l, lw, rim: K.rim,
      sh: [[[-214, 250, 1], [-196, 250], [-172, 520], [-160, 900, 1], [-250, 900, 1], [-226, 520]],
        [[-120, 420, 1], [-104, 600], [-96, 900, 1], [-136, 900, 1], [-128, 600]],
        [[150, 300, 1], [170, 300], [196, 560], [226, 900, 1], [150, 900, 1], [158, 560]]],
      hi: [[[-300, 300, 1], [-286, 300], [-292, 600], [-300, 900, 1], [-318, 900, 1], [-306, 600]]] });
  for (const [x0, w] of [[-20, 22], [104, 15]]) { line(g, [[x0, 140], [x0 + 8, 900]], Gd.l, w + 6); line(g, [[x0, 140], [x0 + 8, 900]], Gd.f, w); line(g, [[x0 - w * .2, 140], [x0 + 8 - w * .2, 900]], Gd.h, w * .2); }
  // sleeves below the pauldrons
  cel(g, [[-520, 250], [-262, 240], [-250, 900, 1], [-560, 900, 1]], { f: Rb.f, s: Rb.s, so: K.SO(16), h: Rb.h, l: Rb.l, lw, rim: K.rim,
    sh: [[[-470, 330], [-440, 440], [-450, 900], [-490, 900]]] });
  cel(g, [[190, 240], [392, 250], [420, 900, 1], [200, 900, 1]], { f: Rb.f, s: Rb.s, so: K.SO(16), h: Rb.h, l: Rb.l, lw, sh: [[[226, 320, 1], [240, 320], [262, 560], [256, 900, 1], [214, 900, 1], [230, 560]]] });
  // neck
  cel(g, [[-120, -80], [70, -40], [84, 136], [-132, 136]], { f: C.skin.f, s: C.skin.s, l: C.skin.l, lw: lw * .8, sh: [[[-132, -80], [-40, -6], [40, 24], [84, 44], [84, 136], [-132, 136]]] });
  // the gorget: two gold lames around the neck, the front under the beard
  for (const [y0, y1, x0, x1, bow] of [[78, 140, -196, 160, 26], [22, 90, -150, 118, 22]]) {
    const pts = [[x0, y0], [0, y0 + bow], [x1, y0 - 4], [x1 + 38, y1 - 4], [0, y1 + bow * 1.2], [x0 - 40, y1]];
    cel(g, pts, { f: Gd.f, s: Gd.s, so: K.SO(9), h: Gd.h, l: Gd.l, lw, rim: K.rim,
      hi: [[[x0 + 26, y0 + 10], [-40, y0 + bow + 12], [-60, y0 + bow + 22], [x0 + 22, y0 + 22]]],
      clipFn: gg => { gg.strokeStyle = Gd.h; gg.lineWidth = 6; gg.beginPath(); gg.moveTo(x0 - 40, y1 - 8); gg.quadraticCurveTo(0, y1 + bow * 1.2 + 4, x1 + 38, y1 - 12); gg.stroke();
        gg.strokeStyle = Gd.s; gg.lineWidth = 3; gg.beginPath(); gg.moveTo(x0 - 40, y1 - 16); gg.quadraticCurveTo(0, y1 + bow * 1.2 - 4, x1 + 38, y1 - 20); gg.stroke(); } });
  }
}

// A pauldron of gold plate: a domed cop (with a sun boss and an etched border), a neck flange, two lames below, each
// with a rolled lower edge; one specular streak. Drawn in local units around the shoulder point (sx, sy); m = +1 for
// the near (left) shoulder, -1 mirrors it for the far one; k scales it (the far one is foreshortened).
function pauldron(g, K, sx, sy, m, k) {
  const { C } = K, Gd = C.gold, lw = K.lw;
  const T = pts => pts.map(([x, y, f]) => f ? [sx - m * x * k, sy + y, 1] : [sx - m * x * k, sy + y]);
  // lames (lowest first)
  const lames = [
    [[-60, 112], [40, 124], [140, 140], [200, 150, 1], [204, 196, 1], [140, 186], [40, 170], [-56, 156]],
    [[-74, 72], [40, 84], [150, 100], [214, 108, 1], [216, 152, 1], [150, 144], [40, 128], [-66, 116]],
  ];
  for (const L of lames) {
    const p = T(L);
    cel(g, p, { f: Gd.f, s: Gd.s, so: K.SO(9), l: Gd.l, lw, rim: K.rim,
      clipFn: gg => { gg.strokeStyle = Gd.h; gg.lineWidth = 7; gg.beginPath(); gg.moveTo(p[7][0], p[7][1] - 4); gg.bezierCurveTo(p[6][0], p[6][1] - 4, p[5][0], p[5][1] - 4, p[4][0], p[4][1] - 4); gg.stroke();
        gg.strokeStyle = Gd.s; gg.lineWidth = 2.6; gg.beginPath(); gg.moveTo(p[7][0], p[7][1] - 10); gg.bezierCurveTo(p[6][0], p[6][1] - 10, p[5][0], p[5][1] - 10, p[4][0], p[4][1] - 10); gg.stroke(); } });
    for (const q of [p[0], p[3]]) { g.fillStyle = Gd.h; g.beginPath(); g.arc(q[0] + (q === p[0] ? -m * 8 * k : m * 10 * k), q[1] + 18, 4.5, 0, TAU); g.fill(); g.strokeStyle = Gd.l; g.lineWidth = 1.5; g.stroke(); }
  }
  // the neck flange (haute-piece), standing up on the cop's inner edge
  cel(g, T([[-70, 20], [-86, -40], [-60, -74], [10, -84], [60, -60, 1], [20, -40], [-30, 0]]), { f: Gd.f, s: Gd.s, so: K.SO(7), h: Gd.h, ho: K.HO(5), l: Gd.l, lw, rim: K.rim });
  // the cop
  const cop = T([[-88, 86], [-96, 20], [-60, -36], [20, -60], [110, -46], [180, 0], [222, 70], [226, 116, 1], [150, 104], [40, 90], [-40, 84]]);
  cel(g, cop, { f: Gd.f, s: Gd.s, so: K.SO(22), h: Gd.h, l: Gd.l, lw, rim: K.rim,
    clipFn: gg => {
      // etched border following the lower edge
      const b = T([[-86, 64], [40, 70], [150, 84], [222, 98]]);
      gg.strokeStyle = Gd.s; gg.lineWidth = 3; gg.beginPath(); gg.moveTo(...b[0]); gg.bezierCurveTo(...b[1], ...b[2], ...b[3]); gg.stroke();
      gg.strokeStyle = Gd.h; gg.lineWidth = 2; gg.beginPath(); gg.moveTo(b[0][0], b[0][1] + 5); gg.bezierCurveTo(b[1][0], b[1][1] + 5, b[2][0], b[2][1] + 5, b[3][0], b[3][1] + 5); gg.stroke();
      // the specular streak along the dome
      gg.fillStyle = Gd.h; gg.fill(path(T([[-30, -24, 1], [40, -40], [120, -26], [176, 14, 1], [110, -10], [40, -22]])));
      // a sun boss
      const c = T([[70, 22]])[0]; gg.fillStyle = Gd.s; gg.beginPath(); gg.ellipse(c[0] + 3, c[1] + 3, 22 * k, 20, 0, 0, TAU); gg.fill();
      gg.fillStyle = Gd.f; gg.beginPath(); gg.ellipse(c[0], c[1], 20 * k, 18, 0, 0, TAU); gg.fill(); gg.strokeStyle = Gd.l; gg.lineWidth = 1.8; gg.stroke();
      gg.fillStyle = Gd.h; gg.beginPath(); gg.ellipse(c[0] - 5 * m * k, c[1] - 5, 7 * k, 6, 0, 0, TAU); gg.fill();
    } });
}

// hair masses: L and R edges (Béziers root → end), tips [v, u, bend]
// behind: the near side's long fall behind the shoulder; the far side's sliver behind the cheek
const HAIR_BACK_NEAR = { L: [[-206, -326], [-300, -190], [-352, 30], [-430, 240]], R: [[-120, -350], [-190, -200], [-214, 40], [-236, 250]], wave: [10, 1.3], flow: 5,
  tips: [[0, 1, -14], [.34, .9, -8], [.67, 1, -2], [1, .9, 4]], notch: .6, sway: 9, so: 24, shade: [0, .14], sheen: [.2, .26] };
const HAIR_BACK_FAR = { L: [[96, -338], [150, -220], [176, 0], [184, 180]], R: [[150, -320], [226, -186], [256, 10], [292, 220]], wave: [8, 1.2], flow: 3,
  tips: [[0, .9, -6], [.5, 1, 2], [1, .94, 8]], notch: .6, sway: 7, so: 18, shade: [0, .12] };
// in front of the near pauldron: two long locks brought forward over the shoulder
const HAIR_FRONT = { L: [[-206, -324], [-236, -170], [-258, 10], [-318, 236]], R: [[-150, -334], [-178, -190], [-182, -10], [-210, 250]], wave: [9, 1.4], flow: 4,
  tips: [[0, 1, -14], [.5, .86, -6], [1, .98, 2]], notch: .56, sway: 10, so: 20, shade: [0, .12], sheen: [.22, .28], under: false };
const HAIR_TEMPLE = { L: [[-170, -330], [-186, -260], [-194, -190], [-186, -116]], R: [[-128, -330], [-146, -280], [-154, -220], [-146, -150]],
  tips: [[0, 1, -6], [.55, .9, 0], [1, .8, 4]], notch: .8, sway: 4, so: 10, streak: 5, under: false, shade: [0, .2] };
const HAIR_TEMPLE_FAR = { L: [[110, -322], [132, -294], [144, -258], [142, -222]], R: [[138, -316], [156, -288], [164, -256], [162, -226]],
  tips: [[0, 1, 4], [1, .9, 6]], notch: .82, sway: 3, so: 8, streak: 4, under: false, shade: [0, .2] };

function hairCap(g, K) {
  const { C } = K, Hc = C.hair;
  // the top of the head inside the crown: hair combed back, with an angel-ring sheen
  const cap = [[-214, -300, 1], [-218, -362], [-176, -420], [-96, -450], [0, -452], [84, -430], [136, -384], [150, -318, 1]];
  cel(g, cap, { f: Hc.f, s: Hc.s, so: K.SO(14), l: Hc.l, lw: K.lwHair, rim: K.rim,
    clipFn: gg => {
      // the back of the dome turns away from the light
      gg.fillStyle = Hc.s; gg.fill(path([[-230, -290, 1], [-230, -470, 1], [-120, -470], [-150, -420], [-160, -380], [-150, -330], [-128, -290, 1]]));
      for (const [x0, k] of [[120, 1], [40, .7], [-40, .9], [-110, .6]]) taper(gg, bez([x0, -318], [x0 - 14, -360], [x0 - 40, -400 - 30 * k], [x0 - 90 * k, -430 - 16 * k], 8), mix(Hc.l, Hc.s, .3), 2.4);
      const sh = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.08 + i / 12 * .8); sh.push([-30 + Math.cos(a) * 180, -330 + Math.sin(a) * 90]); }
      for (let i = 12; i >= 0; i--) { const a = Math.PI * (1.08 + i / 12 * .8); sh.push([-30 + Math.cos(a) * 162, -330 + Math.sin(a) * 90 + (i % 2 ? 26 : 8)]); }
      gg.fillStyle = Hc.h; gg.fill(path(sh.map(p => [...p, 1])));
    } });
}

function bustFace(g, K) {
  const { C, E } = K, S = C.skin, lw = K.lw * .85;
  const lwW = lw * .62, wr = mix(S.l, S.f, .32);
  cel(g, FACE, { f: S.f, s: S.s, so: K.SO(13), h: S.h, l: S.l, lw, rim: K.skinRim,
    sh: [
      // the near cheek's hollow under the cheekbone (slightly hollow cheeks)
      [[-152, -170], [-112, -158], [-78, -138], [-62, -104], [-90, -96], [-128, -112, 1]],
      // the near eye socket under the brow, deepest at the bridge
      [[44, -232], [8, -240], [-50, -242], [-96, -232], [-104, -210], [-80, -222], [-30, -226], [10, -222], [32, -212], [48, -200]],
      // the nose: a shadow plane down the near side of the bridge, wrapping under the tip
      [[56, -236, 1], [74, -214], [100, -168], [118, -138], [128, -126], [120, -116], [104, -118], [88, -142], [62, -196]],
      // the far eye socket and the temple beyond the brow ridge
      [[78, -238], [132, -242], [127, -214], [104, -224], [84, -224]],
      // under the nose and the upper lip (the moustache covers most of it)
      [[100, -114], [150, -122], [138, -104], [104, -100]],
      // the far cheek below the cheekbone
      [[126, -170], [137, -176], [130, -140], [118, -120], [112, -140]],
      // under the crown band: a soft cast shadow on the forehead
      [[-180, -340], [160, -340], [160, -296], [100, -290], [20, -284], [-80, -285], [-180, -292]],
    ],
    hi: [
      [[-118, -186], [-80, -182], [-60, -172], [-96, -172], [-124, -176]],
      [[80, -222], [98, -190], [116, -156], [108, -176], [86, -212]],
    ] });
  for (const [pts, k] of [
    [[[-60, -276], [0, -282], [60, -278], [96, -272]], 1], [[[-30, -292], [20, -296], [70, -292]], .8],
    [[[-120, -206], [-104, -206], [-96, -204]], 1], [[[-126, -192], [-110, -194], [-98, -197]], 1], [[[-120, -220], [-106, -214], [-97, -210]], .9],
    [[[-74, -176], [-40, -170], [-4, -174], [14, -180]], 1], [[[-56, -162], [-20, -156], [4, -160]], .7],
    [[[96, -120], [78, -102], [62, -80], [56, -66]], 1], [[[140, -100], [146, -86], [146, -70]], .8],
    [[[-128, -150], [-116, -120], [-106, -96]], .8],
  ]) line(g, pts, wr, lwW * k);
  const fu = E.furrow;
  line(g, [[44, -268], [48, -252], [46, -238]], wr, lwW * (.6 + fu * .5));
  if (fu > .5) line(g, [[62, -266], [64, -250]], wr, lwW * .8);
  line(g, [[150, -126], [143, -146], [136, -164]], S.l, lw * .9);
  line(g, [[112, -114], [122, -110], [132, -112]], S.l, lw);
  line(g, [[98, -126], [104, -116], [112, -114]], S.l, lw * .7);
}

// One eye of the bust (3/4). dir -1 = the inner corner on the right (the near eye), +1 the far eye; fs foreshortening.
function eye3q(g, K, cx, cy, w, h, dir, fs) {
  const { C, E } = K, W2 = w / 2, lid = clamp(E.lid, -.2, .9), look = E.look || [0, 0];
  const X = u => cx + dir * u * W2, S = C.skin;
  // an almond: the inner corner a little higher than the outer one, the upper lid peaking near the inner third
  const inY = cy + h * .02, outY = cy + h * .2;
  const topY = cy - h * .5 + lid * h * .62, botY = cy + h * .46;
  const UP = [[X(-1), inY, 1], [X(-.66), topY + h * .16], [X(-.2), topY], [X(.36), topY + h * .08], [X(.78), topY + h * .3], [X(1), outY, 1]];
  const LO = [[X(1), outY, 1], [X(.56), botY], [X(-.2), botY + h * .02], [X(-.74), inY + h * .3]];
  const WP = path([...UP, ...LO.slice(1)]);
  g.save(); g.clip(WP);
  g.fillStyle = C.sclera; g.fill(WP);
  // the lid's cast shadow across the top of the white
  g.fillStyle = mix(C.sclera, S.s, .55); g.fill(path([...UP.map(p => [p[0], p[1] - 4]), ...UP.slice().reverse().map(p => [p[0], p[1] + h * .3])].map(p => [p[0], p[1]])));
  const iw = W2 * .37 * (.62 + .38 * fs), ih = h * .56;
  const ix = X(.04) + look[0] * W2 * .22, iy = cy + h * .1 + look[1] * h * .16;
  const IR = new Path2D(); IR.ellipse(ix, iy, iw, ih, 0, 0, TAU);
  const I = C.iris;
  g.fillStyle = I.f; g.fill(IR);
  g.save(); g.clip(IR);
  g.fillStyle = I.s; g.fillRect(ix - iw, iy - ih, iw * 2, ih * 1.02);
  g.fillStyle = mix(I.s, I.l, .55); g.fillRect(ix - iw, iy - ih, iw * 2, ih * .55);
  g.fillStyle = I.ring; g.beginPath(); g.ellipse(ix, iy + ih * .04, iw * .62, ih * .66, 0, 0, TAU); g.fill();
  g.fillStyle = I.pupil; g.beginPath(); g.ellipse(ix, iy, iw * .4, ih * .46, 0, 0, TAU); g.fill();
  g.fillStyle = I.h; g.beginPath(); g.ellipse(ix, iy + ih * .95, iw * 1.05, ih * .5, 0, 0, TAU); g.fill();
  g.fillStyle = mix(I.h, '#ffffff', .35); g.beginPath(); g.ellipse(ix, iy + ih * 1.1, iw * .66, ih * .28, 0, 0, TAU); g.fill();
  g.restore();
  g.strokeStyle = I.l; g.lineWidth = 1.6; g.stroke(IR);
  // two highlights, small and sharp (an old man's eyes, not a child's)
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(ix + dir * iw * .34, iy - ih * .26, iw * .24, ih * .15, .6 * dir, 0, TAU); g.fill();
  g.beginPath(); g.arc(ix - dir * iw * .42, iy + ih * .34, iw * .1, 0, TAU); g.fill();
  g.restore();
  // the lower lid: a short line under the outer two thirds, a little lighter than the line colour
  line(g, [[X(.96), outY + h * .1], [X(.56), botY + 2], [X(.02), botY + 3]], mix(S.l, S.f, .3), 1.7);
  // the upper lash line: a thick cel, heaviest at the outer end, with the outer flick
  const t = h * .15;
  cel(g, [[X(-1.04), inY + 1, 1], [X(-.66), topY + h * .16 - t * .45], [X(-.2), topY - t * .6], [X(.36), topY + h * .08 - t * .85], [X(.8), topY + h * .3 - t], [X(1.16), outY - t * .4, 1],
    [X(1.02), outY + t * .5], [X(.8), topY + h * .3 + t * .5], [X(.36), topY + h * .08 + t * .45], [X(-.2), topY + t * .35], [X(-.66), topY + h * .16 + t * .3], [X(-.98), inY + t * .5, 1]], { f: C.lash });
  // the heavy upper lid: the crease, then the hooded fold drooping over the outer corner
  const crease = [[X(-.6), topY - h * .2], [X(-.1), topY - h * .36], [X(.44), topY - h * .28], [X(.9), topY - h * .04], [X(1.12), outY - h * .16]];
  g.fillStyle = mix(S.f, S.s, .55); g.fill(path([...crease.map(p => [p[0], p[1], 0]), [X(1.1), outY - t * .3, 1], [X(.8), topY + h * .3 - t], [X(.36), topY + h * .08 - t * .85], [X(-.2), topY - t * .6], [X(-.62), topY + h * .16 - t * .4, 1]]));
  line(g, crease, mix(S.l, S.f, .2), 1.9);
  line(g, [[X(.3), topY - h * .62], [X(.8), topY - h * .46], [X(1.2), outY - h * .44]], mix(S.l, S.f, .38), 1.5);
}

// Heavy white brows: a small hair mass from the inner end flowing outward, the outer tips drooping, a few bristles up.
// i = inner end, o = outer end (x, y); th = thickness; B = [inner dy, outer dy, arch]
function brow(g, K, i, o, th, B, seed) {
  const C = K.C.hair, a = [i[0], i[1] + B[0]], b = [o[0], o[1] + B[1]], d = Math.sign(b[0] - a[0]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // the brow's spine, inner end to outer end, arched by B[2]
  const spine = bez(a, [lerp(a[0], b[0], .3), lerp(a[1], b[1], .3) - B[2] - th * .25], [lerp(a[0], b[0], .68), lerp(a[1], b[1], .68) - B[2] * .7], b, 20);
  const at = (t, off) => { const f = clamp(t) * 19, k = Math.min(18, Math.floor(f)), r = f - k, p = [lerp(spine[k][0], spine[k + 1][0], r), lerp(spine[k][1], spine[k + 1][1], r)];
    const [, , nx, ny] = frame(spine, Math.round(f)); return [p[0] + nx * off * d, p[1] + ny * off * d]; };
  const tuft = (t0, t1, off, droop, wk, k) => {
    const sp = [];
    for (let j = 0; j <= 12; j++) { const u = j / 12, t = lerp(t0, t1, u), p = at(Math.min(t, 1), off * th), over = Math.max(0, t - 1) * L;
      sp.push([p[0] + d * over, p[1] + u * u * droop * th + Math.sin(K.ph + seed + k) * K.windAmp * u * u * 1.5]); }
    return sp;
  };
  // a few bristles standing up at the inner end, behind
  for (let k = 0; k < 2; k++) {
    const r = at(.06 + k * .1, -th * .25);
    const sp = bez(r, [r[0], r[1] - th * .3], [r[0] + d * th * .08, r[1] - th * .5], [r[0] + d * th * (.28 + k * .12), r[1] - th * (.56 + k * .08)], 6);
    cel(g, lens(sp, th * .24, 0, 0, 1), { f: C.f, l: C.l, lw: 1.2 * (K.lwk ?? 1) });
  }
  // the brow's body: thick over the inner half, the lower edge in shade, tapering into the drooping outer tufts
  const body = tuft(0, .88, 0, .5, 1, 0), BP = roundBlade(body, u => th * (u < .3 ? .82 + u * .6 : 1 - (u - .3) / .7 * .98) );
  cel(g, BP, { f: C.f, s: C.s, so: K.SO(th * .3), l: C.l, lw: 1.8 * (K.lwk ?? 1),
    clipFn: gg => {
      const lo = lens(tuft(0, .9, .42, .7, 1, 0), th * .5, 0, .05, 1); if (lo) { gg.fillStyle = C.s; gg.fill(path(lo)); }
      const st = lens(tuft(.08, .7, -.2, .3, 1, 0), th * .16, 0, 0, 1); if (st) { gg.fillStyle = C.h; gg.fill(path(st)); }
    } });
  // the outer tufts, overhanging the outer corner of the eye; one lower and darker, two lit
  [[.34, 1.04, .28, 1.5, .42, 1, true], [.4, 1.1, -.1, 1.1, .5, 2, false], [.5, 1.0, .1, 1.9, .34, 3, false]].forEach(([t0, t1, off, droop, wk, k, low]) => {
    const sp = tuft(t0, t1, off, droop, wk, k), P = lens(sp, th * wk, 0, 0, 1);
    cel(g, P, { f: low ? C.s : C.f, s: low ? C.u : C.s, so: K.SO(th * .12), l: C.l, lw: 1.5 * (K.lwk ?? 1),
      clipFn: gg => { if (!low) { const st = lens(sp, th * .1, -th * .06 * d, .2, .75); if (st) { gg.fillStyle = C.h; gg.fill(path(st)); } } } });
  });
  // hair strokes inside the body
  const nS = K.browStrokes ?? 3;
  for (let k = 0; k < nS; k++) { const f = nS > 1 ? k / (nS - 1) : .5, p = lens(tuft(.1 + f * .34 + hash(seed + k) * .06, .6 + f * .22, -.3 + f * .62, .4 + f * .7, 1, k), 1.6 * (K.lwk ?? 1), 0, 0, 1); if (p) { g.fillStyle = mix(C.l, C.s, .3); g.fill(path(p)); } }
}

// the beard: big locks from the jaw converging to a point, tips at many lengths; the moustache sweeping over the mouth
const BEARD = [
  // the near cheek: from the hairline on the cheek (the sideburn to the moustache's corner) down past the jaw
  { L: [[-166, -156], [-198, -60], [-198, 80], [-178, 206]], R: [[-16, -62], [-34, 20], [-56, 130], [-54, 256]], wave: [7, 1.2],
    tips: [[0, 1, -16], [.36, .86, -10], [.7, 1, -4], [1, .9, 2]], notch: .56, sway: 8, so: 16, rootBow: 18,
    lineFrom: [.04, .02, .05], sheen: [.13, .19], sheenTeeth: 6, streak: 9, flow: 6 },
  // the far cheek, foreshortened
  { L: [[66, -60], [86, 10], [96, 110], [84, 214]], R: [[128, -112], [156, -20], [152, 90], [130, 200]], wave: [5, 1.2],
    tips: [[0, 1, 4], [.5, .88, 8], [1, .96, 12]], notch: .56, sway: 8, so: 12, rootJag: 2, jag: 5, split: 0, streak: 6 },
  // the centre, longest: from under the lower lip to the point
  { L: [[-44, -50], [-90, 90], [-62, 272], [-18, 406]], R: [[116, -56], [126, 70], [96, 250], [42, 382]], wave: [9, 1.1],
    tips: [[0, .8, -16], [.3, .92, -10], [.62, 1, 0], [1, .84, 12]], notch: [.54, .6, .56], sway: 10, so: 18, rootJag: 2, jag: 4, shade: [0, .065], shadeTeeth: false, streak: 11, flow: 6 },
];
const MOUSTACHE = [
  // the near half: from under the nose, out over the mouth's corner and down
  { L: [[124, -124], [64, -132], [-16, -112], [-76, -36]], R: [[118, -94], [88, -74], [36, -48], [-24, 4]],
    tips: [[0, 1, -12], [.5, .84, -4], [1, .94, 6]], notch: .52, sway: 4, so: 10, streak: 7, split: 0, flow: 3 },
  // the far half (foreshortened)
  { L: [[128, -120], [152, -118], [168, -92], [176, -44]], R: [[124, -98], [134, -86], [142, -64], [148, -34]],
    tips: [[0, 1, 6], [1, .9, 8]], notch: .56, sway: 3, so: 6, streak: 4, under: false },
];
function bustBeard(g, K) {
  const { C, E } = K, Hc = C.hair, S = C.skin;
  // the lower lip in the gap of the moustache, and the mouth line
  cel(g, [[70, -66], [96, -70], [124, -68], [120, -56], [96, -52], [74, -58]], { f: mix(S.f, '#c46a6a', .25), s: S.s, so: K.SO(4), l: S.l, lw: 1.8 });
  BEARD.forEach((m, i) => hairMass(g, K, Hc, m, 31 + i));
  if (E.mouth === 'soft') line(g, [[64, -72], [92, -72], [120, -74], [132, -80]], S.l, 2.6);
  else line(g, [[64, -68], [92, -72], [120, -72], [134, -66]], S.l, 2.6);
  MOUSTACHE.forEach((m, i) => hairMass(g, K, Hc, m, 40 + i));
}
// the beard's shadow cast on the chest: its silhouette shifted away from the light, in the robe's shade
function beardCast(g, K) {
  const d = 34, sx = -K.lx * d, sy = -K.ly * d * .4 + 26, P0 = new Path2D();
  for (const m of BEARD) P0.addPath(path(massGeo(m, K, 0).pts), new DOMMatrix().translate(sx, sy));
  g.save(); g.clip(path([[-260, 176, 1], [240, 176, 1], [330, 900, 1], [-360, 900, 1]])); g.fillStyle = K.C.robe.s; g.fill(P0); g.restore();
}
// the chain of office: heavy gold links from pauldron to pauldron, passing under the beard, a sun medallion below it
function chain(g, K) {
  const Gd = K.C.gold, pts = bez([-250, 170], [-170, 380], [110, 400], [196, 160], 26);
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i], [tx, ty] = frame(pts, i), L = new Path2D();
    L.ellipse(x, y, 15, 9, Math.atan2(ty, tx) + (i % 2 ? Math.PI / 2 : 0), 0, TAU);
    cel(g, L, { f: Gd.f, s: Gd.s, so: K.SO(4), h: Gd.h, ho: K.HO(3), l: Gd.l, lw: 2 });
  }
  return pts[Math.floor(pts.length * .55)];
}

/**
 * aldricBust(g, e, P, o) — King Aldric, head and shoulders in 3/4, facing screen-right (o.dir = -1 mirrors).
 * Local units: chin = (0,0), the head ≈ 420 tall, crown point y ≈ -600, beard tip y ≈ +400, drawn down to +900.
 * o = {
 *   x, y, s           where the chin goes on screen and the scale (default 960, 640, .8)
 *   expr              'benevolent' | 'cold'
 *   crimson 0..1      the eyes' tint (default .15: faintly crimson, as the game describes him)
 *   lid 0..1          lowered eyelids (overrides the expression's)
 *   look [dx, dy]     the irises' offset (-1..1)
 *   light [dx, dy]    toward the key light, screen terms (default [.86, -.5], upper right)
 *   rim {c, d}        a rim light: colour and the offset away from it in screen px (e.g. {c: RIM.golden, d: [3, 2]})
 *   shadowBand 0..1   a hard-edged shadow sliding down over him from the crown (0 none, .6 to the eyes' lower lids,
 *                     1 the whole face and the beard's root); the jewel stays lit
 *   shadowCol         the shadow cel's tint (default a violet-indigo, alpha .52)
 *   wind              pass q12(t): hair and beard locks stir in a 6-drawing cycle; windAmp 0..2 (default 1)
 *   jewelGlow 0..2    the jewel's glow strength on e (default 1)
 *   jewelUnderBand    true: the shadow band covers the jewel too (drawn before it) and its glow fades as it is covered
 * }
 * Returns { jewel, eyeNear, eyeFar, chin, crownTop, beardTip, scale, glow(e) } in screen px.
 */
export function aldricBust(g, e, P, o = {}) {
  const s = o.s ?? .8, dir = o.dir ?? 1;
  const [C, G] = buffer(g);
  G.translate(o.x ?? 960, o.y ?? 640); G.scale(s * dir, s);
  const K = context(P, o, s);
  K.skinRim = K.rim ? { c: K.rim.c, d: [K.rim.d[0] * .8, K.rim.d[1] * .8] } : null;
  const E = K.E, Hc = K.C.hair;
  bustMantle(G, K);
  hairMass(G, K, Hc, HAIR_BACK_NEAR, 1);
  hairMass(G, K, Hc, HAIR_BACK_FAR, 2);
  crown(G, K, CROWN3Q, 'back');
  bustTorso(G, K);
  beardCast(G, K);
  chain(G, K);
  pauldron(G, K, 236, 144, -1, .72);
  pauldron(G, K, -330, 150, 1, 1);
  hairMass(G, K, Hc, HAIR_FRONT, 3);
  hairCap(G, K);
  bustFace(G, K);
  eye3q(G, K, BUST.eyeNear[0], BUST.eyeNear[1], 100, 38, -1, 1);
  eye3q(G, K, BUST.eyeFar[0], BUST.eyeFar[1], 46, 32, 1, .55);
  brow(G, K, [56, -242], [-112, -230], 42, E.brow, 20);
  brow(G, K, [90, -246], [164, -238], 26, [E.brow[0] * .8, E.brow[1] * .5, E.brow[2] * .5], 21);
  bustBeard(G, K);
  hairMass(G, K, Hc, HAIR_TEMPLE, 4);
  hairMass(G, K, Hc, HAIR_TEMPLE_FAR, 5);
  const cr = crown(G, K, CROWN3Q, 'front');
  // o.jewelUnderBand: the jewel is drawn before the shadow band, so the band darkens it with the rest of the crown (and
  // its glow goes out as the band covers it); by default it stays lit over the band
  const under = !!o.jewelUnderBand;
  if (under) jewel(G, cr.jewel, 2);
  // the shadow band: a hard-edged shadow cel sliding down from the crown (it follows the planes: lower across the nose)
  const sb = clamp(o.shadowBand ?? 0);
  let jCov = 0;
  if (sb > 0) {
    const y0 = lerp(-640, 140, sb);
    G.save(); G.globalCompositeOperation = 'source-atop'; G.fillStyle = o.shadowCol ?? 'rgba(40,22,66,.52)';
    G.fill(path([[-800, -900, 1], [800, -900, 1], [800, y0 + 70, 1], [150, y0 + 22], [118, y0 + 30, 1], [96, y0 + 8, 1], [-60, y0 - 4], [-800, y0 - 40, 1]]));
    G.restore();
    const [, jy, , jh] = cr.jewel; jCov = clamp((y0 + 7 - (jy - jh)) / (2 * jh));
  }
  if (!under) jewel(G, cr.jewel, 2);
  const M = G.getTransform(), J = devPt(M, cr.jewel[0], cr.jewel[1]), k = devScale(M);
  const lk = E.look || [0, 0], IN = devPt(M, BUST.eyeNear[0] - lk[0] * 11 + 2, BUST.eyeNear[1] + 4), IF = devPt(M, BUST.eyeFar[0] + lk[0] * 5, BUST.eyeFar[1] + 3);
  paste(g, e, C, o.occlude);
  const R = {
    jewel: J, eyeNear: devPt(M, ...BUST.eyeNear), eyeFar: devPt(M, ...BUST.eyeFar), chin: devPt(M, 0, 0),
    crownTop: devPt(M, ...BUST.crownTop), beardTip: devPt(M, ...BUST.beardTip), scale: k,
    glow(ee) {
      ee.save(); ee.setTransform(1, 0, 0, 1, 0, 0);
      const jg = (o.jewelGlow ?? 1) * (under ? 1 - .85 * jCov : 1);
      if (jg > 0) jewelGlow(ee, J[0], J[1], 90 * k * jg, under ? .5 + .5 * (1 - jCov) : 1);
      // the eyes keep a faint crimson gleam once the corruption shows (crimson > .2), strongest in the shadow
      const cg = Math.min(1, Math.max(0, (o.crimson ?? .15) - .2) * (1.4 + sb * 1.2));
      if (cg > 0) { jewelGlow(ee, IN[0], IN[1], 20 * k, cg); jewelGlow(ee, IF[0], IF[1], 13 * k, cg * .8); }
      ee.restore();
    },
  };
  if (e) R.glow(e);
  return R;
}

// ———————————————————————————————— the eye (extreme close-up) ————————————————————————————————
// Local units at s = 1 are screen px. The origin is the middle of the eye opening; the eye is ~1200 wide (the outer
// corner at x ≈ -600 with the crow's feet beyond it, the inner corner at x ≈ +560, the nose bridge from x ≈ +740),
// the heavy brow across the top (y ≈ -380 … -620), the cheek below (y > 260). The skin fills ±1400 × ±900, so at the
// default placement (x = W/2 + 40, y = H * .46, s = 1) the frame is covered edge to edge.
export const EYE = { iris: [40, 18], innerCorner: [560, 10], outerCorner: [-600, 40] };
const EYE_RI = 196;   // the iris radius
function eyeUpper(lid) {   // the upper lid edge, inner corner → outer corner; lid 0..1 lowers it (most at the middle)
  const d = k => lid * 190 * k;
  return [[560, 10, 1], [450, -130 + d(.55)], [250, -205 + d(.9)], [-20, -214 + d(1)], [-300, -168 + d(.92)], [-500, -76 + d(.6)], [-600, 40, 1]];
}
const EYE_LOWER = [[-600, 40, 1], [-470, 128], [-220, 186], [80, 192], [340, 150], [490, 80], [560, 10, 1]];
const yOn = (pts, x) => {   // y of a left-to-right or right-to-left polyline at x
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if ((x - a[0]) * (x - b[0]) <= 0) return lerp(a[1], b[1], (x - a[0]) / ((b[0] - a[0]) || 1)); }
  return pts[pts.length - 1][1];
};
// the brow in close-up: thirty-odd locks from the inner end (bristling up) to the outer end (drooping over the corner)
function ecuBrow(G, K, seed) {
  const C = K.C.hair, sp = bez([680, -372], [360, -476], [-200, -480], [-820, -250], 24);
  const at = (t, off) => { const f = clamp(t) * 23, i = Math.min(22, Math.floor(f)), r = f - i, [, , nx, ny] = frame(sp, Math.round(f));
    return [lerp(sp[i][0], sp[i + 1][0], r) - nx * off, lerp(sp[i][1], sp[i + 1][1], r) - ny * off]; };   // off > 0: down
  const N = 34, locks = [];
  for (let k = 0; k < N; k++) {
    const h = a => hash(seed * 31 + k * 7.3 + a);
    const t0 = Math.pow(k / (N - 1), 1.15) * .78 + h(1) * .05, len = .2 + h(2) * .16 + (t0 > .5 ? .08 : 0);
    const off = (h(3) - .5) * 150 + (t0 > .6 ? 30 : 0), w = 30 + h(4) * 26;
    locks.push({ t0, len, off, w, droop: (t0 + len > .8 ? 1 : .3) * (40 + h(5) * 70), up: t0 < .1 ? 1 : 0, k });
  }
  locks.sort((a, b) => a.off - b.off);   // the upper locks first, the lower (overhanging) ones in front
  for (const L of locks) {
    const pts = [];
    for (let j = 0; j <= 10; j++) {
      const u = j / 10, p = at(L.t0 + L.len * u, L.off * (1 - u * .3));
      pts.push([p[0], p[1] + u * u * L.droop - L.up * (1 - u) * 26 + Math.sin(K.ph + L.k) * K.windAmp * u * u * 8]);
    }
    const low = L.off > 40, Pp = lens(pts, L.w, 0, 0, 1);
    cel(G, Pp, { f: low ? C.s : C.f, s: low ? C.u : C.s, so: K.SO(9), l: C.l, lw: 3,
      clipFn: gg => { if (!low) { const st = lens(pts, L.w * .22, -L.w * .16, .15, .75); if (st) { gg.fillStyle = C.h; gg.fill(path(st)); } } } });
  }
  // bristles at the inner end, standing up
  for (let k = 0; k < 4; k++) { const r = at(.02 + k * .03, -40 + k * 14); cel(G, lens(bez(r, [r[0] - 10, r[1] - 50], [r[0] - 30, r[1] - 100], [r[0] - 70 - k * 12, r[1] - 130 - k * 10], 8), 22, 0, 0, 1), { f: C.f, s: C.s, so: K.SO(5), l: C.l, lw: 2.6 }); }
  return at;
}
export function aldricEye(g, e, P, o = {}) {
  const s = o.s ?? 1, dir = o.dir ?? 1;
  const [Cv, G] = buffer(g);
  G.translate(o.x ?? W / 2 + 40, o.y ?? H * .46); G.scale(s * dir, s);
  const K = context(P, { ...o, expr: o.expr ?? 'benevolent' }, s);
  const { C } = K, S = C.skin, I = C.iris, lid = clamp(o.lid ?? .22, -.1, .85), look = o.look ?? [0, 0];
  const LW = 5.2, wr = mix(S.l, S.f, .3);
  const UP = eyeUpper(lid);
  // the skin, edge to edge, with hard-edged planes: the socket under the brow ridge, the nose's side, the hollow under
  // the bag, the temple turning away; the cheekbone and the lid's fold catch the light
  cel(G, [[-1400, -900, 1], [1400, -900, 1], [1400, 900, 1], [-1400, 900, 1]], { f: S.f, s: S.s, h: S.h,
    sh: [
      [[780, -330], [560, -380], [240, -420], [-160, -420], [-520, -360], [-820, -240], [-900, -120], [-760, -160], [-480, -250], [-140, -300], [220, -300], [520, -250], [700, -140], [760, -40]],
      [[770, -500, 1], [1400, -560, 1], [1400, 900, 1], [990, 900, 1], [900, 520], [830, 220], [780, -40]],
      [[-1400, -900, 1], [-1090, -900, 1], [-1010, -300], [-1050, 200], [-1110, 900, 1], [-1400, 900, 1]],
    ],
    hi: [
      [[-900, 420, 1], [-640, 440], [-360, 500], [-560, 520], [-820, 500]],
      [[-260, -296 + lid * 100], [60, -324 + lid * 110], [380, -296 + lid * 90], [180, -284 + lid * 100], [-120, -280 + lid * 100]],
      [[800, -320, 1], [836, -100], [884, 300], [912, 700, 1], [874, 300], [818, -100]],
    ] });
  // the tear trough by the nose, in half shade
  G.fillStyle = mix(S.f, S.s, .5); G.fill(path([[-60, 306, 1], [180, 318], [420, 274], [590, 200], [660, 220, 1], [450, 310], [200, 346]]));
  // a soft airbrushed turn of the form (the close-up's one painted touch): darker toward the temple and the nose
  airbrush(G, -1200, 100, 520, 900, S.s, .35); airbrush(G, 1100, 100, 420, 900, S.s, .3); airbrush(G, -200, 560, 700, 220, S.h, .25);
  // wrinkles: crow's feet fanning from the outer corner, the bag's lines, the lid creases
  const crow = [[[-640, 26], [-770, -6], [-900, -70], [-1000, -140]], [[-660, 60], [-800, 62], [-940, 44]], [[-650, 96], [-780, 140], [-900, 206], [-980, 256]],
    [[-620, 132], [-720, 214], [-800, 306]], [[-700, -40], [-820, -114], [-900, -196]]];
  crow.forEach((pts, i) => line(G, pts, wr, LW * (i % 2 ? .7 : .95)));
  line(G, [[-570, 214], [-300, 280], [40, 298], [330, 262], [540, 186]], wr, LW * .95);
  line(G, [[-440, 336], [-160, 384], [160, 388], [430, 330]], wr, LW * .7);
  const crease = [[520, -150], [300, -290 + lid * 120], [0, -310 + lid * 140], [-300, -270 + lid * 130], [-560, -150 + lid * 70], [-700, -10]];
  line(G, crease, mix(S.l, S.f, .2), LW * 1.05);
  line(G, [[340, -350 + lid * 60], [0, -372 + lid * 70], [-340, -330 + lid * 60], [-620, -200]], mix(S.l, S.f, .42), LW * .7);
  // the hood: the fold drooping over the outer third, in half shade
  {
    const xs = [-140, -300, -440, -560, -650, -700], top = xs.map(x => [x, yOn(crease.slice().reverse(), x) + 6]), bot = xs.slice().reverse().map(x => [x, yOn(UP.slice().reverse(), x) - 52 - (x + 700) * .02]);
    G.fillStyle = mix(S.f, S.s, .45); G.fill(path([[...top[0], 1], ...top.slice(1, -1), [...top[top.length - 1], 1], ...bot]));
    line(G, [...bot.slice(0, -1), [-150, yOn(UP.slice().reverse(), -150) - 60]], mix(S.l, S.f, .25), LW * .8);
  }
  // the eye opening
  const WP = path([...UP, ...EYE_LOWER.slice(1, -1)]);
  G.save(); G.clip(WP);
  G.fillStyle = C.sclera; G.fill(WP);
  G.fillStyle = mix(C.sclera, S.s, .4);   // the eyeball's roundness: both corners in shade
  G.fill(path([[-640, -300, 1], [-400, -300], [-440, 0], [-380, 220, 1], [-640, 220, 1]])); G.fill(path([[620, -300, 1], [440, -300], [460, 0], [420, 220, 1], [620, 220, 1]]));
  G.fillStyle = mix(C.sclera, S.s, .62);   // the lid's cast shadow along the top
  G.fill(path([...UP.map(([x, y]) => [x, y - 20, 1]), ...UP.slice().reverse().map(([x, y]) => [x, y + 62 - Math.abs(x) * .03])]));
  cel(G, [[560, 10, 1], [516, -26], [488, 12], [516, 46]], { f: mix(S.f, '#d88080', .3), s: mix(S.s, '#a85a6a', .2), so: K.SO(8), l: mix(S.l, '#a85a6a', .2), lw: LW * .5 });
  // the iris: base, the lid's shadow, the crimson-touched inner ring, fibres, the pupil, the light through the cornea
  const ix = EYE.iris[0] + look[0] * 140, iy = EYE.iris[1] + look[1] * 50, ri = EYE_RI, IR = new Path2D(); IR.arc(ix, iy, ri, 0, TAU);
  G.fillStyle = I.f; G.fill(IR);
  G.save(); G.clip(IR);
  const ring = []; for (let k = 0; k < 28; k++) { const a = k / 28 * TAU, r = ri * (.56 + (k % 2 ? .07 : 0) + hash(k * 4.7) * .06); ring.push([ix + Math.cos(a) * r, iy + Math.sin(a) * r, 1]); }
  G.fillStyle = I.ring; G.fill(path(ring));
  G.fillStyle = mix(I.f, I.s, .5); G.fillRect(ix - ri, iy - ri, ri * 2, ri * .92);
  for (let k = 0; k < 72; k++) {   // radial fibres: light in the lower half, dark in the upper
    const a = k / 72 * TAU + hash(k * 3.1) * .05, r0 = ri * (.42 + hash(k) * .1), r1 = ri * (.78 + hash(k * 7) * .19), low = Math.sin(a) > -.1;
    const sp = [[ix + Math.cos(a) * r0, iy + Math.sin(a) * r0], [ix + Math.cos(a + .035) * (r0 + r1) / 2, iy + Math.sin(a + .035) * (r0 + r1) / 2], [ix + Math.cos(a) * r1, iy + Math.sin(a) * r1]];
    const p = lens(sp, (k % 3 ? 5 : 8), 0, 0, 1); if (p) { G.fillStyle = low ? mix(I.f, I.h, .4) : mix(I.s, I.l, .3); G.fill(path(p)); }
  }
  G.fillStyle = I.s; G.fill(path([[ix - ri, iy - ri, 1], [ix + ri, iy - ri, 1], [ix + ri, iy - ri * .5], [ix + ri * .3, iy - ri * .56], [ix - ri * .4, iy - ri * .5], [ix - ri, iy - ri * .44, 1]]));
  G.fillStyle = I.pupil; G.beginPath(); G.arc(ix, iy, ri * .36, 0, TAU); G.fill();
  G.fillStyle = I.h; G.fill(path([[ix - ri, iy + ri * .34, 1], [ix - ri * .5, iy + ri * .52], [ix, iy + ri * .58], [ix + ri * .5, iy + ri * .52], [ix + ri, iy + ri * .34, 1], [ix + ri, iy + ri, 1], [ix - ri, iy + ri, 1]]));
  G.fillStyle = mix(I.h, '#ffffff', .4); G.fill(path([[ix - ri * .7, iy + ri * .8, 1], [ix, iy + ri * .72], [ix + ri * .7, iy + ri * .8, 1], [ix + ri * .6, iy + ri, 1], [ix - ri * .6, iy + ri, 1]]));
  G.restore();
  G.strokeStyle = I.l; G.lineWidth = 10; G.stroke(IR);
  G.fillStyle = '#ffffff';   // two highlights and a window's reflection, hard-edged
  G.beginPath(); G.ellipse(ix + ri * .4, iy - ri * .36, ri * .25, ri * .16, -.6, 0, TAU); G.fill();
  G.beginPath(); G.arc(ix - ri * .46, iy + ri * .3, ri * .08, 0, TAU); G.fill();
  const arc = []; for (let k = 0; k <= 10; k++) { const a = .25 + k / 10 * 1.0; arc.push([ix + Math.cos(a) * ri * .84, iy + Math.sin(a) * ri * .84]); }
  const AR = lens(arc, 12, 0, 0, 1); if (AR) { G.fillStyle = rgba('#ffffff', .85); G.fill(path(AR)); }
  G.restore();
  // the lower lid: its wet rim catching the light, then the line
  line(G, EYE_LOWER.slice(1, -1).map(([x, y]) => [x, y + 13]), mix(S.h, '#ffd8d0', .3), LW * 1.7);
  line(G, [[-600, 40], [-470, 134], [-220, 194], [80, 200], [340, 158], [470, 96]], mix(S.l, S.f, .15), LW * .9);
  // the upper lash line: a thick cel, heaviest at the outer end, ending in the 80s flick
  const t = 52, kx = x => .4 + .6 * clamp((560 - x) / 1160);
  const LL = UP.slice(1, -1).map(([x, y]) => [x, y - t * kx(x) * .72]);
  const LR = UP.slice(1, -1).reverse().map(([x, y]) => [x, y + t * kx(x) * .28]);
  cel(G, [[580, 18, 1], ...LL, [-640, 20], [-700, 50, 1], [-626, 64, 1], ...LR, [548, 20, 1]], { f: C.lash });
  // four long lashes curling out at the outer end
  for (let k = 0; k < 4; k++) {   // a few lash clumps sweeping out of the line's outer end
    const x0 = [-300, -400, -480, -548][k], y0 = yOn(UP.slice().reverse(), x0) - t * kx(x0) * .4, L = [56, 76, 96, 104][k], a = [-2.45, -2.6, -2.75, -2.9][k];
    const sp = bez([x0, y0], [x0 + Math.cos(a) * L * .4, y0 + Math.sin(a) * L * .4], [x0 + Math.cos(a - .2) * L * .8, y0 + Math.sin(a - .2) * L * .8], [x0 + Math.cos(a - .38) * L, y0 + Math.sin(a - .38) * L], 8);
    cel(G, blade(sp, u => (22 + k * 3) * Math.pow(1 - u, .75)), { f: C.lash });
  }
  // the heavy brow, its locks drooping over the outer corner
  ecuBrow(G, K, 60);
  // the temple: long white locks falling past the outer edge
  hairMass(G, K, C.hair, { L: [[-1080, -900], [-1120, -400], [-1140, 100], [-1180, 900]], R: [[-860, -900], [-900, -500], [-940, 0], [-960, 700]],
    tips: [[0, 1, -20], [.5, .9, -10], [1, .96, 10]], notch: .7, sway: 14, so: 40, lw: 5.5, sheen: [.36, .42], flow: 5, wave: [24, 1] }, 61);
  // the shadow band (as on the bust): a hard-edged shadow sliding down from the top
  const sb = clamp(o.shadowBand ?? 0);
  if (sb > 0) {
    const y0 = lerp(-900, 900, sb);
    G.save(); G.globalCompositeOperation = 'source-atop'; G.fillStyle = o.shadowCol ?? 'rgba(40,22,66,.52)';
    G.fill(path([[-1500, -1000, 1], [1500, -1000, 1], [1500, y0 + 60, 1], [-1500, y0 - 60, 1]])); G.restore();
  }
  // the crimson glint: a small, sharp four-point star in the iris (protected: drawn after the shadow)
  const gl = clamp(o.glint ?? 0), gx = ix - ri * .26, gy = iy - ri * .22;
  if (gl > 0) {
    const r = 74 * gl, st = [];
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2, rr = k % 2 ? r * .15 : r * (k % 4 ? .6 : 1); st.push([gx + Math.cos(a) * rr, gy + Math.sin(a) * rr, 1]); }
    cel(G, st, { f: CRIMSON.f, l: CRIMSON.deep, lw: 2.4 });
    G.fillStyle = CRIMSON.core; G.beginPath(); G.arc(gx, gy, r * .14, 0, TAU); G.fill();
  }
  const M = G.getTransform(), k = devScale(M), IRp = devPt(M, ix, iy), GP = devPt(M, gx, gy);
  paste(g, e, Cv, o.occlude);
  const R = { iris: IRp, glint: GP, scale: k,
    glow(ee) {
      const cg = Math.max(0, (o.crimson ?? .15) - .2);
      ee.save(); ee.setTransform(1, 0, 0, 1, 0, 0);
      if (cg > 0) jewelGlow(ee, IRp[0], IRp[1], ri * .62 * k, Math.min(.5, cg * .4));
      if (gl > 0) { jewelGlow(ee, GP[0], GP[1], 56 * k * gl, .75 * gl); flare(ee, GP[0], GP[1], .2 * k * gl, CRIMSON.glow, { ghosts: false, streak: 900, spikes: 4, rot: .78 }); }
      ee.restore();
    } };
  if (e) R.glow(e);
  return R;
}
// ———————————————————————————————— on the throne (frontal, symmetric) ————————————————————————————————
// Local units at s = 1 are screen px. The origin is the middle of the seat's front edge, on the seat surface; y down.
// He sits with his feet on the floor at y = +105 (so the seat is 105 above the floor) and the crown's tallest point at
// y ≈ -247: ~350 tall. The mantle spreads to x ≈ ±112 at the floor, the shoulders to ±62; the golden sword stands
// point-down between his knees (its tip on the floor at x = 0), both hands on its pommel at hand 0; at hand 1 his right
// hand (screen-left) is raised above the shoulder beside the crown, palm out, in blessing: clear of his own silhouette,
// so the gesture changes his outline, and in front of the throne's sun disc (on the court's throne the palm, blessPalm,
// lands on the dark enamel), so a light at the palm stands out. o.handK draws the blessing hand larger (about the
// wrist), as a distant gesture is drawn; R.palm is the palm's centre on screen.
export const THRONE = { seat: [0, 0], floor: 105, crownTop: -247, head: [0, -185], jewel: [0, -205], shoulders: 62, mantleW: 112,
  seatW: 150, backTop: -250, blessPalm: [-84, -251] };
const sym = pts => [...pts, ...pts.slice().reverse().map(([x, y, f]) => f ? [-x, y, 1] : [-x, y])];
export function aldricThrone(g, e, P, o = {}) {
  const s = o.s ?? 1, hand = clamp(o.hand ?? 0), he = hand * hand * (3 - 2 * hand);
  const [Cv, G] = buffer(g);
  G.translate(o.x ?? W / 2, o.y ?? H * .6); G.scale(s, s);
  const K = context(P, { ...o, light: o.light ?? [0, -1], expr: o.expr ?? 'benevolent' }, s);
  K.lw = 1.7; K.lwHair = 1.4;
  const { C } = K, Gd = C.gold, Rb = C.robe, Sk = C.skin, Hc = C.hair, lin = C.sky, lw = K.lw, rim = K.rim;
  const wob = (k, a = 1) => Math.sin(K.ph + k * 1.7) * K.windAmp * a;   // the wind in the mantle's hem and the hair's ends
  // the mantle: its sky-blue lining seen all round him, the deep outer face turning at the edges, a gold border
  const mantle = sym([[0, -150, 1], [-44, -152], [-74, -136], [-92, -90], [-100, -20], [-106, 50], [-112 + wob(1, 2), 104, 1], [-66, 106, 1], [-60, 40], [-56, -40]]).slice(0, -1);
  cel(G, sym([[-50, -154, 1], [-80, -136], [-98, -86], [-108, -16], [-116, 50], [-122 + wob(1, 2), 106, 1]]).filter((p, i, a) => i < a.length), { f: C.skyDeep.f, l: C.skyDeep.l, lw, rim });
  cel(G, mantle, { f: lin.f, s: lin.s, l: lin.l, lw, rim, sh: [sym([[-60, -120, 1], [-80, -90], [-90, 0], [-96, 104, 1], [-84, 104, 1], [-74, 0], [-64, -90]]).slice(0, 7), sym([[-60, -120, 1], [-80, -90], [-90, 0], [-96, 104, 1], [-84, 104, 1], [-74, 0], [-64, -90]]).slice(7)] });
  for (const d of [-1, 1]) line(G, [[d * 100, -60], [d * 104, 0], [d * 108, 50], [d * (114 - wob(1, 2) * d), 104]], Gd.f, 3.2);
  // hair falling behind the shoulders
  for (const d of [-1, 1]) cel(G, [[d * 14, -204, 1], [d * 30, -196], [d * 40, -170], [d * 50, -136], [d * (56 + wob(2, 2) * d), -104, 1], [d * 44, -110], [d * (38 + wob(3, 1.5) * d), -96, 1], [d * 30, -120], [d * 24, -160]], { f: Hc.s, l: Hc.l, lw: K.lwHair });
  // the lower robe over the lap and the shins, folds between the knees, a gold hem; the shoes
  for (const d of [-1, 1]) cel(G, [[d * 12, 96], [d * 22, 106, 1], [d * 6, 106, 1], [d * 6, 96]], { f: Gd.s, l: Gd.l, lw: lw * .8 });
  // (seated: the thighs come toward us, so the knees make a broad shelf at the seat's height; the robe falls from them)
  cel(G, sym([[0, -64, 1], [-36, -62], [-48, -36], [-56, -10], [-56, 4, 1], [-50, 14, 1], [-50, 50], [-52, 98, 1], [-28, 101], [-10, 98]]), { f: Rb.f, s: Rb.s, h: Rb.h, l: Rb.l, lw, rim,
    sh: [
      [[-5, -40, 1], [5, -40, 1], [12, 4], [6, 30], [9, 98, 1], [-9, 98, 1], [-6, 30], [-12, 4]],   // the robe sinking between the knees
      [[-56, 5, 1], [-4, 4, 1], [-6, 22], [-30, 20], [-56, 26, 1]], [[56, 5, 1], [56, 26, 1], [30, 20], [6, 22], [4, 4, 1]],   // under the knees: the robe hangs from them
      [[-38, 22, 1], [-30, 24], [-33, 98, 1], [-43, 98, 1]], [[38, 22, 1], [43, 98, 1], [33, 98, 1], [30, 24]],   // folds hanging from them
    ],
    hi: [[[-54, -8], [-34, -20], [-10, -14], [-14, 0], [-40, 2]], [[54, -8], [40, 2], [14, 0], [10, -14], [34, -20]]] });
  for (const d of [-1, 1]) { line(G, [[d * 10, -60], [d * 22, -34], [d * 30, -16]], Rb.l, .8); line(G, [[d * 26, -60], [d * 38, -40], [d * 48, -18]], Rb.l, .7); line(G, [[d * 6, 4], [d * 28, 2], [d * 54, 5]], Rb.l, 1.1); }
  cel(G, sym([[0, 90, 1], [-24, 92], [-50, 90, 1], [-51, 99, 1], [-26, 101], [0, 100, 1]]).slice(0, 12), { f: Gd.f, s: Gd.s, l: Gd.l, lw: lw * .8 });
  // the torso: the ivory robe, a gold band down the middle, the belt
  cel(G, sym([[0, -150, 1], [-30, -150], [-42, -132], [-40, -96], [-36, -62, 1]]), { f: Rb.f, s: Rb.s, h: Rb.h, l: Rb.l, lw, rim,
    sh: [[[-40, -120, 1], [-32, -118], [-30, -66, 1], [-36, -64, 1]], [[40, -120, 1], [36, -64, 1], [30, -66, 1], [32, -118]]] });
  cel(G, sym([[0, -150, 1], [-6, -150, 1], [-6, 96, 1]]), { f: Gd.f, s: Gd.s, l: Gd.l, lw: lw * .7, sh: [[[1, -150, 1], [6, -150, 1], [6, 96, 1], [1, 96, 1]]] });
  cel(G, sym([[0, -66, 1], [-37, -66, 1], [-38, -56, 1]]), { f: Gd.f, s: Gd.s, h: Gd.h, l: Gd.l, lw: lw * .8, hi: [[[-34, -64, 1], [34, -64, 1], [34, -62, 1], [-34, -62, 1]]] });
  // the golden sword, point-down on the floor: blade, sun-shaped guard, grip, pommel
  cel(G, [[-4, -52, 1], [4, -52, 1], [3, 80], [0, 104, 1], [-3, 80]], { f: mix(Gd.h, C.cloth.f, .3), s: Gd.s, l: Gd.l, lw: lw * .8, sh: [[[0, -52, 1], [4, -52, 1], [3, 80], [0, 104, 1]]] });
  line(G, [[0, -48], [0, 86]], Gd.l, .8);
  cel(G, [[-17, -56, 1], [-8, -58], [0, -63, 1], [8, -58], [17, -56, 1], [9, -51], [0, -49, 1], [-9, -51]], { f: Gd.f, s: Gd.s, so: [0, -2], h: Gd.h, l: Gd.l, lw: lw * .8 });
  cel(G, [[-2.6, -76, 1], [2.6, -76, 1], [2.4, -60, 1], [-2.4, -60, 1]], { f: Gd.s, l: Gd.l, lw: lw * .6 });
  { const pm = new Path2D(); pm.arc(0, -79, 4.4, 0, TAU); cel(G, pm, { f: Gd.f, s: Gd.s, so: [0, -2], h: Gd.h, l: Gd.l, lw: lw * .7 }); }
  // the arms: the left (screen-right) always on the pommel; the right rising from the pommel to bless
  const arm = (d, Ex, Ey, Hx, Hy) => {
    const Sx = d * 46, Sy = -140;
    // upper arm (a wide sleeve) and forearm, a gold cuff at the wrist
    cel(G, [[Sx - d * 10, Sy - 4, 1], [Sx + d * 10, Sy, 1], [Ex + d * 8, Ey + 2], [Ex - d * 2, Ey + 8, 1], [Ex - d * 8, Ey - 4]], { f: Rb.f, s: Rb.s, so: [d * 3, 0], l: Rb.l, lw, rim });
    const fx = Hx - Ex, fy = Hy - Ey, fl = Math.hypot(fx, fy) || 1, nx = -fy / fl, ny = fx / fl, wE = 8, wH = 5;
    const wx = Ex + fx * .86, wy = Ey + fy * .86;
    cel(G, [[Ex + nx * wE, Ey + ny * wE, 1], [wx + nx * wH, wy + ny * wH, 1], [wx - nx * wH, wy - ny * wH, 1], [Ex - nx * wE, Ey - ny * wE, 1]], { f: Rb.f, s: Rb.s, so: [d * 2, 0], l: Rb.l, lw, rim });
    cel(G, [[wx + nx * 5.4 - fx / fl * 2, wy + ny * 5.4 - fy / fl * 2, 1], [wx + nx * 5.4 + fx / fl * 2.4, wy + ny * 5.4 + fy / fl * 2.4, 1], [wx - nx * 5.4 + fx / fl * 2.4, wy - ny * 5.4 + fy / fl * 2.4, 1], [wx - nx * 5.4 - fx / fl * 2, wy - ny * 5.4 - fy / fl * 2, 1]], { f: Gd.f, l: Gd.l, lw: lw * .6 });
    return [wx, wy, fx / fl, fy / fl];
  };
  const fist = (x, y, d) => cel(G, [[x - 5, y - 3], [x + 5, y - 3], [x + 6, y + 3], [x, y + 6], [x - 6, y + 3]], { f: Sk.f, s: Sk.s, so: [d * 1.5, -1], l: Sk.l, lw: lw * .7 });
  arm(1, 56, -96, 7, -68); fist(6, -67, 1);
  // the right arm's path: from the pommel out and up, the elbow out to the side, the forearm upright, the hand above the
  // shoulder beside the crown
  const ex = lerp(-56, -96, he) - 8 * Math.sin(Math.PI * he), ey = lerp(-96, -185, he);
  const hx = lerp(-7, -82, he) - 26 * Math.sin(Math.PI * he), hy = lerp(-68, -244, he);
  // the pauldrons and the gorget (over the shoulders, under the hair's front locks)
  for (const d of [-1, 1]) {
    cel(G, [[d * 30, -132, 1], [d * 62, -128, 1], [d * 60, -118, 1], [d * 32, -122, 1]], { f: Gd.f, s: Gd.s, so: [0, -2], l: Gd.l, lw: lw * .8 });
    cel(G, [[d * 28, -142, 1], [d * 46, -158], [d * 62, -150], [d * 66, -134, 1], [d * 46, -136], [d * 30, -136, 1]], { f: Gd.f, s: Gd.s, so: [d * -1, -3], h: Gd.h, ho: [d * 1, 2], l: Gd.l, lw: lw * .9, rim });
    const b = new Path2D(); b.arc(d * 48, -146, 2.6, 0, TAU); cel(G, b, { f: Gd.h, l: Gd.l, lw: .7 });
  }
  cel(G, sym([[0, -150, 1], [-20, -152], [-28, -146, 1], [-24, -140, 1], [0, -142, 1]]), { f: Gd.f, s: Gd.s, so: [0, -2], h: Gd.h, l: Gd.l, lw: lw * .8 });
  // the head group (front hair, face, beard, crown) a little larger than life, as the 80s draw a king: scaled about the neck
  const HS = 1.15; G.save(); G.translate(0, -160); G.scale(HS, HS); G.translate(0, 160);
  // the hair's front locks over the shoulders
  for (const d of [-1, 1]) cel(G, [[d * 16, -200, 1], [d * 24, -190], [d * 28, -170], [d * 32, -150], [d * (36 + wob(4) * d), -124, 1], [d * 28, -136], [d * (24 + wob(5) * d), -128, 1], [d * 20, -150], [d * 15, -176]],
    { f: Hc.f, s: Hc.s, so: [d * -2, 0], l: Hc.l, lw: K.lwHair, rim });
  // the head, frontal: an egg-shaped face, brows, small almond eyes (grey-blue, faintly crimson), the nose, the beard
  cel(G, [[0, -202, 1], [-13, -200], [-16, -186], [-14, -172], [-8, -162], [0, -159], [8, -162], [14, -172], [16, -186], [13, -200]], { f: Sk.f, s: Sk.s, l: Sk.l, lw: lw * .8,
    sh: [[[-16, -200, 1], [16, -200, 1], [16, -194], [0, -192], [-16, -194, 1]], [[1, -186, 1], [4, -176], [2, -172, 1], [0, -175, 1]]] });
  for (const d of [-1, 1]) {
    G.fillStyle = C.sclera; G.beginPath(); G.ellipse(d * 7, -183.5, 3.6, 1.5, 0, 0, TAU); G.fill();
    G.fillStyle = C.iris.ring; G.beginPath(); G.arc(d * 7, -183.4, 1.4, 0, TAU); G.fill();
    G.fillStyle = C.iris.s; G.beginPath(); G.arc(d * 7, -183.4, .7, 0, TAU); G.fill();
    line(G, [[d * 3, -184], [d * 7, -185.6], [d * 11, -184]], C.lash, 1.1);
    cel(G, [[d * 2.5, -187.6, 1], [d * 7, -190.6], [d * 12, -190], [d * 15.5, -186.4, 1], [d * 11, -188.2], [d * 6, -188.6], [d * 3, -186.4, 1]], { f: Hc.f, l: Hc.l, lw: .7 });
  }
  line(G, [[0, -182], [1, -175], [-1.5, -173.5]], Sk.l, .9);
  // the beard: long, to the middle of his chest, in three locks; the moustache over it
  for (const [d, k] of [[-1, 0], [1, 1]]) cel(G, [[d * 14, -184, 1], [d * 17, -170], [d * 18, -150], [d * 14, -126], [d * 8, -104 + wob(6 + k), 1], [d * 4, -118], [0, -166]], { f: Hc.f, s: Hc.s, so: [d * -2, -1], l: Hc.l, lw: K.lwHair });
  cel(G, [[-9, -168, 1], [9, -168, 1], [10, -140], [6, -110], [wob(7, 1.5), -88, 1], [-6, -110], [-10, -140]], { f: Hc.f, s: Hc.s, so: [-1.5, -1], l: Hc.l, lw: K.lwHair });
  line(G, [[-3, -150], [-2, -128], [-1, -106]], Hc.s, .8); line(G, [[4, -146], [3, -124]], Hc.s, .7);
  cel(G, sym([[0, -172.5, 1], [-5, -173.5], [-10, -170], [-13, -164, 1], [-8, -167.5], [-3, -169]]), { f: Hc.f, s: Hc.s, l: Hc.l, lw: .8 });
  // the crown, frontal (the bust's crown, scaled down), and the jewel
  G.save(); G.translate(0, -196); G.scale(.13, .13);
  const CR = { cx: 0, cy: 0, R: 176, yaw: 0, tilt: 16, bh: 58, hh: 236, lw: 11 }, Kc = { ...K, rim: K.rim ? { c: K.rim.c, d: [K.rim.d[0] / .13, K.rim.d[1] / .13] } : null, SO: k => [K.lx * k, K.ly * k], HO: k => [-K.lx * k, -K.ly * k] };
  crown(G, Kc, CR, 'back'); const cr = crown(G, Kc, CR, 'front'); jewel(G, cr.jewel, 8);
  G.restore();
  G.restore();   // the head group
  // the raised right hand last: in front of the hair and the beard when it is up
  const [wx, wy, ax, ay] = arm(-1, ex, ey, hx, hy), hk = o.handK ?? 1;
  let palm = [wx + ax * 9, wy + ay * 9];
  if (he < .5) fist(wx + ax * 4, wy + ay * 4, -1);
  else {   // the hand of blessing: the palm out, two fingers raised, the others folded, the thumb across (hk: larger about the wrist)
    const px = wx + ax * 5, py = wy + ay * 5, Q = ([x, y, f]) => [wx + (x - wx) * hk, wy + (y - wy) * hk, f];
    cel(G, [[px - 5, py + 4, 1], [px - 6, py - 4], [px - 3, py - 15, 1], [px - .5, py - 16, 1], [px + .4, py - 6], [px + 1.6, py - 17, 1], [px + 4.2, py - 16, 1], [px + 4, py - 6], [px + 5.4, py - 3], [px + 4.6, py + 4, 1]].map(Q),
      { f: Sk.f, s: Sk.s, so: [-1.5, 0], l: Sk.l, lw: lw * .7, rim });
    line(G, [[px - 4, py - 1], [px + 2, py - 2]].map(Q), Sk.l, .7);
    palm = Q([px, py - 6]);
  }
  const M = G.getTransform(), k = devScale(M), J = devPt(M, 0, -160 + (-36 + cr.jewel[1] * .13) * HS);
  // backlit: a bright rim round the whole silhouette, on the top and both sides (o.rimSil: false to skip)
  if (o.rim && o.rimSil !== false) {
    const a = devPt(M, -130, -250), b = devPt(M, 130, 112), r = Math.max(1.5, 2.6 * k);
    silRim(Cv, G, o.rim.c, [[0, r * 1.2], [r, r * .5], [-r, r * .5]], [Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), b[1] - a[1]]);
  }
  paste(g, e, Cv, o.occlude);
  const R = { jewel: J, head: devPt(M, 0, -160 - 22 * HS), hand: devPt(M, hx, hy), palm: devPt(M, palm[0], palm[1]), seat: devPt(M, 0, 0), floor: devPt(M, 0, 105), scale: k,
    glow(ee) { ee.save(); ee.setTransform(1, 0, 0, 1, 0, 0); jewelGlow(ee, J[0], J[1], 22 * k * (o.jewelGlow ?? 1)); ee.restore(); } };
  if (e) R.glow(e);
  return R;
}

