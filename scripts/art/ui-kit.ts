/**
 * The interface's metalwork (T-174): one bench for every window, button, tab, slot, bar and pointer, so the menus, the HUD
 * and the bag are made of the same things as the title's oathstone: basalt, leather gone dark, weathered bronze, crimson
 * enamel, and an ember that wakes in what is chosen. Every piece is a relief lit from the upper left (relief.ts).
 *
 * The frames are cut in nine: their corners keep their size and their straight runs repeat. The page shows one cell of
 * this art as `--k` CSS pixels (src/styles/kit.css), which names every piece and says how it is cut.
 */
import { hex, Pixmap, valueNoise, type Color } from '../lib/pixmap.ts';
import { lay, light, relief, type Ramp, type Relief } from './relief.ts';
import { fineParts } from './ui-parts.ts';

const INK = hex('07060c'), noise = valueNoise(1741);
const h01 = (x: number, y: number, s: number): number => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const LIT = { warm: 0.28, base: 0.4, dither: 0.42 } as const;

/** How far a cell lies in from the edge of a box, and how far its corner is cut. */
const inset = (x: number, y: number, w: number, h: number): { d: number; c: number; ex: number; ey: number } => {
  const ex = Math.min(x, w - 1 - x), ey = Math.min(y, h - 1 - y);
  return { d: Math.min(ex, ey), c: ex + ey, ex, ey };
};
const each = (w: number, h: number, f: (x: number, y: number) => void): void => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f(x, y); };
/** Old bronze: rubbed bright on the ridges, dull and pitted between. */
const worn = (x: number, y: number, s = 0): number => (noise(x * 0.31 + s, y * 0.31) - 0.5) * 0.16 + (h01(x, y, s) < 0.05 ? -0.14 : 0);

function ink(p: Pixmap, x: number, y: number, a = 255): void { p.put(x, y, ((INK & 0xffffff00) | a) >>> 0); }

// ── Windows ─────────────────────────────────────────────────────────────
/** The great frame: a bronze rail with an engraved run, an inner line, and a boss with a garnet on every corner. 88 × 88, cut at 34. */
export function panelFrame(): Pixmap {
  const N = 88, r = relief(N, N), gems: Array<[number, number]> = [];
  each(N, N, (x, y) => {
    const { d, ex, ey } = inset(x, y, N, N), run = ex < ey ? y : x, k = d - 4;
    if (k < 0) return;
    if (k < 7) {
      // The rail: a rounded bar between two fillets, cut with a dart every eight cells.
      const mid = Math.abs(k - 3), dart = Math.abs(((run + 4) % 8) - 4) + mid * 1.6;
      lay(r, x, y, 'bronze', k === 0 || k === 6 ? 1 : 3.2 - mid * 0.55 - (dart < 2.3 ? 1.3 : 0), (k === 0 || k === 6 ? -0.02 : dart < 2.3 ? -0.18 : -0.05) + worn(x, y));
    } else if (k < 9) lay(r, x, y, 'dark', -1.4, -0.24);
    else if (k === 9) lay(r, x, y, 'bronze', 0.6, -0.16 + worn(x, y, 3) * 0.5);
    else lay(r, x, y, 'dark', -1, -0.12);
  });
  for (const fx of [0, 1]) for (const fy of [0, 1]) {
    const put = (x: number, y: number, m: Ramp, z: number, t: number): void => lay(r, fx ? N - 1 - x : x, fy ? N - 1 - y : y, m, z, t);
    // Leaves run out along both rails from the boss.
    for (let i = 14; i < 31; i++) {
      const half = 5.4 * Math.sin(Math.PI * Math.min(1, (i - 11) / 19)) ** 0.8, bend = 7.5 + 1.4 * Math.sin(i * 0.42);
      for (let v = -6; v <= 6; v++) {
        const y = Math.round(bend + v), o = Math.abs(y - bend);
        if (o > half) continue;
        const z = 4.6 - o * 0.5 - (o < 0.7 ? 1.5 : 0) - ((i + (y > bend ? y : -y)) % 4 === 0 ? 0.8 : 0), t = worn(i, y, 5) + (o < 0.7 ? -0.16 : 0.04);
        put(i, y, 'bronze', z, t); put(y, i, 'bronze', z, t);
      }
    }
    // The boss: an eight-sided plate with a garnet let into it.
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
      const a = Math.abs(x - 8.5), b = Math.abs(y - 8.5), o = Math.max(a, b, (a + b) * 0.72);
      if (o > 8.4) continue;
      if (o > 7.5) put(x, y, 'bronze', 1.4, -0.14);
      else if (o > 5) put(x, y, 'bronze', 5 - Math.abs(o - 6.2) * 0.9, 0.08 + worn(x, y, 7));
      else if (o > 4) put(x, y, 'dark', 1, -0.3);
      else put(x, y, 'crimson', 3 + 2.6 * Math.sqrt(Math.max(0, 1 - (o / 4.3) ** 2)), 0.06);
    }
    gems.push([fx ? N - 1 - 7 : 7, fy ? N - 1 - 7 : 7]);
  }
  const p = light(r, LIT);
  // The hollow in the middle is filled by the window's own ground.
  each(N, N, (x, y) => { const { d } = inset(x, y, N, N); if (d > 13 && r.mat[y * N + x] === 'dark') p.put(x, y, 0); });
  p.outline(INK);
  for (const [x, y] of gems) { p.put(x, y, hex('ffd9b0')); p.put(x + 1, y, hex('ff9156')); p.put(x, y + 1, hex('ff9156')); }
  return p;
}

