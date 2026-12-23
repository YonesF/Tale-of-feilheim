/**
 * The Hollow Crypt's far wall (T-170): one wall 288 columns long, composed region by region, so no stretch of it is
 * seen twice. Its columns are the area's own (src/game/world/crypt.ts): the ceilings, pits and torches it is drawn
 * around are where the level has them. Where an opening shows nothing, the wall is cut through and the game draws the
 * deep behind it (`cryptDeep`) at a slower pace, or the moon over the cloister.
 */
import { fbm, hex, mix, Pixmap, rng, type Color } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, grainOf, headOf, inside, lancet, limb, mould, turned, type Ramp } from './carve.ts';
import { banner, bay, bedrock, boneWall, candles, chain, flameAt, frieze, grille, knight, knuckle, longBone, moss, mourner, niche, pier, roots, seal, skull, stalls, streaks, tomb, traceried, web } from './ornament.ts';
import { BONE, EMBERGLASS, GOLD, IRON, STONE } from './ramps.ts';

const T = 16;
export const CRYPT_COLS = 288;
export const CRYPT_H = 14 * T;
const FLOOR = 12 * T;
const px = (col: number) => col * T;

/** Torch columns and rows of the level, whose light is worked into the stone. */
const TORCHES: ReadonlyArray<readonly [number, number]> = [
  [2, 9], [17, 9], [25, 8], [39, 9], [64, 7], [106, 9], [116, 7], [129, 7], [142, 8], [157, 7], [175, 7], [185, 8], [198, 7], [216, 8], [225, 9], [237, 9], [241, 8], [250, 8], [260, 8], [269, 8], [274, 10], [282, 10],
];

export interface Mural {
  img: Pixmap;
  /** Every wick, for the flames the game lights on them. */
  candles: Array<[number, number]>;
  /** Openings that let light in: where, and which light (0 the moon's, 1 the ember glass's, 2 gold). */
  beams: Array<[number, number, number]>;
}

