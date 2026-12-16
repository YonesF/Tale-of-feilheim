// The Colosseum's cards (T-149): black playing cards with a worn gold edge, the game's own creatures for court figures,
// and an index in two corners. Twenty-four fronts and a back.
// The cast (art/card-cast.png, 210 × 200 each, six to a row) was drawn by the game itself, standing each foe alone.
// Run: node scripts/bake-cards.mjs [outdir]
import { readFileSync, writeFileSync } from 'node:fs';
import { Pixmap, hex, mix } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { decodePNG } from './lib/png-decode.ts';
import { BOONS, BOON_IDS, BOON_SHEET as S } from '../src/game/data/boons.ts';

const { sin, cos, PI, abs, max, min, floor, round, hypot, atan2 } = Math;
const F = S.window;
const INK = hex('#120e12'), EDGE = hex('#050407'), FRAME = hex('#6c3a7e');
const WHITE = hex('#fff8ea'), GOLD = hex('#f6c43c'), AMBER = hex('#d98a1e'), BROWN = hex('#9a5a34');
const SUIT = {
  might: { pip: ['#fff4e8', '#ff9a6a', '#e8482c', '#b02a20'], back: '#2c1114' },
  life: { pip: ['#ffffff', '#ffb0b4', '#ec6478', '#c03c5c'], back: '#2a1020' },
  haste: { pip: ['#ffffff', '#7ae8ec', '#28a4c0', '#1c7ca4'], back: '#0e1c2a' },
  fate: { pip: ['#ffffff', '#dca8ff', '#9c54d4', '#7038b0'], back: '#1e1230' },
};
for (const s of Object.values(SUIT)) { s.pip = s.pip.map((c) => hex(c)); s.back = hex(s.back); }

