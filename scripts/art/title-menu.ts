/**
 * The title menu's oathstone (T-167): a pillar of basalt courses standing in the turf of the wanderer's cliff. Every
 * menu item is one course with a rune in a bronze socket and a sunken face for its words; chosen, the ember wakes in
 * the rune and runs out along the grooves and cracks, as it does in the Guardian's breastplate. The first course is
 * framed in bronze and never quite goes out. A slim course between them carries the journey's line.
 */
import { hex, Pixmap, valueNoise } from '../lib/pixmap.ts';
import { lay, light, relief, type Relief } from './relief.ts';

/** Width of the pillar, and the heights of its parts (native pixels). base.css counts in the same numbers. */
export const STONE = { w: 188, cap: 15, base: 16, main: 32, item: 24, line: 60, foot: 4 };
export type StoneState = 'idle' | 'lit' | 'down';

const noise = valueNoise(911), h01 = (x: number, y: number, s: number): number => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };

/** Small signs, seven by nine, one for each course: a star, a sword, two flames, a gear, an eye, a book, a gate, and a fire in its bowl (T-176). */
const RUNES = [
  ['...#...', '...#...', '..###..', '.##.##.', '###.###', '.##.##.', '..###..', '...#...', '...#...'],
  ['...#...', '...#...', '...#...', '...#...', '...#...', '.#####.', '...#...', '...#...', '..###..'],
  ['..#....', '..#..#.', '.##..#.', '.##.##.', '##..##.', '#.#.#.#', '#.#.#.#', '#.#.#.#', '.#...#.'],
  ['...#...', '.#.#.#.', '..###..', '.##.##.', '##...##', '.##.##.', '..###..', '.#.#.#.', '...#...'],
  ['.......', '..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..', '.......'],
  ['.......', '##...##', '#.#.#.#', '#..#..#', '#..#..#', '#..#..#', '##.#.##', '..###..', '.......'],
  ['..###..', '.#...#.', '#.....#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '#..#..#', '##.#.##'],
  ['...#...', '..##...', '..###..', '.##.##.', '.#..##.', '..###..', '#.....#', '.#####.', '..###..'],
];

/** Two seams that wander across a course: distance-like value, near 0 on a crack. */
const crack = (x: number, y: number, s: number): number => Math.abs(noise(x * 0.07 + s * 13, y * 0.11 + s * 7) + 0.35 * noise(x * 0.22, y * 0.25 + s) - 0.62);

/** The rough outer edge of the pillar at a height, so its sides are not ruled lines. */
const edge = (y: number, s: number): number => (h01(Math.floor(y / 5), s, 3) < 0.4 ? 1 : 0) + (h01(y, s, 4) < 0.1 ? 1 : 0);

function block(r: Relief, y0: number, h: number, inset: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const l = inset + edge(y + seed * 31, 1), e = r.w - 1 - inset - edge(y + seed * 31, 2);
    for (let x = l; x <= e; x++) {
      const corner = Math.min(x - l, e - x) + Math.min(y, h - 1 - y);
      if (corner < 1) continue;
      const bev = Math.min(2.2, Math.min(y, h - 1 - y) * 1.1 + 0.2, Math.min(x - l, e - x) * 1.1 + 0.2);
      const big = noise(x * 0.09 + seed * 5, y * 0.16), fine = noise(x * 0.42, y * 0.5 + seed * 9);
      lay(r, x, y0 + y, 'stone', bev + big * 2.6 + fine * 0.9, -0.06 + (big - 0.5) * 0.12 + (h01(x, y, seed) - 0.5) * 0.06);
    }
  }
}

