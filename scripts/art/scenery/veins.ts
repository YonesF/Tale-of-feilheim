/**
 * What lies in the ground that can be dug (T-170): 16 × 16 pieces laid over the soil and stone blocks (mass.ts), eight
 * cuts of each so a vein never reads as a stamp, the fringe where soil spills over stone, the forage standing on open
 * ground, and the bricks the wanderer builds with. They share one cell of the mass sheet, eleven to a row:
 *   rows 0–6 roots, bones, copper, iron, silver, ember, ward rune · row 7 forage (twig ×4, pebble ×4) · rows 8–9 soil
 *   spilling from above, right, below, left (four cuts each) · then seven kinds of brick, a 2 × 2 of each.
 */
import { Pixmap, rng } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, limb, ramp, type Ramp } from './carve.ts';
import { longBone, skull } from './ornament.ts';
import { BONE, EMBERGLASS, IRON, MOSS, WOOD } from './ramps.ts';

export const VEIN = { cols: 11, kinds: ['roots', 'bone', 'copper', 'iron', 'silver', 'ember', 'ward'], forage: 77, spill: 88, brick: 104, bricks: ['timber', 'stone', 'bone', 'copper', 'iron', 'silver', 'ember'] } as const;
const T = 16;
const ORE: Record<string, Ramp> = {
  copper: ramp('241009 47200f 74371b a3562b cd7d41 e9a765 f8d09a fff0d0'),
  iron: ramp('14161c 262a33 3f4550 5d6572 828c99 a9b3bd ccd4da eef3f5'),
  silver: ramp('1a1f30 313a54 52607f 7b8bab a7b5cd cbd6e6 e6edf6 ffffff'),
  ember: EMBERGLASS,
};
const BRICK: Record<string, Ramp> = {
  stone: ramp('0e0f15 1b1c25 2c2e3a 434552 5f616f 80828f a3a5ae c5c6cb'), bone: ramp('1a1610 322b20 53493a 786c56 a09274 c2b594 ddd3b7 f4eedb'),
  copper: ORE.copper, iron: ORE.iron, silver: ORE.silver, ember: ramp('1d0a0c 3a1313 5e1f17 87331d b04d25 d47334 f0a559 ffdf9e'),
};

/** A nugget with cut faces, sunk in its rock. */
function nugget(c: Carving, r: Ramp, x: number, y: number, R: number, t: number, rand: () => number): void {
  const a = rand() * 6.28;
  for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
    const d = Math.max(Math.abs(i * Math.cos(a) + j * Math.sin(a)), Math.abs(-i * Math.sin(a) + j * Math.cos(a)), Math.hypot(i, j) * 0.8) / R;
    if (d < 1) c.put(x + i, y + j, r, 5 - (Math.abs(i * Math.cos(a) + j * Math.sin(a)) > Math.abs(-i * Math.sin(a) + j * Math.cos(a)) ? i * 0.5 : j * 0.7), t);
    else if (d < 1.45) c.put(x + i, y + j, r, 0.4, -0.5);
  }
}