/** The lesser frame, for speech, notices, cards and plates: a slim rail with clasped corners. 48 × 48, cut at 16. */
export function slimFrame(metal: Ramp = 'bronze'): Pixmap {
  const N = 48, r = relief(N, N);
  each(N, N, (x, y) => {
    const { d, c } = inset(x, y, N, N);
    if (c < 3) return;
    const k = d - 1;
    if (k < 0) return;
    if (k < 3) lay(r, x, y, metal, 2.4 - Math.abs(k - 1) * 0.9, -0.08 + worn(x, y, 11));
    else if (k === 3) lay(r, x, y, 'dark', -1, -0.3);
  });
  for (const fx of [0, 1]) for (const fy of [0, 1]) for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
    const px = fx ? N - 1 - x : x, py = fy ? N - 1 - y : y, a = x + y;
    if (a < 3) continue;
    // A pointed clasp folded over the corner, held by a rivet.
    const on = a < 12 && Math.min(x, y) < 5 && Math.max(x, y) < 12 - Math.min(x, y) * 1.4;
    if (on) lay(r, px, py, metal, 3.4 - (Math.max(x, y) > 9 ? 1 : 0), 0.06 + worn(x, y, 13));
    if (Math.abs(x - 4) + Math.abs(y - 4) < 3) lay(r, px, py, metal === 'bronze' ? 'gold' : metal, 5 - Math.hypot(x - 4, y - 4) * 1.4, 0.06);
  }
  const p = light(r, LIT);
  each(N, N, (x, y) => { if (r.mat[y * N + x] === 'dark') ink(p, x, y, 210); });
  p.outline(INK);
  return p;
}

/** A hollow cut into the window's ground, for lists and pictures. 24 × 24, cut at 8. */
export function well(): Pixmap {
  const N = 24, p = new Pixmap(N, N);
  each(N, N, (x, y) => {
    const { d, c } = inset(x, y, N, N);
    if (c < 2 || d > 3) return;
    const shade = x + y < N - 1;
    if (d === 0) p.put(x, y, hex(shade ? '07060c' : '5a3624', shade ? 255 : 220));
    else if (d === 1) p.put(x, y, hex(shade ? '0b0912' : '2a1820'));
    else if (d === 2) p.put(x, y, hex('3a2322', c < 8 ? 255 : 130));
    else p.put(x, y, hex('07060c', shade ? 130 : 60));
  });
  return p;
}

/** The ground of every window: dark hide over stone, with a slow grain. It tiles, so its noise wraps. */
export function ground(tones = '0e0b15 100d18 120f1b 15111f 181423 0b0911 1c1729'): Pixmap {
  const N = 96, p = new Pixmap(N, N), ramp = tones.split(' ').map((c) => hex(c));
  const wrap = (x: number, y: number, f: number, s: number): number => {
    const u = x / N, v = y / N, n = (a: number, b: number): number => noise(a * f * N + s, b * f * N + s * 2);
    return n(u, v) * (1 - u) * (1 - v) + n(u - 1, v) * u * (1 - v) + n(u, v - 1) * (1 - u) * v + n(u - 1, v - 1) * u * v;
  };
  each(N, N, (x, y) => {
    const v = wrap(x, y, 0.05, 40) * 2.2 + wrap(x, y, 0.21, 90) * 1.5 + wrap(x, y, 0.6, 7) * 0.9 + h01(x, y, 5) * 0.5 - 0.55;
    p.put(x, y, ramp[Math.max(0, Math.min(4, Math.round(v)))]!);
  });
  // Fine creases, a cell dark with a cell of light under it.
  for (let n = 0; n < 26; n++) {
    let x = h01(n, 1, 9) * N, y = h01(n, 2, 9) * N; const lean = (h01(n, 3, 9) - 0.5) * 1.1;
    for (let i = 0; i < 5 + h01(n, 4, 9) * 12; i++) { x += 1; y += lean * h01(n, i, 10); const X = Math.round(x) % N, Y = ((Math.round(y) % N) + N) % N; p.put(X, Y, ramp[5]!); p.put(X, (Y + 1) % N, ramp[6]!); }
  }
  return p;
}

