/**
 * What stands in the realms (T-170): the old props carved again on the mason's bench, larger where they were cramped,
 * several of each so that no two neighbours match. The game sets every one where the old one stood, by its feet; the
 * level data, the hit boxes and the atlas they came from are untouched.
 */
import { hex, Pixmap, rng, type Color } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, grainOf, inside, lancet, limb, mould, ramp, turned, type LitOptions, type Ramp } from './carve.ts';
import { foliage, LEAVES, trunk } from './grove.ts';
import { angel, flameAt, knight, longBone, moss, mourner, niche, skull, stamp } from './ornament.ts';
import { BONE, CLOTH, EMBERGLASS, GOLD, IRON, STONE, WOOD } from './ramps.ts';

/** One picture of a prop. Its feet are the middle of its bottom row unless `ax`/`ay` say otherwise. */
export interface Prop { name: string; img: Pixmap; ax?: number; ay?: number }

const INK = hex('#07070d');
const SOUL = ramp('1b1530 2f2550 4a3c7c 6f5fae 9b8bd6 c6b9f0 efe8ff');
const FUNGUS = ramp('1a1626 2e2742 4b4068 6f6192 9688ba bdb2d9 e6def4');
const ROSE = ramp('1a0a0f 31121a 521c22 7a2a2a a13f35 c25d49 dc8566');
/** Glass with the night behind it. */
const PANE = ramp('0c101d 151d30 202d47 2f4260 456080 6485a0 95b1c0');
const AMBER = ramp('1c1014 35201d 5a3827 855635 ae7c4a cfa56b e8cf9c');
const LEAF = ramp('0c1213 14201e 1f322b 2e4a3a 43654a 60835c 88a577');
export const STAND: Ramp = STONE.cryptNear;

/** The dark line round a thing that parts it from the wall behind it. */
export function inked(p: Pixmap, ink: Color = INK, a = 235): Pixmap {
  const o = new Pixmap(p.w, p.h);
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const c = p.get(x, y);
      if (c & 255) { o.set(x, y, c); continue; }
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => x + i >= 0 && x + i < p.w && y + j >= 0 && y + j < p.h && (p.get(x + i, y + j) & 255) === 255);
      if (near) o.set(x, y, ((ink & 0xffffff00) | a) >>> 0);
    }
  return o;
}

type Draw = (c: Carving, cx: number, base: number, rand: () => number) => void;
/** Carves one thing on its own block: `cx` is its middle, `base` its lowest row. */
export function piece(w: number, h: number, seed: number, draw: Draw, o: LitOptions & { ink?: boolean } = {}): Pixmap {
  const c = new Carving(w, h, seed);
  draw(c, Math.floor(w / 2), h - 1, rng(seed * 101 + 9));
  const p = c.lit({ base: 0.52, gain: 0.44, cast: 0.2, grain: 0.1, seed: seed + 3, ...o });
  return o.ink === false ? p : inked(p);
}

/** Living fire, painted: `f` of `n` frames that join up. */
export function blaze(p: Pixmap, cx: number, base: number, w: number, h: number, f: number, n: number, seed = 1, sparks = true): void {
  const FIRE = ['#6d2118', '#b04520', '#e2762c', '#f9ab4c', '#ffdf90', '#fff8dc'].map((s) => hex(s));
  const ph = (f / n) * Math.PI * 2;
  const g = grainOf(seed);
  const turn = (x: number, y: number) => g(x + 7 + Math.cos(ph) * 0.9, y + 9 + Math.sin(ph) * 0.9);
  for (let y = 0; y <= h; y++) {
    const v = y / h;
    const sway = Math.sin(v * 4.4 - ph + seed) * w * 0.11 * v + Math.sin(v * 8 - ph * 2) * w * 0.05 * v;
    // Full at the foot, drawn in to a point.
    const half = (w / 2) * Math.min(1, 0.55 + v * 3.2) * (1 - v) ** 0.72 * (0.82 + turn(v * 3, 2) * 0.42);
    for (let x = Math.floor(cx - w); x <= cx + w; x++) {
      const d = Math.abs(x - cx - sway) / Math.max(0.4, half + (turn(x / 3.2, y / 4.5) - 0.5) * w * 0.3 * (0.3 + v));
      if (d >= 1) continue;
      const k = (1 - d) * (1.25 - v * 0.95) + (turn(x / 2.4 + 30, y / 3.4) - 0.5) * 0.34;
      p.put(x, base - y, FIRE[Math.max(0, Math.min(5, Math.floor(k * 6.4)))]);
    }
  }
  if (sparks) for (let i = 0; i < 2; i++) { const v = ((f / n) * 1 + i * 0.5) % 1; p.put(Math.round(cx + Math.sin(i * 4 + v * 5) * w * 0.4), Math.round(base - h * (0.8 + v * 0.34)), FIRE[4 - Math.floor(v * 3)]); }
}

// ── Lights ────────────────────────────────────────────────────────────────────────────────────────────────────────

function torches(): Prop[] {
  return [0, 1, 2, 3, 4, 5].map((f) => {
    const p = piece(16, 34, 4, (c, cx, b) => {
      // A wall plate, an arm, an iron basket of rush.
      for (let y = b - 11; y <= b - 1; y++) for (let x = cx - 2; x <= cx + 2; x++) c.put(x, y, IRON, 1 - Math.abs(x - cx) * 0.2, y === b - 11 || y === b - 1 ? 0.12 : 0);
      egg(c, IRON, cx, b, 1.4, 1.6, 2, 1, 0.1);
      limb(c, IRON, cx, b - 3, 1.3, cx, b - 13, 1.5, 3, { t: 0.06 });
      turned(c, IRON, cx, b - 18, [[1, 5, 2.4], [4, 3.4, 0.4], [1, 4, 1.6], [2, 2, 0.8]], 3, { t: 0.06 });
      for (const d of [-4, -2, 0, 2, 4]) for (let y = b - 20; y <= b - 15; y++) c.put(cx + d * (y < b - 17 ? 1 : 0.8), y, IRON, 7, d === 0 ? 0.2 : 0.06);
      for (let x = cx - 2; x <= cx + 2; x++) c.over(x, b - 19, WOOD, 4, 0.2);
    });
    blaze(p, 8, 16, 8, 14, f, 6, 3);
    return { name: `torch.${f}`, img: p, ay: 5 };
  });
}
function lamps(): Prop[] {
  return [0, 1, 2, 3, 4, 5].map((f) => {
    const p = piece(26, 66, 8, (c, cx, b) => {
      turned(c, STONE.oath, cx, b - 8, [[2, 5, 1.4], [3, 6.4, 1.8], [4, 8, 2.4]], 1, { flat: true });
      limb(c, IRON, cx, b - 8, 1.7, cx, b - 42, 1.2, 2, { t: 0.05 });
      turned(c, IRON, cx, b - 24, [[1, 2.4, 1], [2, 3, 1.6], [1, 2.4, 1]], 2, { t: 0.1 });
      // Scrolled arms that hold the lantern.
      for (const d of [-1, 1]) {
        limb(c, IRON, cx, b - 33, 0.8, cx + d * 5, b - 38, 0.9, 3, { t: 0.08 });
        limb(c, IRON, cx + d * 5, b - 38, 0.9, cx + d * 7, b - 43, 0.8, 3, { t: 0.08 });
      }
      turned(c, IRON, cx, b - 44, [[1, 7, 2.6], [1, 6, 1]], 3, { flat: true, t: 0.14 });
      for (let y = b - 58; y < b - 44; y++) for (let x = cx - 5; x <= cx + 5; x++) {
        const bar = Math.abs(x - cx) === 5 || x === cx || y === b - 52;
        c.put(x, y, bar ? IRON : EMBERGLASS, bar ? 6 : 4, bar ? 0.02 : 0.28 - Math.hypot(x - cx, (y - b + 50) * 0.8) * 0.035);
      }
      // Its roof: four slopes and a spike.
      for (let j = 0; j < 7; j++) for (let x = cx - 7 + j; x <= cx + 7 - j; x++) c.put(x, b - 58 - j, IRON, 7 - j * 0.2 - Math.abs(x - cx) * 0.3, j === 0 ? -0.1 : 0.08);
      limb(c, IRON, cx, b - 64, 0.6, cx, b - 65, 0.5, 6, { t: 0.2 });
    });
    blaze(p, 13, 19, 6, 9, f, 6, 5, false);
    return { name: `lamp.${f}`, img: p };
  });
}
function candleGroups(): Prop[] {
  const out: Prop[] = [];
  for (let k = 0; k < 3; k++) for (let f = 0; f < 4; f++) {
    const rand = rng(k * 7 + 3);
    const at: Array<[number, number]> = [];
    const p = piece(26, 22, 20 + k, (c, cx, b) => {
      // Wax run together at the foot, then the candles out of it, tall ones behind.
      for (let x = cx - 10; x <= cx + 10; x++) for (let j = 0; j < 2 + Math.round(1.4 * Math.sin((x - cx + 10) / 3)); j++) c.put(x, b - j, BONE, 1.4 - j * 0.3 - Math.abs(x - cx) * 0.06, 0.02);
      [0, 4, 1, 3, 2].forEach((i, o) => {
        const x = cx - 8 + i * 4 + Math.floor(rand() * 2);
        const h = [13, 5, 9, 7, 11][o] - Math.floor(rand() * 3) * (k ? 1 : 0);
        for (let y = b - h; y <= b; y++) for (let d = -1; d <= 1; d++) c.put(x + d, y, BONE, 4 - Math.abs(d) * 1.2 + o * 0.6, 0.12 - ((y - b + h) / h) * 0.12 + (y === b - h ? 0.2 : 0));
        if (rand() < 0.7) for (let j = 0; j < 3; j++) c.put(x + (rand() < 0.5 ? -2 : 2), b - h + 1 + j, BONE, 4, 0.06);
        at.push([x, b - h - 1]);
      });
    });
    at.forEach(([x, y], i) => {
      const s = (f + i) % 4;
      p.put(x, y, hex('#3a2418'));
      p.put(x, y - 1, hex('#fff1c0'));
      p.put(x + (s === 1 ? 1 : s === 3 ? -1 : 0), y - 2, hex('#ffc566'));
      if (s !== 2) p.put(x, y - 3, hex('#ea8232'));
    });
    out.push({ name: `prop.candles.${k}.${f}`, img: p });
  }
  return out;
}

// ── The dead and what marks them ─────────────────────────────────────────────────────────────────────────────────