// ── Letters, as a scribe would cut them ──
const GLYPH = {
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....', '.....', '.....'],
  0: ['..##..', '.#..#.', '##..##', '##..##', '##..##', '##..##', '##..##', '.#..#.', '..##..'],
  1: ['..##.', '.###.', '#.##.', '..##.', '..##.', '..##.', '..##.', '..##.', '#####'],
  2: ['.####.', '##..##', '#...##', '...##.', '..##..', '.##...', '##...#', '######', '#.####'],
  4: ['...##.', '..###.', '.#.##.', '#..##.', '#..##.', '######', '...##.', '...##.', '..####'],
  7: ['######', '#...##', '....##', '...##.', '...##.', '..##..', '..##..', '.##...', '.##...'],
};
// ── Pips, nine by nine ──
const PIP = {
  sword: ['......###', '.....####', '....####.', '#..####..', '##.###...', '.####....', '..###....', '.##.##...', '##...#...'],
  axe: ['##..#..##', '###.#.###', '#########', '#########', '###.#.###', '##..#..##', '....#....', '....#....', '....#....'],
  dagger: ['....#....', '...###...', '...###...', '...###...', '...###...', '.#######.', '....#....', '....#....', '...###...'],
  spark: ['....#....', '....#....', '...###...', '..#####..', '#########', '..#####..', '...###...', '....#....', '....#....'],
  drop: ['....#....', '....#....', '...###...', '..#####..', '.#######.', '.#######.', '.#######.', '..#####..', '...###...'],
  flame: ['....#....', '...##....', '...###.#.', '.#.#####.', '.########', '#########', '#########', '.#######.', '..#####..'],
  heart: ['.........', '.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'],
  shield: ['#########', '#########', '####.####', '###...###', '####.####', '####.####', '.#######.', '..#####..', '....#....'],
  bone: ['.##......', '####.....', '.####....', '..####...', '...####..', '....####.', '.....####', '......##.', '.........'],
  tomb: ['..#####..', '.#######.', '.###.###.', '.##...##.', '.###.###.', '.###.###.', '.#######.', '.#######.', '#########'],
  boot: ['.####....', '.####....', '..###....', '..###....', '..####...', '..######.', '..#######', '.########', '.##..####'],
  dash: ['#...#....', '.#...##..', '......##.', '#########', '#########', '......##.', '.....##..', '.#..##...', '#........'],
  hour: ['#########', '.#.....#.', '.##...##.', '..##.##..', '...###...', '..##.##..', '.##.#.##.', '.#.###.#.', '#########'],
  mist: ['...####..', '..######.', '.##.##.##', '.##.##.##', '.########', '.########', '########.', '##.###.#.', '#...#....'],
  wing: ['.......##', '....#####', '..#######', '.#######.', '#######..', '.#####.#.', '###.#.#..', '..#.#....', '##.......'],
  bolt: ['.....###.', '....###..', '...###...', '..######.', '.#######.', '....###..', '...###...', '..###....', '.##......'],
  coin: ['..#####..', '.#######.', '###.#.###', '##.###.##', '##..#..##', '##.###.##', '###.#.###', '.#######.', '..#####..'],
  star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.'],
  crown: ['.........', '#...#...#', '##.###.##', '#########', '#########', '#########', '.........', '#########', '.........'],
  cards: ['.######..', '.#....#..', '.#.#####.', '.#.#####.', '.#.#####.', '.#.#####.', '.#.#####.', '.########', '...#####.'],
};
/** The cast's cell, what of it hangs in the frame, how large, whether it is a court figure with two heads, the index, the pip. */
const CARD = {
  whetted: [0, 68, 97, 1, 0, '+1', 'sword'], first: [1, 92, 112, 1, 0, '+2', 'dagger'], axe: [2, 77, 98, 1, 0, '+2', 'axe'],
  witch: [3, 77, 102, 1, 0, '+2', 'spark'], thirst: [4, 76, 104, 1, 0, '+1', 'drop'], nails: [5, 103, 112, 1, 0, '+1', 'flame'],
  heart: [6, 78, 84, 1, 0, '+1', 'heart'], moth: [7, 89, 136, 2, 0, '+1', 'shield'], scar: [8, 102, 106, 1, 0, '+1', 'bone'],
  grave: [9, 90, 160, 2, 1, '+1', 'tomb'], rosary: [10, 90, 36, 1, 0, '+2', 'heart'], ribs: [11, 96, 106, 1, 0, '+1', 'heart'],
  crow: [12, 92, 22, 1, 0, '+7', 'boot'], shade: [13, 76, 112, 1, 0, '+1', 'dash'], hour: [14, 76, 112, 1, 0, '+1', 'hour'],
  mist: [15, 80, 112, 1, 0, '+1', 'mist'], wing: [16, 114, 84, 1, 0, '+1', 'wing'], rat: [17, 118, 92, 1, 0, '+4', 'bolt'],
  tithe: [18, 89, 137, 2, 1, '+40', 'coin'], finger: [19, 74, 44, 1, 0, '+1', 'star'], dice: [20, 106, 58, 1, 0, '+2', 'sword'],
  twins: [21, 36, 72, 1, 0, '+1', 'heart'], crown: [22, 90, 46, 1, 0, '+1', 'crown'], bet: [23, 77, 36, 1, 0, '+2', 'cards'],
};

const cast = decodePNG(readFileSync(new URL('./art/card-cast.png', import.meta.url)));
/** A creature in fewer, stronger colours: its dither gathered into patches, its darks lifted off the black card. */
function figure(cell, x0, y0, w, h) {
  const ox = (cell % 6) * 210 + x0, oy = floor(cell / 6) * 200 + y0, raw = new Int32Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = ox + x, Y = oy + y;
    if (x0 + x < 0 || x0 + x > 209 || y0 + y < 0 || y0 + y > 199) continue;
    const i = (Y * cast.w + X) * 4; if (cast.data[i + 3] < 200) continue;
    const c = [0, 1, 2].map((k) => cast.data[i + k] / 255), l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    // The outline stays the card's own black.
    if (l < 0.045) { raw[y * w + x] = 0; continue; }
    const lift = (l + 0.13 * (1 - l) + 0.4 * l * (1 - l) ** 2) / l;
    const q = c.map((v) => { const s = l + (v - l) * 1.22; return min(7, max(0, round(min(1, max(0, s * lift)) * 7))); });
    raw[y * w + x] = 1 + q[0] * 64 + q[1] * 8 + q[2];
  }
  const out = raw.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const me = raw[y * w + x]; if (me <= 0) continue;
    const n = new Map(); let same = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const v = raw[Y * w + X]; if (v === me) same++; if (v > 0) n.set(v, (n.get(v) ?? 0) + 1); }
    // Lone specks join their neighbours; eyes, teeth and flames, which are brighter than all about them, stay.
    const lum = (v) => { const k = v - 1; return 0.3 * (k >> 6) + 0.59 * ((k >> 3) & 7) + 0.11 * (k & 7); };
    const [top, count] = [...n].sort((a, b) => b[1] - a[1])[0];
    if (same <= 2 && count >= 2 && lum(me) - lum(top) < 2.2) out[y * w + x] = top;
  }
  return (x, y) => { const v = out[y * w + x]; if (v === undefined || v < 0) return 0; if (!v) return INK; const k = v - 1, f = (n) => round((n / 7) * 255); return ((f(k >> 6) << 24) | (f((k >> 3) & 7) << 16) | (f(k & 7) << 8) | 255) >>> 0; };
}