// ── Buttons ─────────────────────────────────────────────────────────────
export type Finish = 'idle' | 'lit' | 'down' | 'off';
export type ButtonKind = 'iron' | 'crimson' | 'chosen' | 'grave';
const FACE: Record<ButtonKind, { face: Ramp; rim: Ramp; tint: number; rimTint: number }> = {
  iron: { face: 'dark', rim: 'bronze', tint: 0.02, rimTint: -0.14 },
  crimson: { face: 'crimson', rim: 'gold', tint: -0.13, rimTint: -0.12 },
  chosen: { face: 'bronze', rim: 'gold', tint: -0.26, rimTint: -0.06 },
  grave: { face: 'crimson', rim: 'steel', tint: -0.36, rimTint: -0.36 },
};

/** A plate for words: notched corners with a nail in each, a metal rim with a heavier foot, and a face sunk into it. 48 × 24, cut 10 / 10 / 10. */
export function buttonPlate(kind: ButtonKind, finish: Finish): Pixmap {
  const W = 48, H = 24, r = relief(W, H), F = FACE[kind], lit = finish === 'lit', down = finish === 'down', off = finish === 'off';
  const rim: Ramp = off ? 'dark' : F.rim, face: Ramp = off ? 'dark' : F.face, foot = down ? 0 : 1, top = down ? 1 : 0;
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y - top, H - 1 - y - foot), k = Math.min(ex, ey, Math.max(ex, ey) - 3);
    if (k < 0) {
      // The foot of the plate shows under it, as if it stood out of the window; pressed, it sinks to the ground.
      if (!down && ey === -1 && ex >= 3) lay(r, x, y, rim, 0, -0.34);
      else if (Math.max(Math.abs(ex - 1), Math.abs(ey - 1)) < 1.5 && ex + ey > 0) lay(r, x, y, rim, 2.6 - Math.hypot(ex - 1, ey - 1), F.rimTint + (lit ? 0.24 : 0.06) + (off ? 0.1 : 0));
      return;
    }
    if (k < 2) lay(r, x, y, rim, 2 - Math.abs(k - 0.7) * 0.7, F.rimTint + (lit ? 0.2 : down ? -0.06 : 0) + (off ? 0.12 : 0) + worn(x, y, 17));
    else if (k < 3) lay(r, x, y, 'dark', -1.2, -0.3);
    else {
      const fall = 1 - y / H, bevel = k < 4 ? (y < H / 2 ? 0.07 : -0.05) : 0;
      lay(r, x, y, face, noise(x * 0.16, y * 0.3 + 5) * 0.8, F.tint + bevel + fall * (face === 'dark' ? 0.1 : 0.16) + (lit ? 0.09 : 0) - (down ? 0.1 : 0) - (off ? 0.05 : 0) + (h01(x, y, 19) - 0.5) * 0.04);
    }
  });
  // A dart cut into the rim beside every notch.
  if (!off) for (const fx of [0, 1]) for (const fy of [0, 1]) for (let i = 0; i < 4; i++) {
    const px = fx ? W - 1 - (4 + i) : 4 + i, py = fy ? H - 1 - foot - 2 : top + 2;
    if (i < 3) lay(r, px, py, rim, 2.4 - i * 0.4, F.rimTint + 0.12 + (lit ? 0.16 : 0));
  }
  const p = light(r, LIT);
  // An ember line wakes at the foot of the face, and spills up it.
  if (lit || kind === 'chosen') {
    const glow = kind === 'crimson' || kind === 'grave' ? 'ffb35a' : 'ff8a34', base = H - 1 - foot - 3;
    for (let x = 0; x < W; x++) for (let i = 0; i < 7; i++) {
      const y = base - i;
      if (r.mat[y * W + x] === face && Math.min(x, W - 1 - x) >= 3) p.set(x, y, hex(glow, Math.round([200, 104, 64, 40, 24, 14, 6][i]! * (kind === 'chosen' && !lit ? 0.75 : 1))));
    }
  }
  p.outline(INK);
  return p;
}

/** The plate of a square button with a sign on it. 22 × 22, shown whole. */
export function signPlate(finish: Finish, kind: ButtonKind = 'iron'): Pixmap {
  const N = 22, r = relief(N, N), lit = finish === 'lit', down = finish === 'down', F = FACE[kind];
  each(N, N, (x, y) => {
    const a = Math.abs(x - 10.5), b = Math.abs(y - (down ? 11 : 10)), o = Math.max(a, b, (a + b) * 0.72);
    if (o > 9.9) return;
    if (o > 7.4) lay(r, x, y, F.rim, 2.4 - Math.abs(o - 8.6) * 0.8, F.rimTint + (lit ? 0.22 : 0) + worn(x, y, 29));
    else if (o > 6.5) lay(r, x, y, 'dark', -1, -0.3);
    else lay(r, x, y, F.face, noise(x * 0.3, y * 0.3) * 0.7, F.tint + (1 - y / N) * 0.1 + (lit ? 0.1 : 0) - (down ? 0.08 : 0));
  });
  const p = light(r, LIT);
  if (lit) each(N, N, (x, y) => { const t = Math.hypot(x - 10.5, y - 17) / 9; if (r.mat[y * N + x] === F.face && t < 1) p.set(x, y, hex('ff8a34', Math.round(110 * (1 - t)))); });
  p.outline(INK);
  if (!down) for (let x = 5; x < 17; x++) if (p.get(x, N - 1) === 0 || (p.get(x, N - 1) & 255) < 255) ink(p, x, N - 1, 150);
  return p;
}