function graves(): Prop[] {
  const s = STONE.oath;
  const slab = (c: Carving, sd: (x: number, y: number) => number, box: readonly [number, number, number, number], z = 2) => {
    inside(sd, box, (x, y, d) => c.put(x, y, s, z + Math.min(1.8, -d * 0.7) + c.rough(x, y, 5) * 0.9, -0.02 + c.rough(x, y, 9) * 0.12));
    inside(sd, box, (x, y, d) => { if (d > -3.4 && d < -2.2) c.nudge(x, y, -0.9, -0.08); }, 0);
  };
  const lines = (c: Carving, x0: number, x1: number, y: number, n: number) => { for (let k = 0; k < n; k++) for (let x = x0 + (k % 2); x < x1 - ((k * 3) % 4); x++) if ((x * 7 + k * 5) % 6) c.nudge(x, y + k * 3, -0.9, -0.14); };
  const foot = (c: Carving, cx: number, b: number, half: number) => { turned(c, s, cx, b - 2, [[3, half, 2.6]], 1, { flat: true }); moss(c, 0, c.w, b - 9, b + 1, 0.42); };
  const make: Array<[number, number, Draw]> = [
    [24, 30, (c, cx, b) => { slab(c, lancet(cx, b - 18, 8, b - 1, 1.02), [cx - 8, 0, cx + 8, b - 1]); flameAt(c, s, cx, b - 14, 4, 2.4, 0.06); lines(c, cx - 4, cx + 5, b - 10, 2); foot(c, cx, b, 10); }],
    [26, 36, (c, cx, b) => {
      // A ringed cross on a stepped foot.
      for (let y = 2; y < b - 6; y++) for (let x = cx - 2; x <= cx + 2; x++) c.put(x, y, s, 3 - Math.abs(x - cx) * 0.35 + c.rough(x, y, 4) * 0.6, 0);
      for (let x = cx - 9; x <= cx + 9; x++) for (let y = 9; y <= 13; y++) c.put(x, y, s, 3.2 - Math.abs(y - 11) * 0.35 + c.rough(x, y, 4) * 0.6, 0);
      for (let y = 0; y < 24; y++) for (let x = cx - 9; x <= cx + 9; x++) { const d = Math.hypot(x - cx, y - 11); if (d > 5 && d < 7.4) c.over(x, y, s, 2.2, -0.03); }
      turned(c, s, cx, b - 7, [[3, 6, 1.4], [5, 9, 2.4]], 1, { flat: true });
      moss(c, 0, c.w, b - 12, b + 1, 0.42);
    }],
    [26, 26, (c, cx, b) => {
      // Split, its head lying at its foot.
      slab(c, (x, y) => Math.max(Math.abs(x - cx + 2 - (b - y) * 0.12) - 7, b - 13 - y + (x - cx) * 0.5 + c.rough(x, y, 3) * 3), [cx - 12, 0, cx + 12, b - 1]);
      limb(c, s, cx + 5, b - 3, 3, cx + 9, b - 2, 2.4, 3, { deep: 0.6 });
      foot(c, cx - 2, b, 10);
    }],
    [22, 40, (c, cx, b) => {
      // An obelisk with a skull.
      for (let y = 3; y < b - 6; y++) { const half = 2.4 + ((y - 3) / (b - 9)) * 3.4; for (let x = Math.ceil(cx - half); x <= cx + half; x++) c.put(x, y, s, 3 - Math.abs(x - cx) * 0.5 + c.rough(x, y, 5) * 0.6, x > cx ? -0.07 : 0.03); }
      turned(c, s, cx, 1, [[1, 0.6, 2], [2, 1.6, 2]], 1);
      skull(c, cx - 3, b - 23, 4, () => 0.3, 0.1);
      lines(c, cx - 3, cx + 4, b - 12, 2);
      turned(c, s, cx, b - 7, [[2, 8, 2], [6, 9, 3]], 1, { flat: true });
      moss(c, 0, c.w, b - 12, b + 1, 0.4);
    }],
    [28, 24, (c, cx, b) => {
      // Sunk and leaning.
      const sd = lancet(0, -13, 8, 6, 1.02);
      for (let y = 0; y <= b - 1; y++) for (let x = 0; x < c.w; x++) { const X = x - cx, Y = y - b; const u = X * 0.96 + Y * 0.27, v = -X * 0.27 + Y * 0.96; const d = sd(u, v); if (d < 0) c.put(x, y, s, 2 + Math.min(1.8, -d * 0.7) + c.rough(x, y, 5) * 0.9, d > -3.4 && d < -2.2 ? -0.1 : 0); }
      moss(c, 0, c.w, b - 10, b + 1, 0.46);
    }],
  ];
  return make.map(([w, h, d], i) => ({ name: `prop.grave.${i}`, img: piece(w, h, 30 + i, d) }));
}

function statues(): Prop[] {
  const s = STAND;
  const plinth = (c: Carving, cx: number, b: number, seed: number) => {
    turned(c, s, cx, b - 17, [[2, 15, 2.4], [1, 13, 1]], 1, { flat: true, t: 0.04 });
    for (let y = b - 14; y < b - 4; y++) for (let x = cx - 13; x <= cx + 13; x++) c.put(x, y, s, 1.4 + c.rough(x, y, 5) * 0.7, -0.03);
    for (let x = cx - 9; x <= cx + 9; x++) for (const y of [b - 12, b - 6]) c.nudge(x, y, -0.8, -0.1);
    for (let x = cx - 7; x < cx + 8; x++) if ((x * 5 + seed) % 7 > 1) c.nudge(x, b - 9, -0.8, -0.14);
    turned(c, s, cx, b - 4, [[1, 14, 1.6], [4, 16, 2.8]], 1, { flat: true });
  };
  const make: Array<[number, number, Draw]> = [
    [44, 78, (c, cx, b) => { plinth(c, cx, b, 1); knight(c, s, cx, b - 17, 58, 1, { headless: true }); moss(c, 0, c.w, b - 40, b + 1, 0.16); }],
    [40, 72, (c, cx, b) => { plinth(c, cx, b, 2); mourner(c, s, cx, b - 17, 52, 1, { turn: 1 }); moss(c, 0, c.w, b - 40, b + 1, 0.16); }],
    [54, 82, (c, cx, b) => { plinth(c, cx, b, 3); angel(c, s, cx, b - 17, 60, 0, { brokenWing: 1 }); moss(c, 0, c.w, b - 40, b + 1, 0.16); }],
    [44, 82, (c, cx, b) => { plinth(c, cx, b, 4); knight(c, s, cx, b - 17, 62, 1); moss(c, 0, c.w, b - 40, b + 1, 0.16); }],
  ];
  return make.map(([w, h, d], i) => ({ name: `prop.statue.${i}`, img: piece(w, h, 50 + i, d) }));
}

function bones(): Prop[] {
  const make: Draw[] = [
    (c, cx, b, r) => { longBone(c, cx - 13, b - 3, 13, 1); longBone(c, cx + 1, b - 2, 11, 1, 0.1); skull(c, cx - 2, b - 7, 3, r); stamp(c, BONE, cx + 7, b - 5, ['.5555.', '5....5', '.5555.'], 2, 0.4); },
    (c, cx, b, r) => { for (let k = 0; k < 5; k++) for (let a = 0; a < 3; a += 0.12) c.put(cx - 9 + k * 3 + Math.cos(a) * 1.4, b - Math.sin(a) * (6 - k * 0.5), BONE, 2 + k * 0.1, 0.06 - k * 0.03); longBone(c, cx + 5, b - 2, 10, 1.4, 0.05); skull(c, cx + 4, b - 8, 3, r, 0.04); },
    (c, cx, b, r) => { skull(c, cx - 11, b - 7, 2, r, 0.06); skull(c, cx - 3, b - 7, 3, r); skull(c, cx + 4, b - 7, 2, r, 0.1); skull(c, cx - 7, b - 13, 3, r, 0.04); skull(c, cx + 1, b - 13, 2.6, r, 0.12); longBone(c, cx + 5, b - 2, 9, 4); },
  ];
  return make.map((d, i) => ({ name: `prop.bones.${i}`, img: piece(34, 18, 60 + i, d) }));
}

function runestones(): Prop[] {
  const G = [['..X..', '.X.X.', 'X...X', '..X..', '..X..', '.XXX.', '..X..'], ['X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X....', 'X....'], ['..X..', '.XXX.', 'X.X.X', '..X..', '..X..', '.X.X.', 'X...X']];
  const out: Prop[] = [];
  G.forEach((g, k) => {
    for (const f of [0, 1]) {
      const p = piece(24, 36, 70 + k, (c, cx, b) => {
        // A standing stone, shouldered, never quite straight.
        const lean = [-0.08, 0.06, 0][k];
        for (let y = 2; y <= b; y++) {
          const v = (b - y) / (b - 2);
          const half = 8.4 - v * 1.8 - Math.max(0, v - 0.76) * [16, 10, 22][k] + c.rough(y * 3, k * 50, 5) * 2.2;
          for (let x = Math.ceil(cx + v * b * lean - half); x <= cx + v * b * lean + half; x++) { const u = (x - cx - v * b * lean) / half; c.put(x, y, STONE.oath, 2 + Math.sqrt(Math.max(0, 1 - u * u)) * 3.4 + c.rough(x, y, 6) * 1.6, 0); }
        }
        g.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'X') { const x = cx - 2 + i + Math.round((b - 24 - j) * 0); c.put(x, b - 25 + j * 2, SOUL, 3, f ? 0.34 : 0.06); c.put(x, b - 24 + j * 2, SOUL, 3, f ? 0.2 : -0.06); } }));
        moss(c, 0, c.w, b - 14, b + 1, 0.42);
      });
      out.push({ name: `prop.runestone.${k}.${f}`, img: p });
    }
  });
  return out;
}

function tablets(): Prop[] {
  return [0, 1].map((f) => ({
    name: `prop.tablet.${f}`,
    img: piece(30, 38, 80, (c, cx, b) => {
      const s = STAND;
      const sd = lancet(cx, b - 22, 11, b - 5, 1.1);
      inside(sd, [cx - 11, 0, cx + 11, b - 5], (x, y, d) => { const rim = d > -2.6; c.put(x, y, s, rim ? 4 : 2.2 + c.rough(x, y, 5) * 0.5, rim ? 0.04 : -0.06); });
      // Letters that hold a light of their own.
      for (let k = 0; k < 5; k++) for (let x = cx - 6 + (k === 0 ? 2 : 0); x <= cx + 6 - (k === 0 ? 2 : 0); x++) if ((x * 11 + k * 7) % 5 > 0 && !((x + k) % 4 === 0)) c.put(x, b - 25 + k * 4, GOLD, 1.4, f ? 0.26 : 0.04);
      for (let k = 0; k < 5; k++) for (let x = cx - 6; x <= cx + 6; x += 3) if ((x * 3 + k) % 4 === 0) c.put(x, b - 24 + k * 4, GOLD, 1.4, f ? 0.2 : 0);
      turned(c, s, cx, b - 5, [[2, 12, 2], [4, 14, 3]], 1, { flat: true, t: 0.02 });
      moss(c, 0, c.w, b - 8, b + 1, 0.3);
    }),
  }));
}

function shrines(): Prop[] {
  return [0, 1, 2, 3, 4].map((f) => {
    const p = piece(52, 70, 90, (c, cx, b) => {
      const s = STAND;
      // A canopied niche with a mourner in it, and a bowl of fire held out before her.
      for (let y = b - 58; y < b - 7; y++) for (let x = cx - 18; x <= cx + 8; x++) c.put(x, y, s, 0.6 + c.rough(x, y, 6) * 0.6, -0.06);
      niche(c, s, cx - 5, b - 8, 8, b - 38, 1, { deep: 5, k: 1.3, sill: false, gable: true });
      mourner(c, s, cx - 5, b - 9, 34, -2, { turn: 1, t: 0.08 });
      for (const x of [cx - 18, cx + 8]) { for (let y = b - 48; y < b - 7; y++) for (let i = -2; i <= 2; i++) c.over(x + i, y, s, 3 - Math.abs(i) * 0.7, 0.02); turned(c, s, x, b - 55, [[5, 0.8, 3], [2, 2.6, 4], [2, 3.4, 4]], 1); }
      // The bowl.
      turned(c, IRON, cx + 17, b - 28, [[2, 7.4, 2], [2, 6.4, 1.4], [2, 4.4, 0.6]], 3, { t: 0.1 });
      limb(c, IRON, cx + 17, b - 22, 1.4, cx + 17, b - 7, 1.6, 3, { t: 0.04 });
      turned(c, s, cx, b - 7, [[2, 22, 2], [2, 23, 1], [4, 25, 3]], 1, { flat: true, t: 0.02 });
      for (let x = cx - 20; x < cx + 20; x++) if ((x * 5) % 7 > 1) c.nudge(x, b - 4, -0.8, -0.12);
      moss(c, 0, c.w, b - 14, b + 1, 0.2);
    }, f ? { warm: (x, y) => Math.max(0, 1 - Math.hypot(x - 43, y - 38) / 34) * 0.9, warmth: hex('#d0702e') } : {});
    if (f) blaze(p, 43, 41, 11, 20, f - 1, 4, 9);
    else for (let i = -4; i <= 4; i++) p.put(43 + i, 41, hex(i % 2 ? '#3a2a28' : '#241a1c'));
    return { name: `prop.shrine.${f}`, img: p, ax: 3 };
  });
}

