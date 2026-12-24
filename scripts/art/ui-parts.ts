/**
 * The interface's metalwork, second bench (T-175, D-144): a shape of its own for every kind of thing a hand can do.
 * What a page is for is a cartouche with gold beads in its corners; what cannot be undone wears thorns; what is chosen is a
 * chamfered plate cut with chevrons; a menu is a course of slats that end in a point, each with its sign in a ring; a list is
 * rows held between brackets; a switch is a bolt that slides; a colour is a cut stone in a setting; a name goes in a field.
 * The light and the ramps are ui-kit's.
 */
import { hex, Pixmap, valueNoise } from '../lib/pixmap.ts';
import { paintSign } from './icons/signs.ts';
import { lay, light, relief, type Ramp, type Relief } from './relief.ts';

const INK = hex('07060c'), noise = valueNoise(1975), LIT = { warm: 0.28, base: 0.4, dither: 0.42 } as const;
const worn = (x: number, y: number, s = 0): number => (noise(x * 0.31 + s, y * 0.31) - 0.5) * 0.16;
const each = (w: number, h: number, f: (x: number, y: number) => void): void => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) f(x, y); };
type Finish = 'idle' | 'lit' | 'down';

/** An ember line at the foot of a face, spilling up it. */
function spill(p: Pixmap, r: Relief, face: Ramp, base: number, colour: string, k = 1, from = 3): void {
  for (let x = from; x < r.w - 3; x++) for (let i = 0; i < 7; i++) if (r.mat[(base - i) * r.w + x] === face) p.set(x, base - i, hex(colour, Math.round([200, 104, 64, 40, 24, 14, 6][i]! * k)));
}
/** A lattice woven into a face, eight cells to a step, so it repeats with the plate. */
const damask = (x: number, y: number): number => { const a = (x + y + 64) % 8, b = (x - y + 64) % 8; return a === 0 || b === 0 ? -0.055 : a === 4 && b === 4 ? 0.09 : 0; };

/** 56 × 24, cut 9 / 12 / 10. */
export function plate(kind: 'crimson' | 'chosen' | 'grave', finish: Finish): Pixmap {
  const W = 56, H = 24, r = relief(W, H), lit = finish === 'lit', down = finish === 'down', top = down ? 1 : 0, foot = down ? 0 : 1;
  const rim: Ramp = kind === 'grave' ? 'steel' : 'gold', face: Ramp = kind === 'chosen' ? 'bronze' : 'crimson';
  const rimT = (kind === 'grave' ? -0.4 : kind === 'chosen' ? -0.08 : -0.12) + (lit ? 0.2 : down ? -0.07 : 0), faceT = (kind === 'grave' ? -0.38 : kind === 'chosen' ? -0.25 : -0.12) + (lit ? 0.08 : 0) - (down ? 0.1 : 0);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), yy = y - top, ey = Math.min(yy, H - 1 - foot - top - yy);
    let k: number;
    if (kind === 'crimson') k = Math.min(ex, ey, Math.hypot(ex + 0.5, ey + 0.5) - 6.2);
    else if (kind === 'chosen') k = Math.min(ex, ey, (ex + ey - 5) * 0.72);
    else {
      // Thorns: one leaning out over each corner, and one every sixteen cells along the top and the foot.
      const thorn = Math.max(0, 2.6 - Math.abs(ex - 5) * 0.7, 2 - Math.abs(((x + 4) % 16) - 8) * 0.9 - (ex < 12 ? 9 : 0));
      k = Math.min(ex, ey - 2.4 + thorn, (ex + ey - 4) * 0.8);
    }
    if (k < 0) {
      if (kind === 'crimson') { const o = Math.hypot(ex - 2, ey - 2); if (o < 2.5) lay(r, x, y, 'gold', 5 - o * o * 0.5, (lit ? 0.22 : 0.02) - (down ? 0.08 : 0)); }
      if (!down && ey === -1 && ex > (kind === 'grave' ? 5 : 7)) lay(r, x, y, rim, 0, -0.34);
      return;
    }
    if (k < 2) lay(r, x, y, rim, 2.2 - Math.abs(k - 0.7) * 0.8, rimT + worn(x, y, 17));
    else if (k < 3) lay(r, x, y, 'dark', -1.2, -0.3);
    else {
      const bevel = k < 4 ? (y < H / 2 ? 0.08 : -0.06) : 0, fall = (1 - y / H) * 0.16;
      let t = faceT + bevel + fall, z = noise(x * 0.16, y * 0.3 + 5) * 0.8;
      if (kind === 'crimson') t += damask(x, y - top);
      if (kind === 'chosen' && ex > 4 && ex < 12) { const v = (ex + Math.abs(yy - 11) * 0.8) % 3.4; if (v < 1.1 && ex + Math.abs(yy - 11) * 0.8 < 12.5) { z -= 1.4; t -= 0.12; } }
      if (kind === 'grave') { const c = noise(x * 0.22 + 40, y * 0.34); if (Math.abs(c - 0.5) < 0.022) { z -= 1.6; t -= 0.16; } }
      lay(r, x, y, face, z, t);
    }
  });
  const p = light(r, LIT);
  if (lit || kind === 'chosen') spill(p, r, face, H - 1 - foot - (kind === 'grave' ? 5 : 3), kind === 'chosen' ? 'ff8a34' : 'ffb35a', kind === 'chosen' && !lit ? 0.75 : 1);
  p.outline(INK);
  return p;
}

