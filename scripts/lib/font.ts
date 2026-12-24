/**
 * Turns pixel letters into a font file (T-174): every glyph is a set of cells, its outline is walked cell edge by cell
 * edge, and the tables of a TrueType font are packed as WOFF2 (Brotli comes with Node). The letters are the project's
 * own drawings (scripts/art/typeface.ts), so nothing is fetched and nothing needs a licence of somebody else's.
 */
import { brotliCompressSync, constants } from 'node:zlib';

/** A letter: its cells as rows of text, the row its first line sits on (0 is the top of the em), and its advance. */
export interface Letter { code: number; rows: readonly string[]; top: number; advance: number; left?: number }
export interface FontSpec {
  family: string; style: string; copyright: string; version: string;
  /** Cells to the em, and the row the baseline lies under. */
  em: number; baseline: number;
  /** Cells above and below the baseline that a line keeps free. */
  ascent: number; descent: number; capHeight: number; xHeight: number; weight: number;
  letters: readonly Letter[];
  /** Pairs moved closer (negative) or apart, in cells. */
  kern?: ReadonlyArray<readonly [number, number, number]>;
}

type Point = [number, number];
const UNIT = 64;

/** Walks the edges between filled and empty cells: outer edges clockwise, holes the other way (y grows upwards here). */
export function outline(filled: (x: number, y: number) => boolean, w: number, h: number): Point[][] {
  // Every edge goes from its start to its end with the filled cell on its right.
  const from = new Map<string, Point[]>(), key = (p: Point): string => `${p[0]},${p[1]}`;
  const edge = (a: Point, b: Point): void => { const k = key(a); (from.get(k) ?? from.set(k, []).get(k)!).push(b); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!filled(x, y)) continue;
    if (!filled(x, y - 1)) edge([x, y], [x + 1, y]);
    if (!filled(x + 1, y)) edge([x + 1, y], [x + 1, y + 1]);
    if (!filled(x, y + 1)) edge([x + 1, y + 1], [x, y + 1]);
    if (!filled(x - 1, y)) edge([x, y + 1], [x, y]);
  }
  const loops: Point[][] = [];
  for (const [k] of from) {
    while (from.get(k)?.length) {
      const start = k.split(',').map(Number) as Point, loop: Point[] = [];
      let at = start, dir: Point = [0, 0];
      do {
        const next = from.get(key(at))!;
        // Where two cells touch at a corner, turn right: each keeps its own outline.
        let pick = 0;
        if (next.length > 1) pick = Math.max(0, next.findIndex((n) => (n[0] - at[0]) === -dir[1] && (n[1] - at[1]) === dir[0]));
        const to = next.splice(pick, 1)[0]!, d: Point = [to[0] - at[0], to[1] - at[1]];
        if (d[0] !== dir[0] || d[1] !== dir[1]) loop.push(at);
        dir = d; at = to;
      } while (at[0] !== start[0] || at[1] !== start[1]);
      // The first corner may lie on a straight run.
      const [a, b, z] = [loop[0]!, loop[1]!, loop[loop.length - 1]!];
      if ((a[0] === b[0] && a[0] === z[0]) || (a[1] === b[1] && a[1] === z[1])) loop.shift();
      loops.push(loop);
    }
  }
  return loops;
}

class Bytes {
  readonly out: number[] = [];
  u8(v: number): this { this.out.push(v & 255); return this; }
  u16(v: number): this { return this.u8(v >> 8).u8(v); }
  u32(v: number): this { return this.u16(v >>> 16).u16(v & 65535); }
  raw(b: ArrayLike<number>): this { for (let i = 0; i < b.length; i++) this.out.push(b[i]!); return this; }
  tag(s: string): this { return this.raw(Buffer.from(s, 'latin1')); }
  pad(): this { while (this.out.length % 4) this.out.push(0); return this; }
}

interface Glyph { bytes: number[]; advance: number; lsb: number; box: [number, number, number, number]; points: number; contours: number }

