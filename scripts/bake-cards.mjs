// The Colosseum's cards (T-149): black playing cards with a worn gold edge, the game's own creatures for court figures,
// and an index in two corners. Twenty-four fronts and a back.
// The cast (art/card-cast.png, 260 × 230 each, six to a row) is filmed from the game by film-cast.ts, each foe alone.
// Run: node scripts/bake-cards.mjs [outdir]
import { readFileSync, writeFileSync } from 'node:fs';
import { Pixmap, hex, mix } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { decodePNG } from './lib/png-decode.ts';
import { BOONS, BOON_IDS, BOON_SHEET as S } from '../src/game/data/boons.ts';

const { sin, cos, PI, abs, max, min, floor, round, hypot, atan2 } = Math;
const F = S.window;
import { blank, index, frame, EDGE, INK, WHITE, GOLD, AMBER, BROWN } from './lib/playing-card.mjs';
const SUIT = {
  might: { pip: ['#fff4e8', '#ff9a6a', '#e8482c', '#b02a20'], back: '#2c1114' },
  life: { pip: ['#ffffff', '#ffb0b4', '#ec6478', '#c03c5c'], back: '#2a1020' },
  haste: { pip: ['#ffffff', '#7ae8ec', '#28a4c0', '#1c7ca4'], back: '#0e1c2a' },
  fate: { pip: ['#ffffff', '#dca8ff', '#9c54d4', '#7038b0'], back: '#1e1230' },
};
for (const s of Object.values(SUIT)) { s.pip = s.pip.map((c) => hex(c)); s.back = hex(s.back); }

/** The cast's cell, the corner of what hangs in the frame, whether it is a court figure with two heads, the index, the pip. */
const CARD = {
  whetted: [0, 107, 112, 0, '+1', 'sword'], first: [1, 100, 138, 0, '+2', 'dagger'], axe: [2, 78, 133, 0, '+2', 'axe'],
  witch: [3, 102, 99, 0, '+2', 'spark'], thirst: [4, 102, 128, 0, '+1', 'drop'], nails: [5, 100, 130, 0, '+1', 'flame'],
  heart: [6, 97, 88, 0, '+1', 'heart'], moth: [7, 101, 123, 0, '+1', 'shield'], scar: [8, 62, 110, 0, '+1', 'bone'],
  grave: [9, 100, 133, 0, '+1', 'tomb'], rosary: [10, 80, 52, 0, '+2', 'heart'], ribs: [11, 98, 90, 0, '+1', 'heart'],
  crow: [12, 62, 42, 0, '+7', 'boot'], shade: [13, 104, 108, 0, '+1', 'dash'], hour: [14, 96, 132, 0, '+1', 'hour'],
  mist: [15, 99, 120, 0, '+1', 'mist'], wing: [16, 74, 110, 0, '+1', 'wing'], rat: [17, 60, 130, 0, '+4', 'bolt'],
  tithe: [18, 104, 80, 1, '+40', 'coin'], finger: [19, 99, 84, 0, '+1', 'star'], dice: [20, 98, 74, 0, '+2', 'sword'],
  twins: [21, 138, 105, 0, '+1', 'heart'], crown: [22, 82, 84, 0, '+1', 'crown'], bet: [23, 98, 62, 0, '+2', 'cards'],
};

const cast = decodePNG(readFileSync(new URL('./art/card-cast.png', import.meta.url)));
const CELL = { w: 260, h: 230, cols: 6 };
/** A creature as it stands in the game, its darks lifted off the black card; its outline stays the card's own black. */
function figure(cell, x0, y0, w, h) {
  const ox = (cell % CELL.cols) * CELL.w + x0, oy = floor(cell / CELL.cols) * CELL.h + y0;
  return (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h || x0 + x >= CELL.w || y0 + y >= CELL.h) return 0;
    const i = ((oy + y) * cast.w + ox + x) * 4; if (cast.data[i + 3] < 200) return 0;
    const c = [0, 1, 2].map((k) => cast.data[i + k] / 255), l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    if (l < 0.045) return INK;
    const lift = (l + 0.05 * (1 - l) + 0.3 * l * (1 - l) ** 2) / l, [r, g, b] = c.map((v) => round(255 * min(1, max(0, (l + (v - l) * 1.12) * lift))));
    return ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0;
  };
}

function front(id) {
  const [cell, x0, y0, court, text, pip] = CARD[id], U = SUIT[BOONS[id].suit], p = blank();
  // Lozenges on the ground behind the figure.
  for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) { const d = abs(((x + 1) % 12) - 6) + abs(((y + 3) % 16) - 8) * 0.75; if (d < 4.4) p.put(F.x + x, F.y + y, d < 2 ? mix(U.back, U.pip[3], 0.16) : U.back); }
  const h = court ? floor(F.h / 2) : F.h, at = figure(cell, x0, y0, F.w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < F.w; x++) {
    const c = at(x, y); if (!c) continue;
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
