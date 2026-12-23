/**
 * The East Road's bestiary (T-099, D-077): six foes and three rare bosses.
 *
 * The creatures are sculpted in scripts/art/road-foes.ts and cut here from one sheet (T-172); `drawRoadSprite` puts a
 * frame's feet on the ground, mirrored by facing, with a white silhouette over it for the hit flash.
 * The effects that are not sprites (embers, grave-lights, falling bones, ash, the bosses' bars) are drawn directly.
 */

import { ROAD_FRAMES } from '../../generated/road-foes.ts';
import { dangerBox } from './warning.ts';

type Ink = CanvasRenderingContext2D;
const OUT = '#0b0910';
const FLASH = '#f6f1e6';

interface Sprite {
  /** Its place on the sheet, and the pixel in it that stands on the ground. */
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** Its white silhouette, made the first time it is struck. */
  white: HTMLCanvasElement | null;
}
let sheet: HTMLImageElement | null = null;
export function setRoadSheet(image: HTMLImageElement): void {
  sheet = image;
}
const cache = new Map<string, Sprite>(
  Object.entries(ROAD_FRAMES).map(([key, [x, y, w, h, ox, oy]]) => [key, { x, y, w, h, ox, oy, white: null }]),
);

function spriteOf(kind: string, pose: string, f: number): Sprite | undefined {
  return cache.get(`${kind}.${pose}.${f}`);
}
function whiteOf(s: Sprite): HTMLCanvasElement {
  if (s.white) return s.white;
  const c = document.createElement('canvas');
  c.width = s.w;
  c.height = s.h;
  const g = c.getContext('2d')!;
  g.drawImage(sheet!, s.x, s.y, s.w, s.h, 0, 0, s.w, s.h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = FLASH;
  g.fillRect(0, 0, c.width, c.height);
  s.white = c;
  return c;
}

/**
 * Draws a creature's frame with its feet at screen (x, y): the painted row 0 lands on the pixel row above `y`.
 * `flip` mirrors it to face left; `flash` (s left of a hit flash) lays the white silhouette over it.
 */
export function drawRoadSprite(g: Ink, kind: string, pose: string, f: number, x: number, y: number, flip: boolean, alpha = 1, flash = 0): void {
  const s = spriteOf(kind, pose, f);
  if (!s || !sheet || alpha <= 0) return;
  const X = Math.round(x),
    Y = Math.round(y) - 1 - s.oy;
  const blit = (img: CanvasImageSource, ix: number, iy: number, a: number): void => {
    g.globalAlpha = a;
    if (flip) {
      g.save();
      g.translate(X + 1, 0);
      g.scale(-1, 1);
      g.drawImage(img, ix, iy, s.w, s.h, -s.ox, Y, s.w, s.h);
      g.restore();
    } else g.drawImage(img, ix, iy, s.w, s.h, X - s.ox, Y, s.w, s.h);
  };
  blit(sheet, s.x, s.y, alpha);
  if (flash > 0) blit(whiteOf(s), 0, 0, Math.min(1, flash * 9) * alpha);
  g.globalAlpha = 1;
}

// ── Effects drawn directly ─────────────────────────────────────────────────────

function dot(g: Ink, c: string, x: number, y: number, w = 1, h = 1): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** An effect off the road sheet (scripts/art/blows.ts), its anchor on (x, y), at most `reach` px of it. */
function effect(g: Ink, name: string, f: number, x: number, y: number, flip = false, reach = Infinity): void {
  const s = spriteOf('fx', name, f);
  if (!s || !sheet) return;
  const X = Math.round(x), Y = Math.round(y) - s.oy, w = Math.min(s.w, Math.round(reach));
  if (w < 1) return;
  if (flip) {
    g.save();
    g.translate(X, 0);
    g.scale(-1, 1);
    g.drawImage(sheet, s.x, s.y, w, s.h, -s.ox, Y, w, s.h);
    g.restore();
  } else g.drawImage(sheet, s.x, s.y, w, s.h, X - s.ox, Y, w, s.h);
}

/** A thrown coal: a black stone lit from inside, its fire streaming out behind it whichever way it flies. */
export function drawEmber(g: Ink, x: number, y: number, vx: number, vy: number, t: number): void {
  const d = (Math.round((Math.atan2(vy, vx) / (Math.PI * 2)) * 16) + 16) % 16;
  effect(g, `coal${d}`, Math.floor(t * 14) % 2, x, y);
}

/** A grave-light: a barrow-ring of green fire on the ground (warn), then one of the moor's dead going up in it (rise). */
export function drawGraveLight(g: Ink, x: number, groundY: number, rising: boolean, k: number, t: number, w: number, h: number): void {
  if (rising) return effect(g, 'grave', Math.min(4, Math.floor(k * 5)), x, groundY);
  dangerBox(g, x - w / 2, groundY - h, w, h, '#5fe09a', k);
  effect(g, 'sigil', Math.min(3, Math.floor(k * 3) + (Math.floor(t * 12) % 2)), x, groundY);
}

/** A falling bone (rain) or the ground mark where one will land (warn). */
export function drawBoneFall(g: Ink, x: number, groundY: number, y: number | null, t: number, w: number): void {
  if (y !== null) return effect(g, 'bone', 0, x, y + 1);
  void w;
  effect(g, 'bonemark', Math.floor(t * 12) % 3, x, groundY);
}

/** Ash heaving where the wyrm swims beneath; `warn` splits it and lights it from under before a breach. */
export function drawAshMound(g: Ink, x: number, groundY: number, t: number, warn: boolean): void {
  effect(g, warn ? 'heave' : 'mound', Math.floor(t * (warn ? 16 : 6)) % 4, x, groundY);
}

/** The wyrm's fire: out of its gullet and as far as `reach`. */
export function drawBreath(g: Ink, x: number, y: number, dir: number, reach: number, t: number): void {
  effect(g, 'breath', Math.floor(t * 16) % 4, x, y, dir < 0, reach + 6);
}

// A 3 × 5 pixel font for the bosses' names (only the letters they use, and a space).
const GLYPHS: Record<string, string> = {
  A: '010101111101101',
  B: '110101110101110',
  C: '011100100100011',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  G: '011100101101011',
  H: '101101111101101',
  I: '111010010010111',
  K: '101101110101101',
  L: '100100100100111',
  M: '101111111101101',
  N: '111101101101101',
  O: '010101101101010',
  P: '110101110100100',
  Q: '010101101110011',
  R: '110101110101101',
  S: '011100010001110',
  T: '111010010010010',
  U: '101101101101111',
  V: '101101101101010',
  W: '101101111111101',
  Y: '101101010010010',
  ' ': '000000000000000',
};

/** Width in pixels of `text` in the 3 × 5 font. */
export function textWidth(text: string): number {
  return Math.max(0, text.length * 4 - 1);
}

export function drawTinyText(g: Ink, text: string, x: number, y: number, color: string): void {
  let cx = Math.round(x);
  for (const ch of text) {
    const gl = GLYPHS[ch] ?? GLYPHS[' '];
    for (let i = 0; i < 15; i++) {
      if (gl[i] !== '1') continue;
      dot(g, OUT, cx + (i % 3), y + Math.floor(i / 3) + 1, 1, 1);
    }
    for (let i = 0; i < 15; i++) if (gl[i] === '1') dot(g, color, cx + (i % 3), y + Math.floor(i / 3), 1, 1);
    cx += 4;
  }
}

/** A boss's own bar over its head: its name, and a bar that burns ember-red, then crimson in its second phase. */
export function drawBossBar(g: Ink, cx: number, top: number, frac: number, name: string, phase2: boolean): void {
  const w = 60;
  const x = Math.round(cx - w / 2),
    y = Math.round(top);
  const tw = textWidth(name);
  drawTinyText(g, name, Math.round(cx - tw / 2), y - 7, phase2 ? '#f6b462' : '#e8dcc0');
  dot(g, OUT, x - 1, y - 1, w + 2, 5);
  dot(g, '#2a1a1a', x, y, w, 3);
  const fw = Math.max(0, Math.round(w * Math.max(0, Math.min(1, frac))));
  dot(g, phase2 ? '#8c1f22' : '#9c3c1e', x, y, fw, 3);
  dot(g, phase2 ? '#d8454a' : '#e0742e', x, y, fw, 1);
  dot(g, '#e8dcc0', x + Math.round(w / 2), y - 1, 1, 1);
}
