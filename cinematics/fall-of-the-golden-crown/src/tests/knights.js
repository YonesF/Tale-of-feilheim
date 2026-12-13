// ?test=knights — the Royal Order's model sheet (kit/knight.js).
// t 0–1: views and poses in the golden colour model (a light band runs along the first knight's armour; the draw and
//        the rise step through their drawings)
// t 1–2: the march (4 drawings, and one knight marching on the cycle), then the colour models: a knight at dusk with
//        the crimson glint (corrupt 1), the captain from behind by torchlight with the lantern lit, the captain's fall
//        as a backlit silhouette against the crimson sky
// t 2–3: the oath: the captain kneeling, the gauntlet open → cupped → closed (3 drawings)
// t ≥ 100: working pages (100 large q views, 101 views + march, 102 all poses, 103 the kneels large, 105 the OVA
//        detail mode (opt-in, ova: true) beside the standard drawing: q, side and back views, large)
import { W, H, vgrad, airbrush } from '../cel.js';
import { PAL, RIM, CRIMSON } from '../pal.js';
import { knight } from '../kit/knight.js';
import { q12 } from '../story.js';

function bg(g, x, y, w, h, top, bot) { vgrad(g, x, y, w, h, [[0, top], [1, bot]]); }
function at(g, x, y, s, fn) { g.save(); g.translate(x, y); g.scale(s, s); const r = fn(); g.restore(); return r; }
function label(g, x, y, s, col = 'rgba(40,30,60,.75)') { g.save(); g.font = '600 20px Georgia, serif'; g.fillStyle = col; g.textAlign = 'center'; g.fillText(s, x, y); g.restore(); }
function panel(g, x, y, w, h, fn) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); fn(); g.restore(); }
function floor(g, y, col) { g.save(); g.fillStyle = col; g.fillRect(0, y, W, 3); g.restore(); }

