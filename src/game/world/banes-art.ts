/**
 * The banes' pictures (T-165): PixelFX animations baked into world/banes.png by scripts/bake-banes.mjs, drawn where each
 * bane's look() says. Under the wanderer in the arts' own pass, and over them for what a bane marks `front`.
 *
 * Should the sheet or an animation be missing, the bane is never unseen while it can hurt: its warning outlines where it
 * will strike, and what strikes is filled in its boss's colour.
 */
import type { Arsenal, Shot } from '../combat/arts.ts';
import type { Glyph } from '../combat/bane.ts';
import { BANE_BY_ID } from '../combat/banes/index.ts';
import { BANE_SHEET, type BaneAnim } from './bane-sheet.ts';

type Ink = CanvasRenderingContext2D;
let sheet: CanvasImageSource | null = null;

/** The sheet, once loaded with the game's other art (index.ts). */
export function setBaneSheet(image: CanvasImageSource): void {
  sheet = image;
}

/** The frame a glyph asks of an animation: round again if it loops, its last if not. */
export function frameOf(an: BaneAnim, f: number): readonly [number, number, number, number, number, number] {
  const n = an.frames.length;
  const i = an.loop ? ((Math.floor(f) % n) + n) % n : Math.max(0, Math.min(n - 1, Math.floor(f)));
  return an.frames[i]!;
}

function glyph(g: Ink, gl: Glyph, camX: number, camY: number): boolean {
  const an = BANE_SHEET[gl.anim];
  if (!an || !sheet || !an.frames.length) return false;
  const [sx, sy, w, h, ox, oy] = frameOf(an, gl.f);
  const x = Math.round(gl.x - camX);
  const y = Math.round(gl.y - camY);
  g.globalAlpha = Math.max(0, Math.min(1, gl.alpha ?? 1));
  if (gl.flip) {
    g.save();
    g.translate(x, y);
    g.scale(-1, 1);
    g.drawImage(sheet, sx, sy, w, h, -ox, -oy, w, h);
    g.restore();
  } else g.drawImage(sheet, sx, sy, w, h, x - ox, y - oy, w, h);
  return true;
}

/** Where a bane will hurt, or hurts now, drawn plainly: only when its pictures cannot be. */
function plain(g: Ink, s: Shot, color: string, camX: number, camY: number): void {
  const b = BANE_BY_ID[s.art];
  if (!b) return;
  g.fillStyle = color;
  if (s.age < 0) {
    g.globalAlpha = 0.45;
    for (let a = 0.05; a < s.life; a += 0.25) for (const h of b.hurt(s, a)) g.fillRect(Math.round(h.x - camX), Math.round(h.y + h.h - camY - 2), Math.round(h.w), 2);
  } else {
    g.globalAlpha = 0.8;
    for (const h of b.hurt(s, s.age)) g.fillRect(Math.round(h.x - camX), Math.round(h.y - camY), Math.round(h.w), Math.round(h.h));
  }
  g.globalAlpha = 1;
}

/** One shot of a bane: what lies under the wanderer, or (`front`) what goes over them. */
export function drawBane(g: Ink, s: Shot, color: string, camX: number, camY: number, t: number, front: boolean): void {
  const b = BANE_BY_ID[s.art];
  if (!b) return;
  let missing = false;
  for (const gl of b.look(s, s.age, t)) if (Boolean(gl.front) === front && !glyph(g, gl, camX, camY)) missing = true;
  g.globalAlpha = 1;
  if (missing && !front) plain(g, s, color, camX, camY);
}

/** What of a boss's banes goes over the wanderer (game.ts draws it after them). */
export function drawBanesFront(g: Ink, arms: Arsenal, camX: number, camY: number, t: number): void {
  for (const s of arms.shots) if (s.m === 'bane') drawBane(g, s, arms.kit.color, camX, camY, t, true);
}

/** Lights for a dark place: its own, or the middle of what hurts. */
export function lightBane(s: Shot, out: [number, number, number, number][]): void {
  const b = BANE_BY_ID[s.art];
  if (!b) return;
  if (b.light) {
    for (const l of b.light(s, s.age)) out.push(l);
    return;
  }
  if (s.age < 0) return;
  for (const h of b.hurt(s, s.age).slice(0, 4)) out.push([h.x + h.w / 2, h.y + h.h / 2, 34, 0.55]);
}
