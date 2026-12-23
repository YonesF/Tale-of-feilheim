/**
 * What moves in a still place (T-171): the things each deep has hung from its own ceilings, painted hanging straight down
 * (the game swings them, `src/game/world/life.ts`), and the grass of every land under the open sky, painted already bent
 * five ways so the wind only has to choose.
 */
import { Pixmap, rng } from '../../lib/pixmap.ts';
import { Carving, egg, limb, ramp, turned, type Ramp } from './carve.ts';
import { drape, lantern } from './delves.ts';
import { LANDS } from './lands.ts';
import { chain, longBone, roots, seal, skull } from './ornament.ts';
import { inked, type Prop } from './props.ts';
import { BONE, CLOTH, EMBERGLASS, GOLD, IRON, MOONGLASS, MOSS, STONE, WOOD } from './ramps.ts';
import { bell, cage } from './walls.ts';

type Rand = () => number;
type Hang = readonly [w: number, h: number, draw: (c: Carving, x: number, r: Rand) => void];
const VIOLET = ramp('100a1c 22143a 38215a 543480 7450a6 9c7cc8 c8b0e6'), PALL = ramp('0a0c14 151927 242a3e 383f58 535b76 767e98 a2a9be');
const VINE = ramp('140a14 2a1424 46203a 6c3252 94506e bc7c90 e2b0b4'), POD = ramp('4a1236 86204e c43c66 ee6e80 ffa89c ffdcc4 fffbe8'), SILVER = ramp('12182a 26304a 42506e 687a98 94a6c0 c2d0e0 f0f8ff');
const HERB = ramp('10160e 1e2a18 32422a 4c603c 6e8254 95a676 c0cc9e');

/** A rope: two strands laid round each other. */
const rope = (c: Carving, x: number, y0: number, y1: number, z: number, r: Ramp = WOOD): void => { for (let y = y0; y < y1; y++) for (const i of [0, 1]) c.put(x + i, y, r, z + ((y + i) % 3 ? 1 : 0), (y + i) % 3 === 0 ? -0.14 : 0.1); };
/** Cloth from a rod on two chains, its hem in rags. */
const gonfalon = (c: Carving, x: number, w: number, y: number, h: number, r: Ramp, mark: Ramp, rand: Rand, rays = 6): void => {
  for (const d of [-1, 1]) chain(c, x + d * (w / 2 - 2), 0, y, 2);
  drape(c, r, x - w / 2, x + w / 2, y, y + h, 1, { t: 0.05, folds: 2.6, seed: Math.floor(rand() * 90), hem: 10 });
  for (let k = 0; k < 7; k++) { const X = x + (rand() - 0.5) * w, Y = y + h - rand() * 8; for (let j = 0; j < 9; j++) for (let i = -1; i <= 1 - (j > 5 ? 1 : 0); i++) if (Y + 9 - j > y + h - 9) c.hole(X + i, Y + 9 - j); }
  for (let q = -w / 2 + 1; q < w / 2; q++) if (rand() < 0.94) c.over(x + q, y + 3, mark, 4, 0.02);
  seal(c, mark, x, y + h * 0.38, w * 0.24, 4, { rays, t: 0.08 });
  limb(c, IRON, x - w / 2 - 2, y, 1.2, x + w / 2 + 2, y, 1.2, 4, { t: 0.1 }); for (const d of [-1, 1]) egg(c, mark, x + d * (w / 2 + 2), y, 1.9, 1.9, 5, 1, 0.1);
};
/** Charms on a string, one under another. */
const string = (c: Carving, x: number, h: number, step: number, put: (y: number, i: number) => void, r: Ramp = WOOD): void => { for (let y = 0; y < h; y++) c.put(x, y, r, 1, y % 3 === 0 ? -0.1 : 0.1); for (let i = 0, y = 14; y < h; y += step, i++) put(y, i); };