export function cryptMural(): Mural {
  const W = CRYPT_COLS * T;
  const c = new Carving(W, CRYPT_H, 61);
  const lights: Array<[number, number]> = [];
  const beams: Mural['beams'] = [];
  const rand = rng(4242);
  const wall = (r: Ramp, a: number, b: number, seed: number, y0 = 0, y1 = CRYPT_H, z = 0, worn = 0.3) => ashlar(c, r, a, y0, b - a, y1 - y0, { seed, z, worn, high: [9, 14], long: [15, 30] });

  // ── A · The Sanctuary of the First Flame ────────────────────────────────────────────────────────────────────────
  {
    const s = STONE.crypt;
    wall(s, 0, px(19), 11);
    // The stair's portal.
    niche(c, s, px(3) + 8, FLOOR, 17, 132, 0, { deep: 7, k: 1.25, sill: false, gable: true, t: -0.3 });
    frieze(c, s, 78, 112, 150, 0.4, 21);
    pier(c, s, 28, 48, FLOOR, 4, { half: 6 });
    // The apse over the shrine: a great blind arch, the seal in it, two mourners who never left.
    const cx = px(12) + 8;
    bay(c, s, 112, 284, 142, 1, { k: 0.86, width: 11 });
    niche(c, s, cx, FLOOR, 30, 112, 1, { deep: 7, k: 1.12, sill: false });
    seal(c, s, cx, 108, 23, -3.6, { flame: GOLD, t: 0.03 });
    for (const d of [-1, 1]) {
      niche(c, s, cx + d * 60, 170, 13, 128, 1, { deep: 7, gable: false });
      mourner(c, s, cx + d * 60, 169, 43, -4, { turn: -d, t: 0.05 });
    }
    turned(c, s, cx, 176, [[2, 27, 3], [2, 25, 1.4]], 0, { flat: true, t: 0.05 });
    lights.push(...candles(c, cx - 24, 176, 4, 2, rand), ...candles(c, cx + 10, 176, 4, 2, rand));
    pier(c, s, 112, 48, FLOOR, 4);
    pier(c, s, 284, 48, FLOOR, 4);
    web(c, 122, 60, 17, 1, 6);
    streaks(c, 20, 110, 50, FLOOR, 7, 5);
  }

  // ── B · The Bone Corridor ───────────────────────────────────────────────────────────────────────────────────────
  {
    const s = STONE.crypt;
    const a = px(19);
    const b = px(47);
    wall(s, a, b, 12);
    const bays: Array<[number, number, string]> = [[300, 408, 'cross'], [408, 492, 'loculi'], [492, 572, 'tomb'], [572, 632, 'low'], [632, 692, 'low'], [692, 762, 'ring']];
    for (const [x0, x1, kind] of bays) {
      const cx = (x0 + x1) / 2;
      const spring = kind === 'low' ? 158 : 104;
      const half = (x1 - x0) / 2 - 15;
      bay(c, s, x0 + 5, x1 - 5, kind === 'low' ? 176 : 118, 1, { k: 1.02 });
      if (kind === 'cross' || kind === 'ring') {
        const sd = lancet(cx, spring, half, FLOOR - 12, 1.02);
        const top = spring - headOf(half, 1.02);
        const keep = new Set<number>();
        inside(sd, [cx - half, top, cx + half, FLOOR - 12], (x, y) => keep.add(y * W + x));
        // The bones are laid first over the whole panel, then the arch's own stones over what falls outside it.
        const under = new Carving(Math.ceil(half * 2) + 2, FLOOR - 12 - Math.floor(top), 7);
        boneWall(under, 0, 0, under.w, under.h, -2, kind === 'cross' ? 31 : 37, kind as 'cross' | 'ring', 0.1);
        for (let y = 0; y < under.h; y++) for (let x = 0; x < under.w; x++) {
          const X = Math.floor(cx - half) + x;
          const Y = Math.floor(top) + y;
          if (!keep.has(Y * W + X)) continue;
          const i = y * under.w + x;
          c.put(X, Y, BONE, under.z[i] - 2, under.t[i]);
        }
        mould(c, s, sd, [cx - half, top, cx + half, FLOOR - 12], [{ from: 0, to: 2.2, z: 2, as: 'roll' }, { from: 2.2, to: 5, z: 1.2, as: 'flat' }], { stones: 15, cx, cy: spring, base: FLOOR - 13 });
        turned(c, s, cx, FLOOR - 12, [[2, half + 6, 3], [10, half + 4, 1.6]], 0, { flat: true, t: 0.03 });
      } else if (kind === 'loculi') {
        // Shelves cut for the sleeping: some hold them still.
        for (let k = 0; k < 4; k++) {
          const y = 84 + k * 26;
          for (const d of [-1, 1]) {
            const x = d < 0 ? x0 + 16 : cx + 3;
            const w = (x1 - x0) / 2 - 19;
            for (let j = 0; j < 18; j++) for (let i = 0; i < w; i++) c.put(x + i, y + j, s, -7 + (j < 3 ? -1 : 0), -0.2 - (j < 5 ? 0.08 : 0));
            turned(c, s, x + w / 2 - 0.5, y + 18, [[2, w / 2 + 2, 2.6], [1, w / 2, 0.8]], 0, { flat: true, t: 0.06 });
            for (let i = -1; i <= w; i++) { c.put(x + i, y - 1, s, 1.4, 0.03); }
            const what = (k * 2 + (d > 0 ? 1 : 0)) % 5;
            if (what === 0 || what === 3) { skull(c, x + 2, y + 10, -2, rand, 0.05); longBone(c, x + 11, y + 14, w - 14, -2, 0.1); longBone(c, x + 12, y + 11, w - 17, -3, 0.2); }
            else if (what === 1) { for (let i = 0; i < 3; i++) skull(c, x + 1 + i * 8, y + 10, -2, rand, 0.08); }
            else if (what === 2) lights.push(...candles(c, x + 4, y + 18, 3, -2, rand));
          }
        }
      } else if (kind === 'tomb') {
        niche(c, s, cx, FLOOR - 1, 28, 122, 0, { deep: 8, k: 1.15, sill: false });
        tomb(c, s, cx, FLOOR - 1, 46, -4, { t: 0.06 });
        flameAt(c, GOLD, cx, 124, 7, -5, -0.04);
      } else {
        // Under the crushing vault: skulls pressed into the mortar.
        for (let x = x0 + 14; x < x1 - 16; x += 9) skull(c, x, 134 + ((x * 7) % 5), 0.5, rand, 0.12);
        for (let x = x0 + 12; x < x1 - 14; x += 5) knuckle(c, x, 145 + ((x * 3) % 3), 0.4, rand, 0.22);
      }
    }
    for (const x of [408, 492, 572, 632, 692]) pier(c, s, x, x > 560 && x < 672 ? 112 : 32, FLOOR, 4);
    pier(c, s, 308, 48, FLOOR, 4, { half: 6 });
    web(c, 502, 46, 20, 1, 6);
    web(c, 682, 46, 18, -1, 6);
    streaks(c, a, b, 32, FLOOR, 16, 6);
  }

  // ── C · The Trial of Steps: the wall opens on the deep ───────────────────────────────────────────────────────────
  {
    const s = STONE.crypt;
    const a = px(47);
    const b = px(75);
    wall(s, a, b, 13);
    for (const [x0, x1] of [[760, 896], [896, 1032], [1032, 1196]] as const) {
      const cx = (x0 + x1) / 2;
      bay(c, s, x0 + 5, x1 - 5, 112, 1, { k: 0.98, width: 10 });
      const half = 47;
      const sd = lancet(cx, 116, half, CRYPT_H + 20, 1.02);
      const top = 116 - headOf(half, 1.02);
      inside(sd, [cx - half, top, cx + half, CRYPT_H - 1], (x, y) => c.hole(x, y));
      mould(c, s, sd, [cx - half, top, cx + half, CRYPT_H + 20], [{ from: 0, to: 2.4, z: 2.4, as: 'roll' }, { from: 2.4, to: 4, z: 0, as: 'flat', t: -0.12 }, { from: 4, to: 8.5, z: 1.8, as: 'flat' }], { stones: 19, cx, cy: 116 });
      // A slender column carries a pair of lights in each.
      if (x0 !== 896) {
        for (let y = 98; y < CRYPT_H; y++) for (let x = -3; x <= 3; x++) c.put(cx + x, y, s, 1 + Math.sqrt(9.5 - x * x) + c.rough(cx + x, y, 5) * 0.5, 0);
        turned(c, s, cx, 92, [[2, 7, 2], [5, 5, 1], [2, 4, 1.4]], 1, { flat: true, t: 0.03 });
        for (const d of [-1, 1]) {
          const q = lancet(cx + d * half / 2, 94, half / 2 - 1.4, 95, 1.2);
          mould(c, s, q, [cx + d * half / 2 - half / 2, 70, cx + d * half / 2 + half / 2, 94], [{ from: 0, to: 2.6, z: 1.8, as: 'roll' }], { base: 93 });
        }
      }
    }
    for (const x of [760, 896, 1032, 1196]) pier(c, s, x, 32, CRYPT_H + 2, 4.5, { half: 8 });
    streaks(c, a, b, 32, CRYPT_H, 14, 7);
    roots(c, STONE.pit, 846, 30, 60, 5, 9, 2);
    roots(c, STONE.pit, 1100, 30, 44, 5, 12, 1.8);
  }

  // ── D · The Broken Cloister: an arcade under the moon ────────────────────────────────────────────────────────────
  {
    const s = STONE.moon;
    const a = px(75);
    const b = px(104);
    wall(s, a, b, 14, 0, CRYPT_H, 0, 0.55);
    const w = 76;
    for (let k = 0; k < 5; k++) {
      const cx = a + 60 + k * w + 38;
      if (k < 5) {
        const half = 27;
        const sd = lancet(cx, 112, half, 160, 1.08);
        const top = 112 - headOf(half, 1.08);
        if (k === 2) {
          // One arch has lost its tracery altogether: the garden's statue stands against the sky there.
          inside(sd, [cx - half, top, cx + half, 160], (x, y) => c.hole(x, y));
          mould(c, s, sd, [cx - half, top, cx + half, 160], [{ from: 0, to: 2.2, z: 2, as: 'roll' }, { from: 2.2, to: 6.5, z: 1.4, as: 'flat' }], { stones: 17, cx, cy: 112, base: 159 });
        } else {
          traceried(c, s, cx, 160, half, 112, 1, { k: 1.08, broken: k === 0 ? 0.3 : k === 3 ? 0.42 : 0.24, seed: k + 3 });
        }
        turned(c, s, cx, 160, [[2, half + 9, 3.4], [2, half + 7, 1.6]], 0, { flat: true, t: 0.06 });
        beams.push([cx, 100, 0]);
      }
      // The garden wall's panels.
      for (const d of [-1, 0, 1]) {
        const q = lancet(cx + d * 18, 174, 6.5, 187, 1.2);
        inside(q, [cx + d * 18 - 7, 165, cx + d * 18 + 7, 187], (x, y) => c.put(x, y, s, -1.6, -0.1));
      }
    }
    for (let k = 0; k <= 5; k++) pier(c, s, a + 60 + k * w, k === 1 || k === 4 ? 74 : 62, FLOOR, 4, { half: 6, seed: k + 60 });
    // What is left of the wall's top, stone by stone.
    const x0 = px(77);
    const x1 = px(102);
    const n = grainOf(77);
    let step = 0;
    for (let x = x0; x < x1; x++) {
      if ((x - x0) % 11 === 0 || x === x0) step = 30 + fbm(n, (x - x0) / 62, 3, 3) * 62 - 6;
      const near = Math.min(x - x0, x1 - x);
      const cut = Math.round(step - Math.max(0, 40 - near) * 1.1 + (fbm(n, x / 3, 9, 1) - 0.5) * 3);
      for (let y = 0; y < cut; y++) c.hole(x, y);
      c.nudge(x, cut, 0.6, 0.2);
      c.nudge(x, cut + 1, 0.2, 0.08);
    }
    moss(c, x0 - 20, x1 + 10, 60, FLOOR, 0.2);
    streaks(c, a, b, 60, FLOOR, 16, 8);
  }

  // ── E · The Cinder Nave: the censers never cooled ────────────────────────────────────────────────────────────────
  {
    const s = STONE.cinder;
    const a = px(104);
    const b = px(144);
    wall(s, a, b, 15);
    const w = 104;
    for (let k = 0; k < 6; k++) {
      // The piers stand where the level hangs its torches.
      const x0 = a - 8 + k * w;
      const cx = x0 + w / 2;
      const low = cx < px(110);
      bay(c, s, x0 + 5, x0 + w - 5, 104, 1, { k: 0.98 });
      if (!low) {
        beams.push([cx, 96, 1]);
        const glow = (x: number, y: number) => 0.16 - Math.hypot((x - cx) / 30, (y - 96) / 60) * 0.34;
        if (k % 3 === 1) {
          // The great window: the First Flame in glass.
          traceried(c, s, cx, 146, 27, 98, 0, { k: 1.12, glass: EMBERGLASS, glow, seed: 9, lights: 3 });
        } else traceried(c, s, cx, 146, 17, 88, 0, { k: 1.5, glass: EMBERGLASS, glow, seed: k + 20 });
      } else niche(c, s, cx - 4, 164, 13, 138, 0, { deep: 5, k: 1.2 });
      if (k % 2 === 0 || low) stalls(c, x0 + 14, x0 + w - 13, FLOOR, 38, 0.4, k + 3);
      else {
        frieze(c, s, x0 + 13, x0 + w - 12, 156, 0.6, k + 40, 0.03);
        for (let i = 0; i < 6; i++) { const ax = x0 + 20 + i * 13; const q = lancet(ax, 175, 4.4, 189, 1.3); inside(q, [ax - 5, 168, ax + 5, 189], (x, y) => c.put(x, y, s, -2.4, -0.16)); }
        lights.push(...candles(c, cx - 12, 156, 5, 2, rand));
      }
    }
    for (let k = 1; k <= 6; k++) pier(c, s, a - 8 + k * w, 32, FLOOR, 4.4, { seed: k + 90 });
    // Censers on long chains.
    for (const x of [a - 8 + w * 2.5, a - 8 + w * 4.5]) for (const d of [-1, 1]) {
      const X = Math.round(x + d * 36);
      chain(c, X, 32, 74, 4);
      egg(c, IRON, X, 79, 4.4, 4.6, 5, 1, 0.05);
      for (let i = -3; i <= 3; i += 2) c.put(X + i, 80, EMBERGLASS, 9, 0.34);
      turned(c, IRON, X, 73, [[2, 2, 1], [1, 3.4, 1]], 6, { t: 0.06 });
      lights.push([X, 80]);
    }
    streaks(c, a, b, 32, FLOOR, 12, 9, 0.12);
  }

  // ── F · The Charnel Pit: cut from the rock, and never finished ───────────────────────────────────────────────────
  {
    const s = STONE.pit;
    const a = px(144);
    const b = px(184);
    ashlar(c, s, a, 0, b - a, CRYPT_H, { seed: 16, high: [12, 20], long: [18, 42], uneven: 1.6, worn: 0.7 });
    // The rock comes through where the masons stopped.
    const beds = bedrock(c, b - a, CRYPT_H, 74, 163);
    for (let y = 0; y < CRYPT_H; y++) for (let x = a; x < b; x++) {
      const n = c.rough(x, y, 44, 2) + (y - 96) / 420;
      if (n > 0.06) { const [z, t] = beds(x - a, y); c.put(x, y, s, z + Math.min(1, (n - 0.06) * 14) * 1.6 - 1.4, t - (n < 0.085 ? 0.16 : 0)); }
    }
    for (const [x, w, y, h, kind] of [[2340, 60, 74, 78, 'grate'], [2436, 68, 62, 100, 'bones'], [2542, 56, 66, 64, 'grate'], [2632, 66, 58, 104, 'maw'], [2727, 64, 70, 80, 'bones'], [2826, 54, 82, 60, 'grate']] as const) {
      const cx = x + w / 2;
      if (kind === 'grate') {
        grille(c, x, y, w, h, 0, { bent: 0.35, seed: x });
        const sd = (px0: number, y0: number) => Math.max(Math.abs(px0 - cx) - w / 2, Math.abs(y0 - y - h / 2) - h / 2);
        mould(c, s, sd, [x, y, x + w, y + h], [{ from: 0, to: 2, z: 2.6, as: 'roll' }, { from: 2, to: 7, z: 1.8, as: 'flat' }], { stones: 14, cx, cy: y + h / 2 });
      } else if (kind === 'bones') {
        // A pour of bones out of a broken arch.
        niche(c, s, cx, y + h, w / 2, y + 36, 0, { deep: 9, k: 1.05, t: -0.24 });
        for (let k = 0; k < 170; k++) {
          const v = Math.sqrt(rand());
          const X = cx + (rand() - 0.5) * w * v * 1.02;
          const Y = y + 34 + v * (h - 38);
          if (rand() < 0.4) skull(c, X - 3, Y - 6, -3 + v * 3, rand, 0.1);
          else if (rand() < 0.4) longBone(c, Math.round(X - 6), Math.round(Y - 2), 9 + Math.floor(rand() * 7), -3 + v * 3, 0.14);
          else knuckle(c, X, Y - 3, -3 + v * 3, rand, 0.16);
        }
      } else {
        // A mouth cut into the rock, with iron teeth: the pit's old hoist.
        const sd = lancet(cx, y + 44, w / 2, y + h, 0.86);
        const top = y + 44 - headOf(w / 2, 0.86);
        inside(sd, [x, top, x + w, y + h], (X, Y) => c.hole(X, Y));
        mould(c, s, sd, [x, top, x + w, y + h], [{ from: 0, to: 3, z: 3, as: 'roll' }, { from: 3, to: 9, z: 2, as: 'flat' }], { stones: 21, cx, cy: y + 44 });
        for (let i = -3; i <= 3; i++) limb(c, IRON, cx + i * 10, top + 3 + Math.abs(i) * 3, 1.8, cx + i * 10, top + 22 + Math.abs(i) * 2, 0.5, 4, { t: 0.05 });
        chain(c, cx, Math.round(top), y + 74, 5);
        limb(c, IRON, cx, y + 74, 1.3, cx + 4, y + 82, 1.2, 5);
        limb(c, IRON, cx + 4, y + 82, 1.2, cx - 1, y + 85, 0.7, 5);
      }
    }
    for (const x of [2318, 2418, 2520, 2616, 2712, 2808, 2904]) {
      // Buttresses of raw stone, iron-banded.
      for (let y = 32; y < CRYPT_H; y++) { const half = 7 + Math.max(0, y - 150) * 0.07 + Math.max(0, 58 - y) * 0.14; for (let X = Math.ceil(x - half); X <= x + half; X++) c.over(X, y, s, 3.4 + (1 - ((X - x) / half) ** 2) * 3 + c.rough(X, y, 9, 3) * 3.4, c.rough(X, y, 20) * 0.14); }
      for (const y of [86, 148]) for (let X = x - 9; X <= x + 9; X++) for (let j = 0; j < 4; j++) c.over(X, y + j, IRON, 9 - (j === 3 ? 1.4 : 0) - ((X - x) / 9) ** 2 * 2, 0.02 + ((X - x) % 6 === 0 && j === 1 ? 0.26 : 0));
    }
    streaks(c, a, b, 32, CRYPT_H, 30, 10, 0.12);
    roots(c, STONE.pit, 2500, 30, 70, 7, 21, 2.4);
    roots(c, STONE.pit, 2826, 30, 50, 7, 22, 2);
  }

  // ── G · The Hall of the Oathbound: the sworn, each in his place ──────────────────────────────────────────────────
  {
    const s = STONE.oath;
    const a = px(184);
    const b = px(224);
    wall(s, a, b, 17, 0, CRYPT_H, 0, 0.18);
    const stand = [2968, 3080, 3176, 3272, 3368, 3464, 3560];
    for (let k = 0; k < stand.length - 1; k++) {
      const cx = (stand[k] + stand[k + 1]) / 2;
      const low = cx < px(190) || cx > px(218);
      if (!low) bay(c, s, stand[k] + 5, stand[k + 1] - 5, 98, 1, { k: 1 });
      niche(c, s, cx, 178, 18, low ? 122 : 106, 1, { deep: 8, k: 1.35, gable: !low });
      knight(c, s, cx, 177, low ? 60 : 70, -4, { headless: k === 3, t: 0.07 });
      turned(c, s, cx, 176, [[2, 16, 3], [1, 15, 1]], -3, { flat: true, t: 0.04 });
      if (k !== 3) lights.push(...candles(c, cx - 15, 178, 2, 3, rand), ...candles(c, cx + 10, 178, 2, 3, rand));
    }
    stand.forEach((x, k) => pier(c, s, x, x < px(190) || x > px(218) ? 80 : 32, FLOOR, 4.4, { seed: k + 130, half: 8 }));
    // Their colours still hang from the piers that carry no torch.
    for (const k of [1, 3, 4]) banner(c, stand[k] - 8, 70, 17, 62, 13, { seed: k + 5, torn: 0.35 + (k % 3) * 0.3, device: k % 2 ? 'sword' : 'flame' });
    frieze(c, s, a + 6, b, 180, 0.6, 61, 0.02);
    streaks(c, a, b, 40, FLOOR, 8, 11, 0.07);
  }

  // ── H · The Last Sanctuary: low, warm, a hundred candles ─────────────────────────────────────────────────────────
  {
    const s = STONE.crypt;
    const a = px(224);
    const b = px(239);
    wall(s, a, b, 18);
    for (const [x0, x1] of [[3608, 3672], [3672, 3736], [3736, 3800]] as const) {
      const cx = (x0 + x1) / 2;
      bay(c, s, x0 + 5, x1 - 5, 138, 1, { k: 0.84, width: 8 });
      niche(c, s, cx, 172, 20, 134, 0, { deep: 7, k: 0.98 });
      if (x0 === 3672) seal(c, s, cx, 140, 16, -4, { flame: GOLD, t: 0.05, rays: 12 });
      else mourner(c, s, cx, 171, 44, -4, { turn: x0 < 3672 ? 1 : -1, t: 0.05 });
      for (const q of [cx - 21, cx + 13]) lights.push(...candles(c, Math.round(q), 172, 2, 3, rand));
      // A step of candles under each.
      turned(c, s, cx, 180, [[2, 25, 4], [10, 24, 2.6]], 0, { flat: true, t: 0.03 });
      lights.push(...candles(c, Math.round(cx - 22), 180, 4, 4, rand), ...candles(c, Math.round(cx + 7), 180, 4, 4, rand));
    }
    for (const x of [3608, 3672, 3736, 3800]) pier(c, s, x, 96, FLOOR, 4.4, { half: 7 });
  }

  // ── I · The Guardian's Chamber ──────────────────────────────────────────────────────────────────────────────────
  {
    const s = STONE.vow;
    const a = px(239);
    const b = px(272);
    wall(s, a, b, 19, 0, CRYPT_H, 0, 0.24);
    const cx = (a + b) / 2;
    // The wheel: the Order's oath, as wide as a house, still warm at its heart.
    bay(c, s, cx - 80, cx + 80, 126, 1.4, { k: 0.9, width: 13 });
    seal(c, s, cx, 104, 58, -1, { flame: GOLD, rays: 24, t: 0.02 });
    for (let k = 0; k < 24; k++) { const q = (k / 24) * Math.PI * 2; egg(c, GOLD, cx + Math.cos(q) * 49.7, 104 + Math.sin(q) * 49.7, 1.7, 1.7, 1.4, 1, -0.02); }
    // Two who swore it, grown into the wall on either side.
    for (const d of [-1, 1]) {
      const x = cx + d * 152;
      niche(c, s, x, FLOOR - 6, 36, 96, 1, { deep: 10, k: 1.12, sill: false });
      knight(c, s, x, FLOOR - 6, 124, -5, { t: 0.05, headless: d > 0 });
      turned(c, s, x, FLOOR - 7, [[2, 42, 3], [6, 40, 2]], 0, { flat: true, t: 0.03 });
      banner(c, Math.round(cx + d * 205) - 9, 58, 18, 84, 3, { seed: d + 8, torn: 0.8, device: 'eye' });
    }
    frieze(c, s, cx - 72, cx + 73, 172, 0.8, 71, 0.04);
    for (const d of [-1, 1]) for (const x of [cx + d * 80, cx + d * 224]) pier(c, s, x, 32, FLOOR, 5, { half: 9 });
    for (const d of [-1, 1]) lights.push(...candles(c, Math.round(cx + d * 54 - 8), 172, 4, 3, rand));
    streaks(c, a, b, 32, FLOOR, 14, 12, 0.08);
  }

  // ── J · The Reliquary: what they were keeping ───────────────────────────────────────────────────────────────────
  {
    const s = STONE.vow;
    const a = px(272);
    wall(s, a, W, 20);
    for (const [p, q] of [[4392, 4456], [4456, 4520], [4520, 4602]] as const) {
      const cx = (p + q) / 2;
      bay(c, s, p + 4, q - 4, 128, 1, { k: 0.92, width: 7 });
      niche(c, s, cx, 182, 21, 128, 0.6, { deep: 8, k: 0.95 });
      for (const y of [142, 162, 181]) {
        turned(c, GOLD, cx, y, [[1, 20, 0.6], [1, 19, -0.6]], -3, { flat: true, t: -0.02 });
        for (let i = 0; i < 4; i++) {
          const X = cx - 15 + i * 10;
          const k = Math.floor(rand() * 5);
          if (k === 0) { skull(c, X - 2, y - 8, -2, rand, -0.04); for (let q = -2; q <= 4; q++) c.put(X + q, y - 9 - (q % 2 ? 1 : 0), GOLD, 0, 0.18); }
          else if (k === 1) { turned(c, GOLD, X, y - 9, [[1, 0.6], [2, 2.6], [1, 1.2], [3, 3.6], [2, 2.6]], -3, { t: 0.05 }); }
          else if (k === 2) { for (let j = 0; j < 6; j++) for (let q = -4; q <= 4; q++) c.put(X + q, y - 6 + j, GOLD, -2 + (j === 0 ? 1 : 0), j === 2 || Math.abs(q) === 4 ? -0.2 : 0.02); flameAt(c, GOLD, X, y - 1, 1.6, -1, 0.2); }
          else if (k === 3) lights.push(...candles(c, X - 2, y, 2, -2, rand));
          else { turned(c, IRON, X, y - 7, [[1, 1.6], [4, 3], [2, 2]], -3, { t: 0.04 }); }
        }
      }
    }
    frieze(c, s, a, 4392, 150, 0.6, 77, 0.03);
    for (const x of [4392, 4456, 4520, W - 6]) pier(c, s, x, 80, FLOOR, 4.4);
  }

  // The gloom under the vault, and the lamps' long work on the stone.
  const ceiling = (x: number) => { const k = Math.floor(x / T); return k < 19 ? 48 : k >= 35 && k <= 41 ? 112 : k >= 77 && k <= 101 ? 0 : k >= 104 && k <= 109 ? 112 : (k >= 184 && k <= 189) || (k >= 218 && k <= 223) ? 80 : k >= 224 && k <= 238 ? 96 : k >= 272 ? 80 : 32; };
  const fires: Array<[number, number, number, number]> = [
    ...TORCHES.map(([k, r]) => [px(k) + 8, px(r) - 14, 74, 0.95] as [number, number, number, number]),
    ...lights.map(([x, y]) => [x, y, 17, 0.42] as [number, number, number, number]),
    [px(12) + 8, 150, 88, 0.7],
    [px(255) + 8, 104, 74, 0.6],
    [px(280), 160, 120, 0.42],
  ];
  const cells = new Map<number, typeof fires>();
  for (const f of fires) for (let k = Math.floor((f[0] - f[2]) / 32); k <= Math.floor((f[0] + f[2]) / 32); k++) (cells.get(k) ?? cells.set(k, []).get(k)!).push(f);
  const img = c.lit({
    seed: 8,
    add: (x, y) => { const top = ceiling(x); const d = y - top; const moon = top === 0 ? 0.04 : 0; return moon - Math.max(0, 0.16 - Math.max(0, d) * 0.0036) - Math.max(0, y - (FLOOR - 9)) * 0.008; },
    warm: (x, y) => { let s = 0; for (const [a, b, r, k] of cells.get(Math.floor(x / 32)) ?? []) { const d = Math.hypot(x - a, y - b) / r; if (d < 1) s += k * (1 - d) ** 1.5; } return s; },
  });
  return { img, candles: lights.map(([x, y]) => [Math.round(x), Math.round(y)]), beams: beams.map(([x, y, k]) => [Math.round(x), Math.round(y), k]) };
}