/** A tab: a plate with shouldered corners standing on the rule under it; the chosen one burns along its foot. 40 × 22, cut 9 / 10 / 4. */
export function tabPlate(on: boolean, lit: boolean): Pixmap {
  const W = 40, H = 22, r = relief(W, H), up = on ? 0 : 2;
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), ey = y - up, k = Math.min(ex, ey, Math.max(ex, ey) - 4, (ex + ey) * 0.7 - 2);
    if (k < 0) return;
    if (k < 1.8) lay(r, x, y, on ? 'gold' : 'bronze', 2 - Math.abs(k - 0.7) * 0.7, (on ? -0.1 : -0.24) + (lit ? 0.18 : 0) + worn(x, y, 31));
    else if (k < 2.8) lay(r, x, y, 'dark', -1, -0.3);
    else lay(r, x, y, on ? 'bronze' : 'dark', noise(x * 0.2, y * 0.2) * 0.8, (on ? -0.32 : -0.06) + (1 - y / H) * 0.08 + (lit ? 0.07 : 0));
  });
  const p = light(r, LIT);
  if (on) for (let x = 2; x < W - 2; x++) for (let i = 0; i < 8; i++) if (r.mat[(H - 1 - i) * W + x] === 'bronze') p.set(x, H - 1 - i, hex('ff8a34', [255, 180, 110, 70, 44, 26, 14, 6][i]!));
  p.outline(INK);
  return p;
}

/** Four hooks of ember round whatever the keys or the pad have reached. 28 × 28, cut at 11. */
export function focusRing(): Pixmap {
  const N = 28, p = new Pixmap(N, N), a = hex('ffe28e'), b = hex('ff9434'), c = hex('c63c18');
  for (const fx of [0, 1]) for (const fy of [0, 1]) for (let i = 0; i < 10; i++) for (let k = 0; k < 3; k++) {
    const col = k === 1 ? (i < 6 ? a : b) : i < 8 ? b : c, put = (x: number, y: number): void => p.put(fx ? N - 1 - x : x, fy ? N - 1 - y : y, col);
    if (k > 0 && i === 0) continue;
    if (i + k === 0) continue;
    if (i > 7 && k !== 1) continue;
    put(i, k); put(k, i);
  }
  p.outline(hex('07060c', 230));
  return p;
}

// ── Slots, bars and small parts ─────────────────────────────────────────
export type SlotState = 'idle' | 'lit' | 'held' | 'picked' | 'bare' | 'down';
/** A place for a thing: a sunk bed of dark hide in an iron lip, with little claws on its corners. 22 × 22, cut at 7. */
export function slot(state: SlotState): Pixmap {
  const N = 22, r = relief(N, N), metal: Ramp = state === 'held' ? 'gold' : state === 'picked' ? 'ember' : 'bronze';
  const t = { idle: -0.2, lit: 0.06, held: 0, picked: 0.55, bare: -0.34, down: -0.3 }[state];
  each(N, N, (x, y) => {
    const { d, c, ex, ey } = inset(x, y, N, N);
    if (c < 2) return;
    const claw = c < 9 && Math.min(ex, ey) < 3;
    if (d < 2) lay(r, x, y, metal, 1.6 - Math.abs(d - 0.8), t + (claw && metal !== 'ember' ? 0.14 : 0) + worn(x, y, 37));
    else if (claw && d === 2) lay(r, x, y, metal, 1.8, t + 0.1);
    else lay(r, x, y, 'dark', d < 4 ? -1.6 : -1.8 + noise(x * 0.3, y * 0.3) * 0.5, (state === 'bare' ? -0.16 : state === 'down' ? -0.26 : -0.06) + (state === 'lit' ? 0.1 : 0) + (y / N) * 0.08 - (d === 2 ? 0.16 : 0));
  });
  const p = light(r, LIT);
  if (state === 'held' || state === 'picked') each(N, N, (x, y) => { if (r.mat[y * N + x] !== 'dark') return; const { d } = inset(x, y, N, N); if (d < 6) p.set(x, y, hex(state === 'held' ? 'fbcb6b' : 'ff8a34', [0, 0, 96, 64, 36, 16][d]!)); });
  p.outline(INK);
  each(N, N, (x, y) => { if (inset(x, y, N, N).c === 1) ink(p, x, y); });
  return p;
}

/** The corners of a slot that take the colour of what lies in it: a mask, so the page tints it. 22 × 22, cut at 7. */
export function slotGems(): Pixmap {
  const N = 22, p = new Pixmap(N, N), w = hex('ffffff');
  each(N, N, (x, y) => { const { d, c } = inset(x, y, N, N); if (d === 1 || (d === 2 && c < 7)) p.put(x, y, d === 1 && c > 11 ? hex('ffffff', 170) : w); });
  return p;
}

