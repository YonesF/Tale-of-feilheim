// Shows one boss's bane at work while it is being made (T-165), touching nothing of the game:
//   <out>/<kind>-anims.png    its PixelFX animations, every frame, three times life size (pivot marked)
//   <out>/<kind>-moments.png  the bane in the Colosseum's ring moment by moment, twice life size: the boss (dim
//                             column), the wanderer (white box) at the aim, what hurts outlined in red, and under each
//                             moment a bar: its warning in the boss's colour, live in red, its aftermath in grey
// and prints its timings, its budgets, how honest its hurt boxes are, and whether a very good wanderer gets through.
//
//   node scripts/preview-bane.mjs <kind> [--out <dir>] [--x 460] [--aim 250] [--rage 0] [--seed 7] [--step 0.1] [--no-fair]
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { pack, renderAll } from './lib/bane-bake.mjs';
import { Arsenal, useBane } from '../src/game/combat/arts.ts';
import { baneArt } from '../src/game/combat/bane.ts';
import { KITS } from '../src/game/combat/kits.ts';
import { ART_RULES, pressOf } from '../src/game/data/arts.ts';
import { BOUTS, COLOSSEUM, wrathOf } from '../src/game/data/colosseum.ts';
import { FLOOR, L, R, survivable } from '../tests/lib/survive.ts';

const kind = process.argv[2];
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1] : d;
};
if (!kind || kind.startsWith('--')) {
  console.error('usage: node scripts/preview-bane.mjs <kind> [--out <dir>] [--x 460] [--aim 250] [--rage 0] [--seed 7] [--step 0.1] [--no-fair]');
  process.exit(2);
}
const out = arg('out', join(tmpdir(), 'bane-previews'));
const X = Number(arg('x', 460));
const AIM = Number(arg('aim', 250));
const RAGE = Number(arg('rage', 0));
const SEED = Number(arg('seed', 7));
const STEP = Number(arg('step', 0.1));
mkdirSync(out, { recursive: true });

/** The Colosseum's five rings, as world/colosseum-art.ts paints them in broad strokes: the sky, the wall, the sand, a ledge. */
const LOOKS = [
  { sky: [26, 18, 38, 255], wall: [58, 48, 56, 255], sand: [125, 90, 60, 255], ledge: [163, 138, 115, 255] },
  { sky: [23, 11, 18, 255], wall: [56, 35, 42, 255], sand: [117, 64, 44, 255], ledge: [166, 117, 92, 255] },
  { sky: [7, 19, 28, 255], wall: [30, 51, 60, 255], sand: [59, 84, 78, 255], ledge: [111, 147, 144, 255] },
  { sky: [13, 10, 32, 255], wall: [45, 37, 64, 255], sand: [76, 63, 88, 255], ledge: [141, 123, 166, 255] },
  { sky: [8, 10, 8, 255], wall: [51, 34, 42, 255], sand: [75, 51, 42, 255], ledge: [141, 97, 90, 255] },
];

const effects = await import(new URL(`./banes/${kind}.mjs`, import.meta.url).href);
const { bane } = await import(new URL(`../src/game/combat/banes/${kind}.ts`, import.meta.url).href);
useBane(bane.id, { hurt: (s, a) => bane.hurt(s, a), spent: bane.spent, until: bane.until && ((s) => bane.until(s)) });
const kit = KITS[kind];
const bout = BOUTS.findIndex((b) => b.kind === kind);
if (!kit || bout < 0) throw new Error(`${kind}: no such boss`);
if (bane.kind !== kind || bane.id !== `bane.${kind}`) console.warn(`warning: the bane should be kind '${kind}', id 'bane.${kind}'`);

const notes = [];
const warn = (s) => notes.push(`warning: ${s}`);
/** How opaque a pixel must be drawn (of 255) to count as seen, when a hurt box is checked against what is drawn. */
const SEEN = 77;