/** A card that stands as tall as what is on it: its cloth repeats both ways, and a leaf folds over each corner. 48 × 48, cut at 12. */
export function card(state: 'idle' | 'lit' | 'on' | 'down' | 'off'): Pixmap {
  const N = 48, r = relief(N, N), on = state === 'on', rim: Ramp = on ? 'gold' : state === 'off' ? 'dark' : 'bronze', face: Ramp = on ? 'crimson' : 'dark';
  const t = { idle: -0.16, lit: 0.12, on: -0.02, down: -0.24, off: 0.08 }[state];
  each(N, N, (x, y) => {
    const ex = Math.min(x, N - 1 - x), ey = Math.min(y, N - 1 - y), k = Math.min(ex, ey, Math.hypot(ex + 0.5, ey + 0.5) - 4.6);
    if (k < 0) { const o = Math.hypot(ex - 1.6, ey - 1.6); if (o < 2.2) lay(r, x, y, rim, 4.4 - o * o * 0.5, t + 0.08); return; }
    if (k < 1.9) lay(r, x, y, rim, 2.2 - Math.abs(k - 0.7) * 0.8, t + worn(x, y, 81));
    else if (k < 2.9) lay(r, x, y, 'dark', -1.2, -0.3);
    else {
      // The leaf: a point run in from the corner, with its rib.
      const d = (ex + ey) * 0.707, w = Math.abs(ex - ey) * 0.707;
      if (d < 11.4 && w < (11.6 - d) * 0.62 && state !== 'off') lay(r, x, y, rim, 2.6 - w * 0.5 - (w < 0.8 ? 1 : 0), t - 0.1);
      else lay(r, x, y, face, 0, (on ? -0.2 : 0.03) + damask(x, y) * (on ? 1 : 0.5) + (state === 'lit' ? 0.06 : state === 'down' ? -0.08 : 0));
    }
  });
  const p = light(r, LIT);
  if (state === 'lit' || on) spill(p, r, face, N - 5, 'ff8a34', on ? 1 : 0.8);
  p.outline(INK);
  return p;
}

/** A course of a menu: a ring for its sign, and a slat that runs out to a point. 84 × 26, cut 8 / 22 / 8 / 30. */
export function slat(kind: 'iron' | 'grave', finish: Finish): Pixmap {
  const W = 84, H = 26, r = relief(W, H), lit = finish === 'lit', down = finish === 'down', on = lit || down, cy = 12.5;
  const face: Ramp = on ? 'crimson' : 'dark', rim: Ramp = kind === 'grave' && on ? 'steel' : on ? 'gold' : 'bronze', faceT = (kind === 'grave' && on ? -0.34 : on ? -0.12 : 0) - (down ? 0.1 : 0);
  each(W, H, (x, y) => {
    const b = Math.abs(y - cy), end = W - 4 - x, half = Math.min(9.5, 1.6 + end * 0.92), k = Math.min(half - b, end * 0.7);
    if (x > 12 && k >= 0) {
      if (k < (on ? 1.8 : 1.1)) lay(r, x, y, rim, 2 - Math.abs(k - 0.6) * 0.6, (on ? (down ? -0.14 : 0.04) : -0.26) + worn(x, y, 5));
      else if (k < (on ? 2.8 : 2)) lay(r, x, y, 'dark', -1.2, -0.3);
      else lay(r, x, y, face, noise(x * 0.12, y * 0.34) * 0.9, faceT + (1 - y / H) * (on ? 0.16 : 0.08) + (on ? damask(x, y) : 0));
    }
    // A bead at the point, and a dart cut behind it.
    const bead = Math.hypot(x - (W - 4), y - cy); if (bead < 2.7) lay(r, x, y, rim, 4.6 - bead, on ? 0.1 : -0.12);
    const o = Math.max(Math.abs(x - 12.5), b, (Math.abs(x - 12.5) + b) * 0.72);
    if (o < 12.4) {
      if (o > 9.4) lay(r, x, y, on ? 'gold' : 'bronze', 4 - Math.abs(o - 10.8) * 0.9, (on ? 0.02 : -0.14) - (down ? 0.08 : 0) + worn(x, y, 9));
      else if (o > 8.4) lay(r, x, y, 'dark', -1, -0.3);
      else lay(r, x, y, on ? 'crimson' : 'dark', noise(x * 0.3, y * 0.3) * 0.7, (on ? -0.24 : -0.04) + (1 - y / H) * 0.1);
    }
  });
  const p = light(r, LIT);
  if (lit) spill(p, r, face, 19, 'ffb35a', 1, 26);
  if (lit) each(25, H, (x, y) => { const t = Math.hypot(x - 12.5, y - 21) / 11; if (r.mat[y * W + x] === 'crimson' && t < 1) p.set(x, y, hex('ff8a34', Math.round(150 * (1 - t)))); });
  p.outline(INK);
  return p;
}

