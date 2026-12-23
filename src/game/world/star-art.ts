/**
 * Draws Stjernheim: the sky behind it, its stone, its furniture, its wardens and everything they throw. Every warning
 * is drawn from the same `zones()` the blow is tested against, so what lights up is exactly what will hurt.
 * Pure canvas work from sheets painted by scripts/art/stjernheim*.ts and baked by scripts/bake-stjernheim-fx.mjs.
 */
import type { Renderer } from '../engine/core.ts';
import type { Star } from '../combat/stars.ts';
import { into, through } from '../combat/keys.ts';
import type { Sorenna } from '../combat/sorenna.ts';
import type { Skyworks } from '../systems/skyworks.ts';
import type { Lighting } from '../engine/light.ts';
import type { Box } from '../combat/types.ts';
import type { AreaDef } from './types.ts';
import { STAR_FX, STAR_FX_ROWS, type StarFxId } from '../data/star-fx.ts';
import { SORENNA, STARS } from '../data/stjernheim.ts';
import { SCENERY } from '../../generated/scenery.ts';
import { layMass, layStone, type ScenerySheets } from './scenery.ts';
import { DEEP_ROW, DOME, styleAt, WELLS } from './stjernheim.ts';
import { dangerBox, dangerRing } from './warning.ts';
import { drawBeam } from './beam.ts';

type Ink = CanvasRenderingContext2D;
export interface StarSheets {
  tiles: HTMLImageElement;
  sky: HTMLImageElement;
  props: HTMLImageElement;
  foes: HTMLImageElement;
  sorenna: HTMLImageElement;
  fx: HTMLImageElement;
}
let art: StarSheets | null = null;
/** Hands over the decoded sheets once, when the game loads; nothing draws before that. */
export function setStarArt(sheets: StarSheets): void {
  art = sheets;
  chunks.clear();
  whites.clear();
}

const T = 16;
const CYAN = '#6fe3ff';
const GOLD = '#ffd27a';
const ROSE = '#ff8fc7';
const PALE = '#fff4d0';
const VIOLET = '#b79bff';

// ── Pieces ───────────────────────────────────────────────────────────────

/** One frame of a baked effect, its anchor on (x, y). `t` is seconds into it; a one-shot that is over draws nothing. */
export function drawFx(g: Ink, id: StarFxId, x: number, y: number, t: number, flip = false, alpha = 1): void {
  if (!art || alpha <= 0) return;
  const f = STAR_FX[id];
  let n = Math.floor(Math.max(0, t) * f.fps);
  if (f.loop) n %= f.frames;
  else if (n >= f.frames) return;
  g.globalAlpha = Math.min(1, alpha);
  if (flip) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(-1, 1);
    g.drawImage(art.fx, n * f.w, STAR_FX_ROWS[id], f.w, f.h, -f.ox, -f.oy, f.w, f.h);
    g.restore();
  } else g.drawImage(art.fx, n * f.w, STAR_FX_ROWS[id], f.w, f.h, Math.round(x) - f.ox, Math.round(y) - f.oy, f.w, f.h);
  g.globalAlpha = 1;
}

function bar(g: Ink, c: string, x: number, y: number, w: number, h: number, a = 1): void {
  g.globalAlpha = a;
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  g.globalAlpha = 1;
}

/** A dotted line of light that fills from its start as `k` goes from 0 to 1. */
function dots(g: Ink, x0: number, y0: number, x1: number, y1: number, c: string, k: number, size = 1, gap = 5): void {
  const len = Math.hypot(x1 - x0, y1 - y0);
  for (let d = 0; d <= len; d += gap) {
    const u = len ? d / len : 0;
    bar(g, u <= k ? '#ffffff' : c, x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, size, size, u <= k ? 1 : 0.6);
  }
}

/** Warns a box: a faint fill that rises to full, with lit corners. */
function warnBox(g: Ink, b: Box, camX: number, camY: number, c: string, k: number): void {
  dangerBox(g, b.x - camX, b.y - camY, b.w, b.h, c, k);
}
const warnDisc = dangerRing;

/** Starlight along a line. */
const beam = (g: Ink, x0: number, y0: number, x1: number, y1: number, w: number, a: number, c: string, t = 0): void => drawBeam(g, x0, y0, x1, y1, w, a, [c, '#c8f8ff', '#ffffff'], t);

