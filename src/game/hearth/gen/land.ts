/**
 * Makes a world from a seed (T-176). The same seed and `GEN_VERSION` always give the same land, to the cell.
 *
 * In order: where the lands lie → the line of the hills → rock → caves → seams of ore → the Deep Well → what people
 * left → water → what grows → a check that a life can be made here. It is a generator function so that the page can show
 * how far it has come and never freezes.
 */
import { Cell } from '../../engine/physics.ts';
import { KEEPSAKES } from '../data/items.ts';
import { LANDS, SIZE, STRATA, landN, stratumAt, type Growth, type Stratum } from '../data/lands.ts';
import { KEGS, LOCKS } from '../data/loot.ts';
import { objOf } from '../data/objects.ts';
import { CELLS, SOILS, T_AIR, T_BURIED, T_EARTH, T_EDGE, T_VAULT, hasTile, tileId, tileOf, wallId } from '../data/tiles.ts';
import { holds, stands, thingFits } from '../rules/build.ts';
import { World, type Placed, type Site } from '../world.ts';
import { dice, mix, unit, vfbm, vnoise, type Dice } from './noise.ts';
import { ARENA, LANDING, LORE, SITES, nameFrom, type SitePlan } from './sites.ts';

/** Raise it whenever the same seed would give another land. Worlds already made keep the land they have. */
export const GEN_VERSION = 3;
export interface Step { readonly says: string; readonly share: number }
const AIR = T_AIR;

export function* makeLand(seed: number, cols: number = SIZE.cols, rows: number = SIZE.rows): Generator<Step, World> {
  let last: string[] = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    const w = yield* build((seed + Math.imul(attempt, 0x9e3779b1)) >>> 0, cols, rows);
    last = check(w);
    if (!last.length) return w;
  }
  throw new Error(`Seed ${seed} gives no land one could live in: ${last.join('; ')}`);
}
/** The whole land at once, for tests and tools. */
export function makeNow(seed: number, cols?: number, rows?: number): World {
  const g = makeLand(seed, cols, rows);
  for (;;) { const s = g.next(); if (s.done) return s.value; }
}

function* build(seed: number, cols: number, rows: number): Generator<Step, World> {
  const w = new World(cols, rows);
  yield { says: 'Asking the land where it used to lie', share: 0.04 };
  lands(w, seed);
  hills(w, seed);
  yield { says: 'Laying down the rock', share: 0.14 };
  rock(w, seed);
  yield { says: 'Listening for hollow places', share: 0.3 };
  yield* caves(w, seed);
  yield { says: 'Hiding ore where it will be looked for', share: 0.55 };
  seams(w, seed);
  yield { says: 'Going on with the well', share: 0.66 };
  const taken: Site[] = [];
  well(w, seed, taken);
  yield { says: 'Setting the houses back', share: 0.74 };
  sites(w, seed, taken);
  loose(w);
  yield { says: 'Letting the water find its level', share: 0.84 };
  pools(w, seed);
  yield { says: 'Letting it grow', share: 0.92 };
  growth(w, seed);
  settle(w, seed);
  upright(w);
  kegs(w, seed);
  return w;
}

/** Two or three plain things in every barrel and crate the years have left standing. */
function kegs(w: World, seed: number): void {
  for (const t of w.things.values()) {
    if (t.k !== 'barrel' && t.k !== 'crate') continue;
    const d = dice(seed, `keg:${t.c}:${t.r}`);
    const n = d.int(2, 3);
    for (let i = 0; i < n; i++) {
      let q = d.next() * KEGS.reduce((a, b) => a + b.w, 0);
      const row = KEGS.find((k) => (q -= k.w) <= 0) ?? KEGS[0]!;
      if (!t.bag!.some((b) => b?.id === row.id)) t.bag![t.bag!.findIndex((b) => !b)] = { id: row.id, n: d.int(row.n[0], row.n[1]) };
    }
  }
}

/** What the years have cut away from a ruin does not hang in the air: whatever no longer hangs together with the ground is gone. */
function loose(w: World): void {
  for (const s of w.sites) {
    const c0 = Math.max(1, s.c - 3);
    const c1 = Math.min(w.cols - 2, s.c + s.w + 3);
    const r0 = Math.max(1, s.r - 3);
    const r1 = Math.min(w.rows - 2, s.r + s.h + 3);
    const W = c1 - c0 + 1;
    const held = new Uint8Array(W * (r1 - r0 + 1));
    const line: number[] = [];
    const is = (c: number, r: number) => w.get(c, r) !== T_AIR || w.back(c, r) !== 0;
    const reach = (c: number, r: number) => { if (c < c0 || c > c1 || r < r0 || r > r1) return; const i = (r - r0) * W + c - c0; if (held[i] || !is(c, r)) return; held[i] = 1; line.push(i); };
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const n = w.get(c, r); if ((n !== T_AIR && tileOf(n).wild) || ((c === c0 || c === c1 || r === r0 || r === r1) && is(c, r))) reach(c, r); }
    while (line.length) { const i = line.pop()!; const c = c0 + (i % W); const r = r0 + Math.floor(i / W); reach(c - 1, r); reach(c + 1, r); reach(c, r - 1); reach(c, r + 1); }
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!held[(r - r0) * W + c - c0] && is(c, r)) { w.set(c, r, T_AIR); w.setBack(c, r, 0); }
  }
}

/** Everything stands on something and in nothing: a door has its opening, a table its floor, and what can have neither was never there. */
function upright(w: World): void {
  for (const t of [...w.things.values()]) {
    if (stands(w, t)) continue;
    const o = objOf(t.k);
    const must = !!t.d && ('keep' in t.d || 'tier' in t.d || 'line' in t.d || 'z' in t.d) || o.id === 'well-bell' || o.id === 'keeper-seal';
    if (!must && (o.wild || o.on !== 'floor')) { w.take(t); continue; }
    // First a little to the side or down, where there is room and a floor.
    let moved = false;
    if (!o.tags.includes('door')) for (const [x, y] of NEAR) {
      if (thingFits(w, o, t.c + x, t.r + y, t)) continue;
      w.take(t);
      w.put(t.k, t.c + x, t.r + y, { ...(t.flip ? { flip: true } : {}), ...(t.d ? { d: t.d } : {}), ...(t.bag ? { bag: t.bag } : {}) });
      moved = true;
      break;
    }
    if (moved) continue;
    const some = Array.from({ length: o.w }, (_, x) => holds(w, t.c + x, t.r + o.h));
    if (must || some.some(Boolean)) {
      if (must || o.tags.includes('door')) for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const n = w.get(t.c + x, t.r + y); if (CELLS[n] === Cell.Solid && n !== T_EDGE && n !== T_VAULT) w.tile[(t.r + y) * w.cols + t.c + x] = AIR; }
      const like = [-1, o.w, 0, 1].map((x) => w.get(t.c + x, t.r + o.h)).find((n) => CELLS[n] === Cell.Solid) ?? w.land[t.c]!;
      some.forEach((ok, x) => { if (!ok) w.tile[(t.r + o.h) * w.cols + t.c + x] = like; });
    }
    if (!stands(w, t)) w.take(t);
  }
}
const NEAR: readonly (readonly [number, number])[] = [[0, 1], [-1, 0], [1, 0], [0, 2], [-1, 1], [1, 1], [-2, 0], [2, 0], [0, 3], [0, -1], [-2, 1], [2, 1]];

