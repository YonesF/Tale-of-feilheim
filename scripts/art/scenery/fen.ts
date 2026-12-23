/**
 * Vesperfen (T-171): the cathedral the king's bells drowned. Two planes and a set of bells: the nave the player walks,
 * whose piers stand where the collision grid leaves them room; the outer ruin beyond it, up to its knees in the lake; and
 * what hangs in the tribunal. The sky, the far shore and the solid tiles are still painted by scripts/art/vesper.ts.
 */
import { hex, mix, Pixmap, rng } from '../../lib/pixmap.ts';
import { vesper } from '../../../src/game/world/vesper.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { baulk } from './delves.ts';
import { foliage, LEAVES, trunk } from './grove.ts';
import { angel, chain, frieze, mourner, moss, pier, traceried } from './ornament.ts';
import { EMBERGLASS, IRON, STONE } from './ramps.ts';
import { BRASS } from './towns.ts';
import { wash } from './walls.ts';

const H = 240;
const WATER = 192;
/** Marble that has been under the lake and come up again. */
const DROWNED = ramp('080c14 0e1720 162531 203645 2c4a5a 3d6472 5a848b 86aca8 bcd8ca');
const OLD = ramp('100c10 1f161a 352427 50362f 6e4d3c 91694b b88f64 dcbd8c');
const BARK = ramp('07090d 0e1318 171f25 232e34 334144 485a59 637672 87998f');
const BRONZE = ramp('150a10 2f151c 552629 803c30 ab5b3a d08748 efb968 ffe7a4');
/** The rose windows' glass, from the rim to the heart. */
const ROSE: readonly Ramp[] = [ramp('0c1a2c 143048 1f5068 2f7a88 4ca8a4 82d2bc c0f2d8 f2fff0'), ramp('1c1030 36204e 5a3474 84509a b076b8 d6a4d0 f2d2e4 fff2f6'), EMBERGLASS];

export interface Fen {
  near: Pixmap;
  /** Lanterns on ropes and boats, and the rose windows: where the light of the nave comes from. */
  lamps: Array<[number, number]>; roses: Array<[number, number, number]>;
}