const whites = new Map<HTMLImageElement, HTMLCanvasElement>();
/** The same sheet in plain white, for the frame a blow lands. */
function whiteOf(sheet: HTMLImageElement): HTMLCanvasElement {
  let c = whites.get(sheet);
  if (!c) {
    c = document.createElement('canvas');
    c.width = sheet.width;
    c.height = sheet.height;
    const g = c.getContext('2d')!;
    g.drawImage(sheet, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    whites.set(sheet, c);
  }
  return c;
}

/** The painters' cells (`scripts/art/stjernheim-foes.ts`, `sorenna.ts`): width, height and the row the feet stand on. */
const WARDEN = [80, 80, 72] as const;
const QUEEN = [128, 112, 104] as const;
function cell(g: Ink, sheet: HTMLImageElement, [w, h, feet]: readonly [number, number, number], col: number, row: number, x: number, y: number, flip: boolean, alpha: number, flash: number): void {
  if (alpha <= 0) return;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  if (flip) g.scale(-1, 1);
  g.globalAlpha = alpha;
  g.drawImage(sheet, col * w, row * h, w, h, -w / 2, -feet, w, h);
  if (flash > 0) {
    g.globalAlpha = Math.min(1, flash * 8) * alpha;
    g.drawImage(whiteOf(sheet), col * w, row * h, w, h, -w / 2, -feet, w, h);
  }
  g.restore();
}

// ── Wardens ──────────────────────────────────────────────────────────────
const ROW: Record<string, number> = { sentry: 0, acolyte: 1, lensbearer: 2, cometling: 3, umbral: 4, prismknight: 5, wanderstar: 6 };
/** How high over the feet an elite's crown floats. */
const CROWN: Record<string, number> = { sentry: 49, acolyte: 46, lensbearer: 36, cometling: 26, umbral: 27, prismknight: 50, wanderstar: 26 };
const SECOND = new Set(['slam', 'nova', 'flare', 'well', 'shatter']);

/** The walk's eight steps: the even ones stand in columns 4–7, the ones between them in 13–16 (T-173). */
const stride = (n: number): number => (n & 1 ? 13 : 4) + ((n & 7) >> 1);
function starFrame(f: Star, time: number): number {
  const late = SECOND.has(f.move) ? 2 : 0;
  switch (f.state) {
    case 'warn':
      return into(f.t, 17 + late, 8 + late);
    case 'strike':
      return through(f.t, 18 + late, 9 + late);
    case 'burn':
    case 'hurt':
      return 12;
    case 'rest':
      return f.t > STARS[f.move].rest - 0.16 ? 21 : 12;
    case 'flee':
      return stride(Math.floor(time * 32));
    default:
      return f.state === 'seek' && Math.abs(f.b.vx) > 4 ? stride(Math.floor(time * 16)) : Math.floor(time * 4.4 + f.home[0] * 0.37) & 3;
  }
}

export function drawStar(g: Ink, f: Star, camX: number, camY: number, time: number): void {
  if (!art) return;
  const x = f.x - camX;
  const y = f.y - camY;
  const k = f.state === 'warn' ? Math.min(1, f.t / f.warnTime) : 0;
  if (f.state === 'warn') warnStar(g, f, camX, camY, k, time);
  if (f.base !== 'starfall') {
    let alpha = 1;
    if (f.dead) alpha = 1 - f.t / STARS.fade;
    else if (f.state === 'appear') alpha = Math.max(0, f.t / 0.7 - 0.4) * 1.6;
    else if (f.state === 'vanish') alpha = Math.max(0, 1 - f.t / 0.18);
    else if (f.state === 'flee' && STARS.wander.life - f.t < 3) alpha = Math.floor(f.t * 8) % 2 ? 0.5 : 1;
    const lift = f.dead ? f.t * 14 : f.move === 'slam' && f.state === 'warn' ? Math.max(0, Math.sin((k - 0.45) * 5.7)) * 16 : 0;
    if (f.base === 'cometling' && !f.dead) {
      if (f.state !== 'rest') drawFx(g, 'comet', x, y - 10, time, f.facing < 0, f.state === 'strike' ? 1 : 0.75);
    }
    cell(g, art.foes, WARDEN, starFrame(f, time), ROW[f.base]!, x, y - lift + 1, f.facing < 0, alpha, f.dead && f.t < 0.1 ? 1 : f.flash);
    if (f.elite && !f.dead && alpha === 1) drawFx(g, 'crown', x, y - lift - CROWN[f.base]!, time);
    if (f.state === 'appear') drawFx(g, 'birth', x, y, f.t);
    if (f.state === 'hurt' || f.state === 'rest') for (let i = 0; i < 3; i++) bar(g, GOLD, x + Math.cos(time * 4 + i * 2.1) * 9, y - (f.base === 'umbral' || f.base === 'cometling' ? 20 : 36) + Math.sin(time * 4 + i * 2.1) * 2, 2, 2);
  }
  if (f.state === 'vanish') {
    drawFx(g, 'gather', f.to[0] - camX, f.to[1] - camY - 16, f.t, false, 0.9);
    warnDisc(g, f.to[0] - camX, f.to[1] - camY - 16, STARS.nova.radius, ROSE, 0.1);
  }
  if (f.state === 'strike' || f.state === 'burn' || f.state === 'rest' || f.state === 'link') strikeStar(g, f, camX, camY, time);
}

function warnStar(g: Ink, f: Star, camX: number, camY: number, k: number, time: number): void {
  const x = f.x - camX;
  const y = f.y - camY;
  const s = f.facing;
  switch (f.move) {
    case 'ring':
      warnBox(g, f.zones()[0]!, camX, camY, GOLD, k);
      for (let d = 12; d < f.span; d += 16) bar(g, GOLD, x + s * (d + ((time * 30) % 16)), y - STARS.ring.low, 4, 1, 0.8);
      drawFx(g, 'gather', x - s * 8, y - 27, f.t, false, 0.8);
      break;
    case 'slam':
      warnBox(g, f.zones()[0]!, camX, camY, GOLD, k);
      break;
    case 'constellation': {
      const pts = f.points();
      const lit = k * pts.length * 1.3;
      pts.forEach((p, i) => {
        const a = pts[i - 1];
        if (a && i < lit) beam(g, a[0] - camX, a[1] - camY, p[0] - camX, p[1] - camY, 2, 0.35 + 0.3 * k, GOLD);
        else if (a) dots(g, a[0] - camX, a[1] - camY, p[0] - camX, p[1] - camY, VIOLET, 0);
        if (i < lit) drawFx(g, 'node', p[0] - camX, p[1] - camY, 0.02 + (Math.floor(time * 12 + i) & 1) * 0.045);
      });
      break;
    }
    case 'nova':
      warnDisc(g, x, y - 16, STARS.nova.radius, ROSE, k);
      drawFx(g, 'gather', x, y - 16, f.t);
      break;
    case 'flare':
      warnDisc(g, x, y - 14, STARS.flare.radius, GOLD, k);
      break;
    case 'ray': {
      const locked = f.t >= STARS.ray.lock;
      const [x0, y0] = [f.from[0] - camX, f.from[1] - camY];
      const [x1, y1] = [f.to[0] - camX, f.to[1] - camY];
      if (locked) beam(g, x0, y0, x1, y1, 2.4, Math.floor(f.t * 20) % 2 ? 0.9 : 0.5, ROSE);
      else dots(g, x0, y0, x1, y1, CYAN, 0, 1, 4);
      drawFx(g, 'gather', x0, y0, f.t, false, locked ? 1 : 0.6);
      break;
    }
    case 'dive': {
      dots(g, f.from[0] - camX, f.from[1] - camY - 6, f.to[0] - camX, f.to[1] - camY - 4, GOLD, k, 2, 6);
      const { craterW, craterH } = STARS.dive;
      warnBox(g, { x: f.to[0] - craterW / 2, y: f.to[1] - craterH, w: craterW, h: craterH }, camX, camY, ROSE, k);
      break;
    }
    case 'well': {
      const b = f.zones()[0]!;
      drawFx(g, 'well', x, y, f.t, false, 0.6 + 0.4 * k);
      warnBox(g, b, camX, camY, VIOLET, k);
      break;
    }
    case 'spines':
      f.zones().forEach((z, i) => {
        const q = Math.min(1, Math.max(0, k * 1.6 - i * 0.15));
        warnBox(g, { x: z.x, y: z.y, w: z.w, h: z.h }, camX, camY, CYAN, q);
      });
      break;
    case 'lance': {
      const b = f.zones()[0]!;
      warnBox(g, b, camX, camY, CYAN, k);
      for (let d = 0; d < b.w - 8; d += 18) {
        const ax = (s > 0 ? b.x + d : b.x + b.w - d) - camX + s * ((time * 40) % 18);
        for (let i = 0; i < 4; i++) bar(g, '#ffffff', ax - s * i, y - 11 - i, 1, 1, 0.8), bar(g, '#ffffff', ax - s * i, y - 11 + i, 1, 1, 0.8);
      }
      break;
    }
    case 'shatter': {
      const { speed, strike, from, rise } = STARS.shatter;
      for (const up of rise) dots(g, x + s * 10, y - from, x + s * (10 + speed * strike), y - from - up * strike, CYAN, k, 2, 8);
      break;
    }
    case 'fall': {
      const b = f.zones()[0]!;
      for (let i = 0; i < 5; i++) bar(g, GOLD, b.x - camX + b.w / 2 - 1 + (i - 2) * 5, b.y - camY - 70, 1, 70 + b.h, 0.1 + 0.16 * k);
      warnBox(g, b, camX, camY, GOLD, k);
      bar(g, PALE, b.x - camX + b.w / 2 - 2, b.y - camY - 150 * (1 - k) - 10, 3, 9, k);
      break;
    }
  }
}

function strikeStar(g: Ink, f: Star, camX: number, camY: number, time: number): void {
  const x = f.x - camX;
  const y = f.y - camY;
  const s = f.facing;
  const live = f.state === 'strike';
  // One-shots outlast the blow; they keep playing into the rest without hurting.
  const after = live ? f.t : f.strikeTime + f.t;
  switch (f.move) {
    case 'ring': {
      if (!live) break;
      const b = f.zones()[0]!;
      drawFx(g, 'ring', b.x + b.w / 2 - camX, b.y + b.h / 2 - camY, f.t);
      break;
    }
    case 'slam':
      drawFx(g, 'slam', x, y, after);
      break;
    case 'constellation': {
      const pts = f.points();
      const a = live ? 1 : Math.max(0, 1 - f.t * 7);
      if (a > 0) pts.slice(1).forEach((p, i) => beam(g, pts[i]![0] - camX, pts[i]![1] - camY, p[0] - camX, p[1] - camY, STARS.constellation.thick, a, GOLD, f.t + i));
      for (const p of pts) drawFx(g, 'node', p[0] - camX, p[1] - camY, after);
      break;
    }
    case 'nova':
      drawFx(g, 'nova', x, y - 16, after);
      break;
    case 'flare':
      drawFx(g, 'flare', x, y - 14, after);
      break;
    case 'ray': {
      const a = live ? 1 : Math.max(0, 1 - f.t * 8);
      if (a > 0) beam(g, f.from[0] - camX, f.from[1] - camY, f.to[0] - camX, f.to[1] - camY, STARS.ray.thick, a, CYAN, f.t);
      drawFx(g, 'muzzle', f.from[0] - camX, f.from[1] - camY, after);
      drawFx(g, 'node', f.to[0] - camX, f.to[1] - camY, after);
      break;
    }
    case 'dive':
      if (f.state === 'burn') drawFx(g, 'crater', x, y, f.t);
      else if (f.state === 'rest') drawFx(g, 'crater', x, y, STARS.dive.crater + f.t);
      break;
    case 'well':
      drawFx(g, 'implode', x, y, after);
      break;
    case 'spines': {
      const { first, step, every } = STARS.spines;
      for (let i = 0; i < f.span; i++) if (after >= i * every) drawFx(g, 'spine', x + s * (first + i * step), y, after - i * every);
      break;
    }
    case 'lance':
      if (live) drawFx(g, 'lance', x + s * 4, y, f.t, s < 0);
      break;
    case 'shatter':
      if (live) for (const b of f.zones()) drawFx(g, 'shard', b.x + b.w / 2 - camX, b.y + b.h / 2 - camY, f.t);
      break;
    case 'fall':
      drawFx(g, 'fallstar', f.to[0] - camX, y, after);
      break;
  }
  void time;
}

// ── Sorenna ──────────────────────────────────────────────────────────────
function bossFrame(f: Sorenna, time: number): number {
  if (f.dead) return 14;
  const idle = Math.floor(time * 3.4) & 3;
  const rest = f.move === 'dive' ? 14 : idle;
  switch (f.state) {
    case 'warn':
      return f.move === 'crescent' ? 8 : f.move === 'eclipse' ? 12 : 10;
    case 'strike':
      return f.move === 'crescent' ? 9 : f.move === 'dive' ? 13 : f.move === 'eclipse' ? 12 : 11;
    case 'rest':
      return rest;
    case 'turn':
    case 'wake':
      return 11;
    case 'seek':
      return 4 + (Math.floor(time * 5) & 3);
    default:
      return idle;
  }
}

/** Draws with nothing shown below the floor at `y`. */
function aboveFloor(g: Ink, y: number, draw: () => void): void {
  g.save();
  g.beginPath();
  g.rect(0, 0, g.canvas.width, Math.round(y) + 2);
  g.clip();
  draw();
  g.restore();
}

export function drawSorenna(g: Ink, f: Sorenna, camX: number, camY: number, time: number): void {
  if (!art) return;
  const x = f.x - camX;
  const y = f.y - camY;
  const k = f.state === 'warn' ? Math.min(1, f.t / f.warnTime) : 0;
  const warn = f.state === 'warn';
  const live = f.state === 'strike';
  const after = live ? f.t : f.strikeTime + f.t;
  const spent = live || f.state === 'rest';

  // Behind her: whatever she has opened.
  if (warn && f.move === 'eclipse' && f.beat === 0) {
    g.globalAlpha = 0.35 * k;
    g.fillStyle = '#05040f';
    g.fillRect(0, 0, g.canvas.width, g.canvas.height);
    g.globalAlpha = 1;
    aboveFloor(g, y, () => warnDisc(g, x, y - 22, SORENNA.eclipse.radius, ROSE, k));
    drawFx(g, 'well', x, y - 6, f.t, false, 0.5 + 0.5 * k);
  }
  if (f.state === 'turn' || f.state === 'wake') {
    const u = Math.min(1, f.t / 1.2);
    aboveFloor(g, y, () => {
      for (let i = 0; i < 3; i++) warnDisc(g, x, y - 30, 24 + ((u * 120 + i * 46) % 138), i % 2 ? GOLD : CYAN, 0);
    });
  }

  let alpha = 1;
  let lift = f.reduced ? 0 : Math.sin(time * 1.7) * 2;
  if (f.state === 'blink') alpha = Math.max(0, 1 - f.t / 0.14);
  if (warn && f.move === 'dive') {
    lift = k * k * 420;
    alpha = Math.max(0, 1 - k * 1.6);
  }
  if (f.dead) alpha = Math.max(0, 1 - f.t / 1.5);
  if (f.state === 'rest' && f.move === 'dive') lift = 0;
  cell(g, art.sorenna, QUEEN, bossFrame(f, time), 0, x, y - lift - (f.dead ? f.t * 18 : 0) + 1, f.facing < 0, alpha, f.flash);
  if (f.dead) drawFx(g, 'bloom', x, y - 26, f.t);
  if (f.state === 'blink') {
    drawFx(g, 'gather', f.target - camX, y - 24, f.t);
    dots(g, x, y - 24, f.target - camX, y - 24, CYAN, f.t / 0.3, 2, 8);
  }

  switch (f.move) {
    case 'crescent':
      if (warn) warnBox(g, f.zones()[0]!, camX, camY, CYAN, k);
      else if (spent) drawFx(g, 'crescent', x, y, after, f.facing < 0);
      break;
    case 'starfall':
      if (warn) {
        f.zones().forEach((z, i) => {
          for (let n = 0; n < 4; n++) bar(g, GOLD, z.x - camX + 5 + n * 7, 0, 1, y, 0.08 + 0.14 * k);
          warnBox(g, z, camX, camY, GOLD, Math.max(0, Math.min(1, k * 1.5 - i * 0.07)));
        });
      } else if (spent) f.lanes().forEach((cx, i) => after >= i * 0.15 && drawFx(g, 'fallstar', cx - camX, y, after - i * 0.15));
      break;
    case 'orrery':
      if (warn || live) {
        for (const q of [0.35, 0.7, 1]) {
          const n = 44;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            bar(g, i % 4 ? VIOLET : GOLD, x + Math.cos(a) * 118 * q, Math.min(y - 2, y - 26 + Math.sin(a) * 118 * q * 0.32), 1, 1, 0.5);
          }
        }
        f.planets(live ? f.t : 0).forEach(([ax, ay], i) => {
          if (warn) drawFx(g, 'gather', ax - camX, ay - camY, f.t, false, 0.5);
          drawFx(g, 'planet', ax - camX, ay - camY, f.t + i * 0.17, false, warn ? k : 1);
        });
      }
      break;
    case 'noon': {
      const nx = f.noonX(live ? f.t : 0) - camX;
      if (warn) {
        bar(g, GOLD, nx - 7, 0, 14, y, 0.12 + 0.25 * k);
        bar(g, PALE, nx - 1, 0, 2, y, 0.4 + 0.5 * k);
        for (let i = 0; i < 6; i++) bar(g, GOLD, nx + f.side * (14 + i * 12 + ((time * 40) % 12)), y - 14, 6, 2, 0.8 - i * 0.12);
      } else if (live) {
        for (let yy = y - 32; yy > -32; yy -= 32) drawFx(g, 'noon', nx, yy, f.t);
        drawFx(g, 'impact', nx, y, 0.12 + (f.t % 0.14), false, 0.45);
      }
      break;
    }
    case 'eclipse':
      if (warn && f.beat > 0) for (const z of f.zones()) warnBox(g, z, camX, camY, ROSE, k);
      if (spent && f.beat === 0) aboveFloor(g, y, () => drawFx(g, 'eclipse', x, y - 22, after));
      if (spent && f.beat > 0 && after < 0.5) for (const z of f.zones()) for (let i = 24; i < z.w; i += 46) drawFx(g, 'corona', z.x - camX + i, y, after + i * 0.01, false, live ? 1 : Math.max(0, 1 - f.t * 4));
      // The first ring's burst still hangs while the second is called.
      if (warn && f.beat > 0) aboveFloor(g, y, () => drawFx(g, 'eclipse', x, y - 22, 0.26 + f.t));
      break;
    case 'dive':
      if (warn) {
        const z = f.zones()[0]!;
        warnBox(g, z, camX, camY, CYAN, k);
        bar(g, CYAN, z.x - camX + 8, 0, z.w - 16, y - 40, 0.08 + 0.14 * k);
      } else if (spent) {
        drawFx(g, 'impact', f.target - camX, y, after);
        if (live && f.t > 0.16) f.zones().forEach((z, i) => drawFx(g, 'divewave', z.x + z.w / 2 - camX, y, f.t, i === 0));
      }
      break;
  }
}