const round4 = (x, y, q, r) => { const X = min(x, S.w - 1 - x) - q, Y = min(y, S.h - 1 - y) - q; return X >= 0 && Y >= 0 && (X >= r || Y >= r || hypot(r - X, r - Y) <= r + 0.3); };
function blank() {
  const p = new Pixmap(S.w, S.h);
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    if (!round4(x, y, 0, 8)) continue;
    let c = INK;
    if (!round4(x, y, 1, 7)) c = EDGE;
    else if (!round4(x, y, 2, 6)) {
      // The edge catches light at the head and the foot, and is worn to copper down the sides, in hard steps.
      const a = atan2((y - S.h / 2) / S.h, (x - S.w / 2) / S.w) + PI, k = (sin(a * 2 + 0.9) + 1) / 2 + (((x * 7 + y * 13) % 11) - 5) * 0.012;
      c = k > 0.6 ? WHITE : k > 0.42 ? GOLD : k > 0.2 ? AMBER : BROWN;
    }
    p.put(x, y, c);
  }
  return p;
}
const gilt = (y, h, k) => ((y + k) % 9 < 2 ? WHITE : y < h * 0.62 ? GOLD : AMBER);
/** The index with its pip under it; `turn` sets it upside down in the far corner. */
function index(p, text, pip, colours, turn) {
  const put = (x, y, c) => p.put(turn ? S.w - 1 - x : x, turn ? F.y * 2 + F.h - 1 - y : y, c);
  const cells = []; let x = 6;
  for (const ch of text) { const g = GLYPH[ch]; g.forEach((row, j) => [...row].forEach((v, i) => v === '#' && cells.push([x + i, 7 + j, gilt(j, 9, i)]))); x += g[0].length + 1; }
  PIP[pip].forEach((row, j) => [...row].forEach((v, i) => { if (v !== '#') return; const k = j + i * 0.55; cells.push([7 + i, 19 + j, colours[k < 3.2 ? 0 : k < 6 ? 1 : k < 12 ? 2 : 3]]); }));
  const on = new Set(cells.map(([a, b]) => `${a},${b}`));
  for (const [a, b] of cells) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!on.has(`${a + i},${b + j}`)) put(a + i, b + j, INK);
  for (const [a, b, c] of cells) put(a, b, c);
}
function frame(p) {
  for (let x = F.x - 1; x <= F.x + F.w; x++) for (const y of [F.y - 1, F.y + F.h]) p.put(x, y, FRAME);
  for (let y = F.y - 1; y <= F.y + F.h; y++) for (const x of [F.x - 1, F.x + F.w]) p.put(x, y, FRAME);
}

function front(id) {
  const [cell, x0, y0, scale, court, text, pip] = CARD[id], U = SUIT[BOONS[id].suit], p = blank();
  // Lozenges on the ground behind the figure.
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { const d = abs(((x + 1) % 12) - 6) + abs(((y + 3) % 16) - 8) * 0.75; if (d < 4.4) p.put(F.x + x, F.y + y, d < 2 ? mix(U.back, U.pip[3], 0.16) : U.back); }
  const h = court ? floor(F.h / 2) : F.h, at = figure(cell, x0, y0, floor(F.w / scale), floor(h / scale));
  for (let y = 0; y < h; y++) for (let x = 0; x < F.w; x++) {
    const c = at(floor(x / scale), floor(y / scale)); if (!c) continue;
    p.put(F.x + x, F.y + y, c);
    // A court figure stands on his own other half.
    if (court) p.put(F.x + F.w - 1 - x, F.y + F.h - 1 - y, c);
  }
  if (court) for (let x = 0; x < F.w; x++) { const y = F.y + h; p.put(F.x + x, y, x % 4 < 2 ? GOLD : AMBER); p.put(F.x + x, y - 1, INK); p.put(F.x + x, y + 1, INK); }
  frame(p);
  index(p, text, pip, U.pip, false); index(p, text, pip, U.pip, true);
  return p;
}