function doors(): Prop[] {
  return [
    ...[STONE.crypt, STONE.moon].map((near, i): Prop => ({
      name: `prop.door.${i}`,
      img: piece(56, 74, 100 + i, (c, cx, b) => {
        const s = i ? STONE.oath : STONE.cryptNear;
        void near;
        const sd = lancet(cx, b - 28, 13, b, 1.32);
        // Splayed orders of moulding, a shaft either side with its capital, a hood over it all.
        inside(sd, [cx - 13, 0, cx + 13, b], (x, y, d) => {
          const plank = ((x - cx + 40) % 5) === 0;
          c.put(x, y, WOOD, -3 - (plank ? 1.2 : 0) + c.rough(x * 3, y * 0.6, 5) * 0.8 + Math.max(0, 1.4 + d) * -0.6, 0.1 + ((Math.floor((x - cx + 40) / 5) * 37) % 5) * 0.022 - 0.05 - Math.max(0, d + 3) * 0.05);
        });
        mould(c, s, sd, [cx - 13, b - 50, cx + 13, b], [{ from: 0, to: 2, z: -0.6, as: 'cove', t: -0.08 }, { from: 2, to: 4.4, z: 1.2, as: 'roll' }, { from: 4.4, to: 5.6, z: 0, as: 'flat', t: -0.08 }, { from: 5.6, to: 8, z: 2, as: 'roll', t: 0.02 }, { from: 8, to: 10.4, z: 2.6, as: 'flat', t: 0.03 }], { stones: 15, cx, cy: b - 28, base: b });
        for (const d of [-1, 1]) { turned(c, s, cx + d * 18, b - 32, [[2, 4.4, 2.4], [2, 3.4, 1.6], [1, 2.6, 1]], 3, { t: 0.06 }); limb(c, s, cx + d * 18, b - 26, 2, cx + d * 18, b - 5, 2, 2.4); turned(c, s, cx + d * 18, b - 4, [[2, 3.4, 1], [3, 5, 2]], 3, { flat: true }); }
        // Iron: two strap hinges that branch, studs, a ring.
        for (const y of [b - 34, b - 11]) for (let x = cx - 12; x <= cx + 8; x++) { c.over(x, y, IRON, 1, 0.18); c.over(x, y + 1, IRON, 0.4, -0.02); if (x > cx + 2) for (const q of [-1, 1]) c.over(x, y + q * Math.round((x - cx - 2) * 0.6), IRON, 0.8, 0.1); }
        for (let y = b - 40; y < b - 2; y += 6) for (const x of [cx - 8, cx + 2]) c.put(x, y, IRON, 1.4, 0.24);
        for (let a = 0; a < 6.3; a += 0.4) c.put(cx + 9 + Math.cos(a) * 2, b - 21 + Math.sin(a) * 2.4, GOLD, 1.6, 0.02);
        turned(c, s, cx, b - 1, [[2, 20, 3]], 0, { flat: true, t: 0.05 });
        flameAt(c, GOLD, cx, b - 55, 4, 3, -0.06);
        moss(c, 0, c.w, 0, b, 0.1);
      }),
    })),
  ];
}

// ── Growing things ────────────────────────────────────────────────────────────────────────────────────────────────

function fungi(): Prop[] {
  const out: Prop[] = [];
  for (let k = 0; k < 3; k++) for (const f of [0, 1]) {
    out.push({
      name: `prop.mushroom.${k}.${f}`,
      img: piece(28, 24, 110 + k, (c, cx, b, r) => {
        const n = [3, 5, 4][k];
        for (let i = 0; i < n; i++) {
          const x = cx - 9 + (i * 18) / (n - 1) + (r() - 0.5) * 2;
          const h = 5 + r() * (k === 1 ? 7 : 11);
          const R = 2.2 + r() * 2.8;
          const lean = (r() - 0.5) * 3;
          limb(c, FUNGUS, x, b, 0.9, x + lean, b - h, 0.6, i * 0.3, { t: 0.1 });
          for (let y = -Math.ceil(R); y <= 1; y++) for (let q = -Math.ceil(R * 1.35); q <= R * 1.35; q++) {
            const e = (q / (R * 1.35)) ** 2 + (y / R) ** 2;
            if (y <= 0 && e <= 1) c.put(x + lean + q, b - h + y, FUNGUS, 3 + i * 0.3 + Math.sqrt(1 - e) * R, 0.04 + (f ? 0.06 : 0));
            else if (y === 1 && Math.abs(q) < R) c.put(x + lean + q, b - h + 1, SOUL, 2, f ? 0.42 : 0.22);
          }
          if (R > 3) { c.put(x + lean - 1, b - h - R * 0.5, SOUL, 6, 0.4); c.put(x + lean + 2, b - h - R * 0.3, SOUL, 6, 0.34); }
        }
      }),
    });
  }
  return out;
}
function frond(c: Carving, r: Ramp, x: number, y: number, len: number, dir: number, curl: number, z: number, t: number): void {
  let a = -Math.PI / 2 + dir * 0.35;
  for (let k = 0; k < len; k++) {
    x += Math.cos(a); y += Math.sin(a);
    a += (dir * curl) / len;
    c.put(x, y, r, z, t);
    const leaf = Math.round(3.4 * Math.sin(Math.PI * Math.min(1, (k + 2) / len)) + 0.4);
    for (let q = 1; q <= leaf; q++) if (k % 2 === 0) for (const s of [-1, 1]) c.over(x + Math.cos(a + s * 1.1) * -0.4 * q + Math.sin(a) * s * q * 0.9, y + Math.sin(a + s * 1.1) * 0.3 * q - Math.cos(a) * s * q * 0.9, r, z - q * 0.2, t + (s < 0 ? 0.08 : -0.12) - q * 0.02);
  }
}
function plants(): Prop[] {
  const out: Prop[] = [];
  const TURN: ReadonlyArray<readonly [string, Ramp]> = [['green', LEAF], ['red', ROSE], ['ash', LEAVES.ash], ['frost', LEAVES.frost], ['briar', LEAVES.briar], ['weed', LEAVES.weed]];
  for (const [land, ink] of TURN) for (let k = 0; k < 2; k++) out.push({ name: `prop.fern.${land}.${k}`, img: piece(36, 26, 130 + k, (c, cx, b, r) => { const n = 6 + (k % 2) * 2; for (let i = 0; i < n; i++) { const q = (i / (n - 1)) * 2 - 1; frond(c, ink, cx + q * 3, b, 13 + r() * 6 - Math.abs(q) * 3, q || 0.1, 0.9 + Math.abs(q) * 1.1, 3 - Math.abs(q) * 2, 0.04 - Math.abs(q) * 0.08); } }, { gain: 0.2 }) });
  for (const land of Object.keys(LEAVES)) for (let k = 0; k < 2; k++) out.push({
    name: `prop.bush.${land}.${k}`,
    img: piece(48, 32, 140 + k * 5, (c, cx, b, r) => {
      // Stems first, then clumps from the back to the front, wide at the foot.
      for (let i = 0; i < 6; i++) limb(c, WOOD, cx + (i - 2.5) * 2, b, 1, cx + (i - 2.5) * 6, b - 12 - r() * 5, 0.6, 1, { t: -0.12 });
      const n = 7 + k * 2;
      const clumps = Array.from({ length: n }, (_v, i) => { const u = (i / (n - 1)) * 2 - 1, q = r(); return [cx + u * (13 + k * 2), b - 7 - (1 - u * u) * (6 + q * 5), 5.4 + (1 - Math.abs(u)) * 2.4 + q, q * 2] as const; }).sort((p, q) => p[1] - q[1]);
      foliage(c, LEAVES[land], [...clumps, [cx - 7, b - 5, 5.6, 3], [cx + 8, b - 5, 5.2, 3]], 3, r, { thick: 1.2, t: 0.02 });
    }),
  });
  for (let k = 0; k < 4; k++) out.push({
    name: `prop.rock.${k}`,
    img: piece(40, 24, 150 + k, (c, cx, b, r) => {
      const n = 2 + (k % 3);
      for (let i = 0; i < n; i++) {
        const x = cx + (i - (n - 1) / 2) * 11 + (r() - 0.5) * 4, R = 6 + r() * 5, H = 7 + r() * (i === 1 ? 11 : 6);
        for (let y = Math.floor(b - H); y <= b; y++) for (let q = Math.floor(-R); q <= R; q++) {
          // A worn boulder: a dome knocked flat here and there.
          const u = q / R, v = (b - y) / H;
          const dome = 1 - Math.abs(u) ** 2.6 - v ** 2.4 + c.rough(x + q, y, 7) * 0.24;
          if (dome <= 0) continue;
          const f = Math.min(Math.sqrt(dome), 1.02 - v * 0.42 - u * 0.2, 0.98 + u * 0.5, 1.04 - u * 0.62);
          c.over(x + q, y, STONE.oath, f * 7 + c.rough(x + q, y, 4) * 1.1 + i * 0.2, -0.02);
        }
      }
      moss(c, 0, c.w, 0, b + 1, 0.2);
    }),
  });
  return out;
}

/** A dead tree: a trunk that twists out of its roots and forks until the twigs give out. */
function trees(): Prop[] {
  const BARK = ramp('0a0a10 15141c 23212a 353139 4b454b 655c5d 857a74 a89d92');
  return [0, 1, 2].map((k) => ({
    name: `prop.deadtree.${k}`,
    img: piece(108, 128, 160 + k, (c, cx, b, r) => {
      const grow = (x: number, y: number, a: number, len: number, R: number, deep: number) => {
        const bend = (r() - 0.5) * 0.9;
        const n = Math.max(3, Math.round(len / 4));
        for (let i = 0; i < n; i++) {
          const x1 = x + Math.cos(a) * (len / n), y1 = y + Math.sin(a) * (len / n);
          const R1 = R * (1 - 0.34 / n);
          limb(c, BARK, x, y, R, x1, y1, R1, 2 + R, { t: deep > 2 ? -0.06 : 0 });
          x = x1; y = y1; R = R1; a += bend / n + (r() - 0.5) * 0.16;
          if (deep > 0 && deep < 4 && r() < 0.24) twig(x, y, a + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.5), 5 + r() * 7);
        }
        if (R < 0.62 || deep > 5) return;
        const kids = deep === 0 ? 3 : 2;
        for (let q = 0; q < kids; q++) grow(x, y, a + (q - (kids - 1) / 2) * (0.75 + r() * 0.35) + (r() - 0.5) * 0.3 - Math.sin(a + Math.PI / 2) * 0.12, len * (0.6 + r() * 0.2), R * (0.62 + r() * 0.12), deep + 1);
      };
      const twig = (x: number, y: number, a: number, len: number) => { for (let i = 0; i < len; i++) { c.over(x, y, BARK, 2, 0.02); x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.4; } };
      grow(cx + (k - 1) * 4, b - 6, -Math.PI / 2 + (k - 1) * -0.14, 38 - k * 3, 5.4, 0);
      for (let q = -3; q <= 3; q++) limb(c, BARK, cx + (k - 1) * 4 + q * 1.3, b - 11 + Math.abs(q), 2.6, cx + (k - 1) * 4 + q * 5.4, b + 1, 1, 4 - Math.abs(q) * 0.5);
      // The bark's furrows, a hollow in the trunk.
      for (let y = b - 50; y < b; y++) for (let x = cx - 20; x < cx + 20; x++) if (Math.sin((x + Math.sin(y / 7) * 2) * 2.4) > 0.55) c.nudge(x, y, -0.7, -0.05);
      egg(c, BARK, cx + (k - 1) * 3, b - 28, 1.6, 3.4, 0, 0, 0);
      for (let y = b - 31; y < b - 25; y++) for (let x = -1; x <= 1; x++) c.put(cx + (k - 1) * 3 + x, y, BARK, 1, -0.5);
      moss(c, 0, c.w, b - 30, b + 1, 0.24);
    }),
  }));
}