// ── The place ────────────────────────────────────────────────────────────
const W = 640;
const H = 300;
/** One repeating band of the backdrop, clipped to [l, r). */
function band(g: Ink, n: number, off: number, y: number, l: number, r: number): void {
  const s = ((Math.round(off) % W) + W) % W;
  for (let x = -s; x < r; x += W) {
    const a = Math.max(x, l);
    const b = Math.min(x + W, r);
    if (b > a) g.drawImage(art!.sky, a - x, n * H, b - a, H, a, Math.round(y), b - a, H);
  }
}

export function drawStarSky(r: Renderer, camX: number, camY: number, t: number): void {
  if (!art) return;
  const g = r.ctx;
  const deep = DEEP_ROW * T - camY;
  if (deep > 0) {
    // High in the isles the towers stand lower in the view; nearer the ground they come up.
    const high = Math.max(0, Math.min(1, 1 - camY / (26 * T)));
    g.drawImage(art.sky, 0, 0, W, H, Math.round(-Math.min(W - r.w, camX * 0.02)), 0, W, H);
    band(g, 1, camX * 0.08 + t * 0.6, r.h - H + 4 + high * 26, 0, r.w);
    band(g, 2, camX * 0.16, r.h - H + 2 + high * 44, 0, r.w);
    band(g, 3, camX * 0.24 + t * 4, r.h - H + high * 34, 0, r.w);
    const domeX = DOME.gates[0] * T - 12 * T - camX;
    if (domeX < r.w) band(g, 7, camX * 0.5 - ((DOME.gates[0] + DOME.gates[1]) / 2) * T * 0.5 + W / 2 + 6, r.h - H, Math.max(0, domeX), r.w);
    // The archive's hall.
    const l = 211 * T - camX;
    const right = 326 * T - camX;
    const top = 19 * T - camY;
    if (l < r.w && right > 0 && top < r.h) {
      g.save();
      g.beginPath();
      g.rect(l, top, right - l, deep - top);
      g.clip();
      const y0 = top - camY * 0.15;
      for (let y = y0 - H; y < r.h; y += H - 12) if (y > -H) band(g, 6, camX * 0.6, y, Math.max(0, l), Math.min(r.w, right));
      g.restore();
    }
  }
  if (deep < r.h) {
    g.save();
    g.beginPath();
    g.rect(0, Math.max(0, deep), r.w, r.h);
    g.clip();
    band(g, 4, camX * 0.2, 0, 0, r.w);
    if (r.h > H) band(g, 4, camX * 0.2 + 200, H - 1, 0, r.w);
    band(g, 5, camX * 0.45, Math.max(deep, -8) * 0.6, 0, r.w);
    g.restore();
  }
}