/** One course: the words' face sunk into it, the socket and its rune, seams, and a stud at the far end. */
export function course(kind: 'main' | 'item', state: StoneState, seed: number): Pixmap {
  const main = kind === 'main', W = STONE.w, H = main ? STONE.main : STONE.item, r = relief(W, H);
  // The ember's stone reads dark, so the sign burning in it stays clear.
  const lit = state !== 'idle', down = state === 'down' ? 1 : 0, inset = main ? 0 : 3;
  block(r, 0, H, inset, seed);
  const cy = Math.floor(H / 2), sx = main ? 19 : 17, px0 = main ? 33 : 30, px1 = W - (main ? 14 : 13), py0 = main ? 6 : 4, py1 = H - 1 - py0;
  // The face.
  for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) {
    const d = Math.min(y - py0, py1 - y, x - px0, px1 - x), corner = Math.min(x - px0, px1 - x) + Math.min(y - py0, py1 - y);
    if (corner < 3) continue;
    const rim = d === 0 || corner === 3;
    if (main) lay(r, x, y, rim ? 'bronze' : 'crimson', rim ? 2.4 : d === 1 ? 0 : 0.6 + noise(x * 0.1, y * 0.2 + seed) * 2.4, rim ? 0.12 : d === 1 ? -0.3 : -0.14 + (down ? -0.1 : lit ? 0.1 : 0) + 0.2 * Math.max(0, 1 - (x - px0) / 60));
    else lay(r, x, y, 'dark', rim ? 0.4 : -1 + noise(x * 0.12, y * 0.24 + seed * 3) * 1.6, rim ? 0.2 : d === 1 ? -0.2 : 0.02 + (h01(x, y, seed + 9) - 0.5) * 0.08 - down * 0.1);
  }
  // Bronze for the first course: straps over the corners, with rivets.
  if (main) for (const fx of [0, 1]) for (const fy of [0, 1]) for (let i = 0; i < 13; i++) for (let k = 0; k < 4; k++) {
    const a = (x: number, y: number, z: number, t: number) => lay(r, fx ? W - 1 - x : x, fy ? H - 1 - y : y, 'bronze', z, t);
    if (i + k > 0) a(i, k, k === 3 ? 1 : 2.6, k === 3 ? -0.2 : 0.02);
    if (i + k > 0 && i < 12) a(k, i, k === 3 ? 1 : 2.6, k === 3 ? -0.2 : 0.02);
    if (i === 8 && k === 1) { a(i, k, 5, 0.4); a(i + 1, k + 1, 1, -0.3); }
    if (i === 12 && k < 3) a(i, k, 1, -0.25);
  }
  // Seams in the stone; the ember shows in them when it is awake.
  for (let y = 1; y < H - 1; y++) for (let x = inset + 2; x < W - inset - 2; x++) {
    const i = y * W + x;
    if (r.mat[i] !== 'stone' && r.mat[i] !== 'dark') continue;
    const c = crack(x, y, seed + 2), hot = lit && c < 0.017 && Math.hypot(x - sx, (y - cy) * 1.7) < 64 + 30 * h01(seed, 1, 1);
    if (hot) lay(r, x, y, 'ember', -1, 0.78 - Math.hypot(x - sx, y - cy) / 130);
    else if (c < 0.014) lay(r, x, y, r.mat[i]!, r.z[i]! - 1.6, -0.24);
  }
  // Moss in the joints and on the ledges.
  for (let x = inset + 1; x < W - inset - 1; x++) {
    const m = noise(x * 0.06 + seed * 4, seed * 3.3), n = m > 0.6 ? Math.round((m - 0.6) * 14 * (0.4 + h01(x, seed, 7))) : 0;
    for (let v = 0; v < n && v < 6; v++) if (r.mat[v * W + x] === 'stone') lay(r, x, v, 'moss', 2.5 - v * 0.3 + h01(x, v, 8), 0.02 - v * 0.05);
    if (h01(x, seed, 12) < 0.05 && m > 0.52) for (let v = 1; v < 3 + 6 * h01(x, seed, 13); v++) if (r.mat[v * W + x] === 'stone') lay(r, x, v, 'moss', 2, -0.05);
  }
  // The socket: a bronze ring and the rune's stone in it.
  const R = main ? 11.4 : 9.6;
  for (let y = 0; y < H; y++) for (let x = 0; x < 34; x++) {
    const a = Math.abs(x - sx), b = Math.abs(y - cy), d = Math.max(a, b, (a + b) * 0.74);
    if (d > R + 1.3) continue;
    if (d > R) lay(r, x, y, 'stone', 0, -0.3);
    else if (d > R - 2.2) lay(r, x, y, 'bronze', 2.2 - Math.abs(d - R + 1.1) * 1.4, (main ? 0.1 : -0.04) + (lit ? 0.12 : 0));
    else if (d > R - 3.2) lay(r, x, y, 'dark', -1, -0.1);
    else lay(r, x, y, 'dark', -(d * d) * 0.05 + 1, 0.04);
  }
  const rune = RUNES[seed % RUNES.length]!, warm = lit ? 1 : main ? 0.74 : 0;
  rune.forEach((row, v) => [...row].forEach((k, u) => {
    if (k !== '#') return;
    const x = sx - 3 + u, y = cy - 4 + v;
    if (warm) lay(r, x, y, 'ember', 0, 0.62 * warm + 0.36 * (1 - Math.hypot(u - 3, v - 4) / 5));
    else lay(r, x, y, 'bronze', 0, 0.16);
  }));
  // A stud, or on the first course the Order's star, closes the face at the far end.
  const ex = main ? px1 - 10 : W - 9, er = main ? 5 : 2;
  for (let y = -er; y <= er; y++) for (let x = -er; x <= er; x++) {
    const a = Math.abs(x), b = Math.abs(y);
    if (main ? Math.sqrt(a / er) + Math.sqrt(b / er) > 1.1 : a + b > er) continue;
    if (lit || main) lay(r, ex + x, cy + y, 'ember', 0, (lit ? 0.95 : 0.6) - (a + b) * (main ? 0.09 : 0.16));
    else lay(r, ex + x, cy + y, 'bronze', 2 - a - b, 0);
  }
  // Firelight out of the rune over the course, and along the face's rim.
  const reach = lit ? (main ? 74 : 62) : main ? 32 : 0;
  if (reach) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, m = r.mat[i];
    if (!m || m === 'ember') continue;
    const d = Math.hypot(x - sx, (y - cy) * 1.3), rim = x >= px0 && x <= px1 && (y === py0 || y === py1);
    if (d < R - 3 && m === 'dark') { r.glow[i] = 0.3; continue; }
    r.glow[i] = Math.max(0, 1 - d / reach) ** 1.6 * (m === 'dark' ? 0.66 : 0.8) + (lit && rim ? 0.55 * Math.max(0, 1 - (x - px0) / 150) : 0);
  }
  const p = light(r, { warm: 0.55, base: main ? 0.42 : 0.4 });
  // Joints: the course above lies on this one.
  for (let x = 0; x < W; x++) for (const [y, a] of [[0, 90], [H - 1, 170]] as const) if (p.get(x, y)) p.set(x, y, hex('07060c', a));
  return p;
}