// ── Where the lands lie ─────────────────────────────────────────────────────
function lands(w: World, seed: number): void {
  const d = dice(seed, 'lands');
  const easy = d.shuffle(['rust', 'petal', 'mire']);
  const middle = d.shuffle([easy.pop()!, 'frost']);
  const hard = d.shuffle(['ribs', 'glass', 'cinder']);
  // Going out from the middle it gets stranger: a mild land on either side, then the harder ones.
  const left = [easy[0]!, middle[0]!, hard[0]!];
  const right = [easy[1]!, middle[1]!, hard[1]!];
  (d.chance(0.5) ? left : right).push(hard[2]!);
  const order = [...left.reverse(), 'mead', ...right];
  const share = order.map((id) => (id === 'mead' ? 1.35 : 0.85 + d.next() * 0.35));
  const all = share.reduce((a, b) => a + b, 0);
  let from = 0;
  order.forEach((id, i) => {
    const to = i === order.length - 1 ? w.cols : Math.round(from + (share[i]! / all) * w.cols);
    const n = LANDS.find((l) => l.id === id)!.n;
    for (let c = from; c < to; c++) w.land[c] = n;
    if (id === 'mead') w.spawn.c = Math.round((from + to) / 2) + d.int(-20, 20);
    from = to;
  });
}

function hills(w: World, seed: number): void {
  const raw = new Float32Array(w.cols);
  for (let c = 0; c < w.cols; c++) {
    // Heights of the lands to either side run into each other over some forty columns.
    let y = 0;
    let weight = 0;
    for (let k = -4; k <= 4; k++) {
      const q = Math.max(0, Math.min(w.cols - 1, c + k * 6));
      const l = landN(w.land[q]!);
      const h = (vfbm(seed, 11 + l.n, c, 0, l.span, 1, 3) - 0.5) * 2 * l.amp + (vnoise(seed, 40 + l.n, c, 0, 5, 1) - 0.5) * 2 * l.rough;
      const v = l.step ? Math.round(h / l.step) * l.step * 0.85 + h * 0.15 : h;
      y += v * (5 - Math.abs(k));
      weight += 5 - Math.abs(k);
    }
    raw[c] = y / weight;
  }
  const home = w.spawn.c;
  for (let c = 0; c < w.cols; c++) {
    // The middle of the Hearthmead lies nearly level: somebody is meant to live there.
    const calm = Math.min(1, Math.max(0, (Math.abs(c - home) - 16) / 34));
    raw[c] = raw[c]! * calm + raw[home]! * (1 - calm) * 0.4;
    // Both ends rise to the edge of what is remembered.
    const end = Math.min(c, w.cols - 1 - c);
    if (end < 26) raw[c] = raw[c]! - (26 - end) * 0.6;
  }
  let at = Math.round(SIZE.surface + raw[0]!);
  for (let c = 0; c < w.cols; c++) {
    const want = Math.round(SIZE.surface + raw[c]!);
    const l = landN(w.land[c]!);
    const leap = l.rough > 0.8 || l.step ? 3 : 1;
    at += Math.max(-leap, Math.min(leap, want - at));
    // Single bumps read as mistakes: hold a height for two columns at least.
    w.top[c] = c > 0 && Math.abs(w.top[c - 1]! - at) === 1 && unit(seed, c, 0, 77) < 0.45 ? w.top[c - 1]! : at;
    at = w.top[c]!;
  }
  w.spawn.r = w.top[home]! - 1;
}

function rock(w: World, seed: number): void {
  const sand = tileId('sand');
  const clay = tileId('clay');
  const T_RUBBLE = tileId('rubble');
  for (let c = 0; c < w.cols; c++) {
    const top = w.top[c]!;
    const land = w.land[c]!;
    const sway = (salt: number) => Math.round((vfbm(seed, salt, c, 0, 46, 1, 2) - 0.5) * 14);
    const lines = STRATA.map((s, i) => s.top + sway(200 + i));
    for (let r = top; r < w.rows; r++) {
      const i = r * w.cols + c;
      let n = land;
      for (let k = lines.length - 1; k >= 0; k--) if (r >= lines[k]!) { n = STRATA[k]!.n; break; }
      if (r >= SIZE.bottom + Math.round((vnoise(seed, 260, c, 0, 9, 1) - 0.5) * 5) || c < 3 || c >= w.cols - 3) n = T_EDGE;
      w.tile[i] = n;
      if (r > top + 1) w.wall[i] = n === T_EDGE ? 14 : n;
      if (n === T_EDGE || r < top + 3) continue;
      // Under the earth lies rock: in lumps a few feet down, then nearly everywhere, and it runs on into the roots.
      if (SOILS.has(n)) {
        const deep = n === 9 ? 0.5 : Math.min(0.8, 0.12 + (r - top - 4) / 11);
        if (deep > 0 && vnoise(seed, 290, c, r, 13, 6) < deep) w.tile[i] = T_RUBBLE;
      }
      // Pockets of clay near the grass, of sand by the water lines.
      if (r < top + 26 && vnoise(seed, 270, c, r, 11, 5) > 0.86) w.tile[i] = clay;
      else if (n <= 9 && vnoise(seed, 280, c, r, 15, 6) > 0.88) w.tile[i] = sand;
    }
  }
}

