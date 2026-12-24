/**
 * The ground, drawn a chunk at a time (T-176): sixteen tiles each way on a canvas of its own, once in colour and once
 * without, and painted again only when something in it changes. Cut from the sheets the way world/scenery.ts cuts the
 * story's: a body eight tiles round, tops that stand over their tile, ragged edges, undersides.
 */
import { CELLS, TILES, WALL_KIND, wallOf, T_FARM, T_LINE, WILD } from '../data/tiles.ts';
import { landN, stratumAt } from '../data/lands.ts';
import type { World } from '../world.ts';
import { canvas, inkOf, SHEETS, type HearthArt, type Ink, type Picture } from './art.ts';

const T = 16;
export const CHUNK = 16;
const PX = CHUNK * T;
const CELL = { w: 176, h: 196, body: 128, over: 12, cap: 28 };
const mod = (n: number, m: number): number => ((n % m) + m) % m;
export function hash(c: number, r: number): number {
  let h = Math.imul(c, 374761393) + Math.imul(r, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
const GROUND_AT = new Map(SHEETS.grounds.ids.map((id, i) => [id, i]));
const BLOCK_AT = new Map(SHEETS.blocks.ids.map((id, i) => [id, i]));
const ROOF: Readonly<Record<string, string>> = { copper: 'copper-roof', glass: 'glass-roof' };
/** How far the ground beyond a joint reaches over it: earth wanders. */
function reach(line: number, at: number): number {
  const wave = (n: number, k: number) => { const i = Math.floor(at / n); const f = at / n - i; const s = f * f * (3 - 2 * f); const v = (j: number) => (hash(line * 7 + k, j) % 1000) / 500 - 1; return v(i) + (v(i + 1) - v(i)) * s; };
  return Math.round(Math.max(-14, Math.min(14, wave(19, 1) * 12 + wave(7, 2) * 5)));
}
interface Chunk { c: HTMLCanvasElement; g: Ink; dirty: boolean; used: number }

export class Ground {
  private readonly w: World;
  private art: HearthArt;
  /** Whether snow lies on whatever is under the sky, and whether the colours are just being changed. */
  private snow = false;
  private turning = 0;
  private readonly pools = [new Map<number, Chunk>(), new Map<number, Chunk>()] as const;
  private readonly scratch = canvas(PX, PX);
  private readonly sg = inkOf(this.scratch);
  private readonly later = canvas(PX, PX);
  private readonly lg = inkOf(this.later);
  /** The chunk being painted a few rows at a time, before it is needed. */
  private next: { x: number; y: number; pale: boolean; k: Chunk; go: Generator<void> } | null = null;
  private clock = 0;
  painted = 0;
  private seen = 0;
  constructor(w: World, art: HearthArt) { this.w = w; this.art = art; }
  /** Other colours for another season: what is in view is painted over a chunk a frame. */
  wear(art: HearthArt, snow: boolean): void { this.art = art; this.snow = snow; this.turning = 60; this.next = null; for (const k of this.pools[0].values()) k.dirty = true; }
  /** A cell changed: its chunk and any it touches are painted again before they are next shown. */
  stale(c: number, r: number): void {
    for (let y = Math.floor((r - 1) / CHUNK); y <= Math.floor((r + 1) / CHUNK); y++) for (let x = Math.floor((c - 1) / CHUNK); x <= Math.floor((c + 1) / CHUNK); x++) for (const p of this.pools) { const k = p.get(y * 4096 + x); if (k) k.dirty = true; }
    // What a new roof keeps the snow off lies further down.
    if (this.snow) for (let y = Math.floor(r / CHUNK) + 1; y <= Math.floor(r / CHUNK) + 2; y++) { const k = this.pools[0].get(y * 4096 + Math.floor(c / CHUNK)); if (k) k.dirty = true; }
    const n = this.next;
    if (n && Math.abs(c - n.x * CHUNK - 7.5) < 10 && Math.abs(r - n.y * CHUNK - 7.5) < 10) this.next = null;
  }
  clear(): void { this.next = null; for (const p of this.pools) p.clear(); }
  /** Draws what of the ground lies in the view. At most a few old chunks are repainted a frame; new ones always are. */
  draw(g: Ink, camX: number, camY: number, w: number, h: number, ash: boolean): void {
    const pool = this.pools[ash ? 1 : 0];
    this.clock++;
    let redo = this.turning > 0 && this.turning-- ? 1 : 3;
    for (let y = Math.floor(camY / PX); y <= Math.floor((camY + h - 1) / PX); y++) for (let x = Math.floor(camX / PX); x <= Math.floor((camX + w - 1) / PX); x++) {
      if (x < 0 || y < 0 || x * CHUNK >= this.w.cols || y * CHUNK >= this.w.rows) continue;
      let k = pool.get(y * 4096 + x);
      if (!k) k = this.make(x, y, ash);
      else if (k.dirty && redo-- > 0) { this.paint(k.g, x * CHUNK, y * CHUNK, ash); k.dirty = false; }
      k.used = this.clock;
      g.drawImage(k.c, x * PX - camX, y * PX - camY);
    }
  }
  /** A canvas for a chunk: the one longest unseen when there are many. */
  private chunk(pool: Map<number, Chunk>): Chunk {
    if (pool.size < 48) { const c = canvas(PX, PX); return { c, g: inkOf(c), dirty: true, used: 0 }; }
    let old = -1;
    let at = Infinity;
    for (const [q, v] of pool) if (v.used < at) { at = v.used; old = q; }
    const k = pool.get(old)!;
    pool.delete(old);
    return k;
  }
  private make(x: number, y: number, ash: boolean): Chunk {
    const pool = this.pools[ash ? 1 : 0];
    const k = this.chunk(pool);
    pool.set(y * 4096 + x, k);
    this.paint(k.g, x * CHUNK, y * CHUNK, ash);
    k.dirty = false;
    k.used = this.clock;
    return k;
  }
  /** Paints what is about to come into view, a few rows a frame, so that a step never waits for a whole chunk. */
  ahead(camX: number, camY: number, w: number, h: number, ash: boolean): void {
    const was = this.seen;
    this.seen = this.painted;
    if (was !== this.painted) return;
    if (!this.next) {
      let best = Infinity;
      let at: [number, number, boolean] | null = null;
      for (let y = Math.floor((camY - 90) / PX); y <= Math.floor((camY + h + 90) / PX); y++) for (let x = Math.floor((camX - 220) / PX); x <= Math.floor((camX + w + 220) / PX); x++) for (const pale of [false, true]) {
        if ((pale && !ash) || x < 0 || y < 0 || x * CHUNK >= this.w.cols || y * CHUNK >= this.w.rows || this.pools[pale ? 1 : 0].has(y * 4096 + x)) continue;
        const d = Math.max(camX - (x + 1) * PX, x * PX - camX - w, 0) + Math.max(camY - (y + 1) * PX, y * PX - camY - h, 0);
        if (d < best) { best = d; at = [x, y, pale]; }
      }
      if (!at) return;
      const [x, y, pale] = at;
      const k = this.chunk(this.pools[pale ? 1 : 0]);
      this.next = { x, y, pale, k, go: this.work(k.g, x * CHUNK, y * CHUNK, pale, this.later, this.lg) };
    }
    const n = this.next;
    if (this.pools[n.pale ? 1 : 0].has(n.y * 4096 + n.x)) { this.next = null; return; }
    if (!n.go.next().done) return;
    n.k.dirty = false;
    n.k.used = this.clock;
    this.pools[n.pale ? 1 : 0].set(n.y * 4096 + n.x, n.k);
    this.next = null;
  }
  /** Which ground a cell's rock is of, for ore that lies in it. */
  private place(c: number, r: number): number {
    const wall = wallOf(this.w.back(c, r));
    if (wall.wild) return GROUND_AT.get(wall.look) ?? 0;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) { const t = TILES[this.w.get(c + x, r + y)]; if (t?.wild && t.look.k === 'ground') return GROUND_AT.get(t.look.g)!; }
    const st = stratumAt(r);
    return GROUND_AT.get(st ? st.id : landN(this.w.land[Math.max(0, Math.min(this.w.cols - 1, c))]!).id) ?? 0;
  }
  private groundOf(c: number, r: number): number { const t = TILES[this.w.get(c, r)]; return !t ? -1 : t.look.k === 'ground' ? GROUND_AT.get(t.look.g)! : t.look.k === 'ore' ? this.place(c, r) : -1; }

  private paint(g: Ink, c0: number, r0: number, ash: boolean): void { this.painted++; const go = this.work(g, c0, r0, ash, this.scratch, this.sg); while (!go.next().done); }
  /** Paints a chunk; it pauses every few rows, for whoever wants to spread it over several frames. */
  private *work(g: Ink, c0: number, r0: number, ash: boolean, sheet: HTMLCanvasElement, s: Ink): Generator<void> {
    const { w } = this;
    const pick = (k: 'grounds' | 'blocks' | 'walls' | 'seams'): Picture => (ash ? this.art[k].ash : this.art[k].as);
    const grounds = pick('grounds');
    const blocks = pick('blocks');
    const walls = pick('walls');
    const seams = pick('seams');
    g.clearRect(0, 0, PX, PX);
    // What is behind.
    for (let r = r0; r < r0 + CHUNK; r++) for (let c = c0; c < c0 + CHUNK; c++) {
      if (!w.inside(c, r)) continue;
      const solid = w.solid(c, r);
      if (solid && w.solid(c - 1, r) && w.solid(c + 1, r) && w.solid(c, r - 1) && w.solid(c, r + 1)) continue;
      let n = w.back(c, r);
      if (!n && solid) for (const [x, y] of [[1, 0], [-1, 0], [0, 1]] as const) if (!w.solid(c + x, r + y) && w.back(c + x, r + y)) { n = w.back(c + x, r + y); break; }
      if (!n) continue;
      const wall = wallOf(n);
      const at = SHEETS.walls.at[wall.wild ? `wild-${wall.look}` : wall.look];
      if (!at) continue;
      const size = wall.wild ? 8 : 4;
      const x = (c - c0) * T;
      const y = (r - r0) * T;
      g.drawImage(walls, at[0] + mod(c, size) * T, at[1] + mod(r, size) * T, T, T, x, y, T, T);
      if (solid) continue;
      // Shade where it meets the rock, and a frame where it ends in the open.
      const dark = (a: number, X: number, Y: number, W: number, H: number) => { g.fillStyle = `rgba(6,5,14,${a})`; g.fillRect(x + X, y + Y, W, H); };
      if (w.solid(c, r - 1)) { dark(0.34, 0, 0, T, 2); dark(0.2, 0, 2, T, 3); dark(0.1, 0, 5, T, 3); }
      if (w.solid(c - 1, r)) { dark(0.26, 0, 0, 2, T); dark(0.13, 2, 0, 2, T); }
      if (w.solid(c + 1, r)) { dark(0.26, T - 2, 0, 2, T); dark(0.13, T - 4, 0, 2, T); }
      if (!wall.wild) {
        const open = (X: number, Y: number) => !w.solid(c + X, r + Y) && !w.back(c + X, r + Y);
        if (open(-1, 0)) { dark(0.55, 0, 0, 1, T); dark(0.22, 1, 0, 1, T); }
        if (open(1, 0)) { dark(0.55, T - 1, 0, 1, T); dark(0.22, T - 2, 0, 1, T); }
        if (open(0, -1)) dark(0.5, 0, 0, T, 1);
      }
    }
    // The ground itself, on a sheet of its own: its ragged edges are bitten out before it is laid over the walls.
    yield;
    s.clearRect(0, 0, PX, PX);
    for (let r = r0 - 1; r <= r0 + CHUNK; r++) { if ((r - r0) % 3 === 2) yield; for (let c = c0 - 1; c <= c0 + CHUNK; c++) {
      if (!w.inside(c, r)) continue;
      const n = w.get(c, r);
      if (!n) continue;
      const t = TILES[n];
      if (!t) continue;
      const x = (c - c0) * T;
      const y = (r - r0) * T;
      const h = hash(c, r);
      const look = t.look;
      if (look.k === 'none' || look.k === 'water') continue;
      if (look.k === 'line') { this.line(s, c, r, x, y, ash); continue; }
      if (look.k === 'ladder') { this.ladder(s, blocks, BLOCK_AT.get(look.b)!, c, r, x, y); continue; }
      if (look.k === 'plank') {
        const m = BLOCK_AT.get(look.b)!;
        const same = (X: number) => TILES[w.get(c + X, r)]?.look.k === 'plank' || w.solid(c + X, r);
        const k = !same(-1) && !same(1) ? 6 : !same(-1) ? 0 : !same(1) ? 5 : 1 + (h % 4);
        s.drawImage(blocks, (m % SHEETS.blocks.cols) * CELL.w + 32 + k * T, Math.floor(m / SHEETS.blocks.cols) * CELL.h + CELL.body + CELL.cap, T, CELL.cap, x, y - CELL.over, T, CELL.cap);
        continue;
      }
      const built = look.k === 'block' || look.k === 'roof';
      const m = built ? BLOCK_AT.get(look.k === 'roof' ? ROOF[look.b] ?? look.b : look.b) ?? 0 : look.k === 'farm' ? GROUND_AT.get('earth')! : this.groundOf(c, r);
      this.tile(s, built ? blocks : grounds, m, c, r, x, y, h, built, look.k === 'roof');
      if (this.snow && !ash && (built || m >= 8 || r > w.top[c]!) && CELLS[w.get(c, r - 1)] !== 1 && w.sky(c, r - 1)) this.cap(s, c, r, x, y, look.k === 'roof');
      if (look.k === 'ore') s.drawImage(seams, (h % SHEETS.seams.cuts) * T, look.v * T, T, T, x, y, T, T);
      if (n === T_FARM) this.farm(s, c, r, x, y, ash);
    } }
    yield;
    g.drawImage(sheet, 0, 0);
  }
  private tile(s: Ink, sheet: Picture, m: number, c: number, r: number, x: number, y: number, h: number, built: boolean, roof: boolean): void {
    const { w } = this;
    const ox = (m % 6) * CELL.w;
    const oy = Math.floor(m / 6) * CELL.h;
    const cut = (sx: number, sy: number, W: number, H: number, dx: number, dy: number) => s.drawImage(sheet, ox + sx, oy + sy, W, H, x + dx, y + dy, W, H);
    // Ground that was opened with a pick has no grass on it: it wears the edge of bare earth.
    const bare = !built && r > w.top[c]! && CELLS[w.get(c, r - 1)] !== 1 && r < w.top[c]! + 14 ? GROUND_AT.get('earth')! : m;
    const rim = (sx: number, sy: number, W: number, H: number, dx: number, dy: number) => s.drawImage(sheet, (bare % 6) * CELL.w + sx, Math.floor(bare / 6) * CELL.h + sy, W, H, x + dx, y + dy, W, H);
    const u = mod(c, 8) * T;
    const v = mod(r, 8) * T;
    cut(u, v, T, T, 0, 0);
    const air = (X: number, Y: number) => CELLS[w.get(c + X, r + Y)] !== 1;
    const up = air(0, -1);
    const left = air(-1, 0);
    const right = air(1, 0);
    const down = air(0, 1);
    if (!built) {
      for (const [X, Y] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) this.joint(s, sheet, m, c, r, X, Y, x, y);
      if (!up && !left && !right && !down && h % 53 === 0) cut(160, ((h >>> 8) % 4) * T, T, T, 0, 0);
    } else if (!roof) {
      // Two different stuffs meet in a seam, so that a beam against a wall reads as a beam.
      const id = w.get(c, r);
      s.fillStyle = 'rgba(8,6,14,.42)';
      if (!right && w.get(c + 1, r) !== id) s.fillRect(x + T - 1, y, 1, T);
      if (!left && w.get(c - 1, r) !== id) s.fillRect(x, y, 1, T);
      if (!down && w.get(c, r + 1) !== id) s.fillRect(x, y + T - 1, T, 1);
    }
    if (roof && up && left !== right) {
      // A roof's last tile is its slope.
      const side = left ? 1 : -1;
      s.globalCompositeOperation = 'destination-out';
      s.fillStyle = '#000';
      for (let j = 0; j < T; j++) { const k = T - 1 - j; if (k > 0) s.fillRect(side > 0 ? x : x + T - k, y + j, k, 1); }
      s.globalCompositeOperation = 'source-over';
      for (let j = 0; j < T; j++) { const X = side > 0 ? x + T - 1 - j : x + j; s.fillStyle = 'rgba(10,7,14,.8)'; s.fillRect(X, y + j, 1, 1); s.fillStyle = 'rgba(255,244,214,.3)'; s.fillRect(X + side, y + j, 1, 1); s.fillRect(X + side * 2, y + j, 1, 1); }
      if (down) { s.fillStyle = 'rgba(8,6,14,.6)'; s.fillRect(x, y + T - 1, T, 1); }
      return;
    }
    if (left || right) {
      s.globalCompositeOperation = 'destination-out';
      if (left) cut(144, v, 8, T, 0, 0);
      if (right) cut(152, v, 8, T, 8, 0);
      s.globalCompositeOperation = 'source-over';
      if (left) cut(128, v, 8, T, 0, 0);
      if (right) cut(136, v, 8, T, 8, 0);
    }
    if (up) {
      if (left && right) { rim(0, CELL.body + CELL.cap, 8, CELL.cap, 0, -CELL.over); rim(24, CELL.body + CELL.cap, 8, CELL.cap, 8, -CELL.over); }
      else if (left || right) rim(left ? 0 : T, CELL.body + CELL.cap, T, CELL.cap, 0, -CELL.over);
      else rim(u, CELL.body, T, CELL.cap, 0, -CELL.over);
    }
    if (down) cut(u, CELL.body + CELL.cap * 2, T, 12, 0, T);
  }
  /** Snow on a roof, a wall's top or trodden earth: a little of it hangs over the edge. */
  private cap(s: Ink, c: number, r: number, x: number, y: number, roof: boolean): void {
    const { w } = this;
    const air = (X: number) => CELLS[w.get(c + X, r)] !== 1;
    const left = air(-1);
    const right = air(1);
    const slope = roof && left !== right ? (left ? 1 : -1) : 0;
    for (let i = 0; i < T; i++) {
      const k = hash(c * T + i, 29) % 100;
      const deep = 3 + (hash(Math.floor((c * T + i) / 5), 31) % 3) + (k < 18 ? 1 : 0);
      const top = slope ? (slope > 0 ? T - 1 - i : i) : roof ? -1 : -4;
      const Y = y + top - 2;
      s.fillStyle = '#ffffff'; s.fillRect(x + i, Y, 1, 1);
      s.fillStyle = '#ecf4fc'; s.fillRect(x + i, Y + 1, 1, deep - 1);
      s.fillStyle = '#c4d8ec'; s.fillRect(x + i, Y + deep, 1, 1);
      s.fillStyle = 'rgba(60,84,120,.35)'; s.fillRect(x + i, Y + deep + 1, 1, 1);
      // An icicle, where the roof ends.
      if (roof && !slope && k < 8) { s.fillStyle = '#d8ecfa'; s.fillRect(x + i, Y + deep, 1, 4); }
    }
    for (const [on, X] of [[left && slope <= 0, x - 1], [right && slope >= 0, x + T]] as const) if (on) { const Y = y + (slope ? T - 3 : roof ? -2 : -5); s.fillStyle = '#ecf4fc'; s.fillRect(X, Y, 1, 4); }
  }
  /** The neighbouring ground's share of a tile beside a joint, across or below, so that no two meet in a ruled line. */
  private joint(s: Ink, sheet: Picture, m: number, c: number, r: number, X: number, Y: number, x: number, y: number): void {
    if (!WILD[this.w.get(c + X, r + Y)]) return;
    const n = this.groundOf(c + X, r + Y);
    if (n < 0 || n === m) return;
    const sx = (n % 6) * CELL.w + mod(c, 8) * T;
    const sy = Math.floor(n / 6) * CELL.h + mod(r, 8) * T;
    const line = X ? (X > 0 ? c + 1 : c) : 5000 + (Y > 0 ? r + 1 : r);
    const side = X || Y;
    for (let j = 0; j < T; j += 2) {
      const k = Math.min(T, side * reach(line, (X ? r : c) * T + j));
      if (k <= 0) continue;
      const d = side > 0 ? T - k : 0;
      if (X) s.drawImage(sheet, sx + d, sy + j, k, 2, x + d, y + j, k, 2);
      else s.drawImage(sheet, sx + j, sy + d, 2, k, x + j, y + d, 2, k);
    }
  }
  private ladder(s: Ink, blocks: Picture, m: number, c: number, r: number, x: number, y: number): void {
    const ox = (m % 6) * CELL.w + mod(c, 8) * T;
    const oy = Math.floor(m / 6) * CELL.h + mod(r, 8) * T;
    const bar = (dx: number, dy: number, w: number, h: number) => { s.fillStyle = '#0c0a12'; s.fillRect(x + dx - 1, y + dy, w + 2, h + 1); s.drawImage(blocks, ox + 4, oy + 9, Math.min(8, w), Math.min(6, h), x + dx, y + dy, w, h); s.fillStyle = 'rgba(255,246,220,.24)'; s.fillRect(x + dx, y + dy, w, 1); s.fillStyle = 'rgba(0,0,0,.28)'; s.fillRect(x + dx, y + dy + h - 1, w, 1); };
    for (const dy of [2, 7, 12]) bar(4, dy, 8, 2);
    for (const dx of [2, 12]) { s.fillStyle = '#0c0a12'; s.fillRect(x + dx - 1, y, 4, T); s.drawImage(blocks, ox + dx - 1, oy, 2, T, x + dx, y, 2, T); s.fillStyle = 'rgba(255,246,220,.3)'; s.fillRect(x + dx, y, 1, T); }
  }
  private line(s: Ink, c: number, r: number, x: number, y: number, ash: boolean): void {
    const { w } = this;
    const on = (X: number, Y: number) => w.get(c + X, r + Y) === T_LINE || !!w.thing(c + X, r + Y, 1);
    const [d, m, l] = ash ? ['#3c3b44', '#85838c', '#c3c1c6'] : ['#4a2f16', '#b98638', '#ffe2a0'];
    const arms = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).filter(([X, Y]) => on(X, Y));
    const put = (X: number, Y: number, k: number, col: string, a: number, b: number) => { s.fillStyle = col; if (X) s.fillRect(X < 0 ? x : x + 7, y + 7 + a, 9 + k, b); else s.fillRect(x + 7 + a, Y < 0 ? y : y + 7, b, 9 + k); };
    for (const [X, Y] of arms) put(X, Y, 0, d, -1, 4);
    for (const [X, Y] of arms) { put(X, Y, 0, m, 0, 2); put(X, Y, 0, l, 0, 1); }
    s.fillStyle = d; s.fillRect(x + 5, y + 5, 6, 6);
    s.fillStyle = m; s.fillRect(x + 6, y + 6, 4, 4);
    s.fillStyle = l; s.fillRect(x + 6, y + 6, 2, 2);
  }
  private farm(s: Ink, c: number, r: number, x: number, y: number, ash: boolean): void {
    const wet = Number(this.w.thing(c, r - 1, 1)?.d?.wet ?? 0) > 0;
    const pal = ash ? ['#4a4850', '#6a6870', '#8c8a90'] : wet ? ['#1c0f0c', '#33201a', '#4a3026'] : ['#2c1810', '#5a3823', '#8a5c38'];
    s.clearRect(x, y - 3, T, 3);
    for (let i = 0; i < T; i++) { const k = (c * T + i) % 5; const top = k === 0 || k === 4 ? 2 : k === 2 ? 0 : 1; s.clearRect(x + i, y, 1, top); s.fillStyle = pal[k === 1 || k === 2 ? 2 : k === 3 ? 1 : 0]!; s.fillRect(x + i, y + top, 1, 2); s.fillStyle = pal[k === 0 || k === 4 ? 0 : 1]!; s.fillRect(x + i, y + top + 2, 1, 4 - top); }
  }
}
export const isBuiltWall = (n: number): boolean => WALL_KIND[n]! >= 2;