/** A row of a list, held between two brackets. 64 × 24, cut 8 / 22. */
export function row(state: 'idle' | 'lit' | 'on' | 'off'): Pixmap {
  const W = 64, H = 24, r = relief(W, H), metal: Ramp = state === 'on' ? 'gold' : state === 'off' ? 'dark' : 'bronze', t = { idle: -0.16, lit: 0.12, on: -0.02, off: 0.12 }[state];
  const under = new Pixmap(W, H), fill = { idle: '15111f', lit: '231722', on: '2c1a1e', off: '100d18' }[state];
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y);
    if (ex + ey < 2) return;
    under.put(x, y, hex(fill, 235));
    if (ey === 0) under.put(x, y, hex(state === 'off' ? '1d1826' : state === 'idle' ? '3a2430' : '7e4427'));
    else if (ey === 1) under.put(x, y, hex('0b0912'));
    // The bracket: a post, and an arm along the top and the foot that thins to nothing, with a nail where they meet.
    const post = ex < 3 ? 2 - Math.abs(ex - 1) * 0.8 : -9, arm = ex < 10 && ey < 3 - Math.max(0, ex - 4) * 0.42 ? 2 - Math.abs(ey - 1) * 0.7 : -9, nail = Math.abs(ex - 3) + Math.abs(ey - 3);
    if (nail < 2.6) lay(r, x, y, metal, 4 - nail * 0.7, t + 0.1);
    else if (Math.max(post, arm) > 0) lay(r, x, y, metal, Math.max(post, arm), t + worn(x, y, 21));
  });
  if (state === 'lit' || state === 'on') each(22, H, (x, y) => { if (x > 2) under.set(x, y, hex('ff8a34', Math.round((state === 'lit' ? 120 : 84) * (1 - x / 22) ** 1.6))); });
  under.blit(light(r, LIT), 0, 0);
  under.outline(INK);
  return under;
}

/** The channel a switch's bolt runs in: cold, or with an ember behind it. 32 × 15. */
export function channel(on: boolean): Pixmap {
  const W = 32, H = 15, r = relief(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), b = Math.abs(y - 7), k = Math.min(ex, 6 - b, (ex + 6 - b - 3) * 0.72);
    if (k < 0) return;
    if (k < 1.8) lay(r, x, y, 'bronze', 2 - Math.abs(k - 0.7) * 0.8, (on ? 0.06 : -0.14) + worn(x, y, 3));
    else if (on) lay(r, x, y, 'ember', 0, 0.3 + (x / W) * 0.42 - Math.abs(b - 0.5) * 0.09);
    else lay(r, x, y, 'dark', -1.4, -0.22);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}