function* caves(w: World, seed: number): Generator<Step, void> {
  const { cols, rows } = w;
  const open = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const s = stratumAt(r);
    if (r % 70 === 0) yield { says: 'Listening for hollow places', share: 0.3 + (r / rows) * 0.2 };
    for (let c = 4; c < cols - 4; c++) {
      const top = w.top[c]!;
      const deep = r - top;
      if (deep < 6 || r > SIZE.bottom - 4) continue;
      const st = s ?? STRATA[0]!;
      const thick = Math.min(1, (deep - 6) / 14);
      const f = st.flat;
      // Winding passages where two slow noises cross their middle, and great halls where a third stands high.
      const a = Math.abs(vfbm(seed, 300 + st.n, c, r * f, 34, 30, 2) - 0.5);
      const b = Math.abs(vfbm(seed, 320 + st.n, c, r * f, 21, 19, 2) - 0.5);
      const hall = vfbm(seed, 340 + st.n, c, r * f, 52, 40, 3);
      if (a < 0.026 * thick * (0.6 + st.open) || b < 0.02 * thick * (0.6 + st.open) || hall > 0.735 - st.hall * 0.1 * thick) open[r * cols + c] = 1;
    }
  }
  // Two passes of wearing smooth: no single stones hang in the air, no single holes in the rock.
  for (let pass = 0; pass < 2; pass++) {
    const was = open.slice();
    for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
      const i = r * cols + c;
      let k = 0;
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) k += was[i + y * cols + x]!;
      if (was[i] && k <= 3) open[i] = 0;
      else if (!was[i] && k >= 5) open[i] = 1;
    }
  }
  for (let i = 0; i < open.length; i++) if (open[i] && w.tile[i] !== T_EDGE) w.tile[i] = AIR;
  // Ways in from above: slanting shafts, more of them where the land is broken.
  const d = dice(seed, 'mouths');
  for (let c = 40; c < cols - 40; c += d.int(48, 96)) {
    if (Math.abs(c - w.spawn.c) < 34) continue;
    dig(w, seed, c, w.top[c]! - 1, d.chance(0.5) ? 1 : -1, d.int(26, 48), d);
  }
}
/** A passage that wanders down from a place, two to three cells across. */
function dig(w: World, seed: number, c: number, r: number, side: number, long: number, d: Dice): { c: number; r: number } {
  let x = c;
  let y = r;
  let lean = 0.7;
  for (let k = 0; k < long; k++) {
    const wide = 1.4 + vnoise(seed, 400, x, y, 7, 7) * 1.3;
    hollow(w, x, y, wide);
    lean += (d.next() - 0.5) * 0.5;
    lean = Math.max(0.25, Math.min(1.1, lean));
    x += side * Math.cos(lean);
    y += Math.sin(lean) * 1.05;
    if (d.chance(0.04)) side = -side;
  }
  return { c: Math.round(x), r: Math.round(y) };
}
function hollow(w: World, x: number, y: number, wide: number): void {
  for (let r = Math.floor(y - wide); r <= y + wide; r++) for (let c = Math.floor(x - wide); c <= x + wide; c++) {
    if (c < 4 || c >= w.cols - 4 || r < 0 || r >= SIZE.bottom - 3 || (c - x) ** 2 + (r - y) ** 2 > wide * wide) continue;
    const n = w.get(c, r);
    if (n !== T_EDGE && n !== T_VAULT && !built(w, c, r)) w.tile[r * w.cols + c] = AIR;
  }
}
/** Part of something the generator already set down. */
const built = (w: World, c: number, r: number): boolean => { const b = w.back(c, r); return b >= 32; };
/** A passage from one place to another, three high, stepping no higher than one can walk. */
function lane(w: World, fc: number, fr: number, tc: number, tr: number): void {
  let c = fc;
  let r = fr;
  for (let k = 0; k < 900 && (c !== tc || Math.abs(r - tr) > 1); k++) {
    for (let y = 0; y < 3; y++) if (w.inside(c, r - y) && !built(w, c, r - y) && w.get(c, r - y) !== T_EDGE && w.get(c, r - y) !== T_VAULT) w.tile[(r - y) * w.cols + c] = AIR;
    const flat = Math.abs(tc - c);
    const fall = tr - r;
    if (c !== tc) c += Math.sign(tc - c);
    if (Math.abs(fall) > 0 && (k % 2 === 0 || Math.abs(fall) >= flat)) r += Math.sign(fall);
  }
}

function seams(w: World, seed: number): void {
  const d = dice(seed, 'seams');
  for (let k = 0; k < STRATA.length; k++) {
    const s = STRATA[k]!;
    const from = s.top;
    const to = k + 1 < STRATA.length ? STRATA[k + 1]!.top : SIZE.bottom - 2;
    const thousand = (w.cols * (to - from)) / 1000;
    for (const o of s.ores) {
      const n = tileId(o.tile);
      for (let q = Math.round(o.per * thousand * 0.62); q > 0; q--) seam(w, d, d.int(6, w.cols - 7), d.int(from, to), n, o.size);
    }
  }
  // A little copper and coal within reach of a wooden pick, under the hills.
  for (let c = 12; c < w.cols - 12; c += d.int(9, 17)) seam(w, d, c, w.top[c]! + d.int(6, 18), tileId(d.chance(0.55) ? 'ore-coal' : 'ore-copper'), d.int(5, 9));
}
function seam(w: World, d: Dice, c: number, r: number, n: number, size: number): void {
  let x = c;
  let y = r;
  for (let k = 0, left = Math.round(size * (0.7 + d.next() * 0.7)); left > 0 && k < size * 6; k++) {
    if (w.inside(x, y)) {
      const i = y * w.cols + x;
      const t = w.tile[i]!;
      if (t !== AIR && t <= 14 && t > 0 && y > w.top[x]! + 3) { w.tile[i] = n; left--; }
    }
    x += d.int(-1, 1);
    y += d.chance(0.6) ? 0 : d.int(-1, 1);
  }
}

