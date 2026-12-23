/**
 * What men left in the East Road's distance (T-170): abbeys without roofs, bridges that stop, kings nobody buried.
 * Each is a small stencil built from its own random numbers, standing on its bottom row; road-backdrop.ts lights it
 * from the upper left and sets it into a layer in that land's colours. Pure: no DOM, no state.
 */
export const STONE = 1;
/** A window with somebody behind it. */
export const LAMP = 2;
/** A hollow with no light in it. */
export const HOLLOW = 3;
/** Stone behind other stone, in its shadow. */
export const BACK = 4;

type Rand = () => number;

/** A stencil: x runs from the middle, y upward from the ground. */
export class Stencil {
  readonly w: number;
  readonly h: number;
  readonly m: Uint8Array;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.m = new Uint8Array(w * h);
  }
  at(x: number, y: number): number {
    const c = Math.round(x) + (this.w >> 1);
    const r = Math.round(y);
    return c < 0 || r < 0 || c >= this.w || r >= this.h ? 0 : this.m[r * this.w + c];
  }
  put(x: number, y: number, v = STONE): void {
    const c = Math.round(x) + (this.w >> 1);
    const r = Math.round(y);
    if (c >= 0 && r >= 0 && c < this.w && r < this.h) this.m[r * this.w + c] = v;
  }
  box(x0: number, x1: number, y0: number, y1: number, v = STONE): void {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) for (let y = Math.round(y0); y <= Math.round(y1); y++) this.put(x, y, v);
  }
  /** From (xa..xb) at y0 to a point. */
  spire(xa: number, xb: number, y0: number, h: number, v = STONE): void {
    for (let j = 0; j <= h; j++) { const k = j / h; const m = (xa + xb) / 2; this.box(xa + (m - xa) * k, xb + (m - xb) * k, y0 + j, y0 + j, v); }
  }
  disc(cx: number, cy: number, rx: number, ry: number, v = STONE): void {
    for (let y = -Math.ceil(ry); y <= ry; y++) { const k = 1 - (y / ry) ** 2; if (k >= 0) this.box(cx - Math.sqrt(k) * rx, cx + Math.sqrt(k) * rx, cy + y, cy + y, v); }
  }
  bar(x0: number, y0: number, x1: number, y1: number, w0: number, w1 = w0, v = STONE): void {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4));
    for (let i = 0; i <= n; i++) { const t = i / n; const w = (w0 + (w1 - w0) * t) / 2; const x = x0 + (x1 - x0) * t; const y = y0 + (y1 - y0) * t; this.box(x - w + 0.5, x + w - 0.5, y - w + 0.5, y + w - 0.5, v); }
  }
  /** A pointed opening: `half` wide each side, its sill at y0, `h` tall. */
  lancet(cx: number, y0: number, half: number, h: number, v = 0): void {
    const spring = Math.max(0, h - half * 1.9);
    for (let j = 0; j <= h; j++) { const k = j <= spring ? 1 : Math.sqrt(Math.max(0, 1 - ((j - spring) / (h - spring + 0.6)) ** 1.7)); this.box(cx - half * k, cx + half * k, y0 + j, y0 + j, v); }
  }
  /** Bites a wall's top away: what stands above a wandering line is gone. */
  ruin(x0: number, x1: number, y: (x: number) => number): void {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) for (let j = Math.ceil(y(x)); j < this.h; j++) this.put(x, j, 0);
  }
  rubble(x0: number, x1: number, r: Rand): void {
    for (let x = x0; x < x1; x += 2 + r() * 5) { const h = r() * 3; this.box(x, x + 1 + r() * 3, 0, h); }
  }
}

const jag = (r: Rand, step = 3): ((x: number) => number) => { const v = Array.from({ length: 80 }, () => r()); return (x) => v[(((Math.floor(x / step) % 80) + 80) % 80)]; };