/** The bolt itself: iron when it is drawn, gold with a live coal when it is home. 15 × 15. */
export function bolt(on: boolean): Pixmap {
  const N = 15, r = relief(N, N);
  each(N, N, (x, y) => {
    const a = Math.abs(x - 7), b = Math.abs(y - 7), o = Math.max(a, b, (a + b) * 0.74);
    if (o > 6.4) return;
    if (o > 3.7) lay(r, x, y, on ? 'gold' : 'steel', 5 - Math.abs(o - 5) * 0.8, on ? 0 : -0.34);
    else if (o > 2.8) lay(r, x, y, 'dark', 1, -0.3);
    else lay(r, x, y, on ? 'ember' : 'dark', 2 - o * 0.3, on ? 0.95 - o * 0.12 : 0);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}

/** A small stud for a word among many: chosen, or under the hand, or not to be had. 24 × 14, cut 5 / 6. */
export function stud(state: 'on' | 'lit' | 'off'): Pixmap {
  const W = 24, H = 14, r = relief(W, H), on = state === 'on';
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y), k = Math.min(ex, ey, (ex + ey - 2.5) * 0.72);
    if (k < 0) return;
    if (k < 1) lay(r, x, y, on ? 'gold' : state === 'lit' ? 'bronze' : 'dark', 1.6, (on ? -0.04 : state === 'lit' ? -0.1 : 0.04) + worn(x, y, 71));
    else lay(r, x, y, on ? 'bronze' : 'dark', noise(x * 0.2, y * 0.3) * 0.7, (on ? -0.22 : state === 'lit' ? 0.04 : -0.14) + (1 - y / H) * 0.12);
  });
  const p = light(r, LIT);
  if (on) spill(p, r, 'bronze', H - 3, 'ff8a34', 0.7, 2);
  p.outline(INK);
  return p;
}

const SW = 18, SH = 16;
const octagon = (x: number, y: number): number => { const a = Math.abs(x - 8.5) - 1, b = Math.abs(y - 7.5); return Math.max(a, b, (a + b) * 0.74); };
/** The setting round a colour. 18 × 16. */
export function bezel(state: 'idle' | 'lit' | 'held'): Pixmap {
  const r = relief(SW, SH);
  each(SW, SH, (x, y) => {
    const o = octagon(x, y), a = Math.abs(x - 8.5), b = Math.abs(y - 7.5);
    if (o <= 7.6 && o > 5.2) lay(r, x, y, state === 'held' ? 'gold' : 'bronze', 2.6 - Math.abs(o - 6.4), { idle: -0.24, lit: 0.1, held: 0.12 }[state] + worn(x, y, 33));
    // Four claws hold the chosen one.
    if (state === 'held' && ((a < 1.4 && b > 3.8 && b < 7.6) || (b < 1.4 && a > 4.8 && a < 8.6))) lay(r, x, y, 'gold', 5, 0.14);
  });
  const p = light(r, LIT);
  p.outline(INK);
  return p;
}
/** Where the stone lies: a mask, so the page gives it its colour. */
export function stoneMask(): Pixmap {
  const p = new Pixmap(SW, SH);
  each(SW, SH, (x, y) => { if (octagon(x, y) <= 5.4) p.put(x, y, hex('ffffff')); });
  return p;
}
/** The cut of the stone: light and shade to lie over any colour. */
export function stoneCut(): Pixmap {
  const p = new Pixmap(SW, SH);
  each(SW, SH, (x, y) => {
    const o = octagon(x, y), dx = x - 8.5, dy = y - 7.5;
    if (o > 5.4) return;
    if (o < 2.6) return p.put(x, y, hex('ffffff', dx + dy < -1.4 ? 46 : 0));
    const up = -dy * 0.86 - dx * 0.5;
    p.put(x, y, up > 0 ? hex('ffffff', Math.round(Math.min(84, up * 19))) : hex('0a0612', Math.round(Math.min(130, -up * 28))));
  });
  p.put(6, 4, hex('ffffff', 235)); p.put(7, 4, hex('ffffff', 170)); p.put(6, 5, hex('ffffff', 130));
  return p;
}

/** Where a name is written: a sunk strip between two scrolled ends. 48 × 22, cut 8 / 12. */
export function field(lit: boolean): Pixmap {
  const W = 48, H = 22, r = relief(W, H), under = new Pixmap(W, H);
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y);
    if (ex < 3 && ey > 1) return;
    if (ex >= 3) under.put(x, y, hex(y === 0 ? '07060c' : y === 1 ? '0b0912' : y === H - 1 ? (lit ? 'ff9434' : '7e4427') : y === H - 2 ? (lit ? '6a2413' : '2a1820') : '0e0b13', 244));
  });
  each(W, H, (x, y) => {
    const ex = Math.min(x, W - 1 - x), ey = Math.min(y, H - 1 - y), curl = Math.hypot(ex - 3.4, ey - 3.6);
    if (curl < 3.7) lay(r, x, y, curl < 1.3 ? 'dark' : 'bronze', curl < 1.3 ? 0 : 3.4 - Math.abs(curl - 2.4), (lit ? 0.14 : -0.1) + worn(x, y, 51));
    else if (ex >= 2 && ex < 5) lay(r, x, y, 'bronze', 2.4 - Math.abs(ex - 3) * 0.8, (lit ? 0.1 : -0.14) + worn(x, y, 51));
  });
  under.blit(light(r, LIT), 0, 0);
  under.outline(INK);
  return under;
}