const CHUNK = 256;
const KEEP = 24;
const chunks = new Map<string, HTMLCanvasElement>();
/** The scenery's sheet of stone (T-170); without it the realm's own flat tiles are laid. */
let carved: Pick<ScenerySheets, 'mass' | 'star'> | undefined;
/** The archive's gatehouse and the tower beyond it, over the stone they are cut in: name, left edge, first and last row, and the part of its width that shows. */
const WORKS = [['star.west', 211 * T - 12, 19, 37, 0, 72], ['star.east', 322 * T, 19, 37, 160, 32], ['star.east', 324 * T, 19, 37, 0, 160], ['star.east', 326 * T, 0, 18, 32, 128]] as const;
const solid = (a: AreaDef, c: number, r: number): boolean => {
  if (c < 0 || c >= a.cols || r >= a.rows || r < 0) return true;
  const ch = a.tiles[r]![c];
  return ch === '#' || ch === 'I';
};
const maskOf = (a: AreaDef, c: number, r: number) =>
  (solid(a, c, r - 1) ? 1 : 0) | (solid(a, c + 1, r) ? 2 : 0) | (solid(a, c, r + 1) ? 4 : 0) | (solid(a, c - 1, r) ? 8 : 0);
const STYLE = ['isle', 'archive', 'glass', 'dome'];
function stoneAt(g: Ink, a: AreaDef, c: number, r: number, x: number, y: number): void {
  const m = maskOf(a, c, r);
  const h = (c * 73856093) ^ (r * 19349663);
  const v = ((h >>> 5) & 15) === 0 ? 3 : (h >>> 7) % 3;
  g.drawImage(art!.tiles, (m + v * 16) * T, STYLE.indexOf(styleAt(c, r)) * T, T, T, x, y, T, T);
}
const fit = (g: Ink, n: number, x: number, y: number) => g.drawImage(art!.tiles, n * T, 4 * T, T, T, Math.round(x), Math.round(y), T, T);
const prop = (g: Ink, n: number, x: number, y: number, alpha = 1) => {
  g.globalAlpha = alpha;
  g.drawImage(art!.props, n * 64, 0, 64, 80, Math.round(x) - 32, Math.round(y) - 78, 64, 80);
  g.globalAlpha = 1;
};

