// Sound effects as events for the mixer (audio/mix.py reads window.EV via the library's events.mjs).
// { type, t, ... }: type names a recipe in audio/mix.py; d = duration, v = level (1 = nominal), p = pan (-1 left … 1 right).
// Beds (wind, river, birds, braziers…) also carry fi / fo: fade-in / fade-out seconds. Everything is timed from story.js:
// the moments in T, the shot spans in SHOTS. TREATMENT.md §7 (beat sheet) and §9 (sound design table).
import { T } from './story.js';
import { SHOTS, DUR } from './story.js';
import { KIRA, KIRA_C } from './shots/order.js';
export function sfxEvents() {
  const ev = [];
  const add = (type, t, o = {}) => ev.push({ type, t: +t.toFixed(3), ...o });
  const span = name => { const s = SHOTS.find(x => x[2] === name); return [s[0], s[1]]; };
  const bed = (type, t0, t1, o = {}) => add(type, t0, { d: +(t1 - t0).toFixed(3), ...o });
  const [, gateEnd] = span('gate'), [orderIn] = span('order'), [kingIn] = span('king');
  const [streetIn] = span('shutters'), [, swordEnd] = span('sword'), [ruinsIn] = span('ruins');
  const [agesIn, agesEnd] = span('ages'), [awakeIn] = span('awaken');

  // —— T01–T03 Dawn: warm wind, sparse birdsong, a river; far bells, wings, banners ——
  bed('wind_warm', 0.0, gateEnd + 0.6, { fi: 1.4, fo: 1.0 });
  bed('river', span('dawn')[0], span('dawn')[1], { fi: 1.5, fo: 0.5, v: 0.8 });
  bed('birds', 2.0, gateEnd - 0.4, { fi: 0.5, fo: 1.0 });
  add('bell_far', 1.2, { n: 'G3', v: 1.0, p: -0.25 });           // a far bell in the black, before anything
  add('wings', T.slit + 2.8, { d: 1.8, p0: 0.95, p1: 0.45 });    // the flock crosses the dawn sky, right to left
  add('banner', span('gate')[0] + 0.15, { d: 2.6, p: -0.35 });
  add('bell_far', T.title1, { n: 'G4', v: 0.62, p: 0.3 });        // the city's bells under AURELHEIM: G–E–C (the G
                                                                   // strikes with the title, clear of the word's onset),
  add('banner', T.title1 + 1.1, { d: 1.6, p: 0.4, v: 0.7 });
  add('bell_far', T.title1 + 1.75, { n: 'E4', v: 0.55, p: -0.2 });
  add('bell_far', T.title1 + 3.1, { n: 'C4', v: 0.5, p: 0.15 });   // ringing on over the Order (L-cut)

  // —— T04–T05 Order: parade-ground air; armour, pennants, a child's steps, the lantern ——
  bed('air_open', orderIn - 0.3, kingIn + 0.2, { fi: 0.8, fo: 0.6 });
  add('pennant', orderIn + 0.3, { d: 2.0, p: 0.35 });
  add('pennant', orderIn + 3.0, { d: 1.6, p: -0.4, v: 0.8 });
  add('pennant', orderIn + 4.6, { d: 1.4, p: 0.2, v: 0.7 });
  // armour on the band's glints (order.js KIRA), far right → near left, softest far, the captain's last and fullest
  // (KIRA_C ≈ 16.56, on the horn's G4); pans from the helms' screen x: the rank recedes from the near left to the right
  [[KIRA[7], 0.38, 0.36], [KIRA[4], 0.45, 0.16], [KIRA[2], 0.5, -0.1], [KIRA_C, 0.65, -0.36]]
    .forEach(([t, v, p]) => add('armour', t, { v, p }));
  const [oathIn] = span('oath');
  add('steps_child', oathIn + 0.15, { v: 0.55, p: 0.25 });        // the child's last step: heel down at 17.75 (oath.js settleAt)
  add('lantern_creak', oathIn + 1.3, { v: 0.6, p: 0.1 });
  add('lantern_creak', oathIn + 3.0, { v: 0.45, p: 0.12 });
  add('gauntlet', T.handOpen, { v: 0.8, p: 0.05 });              // the gauntlet opens for the blossom (3 drawings)
  add('gauntlet', T.handOpen + 0.525, { v: 0.4, p: 0.05 });      // …and closes round the sprig the child let go (22.125)

  // —— T06–T07 Crown: footsteps on stone (J-cut), open court air, braziers, courtiers; a glass shimmer ——
  [0, 0.45, 0.9, 1.35, 1.8].forEach((dt, i) => add('step_stone', kingIn - 1.0 + dt, { v: 0.6 + 0.08 * i, p: -0.15 + 0.06 * i }));
  bed('court_air', kingIn - 0.4, T.eyeCut, { fi: 0.6, fo: 0.25 });
  bed('braziers', kingIn, T.eyeCut, { fi: 0.4, fo: 0.25, p: 0.35 });
  add('rustle', kingIn + 0.6, { d: 1.4, v: 0.7 });
  add('rustle', kingIn + 3.2, { d: 1.2, v: 0.55 });
  add('glass_shimmer', T.glint - 0.30, { d: 1.5 });               // the crimson glint flares in the eye (its swell
                                                                   // peaks .42 s in: on the glint's brightest frame)

  // —— T08–T10 Waning: empty-street wind; shutters ×3, a candle, boots in lockstep, a sword drawn ——
  bed('wind_street', streetIn, T.silence, { fi: 0.3, fo: 0.06 });  // cut with the music into the silence
  // far → near, as the picture closes them: each slam panned to its window's screen x (x / 960 − 1: L1-1-0 at x 558,
  // L0-1-2 at 440, R0-1-2 at 1716) and pushed down the street by its distance (dist: mix.py's lowpass, level, reverb)
  T.shutters.forEach((t, i) => add('shutter', t, { v: [0.8, 0.9, 1.0][i], p: [-0.42, -0.54, 0.79][i], dist: [0.5, 0.35, 0.2][i] }));
  add('candle_snuff', T.candle, { v: 0.8, p: 0.81 });             // the candle's flame, below the last shutter (x 1740)
  const [marchIn, marchEnd] = span('march');
  for (let t = marchIn, k = 0; t < marchEnd - 0.01; t += 0.5, k++) add('boots', t, { v: 0.55 + 0.4 * k / 9 });   // lockstep, a step every 0.5 s
  add('sword_draw', T.draw1, { v: 0.8, p: -0.25, ring: 0.5, dd: 0.26 });   // a quick draw: the ring as the blade
                                                                   // clears on the third drawing (44.667)

  // —— T11–T12: wind under the string pickup in mix.py, a heartbeat, then the court at night ——
  bed('wind_faint', T.silence, T.heart1 + 1.0, { fi: 0.05, fo: 0.8 });
  add('heartbeat', T.heart1, { v: 1.0 });                        // the pulse under the fading cello
  bed('torches', T.heart1 + 0.4, swordEnd, { fi: 1.2, fo: 0.2, p: -0.3 });
  add('armour_turn', T.rise, { d: 1.0, v: 1.0 });                // the kneeling knights rise and turn
  add('sword_draw', T.draw2, { v: 1.0, p: 0.1, ring: 1.0 });     // the captain's draw rings
  // each blow is a corrupted brother's blade swung in from beyond the frame (sword.js: two drawings, from 4 frames before
  // the impact frame), from the upper right, then the upper left, to the same point right of centre
  add('swing', T.clash1 - 4 / 24, { d: 4 / 24, v: 0.9, p0: 0.7, p1: 0.18 });
  add('swing', T.clash2 - 4 / 24, { d: 4 / 24, v: 0.9, p0: -0.5, p1: 0.2 });
  add('clash', T.clash1, { v: 1.0, p: 0.18 });                  // both blows meet at the same point, right of centre
  add('clash', T.clash2, { v: 1.0, p: 0.2 });

  // —— T13–T14 Fall: a blade ring, a dark resonance, a blade snapping, a body falling, far thunder, the lantern rolling ——
  add('blade_ring', span('fall')[0], { v: 1.0 });               // (a) the golden blade raised into the white-gold blaze
  add('dark_resonance', T.fragB, { d: T.fragC - T.fragB + 0.3 });
  add('glass_shimmer', 60 + 11 / 24 + 4 / 24 - 0.42, { d: 0.8, v: 0.6 });   // (b′) the king's eyes in the dark (fall.js
                                                                   // EY.t, frame 1451): the T07 glint's sound, its swell
                                                                   // peaking on the eye's glint (frames 2–6, ≈ 60.62)
  add('blade_snap', T.fragC, { v: 1.0 });
  add('body_fall', T.fragD, { v: 0.9 });
  add('thunder_far', T.climax + 0.05, { v: 0.8 });
  add('lantern_roll', T.fragE, { d: Math.min(1.0, T.hardSilence - T.fragE - 0.02), v: 0.8 });
  // hardSilence → +0.8 s: digital zero (mix.py); then line 14 alone

  // —— T15–T16 Ages: cold wind (J-cut), a crow, cloth tearing, dust, time rushing, stone settling ——
  bed('wind_cold', ruinsIn - 0.8, agesEnd, { fi: 0.8, fo: 1.6 });
  add('cloth_tear', T.bannerTorn, { v: 0.8 });
  add('dust', T.bannerTorn + 0.25, { d: 1.4, v: 0.45 });
  add('crow', T.bannerTorn + 1.3, { v: 0.5, p: 0.55 });
  add('dust', T.throneBroken, { d: 1.8, v: 0.6 });
  bed('time_rush', agesIn, T.agesRise + 0.6, { fi: 0.5, fo: 0.8 });
  [[T.agesSun, 0.5], [T.agesSun + 1.0, 0.55], [T.agesSink, 1.0], [T.agesSink + 0.8, 0.6], [T.agesSink + 1.6, 0.55], [T.agesRise, 0.8], [T.agesRise + 1.0, 0.45]]
    .forEach(([t, v], i) => add('stone_settle', t, { v, p: [-0.3, 0.3, 0, -0.2, 0.25, 0.05, -0.1][i] }));
  add('crow', T.agesSink + 1.4, { v: 0.32, p: -0.6 });

  // —— T17 Awakening: night wind in grass, leaves; heartbeats, a breath, armour shifting, the ember ——
  bed('wind_grass', awakeIn - 0.6, DUR - 1.6, { fi: 1.5, fo: 1.8 });
  [1.4, 3.8, 8.0, 10.2].forEach((dt, i) => add('leaves', awakeIn + dt, { v: [0.5, 0.4, 0.45, 0.35][i], p: [0.5, -0.4, 0.3, -0.2][i] }));
  add('heartbeat', T.heart2, { v: 0.75 });
  add('heartbeat', T.heart3, { v: 0.9 });
  add('armour_shift', T.handMove, { v: 0.6, p: -0.05 });         // the gauntlet closes in the grass
  add('breath', T.heart3 + 0.35, { v: 0.5 });
  add('ember', T.ember, { v: 0.8, p: 0.08 });                    // the lantern's ember rises
  bed('wind_game', DUR - 3.0, DUR, { fi: 1.4, fo: 0.25 });       // the game's own wind (lowpass 380 Hz) takes over
  return ev;
}
