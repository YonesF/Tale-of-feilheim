/**
 * The player's terrain edits in a save (T-056, D-049): per area and per chunk of CHUNK × CHUNK tiles, only the
 * tiles that differ from the area as it was built, run-length encoded against those original tiles.
 *
 * A chunk's edits read `${hash}|${runs}`:
 * - `hash` is 8 hex digits of FNV-1a over the chunk's ORIGINAL tiles, so edits made on a chunk that has since been
 *   repainted (a later version of the world) are recognised and skipped, never applied to the wrong ground;
 * - `runs` is `;`-joined segments `${skip},${count}${ch}` over the chunk's tiles in row order: skip that many
 *   unchanged tiles, then `count` tiles that are now `ch`. A tile set back to what it was is not stored.
 *
 * Applying is all or nothing per chunk, and every change is checked by the caller's rule (only ground the pick may
 * break, only tiles an item may place), so a hand-edited or stale save can never open ward stone.
 * Pure and Node-safe.
 */
import { CHUNK, chunkCols, chunkRows, chunkTiles } from './chunks.ts';

/** FNV-1a over the chunk's tiles in row order, as 8 hex digits. */
export function chunkHash(tiles: readonly string[], cols: number, rows: number, cx: number, cy: number): string {
  const { c0, r0, c1, r1 } = chunkTiles(cx, cy, cols, rows);
  let h = 0x811c9dc5;
  for (let r = r0; r < r1; r++)
    for (let c = c0; c < c1; c++) {
      h ^= tiles[r].charCodeAt(c);
      h = Math.imul(h, 0x01000193);
    }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** The chunk key a save files tile (c, r) under. */
export function chunkKey(c: number, r: number): string {
  return `${Math.floor(c / CHUNK)},${Math.floor(r / CHUNK)}`;
}

/** The chunk's edits as a string, or null when it is as it was built. */
export function encodeChunk(orig: readonly string[], cur: readonly string[], cols: number, rows: number, cx: number, cy: number): string | null {
  const { c0, r0, c1, r1 } = chunkTiles(cx, cy, cols, rows);
  const runs: string[] = [];
  let skip = 0;
  let ch = '';
  let count = 0;
  const close = () => {
    if (count > 0) runs.push(`${skip},${count}${ch}`);
    skip = 0;
    count = 0;
    ch = '';
  };
  for (let r = r0; r < r1; r++)
    for (let c = c0; c < c1; c++) {
      const now = cur[r][c];
      if (now === orig[r][c]) {
        if (count > 0) close();
        skip++;
      } else if (count > 0 && now === ch) count++;
      else {
        if (count > 0) close();
        ch = now;
        count = 1;
      }
    }
  if (count > 0) close();
  return runs.length ? `${chunkHash(orig, cols, rows, cx, cy)}|${runs.join(';')}` : null;
}

/** Whether a saved change of a tile from `was` to `now` may be applied (the caller's rules: diggable ground, placeable tiles). */
export type EditRule = (was: string, now: string) => boolean;

/**
 * Applies one chunk's saved edits to `tiles` (the area's live rows), checked against `orig`. Returns false, changing
 * nothing, when the chunk is out of the area, its hash no longer matches, the runs do not parse or overrun the chunk,
 * or any change breaks `rule`.
 */
export function applyChunk(tiles: string[], orig: readonly string[], cols: number, rows: number, key: string, s: string, rule: EditRule): boolean {
  const m = /^(\d+),(\d+)$/.exec(key);
  if (!m) return false;
  const cx = Number(m[1]);
  const cy = Number(m[2]);
  if (cx >= chunkCols(cols) || cy >= chunkRows(rows)) return false;
  const bar = s.indexOf('|');
  if (bar !== 8 || s.slice(0, 8) !== chunkHash(orig, cols, rows, cx, cy)) return false;
  const { c0, r0, c1, r1 } = chunkTiles(cx, cy, cols, rows);
  const w = c1 - c0;
  const size = w * (r1 - r0);
  const changes: Array<[number, string]> = [];
  let i = 0;
  for (const seg of s.slice(9).split(';')) {
    const sm = /^(\d+),(\d+)(.)$/su.exec(seg);
    if (!sm) return false;
    const count = Number(sm[2]);
    if (count < 1) return false;
    i += Number(sm[1]);
    for (let k = 0; k < count; k++, i++) {
      if (i >= size) return false;
      const c = c0 + (i % w);
      const r = r0 + Math.floor(i / w);
      if (!rule(orig[r][c], sm[3])) return false;
      changes.push([i, sm[3]]);
    }
  }
  // Group the changes by row, so each row string is rebuilt once.
  const byRow = new Map<number, Array<[number, string]>>();
  for (const [j, ch] of changes) {
    const r = r0 + Math.floor(j / w);
    let list = byRow.get(r);
    if (!list) byRow.set(r, (list = []));
    list.push([c0 + (j % w), ch]);
  }
  for (const [r, list] of byRow) {
    const row = tiles[r].split('');
    for (const [c, ch] of list) row[c] = ch;
    tiles[r] = row.join('');
  }
  return true;
}

/** Applies every chunk of an area's saved edits; returns the keys applied and those skipped. */
export function applyEdits(
  tiles: string[],
  orig: readonly string[],
  cols: number,
  rows: number,
  chunks: Readonly<Record<string, string>>,
  rule: EditRule,
): { applied: string[]; skipped: string[] } {
  const applied: string[] = [];
  const skipped: string[] = [];
  for (const [key, s] of Object.entries(chunks)) (applyChunk(tiles, orig, cols, rows, key, s, rule) ? applied : skipped).push(key);
  return { applied, skipped };
}