/** Things that only stand there: [prop, column, floor row]. 9 a pillar, 10 a lamp from a ceiling, 11 a telescope. */
const DECOR: ReadonlyArray<readonly [number, number, number]> = [
  [11, 15, 38], [11, 178, 38], [11, 118, 17], [11, 236, 19], [11, 20, 15], [9, 155, 38], [9, 170, 38], [9, 168, 38], [9, 157, 38],
  ...[220, 234, 248, 262, 276, 296, 308].map((c) => [10, c, 26] as const),
  ...[218, 232, 246, 270, 284, 298].map((c) => [10, c, 32] as const),
  ...[224, 244, 264, 284, 304].map((c) => [10, c, 39] as const),
  [9, 338, 38], [9, 378, 38],
];

/** Where the standing props need a floor: [column, row]. */
export const DECOR_FLOORS = DECOR.filter(([n]) => n !== 10).map(([, c, r]) => [c, r] as const);

/** The still parts of the stone, kept in squares and painted as they come near. */
export function drawStarStone(r: Renderer, a: AreaDef, camX: number, camY: number, sheets?: Pick<ScenerySheets, 'mass' | 'star'>): void {
  if (!art) return;
  if (sheets !== carved) { carved = sheets; chunks.clear(); }
  for (let cy = Math.max(0, Math.floor(camY / CHUNK)); cy * CHUNK < camY + r.h; cy++)
    for (let cx = Math.max(0, Math.floor(camX / CHUNK)); cx * CHUNK < camX + r.w; cx++) {
      if (cx * 16 >= a.cols || cy * 16 >= a.rows) continue;
      const key = `${cx},${cy}`;
      let c = chunks.get(key);
      if (!c) {
        c = document.createElement('canvas');
        c.width = c.height = CHUNK;
        paintChunk(c.getContext('2d')!, a, cx * 16, cy * 16);
      } else chunks.delete(key);
      chunks.set(key, c);
      if (chunks.size > KEEP) chunks.delete(chunks.keys().next().value!);
      r.ctx.drawImage(c, cx * CHUNK - camX, cy * CHUNK - camY);
    }
}