// ── Things made ───────────────────────────────────────────────────────────────────────────────────────────────────

const plank = (c: Carving, x0: number, y0: number, w: number, h: number, z: number, o: { along?: boolean; t?: number; r?: Ramp } = {}) => {
  const { along = true, t = 0, r = WOOD } = o;
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const e = Math.min(x - x0, x0 + w - 1 - x, y - y0, y0 + h - 1 - y);
    c.put(x, y, r, z + Math.min(1, e) * 0.8 + c.rough(along ? x * 0.4 : x * 2.4, along ? y * 2.4 : y * 0.4, 5) * 1.4, 0.06 + t);
  }
};

function made(): Prop[] {
  const out: Prop[] = [];
  const add = (name: string, w: number, h: number, seed: number, d: Draw, o: LitOptions & { ink?: boolean; ax?: number; ay?: number } = {}) => out.push({ name, img: piece(w, h, seed, d, o), ax: o.ax, ay: o.ay });
  add('prop.signpost.0', 34, 32, 170, (c, cx, b) => {
    limb(c, WOOD, cx - 1, b, 1.7, cx, 2, 1.4, 1, { t: 0.02 });
    plank(c, cx - 13, 5, 25, 6, 4, { t: 0.05 });
    for (const [x, y] of [[12, 6], [13, 7], [13, 8], [12, 9]]) c.put(cx + x, y, WOOD, 4, 0.1);
    plank(c, cx - 9, 13, 21, 6, 4, { t: -0.03 });
    for (const [x, y] of [[-10, 14], [-11, 15], [-11, 16], [-10, 17]]) c.put(cx + x, y, WOOD, 4, 0.05);
    for (let x = cx - 9; x < cx + 9; x++) if ((x * 7) % 6 > 1) c.put(x, 8, WOOD, 3, -0.3);
    for (let x = cx - 6; x < cx + 9; x++) if ((x * 5) % 6 > 1) c.put(x, 16, WOOD, 3, -0.3);
    for (const y of [7, 15]) c.put(cx, y, IRON, 6, 0.3);
    moss(c, 0, c.w, b - 10, b + 1, 0.3);
  });
  for (const f of [0, 1]) add(`prop.milestone.${f}`, 26, 32, 172, (c, cx, b) => {
    const s = STONE.oath;
    inside(lancet(cx, b - 18, 8, b - 3, 1.04), [cx - 8, 0, cx + 8, b - 3], (x, y, d) => c.put(x, y, s, 2 + Math.min(2.2, -d * 0.8) + c.rough(x, y, 5), 0));
    flameAt(c, f ? GOLD : s, cx, b - 13, 4.4, 3.6, f ? 0.14 : -0.14);
    for (let x = cx - 5; x <= cx + 5; x++) if ((x + 40) % 4) c.nudge(x, b - 8, -0.8, -0.14);
    turned(c, s, cx, b - 4, [[2, 10, 2], [3, 11, 3]], 1, { flat: true });
    moss(c, 0, c.w, b - 8, b + 1, 0.36);
  });
  add('prop.anvil.0', 28, 24, 174, (c, cx, b) => {
    for (let y = b - 9; y <= b; y++) for (let x = cx - 8; x <= cx + 8; x++) c.put(x, y, WOOD, 3 - Math.abs(x - cx) * 0.22 + c.rough(x * 2.4, y * 0.5, 4), y === b - 9 ? 0.2 : 0.02);
    for (const y of [b - 7, b - 2]) for (let x = cx - 8; x <= cx + 8; x++) c.put(x, y, IRON, 4 - Math.abs(x - cx) * 0.22, 0.08);
    turned(c, IRON, cx, b - 14, [[3, 4, 2], [2, 6.4, 2.6]], 3, { flat: true, t: 0.04 });
    for (let x = cx - 12; x <= cx + 9; x++) { const taper = x < cx - 6 ? (cx - 6 - x) * 0.5 : 0; for (let y = b - 20 + Math.round(taper * 0.2); y < b - 14 - taper; y++) c.put(x, y, IRON, 6 - (y - b + 20) * 0.3, y <= b - 20 + taper * 0.2 ? 0.34 : 0.06); }
  });
  for (const f of [0, 1]) add(`prop.lectern.${f}`, 28, 32, 176, (c, cx, b) => {
    limb(c, WOOD, cx, b - 3, 1.8, cx, b - 17, 1.8, 2, { t: 0.05 });
    turned(c, WOOD, cx, b - 11, [[1, 3, 1], [2, 3.6, 1.6], [1, 3, 1]], 2, { t: 0.1 });
    turned(c, WOOD, cx, b - 3, [[1, 5, 1.6], [3, 8, 2.4]], 1, { flat: true, t: 0.06 });
    for (let j = 0; j < 4; j++) for (let x = cx - 10 + j; x <= cx + 10 - j; x++) c.put(x, b - 20 + j, WOOD, 5 - j * 0.5, 0.08 - j * 0.04);
    // An open book: two leaves that swell, a ribbon.
    for (let x = cx - 10; x <= cx + 10; x++) { const u = Math.abs(x - cx) / 10; const lift = Math.round(Math.sin(u * 2.6) * 2.4); for (let y = b - 25 - lift; y < b - 20; y++) { const ink = y > b - 24 - lift && y < b - 21 && (x * 5 + y * 3) % 5 > 1 && u > 0.14 && u < 0.86; c.put(x, y, BONE, 6 + lift * 0.4, x === cx ? -0.2 : ink ? 0.04 : 0.32); } }
    for (let y = b - 20; y < b - 15; y++) c.put(cx + 3, y, CLOTH, 7, 0.16);
    if (f) for (const [x, y] of [[-6, -29], [3, -30], [7, -28]]) c.put(cx + x, b + y, SOUL, 6, 0.4);
  });
  add('prop.pedestal.0', 24, 14, 178, (c, cx, b) => {
    const s = STAND;
    turned(c, s, cx, b - 12, [[2, 9, 2.6], [1, 7, 1]], 1, { flat: true, t: 0.07 });
    for (let y = b - 9; y < b - 2; y++) for (let x = cx - 6; x <= cx + 6; x++) c.put(x, y, s, 2.6 - Math.abs(x - cx) * 0.12 - (x === cx - 3 || x === cx + 3 ? 0.9 : 0), 0);
    turned(c, s, cx, b - 2, [[1, 8, 2], [2, 10, 3]], 1, { flat: true });
  });
  add('prop.barrel.0', 22, 24, 180, (c, cx, b) => {
    for (let y = b - 20; y <= b; y++) { const half = 7.4 + Math.sin(((y - b + 20) / 20) * Math.PI) * 1.8; for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = (x - cx) / half; const st = Math.floor((Math.asin(Math.max(-1, Math.min(1, u))) + 1.6) * 2.6); const hoop = [2, 3, 8, 14, 18, 19].includes(y - b + 20); c.put(x, y, hoop ? IRON : WOOD, Math.sqrt(1 - u * u * 0.96) * 6 + (hoop ? 0.8 : 0) + c.rough(x * 2, y * 0.4, 5) * 0.8, (hoop ? 0.02 : 0.08) + ((st * 37) % 5) * 0.02 - 0.04); } }
    for (let x = cx - 6; x <= cx + 6; x++) c.put(x, b - 20, WOOD, 3, -0.12);
  });
  add('prop.urn.0', 18, 20, 182, (c, cx, b) => {
    const CLAY = ramp('120c0c 241614 3e2720 5d3d2e 7e5740 a37757 c79d77');
    turned(c, CLAY, cx, b - 17, [[2, 4.4, 2], [2, 3, 0.6], [1, 4, 0.8]], 2, { t: 0.06 });
    for (let y = b - 13; y <= b - 1; y++) { const v = (y - b + 13) / 12; const half = 3.6 + Math.sin(Math.min(1, v * 1.15 + 0.1) * Math.PI * 0.92) * 3.8; for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = (x - cx) / half; c.over(x, y, CLAY, 2 + Math.sqrt(Math.max(0, 1 - u * u)) * 5, [3, 7].includes(y - b + 13) ? -0.14 : ((x + y) % 4 === 0 && y - b + 13 === 5) ? 0.2 : 0); } }
    turned(c, CLAY, cx, b - 1, [[2, 3.6, 2]], 1);
    for (const d of [-1, 1]) for (const [x, y] of [[5, -14], [6, -13], [6, -12], [6, -11]]) c.put(cx + d * x, b + y, CLAY, 4, 0.02);
  });
  add('prop.swordstone.0', 26, 38, 184, (c, cx, b) => {
    for (let y = b - 30; y < b - 6; y++) for (let x = -1; x <= 1; x++) c.put(cx + x, y, IRON, 5 - Math.abs(x), x < 0 ? 0.42 : x === 0 ? 0.2 : -0.02);
    for (let x = cx - 6; x <= cx + 6; x++) { c.put(x, b - 31, GOLD, 6, 0.16); c.put(x, b - 30, GOLD, 5, -0.12); }
    limb(c, WOOD, cx, b - 32, 1.1, cx, b - 35, 1.1, 5, { t: 0.1 });
    egg(c, GOLD, cx, b - 36, 1.6, 1.6, 6, 1, 0.1);
    for (let y = b - 8; y <= b; y++) for (let x = cx - 11; x <= cx + 11; x++) if (Math.abs(x - cx) < 5 + (y - b + 8) * 0.9) c.over(x, y, STONE.oath, 6 - Math.abs(x - cx) * 0.3 + c.rough(x, y, 5) * 2, 0);
    moss(c, 0, c.w, b - 9, b + 1, 0.42);
  });
  add('prop.cross.0', 26, 34, 186, (c, cx, b) => {
    limb(c, WOOD, cx - 1, b, 1.9, cx + 1, 3, 1.6, 1, { t: 0.04 });
    limb(c, WOOD, cx - 9, 12, 1.4, cx + 10, 9, 1.4, 2, { t: 0.06 });
    for (let k = 0; k < 4; k++) { c.put(cx - 1 + k, 8 + k, BONE, 6, 0.04); c.put(cx + 2 - k, 8 + k, BONE, 6, -0.06); }
    // A rag of someone's cloak.
    for (let j = 0; j < 12; j++) for (let i = 0; i < 6 - Math.floor(j / 4); i++) c.over(cx - 8 + i + Math.round(Math.sin(j / 3)), 13 + j, CLOTH, 3 + Math.sin(i * 1.7), -0.02 - j * 0.012);
    for (let y = b - 4; y <= b; y++) for (let x = cx - 9; x <= cx + 9; x++) if (Math.abs(x - cx) < 4 + (y - b + 4) * 1.4) c.over(x, y, STONE.moon, 3 + c.rough(x, y, 3) * 4, -0.06);
  });
  add('prop.tomb.0', 26, 30, 188, (c, cx, b) => { const s = STONE.oath; inside(lancet(cx, b - 16, 8, b - 2, 1.3), [cx - 8, 0, cx + 8, b - 2], (x, y, d) => c.put(x, y, s, 2 + Math.min(1.8, -d * 0.7) + c.rough(x, y, 5) * 0.9, d > -3.2 && d < -2.2 ? -0.1 : 0)); skull(c, cx - 3, b - 19, 4, () => 0.1, 0.06); turned(c, s, cx, b - 3, [[4, 10, 2.6]], 1, { flat: true }); moss(c, 0, c.w, b - 10, b + 1, 0.4); });
  // What is left of a colonnade: a drum on its base, broken lower or higher, its fallen half beside it.
  for (const k of [0, 1, 2]) add(`prop.pillar-base.${k}`, 40, 40, 240 + k, (c, cx, b) => {
    const s = [STONE.oath, STONE.moon, STONE.oath][k];
    const x0 = cx - 5;
    const h = [24, 13, 31][k];
    for (let y = b - 9 - h; y < b - 8; y++) for (let x = x0 - 6; x <= x0 + 6; x++) {
      const u = (x - x0) / 6.6;
      // Broken on a slant, with a tooth or two.
      if (y < b - 9 - h + 4 + (x - x0) * [0.5, -0.4, 0.62][k] + c.rough(x * 2, 3, 3) * 3) continue;
      const flute = Math.sin((Math.asin(u) / Math.PI) * 9 * Math.PI) * 0.7;
      c.put(x, y, s, 2 + Math.sqrt(1 - u * u) * 5 + flute, (y - b + 200) % 11 === 0 ? -0.2 : c.rough(x, y, 6) * 0.12);
    }
    turned(c, s, x0, b - 8, [[2, 7.6, 3], [2, 8.6, 3.4], [1, 7.4, 2.6]], 1, { t: 0.02 });
    ashlar(c, s, x0 - 10, b - 3, 21, 4, { z: 2, high: [4, 5], long: [9, 13], seed: 33 + k });
    if (k !== 1) for (let y = b - 9; y <= b; y++) for (let x = cx + 6; x <= cx + 17; x++) { const v = (y - b + 4.5) / 5; if (Math.abs(v) < 1 && x > cx + 7 + Math.abs(v) * 1.6 + c.rough(3, y, 2) * 2) c.over(x, y, s, 2 + Math.sqrt(1 - v * v) * 4 + Math.sin(y * 2.1) * 0.7, x === cx + 13 ? -0.2 : 0); }
    else for (const [x, r] of [[cx + 8, 3], [cx + 13, 2]] as const) egg(c, s, x, b - r + 1, r + 0.6, r, 3, 1, 0);
    moss(c, 0, c.w, b - 12, b + 1, [0.34, 0.5, 0.2][k]);
  });
  // The road's own lamps, dead since the towns stopped sending a man to light them.
  for (const k of [0, 1]) add(`prop.lamppost.${k}`, 34, 60, 246 + k, (c, cx, b) => {
    const lean = k ? 3 : -4;
    turned(c, STONE.oath, cx, b - 6, [[2, 4.6, 1.6], [2, 6, 2], [3, 7.4, 2.4]], 1, { flat: true });
    limb(c, IRON, cx, b - 6, 1.7, cx + lean, b - 46, 1.2, 2, { t: 0.06 });
    turned(c, IRON, cx + Math.round(lean * 0.4), b - 23, [[1, 2.4, 1], [2, 3, 1.6], [1, 2.4, 1]], 2, { t: 0.1 });
    // A crook, and the cage hanging from it with its door open.
    const d = k ? 1 : -1;
    let [px, py] = [cx + lean, b - 46];
    for (let i = 1; i <= 8; i++) { const a = (i / 8) * Math.PI * 0.92; const x = cx + lean + d * (5 - Math.cos(a) * 5), y = b - 46 - Math.sin(a) * 7; limb(c, IRON, px, py, 1.1, x, y, 1, 2, { t: 0.08 }); [px, py] = [x, y]; }
    const lx = Math.round(px), ly = Math.round(py);
    c.put(lx, ly + 1, IRON, 3, 0.2); c.put(lx, ly + 2, IRON, 3, -0.05);
    for (let j = 0; j < 4; j++) for (let x = -j - 1; x <= j + 1; x++) c.put(lx + x, ly + 3 + j, IRON, 5 - Math.abs(x) * 0.4, j === 3 ? -0.12 : 0.1);
    for (let j = 0; j < 10; j++) for (let x = -4; x <= 4; x++) { const bar = Math.abs(x) === 4 || x === 0 || j === 9; if (bar && !(x === d * 4 && j > 2 && j < 8)) c.put(lx + x, ly + 7 + j, IRON, 4, j === 9 ? 0.16 : 0.04); }
    if (k) for (let j = 0; j < 12; j++) c.over(lx - 2 + Math.round(Math.sin(j * 0.7)), ly + 17 + j, CLOTH, 2, -0.02 - j * 0.01);
    moss(c, 0, c.w, b - 8, b + 1, 0.14);
  });
  // Arms on a stand.
  add('prop.rack.0', 42, 44, 190, (c, cx, b) => {
    for (const x of [cx - 17, cx + 16]) limb(c, WOOD, x, b, 1.8, x, 5, 1.6, 2, { t: 0.05 });
    const blade = (x: number, y0: number, y1: number, w = 1) => { for (let y = y0; y < y1; y++) for (let i = -w; i <= w; i++) c.put(x + i, y, IRON, 5 - Math.abs(i), i < 0 ? 0.4 : i === 0 ? 0.2 : 0); };
    blade(cx - 11, 9, b - 14); for (let x = -4; x <= 4; x++) c.put(cx - 11 + x, b - 14, GOLD, 6, 0.1); limb(c, WOOD, cx - 11, b - 13, 1, cx - 11, b - 8, 1, 5, { t: 0.1 });
    limb(c, WOOD, cx - 3, b - 4, 1, cx - 3, 6, 0.9, 5, { t: 0.12 }); for (let j = 0; j < 8; j++) for (let i = -Math.round(3 - Math.abs(j - 4) * 0.7); i <= 3 - Math.abs(j - 4) * 0.7; i++) c.put(cx - 3 + i, 1 + j, IRON, 6, i < 0 ? 0.4 : 0.1);
    limb(c, WOOD, cx + 4, b - 4, 1.1, cx + 4, 6, 1, 5, { t: 0.12 }); for (let j = 0; j < 9; j++) for (let i = 1; i <= 6 - Math.abs(j - 4) * 0.5; i++) c.put(cx + 4 + i, 7 + j, IRON, 6 + i * 0.2, i > 4 ? 0.4 : 0.08);
    egg(c, WOOD, cx + 11, b - 20, 5.4, 6.6, 3, 0.7, 0.1); for (let a = 0; a < 6.3; a += 0.12) c.put(cx + 11 + Math.cos(a) * 5.4, b - 20 + Math.sin(a) * 6.6, IRON, 6, 0.16); egg(c, IRON, cx + 11, b - 20, 1.8, 2, 7, 1, 0.24);
    plank(c, cx - 19, b - 9, 38, 4, 7); plank(c, cx - 19, 15, 38, 3, 4.6, { t: -0.02 });
  });
  for (let k = 0; k < 3; k++) add(`prop.bookshelf.${k}`, 50, 84, 192 + k, (c, cx, b, r) => {
    // A press as tall as the wall allows: carved cornice, five shelves, and what scholars leave about.
    for (let y = 6; y <= b; y++) for (let x = cx - 24; x <= cx + 23; x++) c.put(x, y, WOOD, -3, -0.26);
    const BIND = [CLOTH, ramp('0d1212 16221f 23372f 345144 4b6e5b 6d8f77'), ramp('0f0d18 1c1830 2f2850 463d74 665b98 8d82bb'), ramp('140e0b 2a1c14 473021 684a33 8b684a b08c66'), BONE];
    for (let s = 0; s < 5; s++) {
      const floor = 21 + s * 14;
      for (let x = cx - 21; x < cx + 20; ) {
        const roll = r();
        if (roll < 0.1) { x += 3 + Math.floor(r() * 4); continue; }
        if (roll < 0.15 && x < cx + 12) { skull(c, x, floor - 8, -1, r, 0.12); x += 8; continue; }
        const w = 2 + Math.floor(r() * 3), h = 7 + Math.floor(r() * 5), bind = BIND[Math.floor(r() * BIND.length)], tone = (r() - 0.5) * 0.16;
        for (let i = 0; i < w && x + i < cx + 21; i++) for (let j = 0; j < h; j++) c.put(x + i, floor - 1 - j, j === 2 || j === h - 3 ? GOLD : bind, -0.6 - Math.abs(i - (w - 1) / 2) * 0.7, tone + (j === h - 1 ? 0.1 : 0) - (j === 2 || j === h - 3 ? 0.18 : 0.02));
        x += w + (r() < 0.12 ? 1 : 0);
      }
      plank(c, cx - 22, floor, 44, 2, 1.4, { t: 0.02 });
    }
    for (const x of [cx - 24, cx + 21]) { plank(c, x, 6, 3, b - 5, 2.4, { along: false }); for (let y = 16; y < b; y += 14) c.put(x + 1, y, GOLD, 4, 0); }
    plank(c, cx - 25, b - 4, 50, 5, 3); plank(c, cx - 25, 4, 50, 4, 3.4, { t: 0.05 }); for (let x = cx - 22; x < cx + 22; x += 6) egg(c, WOOD, x, 2.5, 2, 2, 3, 1, 0.08);
  });
  for (let k = 0; k < 2; k++) add(`prop.banner.${k}`, 30, 66, 196 + k, (c, cx) => {
    const w = 20, x0 = cx - 10, h = 58;
    for (let x = x0 - 3; x < x0 + w + 3; x++) { c.put(x, 2, GOLD, 5, 0.1); c.put(x, 3, GOLD, 4, -0.14); }
    for (const x of [x0 - 4, x0 + w + 3]) egg(c, GOLD, x, 2.5, 1.6, 1.8, 5, 1, 0.12);
    const r = k ? ramp('0f0c1a 1c1732 2f2752 463c76 63589a 8579bd aca0dc') : CLOTH;
    for (let i = 0; i < w; i++) { const hem = h - Math.abs(i - w / 2 + 0.5) * 0.9; for (let j = 0; j < hem; j++) { const u = i / w, v = j / h; const fold = Math.sin(u * Math.PI * 4 + Math.sin(v * 3 + k) * 0.6) * (0.5 + v); const trim = i < 2 || i >= w - 2 || j > hem - 3; c.put(x0 + i, 4 + j, trim ? GOLD : r, 1.6 + fold, trim ? -0.12 : 0.02 - v * 0.05); } }
    const mid = 26; if (k) { for (let a = 0; a < 6.3; a += 0.05) for (const [R, q] of [[6, 1], [6.8, 0.6]]) c.put(cx - 0.5 + Math.cos(a) * R * q ** 0, mid + Math.sin(a) * R, GOLD, 2.6, -0.06); for (let q = 0; q < 8; q++) for (let d = 2; d < (q % 2 ? 4 : 10); d += 0.5) c.put(cx - 0.5 + Math.cos((q * Math.PI) / 4) * d, mid + Math.sin((q * Math.PI) / 4) * d, GOLD, 2.8, 0.04); egg(c, GOLD, cx - 0.5, mid, 2, 2, 3, 1, 0.1); } else { flameAt(c, GOLD, cx - 0.5, mid + 9, 9, 2.4, -0.04); }
    for (let x = x0 + 4; x < x0 + w - 4; x++) for (const y of [mid + 13, mid + 15]) c.put(x, y, GOLD, 2.4, -0.14);
  });
  add('prop.portrait.0', 38, 50, 198, (c, cx, b) => {
    for (let y = 3; y <= b; y++) for (let x = cx - 17; x <= cx + 16; x++) { const e = Math.min(x - cx + 17, cx + 16 - x, y - 3, b - y); if (e < 5) c.put(x, y, GOLD, 2 + Math.sin((e / 5) * Math.PI) * 2.4 + ((x + y) % 4 === 0 ? 0.6 : 0), -0.04); else c.put(x, y, CLOTH, -1, -0.32 + (y / b) * 0.12); }
    for (const [x, y] of [[-17, 3], [16, 3], [-17, b], [16, b]]) egg(c, GOLD, cx + x, y, 3, 3, 4, 1, 0.08);
    // The face of nobody anyone remembers: hood, mail, a light where the eyes should be.
    for (let y = 26; y < b - 5; y++) { const half = Math.min(11.5, 5 + (y - 26) * 0.7); for (let x = Math.ceil(cx - half); x <= cx + half; x++) c.put(x, y, IRON, 1 + Math.sqrt(Math.max(0, 1 - ((x - cx) / half) ** 2)) * 3, (x + y) % 2 ? -0.08 : 0.02); }
    egg(c, IRON, cx, 21, 6.4, 8, 1, 0.8, 0.04); for (let y = 16; y < 27; y++) for (let x = -4; x <= 4; x++) if ((x / 4.2) ** 2 + ((y - 21) / 5.6) ** 2 < 1) c.put(cx + x, y, IRON, 0, -0.44);
    for (const x of [-2, 2]) c.put(cx + x, 20, EMBERGLASS, 2, 0.4);
    limb(c, GOLD, cx - 6, 13.5, 0.8, cx + 6, 13.5, 0.8, 5, { t: 0.1 }); for (const x of [-5, -2, 1, 4]) c.put(cx + x, 12, GOLD, 6, 0.2);
  });
  add('prop.questboard.0', 60, 56, 200, (c, cx, b, r) => {
    for (const x of [cx - 24, cx + 23]) limb(c, WOOD, x, b, 2.4, x, 8, 2, 2, { t: 0.04 });
    for (let k = 0; k < 5; k++) plank(c, cx - 26, 12 + k * 6, 52, 6, 1, { t: -0.08 + (k % 2) * 0.03 });
    // A little shingled roof.
    for (let y = 1; y < 12; y++) { const half = 18 + y * 1.1; for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const row = Math.floor(y / 4); c.put(x, y, CLOTH, 6 + (y % 4) * 0.5, -0.12 - ((x + row * 3 + 60) % 6 === 0 ? 0.14 : 0) - (y % 4 === 3 ? 0.1 : 0)); } }
    const note = (x: number, y: number, w: number, h: number, red: boolean) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (i === w - 1 && j === h - 1) continue; const line = j > 1 && j < h - 2 && j % 2 === 0 && i > 0 && i < w - 2 && (i * 7 + j) % 5; c.put(x + i, y + j, BONE, 3.4 + (j / h) * 0.7, line ? 0.02 : 0.26); } c.put(x + Math.floor(w / 2), y, red ? CLOTH : IRON, 6, 0.3); };
    note(cx - 22, 15, 11, 13, true); note(cx - 9, 14, 13, 10, false); note(cx + 7, 15, 12, 15, true); note(cx - 8, 27, 9, 12, true); note(cx + 3, 31, 8, 9, false); note(cx - 21, 31, 10, 8, false); void r;
    plank(c, cx - 27, 41, 54, 3, 3, { t: 0.03 });
  });
  const chest = (f: number) => (c: Carving, cx: number, b: number) => {
    const half = 11;
    const box = (y0: number, y1: number, lid: boolean) => {
      for (let y = y0; y <= y1; y++) { const v = lid ? (y1 - y) / (y1 - y0) : 0; const q = half - (lid ? v * v * 2 : 0); for (let x = Math.ceil(cx - q); x <= cx + q; x++) { const strap = Math.abs(Math.abs(x - cx) - 7) < 1.2 || x < cx - q + 1.5 || x > cx + q - 1.5; c.put(x, y, strap ? IRON : WOOD, 3 + (lid ? Math.sin((1 - v) * 1.6) * 2 : 0) + (strap ? 1 : 0) + ((y - y0) % 4 === 3 && !strap ? -0.9 : 0), strap ? 0.14 : 0.1); } }
    };
    box(b - 9, b, false);
    for (let x = cx - half; x <= cx + half; x++) c.put(x, b - 10, GOLD, 5, 0.1);
    if (f === 0) { box(b - 18, b - 11, true); for (let y = b - 12; y < b - 5; y++) for (let x = -2; x <= 2; x++) c.put(cx + x, y, GOLD, 6.5 - Math.abs(x) * 0.4, 0.06); c.put(cx, b - 9, IRON, 7, -0.4); c.put(cx, b - 8, IRON, 7, -0.4); }
    else { const up = f === 1 ? 5 : 8; box(b - 13 - up, b - 11 - Math.round(up * 0.3), true); for (let y = b - 12; y < b - 9; y++) for (let x = cx - 9; x <= cx + 9; x++) c.put(x, y, GOLD, 2 + ((x * 5 + y * 3) % 4) * 0.6, 0.2 + ((x * 7 + y) % 3) * 0.08); if (f === 2) for (let i = 0; i < 6; i++) egg(c, GOLD, cx - 7 + i * 3, b - 12.5 - (i % 2), 1.8, 1.4, 3, 1, 0.24); }
  };
  for (let f = 0; f < 3; f++) add(`chest.${f}`, 28, 24, 204, chest(f));
  add('prop.window.0', 44, 76, 206, (c, cx, b) => {
    const s = STONE.oath;
    traceriedTall(c, s, cx, b - 4);
  }, { ink: false, ay: 2 });
  // Hung, not standing.
  add('prop.cobweb.0', 14, 14, 208, (c) => { for (let k = 0; k < 4; k++) for (let q = 0; q < 13; q++) c.put(Math.cos(k * 0.5) * q, Math.sin(k * 0.5) * q, IRON, 1, 0.1 - q * 0.02); }, { ink: false });
  return out;
}