// ── Its animations ──
const { anims, warnings } = renderAll([{ kind, ANIMS: effects.ANIMS }]);
for (const w of warnings) warn(w);
const { sheet, index } = pack(anims);
{
  const Z = 3;
  const rows = anims.map(({ anim }) => anim);
  const W = Math.max(...rows.map((a) => a.size[0] * a.frames)) * Z + 8;
  const H = rows.reduce((n, a) => n + a.size[1] * Z + 6, 4);
  const img = new Pixmap(Math.min(W, 6000), H);
  fill(img, 0, 0, img.w, img.h, [18, 14, 22, 255]);
  let y = 4;
  for (const { anim, frames } of anims) {
    frames.forEach((cell, f) => {
      const x0 = 4 + f * anim.size[0] * Z;
      if (x0 + anim.size[0] * Z > img.w) return;
      fill(img, x0, y, anim.size[0] * Z, anim.size[1] * Z, f % 2 ? [30, 25, 36, 255] : [26, 21, 31, 255]);
      for (let cy = 0; cy < cell.h; cy++)
        for (let cx = 0; cx < cell.w; cx++) {
          const i = (cy * cell.w + cx) * 4;
          if (cell.data[i + 3]) blend(img, x0 + cx * Z, y + cy * Z, Z, Z, [cell.data[i], cell.data[i + 1], cell.data[i + 2], cell.data[i + 3]]);
        }
      fill(img, x0 + anim.origin[0] * Z, y + anim.origin[1] * Z, Z, Z, [255, 0, 255, 255]);
    });
    y += anim.size[1] * Z + 6;
  }
  writeFileSync(join(out, `${kind}-anims.png`), encodePNG(img));
}

// ── The bane in the ring ──
const tell = Math.max(ART_RULES.leastTell, bane.tell * pressOf(wrathOf(bout)).tell);
const shotsFor = (x, aim, rage, seed) =>
  new Arsenal({ ...kit, arts: [baneArt(bane)] }).open([kind, 0, x, FLOOR, aim < x ? -1 : 1, aim, L, R, rage, seed, Math.round(tell * 1000) / 1000], () => FLOOR);
const shots = shotsFor(X, AIM, RAGE, SEED);
if (JSON.stringify(shots) !== JSON.stringify(shotsFor(X, AIM, RAGE, SEED))) warn('make() is not the same twice');
if (shots.length > 4) warn(`${shots.length} shots, over 4`);
for (const s of shots) if (s.m !== 'bane' || s.art !== bane.id) warn(`a shot that is not this bane's: ${s.art} ${s.m}`);
const end = Math.max(...shots.map((s) => s.wait + s.life));

const WW = COLOSSEUM.cols * 16;
const HH = COLOSSEUM.rows * 16;
const frameOf = (an, f) => {
  const n = an.frames.length;
  return an.frames[an.loop ? ((Math.floor(f) % n) + n) % n : Math.max(0, Math.min(n - 1, Math.floor(f)))];
};
let firstHurt = Infinity;
let lastHurt = -Infinity;
let mostGlyphs = 0;
let mostHurts = 0;
let worstCover = 1;
let worstAt = '';
const unknown = new Set();
const held = new Set();
const moments = [];
for (let T = 0; T <= end + 1e-9; T += STEP) {
  const glyphs = [];
  const hurts = [];
  for (const s of shots) {
    const a = T - s.wait;
    if (a >= s.life) continue;
    for (const g of bane.look(s, a, T)) glyphs.push(g);
    if (a >= 0) for (const h of bane.hurt(s, a)) hurts.push(h);
  }
  mostGlyphs = Math.max(mostGlyphs, glyphs.length);
  mostHurts = Math.max(mostHurts, hurts.length);
  if (hurts.length) {
    firstHurt = Math.min(firstHurt, T);
    lastHurt = Math.max(lastHurt, T);
  }
  // What is drawn, as a mask of the whole ring.
  const mask = new Uint8Array(WW * HH);
  for (const g of glyphs) {
    const an = index[g.anim];
    if (!an) {
      unknown.add(g.anim);
      continue;
    }
    if (!an.loop && g.f >= an.frames.length) held.add(g.anim);
    const [sx, sy, w, h, ox, oy] = frameOf(an, g.f);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        // Only what shows counts as drawn: a faint glow, or a sprite faded nearly out, does not.
        if (sheet.data[((sy + y) * sheet.w + sx + x) * 4 + 3] * Math.max(0, Math.min(1, g.alpha ?? 1)) < SEEN) continue;
        const wx = Math.round(g.x) + (g.flip ? ox - 1 - x : x - ox);
        const wy = Math.round(g.y) + y - oy;
        if (wx >= 0 && wy >= 0 && wx < WW && wy < HH) mask[wy * WW + wx] = 1;
      }
  }
  for (const h of hurts) {
    let n = 0;
    let k = 0;
    for (let y = Math.floor(h.y); y < h.y + h.h; y++)
      for (let x = Math.floor(h.x); x < h.x + h.w; x++) {
        n++;
        if (x >= 0 && y >= 0 && x < WW && y < HH && mask[y * WW + x]) k++;
      }
    const cover = n ? k / n : 1;
    if (cover < worstCover) {
      worstCover = cover;
      worstAt = `at ${T.toFixed(2)} s, a ${Math.round(h.w)} x ${Math.round(h.h)} box at (${Math.round(h.x)}, ${Math.round(h.y)})`;
    }
    if (h.x < L - 4 || h.x + h.w > R + 4) warn(`a hurt box outside the walls at ${T.toFixed(2)} s`);
    if (h.y + h.h > FLOOR + 3) warn(`a hurt box under the floor at ${T.toFixed(2)} s`);
  }
  moments.push({ T, glyphs, hurts });
}
if (mostGlyphs > 16) warn(`${mostGlyphs} sprites at one moment, over 16`);
if (mostHurts > 12) warn(`${mostHurts} hurt boxes at one moment, over 12`);
for (const u of unknown) warn(`look() asks for '${u}', which no animation is called`);
for (const h of held) notes.push(`note: '${h}' is asked for past its last frame (it holds there)`);
if (worstCover < 0.5) warn(`a hurt box only ${Math.round(worstCover * 100)} % drawn over (${worstAt}): what hurts must be what is seen`);
if (firstHurt === Infinity) warn('it never hurts at these places');
else {
  if (firstHurt < tell - 1e-6) warn(`it hurts at ${firstHurt.toFixed(2)} s, before its ${tell.toFixed(2)} s warning ends`);
  const span = lastHurt - 0;
  if (span < 1.2 || span > 3.0 + tell) notes.push(`note: from first warning to last hurt ${span.toFixed(2)} s (aim for 1.2 to 3.0 s after the warning)`);
}

