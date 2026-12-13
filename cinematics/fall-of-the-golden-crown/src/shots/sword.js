// T12 The Raised Sword (52.6–58.6): a low angle beside the captain (kit captainSwordLowAngle) under the court's night
// sky, two of the court's pillars rising at the frame's edges. Move: a slow push in (multiplane: the sky pushes least,
// the pillars more, the figure most). Cycles: the cape streaming on twos, the lantern's flicker, embers drifting up from
// the braziers, the clouds creeping. Action: the draw at T.draw2 (3 drawings on threes), the sword raised high (3
// drawings on threes) and held, lit from below by the lantern (an amber edge up the blade, one glint running up it);
// then two clashes (T.clash1, T.clash2): the sword brought to a high block (2 drawings on threes); a brother's blade
// swings in from beyond the frame (clash 1 from the upper right, clash 2 from the upper left), meets his on the last block
// drawing, darkens with the impact frames (2 frames on the frame of its sound) and is knocked back out of frame on twos;
// sparks, a 10-6-3 px shake. Two more brothers stand low at the frame's edges, swords drawn, crimson in their visors.
// Framing: the raised point stays inside the top and the lantern above the captions (the push is centred on the
// lantern's height). Flashes kept moderate: two in 0.46 s, the inversion darkened to about half brightness, no saturated
// red; the glow cleared on impact frames.
import { W, H, TAU, canvas, rgba, mix, rng, hex, airbrush, cel, line, poly } from '../cel.js';
import { BASE, PAL, AMBER, CRIMSON } from '../pal.js';
import { T, q12, seg, smooth, clamp } from '../story.js';
import { asset } from '../assets.js';
import { celLayer } from '../layer.js';
import { particles, impactFrame } from '../fx.js';
import { captainSwordLowAngle, knight } from '../kit/knight.js';

const T0 = 52.6, T1 = 58.6;
// the night court's colour model (dark plum-violet; lines stay coloured): the lantern below does the warm lighting
const mulc = (c, m) => '#' + hex(c).map((v, i) => Math.max(0, Math.min(255, Math.round(v * m[i]))).toString(16).padStart(2, '0')).join('');
const PN = (() => { const out = { name: 'courtNight' }; for (const [k, v] of Object.entries(BASE)) { out[k] = {}; for (const [kk, c] of Object.entries(v)) out[k][kk] = mulc(c, kk === 's' ? [.17, .11, .25] : kk === 'l' ? [.5, .3, .5] : [.36, .27, .44]); } return out; })();
const FPS = 24;
const frameOf = t => Math.floor(t * FPS + 1e-6);
// the figure's framing: scale at push 0; the lantern's height in the kit's warped units (above the soles); its screen row
const LAN = { s: 1.04, h: -398, y: 845 };
const CLASH = [T.clash1, T.clash2].map(tc => Math.round(tc * FPS));   // the frame nearest each clash (its sound)