function back() {
  const p = blank(), cx = S.w / 2 - 0.5, cy = S.h / 2 - 0.5;
  const dot = (x, y, k) => { x = round(x); y = round(y); for (const [X, Y] of [[x, y], [S.w - 1 - x, y], [x, S.h - 1 - y], [S.w - 1 - x, S.h - 1 - y]]) p.put(X, Y, k); };
  // Briars of gold in the corners, each ending in a curl.
  const curl = (x, y, r, from, way) => { for (let i = 0; i < 60; i++) { const a = from + way * i * 0.09, q = r * (1 - i / 78); dot(x + cos(a) * q, y + sin(a) * q, i > 40 ? WHITE : i % 17 < 12 ? GOLD : AMBER); } };
  curl(13, 15, 5.4, 0.4, 1); curl(25, 12, 4.6, 2.9, -1); curl(13, 28, 4.4, -1.4, -1); curl(34, 15, 5, 3.4, -1); curl(24, 24, 3.6, -2.4, 1);
  for (let i = 0; i < 30; i++) { dot(12 + i, 21 + sin(i * 0.36) * 3, i % 9 < 6 ? GOLD : AMBER); if (i % 6 === 3) { dot(12 + i, 18 + sin(i * 0.36) * 3, AMBER); dot(13 + i, 17 + sin(i * 0.36) * 3, GOLD); } }
  // The king's eye, between two rows of his teeth.
  const six = (x, y) => max(abs(x) / 28, (abs(x) * 0.5 + abs(y) * 0.92) / 33);
  const EMBER = ['#2c0c10', '#5a1216', '#962018', '#d8481c', '#f88c28'].map((c) => hex(c));
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    const X = x - cx, Y = y - cy, d = six(X, Y); if (d > 1) continue;
    if (d > 0.95) { p.put(x, y, x + y < 110 ? WHITE : x > cx ? GOLD : AMBER); continue; }
    if (d > 0.89) { p.put(x, y, INK); continue; }
    const lid = 14.5 * sin(max(0, min(PI, ((X + 25) / 50) * PI))) ** 0.8, n = (x * 13 + y * 29 + ((x * y) % 7) * 5) % 17;
    let c = EMBER[max(0, min(4, floor((1.15 - d) * 4 + (n < 5 ? 1 : n > 13 ? -1 : 0) - (abs((Y + abs(X) * 0.16) % 6) < 1.4 ? 1.4 : 0))))];
    if (abs(X) < 25 && abs(Y) < lid) {
      c = abs(Y) > lid - 1.4 ? EDGE : hex(n < 3 ? '#e6dcc8' : '#fff8ea');
      const e = hypot(X / 10, Y / 13);
      if (e < 1) c = e > 0.88 ? BROWN : e > 0.62 ? (n < 6 ? GOLD : AMBER) : n < 5 ? WHITE : GOLD;
      if (hypot(X / 3.2, Y / 10.5) < 1) c = EDGE;
      if (hypot(X + 4.5, Y + 6) < 1.9) c = hex('#ffffff');
      // Teeth, from both lids.
      const t = abs(((X + 100) % 6) - 3); if (abs(Y) > lid - 5 + t * 1.5 && abs(X) < 23 && e > 1) c = t < 1 ? WHITE : hex('#cdb894');
    }
    p.put(x, y, c);
  }
  return p;
}

const sheet = new Pixmap(S.cols * S.w, Math.ceil((BOON_IDS.length + 1) / S.cols) * S.h);
[...BOON_IDS.map((id) => front(id)), back()].forEach((c, i) => sheet.blit(c, (i % S.cols) * S.w, floor(i / S.cols) * S.h));
const out = process.argv[2];
writeFileSync(out ? `${out}/boons.png` : new URL('../src/game/world/boons.png', import.meta.url), encodePNG(sheet));