function paintChunk(g: Ink, a: AreaDef, c0: number, r0: number): void {
  for (const [n, c, floor] of DECOR) {
    const x = c * T + 8 - c0 * T;
    const y = floor * T - r0 * T;
    if (x > -40 && x < CHUNK + 40 && y > -8 && y < CHUNK + 90) prop(g, n, x, y, n === 9 ? 0.85 : 1);
  }
  if (carved) {
    g.save();
    g.translate(-c0 * T, -r0 * T);
    layMass(g, carved.mass, a, c0, r0, c0 + 16, r0 + 16, '#');
    for (const [name, x, top, foot, from, w] of WORKS) {
      const [sx, sy, , h] = (SCENERY.star.at as unknown as Readonly<Record<string, readonly number[]>>)[name];
      // The gatehouse stands once; the tower's stone goes up as far as the wall does.
      for (let y = (foot + 1) * T; y > top * T; y -= h) { const n = Math.min(h, y - top * T); g.drawImage(carved.star, sx + from, sy + h - n, w, n, x, y - n, w, n); }
    }
    g.restore();
  }
  for (let r = r0; r < Math.min(a.rows, r0 + 16); r++)
    for (let c = c0; c < Math.min(a.cols, c0 + 16); c++) {
      const ch = a.tiles[r]![c];
      const x = (c - c0) * T;
      const y = (r - r0) * T;
      if (ch === '#' && !carved) stoneAt(g, a, c, r, x, y);
      else if (ch === '^') fit(g, 7, x, y);
      else if (ch === '=') {
        const l = a.tiles[r]![c - 1] === '=';
        const rr = a.tiles[r]![c + 1] === '=';
        fit(g, l && rr ? 1 : l ? 2 : rr ? 0 : 3, x, y);
      }
    }
}