// ── The Deep Well ───────────────────────────────────────────────────────────
function well(w: World, seed: number, taken: Site[]): void {
  const d = dice(seed, 'well');
  const side = d.chance(0.5) ? 1 : -1;
  const c0 = w.spawn.c + side * d.int(62, 84);
  const half = 5;
  const top = Math.max(...Array.from({ length: half * 2 + 5 }, (_, i) => w.top[c0 - half - 2 + i]!));
  const bottom = STRATA[5]!.top + 16;
  const brick = tileId('stone-brick');
  const back = wallId('ruin-wall');
  // A level apron, a rim two high, and a roof on two posts.
  for (let c = c0 - half - 5; c <= c0 + half + 5; c++) for (let r = Math.min(w.top[c]!, top) - 1; r < top + 4; r++) {
    if (r < top) w.tile[r * w.cols + c] = AIR;
    else if (w.get(c, r) === AIR) w.tile[r * w.cols + c] = w.land[c]!;
  }
  for (let c = c0 - half - 5; c <= c0 + half + 5; c++) w.top[c] = top;
  for (let r = top - 2; r <= bottom + 3; r++) for (let c = c0 - half; c <= c0 + half; c++) {
    const i = r * w.cols + c;
    const edge = Math.abs(c - c0) >= half - 1;
    if (r > bottom) { w.tile[i] = brick; continue; }
    if (edge) { w.tile[i] = r > top + 6 && unit(seed, c, r, 500) < 0.05 ? AIR : brick; w.wall[i] = back; continue; }
    w.tile[i] = AIR;
    if (r >= top) w.wall[i] = back;
  }
  // Ladders for a dozen rows, then a gap where they rotted away, with ledges by turns on either side.
  const ladder = tileId('timber-ladder');
  const plank = tileId('timber-platform');
  let hand = 1;
  for (let r = top + 4; r < bottom - 2; r += 4) {
    hand = -hand;
    const wide = d.int(2, 4);
    for (let k = 0; k < wide; k++) w.tile[r * w.cols + c0 + hand * (half - 2 - k)] = plank;
  }
  for (let r = top - 1; r < bottom - 1; ) {
    const long = d.int(9, 16);
    for (let k = 0; k < long && r + k < bottom; k++) w.tile[(r + k) * w.cols + c0 - 1] = ladder;
    r += long + d.int(4, 9);
  }
  taken.push({ kind: 'well', name: 'The Deep Well', c: c0 - half, r: top - 2, w: half * 2 + 1, h: bottom - top + 6 });
  STRATA.forEach((s, k) => {
    const next = STRATA[k + 1]?.top ?? SIZE.bottom - 4;
    const r = Math.round(s.top + (next - s.top) * (k === 5 ? 0.4 : 0.42));
    const to = k % 2 === 0 ? side : -side;
    const at = to > 0 ? c0 + half : c0 - half - LANDING.rows[0]!.length + 1;
    const site = stamp(w, seed, LANDING, at, r, s.made, k + 1, d, to < 0, `${s.name}: the landing`);
    taken.push(site);
    // The mouth into the shaft, a floor across half of it, and a passage from the far door until it finds a cave.
    for (let y = 2; y <= 5; y++) for (let x = 0; x < 2; x++) w.tile[(r + y) * w.cols + (to > 0 ? c0 + half - x : c0 - half + x)] = AIR;
    for (let x = 0; x < 6; x++) w.tile[(r + 6) * w.cols + (to > 0 ? c0 + half - 1 - x : c0 - half + 1 + x)] = tileId(`${s.made === 'timber' ? 'stone' : s.made}-brick`);
    const bell = [...w.things.values()].find((t) => t.k === 'well-bell' && t.c >= site.c && t.c < site.c + site.w && t.r >= site.r && t.r < site.r + site.h);
    w.landings.push({ stratum: s.id, c: bell ? bell.c : at + 4, r: r + 5, rung: false });
    const out = to > 0 ? at + site.w : at - 1;
    lane(w, out, r + 5, out + to * 26, r + 7);
    find(w, seed, out + to * 26, r + 7, to, d);
  });
}
/** Digs on until it breaks into something open. */
function find(w: World, seed: number, c: number, r: number, side: number, d: Dice): void {
  let x = c;
  let y = r;
  for (let k = 0; k < 90; k++) {
    x += side;
    if (d.chance(0.3)) y += d.int(-1, 1);
    if (x < 8 || x > w.cols - 8) return;
    y = Math.max(20, Math.min(SIZE.bottom - 8, y));
    if (k > 4 && w.get(x + side * 2, y) === AIR && w.get(x + side * 3, y - 1) === AIR && w.get(x + side * 3, y + 1) === AIR && w.get(x + side * 4, y) === AIR) return;
    hollow(w, x, y - 1, 1.7 + vnoise(seed, 420, x, y, 6, 6));
  }
}