// ——— the sky plate: ominous crimson-violet night, heavy cloud banks lit from below by the court's fires ———
const SKW = W + 360, SKH = H + 160;
function cloudBank(g, R, cx, cy, w, h, top, bot, rim) {
  // an irregular top (a few sines under an envelope), a gently wavy base, shaded top → base, a hard-edged lit band along
  // the underside (the fires below), soft dabs for the brush
  const n = 40, p = [R() * 9, R() * 9, R() * 9, R() * 9], T_ = [], B = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, env = Math.pow(Math.sin(u * Math.PI), .6), x = cx - w / 2 + u * w;
    T_.push([x, cy - h * env * (.62 + .22 * Math.sin(u * 8 + p[0]) + .12 * Math.sin(u * 21 + p[1]))]);
    B.push([x, cy + h * .1 * Math.sin(u * 4 + p[2]) * env]);
  }
  const shape = (A, Bb) => { g.beginPath(); A.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); Bb.slice().reverse().forEach(q => g.lineTo(q[0], q[1])); g.closePath(); };
  const gr = g.createLinearGradient(0, cy - h, 0, cy + h * .15);
  gr.addColorStop(0, top); gr.addColorStop(.65, mix(top, bot, .5)); gr.addColorStop(1, bot);
  shape(T_, B); g.fillStyle = gr; g.fill();
  const L = B.map(([x, y], i) => { const u = i / n; return [x, y - h * (.1 + .08 * Math.sin(u * 13 + p[3])) * Math.pow(Math.sin(u * Math.PI), .8)]; });
  shape(L, B); g.fillStyle = rgba(rim, .5); g.fill();
  g.save(); shape(T_, B); g.clip();
  for (let i = 0; i < 26; i++) { const x = cx + (R() - .5) * w, y = cy - R() * h * .8; airbrush(g, x, y, 40 + R() * 90, 10 + R() * 22, R() < .5 ? top : bot, .25); }
  g.restore();
}
function skyPlate() {
  const [c, g] = canvas(SKW, SKH), [ce, e] = canvas(SKW / 4, SKH / 4);
  const gr = g.createLinearGradient(0, 0, 0, SKH);
  for (const [o, col] of [[0, '#07040f'], [.3, '#170a26'], [.55, '#2e1032'], [.78, '#5a1834'], [.92, '#7c2432'], [1, '#93302e']]) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, SKW, SKH);
  // a sick violet glow high behind the clouds, and the fires' glow low
  airbrush(g, SKW * .62, SKH * .18, 820, 360, '#4a1c5c', .45);
  airbrush(g, SKW * .5, SKH * 1.02, 1300, 420, '#c0442e', .38);
  const R = rng(1207);
  // three tiers of cloud banks, far (small, low contrast) to near (big, dark)
  const tiers = [
    { n: 5, y: [.6, .78], w: [700, 1100], h: [70, 120], top: '#22102c', bot: '#6e2636', rim: '#d0583c' },
    { n: 4, y: [.36, .54], w: [900, 1400], h: [110, 170], top: '#160a22', bot: '#521c32', rim: '#b0403a' },
    { n: 3, y: [.1, .28], w: [1100, 1700], h: [150, 240], top: '#0b0616', bot: '#3a142a', rim: '#8a3036' },
  ];
  for (const tr of tiers) for (let i = 0; i < tr.n; i++) {
    const x = (i + .5 + (R() - .5) * .8) / tr.n * SKW, y = (tr.y[0] + R() * (tr.y[1] - tr.y[0])) * SKH;
    cloudBank(g, R, x, y, tr.w[0] + R() * (tr.w[1] - tr.w[0]), tr.h[0] + R() * (tr.h[1] - tr.h[0]), tr.top, tr.bot, tr.rim);
  }
  // emissive: only the low fire-glow (the sky itself is not a light)
  e.fillStyle = '#000'; e.fillRect(0, 0, ce.width, ce.height);
  const eg = e.createLinearGradient(0, ce.height * .6, 0, ce.height);
  eg.addColorStop(0, 'rgba(140,40,40,0)'); eg.addColorStop(1, 'rgba(150,46,40,0.42)');
  e.fillStyle = eg; e.fillRect(0, 0, ce.width, ce.height);
  return { c, e: ce };
}

// ——— the court's pillars at the frame's edges, seen from below (converging to a vanishing point high above) ———
function columnsPlate() {
  const [c, g] = canvas(W + 200, H + 200), VP = [W / 2 + 100, -3600], bottom = H + 200;
  const edge = (x, y) => x + (VP[0] - x) * (bottom - y) / (bottom - VP[1]);
  for (const [xa, xb, side] of [[-60, 190, -1], [1880, 2110, 1]]) {
    const top = -10, pts = [[xa, bottom], [xb, bottom], [edge(xb, top), top], [edge(xa, top), top]];
    const gr = g.createLinearGradient(xa, 0, xb, 0), inner = side < 0;
    // the side toward the aisle (inner) catches the fires' red; the outer edge the violet sky
    for (const [o, col] of inner ? [[0, '#2c1a3c'], [.07, '#0d0811'], [.55, '#150b17'], [.8, '#281222'], [.92, '#6a2830'], [1, '#180a10']]
                                 : [[0, '#180a10'], [.08, '#6a2830'], [.2, '#281222'], [.45, '#150b17'], [.93, '#0d0811'], [1, '#2c1a3c']]) gr.addColorStop(o, col);
    g.fillStyle = gr; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
    g.save(); g.globalAlpha = .18; g.strokeStyle = '#05030a'; g.lineWidth = 3;
    for (let i = 1; i < 9; i++) { const u = i / 9, xb0 = xa + (xb - xa) * u; g.beginPath(); g.moveTo(xb0, bottom); g.lineTo(edge(xb0, top), top); g.stroke(); }
    g.restore();
    // a gilded ring (the astragal) catching the fire low on the shaft
    const ry = 300; g.fillStyle = '#3e2418'; g.beginPath(); g.moveTo(edge(xa, ry) - 6, ry); g.lineTo(edge(xb, ry) + 6, ry); g.lineTo(edge(xb, ry - 26) + 6, ry - 26); g.lineTo(edge(xa, ry - 26) - 6, ry - 26); g.closePath(); g.fill();
    g.fillStyle = '#b8603a'; g.fillRect(inner ? edge(xb, ry) - 40 : edge(xa, ry) + 6, ry - 3, 34, 3);
  }
  return c;
}