/** A hall's window: moonlight in blue glass, a gold quarrel here and there. */
function traceriedTall(c: Carving, s: Ramp, cx: number, base: number): void {
  const half = 11, spring = base - 38;
  const sd = lancet(cx, spring, half, base, 1.5);
  const box = [cx - half, spring - 24, cx + half, base] as const;
  inside(sd, box, (x, y) => {
    const X = x - cx;
    const mull = Math.abs(X) < 1;
    const u = ((((X + y) % 6) + 6) % 6) === 0 || ((((X - y) % 6) + 6) % 6) === 0;
    const q = (Math.floor((X + y) / 6) * 7 + Math.floor((X - y) / 6) * 13 + 700) % 9;
    const medal = Math.hypot(X, y - spring + 6) < 6 || Math.hypot(X, y - base + 20) < 7;
    if (mull && !medal) { c.put(x, y, s, 1, 0.04); return; }
    c.put(x, y, medal ? AMBER : q === 0 ? AMBER : PANE, -3, (u ? -0.2 : 0) + ((q % 4) - 1.5) * 0.05 + 0.16 * (1 - (y - spring + 24) / 62) - (medal ? Math.hypot(X, 0) * 0.02 : 0));
  });
  for (const y of [spring + 12, spring + 26]) for (let x = cx - half; x <= cx + half; x++) c.over(x, y, IRON, 0, 0.02);
  mould(c, s, sd, box, [{ from: 0, to: 2, z: 1.4, as: 'roll' }, { from: 2, to: 3.4, z: -0.4, as: 'flat', t: -0.1 }, { from: 3.4, to: 6.6, z: 1.6, as: 'flat', t: 0.02 }], { stones: 15, cx, cy: spring, base });
  turned(c, s, cx, base, [[2, half + 8, 3], [2, half + 6, 1.6]], 0, { flat: true, t: 0.05 });
}