export interface StarScene {
  area: AreaDef;
  sky: Skyworks;
  time: number;
  /** Reduced motion: nothing bobs or shakes (R-V4). */
  reduced: boolean;
  crumbles: ReadonlyArray<{ c: number; r: number; state: number; t: number }>;
  spikePhase(c: number): 0 | 1 | 2;
  gates: ReadonlyMap<number, { k: number }>;
  /** What the realm's tablets and lenses stand for. */
  ents: ReadonlyArray<{ kind: string; id?: string; x: number; y: number }>;
}

/** Everything that moves or changes: slabs, thorns, gates, wells, shards, lenses, trials. Behind the foes. */
export function drawStarWorks(r: Renderer, s: StarScene, camX: number, camY: number): void {
  if (!art) return;
  const g = r.ctx;
  const { area: a, sky, time } = s;
  const c0 = Math.max(0, Math.floor(camX / T));
  const c1 = Math.min(a.cols - 1, Math.ceil((camX + r.w) / T));
  const r0 = Math.max(0, Math.floor(camY / T));
  const r1 = Math.min(a.rows - 1, Math.ceil((camY + r.h) / T));
  for (const e of s.ents) {
    const id = e.id;
    if (e.kind !== 'tablet' || !id?.startsWith('star-') || e.x < camX - 50 || e.x > camX + r.w + 50) continue;
    const x = e.x - camX;
    const y = e.y - camY;
    if (y < -20 || y > r.h + 90) continue;
    if (id === 'star-chart') {
      prop(g, 0, x, y);
      const n = sky.shardsFound;
      for (let i = 0; i < 12; i++) {
        const an = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const q = i % 2 ? 8 : 14;
        bar(g, i < n ? '#ffffff' : '#3b2a6b', x + Math.cos(an) * q - 1, y - 44 + Math.sin(an) * q - 1, i < n ? 3 : 2, i < n ? 3 : 2);
        if (i < n && i % 4) dots(g, x + Math.cos(an) * q, y - 44 + Math.sin(an) * q, x + Math.cos(an - Math.PI / 6) * (i % 2 ? 14 : 8), y - 44 + Math.sin(an - Math.PI / 6) * (i % 2 ? 14 : 8), CYAN, 0, 1, 2);
      }
    } else if (id === 'star-dome') {
      prop(g, sky.domeOpen ? 2 : 1, x, y);
      if (!sky.domeOpen) for (let i = 0; i < sky.lensesLit; i++) bar(g, '#e6fdff', x + Math.cos(-Math.PI / 2 + (i - 1) * 0.72) * 25 - 1, y - 40 + Math.sin(-Math.PI / 2 + (i - 1) * 0.72) * 25 - 1, 3, 3);
    } else if (id.startsWith('star-lens-')) {
      const lit = Boolean(sky.host.flags[`stjern.lens.${['isles', 'archive', 'deeps'][Number(id.slice(10))]}`]);
      prop(g, lit ? 4 : 3, x, y);
      if (lit) {
        for (let i = -1; i <= 1; i++) bar(g, CYAN, x + i * 5 - 2, 0, 4, Math.max(0, y - 62), 0.09 + 0.03 * Math.sin(time * 2 + i));
        drawFx(g, 'gather', x, y - 44, time, false, 0.5);
      }
    } else if (id.startsWith('star-gate-')) {
      const lens = ['isles', 'archive', 'deeps'][Number(id.slice(10))];
      prop(g, !lens || sky.host.flags[`stjern.lens.${lens}`] ? 6 : 5, x, y);
    } else if (id.startsWith('star-trial-')) {
      const spent = sky.spent.has(id.slice(11)) || sky.trial?.trial.id === id.slice(11);
      prop(g, spent ? 8 : 7, x, y);
      if (!spent) drawFx(g, 'gather', x, y - 37, time, false, 0.55);
    }
  }

  for (const w of WELLS) {
    const x = w.col * T + T / 2 - camX;
    if (x < -30 || x > r.w + 30) continue;
    const top = w.top * T - camY;
    const base = w.base * T - camY;
    const off = sky.trial ? 0.2 : 1;
    for (let y = base - 64; y > top - 64; y -= 64) if (y < r.h && y > -64) drawFx(g, 'wellwind', x, y, time, false, (y < top ? 0.45 : 0.85) * off);
    bar(g, '#b0743a', x - 13, base - 2, 26, 2);
    bar(g, GOLD, x - 11, base - 3, 22, 1);
  }

  for (const q of sky.shards) {
    const x = q.x - camX;
    const y = q.y - camY + (s.reduced ? 0 : Math.sin(time * 2.2 + q.i) * 2);
    if (q.taken || x < -20 || x > r.w + 20 || y < -20 || y > r.h + 20) continue;
    g.drawImage(art.props, (Math.floor(time * 7 + q.i) % 6) * T, 80, T, T, Math.round(x) - 8, Math.round(y) - 8, T, T);
    const n = (time * 0.8 + q.i * 0.3) % 1;
    for (let i = 0; i < 8; i++) bar(g, CYAN, x + Math.cos(i * 0.785) * (8 + n * 12), y + Math.sin(i * 0.785) * (8 + n * 12), 1, 1, 1 - n);
  }

  for (const q of s.crumbles) {
    if (q.c < c0 - 1 || q.c > c1 || q.r < r0 - 3 || q.r > r1) continue;
    const x = q.c * T - camX;
    const y = q.r * T - camY;
    if (q.state === 0) fit(g, 4, x, y);
    else if (q.state === 1) fit(g, q.t > 0.25 ? 6 : 5, x + (s.reduced ? 0 : Math.round(Math.sin(time * 60 + q.c))), y);
    else if (q.t < 0.5) {
      g.globalAlpha = 1 - q.t * 2;
      fit(g, 6, x, y + q.t * q.t * 400);
    } else if (q.t > 2.6) {
      g.globalAlpha = Math.min(1, (q.t - 2.6) / 0.4) * 0.5;
      fit(g, 4, x, y);
    }
    g.globalAlpha = 1;
  }
  for (let rr = r0; rr <= r1; rr++)
    for (let c = c0; c <= c1; c++) if (a.tiles[rr]![c] === 't') fit(g, 8 + s.spikePhase(c), c * T - camX, rr * T - camY);

  for (const [col, gate] of s.gates) {
    const x = col * T - camX;
    if (gate.k <= 0 || x < -T || x > r.w) continue;
    const foot = (a.arena!.rows[1] + 1) * T * gate.k;
    for (let y = foot - T; y > camY - T; y -= T) if (y < camY + r.h) fit(g, y === foot - T ? 12 : 11, x, y - camY);
  }

  const run = sky.trial;
  if (run)
    for (const col of run.trial.gates) {
      const x = col * T + T / 2 - camX;
      const base = (run.trial.rows[1] + 1) * T - camY;
      const top = Math.max(-32, run.trial.rows[0] * T - camY);
      if (x > -20 && x < r.w + 20) for (let y = base - 32; y > top - 32; y -= 32) drawFx(g, 'barrier', x, y, time);
    }
}