// ——— his former brothers around him: two corrupted knights a few metres off, low in the frame (the camera is at the
// captain's feet), seen against the fires' glow as dark silhouettes in a middle guard, a red rim from the fires below,
// a crimson glint in each visor; painted once, then only pushed (multiplane: between the pillars and the captain) ———
const BRO = [   // [x, soles y, scale, flip]
  [1790, 1250, .56, true], [175, 1290, .6, false],
];
function brothersPlate() {
  const [c, g] = canvas(W, H), [ce, e] = canvas(W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  for (const [x, y, s, flip] of BRO) {
    g.setTransform(s, 0, 0, s, x, y);
    const r = knight(g, null, PAL.sil, { view: 'q', pose: 'guard', flip, corrupt: 1, cape: .3, wind: .4, light: [flip ? -.3 : .3, 1], rim: { c: '#c8503c', d: [flip ? 2 : -2, -3] }, ova: true, glow: false });
    g.setTransform(1, 0, 0, 1, 0, 0);
    r.glow(e);
  }
  const [m, mg] = canvas(W, H);   // their impact-frame silhouette
  mg.drawImage(c, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = SIL; mg.fillRect(0, 0, W, H);
  return { c, ce, m };
}

// ——— the attackers: a corrupted brother's longsword from beyond the frame, one on each clash ———
// Clash 1 comes from the upper right, clash 2 from the upper left. Drawings: the blade swinging in (2 frames, speed
// lines behind it), then on the captain's blade at the hit point (the last block drawing, 2 frames; its edge catches a
// crimson glint), the 2 impact frames (part of the dark silhouette), then knocked back out of frame in 3 drawings on
// twos. Dark steel, gold quillons, a leather grip, a dark gauntlet and its vambrace running out of the frame. It is drawn
// behind the captain (his blade in front where they cross).
const ATK = [{ ang: 2.2, side: 1 }, { ang: .94, side: -1 }];        // the blade's direction (hilt → point), rad
const AB = { len: 640, at: .58, w: 17, grip: 118 };                  // blade length, contact along it, half width, grip (px)
const AC = {
  steel: { f: '#322e46', s: '#1a1628', h: '#8a80b0', l: '#0e0a18' }, gold: { f: '#a8782c', s: '#5e3e14', h: '#e6b65a', l: '#2a1606' },
  leather: { f: '#3a2420', s: '#22140f', l: '#0e0806' }, plate: { f: '#2c2438', s: '#16101e', h: '#6a5c88', l: '#0a0610' },
};
const SIL = '#140814';                                               // the impact frames' dark silhouette
function atkState(F, fc) {
  const d = F - fc;
  if (d < -4 || d > 7) return null;
  if (d < -2) return { back: .3, turn: .32, smear: 1 };             // swinging in, the point still high
  if (d < 0) return { back: 0, turn: 0, hit: 1 };                    // on the captain's blade
  if (d < 2) return { back: 0, turn: 0, imp: 1 };                    // the impact frames
  const k = [.35, .8, 1.35][Math.floor((d - 2) / 2)];                 // knocked away, on twos
  return { back: k, turn: .3 * k };
}
// p: the hit point (screen px); A: ATK[i]; st: atkState(); returns the glint's ends (for the glow) or null
function attacker(g, p, A, st) {
  const ang = A.ang + st.turn * A.side, u = [Math.cos(A.ang), Math.sin(A.ang)];
  // the hand (the grip's middle) at rest on the hit, pulled back toward the attacker along the blade by st.back
  const hand0 = [p[0] - u[0] * (AB.len * AB.at + AB.grip * .5), p[1] - u[1] * (AB.len * AB.at + AB.grip * .5)];
  const hand = [hand0[0] - u[0] * st.back * 420, hand0[1] - u[1] * st.back * 420];
  const v = [Math.cos(ang), Math.sin(ang)], n = [-v[1], v[0]];
  const P = (a, b, sh) => [hand[0] + v[0] * a + n[0] * b, hand[1] + v[1] * a + n[1] * b, sh || 0];
  const sil = !!st.imp, M = m => sil ? { f: SIL, l: SIL, lw: 2 } : { f: m.f, s: m.s, so: [n[0] * 5, n[1] * 5], h: m.h, ho: [-n[0] * 3, -n[1] * 3], l: m.l, lw: 2.4 };
  const g0 = AB.grip * .5, L = AB.len, w = AB.w, up = n[1] < 0 ? 1 : -1;   // up: the side of the blade facing the sky
  if (st.smear) {   // speed lines trailing the swing, on the side it came from
    g.save(); g.strokeStyle = rgba('#d8c8f0', .24); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const b = up * (44 + i * 40), a0 = g0 + 180 + i * 60; g.lineWidth = 3 - i * .6; g.beginPath(); g.moveTo(...P(a0, b)); g.lineTo(...P(g0 + L * .92, b * 1.12)); g.stroke(); }
    g.restore();
  }
  // the vambrace, out of the frame behind the hand
  cel(g, [P(-30, -40, 1), P(-700, -58, 1), P(-700, 58, 1), P(-30, 40, 1)], M(AC.plate));
  if (!sil) line(g, [P(-80, up * -28), P(-700, up * -40)], AC.plate.h, 2);
  // the grip, the pommel, the gauntlet closed round the grip
  cel(g, [P(-g0 - 4, -11, 1), P(g0, -12, 1), P(g0, 12, 1), P(-g0 - 4, 11, 1)], M(AC.leather));
  const pm = new Path2D(); const pc = P(-g0 - 18, 0); pm.arc(pc[0], pc[1], 17, 0, TAU); cel(g, pm, M(AC.gold));
  cel(g, [P(-38, -36, 1), P(10, -40), P(40, -30, 1), P(44, 30, 1), P(8, 40), P(-38, 34, 1), P(-46, 0)], M(AC.plate));
  if (!sil) for (let i = 0; i < 3; i++) line(g, [P(-20 + i * 20, up * 34), P(-16 + i * 20, -up * 30)], AC.plate.l, 1.6);
  // the quillons, curving toward the point
  cel(g, [P(g0 - 8, -78, 1), P(g0 + 6, -70), P(g0 + 10, -18), P(g0 + 18, 0, 1), P(g0 + 10, 18), P(g0 + 6, 70), P(g0 - 8, 78, 1), P(g0 + 2, 40), P(g0 - 6, 0), P(g0 + 2, -40)], M(AC.gold));
  // the blade: dark steel, a fuller, its sky-side edge bright
  const B = [P(g0 + 12, -w, 1), P(g0 + L * .55, -w * .92), P(g0 + L - 50, -w * .8), P(g0 + L, 0, 1), P(g0 + L - 50, w * .8), P(g0 + L * .55, w * .92), P(g0 + 12, w, 1)];
  const BP = cel(g, B, M(AC.steel));
  let glint = null;
  if (!sil) {
    g.save(); g.clip(BP);
    g.fillStyle = AC.steel.s; g.fill(poly([P(g0 + 16, -3), P(g0 + L - 90, -2), P(g0 + L - 90, 2), P(g0 + 16, 3)]));
    g.fillStyle = mix(AC.steel.h, '#ffffff', .3); g.fill(poly([P(g0 + 16, up * w), P(g0 + L - 30, up * w * .7), P(g0 + L - 30, up * w * .42), P(g0 + 16, up * w * .6)]));
    if (st.hit) {   // the crimson glint along the edge as it meets his blade (a thin line, a small glow: no flash)
      g.fillStyle = CRIMSON.f; g.fill(poly([P(g0 + L * .18, up * w), P(g0 + L * .9, up * w * .62), P(g0 + L * .9, up * w * .4), P(g0 + L * .18, up * w * .7)]));
      glint = [P(g0 + L * .25, up * w * .8), P(g0 + L * .85, up * w * .55)];
    }
    g.restore();
  }
  return glint;
}

// ——— sparks: a radial burst of streaks (on ones), plus a slower cloud of sparks (fx.particles) ———
function sparkBurst(g, e, cx, cy, dt, seed) {
  if (dt < 0 || dt > .5) return;
  const R = rng(seed);
  g.save(); e.save(); g.lineCap = e.lineCap = 'round'; e.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, sp = 500 + R() * 1100, life = .2 + R() * .3, w = 1.6 + R() * 2.2;
    if (dt > life) continue;
    const vx = Math.cos(a) * sp, vy = Math.sin(a) * sp - 150, k = Math.exp(-dt * 3);
    const d = (1 - k) / 3, x = cx + vx * d, y = cy + vy * d + 700 * dt * dt;
    const tvx = vx * k, tvy = vy * k + 1400 * dt, L = .028;
    const fade = 1 - dt / life;
    g.strokeStyle = rgba('#fff6d8', fade); g.lineWidth = w;
    g.beginPath(); g.moveTo(x - tvx * L, y - tvy * L); g.lineTo(x, y); g.stroke();
    e.strokeStyle = rgba(AMBER.glow, .8 * fade); e.lineWidth = w * 3;
    e.beginPath(); e.moveTo(x - tvx * L, y - tvy * L); e.lineTo(x, y); e.stroke();
  }
  g.restore(); e.restore();
  // the lingering cloud: sparks scattered in a box that opens out from the clash and fades
  const r = 30 + 620 * dt, a = clamp(1 - dt / .5);
  particles(g, e, 'spark', { n: 18, seed: seed + 7, t: dt, vx: 40, vy: 160, sway: 6, spin: .4, box: [cx - r * 1.1, cy - r * .8, cx + r * 1.1, cy + r * 1.2], size: [3, 7], col: '#ffe9b0', col2: AMBER.glow, a: .9 * a });
}