/** The trough of a bar: iron with pointed bronze ends. 40 × 11, cut 4 / 12 / 4. */
export function trough(): Pixmap {
  const W = 40, H = 11, r = relief(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), b = Math.abs(y - 5);
    if (ex < 8) { if (b * 1.1 + Math.abs(ex - 5.5) * (ex < 5.5 ? 1 : 1.6) < 6.2) lay(r, x, y, 'bronze', 4 - b * 0.7 - Math.abs(ex - 5.5) * 0.3, 0.02 + worn(x, y, 41)); }
    if (ex >= 6 && b <= 4) lay(r, x, y, b === 4 ? 'bronze' : 'dark', b === 4 ? 1.5 : -1.5, b === 4 ? -0.16 : -0.3);
    if (Math.abs(ex - 4.5) + b < 2.6) lay(r, x, y, 'crimson', 5 - b, 0.12);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}

/** The stuff in the bars: a column of light over a body with slow veins, 32 wide, so it can drift. One row of eight cells each. */
export const FILLS = { blood: 'crimson', ember: 'ember', gold: 'gold', soul: 'soul', tide: 'tide', moss: 'moss' } as const;
const STUFF: Record<keyof typeof FILLS, string[]> = {
  blood: ['4d0f22', '7a1a2c', 'a52a33', 'cf4a3c', 'ff9a6a'], ember: ['7a1f14', 'b23a18', 'e0641f', 'ff9a3a', 'ffe08e'], gold: ['6a3a1c', 'a0622a', 'd1933f', 'f5c463', 'fff0b8'],
  soul: ['2a1a4a', '4a2f7a', '7450ac', 'a784da', 'e6d2ff'], tide: ['0f3a4a', '16626c', '1f9490', '4cd0b6', 'c8fff0'], moss: ['26401c', '3e6426', '629034', '96bc52', 'dcf09a'],
};
export function fills(): Pixmap {
  const keys = Object.keys(STUFF) as Array<keyof typeof FILLS>, p = new Pixmap(32, keys.length * 8);
  keys.forEach((k, n) => {
    const ramp = STUFF[k].map((c) => hex(c));
    for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) {
      const vein = Math.sin((x / 32) * Math.PI * 4 + y * 0.8 + n) + Math.sin((x / 32) * Math.PI * 6 - y * 1.1 + n * 2) * 0.7;
      const v = y === 0 ? 3 : y === 1 ? 4 : y === 7 ? 0 : 2.6 - (y - 2) * 0.32 + vein * 0.62;
      p.put(x, n * 8 + y, ramp[Math.max(0, Math.min(4, Math.round(v)))]!);
    }
  });
  return p;
}

/** A key of the keyboard or a button of the pad, in bone. 16 × 17, cut 5 / 5 / 7. */
export function keycap(lit = false): Pixmap {
  const W = 16, H = 17, p = new Pixmap(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), foot = H - 1 - y, c = ex + Math.min(y, foot);
    if (c < 2) return;
    if (ex === 0 || y === 0 || foot === 0 || c === 2) return ink(p, x, y);
    if (foot < 4) return p.put(x, y, hex(foot === 3 ? (lit ? '9c4a2a' : '6e5a48') : lit ? '6a2a24' : '43362f'));
    const top = y === 1, side = ex === 1;
    p.put(x, y, hex(lit ? (top ? 'fff0b8' : side ? 'fbcb6b' : 'f0b04a') : top ? 'fbf2dc' : side ? 'cdbb9c' : h01(x, y, 43) < 0.08 ? 'd2c2a4' : 'e2d4b8'));
  });
  return p;
}

/** The handle of a slider: a garnet in a bronze claw. 11 × 17. */
export function handle(lit: boolean): Pixmap {
  const r = relief(11, 17);
  each(11, 17, (x, y) => {
    const a = Math.abs(x - 5), b = Math.abs(y - 8), o = a * 1.5 + b;
    if (o > 8.4) return;
    if (o > 5) lay(r, x, y, 'bronze', 3 - Math.abs(o - 6.6) * 0.8, (lit ? 0.22 : 0.02) + worn(x, y, 47));
    else if (o > 4.2) lay(r, x, y, 'dark', 0, -0.3);
    else lay(r, x, y, lit ? 'ember' : 'crimson', 3 - o * 0.4, lit ? 0.9 - o * 0.1 : 0.12);
  });
  const p = light(r, LIT);
  p.outline(INK);
  if (!lit) p.put(4, 6, hex('ffd9b0'));
  return p;
}

