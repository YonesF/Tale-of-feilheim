// T16 The Age Falls (72.6–81.6), the signature tableau. The panorama of the dawn (T02's locked end), the camera locked,
// as a time-lapse: the clouds race; the sun leaves its dawn place, arcs over the sky and sets behind the western range;
// the colour model runs golden → noon → dusk → night (the sky per frame, the painted plates cross-dissolved); the city
// crumbles in three steps (spires, domes, walls) on the stone-settling cues, each with a dust burst; the earth closes
// over it in three heaves; crimson trees grow on the mound (stepped on twos); the large moon rises, and from T.agesRise
// Feilheim, a different gothic silhouette, dissolves in on the same hill under it (an overlap dissolve), whole by 79.6
// ("Feilheim."), held to 81.6. Fog and ash drift. The finish runs from the golden one to the fallen one.
import { W, H, mix, rng, airbrush } from '../cel.js';
import { T, seg, clamp, smooth, easeOut, q12 } from '../story.js';
import { particles, fogBand } from '../fx.js';
import { panorama, drawPlate, drawBranches, bird, PANO, AGES, KEY, moundPlate, moundTop, crimsonTree, TREES, feilheimPlate, preloadStage } from '../kit/aurelheim.js';

const lerp = (a, b, u) => a + (b - a) * u;
// every plate the time-lapse uses, built at load (the stages' land, city at each damage step it shows, clouds, boughs;
// the three heaves; Feilheim), so no frame of the shot pays for a build
preloadStage('golden', [0, 1], { clouds: true }); preloadStage('day', [1, 2], { clouds: true });
preloadStage('dusk', [1, 2], { clouds: true }); preloadStage('night', [2, 3], { clouds: true }); preloadStage('fallen', []);
for (let k = 1; k <= 3; k++) moundPlate(k);
feilheimPlate();
// piecewise-linear keyframes [[t, v], ...]
const kf = (t, K) => {
  if (t <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const [ta, a] = K[i - 1], [tb, b] = K[i]; return lerp(a, b, (t - ta) / (tb - ta)); }
  return K[K.length - 1][1];
};
// the integral of a piecewise-linear speed [[t, v], ...] from its first key to t (a drift that speeds up and slows down)
const integ = (t, K) => {
  let s = 0;
  for (let i = 1; i < K.length; i++) {
    const [ta, a] = K[i - 1], [tb, b] = K[i]; if (t <= ta) break;
    const te = Math.min(t, tb); s += (a + lerp(a, b, (te - ta) / (tb - ta))) / 2 * (te - ta);
  }
  return s;
};
// stage weights along [[t, stage], ...]: between two different stages the old one stays at 1 and the new one comes in
// over it at u (opaque plates); norm = true gives (1 − u, u) instead (soft, see-through sprites: the clouds)
function stages(t, seq, norm = false) {
  if (t <= seq[0][0]) return [[seq[0][1], 1]];
  for (let i = 1; i < seq.length; i++) {
    const [ta, a] = seq[i - 1], [tb, b] = seq[i];
    if (t < tb) { if (a === b) return [[a, 1]]; const u = smooth((t - ta) / (tb - ta)); return [[a, norm ? 1 - u : 1], [b, u]]; }
  }
  return [[seq[seq.length - 1][1], 1]];
}