// The ring, cropped to what happens in it, each moment twice life size.
const L0 = LOOKS[BOUTS[bout].ring];
let cx0 = X - 20, cx1 = X + 20, cy0 = FLOOR - kit.h - 10, cy1 = FLOOR + 6;
const grow = (x0, y0, x1, y1) => {
  cx0 = Math.min(cx0, x0);
  cy0 = Math.min(cy0, y0);
  cx1 = Math.max(cx1, x1);
  cy1 = Math.max(cy1, y1);
};
grow(AIM - 8, FLOOR - 26, AIM + 8, FLOOR);
for (const m of moments) {
  for (const h of m.hurts) grow(h.x, h.y, h.x + h.w, h.y + h.h);
  for (const g of m.glyphs) {
    const an = index[g.anim];
    if (!an) continue;
    const [, , w, h, ox, oy] = frameOf(an, g.f);
    grow(g.x - (g.flip ? w - ox : ox), g.y - oy, g.x + (g.flip ? ox : w - ox), g.y - oy + h);
  }
}
cx0 = Math.max(0, Math.floor(cx0) - 10);
cy0 = Math.max(0, Math.floor(cy0) - 10);
cx1 = Math.min(WW, Math.ceil(cx1) + 10);
cy1 = Math.min(HH, Math.ceil(cy1) + 10);
const cw = cx1 - cx0;
const ch = cy1 - cy0;
const Z = cw > 520 ? 1 : 2;
const COLS = Z === 1 ? 2 : 4;
const cellW = cw * Z + 6;
const cellH = (ch + 6) * Z + 6;
const sheetOut = new Pixmap(COLS * cellW, Math.ceil(moments.length / COLS) * cellH);
fill(sheetOut, 0, 0, sheetOut.w, sheetOut.h, [8, 6, 10, 255]);
const kc = hexRGB(kit.color);
moments.forEach((m, i) => {
  const img = new Pixmap(cw, ch + 6);
  for (let y = 0; y < ch; y++) {
    const wy = cy0 + y;
    const c = wy >= FLOOR ? L0.sand : wy >= FLOOR - 66 ? L0.wall : L0.sky;
    fill(img, 0, y, cw, 1, c);
  }
  for (const [row, a, b] of COLOSSEUM.ledges) fill(img, a * 16 - cx0, row * 16 - cy0, (b - a + 1) * 16, 6, L0.ledge);
  blend(img, X - 13 - cx0, FLOOR - kit.h - cy0, 26, kit.h, [...kc, 70]);
  outline(img, AIM - 5 - cx0, FLOOR - 22 - cy0, 10, 22, [240, 240, 240, 255]);
  for (const front of [false, true])
    for (const g of m.glyphs) {
      if (Boolean(g.front) !== front) continue;
      const an = index[g.anim];
      if (!an) continue;
      const [sx, sy, w, h, ox, oy] = frameOf(an, g.f);
      const al = Math.max(0, Math.min(1, g.alpha ?? 1));
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const j = ((sy + y) * sheet.w + sx + x) * 4;
          if (!sheet.data[j + 3]) continue;
          const px = Math.round(g.x) + (g.flip ? ox - 1 - x : x - ox) - cx0;
          const py = Math.round(g.y) + y - oy - cy0;
          blendPx(img, px, py, [sheet.data[j], sheet.data[j + 1], sheet.data[j + 2], Math.round(sheet.data[j + 3] * al)]);
        }
    }
  for (const h of m.hurts) outline(img, Math.round(h.x) - cx0, Math.round(h.y) - cy0, Math.round(h.w), Math.round(h.h), [255, 40, 64, 255]);
  // The bar: where this moment falls, in its warning, live or after.
  for (let x = 0; x < cw; x++) {
    const T = (x / cw) * end;
    const live = m.T >= T;
    const phase = T < tell ? kc : T <= lastHurt ? [230, 40, 60] : [110, 110, 110];
    fill(img, x, ch + 1, 1, 4, live ? [...phase, 255] : [40, 40, 40, 255]);
  }
  digits(img, 2, 2, `${m.T.toFixed(2)}`, [255, 255, 255, 255]);
  const ox = (i % COLS) * cellW + 3;
  const oy = Math.floor(i / COLS) * cellH + 3;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const j = (y * img.w + x) * 4;
      fill(sheetOut, ox + x * Z, oy + y * Z, Z, Z, [img.data[j], img.data[j + 1], img.data[j + 2], 255]);
    }
});
writeFileSync(join(out, `${kind}-moments.png`), encodePNG(sheetOut));