/** A rose of twelve petals in a moulded ring, each light its own pane. */
function rose(c: Carving, s: Ramp, X: number, Y: number, R: number, z: number): void {
  const sd = (x: number, y: number) => Math.hypot(x - X, y - Y) - R;
  inside(sd, [X - R, Y - R, X + R, Y + R], (x, y) => {
    const q = Math.hypot(x - X, y - Y) / R, a = (Math.atan2(y - Y, x - X) / 6.2832 + 1) * 12;
    const u = (a % 1) - 0.5, w = q * R * 0.5236;
    const heart = q < 0.2, eye = Math.abs(q - 0.23) < 0.035 + 0.4 / R;
    // An inner rank of long petals, an outer rank of round lights set between them.
    const petal = q < 0.66 && Math.abs(u) * w < Math.sin(Math.min(1, (q - 0.26) / 0.4) * 2.6) * w * 0.44;
    const v = ((a + 0.5) % 1) - 0.5, disc = Math.hypot(v * w, (q - 0.8) * R) < R * 0.13;
    const glass = !eye && (heart || petal || disc);
    if (!glass) { c.put(x, y, s, z + 0.6 + (q > 0.93 ? 1 : 0), 0.02); return; }
    c.put(x, y, heart ? ROSE[2] : petal ? ROSE[1] : ROSE[0], z - 2, (heart ? 0.42 : petal ? 0.14 + (0.6 - q) * 0.3 : 0.2) + (((Math.floor(a) * 5) % 3) - 1) * 0.07 - (petal && Math.abs(u) * w < 0.5 ? 0.16 : 0));
  });
  mould(c, s, sd, [X - R, Y - R, X + R, Y + R], [{ from: 0, to: 2.4, z: z + 1.6, as: 'cove' }, { from: 2.4, to: 5, z: z + 4, as: 'roll', t: 0.05 }, { from: 5, to: 7.4, z: z + 3, as: 'flat' }], { stones: Math.round(R * 0.8), cx: X, cy: Y });
}
/** Lake weed that dried where the water left it. */
function weed(c: Carving, x: number, y: number, len: number, rand: () => number, z = 9): void {
  for (let k = -2; k <= 2; k++) { const l = len * (0.5 + rand() * 0.5) * (1 - Math.abs(k) * 0.16), sway = rand() * 6; for (let j = 0; j < l; j++) { const X = x + k * 1.4 + Math.sin(j * 0.16 + sway) * 1.1; c.over(X, y + j, LEAVES.weed, z + 0.6, -0.12 + (j / l) * 0.1); if (j % 5 === k + 2) c.over(X + (k % 2 ? 1 : -1), y + j, LEAVES.weed, z + 1, 0.08); } }
}
/** A willow: a leaning trunk, a crown, and the long hair of it. */
function willow(c: Carving, x: number, base: number, tall: number, lean: number, rand: () => number, spread = 1): void {
  const top = base - tall, X = x + lean;
  const crown: Array<[number, number, number, number]> = [];
  for (let k = 0; k < 12; k++) { const a = k * 2.4, q = Math.sqrt((k + 0.5) / 12); crown.push([X + Math.cos(a) * q * 54 * spread, top + Math.sin(a) * q * 15 + 4, 13 + rand() * 6, Math.sin(a) * 3]); }
  crown.sort((a, b) => a[1] - b[1]);
  trunk(c, BARK, x, base + 3, top + 24, 6.4, lean, crown.filter((_c, i) => i % 2 === 0).map(([a, b]) => [a, b + 4] as const), rand, 0);
  foliage(c, LEAVES.weed, crown, 6, rand, { thick: 0.9, t: -0.12 });
  for (let k = 0; k < 74; k++) {
    const u = (k / 73) * 2 - 1, X0 = X + u * 66 * spread + (rand() - 0.5) * 5, y0 = top + 4 + Math.abs(u) ** 2 * 14 + rand() * 8, l = (34 + rand() * 62) * (1 - Math.abs(u) * 0.25), f = rand() < 0.4 ? 10 : 4;
    for (let j = 0; j < l && y0 + j < base - 12; j++) { const xx = X0 + Math.sin(j * 0.05 + k) * 2; c.put(xx, y0 + j, LEAVES.weed, f, -0.24 + (f > 9 ? 0.1 : 0)); if ((j + k) % 3 === 0) c.put(xx + (j % 2 ? 1 : -1), y0 + j, LEAVES.weed, f + 1, -0.08 + (f > 9 ? 0.14 : 0) + (rand() - 0.5) * 0.16 - (j / l) * 0.06); }
  }
}
/** A ferry that will not cross again. */
function ferry(c: Carving, x: number, flip: -1 | 1, lamps: Fen['lamps'], rand: () => number): void {
  const w = 38, base = WATER - 1;
  for (let i = -w; i <= w; i++) {
    const u = i / w, up = u ** 4 * 15 + u * u * 2, deep = 13 - Math.abs(u) ** 5 * 11;
    for (let j = 0; j < deep; j++) { const strake = Math.floor(j / 4); c.put(x + i * flip, base - 13 - up + j + (13 - deep) * 0.3, OLD, 12 + Math.sin(((j % 4) / 4) * 3.1) * 0.9 - Math.abs(u) * 2 + c.rough(i * 0.5 + x, strake * 20, 9) * 0.8, -0.08 - (j % 4 === 3 ? 0.14 : 0) + (j < 2 ? 0.2 : 0) - (Math.abs(i) % 13 === 0 ? 0.1 : 0)); }
    if (Math.abs(i) < w - 8) for (let j = 0; j < 3; j++) c.put(x + i * flip, base - 14 - up - j, OLD, 7, -0.36);
  }
  limb(c, OLD, x - 30 * flip, base - 24, 1.6, x - 37 * flip, base - 40, 1.2, 12, { t: 0.06 });
  limb(c, OLD, x - 20 * flip, base - 8, 1.7, x - 11 * flip, base - 62, 1.2, 9, { t: 0.02 }); limb(c, OLD, x - 11 * flip, base - 60, 1.1, x + 5 * flip, base - 57, 0.9, 9, { t: 0.04 });
  chain(c, x + 4 * flip, base - 57, base - 49, 9, 0.04); lampAt(c, x + 4 * flip, base - 42, lamps);
  limb(c, OLD, x + 8 * flip, base - 17, 1.1, x + 33 * flip, base + 2, 1, 15, { t: 0.1 }); egg(c, OLD, x + 32 * flip, base, 4.6, 2, 15, 0.7, 0.06);
  for (const d of [-24, 6, 27]) weed(c, x + d, base - 9, 9 + rand() * 6, rand, 14);
}
function lampAt(c: Carving, x: number, y: number, lamps: Fen['lamps']): void {
  turned(c, BRASS, x, y - 7, [[1, 1.4, 1], [1, 2.6, 1.6], [1, 4.4, 2]], 12, { t: 0.02 });
  for (let j = 0; j < 7; j++) for (let i = -3; i <= 3; i++) { const bar = Math.abs(i) === 3; c.put(x + i, y - 4 + j, bar ? BRASS : EMBERGLASS, bar ? 14 : 12, bar ? -0.04 : 0.48 - Math.hypot(i, j - 4) * 0.05); }
  turned(c, BRASS, x, y + 3, [[1, 4.4, 2], [1, 2, 1.4]], 12, { t: 0 });
  lamps.push([Math.round(x), Math.round(y)]);
}