// ———————————————————————————————— the time-lapse's schedule ————————————————————————————————
export const AG = {
  sun: [T.agesSun, 74.8],                                     // the sun's arc, from its dawn place to behind the western range
  sky: [[T.agesSun, 0], [73.75, .62], [74.5, 2], [75.1, 3]],  // sky index: golden → (noon) → dusk → night
  land: [[73.1, 'golden'], [73.45, 'day'], [73.7, 'day'], [74.2, 'dusk'], [74.4, 'dusk'], [75.0, 'night']],   // through a real noon
  clouds: [[73.0, 'golden'], [73.45, 'day'], [73.6, 'day'], [74.1, 'dusk'], [74.4, 'dusk'], [75.0, 'night']],
  crumble: [T.agesSun, T.agesSun + 1, T.agesSink],           // 73.0 / 74.0 / 75.0: spires, domes, walls (stone_settle)
  heave: [T.agesSink, T.agesSink + .8, T.agesSink + 1.6],     // 75.0 / 75.8 / 76.6: the earth closes over it
  moon: [74.85, 77.9],                                        // the moon climbs from behind the eastern hills to its place
  trees: 76.7,                                                // the crimson trees start growing (staggered, on twos)
  fallen: [76.8, 77.9],                                       // the near land and the branches take the crimson growth
  rise: [T.agesRise, 79.6],                                   // Feilheim: the overlap dissolve
  crow: [T.agesSink + .9, T.agesSink + 2.6],                  // a crow crosses the moon (its call at agesSink + 1.4)
  cloudV: [[72.6, -40], [73.1, -1150], [77.4, -1150], [78.7, -26], [81.6, -22]],  // px/s: the clouds race, then calm
};
// the sun's path: a high arc from the dawn place (right) over the sky to behind the western mountains (left)
export function sunAt(t) {
  const u = seg(t, ...AG.sun), s = .5 - .5 * Math.cos(Math.PI * u);
  return [lerp(PANO.sun[0], 300, s), lerp(PANO.sun[1], 640, s) - 520 * Math.pow(Math.sin(Math.PI * s), .85), s];
}
export function moonAt(t) {
  const u = easeOut(seg(t, ...AG.moon)), [x0, y0] = AGES.moonFrom, [x1, y1, r] = AGES.moon;
  return [lerp(x0, x1, u), lerp(y0, y1, u) - 40 * Math.sin(Math.PI * u), r];
}
const NOON = { core: '#ffffff', glow: '#fff2d6', halo: '#ffe2b0' };
const mixSun = (A, B, u) => ({ core: mix(A.core, B.core, u), glow: mix(A.glow, B.glow, u), halo: mix(A.halo, B.halo, u) });
// the horizon's glow band along the sky index
const HZ = [[0, '#ffb070', .45], [.62, '#fff0d8', .18], [2, '#ff7a50', .6], [3, '#5a58a8', .16]];
function horizon(a) {
  for (let i = 1; i < HZ.length; i++) if (a <= HZ[i][0]) { const [a0, c0, g0] = HZ[i - 1], [a1, c1, g1] = HZ[i], u = (a - a0) / (a1 - a0); return [mix(c0, c1, u), lerp(g0, g1, u)]; }
  return [HZ[HZ.length - 1][1], HZ[HZ.length - 1][2]];
}
// The dust of each step, lit by that moment's light (lx: the side the light comes from): a body and its lit side
const DUST = [
  { body: '#b4a796', shade: '#958878', lit: '#ece0cc', la: .45, lx: 1, stone: '#b8a9c9' },   // 73.0 golden: the spires break (stone dust)
  { body: '#a87a76', shade: '#7e5c66', lit: '#f0b896', la: .4, lx: -1, stone: '#7c6292' },    // 74.0 dusk: the domes fall
  { body: '#3d4470', shade: '#2a2f52', lit: '#8692c4', la: .4, lx: 1, stone: '#3a3e64' },     // 75.0 night: the walls break
];
// where each step breaks (world px = screen): the palace's towers (on their stumps' tops) and the city's spires; the
// domes; the ring walls
const BREAKS = [
  [[736, 307, 1.3], [851, 352, 1.1], [690, 380, .8], [900, 380, .8], [1010, 712, .9], [580, 610, .8], [728, 698, .8], [875, 612, .8], [452, 636, .8]],
  [[790, 412, 1.6], [706, 470, .9], [880, 470, .9], [1059, 646, .9], [502, 736, .9], [1228, 735, .9]],
  [[1250, 786, 1.1], [1140, 820, 1.1], [945, 842, 1.2], [655, 842, 1.2], [460, 820, 1.1], [352, 788, 1.0], [1080, 716, .9], [820, 740, .9], [560, 724, .9], [790, 560, 1.4]],
];
// a dust burst at a breaking place: stone dust, not cloudlets. Each burst throws up a few plumes, each a column of
// small overlapping smudges of uneven size that rise from the break, widen and flatten as they climb, lean with the
// wind (a shear that grows with height) and thin out from the top down over 1.3 s; a low skirt of dust spreads along
// the roofs at the foot. Shaded low, a faint lit edge toward the light. Stepped on twos; it shows from the first
// frame at t0 (a burst set a frame before a plate swap hides the swap)
function burst(g, t, t0, x, y, s, C, seed, n = 6) {
  if (t < t0 - 1e-6) return;
  const age = Math.max(0, q12(t) - t0); if (age > 1.3) return;
  const R = rng(seed), k = age / 1.3, sw = easeOut(Math.min(1, k * 2.2)), fade = Math.pow(1 - k, 1.15);
  const wind = (C.wind ?? -.55) * s;
  // the skirt: a flat smear along the roofs, widening
  airbrush(g, x + wind * 18 * k, y + 4 * s, (16 + 46 * sw) * s, (5 + 7 * sw) * s, C.shade ?? C.body, .55 * fade, .7);
  const plumes = Math.max(2, Math.round(n * .5));
  for (let i = 0; i < plumes; i++) {
    const ox = (R() - .5) * 46 * s, hp = (44 + R() * 70) * s * (.25 + .75 * easeOut(Math.min(1, k * 1.6))), lean = wind * (.5 + R() * .7);
    const m = 9, w0 = .7 + R() * .6;
    for (let j = 0; j < m; j++) {
      const v = (j + R() * .6) / m;
      // the top of the plume thins first
      const av = fade * (1 - Math.pow(v, 1.4) * (.35 + .5 * k)) * (.75 + R() * .35);
      const px = x + ox + lean * v * v * hp * .9 + (R() - .5) * 14 * s * (.4 + v), py = y - v * hp + (R() - .5) * 6 * s;
      const r = (4 + v * 15 + R() * 6) * s * (.45 + .8 * sw) * w0;
      const rx = r * (1.05 + v * .9 + R() * .4), ry = r * (.62 - v * .18 + R() * .14), lit = R() < .45;
      if (av <= .02) continue;
      airbrush(g, px, py, rx, ry, v < .5 ? (C.shade ?? C.body) : C.body, .62 * av, .75);
      if (lit) airbrush(g, px + C.lx * rx * .35, py - ry * .3, rx * .6, ry * .5, C.lit, (C.la ?? .4) * .6 * av, .8);
    }
  }
}
// the Sun Tower's cone (above the break, with its gold sun) tips over and falls before the dust takes it: three
// drawings on threes from the swap (pivot on the break's outer corner, toward the west)
const CONE = { x: 736, y: 304, hw: 11.5, h: 72, ang: [-.32, -.95, -2.05], drop: [0, 6, 58] };
function coneFall(g, t, t0) {
  const age = t - t0; if (age < -1e-6 || age >= .375) return;
  const i = Math.min(2, Math.floor((age + 1e-6) / .125)), Kr = KEY.golden.roof, G = KEY.golden.gold, hw = CONE.hw, h = CONE.h;
  g.save(); g.translate(CONE.x - hw, CONE.y + CONE.drop[i]); g.rotate(CONE.ang[i]); g.translate(hw, 0);
  g.lineJoin = 'round';
  g.fillStyle = Kr.lit; g.beginPath(); g.moveTo(-hw, 0); g.lineTo(0, -h); g.lineTo(hw, 0); g.closePath(); g.fill();
  g.fillStyle = Kr.shade; g.beginPath(); g.moveTo(-hw, 0); g.lineTo(0, -h); g.lineTo(-hw * .15, 0); g.closePath(); g.fill();
  // the jagged break along its foot
  g.beginPath(); g.moveTo(-hw, 0); for (let k = 0; k <= 5; k++) g.lineTo(-hw + k * hw * .4, k % 2 ? 4 : 0); g.lineTo(hw, 0); g.closePath(); g.fill();
  g.strokeStyle = Kr.line; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-hw, 0); g.lineTo(0, -h); g.lineTo(hw, 0); g.stroke();
  // the finial and its gold sun
  g.fillStyle = G.half; g.fillRect(-1.2, -h - 9, 2.4, 10);
  g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, rr = k % 2 ? 3.8 : 7.2; g.lineTo(Math.cos(a) * rr, -h - 15 + Math.sin(a) * rr); } g.closePath(); g.fill();
  g.fillStyle = G.lit; g.beginPath(); g.arc(0, -h - 15, 3, 0, Math.PI * 2); g.fill();
  g.restore();
}
// stones falling from a breaking place (on twos): a few chips under gravity, gone once they reach the roofs
function debris(g, t, t0, x, y, s, col, seed) {
  const age = q12(t) - t0; if (age < 0 || age > .7) return;
  const R = rng(seed + 500);
  g.save(); g.fillStyle = col;
  for (let i = 0; i < 7; i++) {
    const vx = (R() - .5) * 120 * s, vy = -(30 + R() * 80) * s, sz = (2 + R() * 3.5) * s, rot = R() * 6 + age * (R() - .5) * 14;
    const px = x + vx * age, py = y + vy * age + 900 * s * age * age;
    g.save(); g.translate(px, py); g.rotate(rot); g.fillRect(-sz / 2, -sz / 3, sz, sz * .66); g.restore();
  }
  g.restore();
}
const wrapX = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));