/**
 * The slim course with the journey's line: a dark band let into the stone. Made taller than it shows: the page
 * lays its top `line - foot` rows under the words and closes it with its last `foot` rows, however many lines there are.
 */
export function lineCourse(): Pixmap {
  const W = STONE.w, H = STONE.line, r = relief(W, H);
  block(r, 0, H, 3, 17);
  for (let y = 3; y < H - 3; y++) for (let x = 9; x < W - 9; x++) {
    const c = Math.min(x - 9, W - 10 - x) + Math.min(y - 3, H - 4 - y);
    if (c >= 2) lay(r, x, y, 'dark', y === 3 ? 0.6 : 0, y === 3 ? -0.2 : -0.12 + (h01(x, y, 31) - 0.5) * 0.05);
  }
  const p = light(r, { warm: 0.55, base: 0.38 });
  for (let x = 0; x < W; x++) if (p.get(x, H - 1)) p.set(x, H - 1, hex('07060c', 170));
  return p;
}

/** The head of the pillar: a stepped capital with an ember groove, moss and grass on top. */
export function capital(): Pixmap {
  const W = STONE.w + 12, H = STONE.cap, r = relief(W, H);
  for (let y = 0; y < H; y++) {
    const step = y < 4 ? 5 : y < 11 ? 0 : 4, k = y < 4 ? y : y < 11 ? y - 4 : y - 11, hh = y < 4 ? 4 : y < 11 ? 7 : 4;
    for (let x = step + edge(y, 5); x < W - step - edge(y, 6); x++) {
      const e = Math.min(x - step, W - 1 - step - x);
      lay(r, x, y, 'stone', Math.min(2, k + 0.3, hh - 1 - k + 0.3, e) * 1.1 + noise(x * 0.1, y * 0.2) * 2.4, (noise(x * 0.4, y * 0.4) - 0.5) * 0.12 + (y < 11 ? 0.02 : -0.12));
    }
  }
  // Wedges cut along the middle step, and a bronze boss with the star in the centre.
  for (let x = 12; x < W - 12; x++) { const u = Math.abs(((x + 2) % 8) - 4); for (let y = 6; y < 10; y++) if (u + (y - 6) < 4) lay(r, x, y, 'dark', -1 + u * 0.3, -0.08); }
  const cx = W / 2 - 0.5;
  for (let y = 0; y < H; y++) for (let x = Math.floor(cx - 12); x < cx + 13; x++) {
    const a = Math.abs(x - cx), b = Math.abs(y - 7), d = a * 0.62 + b;
    if (d < 7.4) lay(r, x, y, d < 5.6 ? 'dark' : 'bronze', d < 5.6 ? 0 : 2 - Math.abs(d - 6.5), d < 5.6 ? 0 : 0.12);
    const st = Math.sqrt(a / 7) + Math.sqrt(b / 5.5);
    if (st < 1.05) lay(r, x, y, 'ember', 0, 1 - st * 0.55);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, (y - 7) * 1.5); r.glow[y * W + x] = Math.max(0, 1 - d / 34) ** 1.7 * 0.8; }
  for (let x = 5; x < W - 5; x++) {
    const m = noise(x * 0.05, 40), top = m > 0.42 ? Math.round((m - 0.42) * 16 * (0.5 + h01(x, 2, 41))) : 0;
    if (Math.abs(x - cx) < 10) continue;
    for (let v = 0; v < Math.min(top, 7); v++) if (r.mat[v * W + x]) lay(r, x, v, 'moss', 2.4 - v * 0.2 + h01(x, v, 42), 0.06 - v * 0.05);
  }
  return light(r, { warm: 0.55, base: 0.42 });
}