export function veinCell(w: number, h: number, soil: Ramp): Pixmap {
  const out = new Pixmap(w, h);
  let n = 0;
  const slot = (img: Pixmap) => { out.blit(img, (n % VEIN.cols) * T, Math.floor(n / VEIN.cols) * T); n++; };
  const row = (k: number) => { n = k * VEIN.cols; };
  VEIN.kinds.forEach((kind, k) => {
    row(k);
    for (let v = 0; v < 8; v++) {
      const rand = rng(900 + k * 31 + v * 7);
      const c = new Carving(T, T, 60 + k * 9 + v);
      if (kind === 'roots') for (let q = 0; q < 3; q++) {
        let x = 2 + rand() * 12, y = -1, a = 1.57;
        for (let i = 0; i < 11; i++) { a += (rand() - 0.5) * 0.9; a += (1.57 - a) * 0.2; const nx = x + Math.cos(a) * 1.8, ny = y + Math.sin(a) * 1.8, R = q ? 0.7 : 1.3; limb(c, WOOD, x, y, R, nx, ny, R * 0.95, 3 + q, { t: 0.16 }); if (q && rand() < 0.2) limb(c, WOOD, nx, ny, 0.6, nx + (rand() - 0.5) * 7, ny + 3, 0.4, 3, { t: 0.12 }); x = nx; y = ny; }
      } else if (kind === 'bone') {
        if (v % 3 === 0) skull(c, 3 + rand() * 4, 3 + rand() * 5, 2, rand, 0.1);
        else longBone(c, 2, 3 + Math.floor(rand() * 4), 10 + Math.floor(rand() * 3), 2, 0.1);
        longBone(c, 3 + Math.floor(rand() * 3), 12, 7 + Math.floor(rand() * 3), 2, 0.2); egg(c, BONE, 12.5, 9, 1.4, 1.2, 2, 1, 0.16);
      } else if (kind === 'ward') {
        for (let a = 0; a < 6.3; a += 0.05) for (const R of [6.2]) c.put(7.5 + Math.cos(a) * R, 7.5 + Math.sin(a) * R, EMBERGLASS, 0, -0.06 + Math.sin(a * 3 + v) * 0.1);
        const q = v % 4;
        const ink = (x0: number, y0: number, x1: number, y1: number) => { const L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2; for (let i = 0; i <= L; i++) c.put(x0 + ((x1 - x0) * i) / L, y0 + ((y1 - y0) * i) / L, EMBERGLASS, 0, 0.3); };
        ink(7, 3, 7, 12);
        if (q === 0) { ink(7, 4, 11, 7); ink(11, 7, 7, 10); } else if (q === 1) { ink(4, 5, 7, 8); ink(7, 8, 10, 5); } else if (q === 2) { ink(4, 10, 7, 7); ink(7, 7, 10, 10); ink(5, 4, 9, 4); } else { ink(4, 6, 10, 6); ink(10, 6, 7, 11); }
      } else {
        // A vein crossing the tile, its nuggets largest at the middle, dust between them.
        const r = ORE[kind];
        const a = (v % 2 ? 0.6 : -0.6) + (rand() - 0.5) * 0.7;
        for (let q = 0; q < 26; q++) { const s = (rand() - 0.5) * 17, u = (rand() - 0.5) * 6; c.put(8 + Math.cos(a) * s - Math.sin(a) * u, 8 + Math.sin(a) * s + Math.cos(a) * u, r, 1, -0.16 + rand() * 0.2); }
        for (let q = -2; q <= 2; q++) { const s = q * 3.4 + (rand() - 0.5) * 1.6; nugget(c, r, Math.round(8 + Math.cos(a) * s + (rand() - 0.5) * 3), Math.round(8 + Math.sin(a) * s + (rand() - 0.5) * 3), 2.7 - Math.abs(q) * 0.42 + rand() * 0.5, kind === 'ember' ? 0.24 : 0.08, rand); }
      }
      slot(c.lit({ base: 0.46, gain: 0.44, cast: 0.24, seed: v }));
    }
  });
  row(7);
  for (let v = 0; v < 4; v++) {
    const rand = rng(1300 + v);
    const c = new Carving(T, T, 1300 + v);
    egg(c, WOOD, 8, 16, 7, 2.6, 0, 1, -0.12);
    const lean = v % 2 ? 1 : -1;
    limb(c, WOOD, 8, 15, 1.4, 8 + lean * 2, 7, 1, 3, { t: 0.14 }); limb(c, WOOD, 8 + lean * 2, 7, 0.9, 8 + lean * 5, 1.5, 0.6, 3, { t: 0.2 }); limb(c, WOOD, 8 + lean, 9, 0.8, 8 - lean * 4, 3 + (v % 3), 0.5, 3, { t: 0.18 }); limb(c, WOOD, 8 - lean * 2, 6, 0.6, 8 - lean * 5.5, 6, 0.4, 3, { t: 0.1 });
    for (let k = 0; k < 14; k++) c.put(2 + rand() * 12, 15 - rand() * 2.4, MOSS, 4, 0.1 + rand() * 0.2);
    slot(c.lit({ base: 0.46, gain: 0.44, cast: 0.2, seed: v }));
  }
  for (let v = 0; v < 4; v++) {
    const c = new Carving(T, T, 1330 + v);
    const r = BRICK.stone;
    egg(c, r, v % 2 ? 8.5 : 6.8, 13, 5.4, 4.6 + (v % 3) * 0.5, 2, 1, 0.02); egg(c, r, v % 2 ? 2.6 : 13, 14.4, 2, 1.8, 3, 1, -0.02);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (c.has(x, y)) c.nudge(x, y, c.rough(x, y, 4) * 2.4, 0);
    for (let x = 1; x < 15; x++) if (c.rough(x, 9, 5) > -0.1) { c.put(x, 15, MOSS, 5, 0.04); if (c.rough(x, 30, 3) > 0.1) c.put(x, 14, MOSS, 5, 0.18); }
    slot(c.lit({ base: 0.46, gain: 0.44, cast: 0.2, seed: v }));
  }
  row(8);
  for (const side of [0, 1, 2, 3]) for (let v = 0; v < 4; v++) {
    const c = new Carving(T, T, 1400 + side * 8 + v);
    for (let u = 0; u < T; u++) {
      const d = Math.max(0, Math.round((2.6 + c.rough(u, 3, 5, 2) * 6) * Math.min(1, 0.4 + Math.min(u, 15 - u) / 3)));
      for (let j = 0; j < d; j++) { const [x, y] = side === 0 ? [u, j] : side === 1 ? [15 - j, u] : side === 2 ? [u, 15 - j] : [j, u]; c.put(x, y, soil, c.rough(x + 60, y, 5, 2) * 4 - (j === d - 1 ? 0.6 : 0), c.rough(x, y + 90, 9, 2) * 0.16 - (j === d - 1 ? 0.12 : 0.02)); }
    }
    slot(c.lit({ base: 0.42, gain: 0.42, cast: 0.22, grain: 0.1, seed: v }));
  }
  // Bricks: 2 × 2 tiles that join themselves, four pieces in a row, straight after the spills.
  n = VEIN.brick;
  for (const kind of VEIN.bricks) {
    const c = new Carving(32, 32, 1500 + kind.length * 7, true);
    if (kind === 'timber') for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const b = Math.floor(y / 8), e = y % 8, joint = e === 7 || (x + (b % 2) * 16) % 32 === 0; c.put(x, y, WOOD, joint ? 0 : 3 - Math.abs(e - 3) * 0.24 + c.rough(x * 0.3, y * 1.9, 3) * 1.6, joint ? -0.2 : 0.1 + ((b * 3) % 4) * 0.02); if (e === 3 && ((x + (b % 2) * 16) % 32 === 3 || (x + (b % 2) * 16) % 32 === 29)) c.put(x, y, IRON, 5, 0.2); }
    else ashlar(c, BRICK[kind], 0, 0, 32, 32, { wrap: true, seed: 31, high: [8, 8], long: [12, 18], worn: 0.12, uneven: 0.5, joint: 1.5, t: kind === 'ember' ? 0.06 : 0.02 });
    const img = c.lit({ base: 0.46, gain: 0.42, cast: 0.2, grain: 0.08, seed: 4 });
    for (const [x, y] of [[0, 0], [16, 0], [0, 16], [16, 16]]) slot(img.crop(x, y, T, T));
  }
  return out;
}