const HANGS: Readonly<Record<string, readonly Hang[]>> = {
  crypt: [
    [26, 62, (c, x) => { for (const d of [-1, 0, 1]) limb(c, IRON, x, 30, 0.6, x + d * 7, 44, 0.6, 2, { t: 0.1 }); chain(c, x, 0, 30, 2); turned(c, GOLD, x, 30, [[1, 2, 2], [2, 3, 3]], 2, { t: 0.04 }); turned(c, GOLD, x, 43, [[1, 8, 5], [2, 9, 6], [3, 8.4, 6], [3, 6, 5], [2, 3, 3], [1, 4.4, 4]], 2, { t: 0.02 }); for (let i = -6; i <= 6; i++) c.put(x + i, 43, EMBERGLASS, 9, 0.24 - Math.abs(i) * 0.04); }],
    [34, 78, (c, x, r) => gonfalon(c, x, 24, 12, 50, CLOTH, GOLD, r)],
    [14, 66, (c, x) => { chain(c, x, 0, 50, 2); for (let a = -0.6; a < 3.6; a += 0.05) for (let q = 0; q < 2.4; q += 0.5) c.put(x + Math.cos(a) * (4 + q) - 2, 54 + Math.sin(a) * (4 + q), IRON, 3, 0.1 - q * 0.06); limb(c, IRON, x, 48, 1.6, x + 2, 54, 1.4, 3, { t: 0.1 }); }],
  ],
  cellar: [
    [22, 52, (c, x, r) => { rope(c, x, 0, 20, 2); for (let k = 0; k < 26; k++) { const a = (r() - 0.5) * 1.1, L = 14 + r() * 12; limb(c, HERB, x, 20, 0.7, x + Math.sin(a) * L * 0.62, 20 + L, 1, 2 + r() * 3, { t: r() * 0.2 - 0.06 }); } turned(c, WOOD, x, 20, [[1, 2.6, 3], [2, 3.2, 4], [1, 2.6, 3]], 5, { t: 0.14 }); }],
    [18, 54, (c, x) => lantern(c, x, 0, 44, 2)],
    [20, 58, (c, x) => { rope(c, x, 0, 24, 2); egg(c, ramp('220c0a 451812 6e2c1c 984a2c bc7046 dc9c6c f2caa0'), x, 40, 7.4, 13, 3, 0.8, 0); limb(c, BONE, x, 24, 1.6, x, 30, 2, 5); egg(c, BONE, x, 24, 2.6, 2, 6, 1, 0.1); for (let j = 32; j < 50; j += 4) for (let i = -7; i <= 7; i++) c.nudge(x + i, j + Math.abs(i) * 0.3, -0.7, -0.1); }],
  ],
  barrow: [
    [24, 70, (c, x, r) => { roots(c, WOOD, x, 0, 34, 7, 41, 1.6); string(c, x, 58, 11, (y, i) => (i % 3 === 0 ? skull(c, x - 3, y, 3, r, 0.12) : longBone(c, x - 6, y + 3, 12, 3, 0.2))); }],
    [26, 54, (c, x) => { roots(c, WOOD, x - 5, 0, 48, 5, 43, 1.8); roots(c, WOOD, x + 5, 0, 38, 4, 44, 1.4); }],
    [16, 58, (c, x) => string(c, x, 52, 9, (y, i) => { egg(c, i % 2 ? STONE.moon : BONE, x, y, 3.4 - (i % 3) * 0.5, 4, 2, 1, 0.12); c.put(x, y, IRON, 7, -0.3); })],
  ],
  foundry: [
    [24, 68, (c, x) => { for (const d of [-1, 1]) chain(c, x + d * 8, 0, 42, 2); turned(c, IRON, x, 42, [[2, 10, 6], [3, 11, 7], [8, 9.4, 7], [4, 7, 6], [2, 4, 4]], 2, { t: 0.06 }); for (let i = -8; i <= 8; i++) for (const j of [42, 43]) c.put(x + i, j, EMBERGLASS, 10, 0.44 - Math.abs(i) * 0.02); limb(c, EMBERGLASS, x + 8, 44, 1, x + 9, 52, 0.8, 11, { t: 0.4 }); }],
    [16, 74, (c, x) => { chain(c, x, 0, 54, 2); turned(c, IRON, x, 52, [[3, 4, 3], [3, 3, 3]], 3, { t: 0.08 }); for (let a = -0.9; a < 3.4; a += 0.04) for (let q = 0; q < 3; q += 0.5) c.put(x + Math.cos(a) * (4 + q) - 1, 63 + Math.sin(a) * (4 + q), IRON, 4, 0.14 - q * 0.06); }],
    [20, 60, (c, x) => { chain(c, x, 0, 30, 2); for (let y = -9; y <= 9; y++) for (let i = -9; i <= 9; i++) { const q = Math.hypot(i, y), a = Math.atan2(y, i); if (q < 7.4 + (Math.cos(a * 10) > 0 ? 1.6 : 0) && q > 2) c.put(x + i, 40 + y, IRON, 3 + (q > 5 ? 1 : 0), q > 6 ? 0.1 : -0.06); } }],
  ],
  undercrown: [
    [36, 92, (c, x, r) => gonfalon(c, x, 26, 14, 62, VIOLET, GOLD, r, 8)],
    [42, 56, (c, x) => { chain(c, x, 0, 22, 2); for (const d of [-1, 1]) limb(c, GOLD, x, 24, 0.7, x + d * 15, 38, 0.7, 2, { t: 0.04 }); turned(c, GOLD, x, 38, [[1, 17, 6], [2, 18, 7], [1, 17, 6]], 2, { t: 0.02 }); for (let k = -3; k <= 3; k++) { const X = x + k * 5.6; limb(c, BONE, X, 37, 1.1, X, 32, 0.9, 7, { t: 0.18 }); c.put(X, 30, EMBERGLASS, 9, 0.6); c.put(X, 31, EMBERGLASS, 9, 0.5); } turned(c, GOLD, x, 42, [[2, 6, 4], [2, 3, 3], [2, 1.4, 1]], 2, { t: 0 }); }],
    [16, 60, (c, x) => { chain(c, x, 0, 40, 2); seal(c, GOLD, x, 47, 6, 3, { rays: 8, t: 0.06 }); }],
  ],
  oubliette: [
    [26, 74, (c, x, r) => cage(c, x, 34, 2, r)],
    [22, 58, (c, x) => { for (const d of [-1, 1]) { const h = 34 + d * 5; chain(c, x + d * 5, 0, h, 2); for (let a = 0; a < 6.28; a += 0.08) for (const q of [3, 4]) c.put(x + d * 5 + Math.cos(a) * q, h + 4 + Math.sin(a) * q, IRON, 4, q === 3 ? -0.06 : 0.16); } }],
    [12, 64, (c, x) => { rope(c, x, 0, 44, 2); turned(c, IRON, x, 42, [[1, 1.6, 1], [2, 2.6, 2], [9, 4.6, 4], [2, 5, 4], [1, 4, 3]], 3, { t: 0.08 }); }],
  ],
  rootvault: [
    [22, 74, (c, x, r) => { let X = x; for (let y = 0; y < 62; y++) { X = x + Math.sin(y * 0.14) * 3; c.put(X, y, VINE, 2, 0.06); c.put(X + 1, y, VINE, 1.4, -0.06); if (y % 9 === 4) { const d = y % 18 === 4 ? 1 : -1; limb(c, VINE, X, y, 0.6, X + d * 5, y + 3, 0.6, 3); egg(c, MOSS, X + d * 6, y + 4, 2.6, 1.8, 3, 1, 0.14 + r() * 0.1); } } for (const [dx, dy, R] of [[0, 64, 4.6], [-5, 52, 3], [5, 44, 2.6]] as const) { egg(c, POD, x + dx, dy, R, R * 1.3, 4, 0.9, 0.06); egg(c, VINE, x + dx, dy - R, R * 0.7, 1.6, 6, 1, 0.1); } }],
    [26, 60, (c, x) => { roots(c, VINE, x - 5, 0, 50, 5, 43, 1.8); roots(c, VINE, x + 5, 0, 40, 4, 44, 1.5); }],
    [14, 52, (c, x, r) => { for (let k = -3; k <= 3; k++) { const h = 24 + r() * 24; for (let y = 0; y < h; y++) c.put(x + k * 1.6 + Math.sin(y * 0.2 + k) * 0.8, y, MOSS, 1 + (k & 1), 0.1 - (y / h) * 0.1 + (y % 5 === 0 ? 0.14 : 0)); } }],
  ],
  moonwell: [
    [18, 78, (c, x) => string(c, x, 70, 13, (y, i) => { const R = [5, 3.4, 4.4, 2.6, 5][i % 5]; for (let j = -R; j <= R; j++) for (let k = -R; k <= R; k++) { const d = Math.hypot(j, k); if (d <= R && Math.hypot(k - R * (0.9 - i * 0.24), j) > R * 0.8) c.put(x + k, y + j, SILVER, 3 + Math.sqrt(1 - (d / (R + 0.2)) ** 2) * 2, 0.12); } }, SILVER)],
    [20, 52, (c, x) => { chain(c, x, 0, 24, 2); bell(c, SILVER, x, 28, 15, 2, 0.02); }],
    [16, 60, (c, x) => { chain(c, x, 0, 38, 2); turned(c, SILVER, x, 38, [[1, 2, 2], [2, 5, 3]], 3, { t: 0.04 }); for (let j = 0; j < 9; j++) for (let i = -4; i <= 4; i++) { const bar = Math.abs(i) === 4 || i === 0; c.put(x + i, 41 + j, bar ? SILVER : MOONGLASS, bar ? 6 : 4, bar ? 0 : 0.5 - Math.hypot(i, j - 4) * 0.05); } turned(c, SILVER, x, 50, [[1, 5, 3], [2, 2.6, 2]], 3, { t: 0.02 }); }],
  ],
  hush: [
    [30, 84, (c, x) => { for (const d of [-1, 1]) chain(c, x + d * 10, 0, 10, 2); drape(c, PALL, x - 12, x + 12, 9, 68, 1, { folds: 3, seed: 5, hem: 10, t: 0.04 }); limb(c, IRON, x - 14, 9, 1.1, x + 14, 9, 1.1, 4, { t: 0.1 }); }],
    [22, 58, (c, x) => { chain(c, x, 0, 22, 2); bell(c, IRON, x, 26, 17, 2, 0.02); for (let a = 0; a < 2; a++) for (let i = -8; i <= 8; i++) for (let j = 0; j < 4; j++) c.over(x + i, 32 + a * 7 + j + i * (a ? -0.24 : 0.24), PALL, 12 - Math.abs(i) * 0.7, 0.1 - j * 0.05); limb(c, PALL, x + 4, 44, 1.6, x + 6, 54, 0.8, 10, { t: 0.04 }); }],
    [12, 62, (c, x) => { rope(c, x, 0, 40, 2, PALL); drape(c, PALL, x - 3, x + 3, 40, 54, 1, { folds: 1.4, seed: 9, hem: 5, t: 0.06 }); }],
  ],
  cradle: [
    [44, 62, (c, x) => { chain(c, x, 0, 16, 2); for (const d of [-1, 1]) limb(c, GOLD, x, 17, 1.1, x + d * 17, 20, 0.8, 3, { t: 0.06 }); for (const [dx, h, k] of [[-17, 40, 0], [-8, 30, 1], [0, 48, 2], [8, 32, 1], [17, 42, 0]] as const) { for (let y = 19; y < h; y++) c.put(x + dx, y, BONE, 1, 0); if (k === 0) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const q = Math.hypot(i, j), a = Math.atan2(j, i); if (q < 2 + Math.max(0, Math.cos(a * 5 + 1.57)) * 2.6) c.put(x + dx + i, h + 3 + j, GOLD, 4 - q * 0.4, 0.14); } else if (k === 1) egg(c, CLOTH, x + dx, h + 2, 2.4, 2.4, 3, 1, 0.12); else for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i, j) < 5.2 && Math.hypot(i - 2.6, j) > 4) c.put(x + i, h + 4 + j, BONE, 4, 0.18); } }],
    [32, 78, (c, x, r) => gonfalon(c, x, 22, 10, 50, CLOTH, BONE, r, 5)],
    [16, 58, (c, x) => string(c, x, 50, 10, (y, i) => { egg(c, i % 2 ? GOLD : BONE, x, y, 3.6 - (i % 2), 3.6 - (i % 2), 2, 1, 0.14); if (i % 2 === 0) { c.put(x - 1, y, IRON, 7, -0.3); c.put(x + 1, y, IRON, 7, -0.3); } })],
  ],
  eclipse: [
    [26, 62, (c, x) => { chain(c, x, 0, 32, 2); for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, L = k % 2 ? 11 : 9; limb(c, GOLD, x + Math.cos(a) * 6, 45 + Math.sin(a) * 6, 1.1, x + Math.cos(a) * L, 45 + Math.sin(a) * L, 0.4, 2, { t: 0.08 }); } egg(c, IRON, x, 45, 6.6, 6.6, 3, 0.7, -0.1); for (let a = 0; a < 6.28; a += 0.08) c.put(x + Math.cos(a) * 6.8, 45 + Math.sin(a) * 6.8, GOLD, 5, 0.18); }],
    [32, 80, (c, x, r) => gonfalon(c, x, 22, 12, 52, PALL, GOLD, r, 12)],
  ],
};
/** Places that hang the same things as another. */
const LIKE: Readonly<Record<string, readonly string[]>> = { soundings: ['moonwell.1', 'hush.1', 'moonwell.0'], well: ['barrow.1', 'rootvault.2'] };