/** The foot: a wide plinth sunk in the ground, with fallen stones and grass before it. */
export function plinth(): Pixmap {
  const W = STONE.w + 20, H = STONE.base, r = relief(W, H);
  for (let y = 0; y < H; y++) {
    const step = y < 4 ? 8 : 3, k = y < 4 ? y : y - 4;
    for (let x = step + edge(y, 8); x < W - step - edge(y, 9); x++)
      lay(r, x, y, 'stone', Math.min(2, k + 0.3, Math.min(x - step, W - 1 - step - x)) + noise(x * 0.1, y * 0.18 + 60) * 2.8, (noise(x * 0.4, y * 0.4 + 60) - 0.5) * 0.12 - y * 0.008);
  }
  const rock = (cx: number, cy: number, a: number, b: number, s: number) => {
    for (let y = Math.floor(cy - b); y < H; y++) for (let x = Math.floor(cx - a); x <= cx + a; x++) {
      const d = ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2;
      if (d < 1) lay(r, x, y, d > 0.82 ? 'dark' : 'stone', Math.sqrt(1 - d) * b * 0.8 + noise(x * 0.3, y * 0.3 + s) * 1.6, -0.04);
    }
  };
  rock(12, 14, 11, 8, 70); rock(27, 16, 7, 5, 71); rock(W - 14, 13, 12, 9, 72); rock(W - 32, 16, 8, 5, 73); rock(74, 17, 6, 4, 74);
  for (let x = 0; x < W; x++) {
    const tuft = noise(x * 0.12, 80), h = Math.round(2 + (tuft > 0.5 ? (tuft - 0.5) * 26 : 0) * h01(x, 1, 81) + 3 * h01(x, 2, 81)), lean = (h01(x, 3, 81) - 0.4) * 0.6;
    for (let v = 0; v < h; v++) lay(r, x + v * lean, H - 1 - v, 'moss', 1 + h01(x, v, 82) * 0.6, -0.22 + v * 0.045);
  }
  return light(r, { warm: 0.55, base: 0.4 });
}

/** The mark beside the chosen course: a small bronze blade with an ember at its root, pointing at the rune. */
export function marker(): Pixmap {
  const r = relief(15, 9);
  for (let x = 0; x < 15; x++) for (let y = 0; y < 9; y++) {
    const b = Math.abs(y - 4), a = Math.abs(x - 3);
    if (x > 4 && b <= (14 - x) * 0.34) lay(r, x, y, 'bronze', 2 - b, 0.2);
    if (a + b <= 4) lay(r, x, y, a + b > 2 ? 'bronze' : 'ember', 2 - b * 0.5, a + b > 2 ? 0.1 : 1 - (a + b) * 0.15);
  }
  const p = light(r, { warm: 0.4, base: 0.45 });
  p.outline(hex('0a0711'));
  return p;
}

/** All courses on one sheet: a row each for the first course and seven plain ones, a column for each state. */
export function menuStones(): Pixmap {
  const states: StoneState[] = ['idle', 'lit', 'down'], out = new Pixmap(STONE.w * 3, STONE.main + STONE.item * 7);
  states.forEach((s, c) => {
    out.blit(course('main', s, 0), c * STONE.w, 0);
    for (let k = 0; k < 7; k++) out.blit(course('item', s, k + 1), c * STONE.w, STONE.main + k * STONE.item);
  });
  return out;
}