function glyph(l: Letter, baseline: number): Glyph {
  const w = Math.max(1, ...l.rows.map((r) => r.length)), h = l.rows.length, left = l.left ?? 0;
  const loops = outline((x, y) => l.rows[y]?.[x] === '#', w, h)
    .map((loop) => loop.map(([x, y]): Point => [(x + left) * UNIT, (baseline - l.top - y) * UNIT]));
  const all = loops.flat(), advance = l.advance * UNIT;
  if (!all.length) return { bytes: [], advance, lsb: 0, box: [0, 0, 0, 0], points: 0, contours: 0 };
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const box: Glyph['box'] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const b = new Bytes().u16(loops.length);
  for (const v of box) b.u16(v);
  let end = -1;
  for (const loop of loops) b.u16((end += loop.length));
  b.u16(0);
  // Every point is a corner on the curve, its steps written as plain words.
  for (let i = 0; i < all.length; i++) b.u8(1);
  let px = 0, py = 0;
  for (const [x] of all) { b.u16(x - px); px = x; }
  for (const [, y] of all) { b.u16(y - py); py = y; }
  return { bytes: b.pad().out, advance, lsb: box[0], box, points: all.length, contours: loops.length };
}

function cmap(codes: readonly number[]): number[] {
  // Format 4: one segment for every run of neighbouring codes.
  const segs: Array<[number, number, number]> = [];
  codes.forEach((c, i) => { const last = segs[segs.length - 1]; if (last && last[1] === c - 1) last[1] = c; else segs.push([c, c, i + 1]); });
  segs.push([0xffff, 0xffff, 0]);
  const n = segs.length, pow = 2 ** Math.floor(Math.log2(n)), t = new Bytes();
  t.u16(4).u16(16 + n * 8).u16(0).u16(n * 2).u16(pow * 2).u16(Math.log2(pow)).u16((n - pow) * 2);
  for (const s of segs) t.u16(s[1]);
  t.u16(0);
  for (const s of segs) t.u16(s[0]);
  for (const s of segs) t.u16(s[0] === 0xffff ? 1 : s[2] - s[0]);
  for (let i = 0; i < n; i++) t.u16(0);
  return new Bytes().u16(0).u16(1).u16(3).u16(1).u32(12).raw(t.out).pad().out;
}

function names(f: FontSpec): number[] {
  const rows: Array<[number, string]> = [[0, f.copyright], [1, f.family], [2, f.style], [3, `${f.family} ${f.version}`], [4, f.family], [5, `Version ${f.version}`], [6, f.family.replace(/\s/g, '') + '-' + f.style]];
  const head = new Bytes().u16(0).u16(rows.length).u16(6 + rows.length * 12), text = new Bytes();
  for (const [id, s] of rows) {
    head.u16(3).u16(1).u16(0x409).u16(id).u16(s.length * 2).u16(text.out.length);
    for (const c of s) text.u16(c.charCodeAt(0));
  }
  return head.raw(text.out).pad().out;
}