/** The Bonfire: a sword in a heap of ash and bone, stones round it, and the fire that keeps the road. */
function bonfires(): Prop[] {
  return [0, 1, 2, 3, 4, 5, 6, 7].map((f) => {
    const p = piece(64, 72, 220, (c, cx, b, r) => {
      for (let y = b - 9; y <= b; y++) for (let x = cx - 22; x <= cx + 22; x++) { const u = (x - cx) / 22; const top = b - 9 * (1 - u * u) + c.rough(x, 9, 4) * 3; if (y >= top) c.put(x, y, STONE.vow, 2 + (y - top) * 0.2 + c.rough(x, y, 3) * 2.4, 0.04); }
      longBone(c, cx - 16, b - 6, 12, 4, 0.04); longBone(c, cx + 6, b - 5, 11, 4, 0.1); skull(c, cx + 9, b - 11, 5, r); skull(c, cx - 14, b - 10, 4.4, r, 0.08);
      for (let k = 0; k < 9; k++) { const x = cx - 26 + k * 6.4; egg(c, STONE.oath, x, b - 1.5 - (k % 2), 3.6, 2.8, 6, 0.9, (k % 3) * 0.03 - 0.03); }
      for (let y = b - 46; y < b - 6; y++) { const w = y < b - 40 ? 0 : 1; for (let x = -w - 1; x <= w; x++) c.put(cx + x + Math.round((b - y) * 0.06), y, IRON, 7 - Math.abs(x), x < 0 ? 0.2 : 0.02); }
      limb(c, IRON, cx - 5, b - 37, 1.2, cx + 9, b - 39, 1.2, 8, { t: 0.12 });
      egg(c, GOLD, cx + 3, b - 47, 2, 2, 8, 1, 0.04);
    }, { warm: (x, y) => Math.max(0, 1 - Math.hypot(x - 32, y - 58) / 34), warmth: hex('#e07a30') });
    // Fire behind the blade and before it.
    const back = new Pixmap(64, 72);
    blaze(back, 32, 64, 25, 46, f, 8, 11);
    for (let y = 0; y < 72; y++) for (let x = 0; x < 64; x++) { const c = back.get(x, y); if (c & 255 && !(p.get(x, y) & 255)) p.set(x, y, c); }
    blaze(p, 27, 66, 10, 17, (f + 3) % 8, 8, 21, false);
    blaze(p, 38, 66, 9, 13, (f + 5) % 8, 8, 31, false);
    return { name: `fire.${f}`, img: p };
  });
}

