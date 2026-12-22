// The banes' PixelFX animations (T-165), rendered frame by frame on PixelFX core, trimmed, checked and packed into one
// sheet. scripts/bake-banes.mjs writes the sheet; scripts/preview-bane.mjs uses the same frames to show a bane at work.
//
// An animation, as scripts/banes/<kind>.mjs exports them in ANIMS, is a PixelFX effect module spread flat:
//   { id: '<kind>.<name>', size: [w, h], origin: [x, y], fps, frames, loop?, light?, seed?, opts?,
//     draw(p, t, o) and drawBack(p, t, o) for a pure effect, or create(o) => { update(dt), draw(p), drawBack?(p) } }
// Frame f is the effect at t = f / fps (a loop's frames span exactly one turn of it). The pivot, `origin`, is where the
// bane's look() places it in the world.
import { createFrame, createFx, composite } from '../../../pixelfx/src/core/index.js';
import { Pixmap } from './pixmap.ts';

/** Room drawn around each canvas, to catch what is painted outside it. */
const M = 24;

/** Renders an animation: each frame as its canvas, with how much was painted outside it, and the time it took. */
export function renderAnim(anim) {
  const [w, h] = anim.size;
  const D = anim.frames / anim.fps;
  const mod = {
    meta: { name: anim.id, size: anim.size, origin: anim.origin, duration: D, fps: anim.fps, loop: Boolean(anim.loop), options: anim.options ?? {} },
    draw: anim.draw, drawBack: anim.drawBack, create: anim.create,
  };
  const fx = createFx(mod, { x: anim.origin[0] + M, y: anim.origin[1] + M, light: anim.light ?? 0.5, seed: anim.seed ?? 1, ...(anim.opts ?? {}) });
  const out = [];
  const t0 = performance.now();
  for (let f = 0; f < anim.frames; f++) {
    if (f) fx.update(1 / anim.fps);
    const frame = createFrame(w + 2 * M, h + 2 * M);
    fx.draw(frame);
    const all = new Uint8Array((w + 2 * M) * (h + 2 * M) * 4);
    composite(frame, all);
    const cell = new Pixmap(w, h);
    let outside = 0;
    for (let y = 0; y < h + 2 * M; y++)
      for (let x = 0; x < w + 2 * M; x++) {
        const i = (y * (w + 2 * M) + x) * 4;
        if (!all[i + 3]) continue;
        const cx = x - M, cy = y - M;
        if (cx < 0 || cy < 0 || cx >= w || cy >= h) {
          outside++;
          continue;
        }
        cell.data.set(all.subarray(i, i + 4), (cy * w + cx) * 4);
      }
    out.push({ cell, outside });
  }
  return { frames: out, ms: (performance.now() - t0) / anim.frames };
}