// ── What people left ────────────────────────────────────────────────────────
function sites(w: World, seed: number, taken: Site[]): void {
  const d = dice(seed, 'sites');
  const free = (c: number, r: number, wide: number, high: number, gap = 5) => c > 12 && c + wide < w.cols - 12 && r + high < SIZE.bottom - 3
    && !taken.some((s) => c < s.c + s.w + gap && c + wide + gap > s.c && r < s.r + s.h + gap && r + high + gap > s.r);
  // Keepers first: they need the most room.
  STRATA.forEach((s, k) => {
    const next = STRATA[k + 1]?.top ?? SIZE.bottom - 6;
    const wide = ARENA.rows[0]!.length;
    const high = ARENA.rows.length;
    const home = w.landings[k]!;
    for (let q = 0; q < 400; q++) {
      const far = d.int(70, 190 + q);
      const c = home.c + (d.chance(0.5) ? far : -far - wide);
      const r = d.int(s.top + 8, next - high - 4);
      if (!free(c, r, wide, high, 6)) continue;
      const site = stamp(w, seed, ARENA, c, r, s.made, k + 1, d, false, KEEPER_ROOMS[k]!);
      taken.push(site);
      const seal = [...w.things.values()].find((t) => t.k === 'keeper-seal' && t.c >= c && t.c < c + wide && t.r >= r && t.r < r + high);
      if (seal) seal.d = { keeper: s.keeper };
      // A way in from the side of the well, so that whoever follows the landing's passage arrives.
      const left = c > home.c;
      const door = left ? c - 1 : c + wide;
      find(w, seed, door, r + high - 2, left ? -1 : 1, d);
      find(w, seed, left ? c + wide : c - 1, r + high - 2, left ? 1 : -1, d);
      return;
    }
    throw new Error(`No room for the keeper of ${s.name}`);
  });
  const chests: { t: Placed; tier: number }[] = [];
  const keep: { t: Placed; tier: number }[] = [];
  const note = (site: Site, tier: number) => {
    for (const t of w.things.values()) if (t.d?.tier !== undefined && t.c >= site.c && t.c < site.c + site.w && t.r >= site.r && t.r < site.r + site.h) (t.d.keep !== undefined ? keep : chests).push({ t, tier });
  };
  // Above ground, land by land.
  for (const land of LANDS) {
    let from = 0;
    while (from < w.cols && w.land[from] !== land.n) from++;
    let to = from;
    while (to < w.cols && w.land[to] === land.n) to++;
    const plans = d.shuffle(SITES.filter((p) => !p.deep && (!p.in.length || p.in.includes(land.id))).flatMap((p) => Array.from({ length: d.int(p.n[0], p.n[1]) }, () => p)));
    // The first morning always finds a ruin and somebody's cold fire.
    for (const p of plans) {
      const wide = p.rows[0]!.length;
      for (let q = 0; q < 90; q++) {
        const c = d.int(from + 4, Math.max(from + 5, to - wide - 4));
        let low = -1;
        let high = 9999;
        for (let x = 0; x < wide; x++) { low = Math.max(low, w.top[c + x]!); high = Math.min(high, w.top[c + x]!); }
        const foot = SITES.includes(p) && p.kind === 'chapel' ? 4 : p.kind === 'wreck' ? 3 : 1;
        const at = Math.round((low + high) / 2) - p.rows.length + foot;
        if (low - high > 5 || Math.abs(c + wide / 2 - w.spawn.c) < ((p.puzzle || p.locked) && q < 70 ? 110 : 46) + wide / 2 || !free(c, at, wide, p.rows.length, 6)) continue;
        ground(w, c, wide, Math.round((low + high) / 2));
        const site = stamp(w, seed, p, c, at, land.made, 0, d, d.chance(0.5));
        taken.push(site);
        note(site, 0);
        break;
      }
    }
  }
  // Below, stratum by stratum.
  STRATA.forEach((s, k) => {
    const next = STRATA[k + 1]?.top ?? SIZE.bottom - 6;
    for (const p of SITES.filter((q) => q.deep && q.in.includes(s.id))) for (let left = d.int(p.n[0], p.n[1]); left > 0; left--) {
      const wide = p.rows[0]!.length;
      const high = p.rows.length;
      for (let q = 0; q < 120; q++) {
        const c = d.int(16, w.cols - wide - 16);
        const r = d.int(s.top + 4, next - high - 2);
        if (!free(c, r, wide, high) || r < w.top[c]! + 14 || r < w.top[c + wide]! + 14) continue;
        // It should touch a cave at one of its ends, or nobody would ever find it.
        const mouth = (x: number) => { for (let q2 = 1; q2 < 9; q2++) if (w.get(x + (x > c ? q2 : -q2), r + high - 2) === AIR) return true; return false; };
        const l = mouth(c - 1);
        const rt = mouth(c + wide);
        if (!l && !rt && q < 90) continue;
        const shut = !!p.locked || !!p.puzzle;
        const flip = shut ? !l && rt : d.chance(0.5);
        const site = stamp(w, seed, p, c, r, p.made ?? s.made, k + 1, d, flip);
        taken.push(site);
        note(site, k + 1);
        if (l || (shut && !flip)) find(w, seed, c, r + high - 2, -1, d);
        if (rt || (shut && flip)) find(w, seed, c + wide - 1, r + high - 2, 1, d);
        break;
      }
    }
  });
  // Keepsakes: the first of every person's three lies above or in the Rootways, the others deeper and farther. Every one is somewhere.
  d.shuffle(keep);
  const band = (step: number) => (step === 1 ? [0, 1] : step === 2 ? [1, 2, 3] : [3, 4, 5, 6]);
  const waits = d.shuffle([...KEEPSAKES]).sort((a, b) => a[3] - b[3]);
  const used = new Set<Placed>();
  for (const [id, , , step] of waits) {
    const b = band(step);
    const spot = keep.find((q) => !used.has(q.t) && b.includes(q.tier)) ?? chests.find((q) => !used.has(q.t) && b.includes(q.tier)) ?? keep.find((q) => !used.has(q.t)) ?? chests.find((q) => !used.has(q.t));
    if (!spot) throw new Error('More keepsakes than chests');
    used.add(spot.t);
    spot.t.d = { ...spot.t.d, keep: id };
  }
  for (const { t } of keep) if (!used.has(t) && t.d) delete t.d.keep;
  w.sites = taken;
}
const KEEPER_ROOMS = ['The Rootmother’s bed', 'The Drowned Court', 'The Lamp-Eye’s gallery', 'The Stoker’s floor', 'The Last Door', 'The Room Without a Name'] as const;