/** The tables of the font, by tag. */
export function tables(f: FontSpec): Map<string, number[]> {
  const letters = [...f.letters].sort((a, b) => a.code - b.code);
  const box = ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######'];
  const glyphs = [glyph({ code: 0, rows: box, top: f.baseline - 8, advance: 8 }, f.baseline), ...letters.map((l) => glyph(l, f.baseline))];
  const em = f.em * UNIT, asc = f.ascent * UNIT, desc = f.descent * UNIT;
  const min = (k: 0 | 1): number => Math.min(...glyphs.map((g) => g.box[k])), max = (k: 2 | 3): number => Math.max(...glyphs.map((g) => g.box[k]));
  const glyf = new Bytes(), loca = new Bytes(), hmtx = new Bytes();
  for (const g of glyphs) { loca.u32(glyf.out.length); glyf.raw(g.bytes); hmtx.u16(g.advance).u16(g.lsb); }
  loca.u32(glyf.out.length);
  const out = new Map<string, number[]>();
  out.set('OS/2', new Bytes().u16(4).u16(Math.round(glyphs.reduce((s, g) => s + g.advance, 0) / glyphs.length)).u16(f.weight).u16(5).u16(0)
    .u16(em / 2).u16(em / 2).u16(0).u16(em / 8).u16(em / 2).u16(em / 2).u16(0).u16(em / 3).u16(UNIT).u16(f.xHeight * UNIT / 2 | 0).u16(0)
    .raw([2, 0, 8, 3, 0, 0, 0, 0, 0, 0]).u32(3).u32(0).u32(0).u32(0).tag('FEIL').u16(f.weight >= 700 ? 32 : 64)
    .u16(letters[0]!.code).u16(letters[letters.length - 1]!.code).u16(asc).u16(-desc).u16(0).u16(asc).u16(desc).u32(1).u32(0)
    .u16(f.xHeight * UNIT).u16(f.capHeight * UNIT).u16(0).u16(32).u16(1).pad().out);
  out.set('cmap', cmap(letters.map((l) => l.code)));
  out.set('glyf', glyf.out);
  // The same date always, so the file only changes with the letters.
  out.set('head', new Bytes().u32(0x10000).u32(0x10000).u32(0).u32(0x5f0f3cf5).u16(3).u16(em).u32(0).u32(3_849_984_000).u32(0).u32(3_849_984_000)
    .u16(min(0)).u16(min(1)).u16(max(2)).u16(max(3)).u16(0).u16(8).u16(2).u16(1).u16(0).pad().out);
  out.set('hhea', new Bytes().u32(0x10000).u16(asc).u16(-desc).u16(0).u16(Math.max(...glyphs.map((g) => g.advance))).u16(min(0)).u16(0).u16(max(2))
    .u16(1).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(glyphs.length).out);
  out.set('hmtx', hmtx.out);
  if (f.kern?.length) {
    const at = new Map(letters.map((l, i) => [l.code, i + 1]));
    const pairs = f.kern.filter(([a, b]) => at.has(a) && at.has(b)).map(([a, b, v]) => [at.get(a)!, at.get(b)!, v] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const n = pairs.length, pow = 2 ** Math.floor(Math.log2(n)), t = new Bytes().u16(0).u16(1).u16(0).u16(14 + n * 6).u16(1).u16(n).u16(pow * 6).u16(Math.log2(pow)).u16((n - pow) * 6);
    for (const [a, b, v] of pairs) t.u16(a).u16(b).u16(v * UNIT);
    out.set('kern', t.pad().out);
  }
  out.set('loca', loca.out);
  out.set('maxp', new Bytes().u32(0x10000).u16(glyphs.length).u16(Math.max(...glyphs.map((g) => g.points))).u16(Math.max(...glyphs.map((g) => g.contours)))
    .u16(0).u16(0).u16(1).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).out);
  out.set('name', names(f));
  out.set('post', new Bytes().u32(0x30000).u32(0).u16(-UNIT).u16(UNIT).u32(0).u32(0).u32(0).u32(0).u32(0).out);
  return out;
}

const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern'];

function base128(v: number): number[] {
  const out = [v & 127];
  while ((v = Math.floor(v / 128)) > 0) out.unshift((v & 127) | 128);
  return out;
}

/** The font as a WOFF2 file: its tables unchanged (no glyf transform), one Brotli stream after the directory. */
export function woff2(f: FontSpec): Buffer {
  const list = [...tables(f)].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const dir = new Bytes(), body = new Bytes();
  for (const [tag, data] of list) {
    // For glyf and loca, version 3 says the table is as it was; for the others, version 0 does.
    dir.u8(KNOWN.indexOf(tag) | (tag === 'glyf' || tag === 'loca' ? 0xc0 : 0)).raw(base128(data.length));
    body.raw(data);
  }
  const raw = Buffer.from(body.out);
  const packed = brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_FONT, [constants.BROTLI_PARAM_SIZE_HINT]: raw.length } });
  const sfnt = 12 + list.length * 16 + list.reduce((s, [, d]) => s + Math.ceil(d.length / 4) * 4, 0);
  const head = 48 + dir.out.length, length = Math.ceil((head + packed.length) / 4) * 4;
  return Buffer.from(new Bytes().tag('wOF2').u32(0x10000).u32(length).u16(list.length).u16(0).u32(sfnt).u32(packed.length)
    .u16(1).u16(0).u32(0).u32(0).u32(0).u32(0).u32(0).raw(dir.out).raw(packed).pad().out);
}
