// The street of shutters (T08, TREATMENT.md §6): a street of ivory half-timbered houses at dusk (an original design:
// plaster panels in dark timber frames, jettied upper storeys, steep slate gables, sky-blue and ochre plank shutters,
// flower boxes), crimson-trimmed banners hung across it between the houses, a decree pinned to a door, a well, and the
// low sun at the street's end over the city wall. The left row takes the low light, the right row is in its own shade.
//
// World: metres. X across the street (0 = its middle), Y up, Z along it away from the viewer. The left row's facades stand
// at X = ST.L, the right row's at X = ST.R. Camera { x, y, F, hx, hy }: level, looking along +Z, with a lens shift
// (hx, hy = the vanishing point on screen); only cam.x moves (the lateral drift).
// The facades are painted once as flat elevations (u = Z, v = Y) and stood up in perspective per frame in thin vertical
// slices: exact for a level camera and a lateral move, so the drift gives true parallax at every depth. The street's
// cobbles are painted once in perspective and slid per frame in horizontal strips (each row by its own depth).
// Per frame: the shutters of the three windows that close (cels: 0 open, 1 half, 2 closed), the window glows, the candle
// (and the wisp of smoke after it goes out), the well, the banners (props.banner, crimson trim) on their ropes, the air.
import { W, H, TAU, canvas, cel, path, rgba, mix, hex, rng, airbrush, vgrad } from '../cel.js';
import { PAL, CRIMSON } from '../pal.js';
import { asset } from '../assets.js';
import { banner } from './props.js';
import { f12 } from '../story.js';
import { celLayer } from '../layer.js';
import { godRays } from '../fx.js';

export const ST = {
  L: -4.5, R: 4.5, ua: 3.6, ub: 66, wallZ: 68, V: 14,
  cam: { x: 1.0, y: 1.6, F: 1000, hx: 1190, hy: 600 },
  sun: [1198, 446, 30],
  banners: [[9.5, -2.3, 6.7], [16.5, 2.8, 7.3], [26, -1.3, 7.4], [40, .25, 7.6]],   // [Z, X, rope height]: hung across the street
  well: [-1.5, 10.5],                                      // [X, Z]
};
const DP = 110;                                            // painting resolution of the near facades (px per metre)
export const streetCam = (x = ST.cam.x) => ({ ...ST.cam, x });
export function sp(cam, X, Y, Z) { const k = cam.F / Z; return [cam.hx + (X - cam.x) * k, cam.hy - (Y - cam.y) * k, k]; }

// ———————————————— the colour model (dusk, the low sun raking from the street's end) ————————————————
const C = {
  pla: '#f2c6a0', plaHi: '#ffe0bc', plaRose: '#e8b096', tim: '#4e2a26', timHi: '#b8703e', timL: '#2a1418',
  stone: '#c89a86', stoneJ: '#7a5466', slate: '#433d5e', slateHi: '#f4a878', slateL: '#221d36',
  shadeMul: '#7a5c9a', glassTop: '#ffd49a', glassBot: '#5a3a64', lead: '#3a2230',
  rPla: '#6a4a6e', rPlaHi: '#8a5e78', rTim: '#2c1a2a', rSlate: '#2a2238', rStone: '#5a4058',
  warm: '#ffb45a', warmCore: '#ffe2a0',
};
const SHUT = [{ f: '#6a98c0', s: '#3e5c96', h: '#a8d0f0', l: '#1e2c50' }, { f: '#d49a48', s: '#8a5a3a', h: '#ffd890', l: '#4a2a14' }];

// ———————————————— the houses ————————————————
// [u0, u1, floor heights (ground floor first), gable 1 | eaves 0]; the bays and windows are laid out from these.
const LEFT = [[3.0, 8.4, [3.3, 2.9, 2.7], 1], [8.4, 12.9, [3.2, 2.8, 2.6], 1], [12.9, 17.0, [3.1, 2.8, 2.7, 2.4], 1], [17.0, 21.6, [3.2, 2.9, 2.6], 0],
  [21.6, 26.2, [3.0, 2.8, 2.6], 1], [26.2, 31.4, [3.1, 2.8], 1], [31.4, 37.0, [3.0, 2.8, 2.6], 1], [37.0, 43.5, [3.1, 2.7, 2.5], 0],
  [43.5, 51.0, [3.0, 2.8, 2.6], 1], [51.0, 58.0, [3.0, 2.7], 1], [58.0, 66.0, [3.0, 2.8, 2.5], 1]];
const RIGHT = [[3.0, 7.6, [3.1, 2.8], 1], [7.6, 12.4, [3.2, 2.7, 2.5], 1], [12.4, 18.2, [3.0, 2.8], 0], [18.2, 23.0, [3.1, 2.8, 2.6], 1],
  [23.0, 29.5, [3.0, 2.7], 1], [29.5, 36.0, [3.0, 2.8, 2.5], 0], [36.0, 44.0, [3.0, 2.7, 2.5], 1], [44.0, 53.0, [3.0, 2.8], 1], [53.0, 66.0, [3.0, 2.7, 2.4], 1]];
const PITCH = 1.35;
const topOf = hs => hs[2].reduce((a, b) => a + b, 0);
const peakOf = hs => topOf(hs) + (hs[3] ? (hs[1] - hs[0]) / 2 * PITCH : 2.4);
// the outline of a house seen in elevation, (u, v) points: for the glow's occlusion
const outline = hs => { const t = topOf(hs), p = peakOf(hs); return hs[3] ? [[hs[0], 0], [hs[0], t], [(hs[0] + hs[1]) / 2, p], [hs[1], t], [hs[1], 0]] : [[hs[0], 0], [hs[0], t], [hs[0] + .3, p], [hs[1] - .3, p], [hs[1], t], [hs[1], 0]]; };

// Windows, laid out once: { side, h (house), fl, bay, u0, u1, v0, v1, lit, shut ('open' | 'closed' | 'anim'), col, box }.
// The three that close (in this order) and the candle's window are picked out by id: far → near, each 50-95 px wide at
// its beat over the drift (L1-1-0 x 531-585 at 34.4, L0-1-2 x 394-487 at 35.5, R0-1-2 x 1686-1747 at 36.6), the last one
// right above the candle (R0-0-2, x 1703-1767 at 37.4), so the last shutter and the candle are one house going dark.
// Each is the one lit window on its storey (the same storey of its own and the next houses is left unlit).
export const ANIM = ['L1-1-0', 'L0-1-2', 'R0-1-2'], CANDLE = 'R0-0-2', DECREE = 'L0-0-1';
export const WINS = (() => {
  const out = [];
  for (const [side, list] of [[-1, LEFT], [1, RIGHT]]) list.forEach((hs, hi) => {
    const R = rng(100 + hi * 7 + (side > 0 ? 50 : 0)), [u0, u1, fls] = hs, nb = Math.max(2, Math.round((u1 - u0) / 1.7)), bw = (u1 - u0) / nb;
    let base = 0;
    fls.forEach((fh, fl) => {
      for (let b = 0; b < nb; b++) {
        const id = `${side < 0 ? 'L' : 'R'}${hi}-${fl}-${b}`, cu = u0 + (b + .5) * bw;
        if (fl === 0 && b === Math.min(1, nb - 1) && id !== CANDLE) { out.push({ id, side, door: 1, u0: cu - .58, u1: cu + .58, v0: 0, v1: 2.35 }); continue; }
        const ww = Math.min(.95, bw * .52), v0 = base + (fl === 0 ? 1.05 : .95), v1 = v0 + Math.min(1.35, fh * .46);
        const anim = ANIM.includes(id), cand = id === CANDLE;
        const lit = anim || cand || R() < (side > 0 ? .13 : .14), shut = anim ? 'anim' : cand ? 'open' : R() < .18 ? 'closed' : 'open';
        out.push({ id, side, hi, fl, u0: cu - ww / 2, u1: cu + ww / 2, v0, v1, lit, shut, col: R() < .7 ? 0 : 1, box: fl > 0 && R() < .55, seed: hi * 31 + fl * 7 + b });
      }
      base += fh;
    });
  });
  // the windows that close are the lit ones on their storeys: put out the others on that storey (its house and the next)
  for (const a of out.filter(w => ANIM.includes(w.id))) for (const w of out) if (!w.door && w.side === a.side && w.fl === a.fl && Math.abs(w.hi - a.hi) <= 1 && !ANIM.includes(w.id) && w.id !== CANDLE) w.lit = false;
  return out;
})();
const winById = id => WINS.find(w => w.id === id);