export default function (g, e, t) {
  const page = t >= 100 ? 100 + Math.floor(t - 100) : Math.floor(t), f = t - Math.floor(t);
  const lt = { light: [-.6, -.8], rim: { c: RIM.golden, d: [-3, -2] } };
  const cape = q12(t) * 1.5;

  if (page === 105) {   // the OVA detail mode (opt-in) beside the standard drawing
    bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
    const P = PAL.golden, s = .62, y = 860;
    floor(g, y + 2, 'rgba(120,100,80,.25)');
    ['q', 'side', 'back'].forEach((view, i) => {
      const x0 = 170 + i * 620;
      at(g, x0, y, s, () => knight(g, e, P, { cape, wind: .4, ...lt, view }));
      at(g, x0 + 290, y, s, () => knight(g, e, P, { cape, wind: .4, ...lt, view, ova: true }));
      label(g, x0, y + 50, view + ' · standard'); label(g, x0 + 290, y + 50, view + ' · ova');
    });
    return;
  }
  if (page === 0) {   // views and poses, golden
    bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
    airbrush(g, W * .5, H * .05, 900, 260, '#ffffff', .25);
    const P = PAL.golden, o = { cape, wind: .4, ...lt };
    const s1 = .4, y1 = 500;
    floor(g, y1 + 2, 'rgba(120,100,80,.25)');
    at(g, 150, y1, s1, () => knight(g, e, P, { ...o, view: 'q', sweep: (f * 1.6) % 1.6 - .2 }));
    at(g, 430, y1, s1, () => knight(g, e, P, { ...o, view: 'side' }));
    at(g, 690, y1, s1, () => knight(g, e, P, { ...o, view: 'back' }));
    at(g, 1010, y1, s1, () => knight(g, e, P, { ...o, view: 'q', captain: true, lantern: { t } }));
    at(g, 1330, y1, s1, () => knight(g, e, P, { ...o, view: 'side', captain: true, lantern: { t } }));
    at(g, 1640, y1, s1, () => knight(g, e, P, { ...o, view: 'back', captain: true, lantern: { t } }));
    for (const [x, s] of [[150, '3/4'], [430, 'profile'], [690, 'from behind'], [1010, 'captain 3/4'], [1330, 'captain profile'], [1640, 'captain behind']]) label(g, x, y1 + 36, s);
    const s2 = .34, y2 = 1010;
    floor(g, y2 + 2, 'rgba(120,100,80,.25)');
    at(g, 130, y2, s2, () => knight(g, e, P, { ...o, view: 'q', pose: 'yield' }));
    at(g, 390, y2, s2, () => knight(g, e, P, { ...o, view: 'side', pose: 'draw', k: (f * 1.5) % 1 }));
    at(g, 640, y2, s2, () => knight(g, e, P, { ...o, view: 'q', pose: 'guard' }));
    at(g, 900, y2, s2, () => knight(g, e, P, { ...o, view: 'q', pose: 'raise', captain: true, lantern: { t } }));
    at(g, 1180, y2, s2, () => knight(g, e, P, { ...o, view: 'q', pose: 'kneel', captain: true, lantern: { t }, hand: 'open' }));
    at(g, 1450, y2, s2, () => knight(g, e, P, { ...o, view: 'back', pose: 'kneel' }));
    at(g, 1700, y2, s2, () => knight(g, e, P, { ...o, view: 'back', pose: 'rise', k: f < .5 ? 0 : 1 }));
    for (const [x, s] of [[130, 'yield (open hands)'], [390, 'draw (3)'], [640, 'guard'], [900, 'raise'], [1180, 'kneel (oath)'], [1450, 'kneel, behind'], [1700, 'rise (2)']]) label(g, x, y2 + 40, s);
    return;
  }

  if (page === 1) {   // the march, then the colour models
    panel(g, 0, 0, W, 430, () => {
      bg(g, 0, 0, W, 430, '#8fc0ec', '#f3e4c4');
      const P = PAL.golden, o = { cape, wind: .4, ...lt };
      floor(g, 392, 'rgba(120,100,80,.25)');
      for (let i = 0; i < 4; i++) at(g, 130 + i * 200, 390, .32, () => knight(g, e, P, { ...o, view: 'side', pose: 'march', k: i / 4 + .01 }));
      for (let i = 0; i < 4; i++) label(g, 130 + i * 200, 422, ['contact', 'passing', 'contact', 'passing'][i]);
      at(g, 1020, 390, .32, () => knight(g, e, P, { ...o, view: 'side', pose: 'march', k: t * 1.25 }));
      label(g, 1020, 422, 'on the cycle');
      at(g, 1300, 390, .32, () => knight(g, e, P, { ...o, view: 'q', pose: 'march', k: t * 1.25, lance: true }));
      label(g, 1300, 422, 'with lance');
      at(g, 1620, 390, .32, () => knight(g, e, PAL.sil, { ...o, view: 'side', pose: 'march', k: t * 1.25 + .5, rim: { c: RIM.backGold, d: [3, -2] } }));
      label(g, 1620, 422, 'silhouette');
    });
    const pw = W / 3, py = 440, ph = H - py;
    panel(g, 0, py, pw, ph, () => {   // dusk: the crimson glint
      bg(g, 0, py, pw, ph, '#5a5a9a', '#f0a070');
      airbrush(g, pw * .7, py + ph * .75, 400, 160, '#ffb07a', .35);
      at(g, pw * .5, H - 40, .58, () => knight(g, e, PAL.dusk, { view: 'q', cape, wind: .5, corrupt: 1, light: [.8, -.4], rim: { c: RIM.dusk, d: [3, -1] } }));
      label(g, pw * .5, py + 34, 'dusk · corrupt 1', 'rgba(255,240,230,.85)');
    });
    panel(g, pw, py, pw, ph, () => {  // torchlight: the captain from behind, the lantern lit
      bg(g, pw, py, pw, ph, '#120a26', '#4a1a3a');
      airbrush(g, pw * 1.5, py + ph, 500, 200, '#ff7a3a', .18);
      at(g, pw * 1.5, H - 40, .58, () => knight(g, e, PAL.torch, { view: 'back', captain: true, cape, wind: .3, lantern: { t }, light: [-.5, .3], rim: { c: RIM.torch, d: [-3, 0] } }));
      label(g, pw * 1.5, py + 34, 'torch · the captain stands', 'rgba(255,230,210,.85)');
    });
    panel(g, pw * 2, py, pw, ph, () => {   // backlit against the crimson sky: the fall
      bg(g, pw * 2, py, pw, ph, '#2a0814', '#c0203a');
      airbrush(g, pw * 2.5, py + ph * .55, 420, 300, CRIMSON.glow, .45);
      at(g, pw * 2.42, py + ph * .86, .5, () => knight(g, e, PAL.backCrimson, { view: 'side', pose: 'fall', captain: true, k: .7, sword: 'broken', cape, wind: .8,
        lantern: { lit: 0 }, light: [0, -1], rim: { c: RIM.backCrimson, d: [0, -3] } }));
      label(g, pw * 2.5, py + 34, 'back-crimson · the fall', 'rgba(255,220,220,.85)');
    });
    return;
  }

  if (page === 2) {   // the oath: the gauntlet waits (offer, opt-in), opens, cups and closes (4 drawings)
    bg(g, 0, 0, W, H, '#f6d9a0', '#f3e4c4');
    airbrush(g, W * .78, H * .18, 520, 420, '#fff4d0', .9);
    floor(g, 1000, 'rgba(120,100,80,.25)');
    const hand = ['offer', 'open', 'cup', 'closed'][Math.min(3, Math.floor(f * 4))];
    const r = at(g, 760, 1000, .8, () => knight(g, e, PAL.golden, { view: 'q', pose: 'kneel', captain: true, hand, ova: true, cape, wind: .3,
      lantern: { t }, light: [.6, -.8], rim: { c: RIM.golden, d: [3, -2] } }));
    label(g, 760, 1050, 'the oath · hand: ' + hand);
    if (r && r.pt.handF) { g.save(); g.strokeStyle = 'rgba(200,60,90,.6)'; g.lineWidth = 2; g.beginPath(); g.arc(r.pt.handF[0], r.pt.handF[1], 10, 0, Math.PI * 2); g.stroke(); g.restore(); }
    return;
  }

  // ——— working pages ———
  if (page === 104) {   // timing: a crowd of 30 small knights kneeling from behind (drawn directly)
    bg(g, 0, 0, W, H, '#120a26', '#4a1a3a');
    const P = PAL.torch, o = { cape, wind: .3, light: [-.5, .3], rim: { c: RIM.torch, d: [-3, 0] } };
    const t0 = performance.now();
    for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) at(g, 120 + i * 180 + r * 60, 420 + r * 260, .2 + r * .04, () => knight(g, e, P, { ...o, view: 'back', pose: 'kneel' }));
    label(g, W / 2, 60, 'direct: ' + (performance.now() - t0).toFixed(1) + ' ms for 30', '#fff');
    return;
  }
  if (page === 100) {   // q view, knight and captain, large
    bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
    const P = PAL.golden, o = { cape, wind: .4, ...lt };
    at(g, 520, 1040, .98, () => knight(g, e, P, { ...o, view: 'q' }));
    at(g, 1360, 1040, .98, () => knight(g, e, P, { ...o, view: 'q', captain: true, lantern: { t } }));
    return;
  }
  if (page === 101) {   // views and the march
    bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
    const P = PAL.golden, o = { cape, wind: .4, ...lt };
    const s = .44;
    at(g, 150, 500, s, () => knight(g, e, P, { ...o, view: 'side' }));
    at(g, 400, 500, s, () => knight(g, e, P, { ...o, view: 'back' }));
    at(g, 650, 500, s, () => knight(g, e, P, { ...o, view: 'side', captain: true, lantern: { t } }));
    at(g, 900, 500, s, () => knight(g, e, P, { ...o, view: 'back', captain: true, lantern: { t } }));
    at(g, 1150, 500, s, () => knight(g, e, P, { ...o, view: 'q', lance: true }));
    at(g, 1450, 500, s, () => knight(g, e, P, { ...o, view: 'q', pose: 'yield' }));
    at(g, 1700, 500, s, () => knight(g, e, P, { ...o, view: 'side', pose: 'yield' }));
    for (let i = 0; i < 4; i++) at(g, 160 + i * 270, 1040, s, () => knight(g, e, P, { ...o, view: 'side', pose: 'march', k: i / 4 + .01 }));
    for (let i = 0; i < 2; i++) at(g, 1300 + i * 300, 1040, s, () => knight(g, e, P, { ...o, view: 'q', pose: 'march', k: i / 4 + .01, lance: true }));
    return;
  }
  if (page === 102) {   // the other poses
    bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
    const P = PAL.golden, o = { cape, wind: .4, ...lt };
    const s = .4;
    at(g, 180, 480, s, () => knight(g, e, P, { ...o, view: 'q', pose: 'kneel', captain: true, lantern: { t } }));
    at(g, 480, 480, s, () => knight(g, e, P, { ...o, view: 'back', pose: 'kneel' }));
    at(g, 700, 480, s, () => knight(g, e, P, { ...o, view: 'side', pose: 'kneel' }));
    at(g, 950, 480, s, () => knight(g, e, P, { ...o, view: 'back', pose: 'rise', k: 0 }));
    at(g, 1180, 480, s, () => knight(g, e, P, { ...o, view: 'back', pose: 'rise', k: 1 }));
    at(g, 1420, 480, s, () => knight(g, e, P, { ...o, view: 'back', pose: 'stand', captain: true, lantern: { t } }));
    at(g, 1700, 480, s, () => knight(g, e, P, { ...o, view: 'q', pose: 'raise', captain: true, lantern: { t } }));
    for (let i = 0; i < 3; i++) at(g, 150 + i * 260, 1040, s, () => knight(g, e, P, { ...o, view: 'side', pose: 'draw', k: i / 3 + .01 }));
    at(g, 960, 1040, s, () => knight(g, e, P, { ...o, view: 'q', pose: 'guard' }));
    at(g, 1250, 1040, s, () => knight(g, e, P, { ...o, view: 'side', pose: 'fall', captain: true, k: .6, sword: 'broken' }));
    at(g, 1650, 1040, s, () => knight(g, e, P, { ...o, view: 'side', pose: 'lie' }));
    return;
  }
  if (page === 103) {   // the kneeling knights from behind, large; the oath, large
    bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
    const P = PAL.golden, o = { cape, wind: .4, ...lt };
    at(g, 260, 1000, .8, () => knight(g, e, P, { ...o, view: 'back', pose: 'kneel' }));
    at(g, 700, 1000, .8, () => knight(g, e, P, { ...o, view: 'back', pose: 'rise', k: 0 }));
    at(g, 1300, 1040, 1.1, () => knight(g, e, P, { ...o, view: 'q', pose: 'kneel', captain: true, lantern: { t }, hand: 'open' }));
    return;
  }
  bg(g, 0, 0, W, H, '#8fc0ec', '#f3e4c4');
}