/** The mark round an eight-sided button: four bowed lengths of ember that keep to its shape. 32 × 32. */
export function signFocus(): Pixmap {
  const N = 32, p = new Pixmap(N, N);
  each(N, N, (x, y) => {
    const a = Math.abs(x - 15.5), b = Math.abs(y - 15.5), o = Math.max(a, b, (a + b) * 0.72);
    if (o < 12 || o > 14.4 || Math.abs(a - b) < 2.2 || Math.min(a, b) < 1.6) return;
    p.put(x, y, hex(o > 13.4 ? 'c63c18' : o > 12.6 ? 'ff9434' : 'ffe28e'));
  });
  p.outline(hex('07060c', 230));
  return p;
}

/** The corner of a page that has no frame: two bronze tendrils from a garnet, with leaves. 46 × 46, upper left. */
export function pageCorner(): Pixmap {
  const N = 46, r = relief(N, N);
  const cord = (pts: ReadonlyArray<readonly [number, number]>, w0: number, w1: number): void => {
    for (let s = 0; s < pts.length - 1; s++) for (let i = 0; i <= 40; i++) {
      const u = i / 40, at = (k: 0 | 1): number => { const g = (n: number): number => pts[Math.max(0, Math.min(pts.length - 1, n))]![k]; const [a, b, c, d] = [g(s - 1), g(s), g(s + 1), g(s + 2)] as [number, number, number, number]; return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3); };
      const w = w0 + ((w1 - w0) * (s + u)) / (pts.length - 1), cx = at(0), cy = at(1);
      for (const [px, py] of [[cx, cy], [cy, cx]] as const) for (let y = Math.floor(py - w); y <= py + w; y++) for (let x = Math.floor(px - w); x <= px + w; x++) { const o = Math.hypot(x - px, y - py) / w; if (o <= 1) { const z = 3 * Math.sqrt(1 - o * o); if (x >= 0 && y >= 0 && x < N && y < N && (r.mat[y * N + x] === null || r.z[y * N + x]! < z)) lay(r, x, y, 'bronze', z, -0.04 + worn(x, y, 61)); } }
    }
  };
  cord([[4, 4], [16, 3], [30, 3], [44, 2]], 1.9, 0.7);
  cord([[8, 5], [17, 9], [25, 9], [29, 14], [24, 18], [20, 14]], 1.7, 0.9);
  cord([[26, 4], [32, 8], [38, 7]], 1.6, 0.6);
  cord([[12, 12], [19, 24], [16, 28]], 1.3, 0.6);
  each(14, 14, (x, y) => { const o = Math.abs(x - 6) + Math.abs(y - 6); if (o > 6.5) return; lay(r, x, y, o > 3.4 ? 'gold' : o > 2.6 ? 'dark' : 'crimson', o > 3.4 ? 5 - Math.abs(o - 5) * 0.7 : 4 - o * 0.4, o > 3.4 ? -0.02 : 0.16); });
  const p = light(r, LIT);
  p.outline(INK);
  p.put(5, 5, hex('ffd9b0'));
  return p;
}

export function fineParts(): Record<string, Pixmap> {
  const out: Record<string, Pixmap> = {
    channel: channel(false), 'channel-on': channel(true), bolt: bolt(false), 'bolt-on': bolt(true), 'stud-on': stud('on'), 'stud-lit': stud('lit'), 'stud-off': stud('off'),
    stone: stoneMask(), 'stone-cut': stoneCut(), field: field(false), 'field-lit': field(true), 'sign-focus': signFocus(), corner: pageCorner(),
  };
  for (const f of ['idle', 'lit', 'down'] as const) {
    for (const kind of ['crimson', 'chosen', 'grave'] as const) out[`btn-${kind}-${f}`] = plate(kind, f);
    out[`slat-iron-${f}`] = slat('iron', f);
    if (f !== 'idle') out[`slat-grave-${f}`] = slat('grave', f);
  }
  for (const s of ['idle', 'lit', 'on', 'off'] as const) out[`row-${s}`] = row(s);
  for (const s of ['idle', 'lit', 'held'] as const) out[`bezel-${s}`] = bezel(s);
  for (const s of ['idle', 'lit', 'on', 'down', 'off'] as const) out[`card-${s}`] = card(s);
  for (const n of [1, 2, 3, 4]) out[`rank-${n}`] = paintSign(`rank.${n}`, 1.5);
  return out;
}