export default function ages(S) {
  const { t, g, e } = S;
  const a = kf(t, AG.sky);
  const land = stages(t, AG.land);
  const dmg = t < AG.crumble[0] ? 0 : t < AG.crumble[1] ? 1 : t < AG.crumble[2] ? 2 : 3;
  const [sx, sy, su] = sunAt(t), sunA = 1 - seg(t, AG.sun[1] - .2, AG.sun[1] + .1);
  const sunCol = su < .5 ? mixSun(KEY.golden.sun, NOON, su * 2) : mixSun(NOON, KEY.dusk.sun, su * 2 - 1);
  const moon = moonAt(t), [hzCol, hzA] = horizon(a);
  const later = stages(t, [[AG.fallen[0], 'night'], [AG.fallen[1], 'fallen']]);
  const ground = t < AG.fallen[0] ? land : later;
  const nightK = smooth(seg(t, 74.35, 75.1));
  // river glints: under the sun while it is up, then (fainter, silver) under the moon
  const glints = t < 75.2 ? (1 - seg(t, 74.1, 74.7)) : .5 * smooth(seg(t, 76.2, 77.4));
  panorama(S, {
    c: 1, t, sky: a, horizonGlow: hzA, horizonCol: hzCol, stars: .9 * smooth(seg(a, 2.3, 3)),
    sun: sunA > 0 ? [sx, sy] : null, sunA, sunCol, rays: 1 - seg(t, AG.sun[0], AG.sun[0] + .3),
    // the moon: a cool disc with its maria, the glow only as a halo around it (no white blow-out)
    moon, moonA: 1, moonGlow: .55, moonOpts: { disc: '#c6cbe2', maria: .6, ring: true },
    // the clouds race; as the time-lapse slows, the sky clears for the moon
    cloudX: integ(t, AG.cloudV), clouds: Object.fromEntries(stages(t, AG.clouds, true).map(([s, w]) => [s, w * (1 - .7 * smooth(seg(t, 78.0, 79.6)))])),
    land: Object.fromEntries(land), ground: Object.fromEntries(ground),
    // the ruins go under with the last heave (the dust hides the last stumps sinking)
    city: land.map(([s, w]) => [`${s}:${dmg}`, w * (1 - smooth(seg(t, AG.heave[2], AG.heave[2] + .4)))]), pennants: dmg === 0,
    glints, glintX: t < 75.2 ? sx : moon[0], glintCol: t < 75.2 ? '#fff6d0' : '#d0dcff',
    extra: (S2) => {
      // the crumbling: at each step, stones fall and dust bursts from every breaking place
      coneFall(g, t, AG.crumble[0]);
      AG.crumble.forEach((tc, i) => BREAKS[i].forEach(([x, y, s], j) => {
        if (i < 2) debris(g, t, tc, x, y, s, DUST[i].stone, 70 + i * 20 + j);
        burst(g, t, tc - 1 / 24 + (j % 3) / 24, x, y, s, DUST[i], 70 + i * 20 + j);
      }));
      // the earth closes over it: three heaves, each rising and settling (on twos), throwing up a ridge of dust
      // (each heave's dust starts a frame before its plate appears, on the ground it is about to cover, then rides the
      // rising crest)
      for (let k = 1; k <= 3; k++) {
        const th = AG.heave[k - 1]; if (t < th - 1 / 24 - 1e-6) break;
        const u = clamp((q12(t) - th) / .42), up = 70 * (1 - easeOut(u));
        if (t >= th) drawPlate(S2, moundPlate(k), 0, up);
        const hw = AGES.mound[k - 1][1];
        for (let j = 0; j < 7; j++) {
          const x = AGES.cx + (j - 3) * hw * .27, y = t < th ? (k > 1 ? moundTop(k - 1, x) + 10 : moundTop(1, x) + 80) : moundTop(k, x) + 10 + up;
          burst(g, t, th - 1 / 24, x, y, .9 + (3 - Math.abs(j - 3)) * .12, DUST[2], 300 + k * 10 + j, 5);
        }
      }
      // Feilheim stands on the same hill: an overlap dissolve
      const fa = easeOut(seg(t, ...AG.rise));
      if (fa > 0) drawPlate(S2, feilheimPlate(), 0, 0, fa);
      // crimson trees growing on the slopes below its wall, stepped on twos and staggered
      TREES.forEach(([x, y, s, seed], i) => crimsonTree(g, e, x, y, s, clamp((q12(t) - AG.trees - [0, .3, .12, .06, .36, .18, .44][i % 7]) / 1.0), seed));
    },
  });
  // while the sun is up, the racing clouds' shadows sweep the land
  const shK = smooth(seg(t, 72.8, 73.2)) * (1 - smooth(seg(t, 74.0, 74.5)));
  if (shK > 0) {
    const sx0 = integ(t, AG.cloudV) * 1.1;
    g.save(); g.beginPath(); g.rect(0, 572, W, H - 572); g.clip();
    for (let i = 0; i < 5; i++) {
      const y = 640 + (i * 131) % 330, x = wrapX(i * 487 + sx0 * (.9 + i * .05), -560, W + 560);
      airbrush(g, x, y, 330 + i * 26, 40 + (y - 600) * .22, '#2a2248', .2 * shK, 1);
    }
    g.restore();
  }
  // night fog over the plain and along the mound's foot; mist that thins off Feilheim as it stands
  const fogK = smooth(seg(t, 75.0, 76.4));
  if (fogK > 0) {
    fogBand(g, 690, 150, '#3c4878', .2 * fogK, t, 34, 7);
    fogBand(g, 820, 130, '#2c3460', .24 * fogK, t, 46, 8);
    fogBand(g, 800, 70, '#5a68a4', .26 * fogK * smooth(seg(t, 76.2, 77.4)), t, 26, 12);   // moonlit mist at the mound's foot
    const mist = smooth(seg(t, 76.8, 77.8)) * (1 - .7 * smooth(seg(t, 78.4, 80.2)));
    if (mist > 0) fogBand(g, 470, 200, '#56649a', .3 * mist, t, 22, 9);
  }
  // a crow crosses the rising moon (its call is a cue at T.agesSink + 1.4), wings on twos
  if (t > AG.crow[0] && t < AG.crow[1]) {
    const k = t - AG.crow[0], cx = 1420 - k * 430, cy = 318 - k * 26 + Math.sin(k * 5) * 4, d = Math.floor(q12(t) * 12) % 4;
    bird(g, cx, cy, 1.7, d, '#0b0916'); bird(e, cx, cy, 1.9, d, '#000');   // its silhouette also cuts the moon's glow
  }
  drawBranches(S, { t, slide: 1, stages: Object.fromEntries(t < AG.fallen[0] ? land : later) });
  // ash drifting down through the night
  const ashK = smooth(seg(t, 75.0, 76.2));
  if (ashK > 0) particles(g, e, 'ash', { n: 46, seed: 61, t: t - 72.6, vx: -22, vy: 26, size: [2, 5], col: '#a09cbc', a: .55 * ashK, sway: 14, spin: .8 });
  // the finish: from the golden one (dawn's) to the fallen one
  return {
    haloTint: [lerp(1, .7, nightK), lerp(.6, .3, nightK), lerp(.25, .6, nightK)], bloom: lerp(.85, .8, nightK),
    sat: lerp(1.04, .95, nightK), tint: [lerp(1, .96, nightK), lerp(.99, .97, nightK), lerp(.97, 1.04, nightK)],
  };
}