/**
 * What lies behind the openings: the order's older halls going down, arch behind arch, each paler with the mist that
 * stands in them. Joins itself left to right.
 */
export const DEEP = { w: 640, h: 288 } as const;
export function cryptDeep(): Pixmap {
  const { w: W, h: H } = DEEP;
  const p = new Pixmap(W, H);
  const n = grainOf(99);
  const wrap = (x: number, y: number, s: number, o: number) => { const u = x / W; const a = fbm(n, x / s, y / s, o); const b = fbm(n, (x - W) / s, y / s, o); return a * (1 - u) + b * u; };
  const haze = ['0c0e18', '121624', '1a2033', '242c45', '303b59', '3e4c6e', '50628a', '6a80a6'].map((q) => hex(q));
  // Light stands in the depth like water: brightest low in the middle bays, torn by mist.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = 0.5 + Math.exp(-(((y - 178) / 82) ** 2)) * 4.6 + (wrap(x, y, 74, 3) - 0.5) * 3.4 + (wrap(x, y * 3, 40, 2) - 0.5) * 1.2;
    const k = Math.max(0, Math.min(haze.length - 1.001, v));
    const i = Math.floor(k);
    p.put(x, y, mix(haze[i], haze[i + 1], Math.round((k - i) * 4) / 4));
  }
  const veil = (src: Pixmap, fog: number, tint: string) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = src.get(x, y) as Color; if ((c & 255) === 0) continue; const low = Math.exp(-(((y - 190) / 70) ** 2)) * 0.3 + (wrap(x, y, 60, 2) - 0.5) * 0.3; p.set(x, y, mix(mix(c, hex(tint), fog), haze[4], Math.max(0, Math.min(0.6, Math.round(low * 10) / 10)))); } };
  const s = STONE.moon;
  // The far arcade, its windows full of that light, and kings between the windows as tall as houses.
  const far = new Carving(W, H, 601, true);
  for (let i = 0; i < 8; i++) {
    const cx = 40 + i * 80;
    const sd = lancet(cx, 116, 24, 400, 1.25);
    for (let y = 0; y < H; y++) for (let x = cx - 40; x < cx + 40; x++) if (sd(x, y) > 0) far.put(x, y, s, 0, -0.04);
    mould(far, s, sd, [cx - 24, 60, cx + 24, H - 1], [{ from: 0, to: 3, z: 1, as: 'roll', t: 0.04 }, { from: 3, to: 6, z: 0.6, as: 'flat' }], { stones: 19, cx, cy: 116, base: H });
    limb(far, s, cx, 84, 1.3, cx, H - 1, 1.3, 1);
    if (i % 3 === 1) knight(far, s, cx, 262, 128, 4, { headless: i === 4 });
    pier(far, s, cx + 40, 92, H + 20, 4, { half: 6, plain: true, seed: i });
  }
  veil(far.lit({ base: 0.36, gain: 0.4, seed: 2 }), 0.42, '2a3450');
  // Watch lights on the far galleries.
  const r = rng(5);
  for (let k = 0; k < 26; k++) { const x = Math.floor(r() * W), y = 96 + Math.floor(r() * 130); p.put(x, y, hex('f0b060')); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.put((x + i + W) % W, y + j, mix(p.get((x + i + W) % W, y + j), hex('c86a34'), 0.55)); }
  // The near piers: great clustered shafts and the chains of lamps that went out.
  const near = new Carving(W, H, 607, true);
  for (let i = 0; i < 4; i++) {
    const cx = 80 + i * 160;
    const sd = lancet(cx, 104, 62, 400, 1.12);
    for (let y = 0; y < H; y++) for (let x = cx - 80; x < cx + 80; x++) if (sd(x, y) > 0) near.put(x, y, s, 0, -0.1);
    mould(near, s, sd, [cx - 62, 30, cx + 62, H - 1], [{ from: 0, to: 4, z: 2, as: 'roll' }, { from: 4, to: 9, z: 1, as: 'flat', t: -0.05 }], { stones: 25, cx, cy: 104, base: H });
    for (const d of [-7, 0, 7]) limb(near, s, cx + 80 + d, 100, 4, cx + 80 + d, H + 6, 4, d ? 2 : 5);
    turned(near, s, cx + 80, 92, [[3, 17, 6], [2, 15, 5], [4, 13, 4], [2, 12, 5]], 0, { t: 0.04 });
    const x = cx + (i % 2 ? 24 : -20), L = 92 + (i % 3) * 20;
    chain(near, x, 0, L, 2, 0);
    for (let a = 0; a < 6.3; a += 0.12) near.put(x + Math.cos(a) * 13, L + 5 + Math.sin(a) * 3.6, IRON, 3, 0.02);
    for (const d of [-13, -6, 6, 13]) limb(near, IRON, x, L - 7, 0.6, x + d, L + 5, 0.6, 3);
  }
  veil(near.lit({ base: 0.3, gain: 0.36, seed: 3 }), 0.3, '141a2a');
  return p;
}