export default function sword(S) {
  const { t, g, e } = S;
  const F = frameOf(t);
  // the clashes: 2 impact frames, then a 3-2-1 px shake
  let impact = 0, shake = [0, 0];
  CLASH.forEach((fc, i) => {
    const d = F - fc;
    if (d === 0 || d === 1) impact = 1;
    else if (d >= 2 && d <= 4) { const m = [10, 6, 3][d - 2], sg = (d + i) % 2 ? 1 : -1; shake = [m * sg, -m * sg * .67]; }
  });

  // performance on threes (8 fps)
  let k = 0, raise = 0, parry = 0;
  if (t >= T.draw2) {
    const d = Math.floor((t - T.draw2) * 8 + 1e-6);
    k = d <= 0 ? .5 : 1;                                         // 53.0 half out, 53.125 free
    raise = [0, 0, .4, .62, .74][Math.min(4, Math.max(0, d))];  // then raised high toward the throne in 3 drawings
  }
  // the high block before each clash (2 drawings on threes), a recoil between them, then held
  if (t >= T.clash1 - .25) { const d = Math.floor((t - (T.clash1 - .25)) * 8 + 1e-6); parry = d === 0 ? .5 : 1; }
  if (t >= T.clash1 + .2 && t < T.clash2 - .125) parry = .75;
  if (t >= T.clash2 - .125) parry = 1;
  if (t >= T.clash2 + .2) parry = .85;

  const push = smooth(seg(t, T0, T1 - .2));
  // the sky: wider than the frame, creeping left; pushes in a little (multiplane: less than the figure)
  const sky = asset('sword:sky', skyPlate);
  const ss = 1 + .035 * push, drift = (t - T0) * 9;
  const sx = W / 2 - SKW * ss / 2 + 120 - drift + shake[0], sy = H / 2 - SKH * ss / 2 - 20 + shake[1];
  g.drawImage(sky.c, sx, sy, SKW * ss, SKH * ss);
  e.save(); e.globalCompositeOperation = 'lighter'; e.drawImage(sky.e, sx, sy, SKW * ss, SKH * ss); e.restore();
  // his brothers around him, a few metres off (between the sky and the pillars in the push; the pillars' edges cut them)
  const bro = asset('sword:brothers', brothersPlate), bs = 1 + .05 * push, bx = W / 2 - W / 2 * bs + shake[0], by = H - H * bs + 40 * push + shake[1];
  g.drawImage(bro.c, bx, by, W * bs, H * bs);
  e.save(); e.globalCompositeOperation = 'destination-out'; e.drawImage(bro.c, bx, by, W * bs, H * bs);
  e.globalCompositeOperation = 'lighter'; e.drawImage(bro.ce, bx, by, W * bs, H * bs); e.restore();
  // the pillars: pushed a little more than the sky, less than the figure
  const cols = asset('sword:columns', columnsPlate), cs = 1 + .07 * push;
  g.drawImage(cols, W / 2 - (W + 200) * cs / 2 + shake[0], H / 2 - (H + 200) * cs / 2 + 60 * push + shake[1], (W + 200) * cs, (H + 200) * cs);
  e.save(); e.globalCompositeOperation = 'destination-out'; e.drawImage(cols, W / 2 - (W + 200) * cs / 2 + shake[0], H / 2 - (H + 200) * cs / 2 + 60 * push + shake[1], (W + 200) * cs, (H + 200) * cs); e.restore();
  // embers rising from the court's braziers (cycles, on ones), behind the figure
  particles(g, e, 'ember', { n: 22, seed: 1212, t: t - T0, vx: 12, vy: -48, sway: 22, box: [-40, 120, W + 40, H + 40], size: [2, 5], col: '#ffb070', col2: '#c8402a', a: .75 });

  if (impact) {   // the impact frame: the picture inverted (darkened, so the flash stays moderate) over radial lines
    g.save(); impactFrame(g, W * .42, H * .3, F, { n: 64, a: .7, col: '#fff3e0' });
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#8a7a90'; g.fillRect(0, 0, W, H); g.restore();
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    g.drawImage(bro.m, bx, by, W * bs, H * bs);   // the brothers stay dark on the impact frames, part of the silhouette
  }

  let res = null;
  const glints = [];
  // where the blades meet: a third of the way out from the blade's middle toward its point
  const hitOf = r => r.pt.mid && r.pt.tip ? [r.pt.mid[0] + (r.pt.tip[0] - r.pt.mid[0]) * .35, r.pt.mid[1] + (r.pt.tip[1] - r.pt.mid[1]) * .35] : r.pt.mid;
  celLayer(S, G => {
    // framed so the raised point stays inside the top and the lantern above the captions: the push (+8 %) is centred on
    // the lantern's height, which holds at LAN.y while the figure grows about it
    const sc = LAN.s * (1 + .08 * push);
    G.save(); G.translate(W * .5 - 40 * push + shake[0], LAN.y - LAN.h * sc + shake[1]); G.scale(sc, sc);
    res = captainSwordLowAngle(G, e, PN, {
      k, raise, parry, t, cape: q12(t) * 1.4, wind: .95, impact, glow: false, place: false, ova: true,
      rim: { c: '#a08ad0', d: [-3, -2] },
    });
    G.restore();
    if (!impact && res.pt.lantern) {
      const [lx, ly] = res.pt.lantern, r = 760;
      G.save(); G.globalCompositeOperation = 'source-atop';
      const lg = G.createRadialGradient(lx, ly, 0, lx, ly, r);
      lg.addColorStop(0, rgba(AMBER.f, .4)); lg.addColorStop(.3, rgba(AMBER.glow, .16)); lg.addColorStop(1, rgba(AMBER.deep, 0));
      G.fillStyle = lg; G.fillRect(lx - r, ly - r, r * 2, r * 2); G.restore();
    }
    // the attackers' blades, behind him (destination-over: his blade stays in front where they cross)
    const p = hitOf(res);
    if (p) CLASH.forEach((fc, i) => {
      const st = atkState(F, fc);
      if (!st) return;
      G.save(); G.globalCompositeOperation = 'destination-over';
      const gl = attacker(G, p, ATK[i], st); if (gl) glints.push(gl);
      G.restore();
    });
  });
  if (!impact) res.glow(e);
  for (const [a, b] of glints) {   // the crimson glint's small glow
    e.save(); e.globalCompositeOperation = 'lighter'; e.strokeStyle = rgba(CRIMSON.glow, .4); e.lineWidth = 6; e.lineCap = 'round';
    e.beginPath(); e.moveTo(a[0], a[1]); e.lineTo(b[0], b[1]); e.stroke(); e.restore();
  }
  // the blade lit from below: an amber edge on the side toward the lantern, fading up the blade; once raised, a glint
  // runs up it (on ones)
  const A = res.pt.hilt, B = res.pt.tip, Lp = res.pt.lantern;
  if (!impact && A && B && k >= 1) {
    const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    if (Lp && nx * (Lp[0] - A[0]) + ny * (Lp[1] - A[1]) < 0) { nx = -nx; ny = -ny; }
    const o = 3, a0 = [A[0] + nx * o, A[1] + ny * o], b0 = [B[0] + nx * o, B[1] + ny * o];
    for (const [ctx, col, w, al] of [[g, AMBER.f, 2.6, .9], [e, AMBER.glow, 9, .5]]) {
      const lg = ctx.createLinearGradient(a0[0], a0[1], b0[0], b0[1]);
      lg.addColorStop(0, rgba(col, al)); lg.addColorStop(.55, rgba(col, al * .45)); lg.addColorStop(1, rgba(col, 0));
      ctx.save(); ctx.strokeStyle = lg; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...a0); ctx.lineTo(...b0); ctx.stroke(); ctx.restore();
    }
    const u = seg(t, T.draw2 + .55, T.draw2 + 1.0);
    if (u > 0 && u < 1) {
      const x = A[0] + dx * u, y = A[1] + dy * u, a = Math.sin(Math.PI * u), r = 34 * a;
      g.save(); g.fillStyle = rgba('#fff8e8', a); g.beginPath();
      g.moveTo(x - r, y); g.lineTo(x - r * .12, y - r * .12); g.lineTo(x, y - r * .7); g.lineTo(x + r * .12, y - r * .12); g.lineTo(x + r, y); g.lineTo(x + r * .12, y + r * .12); g.lineTo(x, y + r * .7); g.lineTo(x - r * .12, y + r * .12); g.closePath(); g.fill(); g.restore();
      airbrush(e, x, y, 60, 60, '#fff0c8', .7 * a);
    }
  }

  // sparks where the blades meet, on each clash (on ones)
  const hit = () => hitOf(res);
  CLASH.forEach((fc, i) => {
    const dt = (F - fc) / FPS, p = hit();
    if (dt >= 0 && dt <= .5 && p) sparkBurst(g, e, p[0], p[1], dt, 4401 + i * 97);
  });
  if (impact && hit()) {   // a white-hot point where the blades meet (a small glow, not a full-frame flash)
    const [x, y] = hit();
    e.save(); e.globalCompositeOperation = 'lighter';
    const gr = e.createRadialGradient(x, y, 0, x, y, 140);
    gr.addColorStop(0, 'rgba(255,246,220,0.9)'); gr.addColorStop(.3, rgba(AMBER.glow, .4)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    e.fillStyle = gr; e.fillRect(x - 140, y - 140, 280, 280); e.restore();
  }
  // the night finish: crimson-violet halation, a cool tint; the impact frames bloom less
  return { haloTint: [.85, .36, .5], sat: .96, tint: [.98, .96, 1.03], shadowTint: [.1, .04, .15], ...(impact ? { bloom: .45, halo: .1 } : {}) };
}

// built at load (as dawn, ages and awaken do), so the shot's first frame pays for nothing
asset('sword:sky', skyPlate); asset('sword:brothers', brothersPlate); asset('sword:columns', columnsPlate);