// ── Can it be lived through? ──
const WHERE = [[460, 250, 7], [330, 270, 41], [200, 480, 7], [250, 84, 41], [140, 84, 7], [460, 622, 41], [570, 622, 7], [420, 345, 41], [250, 400, 7], [560, 180, 7]];
const unfair = [];
if (!process.argv.includes('--no-fair'))
  for (const rage of [0, 2])
    for (const [x, aim, seed] of WHERE) {
      const s = shotsFor(x, aim, rage, seed);
      if (!survivable(s, aim) && !survivable(shotsFor(x, aim, rage, seed), aim, 1200)) unfair.push(`rage ${rage}, from ${x} at ${aim}, seed ${seed}`);
    }

console.log(`${bane.name} (${bane.id}), bout ${bout + 1}: warning ${tell.toFixed(2)} s, ${shots.length} shots, lives ${shots.map((s) => s.life.toFixed(2)).join(' / ')} s`);
console.log(`hurts from ${firstHurt.toFixed(2)} to ${lastHurt.toFixed(2)} s after its warning begins; at most ${mostHurts} hurt boxes and ${mostGlyphs} sprites at once`);
console.log(`hurt boxes drawn over: at worst ${Math.round(worstCover * 100)} %${worstAt ? ` (${worstAt})` : ''}`);
console.log(`animations: ${anims.map(({ anim, frames, ms }) => `${anim.id} ${anim.size.join('x')} x${frames.length} (${ms.toFixed(1)} ms)`).join(', ')}`);
console.log(`frames in all: ${anims.reduce((n, a) => n + a.frames.length, 0)}`);
console.log(process.argv.includes('--no-fair') ? 'fairness: not run' : unfair.length ? `fairness: NO WAY THROUGH at ${unfair.length} of 20: ${unfair.join('; ')}` : 'fairness: a way through at all 20');
for (const n of notes) console.log(n);
console.log(`wrote ${join(out, `${kind}-anims.png`)} and ${join(out, `${kind}-moments.png`)}`);
if (unfair.length || notes.some((n) => n.startsWith('warning'))) process.exitCode = 1;

// ── Small helpers ──
function fill(img, x0, y0, w, h, c) {
  for (let y = Math.max(0, y0); y < Math.min(img.h, y0 + h); y++)
    for (let x = Math.max(0, x0); x < Math.min(img.w, x0 + w); x++) img.data.set(c, (y * img.w + x) * 4);
}
function blendPx(img, x, y, c) {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h || !c[3]) return;
  const i = (y * img.w + x) * 4;
  const a = c[3] / 255;
  for (let k = 0; k < 3; k++) img.data[i + k] = Math.round(c[k] * a + img.data[i + k] * (1 - a));
  img.data[i + 3] = 255;
}
function blend(img, x0, y0, w, h, c) {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) blendPx(img, x, y, c);
}
function outline(img, x0, y0, w, h, c) {
  fill(img, x0, y0, w, 1, c);
  fill(img, x0, y0 + h - 1, w, 1, c);
  fill(img, x0, y0, 1, h, c);
  fill(img, x0 + w - 1, y0, 1, h, c);
}
function hexRGB(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function digits(img, x, y, s, c) {
  const F = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '.': '000000000000010', '-': '000000111000000' };
  for (const ch of s) {
    const g = F[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') fill(img, x + (i % 3), y + Math.floor(i / 3), 1, 1, c);
    x += 4;
  }
}