// ———————————————— painting the elevations ————————————————
function paintRow(side, D, ua, ub) {
  const V1 = ST.V, cw = Math.ceil((ub - ua) * D), ch = Math.ceil(V1 * D), [c, g] = canvas(cw, ch), R = rng(side < 0 ? 11 : 12), dark = side > 0;
  const X = u => side < 0 ? (u - ua) * D : (ub - u) * D, Y = v => (V1 - v) * D;
  const P = (u, v) => [X(u), Y(v)];
  const poly = (pts, col) => { g.beginPath(); pts.forEach(([u, v], i) => { const [x, y] = P(u, v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = col; g.fill(); };
  const rect = (u0, v0, u1, v1, col) => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col);
  const lineUV = (a, b, col, lw) => { g.strokeStyle = col; g.lineWidth = lw * D; g.beginPath(); g.moveTo(...P(...a)); g.lineTo(...P(...b)); g.stroke(); };
  const pla = dark ? C.rPla : C.pla, tim = dark ? C.rTim : C.tim, timHi = dark ? '#5a3448' : C.timHi, slate = dark ? C.rSlate : C.slate;
  const list = side < 0 ? LEFT : RIGHT;
  list.forEach((hs, hi) => {
    const [u0, u1, fls, gable] = hs, top = topOf(hs), peak = peakOf(hs), Rh = rng(300 + hi + (dark ? 40 : 0));
    const tint = mix(pla, dark ? C.rPlaHi : C.plaRose, Rh() * .5);
    // the roof first (behind the gable): slate with a lit edge on the sunward slope
    if (gable) {
      const m = (u0 + u1) / 2, o = .32;
      poly([[u0 - o, top - .25], [m, peak + .3], [u1 + o, top - .25], [u1 + o - .12, top - .45], [m, peak + .08], [u0 - o + .12, top - .45]], slate);
      if (!dark) lineUV([m, peak + .3], [u1 + o, top - .25], C.slateHi, .07);
      poly([[u0, top], [m, peak], [u1, top]], tint);
    } else {
      poly([[u0 - .2, top - .1], [u1 + .2, top - .1], [u1 - .3, peak], [u0 + .3, peak]], slate);
      for (let k = 1; k < 7; k++) lineUV([u0 + .1, top + k * .32], [u1 - .1, top + k * .32], rgba('#000000', .18), .025);
      if (!dark) lineUV([u0 + .3, peak], [u1 - .3, peak], C.slateHi, .06);
      const dm = (u0 + u1) / 2; poly([[dm - .55, top + .5], [dm + .55, top + .5], [dm + .55, top + 1.4], [dm, top + 2.0], [dm - .55, top + 1.4]], tint);
      rect(dm - .3, top + .7, dm + .3, top + 1.3, dark ? '#1a1220' : C.glassBot);
    }
    // the storeys: plaster, a stone plinth, jetty shadows under each overhang
    rect(u0, 0, u1, top, tint);
    rect(u0, 0, u1, .55, dark ? C.rStone : C.stone);
    for (let k = 0; k < (u1 - u0) / .5; k++) lineUV([u0 + k * .5 + (k % 2) * .1, 0], [u0 + k * .5 + (k % 2) * .1, .55], dark ? '#3a2838' : C.stoneJ, .02);
    lineUV([u0, .28], [u1, .28], dark ? '#3a2838' : C.stoneJ, .02);
    // the timber frame: corner posts, floor rails, posts at the bays, braces, St Andrew's crosses under the windows
    const nb = Math.max(2, Math.round((u1 - u0) / 1.7)), bw = (u1 - u0) / nb;
    let base = 0;
    fls.forEach((fh, fl) => {
      if (fl > 0) {
        rect(u0, base - .02, u1, base + .24, tim); lineUV([u0, base + .24], [u1, base + .24], timHi, .025);
        for (let k = 0; k <= nb * 3; k++) { const cu = u0 + k * (u1 - u0) / (nb * 3); rect(cu - .07, base - .18, cu + .07, base - .02, tim); }
        if (!dark) rect(u0, base - .34, u1, base - .18, rgba('#5a3a7a', .35));
      }
      rect(u0, base + fh - .2, u1, base + fh, tim);
      for (let b = 0; b <= nb; b++) { const pu = u0 + b * bw; rect(pu - .09, base, pu + .09, base + fh, tim); if (!dark) lineUV([pu + .09, base], [pu + .09, base + fh], timHi, .02); }
      if (fl > 0) for (let b = 0; b < nb; b++) {
        const a = u0 + b * bw + .09, z = u0 + (b + 1) * bw - .09, cu = (a + z) / 2, s0 = base + .24, s1 = base + .9;
        lineUV([a, s0], [cu - .2, s1], tim, .11); lineUV([z, s0], [cu + .2, s1], tim, .11);
        lineUV([a, s0 + .02], [z, s1], tim, .08); lineUV([z, s0 + .02], [a, s1], tim, .08);
        lineUV([a, s1 + .1], [a + .45, base + fh - .2], tim, .11); lineUV([z, s1 + .1], [z - .45, base + fh - .2], tim, .11);
      }
      base += fh;
    });
    // the gable's timbers, the bargeboards, a little attic window, a finial
    if (gable) {
      const m = (u0 + u1) / 2;
      lineUV([m, top], [m, peak - .1], tim, .14); lineUV([u0 + .4, top + .1], [m - .1, peak - .5], tim, .1); lineUV([u1 - .4, top + .1], [m + .1, peak - .5], tim, .1);
      lineUV([u0 + (m - u0) * .35, top + (peak - top) * .35], [u1 - (m - u0) * .35, top + (peak - top) * .35], tim, .12);
      rect(m - .28, top + .45, m + .28, top + 1.05, dark ? '#1a1220' : C.glassBot); rect(m - .32, top + .4, m + .32, top + .45, tim);
      g.lineCap = 'round'; lineUV([u0 - .3, top - .2], [m, peak + .2], tim, .16); lineUV([m, peak + .2], [u1 + .3, top - .2], tim, .16);
      if (!dark) lineUV([m + .05, peak + .26], [u1 + .35, top - .12], C.timHi, .04);
      lineUV([m, peak + .2], [m, peak + .75], tim, .07); const [fx, fy] = P(m, peak + .8); g.fillStyle = dark ? '#3a2a40' : '#c08a3c'; g.beginPath(); g.arc(fx, fy, .1 * D, 0, TAU); g.fill();
    }
    // a chimney
    if (Rh() < .7) { const cu = u0 + (u1 - u0) * (.2 + Rh() * .6), cv = gable ? top + (peak - top) * .55 : peak; rect(cu - .28, cv - .4, cu + .28, cv + 1.4, dark ? '#3a2838' : '#a8786e'); rect(cu - .34, cv + 1.3, cu + .34, cv + 1.5, dark ? '#2a1c2a' : '#7a5260'); }
  });
  // windows and doors
  for (const w of WINS) if (w.side === side) paintOpening(g, P, D, w, dark);
  // the low light: the opposite row's shade over the lower storeys (a jagged line), warmer toward the gables; the long
  // shadows thrown toward the viewer by the jetties, sills and flower boxes
  g.save(); g.globalCompositeOperation = 'multiply';
  if (!dark) {
    const R2 = rng(77); g.beginPath(); g.moveTo(...P(ua, 0));
    for (let u = ua; u <= ub; u += .5 + R2() * 1.2) { const v = 2.6 + R2() * 1.6 + (R2() < .25 ? 1.4 : 0); g.lineTo(...P(u, v)); g.lineTo(...P(u + .35, v)); }
    g.lineTo(...P(ub, 0)); g.closePath(); g.fillStyle = C.shadeMul; g.fill();
    for (const w of WINS) if (w.side === side && !w.door) {
      poly([[w.u0 - .05, w.v0 - .05], [w.u1 + .05, w.v0 - .05], [w.u0 - 1.6, w.v0 - .3], [w.u0 - 1.9, w.v0 - .05]], rgba('#8a6aa8', .7));
      if (w.box) poly([[w.u0 - .1, w.v0 - .42], [w.u1 + .1, w.v0 - .42], [w.u0 - 2.4, w.v0 - .6], [w.u0 - 2.7, w.v0 - .42]], rgba('#8a6aa8', .7));
    }
  } else { g.fillStyle = `rgb(${RSHADE.join(',')})`; g.fillRect(0, 0, cw, ch); }
  g.restore();
  // warm air toward the gables (left row), a cool haze over the right row
  g.save(); g.globalCompositeOperation = 'source-atop';
  if (!dark) { const gr = g.createLinearGradient(0, Y(13), 0, Y(4)); gr.addColorStop(0, rgba('#ffb070', .35)); gr.addColorStop(1, rgba('#ffb070', 0)); g.fillStyle = gr; g.fillRect(0, 0, cw, ch); }
  g.restore();
  // flower boxes in front of everything (left row lit, right row dim)
  for (const w of WINS) if (w.side === side && w.box && !w.door) {
    const Rb = rng(w.seed + 900); rect(w.u0 - .12, w.v0 - .42, w.u1 + .12, w.v0 - .1, dark ? '#3a2430' : '#7a4a2e'); lineUV([w.u0 - .12, w.v0 - .1], [w.u1 + .12, w.v0 - .1], dark ? '#5a3a48' : '#c88a50', .03);
    for (let k = 0; k < 14; k++) { const [x, y] = P(w.u0 - .05 + Rb() * (w.u1 - w.u0 + .1), w.v0 - .1 + Rb() * .28); g.fillStyle = dark ? '#3a3048' : ['#f2a0b8', '#fff2e4', '#ffd060', '#e88ab0'][k % 4]; g.beginPath(); g.arc(x, y, (.05 + Rb() * .04) * D, 0, TAU); g.fill(); g.fillStyle = dark ? '#243028' : '#4e6a3a'; g.beginPath(); g.ellipse(x + .05 * D, y + .05 * D, .06 * D, .03 * D, Rb() * 3, 0, TAU); g.fill(); }
  }
  return { c, D, ua, ub, side };
}
function paintOpening(g, P, D, w, dark) {
  const poly = (pts, col) => { g.beginPath(); pts.forEach(([u, v], i) => { const [x, y] = P(u, v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = col; g.fill(); };
  const rect = (u0, v0, u1, v1, col) => poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col);
  const tim = dark ? C.rTim : C.tim;
  if (w.door) {
    rect(w.u0 - .16, 0, w.u1 + .16, w.v1 + .22, tim);
    rect(w.u0, .05, w.u1, w.v1, dark ? '#2a1a24' : '#5a3424');
    for (let k = 1; k < 5; k++) { const u = w.u0 + k * (w.u1 - w.u0) / 5; const [x0, y0] = P(u, .05), [, y1] = P(u, w.v1); g.strokeStyle = dark ? '#1a0e18' : '#3a1e18'; g.lineWidth = .025 * D; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.stroke(); }
    for (const v of [.5, 1.2, 1.9]) rect(w.u0, v, w.u1, v + .08, dark ? '#1a0e18' : '#3a1e18');
    g.fillStyle = dark ? '#5a4a5a' : '#2a2026'; for (const v of [.54, 1.24, 1.94]) for (let k = 0; k < 6; k++) { const [x, y] = P(w.u0 + .1 + k * (w.u1 - w.u0 - .2) / 5, v + .04); g.beginPath(); g.arc(x, y, .025 * D, 0, TAU); g.fill(); }
    rect(w.u0 - .25, -.05, w.u1 + .25, .08, dark ? C.rStone : '#b08a7a');
    if (w.id === DECREE) paintDecree(g, P, D, w);
    return;
  }
  // frame, glass (leaded diamonds), mullion and transom, sill
  rect(w.u0 - .08, w.v0 - .06, w.u1 + .08, w.v1 + .1, tim);
  const [gx0, gy1] = P(w.u0, w.v0), [gx1, gy0] = P(w.u1, w.v1);
  const gr = g.createLinearGradient(0, gy0, 0, gy1);
  const lit = w.lit && w.id !== CANDLE;
  if (lit && !dark) { gr.addColorStop(0, '#ffc878'); gr.addColorStop(1, '#c8683a'); } else if (lit) { gr.addColorStop(0, '#ffb060'); gr.addColorStop(1, '#a04a2a'); } else if (dark) { gr.addColorStop(0, '#2a2040'); gr.addColorStop(1, '#140e1e'); } else { gr.addColorStop(0, C.glassTop); gr.addColorStop(.45, '#c87a6a'); gr.addColorStop(1, C.glassBot); }
  g.fillStyle = gr; g.fillRect(Math.min(gx0, gx1), gy0, Math.abs(gx1 - gx0), gy1 - gy0);
  g.save(); g.beginPath(); g.rect(Math.min(gx0, gx1), gy0, Math.abs(gx1 - gx0), gy1 - gy0); g.clip();
  g.strokeStyle = rgba(C.lead, .55); g.lineWidth = .012 * D; const s = .16;
  for (let u = w.u0 - (w.v1 - w.v0); u < w.u1 + (w.v1 - w.v0); u += s) { g.beginPath(); g.moveTo(...P(u, w.v0)); g.lineTo(...P(u + (w.v1 - w.v0), w.v1)); g.moveTo(...P(u, w.v1)); g.lineTo(...P(u + (w.v1 - w.v0), w.v0)); g.stroke(); }
  if (!lit && !dark) { g.fillStyle = rgba('#fff4d8', .55); g.beginPath(); g.moveTo(...P(w.u0 + (w.u1 - w.u0) * .55, w.v1)); g.lineTo(...P(w.u1, w.v1)); g.lineTo(...P(w.u1, w.v1 - .35)); g.lineTo(...P(w.u0 + (w.u1 - w.u0) * .2, w.v0 + (w.v1 - w.v0) * .2)); g.fill(); }
  g.restore();
  const mu = (w.u0 + w.u1) / 2, mv = w.v0 + (w.v1 - w.v0) * .62;
  rect(mu - .035, w.v0, mu + .035, w.v1, tim); rect(w.u0, mv - .03, w.u1, mv + .03, tim);
  rect(w.u0 - .14, w.v0 - .1, w.u1 + .14, w.v0, dark ? '#3a2838' : '#d8b098');
  // static shutters: open (folded back beside the window) or closed (people already hiding)
  if (w.shut === 'open' || w.shut === 'closed') {
    const sc = shutCol(w), hw = (w.u1 - w.u0) / 2;
    const leaves = w.shut === 'closed' ? [[w.u0, mu], [mu, w.u1]] : [[w.u0 - hw - .1, w.u0 - .1], [w.u1 + .1, w.u1 + hw + .1]];
    for (const [a, b] of leaves) leaf(g, P, D, a, b, w.v0, w.v1, sc);
  }
}
// a window's shutter colours: the right row stands in its own shade. The painted leaves get the row's shade from the
// multiply pass over its elevation (RSHADE); the animated ones, drawn per frame, take it here (live), so they match.
const RSHADE = [118, 92, 156];
const mulHex = (c, m) => '#' + hex(c).map((v, i) => Math.round(v * m[i] / 255).toString(16).padStart(2, '0')).join('');
function shutCol(w, live = false) {
  const S = SHUT[w.col];
  if (w.side < 0) return S;
  const D = { f: mix(S.f, '#2a2040', .6), s: mix(S.s, '#140e1e', .6), h: mix(S.h, '#3a3050', .6), l: '#120c18' };
  return live ? Object.fromEntries(Object.entries(D).map(([k, c]) => [k, mulHex(c, RSHADE)])) : D;
}
// one shutter leaf in the elevation: planks, a Z-brace, lit on the sunward (right, +u) edge
function leaf(g, P, D, a, b, v0, v1, S) {
  const pts = [[a, v0], [b, v0], [b, v1], [a, v1]].map(([u, v]) => [...P(u, v), 1]);
  cel(g, pts, { f: S.f, s: S.s, sh: [[P(a, v0), P(a + (b - a) * .18, v0), P(a + (b - a) * .18, v1), P(a, v1)].map(p => [...p, 1])], l: S.l, lw: .02 * D });
  g.strokeStyle = rgba(S.l, .55); g.lineWidth = .012 * D;
  for (let k = 1; k < 3; k++) { const u = a + (b - a) * k / 3; g.beginPath(); g.moveTo(...P(u, v0)); g.lineTo(...P(u, v1)); g.stroke(); }
  g.lineWidth = .045 * D; g.strokeStyle = S.s; g.beginPath(); g.moveTo(...P(a, v0 + .18)); g.lineTo(...P(b, v0 + .18)); g.lineTo(...P(a, v1 - .18)); g.lineTo(...P(b, v1 - .18)); g.stroke();
  g.strokeStyle = S.h; g.lineWidth = .02 * D; g.beginPath(); g.moveTo(...P(b - .02, v0)); g.lineTo(...P(b - .02, v1)); g.stroke();
}
// The decree: a parchment broadsheet nailed to the door, a crimson wax seal and ribbon; the heading legible, the rest lines.
function paintDecree(g, P, D, w) {
  const u0 = w.u0 + .06, u1 = w.u1 - .06, v0 = .95, v1 = 2.2;
  const [x0, y0] = P(u0, v1), [x1, y1] = P(u1, v0), pw = x1 - x0, ph = y1 - y0;
  g.save();
  g.fillStyle = rgba('#2a1424', .45); g.fillRect(x0 - pw * .06, y0 + ph * .03, pw, ph);   // its shadow, thrown left by the low sun
  const pg = new Path2D(); pg.moveTo(x0, y0); pg.lineTo(x1 - pw * .07, y0); pg.lineTo(x1, y0 + ph * .05); pg.lineTo(x1, y1); pg.lineTo(x0 + pw * .05, y1); pg.lineTo(x0, y1 - ph * .04); pg.closePath();
  g.fillStyle = '#f4dcb0'; g.fill(pg);
  g.save(); g.clip(pg); airbrush(g, x0 + pw * .2, y1 - ph * .1, pw * .5, ph * .3, '#c8a070', .35); airbrush(g, x1, y0, pw * .4, ph * .3, '#fff4dc', .5); g.restore();
  g.strokeStyle = '#7a5434'; g.lineWidth = Math.max(1.5, pw * .012); g.stroke(pg);
  g.fillStyle = '#d0b088'; g.beginPath(); g.moveTo(x1 - pw * .07, y0); g.lineTo(x1, y0 + ph * .05); g.lineTo(x1 - pw * .08, y0 + ph * .06); g.closePath(); g.fill();   // a curled corner
  g.fillStyle = '#3a2418'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const lines = ['BY ORDER', 'OF THE', 'CROWN'], fs = pw * .2;
  g.font = `400 ${fs}px "IM Fell English"`;
  lines.forEach((s, i) => { const m = g.measureText(s).width, k = Math.min(1, pw * .84 / m); g.save(); g.translate(x0 + pw / 2, y0 + ph * .08 + fs * (i + 1) * .98); g.scale(k, 1); g.fillText(s, 0, 0); g.restore(); });
  g.fillRect(x0 + pw * .2, y0 + ph * .08 + fs * 3.25, pw * .6, Math.max(1, ph * .006));
  g.strokeStyle = rgba('#5a3c2a', .7); g.lineWidth = Math.max(1, ph * .012);
  const R = rng(4040);
  for (let i = 0; i < 7; i++) { const y = y0 + ph * .08 + fs * 3.6 + i * ph * .052; if (y > y1 - ph * .2) break; let x = x0 + pw * .12; g.beginPath(); while (x < x1 - pw * .14) { const l = pw * (.05 + R() * .12); g.moveTo(x, y); g.lineTo(Math.min(x + l, x1 - pw * .12), y); x += l + pw * .03; } g.stroke(); }
  // the seal: crimson wax with two ribbon tails
  const sx = x0 + pw * .5, sy = y1 - ph * .12, sr = pw * .1;
  g.fillStyle = CRIMSON.deep; g.beginPath(); g.moveTo(sx - sr * .3, sy); g.lineTo(sx - sr * .9, sy + sr * 2.2); g.lineTo(sx - sr * .5, sy + sr * 1.9); g.lineTo(sx - sr * .2, sy + sr * 2.3); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(sx + sr * .3, sy); g.lineTo(sx + sr * .95, sy + sr * 2.1); g.lineTo(sx + sr * .5, sy + sr * 1.85); g.lineTo(sx + sr * .15, sy + sr * 2.25); g.closePath(); g.fill();
  const seal = new Path2D(); for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, r = sr * (k % 2 ? .9 : 1.05); k ? seal.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r) : seal.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); } seal.closePath();
  g.fillStyle = CRIMSON.f; g.fill(seal); g.fillStyle = CRIMSON.deep; g.beginPath(); g.arc(sx + sr * .12, sy + sr * .12, sr * .62, 0, TAU); g.fill();
  g.fillStyle = CRIMSON.core; g.beginPath(); g.arc(sx - sr * .35, sy - sr * .35, sr * .2, 0, TAU); g.fill();
  // nails at the corners
  g.fillStyle = '#2a2026'; for (const [nx, ny] of [[x0 + pw * .06, y0 + ph * .04], [x1 - pw * .1, y0 + ph * .06], [x0 + pw * .08, y1 - ph * .06], [x1 - pw * .06, y1 - ph * .04]]) { g.beginPath(); g.arc(nx, ny, Math.max(1.5, pw * .02), 0, TAU); g.fill(); }
  g.restore();
}

// ———————————————— the far plate: dusk sky, the low sun, the city wall at the street's end ————————————————
function paintFar() {
  const cam = streetCam(), [c, g] = canvas(W + 80, H), [ec, e] = canvas((W + 80) / 2, H / 2), R = rng(21), ox = 40;
  e.fillStyle = '#000'; e.fillRect(0, 0, ec.width, ec.height); e.scale(.5, .5);
  vgrad(g, 0, 0, W + 80, 720, [[0, '#2a2350'], [.32, '#5a3a6e'], [.6, '#b2506a'], [.82, '#e8875a'], [1, '#f8c070']]);
  g.fillStyle = '#f8c070'; g.fillRect(0, 719, W + 80, H - 719);
  const [sx, sy, sr] = ST.sun;
  airbrush(g, sx + ox, sy, 1100, 520, '#ffd08a', .5); airbrush(g, sx + ox, sy, 380, 260, '#fff0c8', .6);
  // long cloud streaks, their undersides lit gold and rose by the sun below them
  for (let i = 0; i < 15; i++) {
    const y = 60 + R() * 340, x = R() * (W + 80), w = 240 + R() * 620, h = 7 + R() * 14 + y * .02, near = Math.max(0, 1 - Math.hypot(x - sx - ox, y - sy) / 1100);
    const body = path([[x - w / 2, y + h * .3, 1], [x - w * .2, y - h * .8], [x + w * .18, y - h], [x + w / 2, y + h * .15, 1], [x + w * .12, y + h * .7], [x - w * .26, y + h * .6]]);
    g.fillStyle = mix('#563a6c', '#7a4468', R() * .7); g.fill(body);
    g.save(); g.clip(body); g.fillStyle = mix('#c8605a', '#ffd8a0', near);
    g.fill(path([[x - w * .55, y + h * .75, 1], [x - w * .1, y + h * .12], [x + w * .55, y + h * .4, 1], [x + w * .05, y + h * 1.3]])); g.restore();
  }
  g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(sx + ox, sy, sr, 0, TAU); g.fill();
  airbrush(e, sx + ox, sy, 420, 280, '#ffb860', .32); airbrush(e, sx + ox, sy, 80, 80, '#ffffff', .7, .5);
  // the city wall across the street's end: crenellated, a gate tower, backlit (dark violet, a hot rim on top)
  const wz = ST.wallZ, top = sp(cam, 0, 8, wz)[1], foot = sp(cam, 0, 0, wz)[1], k = cam.F / wz;
  g.fillStyle = '#4a2e4e'; g.fillRect(0, top, W + 80, foot - top + 4);
  for (let x = -20; x < W + 80; x += k * 1.6) g.fillRect(x, top - k * .7, k * .8, k * .7 + 2);
  const tx = sp(cam, -1.4, 0, wz)[0] + ox, tw = k * 5, tt = sp(cam, 0, 15, wz)[1];
  g.fillRect(tx - tw / 2, tt, tw, foot - tt); g.beginPath(); g.moveTo(tx - tw * .62, tt + 2); g.lineTo(tx, tt - k * 4.6); g.lineTo(tx + tw * .62, tt + 2); g.fill();
  g.fillStyle = '#ffb070'; g.fillRect(0, top - k * .7, W + 80, 1.5); g.fillRect(tx + tw * .1, tt - k * 2, 2, k * 2);
  g.fillStyle = '#2a1830'; g.beginPath(); g.moveTo(tx - k * 1.2, foot); g.lineTo(tx - k * 1.2, foot - k * 3); g.arc(tx, foot - k * 3, k * 1.2, Math.PI, 0); g.lineTo(tx + k * 1.2, foot); g.fill();
  vgrad(g, 0, top - 30, W + 80, foot - top + 40, [[0, rgba('#f8c070', 0)], [.7, rgba('#f0a070', .35)], [1, rgba('#f0a070', .1)]]);
  return { c, e: ec, ox };
}
// the cobbled street in perspective (at the base camera), slid per frame in strips
function paintGround() {
  const cam = streetCam(), y0 = cam.hy, [c, g] = canvas(W + 640, H - y0), ox = 320, R = rng(31);
  const Pg = (X, Z) => { const [x, y] = sp(cam, X, 0, Z); return [x + ox, y - y0]; };
  const quad = (pts, col) => { g.beginPath(); pts.forEach(([X, Z], i) => { const [x, y] = Pg(X, Z); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = col; g.fill(); };
  vgrad(g, 0, 0, W + 640, H - y0, [[0, '#f8b878'], [.06, '#c87a6a'], [.25, '#7a5070'], [1, '#4a3050']]);
  // cobbles: rounded stones in rows, a lit sunward edge on each
  // broad tonal patches first (worn and damp stretches), then the stones: irregular, close in tone, dark joints between
  for (let i = 0; i < 40; i++) { const X = ST.L + R() * (ST.R - ST.L), Z = 2.5 + Math.pow(R(), 1.5) * 30, [x, y] = Pg(X, Z), kk = cam.F / Z; airbrush(g, x, y, (.8 + R() * 1.6) * kk, (.3 + R() * .5) * kk * cam.y / Z * 2, R() < .5 ? '#3a2448' : '#a07890', .18 + R() * .12); }
  for (let Z = 2.2; Z < 34; Z += .23) for (let X = ST.L; X < ST.R; X += .27) {
    const xx = X + (Math.round(Z / .23) % 2) * .13 + (R() - .5) * .06, zz = Z + (R() - .5) * .05, [x, y] = Pg(xx, zz), kk = cam.F / zz, rw = (.085 + R() * .035) * kk, rh = rw * cam.y / zz;
    if (rw < 1.6) continue;
    const pts = []; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + R() * .5, rr = .75 + R() * .3; pts.push([x + Math.cos(a) * rw * rr, y + Math.sin(a) * (rh + .4) * rr]); }
    g.fillStyle = rgba('#2a1834', .3); g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(px, py + rh * .25) : g.moveTo(px, py + rh * .25)); g.closePath(); g.fill();
    g.fillStyle = mix('#6c4a6a', '#927088', R()); g.beginPath(); pts.forEach(([px, py], j) => j ? g.lineTo(px, py) : g.moveTo(px, py)); g.closePath(); g.fill();
    if (rw > 3 && R() < .7) { g.fillStyle = rgba('#e8a888', .1 + R() * .12); g.beginPath(); g.ellipse(x + rw * .15, y - rh * .45, rw * .5, rh * .28 + .3, 0, 0, TAU); g.fill(); }
  }
  // the gutter down the middle
  quad([[-.18, 2.2], [.18, 2.2], [.18, 64], [-.18, 64]], rgba('#2a1a30', .5));
  // sunlight through the alleys of the right row: warm bands across the street toward the viewer
  for (const [za, zb] of [[12.2, 12.6], [17.9, 18.5], [22.8, 23.2], [29.2, 29.8]]) {
    g.save(); g.globalCompositeOperation = 'screen'; quad([[ST.R, za], [ST.R, zb], [ST.L + 1.2, zb - 4.2], [ST.L + 1.2, za - 4.6]], rgba('#ff9a58', .55)); g.restore();
  }
  // the glare of the low sun on the cobbles near the street's end
  g.save(); g.globalCompositeOperation = 'screen'; airbrush(g, ST.sun[0] + ox, 22, 420, 46, '#ffd8a0', .55); airbrush(g, ST.sun[0] + ox, 60, 240, 110, '#ffb070', .25); g.restore();
  // long shadows thrown toward the viewer: the well's and the banners'
  const [wX, wZ] = ST.well; quad([[wX - .7, wZ], [wX + .7, wZ], [wX + .9, wZ - 7.5], [wX - .5, wZ - 7.8]], rgba('#2a1630', .4));
  for (const [bz, bx] of ST.banners) quad([[bx - .55, bz - 14], [bx + .55, bz - 14], [bx + .8, bz - 24], [bx - .3, bz - 24]], rgba('#2a1630', .3));
  return { c, ox, y0 };
}
// the well: a round stone well with a timber frame, a winch, a little slate roof and a bucket; backlit from the street's end
function paintWell() {
  const D = 120, w = Math.ceil(2.0 * D), h = Math.ceil(3.0 * D), [c, g] = canvas(w, h), ax = w / 2, ay = h - 4;
  const P = (x, y) => [ax + x * D, ay - y * D];
  const pts = a => a.map(([x, y, s]) => [...P(x, y), s]);
  const stone = { f: '#7a5a74', s: '#4a3452', l: '#2a1a30', h: '#ffb882' };
  cel(g, pts([[-.72, 0, 1], [.72, 0, 1], [.72, .85, 1], [-.72, .85, 1]]), { f: stone.f, s: stone.s, so: [-10, 0], rim: { c: stone.h, d: [-4, 0] }, l: stone.l, lw: 2.4 });
  g.strokeStyle = rgba(stone.l, .6); g.lineWidth = 2; for (const y of [.28, .56]) { g.beginPath(); g.moveTo(...P(-.72, y)); g.lineTo(...P(.72, y)); g.stroke(); }
  for (let i = 0; i < 6; i++) { const x = -.72 + (i + .5) * .24, y = (i % 2) * .28; g.beginPath(); g.moveTo(...P(x, y)); g.lineTo(...P(x, y + .28)); g.stroke(); }
  const rim = new Path2D(); const [rx, ry] = P(0, .85); rim.ellipse(rx, ry, .76 * D, .13 * D, 0, 0, TAU);
  cel(g, rim, { f: '#9a7488', s: '#5a3a5a', so: [0, 6], rim: { c: '#ffc890', d: [-3, 2] }, l: stone.l, lw: 2.2 });
  const hole = new Path2D(); hole.ellipse(rx, ry + 2, .58 * D, .08 * D, 0, 0, TAU); g.fillStyle = '#1a0e1c'; g.fill(hole);
  const wood = { f: '#5a3428', s: '#341a1c', l: '#1e0e10', h: '#ffa860' };
  for (const s of [-1, 1]) cel(g, pts([[s * .62, .8, 1], [s * .5, .8, 1], [s * .5, 2.3, 1], [s * .62, 2.3, 1]]), { f: wood.f, s: wood.s, so: [-5, 0], rim: { c: wood.h, d: [-3, 0] }, l: wood.l, lw: 2 });
  cel(g, pts([[-.72, 1.82, 1], [.72, 1.82, 1], [.72, 1.94, 1], [-.72, 1.94, 1]]), { f: wood.f, s: wood.s, so: [0, 4], l: wood.l, lw: 2 });
  const [hx, hy] = P(.15, 1.87); g.strokeStyle = '#c8a07a'; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx, hy + .55 * D); g.stroke();
  cel(g, pts([[.03, 1.32, 1], [.27, 1.32, 1], [.24, 1.06, 1], [.06, 1.06, 1]]), { f: '#6a4430', s: '#3a2018', so: [-4, 0], l: wood.l, lw: 1.8 });
  cel(g, pts([[-.95, 2.22, 1], [.95, 2.22, 1], [0, 2.92, 1]]), { f: '#3a3050', s: '#221a34', so: [-8, 2], rim: { c: '#ffb070', d: [-4, 3] }, l: '#140e20', lw: 2.4 });
  return { c, D, ax, ay };
}
// Stand a row's elevations up in perspective once, at the camera where the row is widest (lat = latP): a lateral move
// only scales a plane parallel to the view horizontally about the vanishing point, so per frame a row is one drawImage.
// Painted in columns of 3 px, each split into 1 m bands, each piece placed by the affine fit of the projection at its
// centre (the slope of the courses and their convergence come out exact to a fraction of a pixel).
function warpRow(srcs, side, latP) {
  const { F, hx, hy, y: cy } = ST.cam, sg = side < 0 ? -1 : 1, xOf = u => hx + sg * latP * F / u;
  const xa = side < 0 ? Math.floor(xOf(ST.ua)) - 4 : Math.floor(hx) - 2, xb = side < 0 ? Math.ceil(hx) + 2 : Math.ceil(xOf(ST.ua)) + 4;
  const [c, g] = canvas(xb - xa, H), sw = 3;
  for (const src of [...srcs].reverse()) {          // the far plate first, the sharper near plate over the overlap
    const D = src.D, su = side < 0 ? 1 / D : -1 / D, pxOf = u => side < 0 ? (u - src.ua) * D : (src.ub - u) * D;
    for (let x = xa; x < xb; x += sw) {
      const d0 = Math.abs(x - hx), d1 = Math.abs(x + sw - hx);
      const u0 = Math.max(src.ua, latP * F / Math.max(.25, d0, d1)), u1 = Math.min(src.ub, latP * F / Math.max(.25, Math.min(d0, d1)));
      if (u1 <= u0) continue;
      const um = (u0 + u1) / 2, k = F / um, a = -sg * latP * F / (um * um) * su;
      const pa = Math.max(0, Math.floor(Math.min(pxOf(u0), pxOf(u1))) - 1), pb = Math.min(src.c.width, Math.ceil(Math.max(pxOf(u0), pxOf(u1))) + 1);
      if (pb <= pa) continue;
      for (let v = 0; v < ST.V; v++) {
        const ys = [hy - (v - cy) * F / u0, hy - (v - cy) * F / u1, hy - (v + 1 - cy) * F / u0, hy - (v + 1 - cy) * F / u1];
        if (Math.max(...ys) < -2 || Math.min(...ys) > H + 2) continue;
        const vm = v + .5, b = (vm - cy) * F / (um * um) * su, d = k / D, pxm = pxOf(um), pym = (ST.V - vm) * D;
        const xm = xOf(um) - xa, ym = hy - (vm - cy) * k;
        const qa = Math.max(0, Math.floor((ST.V - v - 1) * D) - 1), qb = Math.min(src.c.height, Math.ceil((ST.V - v) * D) + 1);
        g.setTransform(a, b, 0, d, xm - a * pxm, ym - b * pxm - d * pym);
        g.drawImage(src.c, pa, qa, pb - pa, qb - qa, pa, qa, pb - pa, qb - qa);
      }
    }
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return { c, xa, latP, side };
}
const LAT = { L: 1.45 - ST.L, R: ST.R - .55 };     // the widest each row gets over the drift (camera x .55 … 1.45)
function kit() {
  return asset('street', () => ({ far: paintFar(), ground: paintGround(), well: paintWell(),
    L: warpRow([paintRow(-1, DP, ST.ua, 24), paintRow(-1, 34, 23.5, ST.ub)], -1, LAT.L),
    R: warpRow([paintRow(1, 90, ST.ua, 20), paintRow(1, 32, 19.5, ST.ub)], 1, LAT.R) }));
}
export const preloadStreet = () => { kit(); };

// ———————————————— per frame ————————————————
// a row, scaled about the vanishing point for the camera's lateral position
function drawRow(g, cam, R) {
  const s = (R.side < 0 ? cam.x - ST.L : ST.R - cam.x) / R.latP;
  g.drawImage(R.c, cam.hx + (R.xa - cam.hx) * s, 0, R.c.width * s, H);
}
// a facade point (u along the row, v height, d out from the wall into the street) → screen
const fp = (cam, side, u, v, d = 0) => sp(cam, (side < 0 ? ST.L + d : ST.R - d), v, u);
function rowSilhouette(e, cam, side) {
  e.fillStyle = '#000';
  for (const hs of side < 0 ? LEFT : RIGHT) { e.beginPath(); outline(hs).forEach(([u, v], i) => { const [x, y] = fp(cam, side, u, v); i ? e.lineTo(x, y) : e.moveTo(x, y); }); e.closePath(); e.fill(); }
}
// a shutter leaf hinged at u = hinge, swinging out into the street: ang 0 = folded back against the wall (open), π = closed
function leafCel(g, cam, w, hinge, dir, ang, S) {
  const lw = (w.u1 - w.u0) / 2, du = -dir * Math.cos(ang) * lw, dd = Math.sin(ang) * lw;
  const q = [fp(cam, w.side, hinge, w.v0), fp(cam, w.side, hinge + du, w.v0, dd), fp(cam, w.side, hinge + du, w.v1, dd), fp(cam, w.side, hinge, w.v1)];
  const k = q[0][2], mid = ang > .3 && ang < 2.8, col = mid ? { f: S.s, s: mix(S.s, '#140e1e', .4), h: S.f } : S;
  const p = cel(g, q.map(([x, y]) => [x, y, 1]), { f: col.f, l: S.l, lw: Math.max(1.4, k * .022) });
  g.save(); g.clip(p); g.strokeStyle = rgba(S.l, .5); g.lineWidth = Math.max(1, k * .012);
  for (const f of [1 / 3, 2 / 3]) { const a = fp(cam, w.side, hinge + du * f, w.v0, dd * f), b = fp(cam, w.side, hinge + du * f, w.v1, dd * f); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  const z = [[.18, 0], [.18, 1], [.82, 0], [.82, 1]].map(([vv, f]) => fp(cam, w.side, hinge + du * f, w.v0 + (w.v1 - w.v0) * vv, dd * f));
  g.strokeStyle = col.s; g.lineWidth = Math.max(1.5, k * .045); g.beginPath(); g.moveTo(z[0][0], z[0][1]); g.lineTo(z[1][0], z[1][1]); g.lineTo(z[2][0], z[2][1]); g.lineTo(z[3][0], z[3][1]); g.stroke();
  if (!mid) { const a = fp(cam, w.side, hinge + du, w.v0, dd), b = fp(cam, w.side, hinge + du, w.v1, dd); g.strokeStyle = col.h; g.lineWidth = Math.max(1, k * .02); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.restore();
}
const ANG = [0, 2.1, Math.PI];   // the three drawings: open, half (swung out past square), closed
function windowGlow(e, cam, w, a) {
  if (a <= 0) return;
  const [x, y, k] = fp(cam, w.side, (w.u0 + w.u1) / 2, (w.v0 + w.v1) / 2), r = (w.v1 - w.v0) * k * .75;
  const gr = e.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(C.warmCore, .55 * a)); gr.addColorStop(.4, rgba(C.warm, .25 * a)); gr.addColorStop(1, rgba(C.warm, 0));
  e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2);
}
// The candle on the inner sill, in a brass dish: while it burns its light fills the window (clipped to the glass) and
// blooms; the flame on twos (3 drawings). Out: the window goes dark, the wick glows a moment and a thin wisp of smoke
// rises, curling and thinning (on twos).
function candle(g, e, cam, w, t, lit, since) {
  const [x, y, k] = fp(cam, w.side, (w.u0 + w.u1) / 2 + .14, w.v0 + .02, -.12), s = k / 100, fy = y - 24 * s;
  if (lit > 0) {
    const q = [[w.u0, w.v0], [w.u1, w.v0], [w.u1, w.v1], [w.u0, w.v1]].map(([u, v]) => fp(cam, w.side, u, v));
    g.save(); g.beginPath(); q.forEach(([qx, qy], i) => i ? g.lineTo(qx, qy) : g.moveTo(qx, qy)); g.closePath(); g.clip();
    g.globalCompositeOperation = 'screen'; const r = (w.v1 - w.v0) * k * 1.05, gr = g.createRadialGradient(x, fy, 0, x, fy, r);
    gr.addColorStop(0, rgba('#ffd890', .9 * lit)); gr.addColorStop(.3, rgba('#ff9a48', .55 * lit)); gr.addColorStop(1, rgba('#b8503a', .2 * lit));
    g.fillStyle = gr; g.fillRect(x - r, fy - r, r * 2, r * 2); g.restore();
  }
  // the wax and the brass dish are lit by the flame: as it shrinks and goes out they sink toward the dark glass, so only
  // the wick's ember and the wisp stay bright
  const dk = .6 * (1 - lit), dc = c => mix(c, '#2a2040', dk);
  g.fillStyle = dc('#efe2c4'); g.fillRect(x - 3.4 * s, fy, 6.8 * s, 24 * s); g.fillStyle = dc('#c0a882'); g.fillRect(x + 1.2 * s, fy, 2.2 * s, 24 * s);
  g.fillStyle = dc('#f8f0dc'); g.beginPath(); g.ellipse(x, fy, 3.4 * s, 1 * s, 0, 0, TAU); g.fill();
  g.fillStyle = dc('#a8702c'); g.beginPath(); g.ellipse(x, y, 10 * s, 2.8 * s, 0, 0, TAU); g.fill(); g.fillStyle = dc('#e8b060'); g.fillRect(x - 9 * s, y - 1.2 * s, 7 * s, 1 * s);
  g.strokeStyle = '#2a1410'; g.lineWidth = Math.max(1, .9 * s); g.beginPath(); g.moveTo(x, fy); g.lineTo(x + .4 * s, fy - 2.4 * s); g.stroke();
  if (lit > 0) {
    const d = f12(t) % 3, fh = (17 + [0, 3, -2.5][d]) * s * lit, lean = [0, 1.6, -1.1][d] * s, by = fy - 1.2 * s;
    g.fillStyle = '#ff9a3a'; g.fill(path([[x - 3.4 * s, by, 1], [x - 3 * s, by - fh * .45], [x + lean, by - fh, 1], [x + 3 * s, by - fh * .45], [x + 3.4 * s, by, 1]]));
    g.fillStyle = '#fff4cc'; g.fill(path([[x - 1.6 * s, by, 1], [x - 1.4 * s, by - fh * .35], [x + lean * .6, by - fh * .72, 1], [x + 1.4 * s, by - fh * .35], [x + 1.6 * s, by, 1]]));
    const r = 150 * s * lit, gr = e.createRadialGradient(x, by - fh * .5, 0, x, by - fh * .5, r);
    gr.addColorStop(0, rgba('#fff0c0', .95)); gr.addColorStop(.15, rgba('#ffb050', .5)); gr.addColorStop(1, rgba('#ff8a2a', 0));
    e.fillStyle = gr; e.fillRect(x - r, by - fh * .5 - r, r * 2, r * 2);
  } else if (since < 2.6) {
    const tq = Math.floor(since * 12) / 12, n = 18, L = Math.min(1, tq / 1.2) * 130 * s, fade = 1 - Math.max(0, (tq - 1.3) / 1.3);
    const pts = []; for (let i = 0; i <= n; i++) { const v = i / n; pts.push([x + .4 * s + (Math.sin(v * 5.4 - tq * 3.6) * .07 * v + v * .1) * L, fy - 2.4 * s - v * L]); }
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [lw, a] of [[3.2, .22], [1.5, .6]]) { g.strokeStyle = rgba('#d8cce0', a * fade); g.lineWidth = Math.max(1, lw * s); g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
    const ea = Math.max(0, 1 - since * 2.2);
    if (ea > 0) { g.fillStyle = rgba('#ff7a2a', ea); g.beginPath(); g.arc(x + .4 * s, fy - 2.4 * s, 1.3 * s, 0, TAU); g.fill(); airbrush(e, x, fy - 2 * s, 14 * s, 14 * s, '#ff8a3a', .6 * ea); }
  }
}
// banners on their ropes across the street (far → near), the crossbar hung from the rope's sag
function banners(g, cam, t, o) {
  const P = o.bannerP || PAL.dusk;
  for (const [Z, X, Yr] of [...ST.banners].sort((a, b) => b[0] - a[0])) {
    const k = cam.F / Z, a = sp(cam, ST.L, Yr + .35, Z), b = sp(cam, ST.R, Yr + .35, Z), m = sp(cam, X, Yr, Z);
    g.strokeStyle = '#2a1a2a'; g.lineWidth = Math.max(1, k * .025); g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1] + (m[1] - (a[1] + b[1]) / 2), b[0], b[1]); g.stroke();
    banner(g, m[0], m[1] + k * .06, 1.25 * k, 3.5 * k, { P, t: f12(t) / 12 + Z * .37, wind: .35, crimson: 1, seed: 7 + Math.round(Z) });
  }
}