/** The crypt's machinery, in the tiles' own sizes: what gives way, what bites, what bars. */
export function works(): Record<string, Pixmap> {
  const out: Record<string, Pixmap> = {};
  const s = STONE.cryptNear;
  for (let f = 0; f < 3; f++) {
    const c = new Carving(16, 8, 230);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) c.put(x, y, s, (y < 2 ? 3 : 1.6 - y * 0.2) + c.rough(x, y, 4) - (x === 0 || x === 15 ? 1 : 0), y === 0 ? 0.16 : y < 2 ? 0.08 : -0.06);
    const cracks = [[[4, 0], [5, 1], [5, 2], [4, 3], [5, 4]], [[4, 0], [5, 1], [5, 2], [4, 3], [5, 4], [6, 5], [10, 0], [10, 1], [11, 2], [10, 3], [9, 4]], [[4, 0], [5, 1], [5, 2], [4, 3], [5, 4], [6, 5], [10, 0], [10, 1], [11, 2], [10, 3], [9, 4], [7, 2], [8, 2], [9, 2], [6, 3], [12, 3], [13, 4], [2, 2], [1, 3]]][f];
    for (const [x, y] of cracks) c.nudge(x, y, -2, -0.24);
    // The underside, ragged; more of it gone each time.
    for (let x = 0; x < 16; x++) { const cut = 7 - Math.round((c.rough(x, 3, 3, 1) + 0.5) * (1.4 + f)); for (let y = cut; y < 8; y++) c.hole(x, y); }
    out[`crumble-${f}`] = c.lit({ base: 0.54, seed: 2 });
  }
  for (let f = 0; f < 3; f++) {
    const c = new Carving(16, 12, 240);
    for (let x = 0; x < 16; x++) for (let y = 9; y < 12; y++) c.put(x, y, IRON, 1 - (y - 9) * 0.2, y === 9 ? 0.12 : -0.08);
    const h = [1, 5, 9][f];
    for (let k = 0; k < 4; k++) {
      const x = 2 + k * 4;
      for (let x2 = x - 1; x2 <= x + 1; x2++) c.put(x2, 9, IRON, 0, -0.4);
      for (let y = 0; y < h; y++) { const w = y < 2 ? 0 : 1; for (let q = -w; q <= (w ? 0 : 0); q++) c.put(x + q, 9 - h + y, IRON, 4, q < 0 || !w ? 0.46 : 0.12); if (w) c.put(x + 1, 9 - h + y, IRON, 3, y > h * 0.5 ? -0.12 : -0.4); }
      if (h > 4) { c.put(x, 9 - h, CLOTH, 5, 0.42); c.put(x, 10 - h, CLOTH, 5, 0.22); if (k % 2) c.put(x - 1, 11 - h, CLOTH, 5, 0.1); }
    }
    out[`spikes-${f}`] = c.lit({ base: 0.5, gain: 0.2, cast: 0, seed: 2 });
  }
  for (let f = 0; f < 2; f++) {
    const c = new Carving(16, 16, 250);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const joint = y === 7 || y === 15 || (y < 7 ? x === 9 : x === 4); c.put(x, y, s, (joint ? -1.4 : 1) + c.rough(x, y, 4), joint ? -0.12 : -0.02); }
    const run = (pts: Array<[number, number]>) => { for (const [x, y] of pts) { c.put(x, y, SOUL, -0.6, f ? 0.4 : 0.16); c.nudge(x + 1, y, -0.8, -0.14); } };
    run([[7, 0], [7, 1], [6, 2], [7, 3], [8, 4], [8, 5], [7, 6], [6, 7], [6, 8], [7, 9], [8, 10], [8, 11], [9, 12], [8, 13], [8, 14], [9, 15]]);
    if (f) run([[9, 5], [10, 5], [11, 6], [12, 6], [13, 7], [5, 8], [4, 9], [3, 9], [2, 10], [9, 10], [10, 9], [11, 9]]);
    out[`crypt-cracked-${f}`] = c.lit({ base: 0.5, seed: 2 });
  }
  const bars = new Carving(16, 16, 260);
  for (let y = 0; y < 16; y++) for (const x of [2, 7, 12]) { bars.put(x, y, IRON, 4, 0.2); bars.put(x + 1, y, IRON, 4.4, 0.06); bars.put(x + 2, y, IRON, 3, -0.2); }
  for (const y of [4, 12]) for (let x = 0; x < 16; x++) { bars.put(x, y, IRON, 5, 0.12); bars.put(x, y + 1, IRON, 4.6, -0.12); }
  for (const y of [4, 12]) for (const x of [3, 8, 13]) bars.put(x, y, GOLD, 6, 0.06);
  out.gate = bars.lit({ base: 0.5, gain: 0.2, cast: 0.1 });
  const foot = new Carving(16, 4, 261);
  for (const x of [2, 7, 12]) for (let y = 0; y < 4; y++) for (let q = 0; q < 3 - (y > 1 ? 1 : 0) - (y > 2 ? 1 : 0); q++) foot.put(x + q + (y > 2 ? 1 : 0), y, IRON, 4, 0.24 - q * 0.16);
  out['gate-foot'] = foot.lit({ base: 0.5, gain: 0.1, cast: 0 });
  return out;
}