/** The lamp beside a switch: a shuttered bronze eye, open and burning when it is on. 13 × 13. */
export function lamp(on: boolean): Pixmap {
  const N = 13, r = relief(N, N);
  each(N, N, (x, y) => {
    const o = Math.abs(x - 6) + Math.abs(y - 6);
    if (o > 6) return;
    if (o > 3.5) lay(r, x, y, 'bronze', 2.4 - Math.abs(o - 5) * 0.7, on ? 0.08 : -0.12);
    else lay(r, x, y, on ? 'ember' : 'dark', 0, on ? 1 - o * 0.13 : -0.12);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}

// ── Ornaments ───────────────────────────────────────────────────────────
/** The Order's star between two horns, as on the logo: the crest of a window. 112 × 34. */
export function crest(): Pixmap {
  const W = 112, H = 34, r = relief(W, H), cx = 55.5, cy = 18;
  for (const side of [-1, 1]) for (let i = 0; i <= 240; i++) {
    // Out along the rail, a dip, then up to a sharp tip.
    const t = i / 240, a = t * 2.15, x = cx + side * (11 + 33 * Math.sin(Math.min(1.57, a * 0.86)) + 3.5 * Math.max(0, t - 0.7)), y = cy + 3.4 + 2.6 * Math.sin(Math.min(1, t * 1.9) * Math.PI) - 21 * Math.max(0, t - 0.5) ** 1.5 * 2, R = 3.5 * (1 - t) ** 0.7 + 0.2;
    for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) {
      const d = Math.hypot(u, v), X = Math.round(x + u), Y = Math.round(y + v);
      if (d > R + 0.15 || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const z = Math.sqrt(Math.max(0, (R + 0.2) ** 2 - d * d)) + 1, cut = i % 20 < 5 && t < 0.82;
      if (r.mat[Y * W + X] === 'bronze' && r.z[Y * W + X]! >= z) continue;
      lay(r, X, Y, 'bronze', z, (cut ? -0.2 : 0.02) + t * 0.16);
    }
  }
  each(W, H, (x, y) => {
    const a = Math.abs(x - cx), b = Math.abs(y - cy), o = a * 0.86 + b;
    if (o > 14.6) return;
    if (o > 11) lay(r, x, y, 'gold', 5 - Math.abs(o - 12.7) * 0.9, -0.04 + worn(x, y, 53));
    else if (o > 9.8) lay(r, x, y, 'dark', 0, -0.3);
    else lay(r, x, y, 'dark', 1 - o * 0.1, 0);
    const s = Math.sqrt(a / 8.4) + Math.sqrt(b / 9.4);
    if (s < 1.06) lay(r, x, y, 'ember', 0, 1.02 - s * 0.55);
  });
  const p = light(r, LIT);
  each(W, H, (x, y) => { const d = Math.hypot(x - cx, y - cy); if (r.mat[y * W + x] === 'dark' && d < 10) p.set(x, y, hex('ff7a2a', Math.round(110 * (1 - d / 10)))); });
  p.outline(INK);
  return p;
}

/** A rule between two parts of a page: a line that thins away on both sides of a small cut stone. 241 × 9, laid centred. */
export function rule(): Pixmap {
  const W = 241, H = 9, p = new Pixmap(W, H), cx = 120, cy = 4;
  for (let x = 0; x < W; x++) {
    const e = Math.abs(x - cx), t = 1 - e / 120;
    if (e < 9) continue;
    const a = Math.round(255 * Math.min(1, t * 1.7));
    p.put(x, cy, hex('c07a3c', a)); if (t > 0.3) p.put(x, cy + 1, hex('4a2418', Math.round(a * 0.8)));
    if (e < 26 && e > 10) { p.put(x, cy, hex('f0c06c', a)); if (e < 20) p.put(x, cy - 1, hex('a96632', Math.round(255 * (1 - (e - 10) / 12)))); }
  }
  each(W, H, (x, y) => {
    const a = Math.abs(x - cx), b = Math.abs(y - cy), o = a * 0.7 + b;
    if (o > 4.4) return;
    p.put(x, y, hex(o > 3.4 ? '1a0c12' : o > 2.2 ? (x + y < cx + cy ? 'ffeab0' : 'a96632') : o > 1 ? 'c63c18' : 'ffbf55'));
  });
  for (const s of [-1, 1]) for (let v = -2; v <= 2; v++) for (let u = 0; u < 3 - Math.abs(v); u++) p.put(cx + s * (8 + u), cy + v, hex(v < 0 ? 'f0c06c' : v === 0 ? 'd18f45' : '7e4427'));
  return p;
}

/** A plaque for a name: bronze ends with a sunk crimson field between them. 56 × 19, cut 7 / 18 / 7. */
export function plaque(): Pixmap {
  const W = 56, H = 19, r = relief(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), b = Math.abs(y - 9);
    if (ex < 12 ? b > 8 - Math.max(0, 5 - ex) * 1.5 : b > 7) return;
    if (ex < 12) { const notch = Math.abs(ex - 6) + b; lay(r, x, y, notch < 3 ? 'ember' : 'bronze', notch < 3 ? 0 : 3.4 - b * 0.28 - (notch < 4.4 ? 2 : 0), notch < 3 ? 0.86 - notch * 0.12 : (notch < 4.4 ? -0.25 : 0) + worn(x, y, 59)); return; }
    if (b > 5) lay(r, x, y, 'bronze', 2 - Math.abs(b - 6.2), -0.06 + worn(x, y, 61));
    else if (b === 5) lay(r, x, y, 'dark', -1, -0.3);
    else lay(r, x, y, 'crimson', noise(x * 0.15, y * 0.3) * 0.7, -0.24 + (1 - y / H) * 0.12);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}

/** The thumb of a scrollbar. 7 × 21, cut 7 / 3 / 7. */
export function thumb(lit: boolean): Pixmap {
  const r = relief(7, 21);
  each(7, 21, (x, y) => {
    const a = Math.abs(x - 3), e = Math.min(y, 20 - y);
    if (a > 1 + e * 0.7) return;
    lay(r, x, y, 'bronze', 2.6 - a * 0.7 - (e === 5 ? 1.2 : 0), (lit ? 0.16 : -0.08) + (e === 5 ? -0.16 : 0) + worn(x, y, 67));
  });
  const p = light(r, LIT);
  return p;
}

/** The hand on the page: a small blade for looking about, and the same blade with its ember awake over what can be chosen. */
export function pointer(lit: boolean): Pixmap {
  const N = 16, r = relief(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const along = (x + y) / 2, off = (x - y) / 2, a = Math.abs(off);
    if (along < 9.5 && a <= Math.min(2.1, along * 0.42 + 0.35)) lay(r, x, y, 'steel', 2.4 - a, off < 0 ? -0.1 : 0.12);
    if (along >= 8.5 && along < 10.6 && a < 4) lay(r, x, y, 'gold', 3 - a * 0.4, 0.02);
    if (along >= 10.6 && along < 13 && a < 1.2) lay(r, x, y, 'bronze', 2, -0.1);
    if (along >= 12.6 && along < 15.2 && a < 1.8) lay(r, x, y, lit ? 'ember' : 'crimson', 3 - a, lit ? 0.95 : 0.2);
  }
  const p = light(r, LIT), out = new Pixmap(N * 2, N * 2);
  p.outline(INK);
  // The page cannot enlarge a pointer, so it is drawn at two cells to one here.
  each(N * 2, N * 2, (x, y) => out.put(x, y, p.get(x >> 1, y >> 1)));
  return out;
}

export type { Color, Relief };

// ── The bars of the HUD ─────────────────────────────────────────────────
/** A champion's bar: a trough between two bronze rails, held at both ends by a garnet in a spiked ring. 96 × 24, cut 0 / 34. */
export function bossFrame(metal: Ramp = 'bronze', gem: Ramp = 'crimson'): Pixmap {
  const W = 96, H = 24, cy = 11.5, r = relief(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), b = Math.abs(y - cy);
    // The rails, with a dart cut every eight cells.
    if (ex > 15 && b > 4 && b < 8) lay(r, x, y, metal, 2.4 - Math.abs(b - 5.5) * 0.9, -0.1 + worn(x, y, 71) - (b === 5.5 && (x + 4) % 8 < 2 ? 0.2 : 0));
    // A leaf runs out of the ring along each rail.
    if (ex > 14 && ex < 32) { const half = 3.4 * Math.sin(Math.PI * Math.min(1, (ex - 10) / 22)), o = Math.abs(b - 6.4); if (o < half && b > 3.6) lay(r, x, y, metal, 4 - o * 0.7 - (o < 0.7 ? 1.2 : 0), 0.02 + (o < 0.7 ? -0.14 : 0) + worn(x, y, 73)); }
    // The spike outward, long and thin, and a shorter one up and down.
    const u = 13 - ex;
    if (u > 6 && b <= (13 - u) * 0.36 + 0.4) lay(r, x, y, metal, 3 - b, 0.08);
    const v = Math.abs(ex - 13);
    if (b > 7 && v <= (12 - b) * 0.55) lay(r, x, y, metal, 3 - v, 0.06);
    const o = Math.hypot(ex - 13, y - cy);
    if (o < 8.6 && o >= 5) lay(r, x, y, metal, 4.4 - Math.abs(o - 6.8) * 1, 0.04 + worn(x, y, 79));
    else if (o < 5 && o >= 4.1) lay(r, x, y, 'dark', 0, -0.3);
    else if (o < 4.1) lay(r, x, y, gem, 3 + Math.sqrt(Math.max(0, 18 - o * o)), gem === 'ember' ? 0.92 - o * 0.1 : 0.06);
  });
  const p = light(r, LIT);
  p.outline(INK);
  for (const x of [12, W - 14]) if (gem !== 'ember') { p.put(x, 9, hex('ffe0b8')); p.put(x + 1, 9, hex('ff9156')); p.put(x, 10, hex('ff9156')); }
  return p;
}