/** A west front that outlived its nave: gable, rose, one tower, and arcades walking off into nothing. */
function abbey(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(108 * k), Math.round(72 * k));
  const j = jag(r);
  const U = (n: number) => n * k;
  // The nave behind, its roof long gone.
  s.box(U(12), U(50), 0, U(27));
  s.ruin(U(13), U(51), (x) => U(27) - ((x - U(12)) / U(38)) ** 1.6 * U(17) - j(x) * U(5));
  for (let i = 0; i < 3; i++) s.lancet(U(19 + i * 11.5), 0, U(3.4), U(17 - i * 3));
  // Its buttresses, one still flying.
  s.bar(U(24), U(24), U(36), U(9), U(1.6)); s.box(U(35), U(38), 0, U(12 + r() * 4));
  // The front.
  s.box(U(-13), U(13), 0, U(34));
  s.spire(U(-15), U(15), U(34), U(21));
  s.box(-0.4, 0.4, U(54), U(60)); s.box(-1.6, 1.6, U(58), U(58));
  for (const d of [-1, 1]) { s.box(U(d * 14) - U(1.6), U(d * 14) + U(1.6), 0, U(38)); s.spire(U(d * 14) - U(2), U(d * 14) + U(2), U(38), U(9)); }
  s.disc(0, U(33), U(6), U(6), 0);
  for (let a = 0; a < 4; a++) { const q = (a * Math.PI) / 4; s.bar(Math.cos(q) * U(6), U(33) + Math.sin(q) * U(6), -Math.cos(q) * U(6), U(33) - Math.sin(q) * U(6), 1); }
  s.lancet(0, 0, U(5), U(18), HOLLOW);
  s.lancet(0, 0, U(3), U(14), r() < 0.35 ? LAMP : 0);
  for (const d of [-1, 1]) s.lancet(U(9 * d), U(9), U(1.4), U(12));
  // One tower, its crown broken.
  s.box(U(-31), U(-18), 0, U(56));
  s.ruin(U(-32), U(-17), (x) => U(50) - (x + U(31)) * 0.5 + j(x) * U(9));
  s.lancet(U(-24.5), U(28), U(2.4), U(13)); s.lancet(U(-24.5), U(10), U(1.4), U(8), HOLLOW);
  s.box(U(-32), U(-17), U(23), U(24.4)); s.box(U(-32.5), U(-30), 0, U(18)); s.box(U(-18), U(-16), 0, U(14));
  s.rubble(U(38), U(53), r); s.rubble(U(-44), U(-32), r);
  return s;
}

/** A road carried over a valley on arches, until it is not. */
function viaduct(k: number, r: Rand): Stencil {
  const n = 5 + Math.floor(r() * 3);
  const span = Math.round(19 * k);
  const H = Math.round((38 + r() * 14) * k);
  const s = new Stencil(n * span + 14, H + 12);
  const x0 = -(n * span) / 2;
  const gone = 2 + Math.floor(r() * (n - 3));
  const j = jag(r, 2);
  s.box(x0, x0 + n * span, 0, H);
  for (let i = 0; i < n; i++) {
    const c = x0 + (i + 0.5) * span;
    s.lancet(c, 0, span * 0.36, H - 6 * k);
    if (i !== gone && H > 40 * k) for (const d of [-1, 0, 1]) s.box(c + (i + 0.5 + d) * 0, c, 0, 0, 0);
  }
  for (let i = 0; i <= n; i++) { const c = x0 + i * span; s.box(c - 2.6 * k, c + 2.6 * k, 0, H * 0.2); s.box(c - 2.2 * k, c + 2.2 * k, H * 0.52, H * 0.52 + 1); }
  s.box(x0 - 1, x0 + n * span + 1, H - 1, H);
  for (let x = x0; x < x0 + n * span; x += 5 * k) s.box(x, x + 2 * k, H, H + 2 * k);
  // The span that fell.
  const a = x0 + gone * span + 2 * k;
  s.ruin(a, a + span - 4 * k, (x) => { const e = Math.min(x - a, a + span - 4 * k - x); return e < 3 * k ? H - 4 * k - e * 2 - j(x) * 4 : 0; });
  s.rubble(a, a + span, r);
  s.ruin(x0 + n * span - 6 * k, x0 + n * span + 6, (x) => H - (x - (x0 + n * span - 6 * k)) * 2.6 - j(x) * 5);
  return s;
}