/** Levels the ground under a building. */
function ground(w: World, c: number, wide: number, row: number): void {
  for (let x = c - 1; x <= c + wide; x++) {
    const n = w.land[x]!;
    for (let r = w.top[x]! - 1; r < row; r++) if (w.get(x, r) !== T_EDGE) { w.tile[r * w.cols + x] = AIR; w.wall[r * w.cols + x] = 0; }
    for (let r = row; r < row + 8; r++) if (w.get(x, r) === AIR) w.tile[r * w.cols + x] = n;
    for (let r = Math.min(row, w.top[x]!); r < row + 2; r++) w.wall[r * w.cols + x] = 0;
    w.top[x] = row;
  }
}
const FACE: Readonly<Record<string, string>> = { '(': ')', ')': '(' };
function stamp(w: World, seed: number, p: SitePlan, c: number, r: number, made: string, tier: number, d: Dice, flip: boolean, name?: string): Site {
  const brick = tileId(made === 'timber' ? 'timber-block' : `${made}-brick`);
  const back = p.locked || p.puzzle ? wallId('vault-wall') : made === 'timber' ? wallId('timber-wall') : tier === 0 && made === 'stone' ? wallId('cobble-wall') : tier === 0 ? wallId(`${made}-wall`) : wallId('ruin-wall');
  const walk = tileId(`${hasTile(`${made}-platform`) ? made : 'timber'}-platform`);
  const climb = tileId(`${made}-ladder`);
  const lock = p.locked ? LOCKS[tier] ?? null : null;
  const wide = p.rows[0]!.length;
  const cache = ['cache-wood', 'cache-wood', 'cache-stone', 'cache-bone', 'cache-gold', 'cache-gold', 'cache-quiet'][tier]!;
  const later: (() => void)[] = [];
  // A room that wants to be understood: the signs on its lamps, and the order in which they were lit.
  const z = `${c}.${r}`;
  const signs = p.puzzle ? d.shuffle([0, 1, 2, 3]) : [];
  const order = p.puzzle ? d.shuffle([0, 1, 2, 3]).join('') : '';
  const dark = [true, true, true, true];
  if (p.puzzle === 'lights') do { for (let k = 0; k < 4; k++) if (d.chance(0.5)) for (const q of [k - 1, k, k + 1]) if (q >= 0 && q < 4) dark[q] = !dark[q]; } while (!dark.some(Boolean));
  let lamps = 0;
  const set = (x: number, y: number, n: number) => { if (w.inside(x, y) && w.get(x, y) !== T_EDGE) w.tile[y * w.cols + x] = n; };
  p.rows.forEach((line, y) => {
    for (let q = 0; q < wide; q++) {
      const raw = line[flip ? wide - 1 - q : q]!;
      const ch = FACE[raw] && flip ? FACE[raw]! : raw;
      if (ch === ' ') continue;
      const x = c + q;
      const row = r + y;
      const i = row * w.cols + x;
      if (!w.inside(x, row)) continue;
      const thing = (k: string, more: Partial<Placed> = {}) => {
        const o = objOf(k);
        // The letter stands at the foot of a thing and at its left; turned round, at its right.
        const at = flip ? x - o.w + 1 : x;
        later.push(() => { const up = o.on === 'ceiling' ? row : row - o.h + 1; if (w.clear(at, up, o.w, o.h, o.layer)) w.put(k, at, up, { flip, ...more }); });
      };
      // Where a wall has fallen out: the sky above ground, bare earth below it.
      const gone = row > w.top[x]! ? w.land[x]! : 0;
      if (ch === '#') { set(x, row, brick); if (tier > 0) w.wall[i] = back; continue; }
      if (ch === 'V') { set(x, row, T_VAULT); w.wall[i] = back; continue; }
      if (ch === '%') { const stands = unit(seed, x, row, 610) < 0.62; set(x, row, stands ? brick : AIR); if (tier > 0 || unit(seed, x, row, 611) < 0.5) w.wall[i] = back; else if (gone) w.wall[i] = gone; continue; }
      set(x, row, AIR);
      if (ch === ',') { w.wall[i] = gone; continue; }
      // Old walls have holes, above ground more than below.
      w.wall[i] = tier === 0 && vnoise(seed, 620, x, row, 3, 3) > 0.7 ? gone : back;
      switch (ch) {
        case '=': set(x, row, walk); break;
        case 'H': set(x, row, climb); break;
        case 'W': w.wall[i] = wallId('window-wall'); break;
        case '~': w.water[i] = 8; break;
        case 'D': if (tier > 0 || d.chance(0.6)) thing(`${made}-door`); break;
        case 'X': thing(`${tier >= 4 ? made : 'iron'}-door`, lock ? { d: { lock } } : {}); break;
        case 'C': thing(cache, { d: { tier } }); break;
        case 'K': thing(cache, { d: { tier, keep: '' } }); break;
        case 'U': thing('urn', { d: { tier } }); break;
        case 'S': thing('lore-stone', { d: { line: d.int(0, LORE.length - 1) } }); break;
        case 'o': { const k = lamps++; thing('glyph-lamp', { d: { z, glyph: p.puzzle === 'lights' ? k : signs[k]!, ...(dark[k] ? { out: true } : {}) } }); break; }
        case 'm': later.push(() => { const at = flip ? x - 3 : x; if (w.clear(at, row - 1, 4, 2, 0)) w.put('glyph-mural', at, row - 1, { d: { z, order } }); }); break;
        case 'n': thing('lore-stone', { d: { z, clue: p.puzzle! } }); break;
        case 'J': thing('portcullis', { d: { z, how: p.puzzle!, sealed: true, order } }); break;
        case 'G': thing('well-bell'); break;
        case 'Q': thing('keeper-seal'); break;
        case 'M': thing('camp-ring'); break;
        case 'L': if (tier > 0 || d.chance(0.5)) hang(x, row, `${made}-lantern`); break;
        case 'h': hang(x - 1, row, `${made}-chandelier`); break;
        case 'T': thing(`${made}-torch`); break;
        case 'B': thing(`${made}-bookcase`); break;
        case 't': thing(`${made}-table`); break;
        case 'c': thing(`${made}-chair`); break;
        case 'P': if ((p.rows[y + 1]?.[flip ? wide - 1 - q : q] ?? '#') !== 'P') thing(`${made}-pillar`); break;
        case 'R': thing('crate'); break;
        case 'r': thing('barrel'); break;
        case 'Y': thing(d.chance(0.5) ? 'knight-statue' : 'mourner-statue'); break;
        case 'u': later.push(() => { const k = d.pick(['red-banner', 'blue-banner', 'violet-banner', 'banner-of-the-order', 'white-banner']); if (w.clear(x, row, 1, 2, 0)) w.put(k, x, row); }); break;
        case 'f': thing(made === 'timber' ? 'timber-fence' : 'drystone'); break;
        case 'g': if (d.chance(0.7)) thing('emberwheat-wild'); break;
        case 'b': case 'A': case 'F': case 'k': case 'j': {
          // Wide things are written once for every column; only their first letter counts.
          const line2 = p.rows[y]!;
          const src = flip ? wide - 1 - q : q;
          if (line2[src - 1] === ch) break;
          if (ch === 'j') { thing('floor-plate', { d: { z } }); break; }
          const k = ch === 'b' ? `${made}-bed` : ch === 'A' ? 'anvil' : ch === 'F' ? 'furnace' : `${made}-candle`;
          thing(k);
          break;
        }
      }
    }
  });
  function hang(x: number, row: number, k: string): void {
    // Up to the ceiling above it.
    let top = row;
    while (top > r && w.get(x, top - 1) === AIR) top--;
    const o = objOf(k);
    later.push(() => { if (w.solid(x + Math.floor(o.w / 2), top - 1) && w.clear(x, top, o.w, o.h, o.layer)) w.put(k, x, top); });
  }
  for (const f of later) f();
  const said = name ?? d.pick(p.names).replace('@', nameFrom(d.int(0, 99), d.int(0, 99)));
  return { kind: p.kind, name: said, c, r, w: wide, h: p.rows.length, ...(lock ? { lock } : {}) };
}