const GRASS: Readonly<Record<string, readonly [string, string, string]>> = {
  r: ['3a1622 6a2430 9c3c38 cc6444 f0a068', 'e8b478 ffe0a8', 'ear'], f: ['1c1c22 34343c 55545a 7c7878 a8a29c', 'e87830 ffc060', 'spark'], s: ['1c2e4c 3a5c80 6a94b4 a8cce0 e4f4fc', 'ffffff c8e8f8', 'ear'],
  m: ['10241e 1e4030 386448 648c5c a0b880', 'c8d49a 7a5430', 'reed'], b: ['2a2018 4c3c2c 7a6448 a88e68 d4bc94', 'efe2c0 fff6dc', 'ear'], c: ['1c1210 3a201a 643024 96482c d07838', 'ffb050 ffe8a0', 'spark'],
  t: ['1c1030 342050 583878 865ca4 bc94cc', 'f0b0d0 ffe4f0', 'bud'], h: ['1c1e24 343a3c 58604c 848a62 b4b488', 'd4cca0 f0ead0', 'ear'], d: ['0c2a2e 165048 2e7c68 5cae88 a0dcac', '9ef0d8 e8fff4', 'reed'],
  g: ['2a0e10 541a18 8a2c20 b84c2c e07c48', 'f0b070 ffe0b0', 'ear'], n: ['20183c 3c3068 6456a0 988cd0 d0c8f0', 'f0b8f0 ffffff', 'bud'], a: ['301428 5a2844 8a4660 bc7284 e8a8ac', 'ffd0d8 fff4f0', 'bud'],
  e: ['140a10 2c141c 4c202a 743238 a4504a', 'ff8a48 ffe0a0', 'spark'], k: ['1a171a 34282a 54402e 7c6238 a88a4c', 'c89c58 ecd09c', 'ear'],
};
/** A tuft of the land's own grass, `bend` pixels to the side at its tips; what it bears stands at the end of the longer blades. */
function tuft(land: string, cut: number, bend: number): Pixmap {
  const [blade, head, kind] = GRASS[land], B = ramp(blade), H = ramp(head), W = 26, h = 20, p = new Pixmap(W, h), r = rng(land.charCodeAt(0) * 31 + cut * 7);
  const n = 8 + cut * 2;
  for (let i = 0; i < n; i++) {
    const x0 = W / 2 + ((i + 0.5) / n - 0.5) * 12 + (r() - 0.5) * 2, L = 6 + r() * 9 + (i === n >> 1 ? 2 : 0), lean = (r() - 0.5) * 4, near = r() < 0.5, stiff = 0.8 + r() * 0.5;
    for (let j = 0; j < L; j++) { const v = j / L, x = Math.round(x0 + (lean + bend * stiff) * v * v), c = B[Math.min(4, Math.round(v * 3 + (near ? 1 : 0)))]; p.set(x, h - 1 - j, c); if (v < 0.4 && near) p.set(x + 1, h - 1 - j, B[Math.max(0, Math.round(v * 3))]); }
    if (L > 10.5) { const x = Math.round(x0 + (lean + bend * stiff)), y = h - 1 - Math.floor(L); if (kind === 'reed') for (let j = 0; j < 4; j++) p.set(x, y + j, H[1]); else if (kind === 'bud') { p.set(x, y, H[1]); p.set(x - 1, y + 1, H[0]); p.set(x + 1, y + 1, H[0]); p.set(x, y + 1, H[0]); } else if (kind === 'spark') p.set(x, y, H[near ? 1 : 0]); else for (let j = 0; j < 3; j++) p.set(x + (j & 1 && near ? 1 : 0), y + j, H[j === 0 ? 1 : 0]); }
  }
  return p;
}

export function lifeProps(): Prop[] {
  const out: Prop[] = [];
  const hung = new Map<string, Pixmap>();
  for (const [area, list] of Object.entries(HANGS)) list.forEach(([w, h, draw], k) => {
    const c = new Carving(w, h, 2500 + k * 13 + area.length);
    draw(c, Math.floor(w / 2), rng(2600 + k * 17 + area.charCodeAt(0)));
    // It hangs between the wall and whoever passes: darker than they are, lighter than what it hangs before.
    const p = inked(c.lit({ base: 0.4, gain: 0.42, cast: 0.16, seed: k }));
    hung.set(`${area}.${k}`, p);
    out.push({ name: `hang.${area}.${k}`, img: p });
  });
  for (const [area, like] of Object.entries(LIKE)) like.forEach((from, k) => out.push({ name: `hang.${area}.${k}`, img: hung.get(from)! }));
  for (const land of [...LANDS, 'k']) for (const cut of [0, 1]) for (let b = -2; b <= 2; b++) out.push({ name: `tuft.${land}.${cut}.${b + 2}`, img: tuft(land, cut, b * 2.4) });
  return out;
}