/** A king in his chair, as tall as a hill: hands on its arms, sword between his knees, his crown against the sky. */
function king(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(74 * k), Math.round(92 * k));
  const U = (n: number) => n * k;
  const j = jag(r);
  // The throne's back stands in its own shadow, so that he stands out from it.
  s.box(U(-17), U(17), 0, U(50), BACK); s.spire(U(-17), U(-11), U(50), U(15), BACK); s.spire(U(11), U(17), U(50), U(15), BACK);
  s.ruin(U(9), U(18), (x) => U(44) + j(x) * U(12));
  // His robe, broad at the lap; his shoulders; his arms along the chair's.
  for (let q = 0; q <= 26; q++) { const w = 8 + Math.sin((q / 26) * 3) * 3.6; s.box(U(-w), U(w), U(26 + q), U(27 + q)); }
  s.disc(U(-10), U(49), U(5), U(4.6)); s.disc(U(10), U(49), U(5), U(4.6));
  for (const d of [-1, 1]) { s.bar(U(d * 11), U(48), U(d * 17), U(33), U(5.4), U(5)); s.bar(U(d * 17), U(33), U(d * 19), U(28), U(5)); s.box(U(d * 18) - U(3.4), U(d * 18) + U(3.4), 0, U(27)); s.disc(U(d * 18), U(27), U(4.6), U(3)); }
  // Knees and shins.
  for (const d of [-1, 1]) { s.disc(U(d * 7), U(25), U(5.6), U(5)); s.box(U(d * 7) - U(4.6), U(d * 7) + U(4.6), U(4), U(25)); s.bar(U(d * 7), U(4), U(d * 7.4), U(20), 1, 1, HOLLOW); }
  s.box(-U(1.6), U(1.6), U(5), U(28), HOLLOW);
  // The head, bowed a little under its crown, and the beard on his breast.
  s.disc(0, U(60), U(5.2), U(7)); for (let q = 0; q < 13; q++) { const w = 4.6 * (1 - (q / 13) ** 1.6); s.box(U(-w), U(w), U(55 - q), U(56 - q)); }
  s.box(U(-6), U(6), U(64), U(66)); for (let i = -2; i <= 2; i++) s.spire(U(i * 2.7) - U(1.1), U(i * 2.7) + U(1.1), U(66), U(i % 2 ? 5 : 8));
  for (const d of [-1, 1]) s.box(U(d * 2.3) - U(1), U(d * 2.3) + U(0.8), U(59.6), U(61), HOLLOW);
  if (r() < 0.45) s.ruin(U(1), U(9), (x) => U(66) - (x - U(1)) * 0.9);
  // The sword.
  s.bar(0, U(2), 0, U(35), U(2.6)); s.bar(U(-6), U(34), U(6), U(34), U(2)); s.bar(0, U(34), 0, U(41), U(1.8)); s.disc(0, U(42), U(1.8), U(1.8));
  s.box(U(-28), U(28), 0, U(3)); s.box(U(-24), U(24), U(3), U(5.6));
  s.rubble(U(22), U(35), r); s.rubble(U(-35), U(-26), r);
  return s;
}

/** A blade that was somebody's, stood where it was dropped. */
function sword(k: number, r: Rand): Stencil {
  const H = (58 + r() * 26) * k;
  const lean = (r() - 0.5) * 22 * k;
  const s = new Stencil(Math.round(70 * k), Math.round(H + 14 * k));
  const g = H * 0.7;
  const at = (y: number) => lean * (y / H);
  s.bar(at(0), 0, at(g), g, 4.4 * k, 6.4 * k);
  s.bar(at(g * 0.24), g * 0.24, at(g * 0.96), g * 0.96, 1, 1, HOLLOW);
  const n = Math.hypot(lean, H); const ux = H / n, uy = -lean / n;
  s.bar(at(g) - ux * 12 * k, g - uy * 12 * k, at(g) + ux * 12 * k, g + uy * 12 * k, 3 * k);
  for (const d of [-1, 1]) s.disc(at(g) + d * ux * 12 * k, g + d * uy * 12 * k, 2.2 * k, 2.6 * k);
  s.bar(at(g), g, at(H), H, 2.6 * k); s.disc(at(H), H, 3.2 * k, 3.2 * k);
  // A length of chain it was once held down with.
  const x = at(g) + ux * 11 * k;
  for (let y = g - 4 * k, i = 0; y > g * (0.3 + r() * 0.1); y -= 2, i++) s.put(x + (i % 2), y);
  s.disc(at(0), 0, 9 * k, 3 * k); s.rubble(-14 * k, 14 * k, r);
  return s;
}