// ── Water ───────────────────────────────────────────────────────────────────
/** Fills a hollow from below up to a level line, if it holds. */
function fill(w: World, dry: Uint8Array, c: number, r: number, most: number): number {
  if (w.get(c, r) !== AIR) return 0;
  while (w.get(c, r + 1) === AIR && r < w.rows - 2) r++;
  let line = r;
  let good: number[] = [];
  for (; line > r - 7; line--) {
    const seen = new Set<number>();
    const queue = [r * w.cols + c];
    seen.add(queue[0]!);
    let leak = false;
    while (queue.length && !leak) {
      const i = queue.pop()!;
      const x = i % w.cols;
      const y = (i - x) / w.cols;
      if (seen.size > most) { leak = true; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (ny < line) continue;
        const j = ny * w.cols + nx;
        if (!w.inside(nx, ny) || nx < 5 || nx > w.cols - 6 || dry[j]) { leak = true; break; }
        if (seen.has(j) || CELLS[w.tile[j]!] === Cell.Solid) continue;
        seen.add(j);
        queue.push(j);
      }
    }
    if (leak) break;
    good = [...seen];
  }
  for (const i of good) w.water[i] = 8;
  return good.length;
}
function pools(w: World, seed: number): void {
  const d = dice(seed, 'pools');
  // A room that wants to be understood is not to be understood under water.
  const dry = new Uint8Array(w.cols * w.rows);
  const kinds = new Set(SITES.filter((p) => p.puzzle).map((p) => p.kind));
  for (const s of w.sites) if (kinds.has(s.kind)) for (let r = s.r - 1; r <= s.r + s.h; r++) dry.fill(1, r * w.cols + s.c - 2, r * w.cols + s.c + s.w + 2);
  // Ponds: a basin is cut into the ground and filled.
  for (const land of LANDS) {
    let from = 0;
    while (from < w.cols && w.land[from] !== land.n) from++;
    let to = from;
    while (to < w.cols && w.land[to] === land.n) to++;
    for (let k = 0, tries = 0; k < land.ponds && tries < 80; tries++) {
      const wide = d.int(7, 17);
      const c = d.int(from + 6, Math.max(from + 7, to - wide - 6));
      if (Math.abs(c + wide / 2 - w.spawn.c) < 40 || w.sites.some((s) => c < s.c + s.w + 4 && c + wide + 4 > s.c && s.r < w.top[c]! + 8 && s.r + s.h > w.top[c]! - 4)) continue;
      const rim = Math.max(...Array.from({ length: wide + 2 }, (_, i) => w.top[c - 1 + i]!));
      if (rim - Math.min(...Array.from({ length: wide + 2 }, (_, i) => w.top[c - 1 + i]!)) > 3) continue;
      const depth = 2 + Math.floor(wide / 5);
      let holds = true;
      for (let x = -1; x <= wide && holds; x++) for (let y = 0; y < depth + 3; y++) if (w.get(c + x, rim + y) === AIR) { holds = false; break; }
      if (!holds) continue;
      for (let x = 0; x < wide; x++) {
        const dip = Math.max(1, Math.round(depth * Math.sin(((x + 0.5) / wide) * Math.PI)));
        for (let r = w.top[c + x]! - 1; r < rim + dip; r++) { w.tile[r * w.cols + c + x] = AIR; w.wall[r * w.cols + c + x] = 0; if (r >= rim) w.water[r * w.cols + c + x] = 8; }
        w.top[c + x] = rim + dip;
      }
      k++;
    }
  }
  STRATA.forEach((s, k) => {
    const next = STRATA[k + 1]?.top ?? SIZE.bottom - 4;
    for (let n = Math.round((s.pools * w.cols) / 100), tries = 0; n > 0 && tries < 4000; tries++) {
      const c = d.int(8, w.cols - 9);
      const r = d.int(s.top + 2, next);
      if (w.sites.some((q) => c > q.c - 3 && c < q.c + q.w + 3 && r > q.r - 6 && r < q.r + q.h + 4)) continue;
      const got = fill(w, dry, c, r, 420);
      if (got > 12) n--;
    }
  });
}

// ── What grows ──────────────────────────────────────────────────────────────
function growth(w: World, seed: number): void {
  const d = dice(seed, 'growth');
  const inSite = (c: number, r: number) => w.sites.some((s) => c >= s.c - 1 && c <= s.c + s.w && r >= s.r - 1 && r < s.r + s.h);
  let lastTree = -9;
  const plant = (list: readonly Growth[], c: number, r: number, near: number): boolean => {
    let roll = d.next();
    for (const q of list) {
      roll -= q.p;
      if (roll >= 0) continue;
      const o = objOf(q.k);
      for (let x = 0; x < o.w; x++) if (!w.solid(c + x, r + 1) || w.wet(c + x, r) > 2 && q.k !== 'reeds') return false;
      for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (w.get(c + x, r - y) !== AIR) return false;
      if (o.on === 'soil' && !w.soil(c, r + 1)) return false;
      if (o.wild?.tree) { if (c - lastTree < near) return false; lastTree = c; }
      if (!w.clear(c, r - o.h + 1, o.w, o.h, 1)) return false;
      w.put(q.k, c, r - o.h + 1, { flip: d.chance(0.5), ...(q.k === 'urn' ? { d: { tier: Math.max(0, STRATA.findIndex((s) => s === stratumAt(r)) + 1) } } : {}) });
      return true;
    }
    return false;
  };
  for (let c = 6; c < w.cols - 8; c++) {
    let r = w.top[c]!;
    while (w.get(c, r) === AIR && r < w.top[c]! + 6) r++;
    if (inSite(c, r - 1) || Math.abs(c - w.spawn.c) < 5) continue;
    const l = landN(w.land[c]!);
    // Woods stand together and leave clearings.
    const thick = vnoise(seed, 700, c, 0, 26, 1);
    if (d.next() < 0.35 + thick * 1.3) { if (plant(l.trees.map((t) => ({ k: t.k, p: t.p * 1.5 })), c, r - 1, 4)) continue; }
    plant(l.plants, c, r - 1, 4);
  }
  for (let r = STRATA[0]!.top - 8; r < SIZE.bottom - 2; r++) {
    const s: Stratum = stratumAt(r) ?? STRATA[0]!;
    lastTree = -9;
    for (let c = 6; c < w.cols - 8; c++) {
      if (r < w.top[c]! + 8 || w.get(c, r) !== AIR || !w.solid(c, r + 1) || built(w, c, r)) continue;
      plant(s.plants, c, r, 7);
    }
  }
  // Nothing the lists promise is left to luck: whatever came up fewer than four times is sown until it has.
  const have = new Map<string, number>();
  for (const t of w.things.values()) have.set(t.k, (have.get(t.k) ?? 0) + 1);
  const sow = (k: string, from: number, to: number, row: (c: number) => number) => {
    for (let q = 0; q < 6000 && (have.get(k) ?? 0) < 4; q++) {
      const c = d.int(from, to);
      let r = row(c);
      while (r < w.rows - 6 && !w.solid(c, r + 1)) r++;
      if (!inSite(c, r) && !built(w, c, r) && plant([{ k, p: 1 }], c, r, 0)) have.set(k, (have.get(k) ?? 0) + 1);
    }
  };
  for (const land of LANDS) {
    const from = w.land.indexOf(land.n);
    const to = w.land.lastIndexOf(land.n);
    for (const g of [...land.trees, ...land.plants]) sow(g.k, Math.max(8, from), Math.min(w.cols - 10, to), (c) => w.top[c]! - 1);
  }
  STRATA.forEach((s, i) => { for (const g of s.plants) sow(g.k, 10, w.cols - 12, () => d.int(s.top + 2, (STRATA[i + 1]?.top ?? SIZE.bottom) - 8)); });
  // Something buried, here and there, under the lands: a curio for whoever digs.
  for (let n = 0, q = 0; n < 60 && q < 3000; q++) {
    const c = d.int(10, w.cols - 11);
    const r = w.top[c]! + d.int(3, 60);
    if (w.get(c, r) === AIR || w.get(c, r) > 14) continue;
    w.tile[r * w.cols + c] = T_BURIED;
    n++;
  }
}