/** The way between realms: an arch of pale stone standing alone, and light turning in it where a wall should be. */
function portals(): Prop[] {
  const LIGHT = ramp('3a2412 6b4420 a8742e dfab4c f8d987 fdf0c4 fffbea ffffff');
  const s = STONE.vow;
  return Array.from({ length: 8 }, (_v, f) => ({ name: `way.${f}`, img: piece(64, 74, 310, (c, cx, b, r) => {
    const sd = lancet(cx, b - 34, 16, b - 5, 1.2);
    const turn = (f / 8) * Math.PI * 2;
    inside(sd, [cx - 16, b - 60, cx + 16, b - 5], (x, y, d) => {
      // Two arms winding in toward the middle.
      const X = (x - cx) / 15, Y = (y - b + 30) / 25, R = Math.hypot(X, Y), a = Math.atan2(Y, X);
      const arm = Math.sin(a * 2 + R * 7 - turn * 2 + c.rough(x, y, 9) * 2.4);
      c.put(x, y, LIGHT, -4, 0.02 + (1 - R) * 0.34 + arm * 0.13 + Math.max(0, 2 + d) * 0.09);
    });
    mould(c, s, sd, [cx - 16, b - 60, cx + 16, b - 5], [{ from: 0, to: 1.6, z: 0, as: 'cove', t: 0.24 }, { from: 1.6, to: 6, z: 4, as: 'flat', t: 0.06 }, { from: 6, to: 8.4, z: 5, as: 'roll', t: 0.1 }], { stones: 15, cx, cy: b - 34, base: b - 5 });
    // Words cut round it, burning.
    for (let k = 0; k < 13; k++) { const a = Math.PI * (0.06 + (k / 12) * 0.88), x = cx - Math.cos(a) * 20, y = b - 34 - Math.sin(a) * 23.4; for (const [i, j] of [[0, 0], [k % 2 ? 1 : 0, 1], [0, -1]]) c.put(x + i, y + j, LIGHT, 4.6, k % 8 === f || (k + 4) % 8 === f ? 0.3 : -0.06); }
    for (const d of [-1, 1]) for (let y = b - 30; y < b - 8; y += 6) { c.put(cx + d * 20, y, LIGHT, 4.6, 0.1); c.put(cx + d * 20, y + 1, LIGHT, 4.6, -0.06); c.put(cx + d * 20 + d, y + 2, LIGHT, 4.6, -0.02); }
    turned(c, s, cx, b - 4, [[2, 29, 6], [3, 31, 7]], 0, { flat: true, t: 0.12 });
    egg(c, GOLD, cx, b - 64, 3, 3, 8, 1, 0.1); void r;
  }) }));
}
/** The Cloakwright's stall: a striped awning, capes on their pegs, bolts of cloth and a lamp. */
function stall(): Prop[] {
  const PLUM = ramp('130c1c 241634 3c2654 5b3c78 7d5a9c a07fba c6a9d6 ecdcf2');
  const LINEN = ramp('14110f 272019 40362b 5e5140 7e6d57 9f8c70 c2b08f dccdae');
  const TEAL = ramp('08131a 10252e 1b3d48 2b5a64 447d84 6ba09f 9cc3b8 d2e6d4');
  return [{ name: 'prop.capestall.0', img: piece(76, 66, 320, (c, cx, b, r) => {
    for (let y = b - 40; y < b - 14; y++) for (let x = cx - 28; x <= cx + 28; x++) c.put(x, y, WOOD, -6 - ((x + 100) % 7 === 0 ? 1.2 : 0), -0.2);
    for (const x of [-31, 31]) limb(c, WOOD, cx + x, b, 1.8, cx + x, b - 50, 1.6, 2, { t: 0.04 });
    // Capes, each on its peg.
    const cape = (x: number, q: Ramp, long: number) => { for (let j = 0; j < long; j++) { const w = 2.4 + (j / long) * 5; for (let i = Math.ceil(-w); i <= w; i++) c.put(x + i, b - 40 + j, q, -1 + Math.sin((i / w) * 7) * 1.1 + (j < 3 ? 1 : 0), 0.02 - Math.abs(i / w) * 0.06); } for (let i = -3; i <= 3; i++) c.put(x + i, b - 40, GOLD, 2, 0); };
    cape(cx - 20, CLOTH, 23); cape(cx - 5, PLUM, 24); cape(cx + 9, TEAL, 23); cape(cx + 22, LINEN, 22);
    // The counter.
    for (let y = b - 15; y <= b; y++) for (let x = cx - 33; x <= cx + 33; x++) { const board = Math.floor((x + 100) / 9); c.put(x, y, WOOD, 4 - ((x + 100) % 9 === 0 ? 1.4 : 0) + c.rough(x * 2, y * 0.6, 5), 0.02 + ((board * 5) % 4) * 0.02); }
    turned(c, WOOD, cx, b - 17, [[2, 36, 6], [1, 35, 5]], 0, { flat: true, t: 0.16 });
    for (const [x, q, w] of [[-26, PLUM, 13], [-22, LINEN, 9], [-12, CLOTH, 11]] as const) limb(c, q, cx + x, b - 20 - (q === LINEN ? 5 : 0), 2.4, cx + x + w - 4, b - 20 - (q === LINEN ? 5 : 0), 2.4, 8, { t: 0.04 });
    for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) c.put(cx + 24 + i, b - 24 + j, Math.abs(i) === 2 || j === 0 || j === 6 ? IRON : AMBER, 9, Math.abs(i) === 2 || j === 0 || j === 6 ? 0.1 : 0.4);
    egg(c, GOLD, cx + 8, b - 19, 3, 1.4, 8, 1, 0.1); egg(c, GOLD, cx + 9, b - 21, 2, 1, 8.6, 1, 0.16);
    // The awning, scalloped.
    for (let y = b - 63; y < b - 42; y++) for (let x = cx - 37; x <= cx + 37; x++) { const v = (y - b + 63) / 21, half = 31 + v * 6; if (Math.abs(x - cx) > half) continue; const u = (x - cx) / half, k = Math.floor((u + 1) * 4.999), hang = v > 0.72 ? Math.abs(((u + 1) * 5) % 1 - 0.5) * 2 : 0; if (v > 0.98 - hang * 0.24) continue; c.put(x, y, k % 2 ? PLUM : LINEN, 10 - v * 4 + Math.sin((u + 1) * 15.7) * 0.8 + (v > 0.7 ? 1.2 : 0), 0.1 - v * 0.12); }
    turned(c, WOOD, cx, b - 65, [[2, 32, 4]], 8, { flat: true, t: 0.12 });
    void r;
  }) }];
}
/** The old well in the square: a drum of worn stone under a slate roof, its rope going down into the dark. */
function oldWell(): Prop[] {
  const SLATE = ramp('0a0b12 131520 1e2130 2c3044 3d435a 545b73 737a8e 979cab');
  return [{ name: 'dig.well.0', img: piece(58, 70, 330, (c, cx, b, r) => {
    for (const d of [-1, 1]) { limb(c, WOOD, cx + d * 18, b - 12, 2, cx + d * 17, b - 52, 1.8, 3, { t: 0.04 }); limb(c, WOOD, cx + d * 17, b - 42, 1.2, cx + d * 8, b - 50, 1.1, 2); }
    limb(c, WOOD, cx - 18, b - 40, 2, cx + 18, b - 40, 2, 4, { t: 0.06 });
    for (let x = cx - 5; x <= cx + 5; x++) for (let j = -3; j <= 3; j++) c.put(x, b - 40 + j, WOOD, 7 - Math.abs(j) + ((x + 50) % 2), 0.16);
    for (let y = b - 37; y < b - 16; y++) c.put(cx, y, WOOD, 4, y % 2 ? 0.34 : 0.1);
    turned(c, WOOD, cx, b - 28, [[1, 5, 2], [7, 4.4, 1], [1, 4, 1.6]], 3, { t: 0.04 });
    // The drum.
    for (let y = b - 18; y <= b; y++) for (let x = cx - 24; x <= cx + 24; x++) { const u = (x - cx) / 24.5, row = Math.floor((y - b + 18) / 6), j = (y - b + 18) % 6, around = Math.asin(Math.max(-1, Math.min(1, u))) * 16 + (row % 2) * 4 + 100; const joint = j === 5 || Math.floor(around) % 9 === 0; c.put(x, y, STAND, 6 + Math.sqrt(1 - u * u) * 9 - (joint ? 1.4 : 0) + c.rough(x, y, 5) * 1.2, 0.02 + ((Math.floor(around / 9) * 7 + row * 5) % 5) * 0.02 - (joint ? 0.1 : 0)); }
    for (let i = -27; i <= 27; i++) for (let j = 0; j < 4; j++) c.put(cx + i, b - 22 + j, STAND, 17 - Math.abs(i) * 0.12 - j * 0.5 - ((i + 60) % 11 === 0 ? 1.4 : 0), j === 0 ? 0.24 : 0.06);
    for (let i = -20; i <= 20; i++) c.put(cx + i, b - 21, IRON, 12, -0.4);
    // Its roof.
    for (let y = b - 69; y < b - 48; y++) for (let x = cx - 27; x <= cx + 27; x++) { const v = (y - b + 69) / 21; if (Math.abs(x - cx) > 3 + v * 23) continue; const row = Math.floor((y - b + 69) / 4), j = (y - b + 69) % 4; c.put(x, y, SLATE, 8 + j * 0.7 - Math.abs(x - cx) * 0.06 - ((x + 100 + (row % 2) * 3) % 6 === 0 ? 1.2 : 0), 0.04 + (((x + row * 7) >> 2) % 3) * 0.03); }
    for (let x = cx - 26; x <= cx + 26; x++) c.put(x, b - 48, WOOD, 9, 0.04);
    moss(c, 6, 52, b - 24, b + 1, 0.34); egg(c, GOLD, cx, b - 69, 1.4, 1.4, 12, 1, 0.2); void r;
  }) }];
}
/** The reaper's crescent, in the old blade's own box: what it touches has not changed. */
function reaper(): Prop[] {
  const c = new Carving(26, 16, 270);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 26; x++) {
    const outer = Math.hypot((x - 12.5) / 13, (y - 2) / 13.4), innr = Math.hypot((x - 12.5) / 11.4, (y + 3.4) / 11.6);
    if (outer < 1 && innr > 1 && y > 0) c.put(x, y, IRON, 3 - (outer > 0.86 ? (outer - 0.86) * 12 : 0) + (innr < 1.12 ? 1.2 : 0), outer > 0.9 ? 0.4 : outer > 0.8 ? 0.2 : innr < 1.14 ? 0.12 : -0.04 + c.rough(x, y, 4) * 0.2);
  }
  for (let y = 0; y < 9; y++) for (let x = 11; x <= 14; x++) c.put(x, y, IRON, 6 - Math.abs(x - 12.5), 0.02);
  for (const y of [2, 6]) for (let x = 10; x <= 15; x++) c.put(x, y, GOLD, 6.4, 0);
  for (const [x, y] of [[4, 9], [8, 12], [17, 12], [21, 9]]) { c.nudge(x, y, -1, -0.2); c.nudge(x + 1, y - 1, -0.8, -0.16); }
  return [{ name: 'reaper.0', img: c.lit({ base: 0.52, gain: 0.36, cast: 0.14, seed: 3 }) }];
}
/** The gong of the Colosseum: the frame, two great tusks under an iron yoke, and the bronze that hangs in it. */
function gong(): Prop[] {
  const BRONZE = ramp('1c0d08 38190c 5e2f12 87491c b06a2a d2934a ecc57e fff0c4');
  const frame = piece(62, 60, 274, (c, cx, b, r) => {
    for (const d of [-1, 1]) {
      let [px, py] = [cx + d * 25, b - 3];
      for (let k = 1; k <= 12; k++) { const v = k / 12; const x = cx + d * (25 - Math.sin(v * 2.6) * 7 + v * 1), y = b - 3 - v * 48; limb(c, BONE, px, py, 3.6 - v * 2, x, y, 3.5 - v * 2.1, 2, { t: 0.02 + (k % 3 === 0 ? 0.05 : 0) }); [px, py] = [x, y]; }
      turned(c, STONE.pit, cx + d * 25, b - 6, [[2, 5, 4], [5, 5.6, 5]], 0, { t: 0.04 });
      for (const v of [14, 32]) for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) c.put(cx + d * (25 - Math.sin((v / 48) * 2.6) * 7) + i, b - v + j, IRON, 7 - i * i * 0.2, j ? 0 : 0.2);
    }
    for (let x = -24; x <= 24; x++) for (let j = 0; j < 4; j++) c.put(cx + x, b - 47 + j - Math.round(Math.cos(x / 15) * 2), IRON, 6 - Math.abs(j - 1.5), j === 0 ? 0.24 : 0.02);
    for (const d of [-1, 1]) { limb(c, BONE, cx + d * 4, b - 52, 1.8, cx + d * 9, b - 55, 1.4, 8); limb(c, BONE, cx + d * 9, b - 55, 1.3, cx + d * 11, b - 58, 0.5, 8, { t: 0.08 }); }
    skull(c, cx - 3, b - 55, 9, r, 0.12);
    for (const d of [-1, 1]) for (let j = 0; j < 8; j++) c.put(cx + d * 8, b - 44 + j, IRON, 5, j % 3 === 2 ? -0.2 : 0.14);
  });
  const disc = piece(36, 36, 275, (c, cx, _b, r) => {
    const cy = 17;
    for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > 16.6) continue;
      // A rolled rim, a ring of beaten marks, a ring of runes, and the boss worn bright by the hammer.
      const a = Math.atan2(y - cy, x - cx);
      const z = d > 14 ? 5 - (d - 15.2) ** 2 * 0.9 : d > 13 ? 1.4 : d > 6 ? 2.4 + (((a * 9) / Math.PI + 18) % 2 < 1 && d > 8.2 && d < 11.4 ? -0.9 : 0) + c.rough(x, y, 4) * 0.7 : d > 5 ? 1.4 : 3 + Math.sqrt(Math.max(0, 27 - d * d)) * 0.8;
      c.put(x, y, BRONZE, z, (d < 5 ? 0.1 : d > 6 && d < 13 ? -0.06 : 0) - (y - cy) * 0.012);
    }
    for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = 7 + r() * 6; egg(c, BRONZE, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.4, 1.2, 1.2, 0.3, 0.12); }
  });
  return [{ name: 'gong.0', img: frame }, { name: 'gong.1', img: disc }];
}
/** A bowl's fire on its own, to set on what the game carries. */
const flames = (): Prop[] => Array.from({ length: 6 }, (_v, f) => { const p = new Pixmap(20, 24); blaze(p, 10, 23, 13, 18, f, 6, 11); return { name: `flame.${f}`, img: p }; });
/** The trees of Aurelheim: broad crowns in full sun, the light on their right as everywhere in that realm. */
function sunTrees(): Prop[] {
  const BARK = ramp('2a1712 44271c 623c28 835538 a5714a c49262 dfb684 f3d8aa');
  const OAK = ramp('12301f 1f4a28 326a30 4b8a3b 6daa48 97c85c c3df80 eef6b6');
  const CHERRY = ramp('5e2544 8b3a60 b85680 da7a9c f0a0b2 fac4ca fde2e0 fff9f4');
  const out: Prop[] = [];
  for (const [name, leaves, seed] of [['oak', OAK, 351], ['cherry', CHERRY, 352]] as const)
    for (let f = 0; f < 2; f++) {
      const p = piece(112, 118, seed, (c, cx, b, r) => {
        const crown = name === 'oak'
          ? [[-30, -58, 19, 0], [31, -60, 19, 0], [0, -56, 21, 0], [-19, -76, 21, 1], [20, -78, 21, 1], [0, -91, 20, 1], [-36, -70, 13, 2], [38, -72, 13, 2], [-8, -68, 17, 3], [13, -64, 15, 3]]
          : [[-34, -54, 16, 0], [35, -56, 16, 0], [-14, -58, 18, 0], [15, -60, 18, 0], [-26, -72, 18, 1], [26, -75, 18, 1], [0, -84, 20, 1], [-43, -64, 10, 2], [44, -66, 10, 2], [2, -66, 15, 3]];
        trunk(c, BARK, cx, b, b - 40, 7, name === 'oak' ? 2 : -5, crown.filter((_q, i) => i % 2 === 0).map(([x, y]) => [cx + x * 0.8, b + y + 6] as const), r, 2);
        foliage(c, leaves, crown.map(([x, y, R, z]) => [cx + x + (f && y < -70 ? -1 : 0), b + y, R, z * 2] as const), 10, r, { t: name === 'oak' ? 0.06 : 0.1 });
      }, { ink: false, base: 0.62, gain: 0.4, grain: 0.04, cast: 0.12 });
      const m = new Pixmap(p.w, p.h);
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) m.set(p.w - 1 - x, y, p.get(x, y));
      out.push({ name: `sun.${name}.${f}`, img: inked(m, hex(name === 'oak' ? '#173322' : '#5b2743'), 255) });
    }
  return out;
}
/** A length of heavy chain, two links that repeat. */
function chains(): Prop[] {
  return [{ name: 'link.0', ax: 4, ay: 0, img: piece(8, 16, 340, (c) => { for (let k = 0; k < 2; k++) { for (let a = 0; a < 6.283; a += 0.24) c.put(3.5 + Math.cos(a) * 2, 3.5 + k * 8 + Math.sin(a) * 3.4, IRON, 3, 0.02 - Math.cos(a) * 0.1); for (let j = 0; j < 4; j++) { c.put(3, 6 + k * 8 + j, IRON, 4.6, 0.2); c.put(4, 6 + k * 8 + j, IRON, 4.2, -0.04); } } }, { cast: 0.1 }) }];
}

export function smallProps(): Prop[] {
  return [...bonfires(), ...torches(), ...lamps(), ...candleGroups(), ...graves(), ...statues(), ...bones(), ...runestones(), ...tablets(), ...shrines(), ...doors(), ...fungi(), ...plants(), ...trees(), ...made(), ...portals(), ...stall(), ...oldWell(), ...chains(), ...reaper(), ...gong(), ...flames(), ...sunTrees()];
}