/** The skull over a champion's name: horned, bone gone brown, an ember in each eye. 45 × 21. */
export function skull(): Pixmap {
  const W = 45, H = 21, cx = 22, r = relief(W, H);
  for (const side of [-1, 1]) for (let i = 0; i <= 200; i++) {
    const t = i / 200, x = cx + side * (5 + 15.5 * Math.sin(Math.min(1.57, t * 1.75))), y = 7.6 + 3.6 * Math.sin(Math.min(1, t * 1.7) * Math.PI) - 13 * Math.max(0, t - 0.42) ** 1.4, R = 2.6 * (1 - t) ** 0.6 + 0.2;
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) {
      const d = Math.hypot(u, v), X = Math.round(x + u), Y = Math.round(y + v);
      if (d > R + 0.1 || X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const z = Math.sqrt(Math.max(0, (R + 0.2) ** 2 - d * d)) + 1;
      if (r.mat[Y * W + X] === 'bronze' && r.z[Y * W + X]! >= z) continue;
      lay(r, X, Y, 'bronze', z, (i % 24 < 6 && t < 0.8 ? -0.18 : 0.02) + t * 0.14);
    }
  }
  each(W, H, (x, y) => {
    const a = Math.abs(x - cx), dome = Math.hypot(a / 6.6, (y - 7.5) / 6.4), jaw = y > 10 && y < 19 && a <= 4.3 - Math.max(0, y - 15) * 0.5;
    if (dome < 1 || jaw) lay(r, x, y, 'bone', 5 * Math.sqrt(Math.max(0.08, 1 - Math.min(dome, 0.98) ** 2)) + (jaw ? 1 : 0), -0.08 + worn(x, y, 83) - (jaw && y > 15 && x % 2 === 0 ? 0.3 : 0) - (y === 15 && a < 4 ? 0.22 : 0));
    // A brow of gold holds the horns.
    if (Math.abs(y - (3.4 + a * 0.16)) < 1.2 && a < 6.4) lay(r, x, y, 'gold', 6.4, -0.04 + (a < 1 ? 0.2 : 0));
    if (Math.hypot((a - 3) / 2.1, (y - 9) / 1.9) < 1) lay(r, x, y, 'dark', 0, -0.4);
    if (a === 3 && y === 9) lay(r, x, y, 'ember', 0, 0.95);
    if ((a === 2 || a === 4) && y === 9) lay(r, x, y, 'ember', 0, 0.45);
    if (y >= 12 && y <= 13 && a <= y - 12) lay(r, x, y, 'dark', 0, -0.35);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}

/** A slim bar for what grows slowly. 28 × 9, cut 3 / 9 / 3. */
export function slimTrough(): Pixmap {
  const W = 28, H = 9, r = relief(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), b = Math.abs(y - 4);
    if (ex > 3 && b === 3) lay(r, x, y, 'bronze', 1.4, -0.16 + worn(x, y, 89));
    const o = Math.abs(ex - 4) + b;
    if (o < 4.6) lay(r, x, y, 'bronze', 3.4 - o * 0.4, 0.04);
    if (o < 1.6) lay(r, x, y, 'ember', 2, 0.72 - o * 0.2);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}

/** A key's cap small enough to lie on a slot's lip. 11 × 11, cut 4 / 4 / 5. */
export function keylet(): Pixmap {
  const p = new Pixmap(11, 11);
  each(11, 11, (x, y) => {
    const ex = Math.min(x, 10 - x), foot = 10 - y;
    if (ex + Math.min(y, foot) < 1) return;
    if (ex === 0 || y === 0 || foot === 0) return ink(p, x, y);
    p.put(x, y, hex(foot < 3 ? (foot === 2 ? '8a7258' : '55433a') : y === 1 ? 'fbf2dc' : ex === 1 ? 'cdbb9c' : 'e2d4b8'));
  });
  return p;
}

/** Every piece by the name the page calls it (`--kit-<name>`). */
export function kitPieces(): Record<string, Pixmap> {
  const out: Record<string, Pixmap> = {
    ground: ground(), panel: panelFrame(), slim: slimFrame(), steel: slimFrame('steel'), well: well(), crest: crest(), rule: rule(), plaque: plaque(),
    focus: focusRing(), trough: trough(), fills: fills(), keycap: keycap(), 'keycap-lit': keycap(true), handle: handle(false), 'handle-lit': handle(true),
    'lamp-off': lamp(false), 'lamp-on': lamp(true), thumb: thumb(false), 'thumb-lit': thumb(true), pointer: pointer(false), 'pointer-lit': pointer(true),
    leather: ground('1b1113 1f1315 231617 281a19 2d1e1b 150c0f 38251f'), boss: bossFrame(), 'boss-gold': bossFrame('gold', 'crimson'), 'boss-second': bossFrame('gold', 'ember'), skull: skull(), 'trough-slim': slimTrough(), keylet: keylet(),
    tab: tabPlate(false, false), 'tab-lit': tabPlate(false, true), 'tab-on': tabPlate(true, false), 'slot-gems': slotGems(),
  };
  for (const s of ['idle', 'lit', 'held', 'picked', 'bare', 'down'] as const) out[`slot-${s}`] = slot(s);
  for (const f of ['idle', 'lit', 'down', 'off'] as const) {
    out[`btn-iron-${f}`] = buttonPlate('iron', f);
    if (f !== 'off') for (const kind of ['iron', 'crimson'] as const) out[`sign-${kind}-${f}`] = signPlate(f, kind);
  }
  return { ...out, ...fineParts() };
}