/** The box round what a canvas shows, or null if it is empty. */
export function bounds(cell) {
  let x0 = cell.w, y0 = cell.h, x1 = -1, y1 = -1;
  for (let y = 0; y < cell.h; y++)
    for (let x = 0; x < cell.w; x++)
      if (cell.data[(y * cell.w + x) * 4 + 3]) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Every animation of these modules, rendered and checked. Returns { anims: [{ anim, frames, ms }], warnings }.
 * Warnings: painted outside the canvas, not the same twice (chance not from o.seed), slow to render, canvases over
 * 128 x 128, more than 64 frames for one boss, an empty animation, two animations of one name.
 */
export function renderAll(modules) {
  const anims = [];
  const warnings = [];
  const seen = new Set();
  for (const { kind, ANIMS } of modules) {
    let count = 0;
    for (const anim of ANIMS) {
      const where = `${kind}: ${anim.id}`;
      if (seen.has(anim.id)) warnings.push(`${where}: a second animation of this name`);
      seen.add(anim.id);
      if (!anim.id.startsWith(`${kind}.`)) warnings.push(`${where}: its name should begin "${kind}."`);
      const r = renderAnim(anim);
      const again = renderAnim(anim);
      if (!r.frames.every((f, i) => same(f.cell.data, again.frames[i].cell.data))) warnings.push(`${where}: not the same twice: take chance only from o.seed (Rng), never Math.random`);
      const outside = r.frames.reduce((n, f) => n + f.outside, 0);
      if (outside) warnings.push(`${where}: ${outside} px painted outside its ${anim.size.join(' x ')} canvas`);
      if (r.ms > 6) warnings.push(`${where}: ${r.ms.toFixed(1)} ms a frame to render`);
      if (anim.size[0] > 128 || anim.size[1] > 128) warnings.push(`${where}: a ${anim.size.join(' x ')} canvas, over 128 x 128`);
      if (r.frames.every((f) => !bounds(f.cell))) warnings.push(`${where}: every frame is empty`);
      count += anim.frames;
      anims.push({ kind, anim, frames: r.frames.map((f) => f.cell), ms: r.ms });
    }
    if (count > 64) warnings.push(`${kind}: ${count} frames in all, over 64`);
  }
  return { anims, warnings };
}

/**
 * Packs rendered animations into one sheet: each frame trimmed to what it shows, the same picture stored once, shelves
 * of the tallest first. Pixel (0, 0) is left empty for the frames that show nothing. Returns { sheet, index }, the index
 * as world/bane-sheet.ts wants it: id -> { fps, loop, frames: [sx, sy, w, h, ox, oy] }.
 */
export function pack(anims, width = 1024) {
  const pieces = [];
  const index = {};
  const byPicture = new Map();
  for (const { anim, frames } of anims) {
    const list = [];
    for (const cell of frames) {
      const b = bounds(cell);
      if (!b) {
        list.push({ empty: true });
        continue;
      }
      const cut = new Pixmap(b.w, b.h);
      for (let y = 0; y < b.h; y++) cut.data.set(cell.data.subarray(((b.y + y) * cell.w + b.x) * 4, ((b.y + y) * cell.w + b.x + b.w) * 4), y * b.w * 4);
      const key = `${b.w}x${b.h}:${Buffer.from(cut.data).toString('base64')}`;
      let piece = byPicture.get(key);
      if (!piece) {
        piece = { cut, x: 0, y: 0 };
        byPicture.set(key, piece);
        pieces.push(piece);
      }
      list.push({ piece, ox: anim.origin[0] - b.x, oy: anim.origin[1] - b.y });
    }
    index[anim.id] = { anim, list };
  }
  // Shelves, the tallest first, a pixel apart; the first shelf begins after the empty corner.
  const order = [...pieces].sort((a, b) => b.cut.h - a.cut.h || b.cut.w - a.cut.w);
  let x = 2, y = 0, row = 2;
  for (const p of order) {
    if (x + p.cut.w > width) {
      x = 0;
      y += row + 1;
      row = 0;
    }
    p.x = x;
    p.y = y;
    x += p.cut.w + 1;
    row = Math.max(row, p.cut.h);
  }
  const sheet = new Pixmap(width, Math.max(2, y + row));
  for (const p of pieces)
    for (let yy = 0; yy < p.cut.h; yy++) sheet.data.set(p.cut.data.subarray(yy * p.cut.w * 4, (yy + 1) * p.cut.w * 4), ((p.y + yy) * width + p.x) * 4);
  const out = {};
  for (const [id, { anim, list }] of Object.entries(index))
    out[id] = { fps: anim.fps, loop: Boolean(anim.loop), frames: list.map((e) => (e.empty ? [0, 0, 1, 1, 0, 0] : [e.piece.x, e.piece.y, e.piece.cut.w, e.piece.cut.h, e.ox, e.oy])) };
  return { sheet, index: out };
}

/** world/bane-sheet.ts from a packed index. */
export function sheetSource(index) {
  const lines = Object.entries(index)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, a]) => `  '${id}': { fps: ${a.fps}, loop: ${a.loop}, frames: [${a.frames.map((f) => `[${f.join(', ')}]`).join(', ')}] },`);
  return `// Written by scripts/bake-banes.mjs from scripts/banes/*.mjs (T-165), with world/banes.png. Do not edit: change the
// effects and bake again.

/** An animation of world/banes.png: frames a second, whether it loops, and each frame as [sx, sy, w, h, ox, oy]: where it lies in the sheet, and where its pivot falls inside it. */
export interface BaneAnim {
  fps: number;
  loop: boolean;
  frames: readonly (readonly [number, number, number, number, number, number])[];
}

export const BANE_SHEET: Readonly<Record<string, BaneAnim>> = {
${lines.join('\n')}
};
`;
}