function nave(): Fen {
  const area = vesper(), W = area.cols * 16;
  const c = new Carving(W, H + 40, 1710), rand = rng(17110);
  const lamps: Fen['lamps'] = [], roses: Fen['roses'] = [];
  const s = DROWNED;
  // Willows on the banks between the ruins, behind everything built.
  for (const [x, tall, lean, q] of [[300, 122, 14, 1.05], [470, 88, -10, 0.7], [1086, 116, -12, 0.95], [1322, 126, 16, 1], [1902, 120, -20, 0.8]]) willow(c, x, WATER, tall, lean, rand, q);
  // Walls that stand: a bay each, its arch open on the lake, a rose over it where the wall goes high enough.
  const wall = (x0: number, x1: number, spring: number, o: { rose?: readonly [number, number]; torn?: -1 | 1 | 0 } = {}) => {
    const cx = (x0 + x1) / 2, half = (x1 - x0) / 2 - 7, sd = lancet(cx, spring, half, 999, 1.02);
    const ragged = (x: number, y: number) => { if (!o.torn) return true; const u = o.torn > 0 ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0); const n = Math.floor(x / 9) * 9, m = Math.floor(y / 9) * 9; return y > (u - 0.34) * 118 + c.rough(n, m, 40, 1) * 26; };
    ashlar(c, s, x0, 0, x1 - x0, spring + 2, { z: 0, high: [9, 13], long: [14, 27], seed: x0 + 5, worn: 0.6, uneven: 1.3, t: -0.12, when: (x, y) => sd(x, y) > 6 && ragged(x, y) });
    mould(c, s, sd, [x0, 0, x1, spring], [{ from: 0, to: 2, z: 2, as: 'cove', t: -0.06 }, { from: 2, to: 5, z: 5, as: 'roll', t: 0.05 }, { from: 5, to: 9, z: 3.4, as: 'flat' }, { from: 9, to: 11, z: 4.6, as: 'roll', t: 0.03 }], { stones: 27, cx, cy: spring, base: spring });
    if (o.torn) for (let y = 0; y < spring; y++) for (let x = Math.floor(x0); x < x1; x++) if (!ragged(x, y)) c.hole(x, y);
    if (o.rose) { const [ry, R] = o.rose; rose(c, s, cx, ry, R, 1); roses.push([cx, ry, R]); for (const d of [-1, 1]) { const y = ry + R + 4, X = cx + d * (half - 9); egg(c, s, X, y - 14, 7, 7, 1, 0.3, 0.04); for (let a = 0; a < 6.28; a += 1.571) egg(c, s, X + Math.cos(a) * 3.4, y - 14 + Math.sin(a) * 3.4, 2.2, 2.2, -2, 0.4, -0.24); } }
    // What still hangs in the crown of the arch.
    for (let k = 0; k < 7; k++) { const u = (k + 0.3 + rand() * 0.5) / 7 * 2 - 1; const X = cx + u * (half - 2); let y = Math.floor(spring - half * 0.9); while (y < spring && sd(X, y) > 0) y++; weed(c, X, y - 1, 8 + rand() * 24, rand, 5); }
  };
  const column = (x: number, top: number, seed: number) => {
    pier(c, s, x, top, WATER, 6, { half: 10, seed });
    // The lake's mark: dark below, a pale line where it stood longest, shells above the plinth.
    for (let y = 128; y < WATER; y++) for (let i = -17; i <= 17; i++) c.nudge(x + i, y, 0, -0.05 - Math.min(0.09, (y - 128) * 0.002) + (y === 131 || y === 134 ? 0.09 : 0));
    for (let k = 0; k < 16; k++) egg(c, STONE.moon, x + (rand() - 0.5) * 22, 150 + rand() * 38, 1 + rand(), 1 + rand() * 0.8, 17, 0.8, 0.12);
    for (const d of [-1, 1]) weed(c, x + d * (11 + rand() * 4), top + 12, 14 + rand() * 24, rand, 13);
  };
  // The porch.
  wall(-20, 112, 118, { torn: 1 }); column(112, 104, 1);
  // The nave: three bays and a rose for each voice of the choir.
  for (let k = 0; k < 3; k++) wall(576 + k * 151, 727 + k * 151, 104, { rose: [26, 21] });
  for (let k = 0; k < 4; k++) column(576 + k * 151, 92, 3 + k);
  frieze(c, s, 578, 1028, 0, 3, 19);
  // Buttresses where a wall ends, stepped back as they rise.
  for (const x of [576, 1029, 1456, 1872]) { ashlar(c, s, x - 9, 0, 18, 92, { z: 7, high: [9, 12], long: [10, 18], seed: x, uneven: 1, t: 0.02 }); for (const [y, half] of [[14, 11], [52, 12], [88, 13]] as const) turned(c, s, x, y, [[2, half, 4], [2, half - 1, 3]], 8, { flat: true, t: 0.08 }); }
  // A single arch, the rest of its aisle gone.
  wall(1136, 1250, 112, { torn: 1 }); column(1136, 98, 9); column(1250, 98, 10);
  // The tribunal: two great bays, and between them the frame the bells were hung from.
  wall(1456, 1562, 116, { rose: [40, 28] }); wall(1766, 1872, 116, { rose: [40, 28] });
  for (const [x, q] of [[1456, 12], [1562, 13], [1766, 14], [1872, 15]]) column(x, 104, q);
  baulk(c, 1548, 7, 1780, 7, 7, 14, 0.02, OLD); baulk(c, 1548, 22, 1780, 22, 3.6, 13, -0.04, OLD);
  for (const [a, b] of [[1566, 1600], [1762, 1728]]) baulk(c, a, 62, b, 20, 4, 12, 0, OLD);
  for (let x = 1592; x <= 1736; x += 72) for (let y = 0; y < 26; y++) for (let i = -5; i <= 5; i++) c.over(x + i, y, IRON, 16 + (Math.abs(i) > 3 ? 1 : 0), (Math.abs(i) === 5 ? 0.12 : -0.04) + ((y - 7) % 15 === 0 && i === 0 ? 0.3 : 0));
  // Those who stayed at their places: a singer in stone before every other pier.
  for (const [x, h, turn] of [[727, 58, 1], [1250, 54, -1]] as const) { turned(c, s, x, WATER - 14, [[3, 15, 4], [8, 12, 3], [3, 16, 5]], 17, { flat: true, t: 0.04 }); mourner(c, s, x, WATER - 14, h, 18, { turn, t: 0.04 }); }
  angel(c, s, 1029, WATER - 14, 66, 18, { t: 0.03, brokenWing: -1 }); turned(c, s, 1029, WATER - 14, [[3, 17, 4], [8, 14, 3], [3, 18, 5]], 17, { flat: true, t: 0.04 });
  for (const [x, d] of [[196, 1], [420, -1], [996, 1], [1392, -1]] as const) if (x !== 996) ferry(c, x, d, lamps, rand);
  // Votives on ropes from ruin to ruin.
  for (const [x, w, h] of [[96, 190, 34], [338, 226, 46], [1040, 86, 40], [1262, 184, 30]]) {
    const sag = 20 + w * 0.09;
    for (let j = 0; j <= w; j++) { const y = h + Math.sin((j * Math.PI) / w) * sag; for (let q = 0; q < 2; q++) c.over(x + j, y + q, OLD, 13, 0.04 - ((j + q) % 4 === 0 ? 0.2 : 0) - q * 0.1); }
    for (let j = 24; j < w - 14; j += 47) { const y = h + Math.sin((j * Math.PI) / w) * sag, l = 7 + ((j * 7 + x) % 5) * 4; for (let q = 0; q < l; q++) c.over(x + j, y + q, IRON, 11, q % 3 ? 0.1 : -0.1); lampAt(c, x + j, y + l + 7, lamps); }
    if (x === 96 || x === 338 || x === 1262) for (const e of [x, x + w]) if (!(e < 130 || (e > 560 && e < 590) || e > 1440 || (e > 1230 && e < 1270))) { limb(c, OLD, e, WATER, 2.4, e, h - 6, 1.8, 6, { t: 0 }); turned(c, IRON, e, h - 8, [[2, 1.6, 1], [2, 3, 2]], 7, { t: 0.08 }); }
  }
  // The choir's gangways: wet planks on piles, lashed with rope, a pale worn edge where the feet go.
  for (let r = 0; r < area.rows; r++) for (let x0 = 0; x0 < area.cols; x0++) {
    if (area.tiles[r][x0] !== '=' || area.tiles[r][x0 - 1] === '=') continue;
    let x1 = x0; while (area.tiles[r][x1 + 1] === '=') x1++;
    const a = x0 * 16, b = x1 * 16 + 15, y = r * 16;
    for (const X of [a + 7, b - 7]) {
      let foot = WATER; for (let q = r + 1; q < 12; q++) if (area.tiles[q][Math.floor(X / 16)] === '#') { foot = q * 16; break; }
      baulk(c, X, y + 3, X, foot, 2.8, 16, -0.14, OLD);
      for (let j = y + 10; j < y + 16; j += 2) for (let i = -4; i <= 4; i++) c.over(X + i, j + (i > 0 ? 1 : 0), EMBERGLASS, 21, -0.24);
      for (let k = 0; k < 7; k++) egg(c, STONE.moon, X + (rand() - 0.5) * 5, foot - 4 - rand() * 22, 1.2, 1, 19, 0.8, 0.08);
      if (foot - y > 40) weed(c, X, foot - 34, 10, rand, 19);
    }
    if (b - a > 40) for (const d of [0, 1]) baulk(c, d ? b - 8 : a + 8, y + 26, d ? b - 26 : a + 26, y + 6, 1.8, 15, -0.12, OLD);
    for (let x = a; x <= b; x++) for (let j = 0; j < 7; j++) { const p = (x - a) % 16, seam = p === 0 || j === 4; c.put(x, y + j, OLD, 24 - (j > 3 ? 1.4 : 0) - (seam ? 1 : 0) + c.rough(x * 0.35, y + j * 4, 7) * 0.8, (j === 0 ? 0.36 : j === 1 ? 0.16 : j < 4 ? 0.02 : -0.16) - (seam && j ? 0.14 : 0) + c.rough(x * 0.2, y, 8) * 0.12); }
    for (let x = a + 8; x < b; x += 16) c.put(x, y + 2, IRON, 27, 0.22);
    for (let x = a + 11; x < b - 4; x += 19 + Math.floor(rand() * 14)) weed(c, x, y + 6, 5 + rand() * 11, rand, 22);
  }
  moss(c, 0, W, 90, WATER, 0.1);
  const near = c.lit({ base: 0.42, gain: 0.46, cast: 0.24, grain: 0.1, seed: 17, add: (x, y) => { let f = 0; for (const [a, b] of lamps) f = Math.max(f, 1 - Math.hypot(x - a, y - b) / 44); for (const [a, b, R] of roses) f = Math.max(f, 0.5 * (1 - Math.hypot(x - a, y - b) / (R + 40))); return f * 0.22 - 0.02; }, warm: (x, y) => { let f = 0; for (const [a, b] of lamps) f = Math.max(f, 1 - Math.hypot(x - a, y - b) / 40); return f * 0.7; }, warmth: hex('#d07a3a') }).crop(0, 0, W, H);
  return { near, lamps, roses };
}