function settle(w: World, seed: number): void {
  const { c } = w.spawn;
  // A bare, level place to arrive at, and the way back.
  let row = 0;
  for (let x = -7; x <= 7; x++) row = Math.max(row, w.top[c + x]!);
  row = w.top[c]!;
  for (let x = -7; x <= 7; x++) {
    for (let r = row - 9; r < row; r++) w.tile[r * w.cols + c + x] = AIR;
    for (let r = row; r < row + 4; r++) if (w.get(c + x, r) === AIR) w.tile[r * w.cols + c + x] = w.land[c]!;
    w.top[c + x] = row;
  }
  for (const t of [...w.things.values()]) { const o = objOf(t.k); if (t.c + o.w > c - 6 && t.c < c + 7 && t.r > row - 14 && t.r < row + 2) w.take(t); }
  w.put('road-door', c - 6, row - 4);
  w.spawn = { c, r: row - 1 };
  // And for the one after it a first seam of copper and a bed of clay, not deep, and not under each other.
  const side = mix(seed, 1, 0, 9) & 1 ? 1 : -1;
  const bed = (id: string, x: number, deep: number, wide: number, high: number): void => {
    const n = tileId(id);
    const top = w.top[c + x]!;
    for (let j = -high; j <= high; j++) for (let i = -wide; i <= wide; i++) {
      if ((i / (wide + 0.4)) ** 2 + (j / (high + 0.4)) ** 2 > 1) continue;
      const [a, b] = [c + x + i, top + deep + j];
      if (b > w.top[a]! + 1 && w.get(a, b) !== AIR && tileOf(w.get(a, b)).wild && !w.any(a, b)) w.tile[b * w.cols + a] = n;
    }
  };
  bed('ore-copper', side * 24, 8, 2, 2);
  bed('ore-copper', side * -31, 10, 2, 1);
  bed('clay', side * -19, 4, 3, 1);
  // The first fire wants wood and stone: both are within sight of it, on ground one can walk to.
  const near = (ok: (t: Placed) => boolean): number => [...w.things.values()].filter((t) => Math.abs(t.c - c) < 40 && Math.abs(t.r - row) < 14 && ok(t)).length;
  const sow = (k: string, x: number): boolean => {
    const o = objOf(k);
    const at = c + x;
    const top = w.top[at]!;
    for (let i = 0; i < o.w; i++) if (w.top[at + i] !== top || !w.soil(at + i, top) || w.wet(at + i, top - 1)) return false;
    for (let y = 1; y <= o.h; y++) for (let i = 0; i < o.w; i++) if (w.get(at + i, top - y) !== AIR) return false;
    const there = new Set<Placed>();
    for (let y = 1; y <= o.h; y++) for (let i = 0; i < o.w; i++) { const t = w.any(at + i, top - y); if (t) there.add(t); }
    // Grass and flowers make way; trees and what people left do not.
    if ([...there].some((t) => objOf(t.k).cat !== 'wild' || objOf(t.k).wild?.tree || t.bag || t.k === 'stone-heap')) return false;
    there.forEach((t) => w.take(t));
    w.put(k, at, top - o.h, { flip: (mix(seed, at, 0, 9) & 1) === 1 });
    return true;
  };
  let trees = near((t) => !!objOf(t.k).wild?.tree);
  for (const x of [9, 13, -11, 17, -15, 21, 11, 25, -21, 29, 15, -13, 19, -19, 23, -25, 33, -29, 37, -33, 27, -17, 31, -27, 35]) if (trees < 10 && sow(x % 2 ? 'tree-oak' : 'tree-birch', x)) trees++;
  let heaps = near((t) => t.k === 'stone-heap');
  for (const x of [11, 7, 15, -9, 18, -13, 23, -23, 27, 8, 12, 16, -10, -16, 19, 31, -18, 35, -28]) if (heaps < 6 && sow('stone-heap', x)) heaps++;
}

// ── Can one live here? ──────────────────────────────────────────────────────
/** Everything that is wrong with a land. An empty list means that all of it can be reached and all there is can be had. */
export function check(w: World): string[] {
  const bad: string[] = [];
  const { c, r } = w.spawn;
  if (w.solid(c, r) || w.solid(c, r - 1) || !w.solid(c, r + 1)) bad.push('nowhere to stand at the start');
  if (w.wet(c, r)) bad.push('the start is under water');
  let trees = 0;
  let stone = 0;
  const kinds = new Map<string, number>();
  for (const t of w.things.values()) {
    kinds.set(t.k, (kinds.get(t.k) ?? 0) + 1);
    if (Math.abs(t.c - c) < 90 && Math.abs(t.r - r) < 40) { if (objOf(t.k).wild?.tree) trees++; if (t.k === 'stone-heap') stone++; }
  }
  if (trees < 8) bad.push(`only ${trees} trees near the start`);
  if (stone < 1) bad.push('no loose stone near the start');
  const count = new Uint32Array(256);
  for (let i = 0; i < w.tile.length; i++) count[w.tile[i]!]++;
  const least: Record<string, number> = { 'ore-coal': 700, 'ore-copper': 500, 'ore-iron': 400, 'ore-silver': 300, 'ore-ember': 260, 'ore-gilded': 150, 'ore-crimson': 90, 'ore-obsidian': 160, 'ore-gatesteel': 200, 'ore-star': 6, 'ore-gem': 90, 'ore-salt': 120, 'ore-brimstone': 120, sand: 200, clay: 200 };
  const scale = (w.cols * w.rows) / (SIZE.cols * SIZE.rows);
  for (const [id, n] of Object.entries(least)) if (count[tileId(id)]! < n * scale) bad.push(`${id}: ${count[tileId(id)]}`);
  for (const land of LANDS) for (const g of [...land.trees, ...land.plants]) if (!kinds.has(g.k)) bad.push(`no ${g.k} anywhere`);
  for (const s of STRATA) for (const g of s.plants) if (!kinds.has(g.k)) bad.push(`no ${g.k} anywhere`);
  if ((kinds.get('well-bell') ?? 0) !== STRATA.length) bad.push('a landing has no bell');
  if ((kinds.get('keeper-seal') ?? 0) !== STRATA.length) bad.push('a keeper is missing');
  const kept = new Set([...w.things.values()].flatMap((t) => (t.d?.keep ? [t.d.keep as string] : [])));
  if (kept.size !== KEEPSAKES.length) bad.push(`${kept.size} of ${KEEPSAKES.length} keepsakes`);
  if (!w.sites.some((s) => Math.abs(s.c - c) < 170 && s.r < w.top[c]! + 6 && s.kind !== 'well')) bad.push('no ruin within a day of the start');
  void T_EARTH;
  return bad;
}