// drawStreet(S, o): o = { t, x (camera X, metres; default ST.cam.x), shut: [d0, d1, d2] (0 open, 1 half, 2 closed) for the
// three windows ANIM, candle: 1 lit → 0 out, since: seconds since it went out (the wisp), dust 0..1 }. Returns { cam }.
export function drawStreet(S, o = {}) {
  const { g, e } = S, t = o.t ?? S.t ?? 0, K = kit(), cam = streetCam(o.x ?? ST.cam.x), dX = cam.x - ST.cam.x;
  // the sky and the wall at the street's end (far: slides by its depth)
  const fdx = -dX * cam.F / ST.wallZ - K.far.ox;
  g.drawImage(K.far.c, fdx, 0); e.save(); e.globalCompositeOperation = 'lighter'; e.drawImage(K.far.e, fdx, 0, K.far.c.width, H); e.restore();
  // the street: one shear (a lateral move slides each row of the ground by its own depth: x' = x - dX·(y - hy)/y_eye)
  const G = K.ground; g.save(); g.transform(1, 0, -dX / cam.y, 1, -G.ox, G.y0); g.drawImage(G.c, 0, 0); g.restore();
  // the two rows of houses
  drawRow(g, cam, K.R); drawRow(g, cam, K.L);
  rowSilhouette(e, cam, -1); rowSilhouette(e, cam, 1);
  // window light (the warm interiors), then the three shutters that close, the candle
  const shut = o.shut ?? [0, 0, 0];
  for (const w of WINS) if (w.lit && !w.door && w.id !== CANDLE) { const i = ANIM.indexOf(w.id); windowGlow(e, cam, w, i < 0 ? (w.shut === 'closed' ? 0 : .8) : [1, .45, 0][shut[i]]); }
  ANIM.forEach((id, i) => {
    const w = winById(id), S2 = shutCol(w, true), a = ANG[shut[i]];
    leafCel(g, cam, w, w.u0 - .02, 1, a, S2); leafCel(g, cam, w, w.u1 + .02, -1, a, S2);
  });
  const cw = winById(CANDLE); candle(g, e, cam, cw, t, o.candle ?? 1, o.since ?? 0);
  // the low sun's light down the street (in the air, so over the houses), then the well and the banners as cels in front
  const rays = o.rays ?? 1;
  if (rays > 0) godRays(g, e, ST.sun[0] - dX * cam.F / ST.wallZ, ST.sun[1], { n: 9, spread: 1.9, dir: Math.PI / 2 + .12, len: 1300, w0: 16, w1: 90, col: '#ffc890', a: .07 * rays, ea: .1 * rays, t, seed: 8 });
  const [wX, wZ] = ST.well, [wx, wy, wk] = sp(cam, wX, 0, wZ), ws = wk / K.well.D;
  celLayer(S, L => { L.drawImage(K.well.c, wx - K.well.ax * ws, wy - K.well.ay * ws, K.well.c.width * ws, K.well.c.height * ws); banners(L, cam, t, o); });
  return { cam };
}