/** A mill with two sails left. */
function mill(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(64 * k), Math.round(72 * k));
  const U = (n: number) => n * k;
  for (let y = 0; y < U(36); y++) { const w = U(9 - (y / U(36)) * 3.4); s.box(-w, w, y, y); }
  s.spire(U(-7.4), U(7.4), U(36), U(9));
  s.lancet(0, 0, U(2.4), U(8), HOLLOW); s.box(-1, 1, U(21), U(25), r() < 0.4 ? LAMP : HOLLOW);
  const a0 = r() * 1.5;
  for (let i = 0; i < 4; i++) {
    const a = a0 + (i * Math.PI) / 2; const L = U(i === 2 ? 11 : 27); const [c, q] = [Math.cos(a), Math.sin(a)]; const hub = U(37);
    s.bar(0, hub, c * L, hub + q * L, 1.4 * k, 1);
    if (i !== 2) for (let t = 0.28; t < 1; t += 0.09) if (r() < 0.8) s.bar(c * L * t, hub + q * L * t, c * L * t - q * U(6), hub + q * L * t + c * U(6), 1);
    if (i !== 2) s.bar(c * L * 0.28 - q * U(6), hub + q * L * 0.28 + c * U(6), c * L - q * U(6), hub + q * L + c * U(6), 1);
  }
  s.box(U(9), U(20), 0, U(9)); s.spire(U(8), U(21), U(9), U(6)); s.rubble(U(-20), U(-9), r);
  return s;
}

/** A house of prayer grown up a rock, a stair to its door, and somebody still awake in it. */
function cloister(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(96 * k), Math.round(92 * k));
  const U = (n: number) => n * k;
  const j = jag(r, 4);
  for (let x = U(-44); x <= U(44); x++) { const e = 1 - Math.abs(x / U(45)) ** 1.5; s.box(x, x, 0, U(26) * e + j(x) * U(6) * e); }
  const house = (x: number, w: number, y: number, h: number, roof: number) => {
    s.box(U(x), U(x + w), U(y), U(y + h)); s.spire(U(x) - 1, U(x + w) + 1, U(y + h), U(roof));
    for (let yy = y + 5; yy < y + h - 4; yy += 8) for (let xx = x + 2.6; xx < x + w - 1; xx += 4.4) { const v = r(); if (v < 0.62) s.box(U(xx) - 0.4, U(xx) + 0.6, U(yy), U(yy) + 2, v < 0.3 ? LAMP : HOLLOW); }
  };
  house(-30, 13, 14, 20, 9); house(16, 14, 12, 18, 10); house(-20, 15, 20, 30, 15); house(4, 14, 22, 24, 12); house(-7, 11, 24, 40, 24);
  s.box(0, 0, U(88), U(92)); s.box(-1, 1, U(90), U(90));
  for (let i = 0; i < 9; i++) s.box(U(24 + i * 2.2), U(27 + i * 2.2), U(16 - i * 2), U(17.4 - i * 2));
  s.box(U(-31), U(31), U(18), U(20));
  for (let x = U(-31); x < U(31); x += 3) s.box(x, x + 1, U(20), U(21));
  return s;
}

/** A hill of crosses, and the great one they were put up under. */
function crosses(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(100 * k), Math.round(70 * k));
  const U = (n: number) => n * k;
  const hill = (x: number) => 13 * Math.max(0, 1 - (x / 48) ** 2);
  for (let x = U(-48); x <= U(48); x++) s.box(x, x, 0, U(hill(x / k)));
  for (let i = 0; i < 15; i++) {
    const x = -42 + r() * 84; if (Math.abs(x) < 7) continue;
    const h = 8 + r() * 15; const y = hill(x) - 1; const l = (r() - 0.5) * 5;
    s.bar(U(x), U(y), U(x + l), U(y + h), k > 1.2 ? 2 : 1); s.bar(U(x + l * 0.7 - 3 - r() * 2), U(y + h * 0.7), U(x + l * 0.7 + 3 + r() * 2), U(y + h * 0.7 + (r() - 0.5) * 2), k > 1.2 ? 2 : 1);
  }
  s.bar(0, U(12), U(1), U(56), U(3), U(2.4)); s.bar(U(-12), U(45), U(13), U(44), U(2.4));
  for (let i = -9; i < 11; i += 2) if (r() < 0.8) s.bar(U(i), U(44), U(i + 0.5), U(44 - 4 - r() * 12), 1);
  s.disc(U(0.6), U(45), U(6), U(6)); s.disc(U(0.6), U(45), U(4), U(4), 0); s.bar(U(-5), U(45), U(6), U(45), U(2)); s.bar(U(0.6), U(39), U(0.8), U(51), U(2));
  return s;
}