/** Beyond the nave: what else of the cathedral still breaks the water, a step into the mist, its image under it. */
function outer(): Pixmap {
  const W = 1480, c = new Carving(W, H + 30, 1720), rand = rng(17220), s = DROWNED, base = 176;
  const row = (x0: number, n: number, w: number, tops: readonly number[], spring: number) => { for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, cx = a + w / 2, top = tops[i % tops.length]; const sd = lancet(cx, spring, w / 2 - 6, base, 1.3); const live = (x: number, y: number) => y > top + c.rough(Math.floor(x / 7) * 7, Math.floor(y / 7) * 7, 26, 1) * 34; ashlar(c, s, a, 0, w, base, { z: 0, high: [7, 10], long: [11, 20], seed: a + 3, uneven: 1, t: -0.06, when: (x, y) => sd(x, y) > 0 && live(x, y) }); mould(c, s, sd, [a, 0, b, base], [{ from: 0, to: 4, z: 2, as: 'roll', t: 0.03 }], { stones: 15, cx, cy: spring, base }); if (top < 60) traceried(c, s, cx, spring - 34, w / 2 - 12, spring - 62, 0, { broken: 0.3, seed: a }); for (let y = 0; y < spring; y++) for (let x = a; x < b; x++) if (!live(x, y)) c.hole(x, y); } for (let i = 0; i <= n; i++) { const top = tops[Math.min(n - 1, i) % tops.length] + 14; pier(c, s, x0 + i * w, Math.min(spring - 14, top + 30), base, 3, { half: 6, plain: true, seed: x0 + i }); for (let j = 0; j < 40 && top > 20; j++) for (let k = -3; k <= 3; k++) if (Math.abs(k) < 1 + j * 0.09) c.put(x0 + i * w + k, top - 18 + j, s, 4 - Math.abs(k) * 0.4, 0); } };
  row(-30, 3, 62, [86, 46, 30], 122);
  row(486, 4, 58, [34, 22, 48, 92], 124);
  row(1010, 5, 60, [96, 40, 18, 18, 66], 122);
  // Flying buttresses that lost what they held up.
  for (const [x, d] of [[196, 1], [444, -1], [742, 1], [1346, 1]] as const) { pier(c, s, x + d * 58, 84, base, 2, { half: 6, plain: true, seed: x }); for (let k = 0; k <= 60; k++) { const v = k / 60; for (let q = 0; q < 9; q++) c.put(x + d * v * 58, 62 + v ** 2 * 34 + q, s, 2 + Math.sin((q / 9) * 3.1) * 2, 0.02 - (k % 9 === 0 ? 0.12 : 0)); } for (let j = 0; j < 26; j++) for (let k = -Math.floor(j * 0.2); k <= j * 0.2; k++) c.put(x + d * 58 + k, 58 + j, s, 4, 0); }
  // The king's bell-ringer, forty feet of her, still holding out the light she was carved with.
  const X = 318, B = base + 16;
  turned(c, s, X, B - 12, [[4, 34, 3], [10, 30, 2]], 0, { flat: true });
  mourner(c, s, X, B - 10, 146, 4, { turn: 1, t: 0.04 });
  limb(c, s, X + 16, B - 92, 7, X + 44, B - 104, 5, 26, { t: 0.05 }); limb(c, s, X + 44, B - 104, 4, X + 46, B - 114, 3, 27, { t: 0.08 });
  chain(c, X + 46, B - 104, B - 88, 26, 0.04); bellShape(c, s, X + 46, B - 88, 24, 24, 0.04);
  for (let k = 0; k < 9; k++) weed(c, X - 30 + rand() * 60, B - 100 + rand() * 40, 20 + rand() * 30, rand, 36);
  // Another, fallen: only a wing and a hand come up.
  for (let k = 0; k < 9; k++) limb(c, s, 878 + k * 7, base + 4, 4.4, 852 + k * 10 - k * k * 0.5, 96 + k * 8 + Math.abs(k - 2) * 3, 1.6, 4 + k * 0.6, { t: 0.02 });
  for (const [i, h] of [[0, 20], [5, 26], [10, 27], [15, 23], [-5, 12]]) limb(c, s, 962 + i * 0.7, base - 6, 2.6, 962 + i * 1.4, base - 14 - h, 1.7, 5, { t: 0.05 }); egg(c, s, 965, base - 4, 10, 12, 3, 0.6, 0.02);
  // Weed only where there is stone for it to hang from.
  for (let k = 0; k < 400; k++) { const x = Math.floor(rand() * W), y = 40 + Math.floor(rand() * 90); if (c.at(x, y) > -40 && c.at(x, y + 3) <= -40) weed(c, x, y - 1, 8 + rand() * 18, rand, 4); }
  const art = c.lit({ base: 0.42, gain: 0.44, cast: 0.2, grain: 0.08, seed: 19 });
  // Into the mist, and its image in the water under it.
  const out = new Pixmap(W, H), HAZE = hex('#5d8f92'), DEEP = hex('#1c2c44');
  for (let y = 0; y < base; y++) for (let x = 0; x < W; x++) { const p = art.get(x, y); if (!(p & 255)) continue; const v = Math.max(0, (y - 70) / (base - 70)); out.put(x, y, mix(mix(p, DEEP, 0.34), HAZE, 0.1 + v * v * 0.4)); }
  for (let y = base; y < WATER + 4; y++) for (let x = 0; x < W; x++) { const j = y - base, p = out.get(Math.min(W - 1, Math.max(0, x + Math.round(Math.sin(y * 1.9 + x * 0.05) * (1 + j * 0.12)))), base - 1 - Math.round(j * 1.9)); if ((p & 255) && (y + (x >> 3)) % 5) out.put(x, y, ((mix(p, DEEP, 0.36) & 0xffffff00) | Math.max(40, 176 - j * 7)) >>> 0); else if (j < 2 && (art.get(x, base - 2) & 255)) out.put(x, y, hex('#9fd6c4', 120)); }
  return out;
}
function bellShape(c: Carving, r: Ramp, cx: number, y: number, h: number, z: number, t: number): void {
  for (let j = 0; j < h; j++) { const v = j / h, half = h * (0.2 + 0.18 * Math.sin(Math.min(1, v * 2.4) * 1.57) + 0.2 * v ** 3.6); for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = (x - cx) / half, band = Math.abs(v - 0.2) < 0.02 + 0.5 / h || Math.abs(v - 0.66) < 0.02 + 0.5 / h || v > 0.93; c.over(x, y + j, r, z + Math.sqrt(Math.max(0, 1 - u * u)) * half * 0.55 + (band ? 1 : 0), t + (band ? 0.1 : 0)); } }
  turned(c, r, cx, y - h * 0.1, [[Math.max(2, Math.round(h * 0.05)), h * 0.1, 1], [Math.max(2, Math.round(h * 0.06)), h * 0.17, 2]], z, { t: t + 0.04 });
}
/** The great bell with its wound, and the two sizes of its sisters, side by side: 96, 56 and 56 wide. */
function peal(): Pixmap {
  const c = new Carving(208, 100, 1730), g = wash(BRONZE, hex('#d08748'), 0.1);
  bellShape(c, g, 47, 16, 70, 4, 0);
  // Round her: twelve who sang, and a line of the vesper under them.
  for (let k = -3; k <= 3; k++) { const q = Math.cos(k * 0.36), x = 47 + Math.sin(k * 0.36) * 26; mourner(c, g, x, 61, 21, 26 * q, { t: 0.06, turn: k < 0 ? -1 : 1 }); }
  for (let i = -28; i <= 28; i++) if ((i * 7 + 90) % 5 < 3) for (let j = 0; j < 3; j++) c.nudge(47 + i, 66 + j, 0.8, (i * 11 + j * 5) % 7 < 3 ? 0.14 : -0.06);
  let x = 61, y = 86; for (let k = 0; k < 34; k++) { for (let q = 0; q < 2; q++) c.nudge(x + q, y, -5, -0.42); c.nudge(x - 1, y, 0, 0.14); y -= 1; x += [0, 1, 0, -1, 1, 0, 0, 1, -1][k % 9]; }
  limb(c, IRON, 47, 84, 2, 47, 92, 2.6, 2, { t: 0.1 }); egg(c, IRON, 47, 93, 5, 4.4, 3, 1, 0.1);
  for (const [cx, h] of [[124, 40], [180, 34]]) { bellShape(c, g, cx, 12, h, 4, 0.02); limb(c, IRON, cx, 12 + h, 1.4, cx, 16 + h, 1.6, 2, { t: 0.1 }); egg(c, IRON, cx, 17 + h, 3, 2.8, 3, 1, 0.1); for (let i = -9; i <= 9; i += 3) c.nudge(cx + i, 12 + h * 0.42, 1, 0.2); }
  return c.lit({ base: 0.42, gain: 0.52, cast: 0.2, grain: 0.06, seed: 23 });
}
export const fenNave = nave;
/** The outer ruin with the bells beneath it, on one sheet; the bells begin at y 240. */
export function fenOuter(): Pixmap {
  const mid = outer(), bells = peal(), out = new Pixmap(mid.w, H + bells.h);
  out.blit(mid, 0, 0);
  out.blit(bells, 0, H);
  return out;
}