/** In front of everyone: false stone, and flowers of light. */
export function drawStarFront(r: Renderer, s: StarScene, camX: number, camY: number): void {
  if (!art) return;
  const g = r.ctx;
  const { area: a, sky, time } = s;
  for (const [key, group] of sky.veilOf) {
    const c = key % a.cols;
    const row = Math.floor(key / a.cols);
    const x = c * T - camX;
    const y = row * T - camY;
    if (x < -T || x > r.w || y < -T || y > r.h) continue;
    g.globalAlpha = sky.veils[group]!;
    if (carved) layStone(g, carved.mass, a, c, row, x, y); else stoneAt(g, a, c, row, x, y);
    g.globalAlpha = 1;
    // It is not quite as still as stone.
    if ((c * 5 + row * 3 + Math.floor(time * 1.5)) % 7 === 0) bar(g, CYAN, x + ((c * 7 + Math.floor(time * 1.5) * 5) % 14), y + ((row * 11 + Math.floor(time * 1.5) * 3) % 14), 1, 1, 0.8);
  }
  for (const b of sky.blooms) drawFx(g, 'bloom', b.x - camX, b.y - camY, b.t);
}

/** The realm's lights, for the dark it has. */
export function lightStars(L: Lighting, s: StarScene, camX: number, camY: number, w: number): void {
  const on = (x: number) => x > camX - 80 && x < camX + w + 80;
  for (const q of s.sky.shards) if (!q.taken && on(q.x)) L.light(q.x - camX, q.y - camY, 44, 0.9);
  for (const q of WELLS) {
    const x = q.col * T + 8;
    if (on(x)) for (let y = q.top * T; y < q.base * T; y += 48) L.light(x - camX, y - camY, 46, 0.7);
  }
  for (const e of s.ents) if (e.kind === 'tablet' && e.id?.startsWith('star-') && on(e.x)) L.light(e.x - camX, e.y - 36 - camY, 64, 0.9);
  for (const [n, c, floor] of DECOR) if (n === 10 && on(c * T)) L.light(c * T + 8 - camX, floor * T - 32 - camY, 70, 0.9);
}