/** A hand of stone, reaching out of the ground for whatever put it there. */
function hand(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(62 * k), Math.round(74 * k));
  const U = (n: number) => n * k;
  for (let y = 0; y < U(26); y++) { const w = U(9 + (y / U(26)) * 3); s.box(-w, w, y, y); }
  s.box(U(-11), U(11), U(8), U(10), HOLLOW);
  s.disc(0, U(30), U(13), U(10));
  const tip = [[-15, 58, -4], [-6, 66, -1], [3, 67, 1], [12, 60, 4]];
  tip.forEach(([x, y, b], i) => {
    const root = -9 + i * 6; const lost = i === Math.floor(r() * 6);
    s.bar(U(root), U(34), U((root + x) / 2 + b), U(48), U(5.4), U(4.8)); if (lost) return;
    s.bar(U((root + x) / 2 + b), U(48), U(x), U(y), U(4.8), U(3)); s.bar(U(x), U(y), U(x + 3 - i), U(y - 5), U(3), U(2));
  });
  s.bar(U(11), U(26), U(20), U(37), U(6), U(4.6)); s.bar(U(20), U(37), U(18), U(47), U(4.6), U(3));
  for (let i = 0; i < 3; i++) s.bar(U(-6 + i * 6), U(24), U(-5 + i * 6), U(36), 1, 1, HOLLOW);
  s.disc(0, 0, U(18), U(5)); s.rubble(U(-28), U(28), r);
  return s;
}

/** A gate with no wall, and the bell that hangs in it. */
function gate(k: number, r: Rand): Stencil {
  const s = new Stencil(Math.round(64 * k), Math.round(88 * k));
  const U = (n: number) => n * k;
  s.box(U(-22), U(22), 0, U(58)); s.spire(U(-20), U(20), U(58), U(20));
  s.lancet(0, 0, U(13), U(56));
  for (const d of [-1, 1]) { s.box(U(d * 22) - U(3), U(d * 22) + U(3), 0, U(66)); s.spire(U(d * 22) - U(3.4), U(d * 22) + U(3.4), U(66), U(14)); s.lancet(U(d * 17.6), U(14), U(1.3), U(20), HOLLOW); }
  s.disc(0, U(65), U(3), U(3), 0);
  s.bar(0, U(56), 0, U(45), 1); s.disc(0, U(39), U(4.4), U(6)); s.box(U(-6), U(6), U(33), U(35)); s.box(-1, 1, U(30), U(33));
  const j = jag(r);
  s.ruin(U(12), U(26), (x) => U(48) + j(x) * U(14) - Math.max(0, x - U(20)) * 1.4);
  s.box(U(-27), U(-10), 0, U(3)); s.box(U(10), U(27), 0, U(3)); s.rubble(U(16), U(32), r);
  return s;
}

const KINDS = { abbey, viaduct, king, sword, mill, cloister, crosses, hand, gate } as const;
export type SceneKind = keyof typeof KINDS;

/** What stands in each land's distance: on the second layer (small) and the third (great). */
export const SCENES: Readonly<Record<string, readonly [readonly SceneKind[], readonly SceneKind[]]>> = {
  r: [['abbey', 'mill', 'crosses'], ['mill', 'crosses']],
  f: [['abbey', 'mill', 'viaduct'], ['crosses', 'gate', 'abbey']],
  s: [['cloister', 'viaduct', 'gate'], ['king', 'gate']],
  m: [['abbey', 'viaduct', 'crosses'], ['king', 'crosses', 'abbey', 'gate']],
  b: [['sword', 'king', 'hand'], ['sword', 'hand', 'king']],
  c: [['viaduct', 'cloister', 'king'], ['king', 'sword', 'gate']],
  t: [['abbey', 'gate', 'cloister'], ['gate', 'king', 'abbey']],
  h: [['viaduct', 'abbey', 'cloister'], ['king', 'gate', 'viaduct']],
  d: [['abbey', 'viaduct', 'cloister'], ['king', 'abbey', 'gate']],
  g: [['viaduct', 'crosses', 'sword'], ['crosses', 'sword']],
  n: [['abbey', 'gate', 'viaduct'], ['gate', 'king']],
  a: [['gate', 'abbey', 'mill'], ['gate', 'king']],
  e: [['hand', 'king', 'gate'], ['hand', 'sword', 'king']],
};

/** What stands in a cell of the distance. They take turns, so nothing is seen beside another of its kind. */
export function sceneAt(biome: string, layer: 1 | 2, cell: number): SceneKind | undefined {
  const kinds = SCENES[biome]?.[layer - 1];
  return kinds?.[((cell % kinds.length) + kinds.length) % kinds.length];
}

export function paintScene(kind: SceneKind, k: number, r: Rand): Stencil {
  return KINDS[kind](k, r);
}
