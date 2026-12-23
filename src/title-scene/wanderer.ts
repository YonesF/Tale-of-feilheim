/**
 * The wanderer on the menu's cliff: the player's own hero, in the look and armour they wear. The game's idle pictures
 * (T-172) are doubled along their own edges, so nothing turns to blocks, and lit by the fire on the left and the sky on
 * the right. Built once per outfit.
 */
import { HERO_LOOK } from '../generated/hero-look.ts';
import { DEFAULT_LOOK, heroClass, type HeroLook } from '../game/data/looks.ts';
import type { Armor } from '../game/data/armor.ts';
import { drawLookFrame, recolouredSheet } from '../game/systems/look.ts';
import { loadImage } from '../game/engine/core.ts';
import type { Env } from './types.ts';

type Brush = CanvasRenderingContext2D;
interface Mantle {
  length: number;
  folds: string[];
  trim?: string;
  torn?: boolean;
}
const cloaks: Record<string, Mantle> = {
  mantle: { length: 21, folds: ['#242638', '#3c3d4c', '#50515f', '#858899'] },
  long: { length: 39, folds: ['#100e1b', '#191929', '#282a43', '#484765'] },
  tattered: { length: 35, folds: ['#2a101c', '#45191c', '#622427', '#873838'], torn: true },
  ember: { length: 36, folds: ['#140f12', '#21171a', '#33232a', '#58332e'], trim: '#f48a35' },
  royal: { length: 39, folds: ['#390f23', '#622427', '#932638', '#bd4839'], trim: '#e5ad57' },
};

const IDLE = 6;
const W = HERO_LOOK.frameW;
const H = HERO_LOOK.frameH;
let sheet: Promise<HTMLImageElement> | undefined;
let current = '';
/** One picture under the other, a breath long, by night and by day. */
let portrait: { day: HTMLCanvasElement; night: HTMLCanvasElement; look: HeroLook } | undefined;

export function setWanderer(look: HeroLook = { ...DEFAULT_LOOK, cape: 'royal' }, armor?: Armor): void {
  const key = JSON.stringify([look, armor?.equipped]);
  if (key === current) return;
  current = key;
  (sheet ??= loadImage(HERO_LOOK.url)).then(image => {
    if (current !== key) return;
    const source = document.createElement('canvas');
    source.width = W;
    source.height = H * IDLE;
    // Read back and never drawn: kept off the graphics card, which would have to stop and hand it over.
    const g = source.getContext('2d', { willReadFrequently: true })!;
    const layers = recolouredSheet(image, look);
    // The longer windblown cloth is drawn separately behind the shoulders.
    for (let i = 0; i < IDLE; i++) drawLookFrame(g, layers, { ...look, cape: 'none' }, `hero.idle.${i}`, 0, i * H, W, H, armor);
    const pixels = twice(new Uint32Array(g.getImageData(0, 0, W, H * IDLE).data.buffer), W, H * IDLE);
    portrait = { day: illuminate(pixels, false), night: illuminate(pixels, true), look };
    window.dispatchEvent(new Event('title-portrait-ready'));
  }).catch(error => {
    sheet = undefined;
    current = '';
    console.warn('Title portrait unavailable', error);
  });
}

/** Twice the size, each corner taken from the neighbours that agree on it: slopes stay slopes, and no new colour appears. */
export function twice(src: Uint32Array, w: number, h: number): Uint32Array {
  const out = new Uint32Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = src[y * w + x]!;
      const up = y ? src[(y - 1) * w + x]! : p, down = y < h - 1 ? src[(y + 1) * w + x]! : p;
      const left = x ? src[y * w + x - 1]! : p, right = x < w - 1 ? src[y * w + x + 1]! : p;
      const i = y * 4 * w + x * 2;
      const free = up !== down && left !== right;
      out[i] = free && left === up ? left : p;
      out[i + 1] = free && up === right ? right : p;
      out[i + 2 * w] = free && left === down ? left : p;
      out[i + 2 * w + 1] = free && down === right ? right : p;
    }
  return out;
}

/** Bevels on the doubled pixels, the sky's light along the right and upper edges, the fire's along the left. */
function illuminate(src: Uint32Array, night: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const w = (c.width = W * 2), h = (c.height = H * 2 * IDLE);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.createImageData(w, h);
  const from = new Uint8ClampedArray(src.buffer);
  const row = H * 2;
  const empty = (x: number, y: number, top: number) => x < 0 || x >= w || y < top || y >= top + row || !from[(y * w + x) * 4 + 3];
  const sky = night ? [112, 160, 222] : [255, 220, 162];
  const fire = [255, 122, 53];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const top = Math.floor(y / row) * row;
    if (empty(x, y, top)) continue;
    const dest = (y * w + x) * 4;
    const edge = empty(x + 1, y, top) || empty(x - 1, y, top) || empty(x, y - 1, top);
    const rim = edge ? 0 : empty(x + 2, y - 2, top) || empty(x + 2, y, top) ? .5 : empty(x + 3, y - 3, top) ? .16 : 0;
    const ember = edge ? 0 : empty(x - 2, y, top) ? .4 : empty(x - 3, y, top) ? .16 : 0;
    const shade = (.84 + .2 * x / w) * (night ? .8 : 1.04);
    for (let k = 0; k < 3; k++) {
      const bevel = y > top && from[dest + k]! > from[dest - w * 4 + k]! + 24 ? 12 : 0;
      img.data[dest + k] = from[dest + k]! * shade + sky[k]! * rim * .62 + fire[k]! * ember * .8 + bevel;
    }
    img.data[dest + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function hem(row: number, length: number, time: number, wind: number): number {
  const u = row / length;
  const wave = Math.sin(time * 2.5 - u * 5);
  const flutter = Math.sin(time * 4.1 - u * 9);
  return Math.round(u * (17 + Math.abs(wind) * 8 + 4 * wave + 1.7 * u * flutter) + 3 * Math.sin(u * 3));
}

// Compose on an integer grid. Adjacent translucent screen-space pixels otherwise
// leave pale seams in the dark cloth against snow at fractional display scales.
const CLOTH_W = 84;
/** Where the neck is in the cloth's own canvas. */
const CLOTH_X = 60;
let fabric: Brush | undefined;
let lastCloth: Mantle | undefined;
let lastFrame = -1;
function mantle(cloth: Mantle, t: number, wind: number): HTMLCanvasElement {
  if (!fabric) {
    const c = document.createElement('canvas');
    c.width = CLOTH_W;
    c.height = 40;
    fabric = c.getContext('2d')!;
    fabric.translate(CLOTH_X, 0);
  }
  const g = fabric;
  const frame = Math.floor(t * 18);
  if (frame === lastFrame && lastCloth === cloth) return g.canvas;
  lastFrame = frame;
  lastCloth = cloth;
  g.clearRect(-CLOTH_X, 0, CLOTH_W, 40);
  for (let i = 0; i < cloth.length; i++) {
    const drift = hem(i, cloth.length, t, wind);
    const width = 15 + Math.floor(i * (.39 + .05 * Math.sin(t * 2.5 - i * .17)));
    for (let j = 0; j < width; j++) {
      const curl = Math.round(1.5 * Math.sin(t * 3 - j * .32) + 1.5);
      const end = cloth.length - i - (cloth.torn ? (j * 7 % 5) : Math.floor(j / 7) + curl);
      if (end <= 0) continue;
      const fold = Math.sin(12 * j / width + .48 * Math.sin(t * 3 - i * .26));
      g.fillStyle = j === 0 || end === 1 ? '#1a101d'
        : (j === 1 || end === 2) && cloth.trim ? cloth.trim
        : cloth.folds[Math.round(1.5 + 1.49 * fold)];
      // The Order's embroidered star travels with the folds.
      if (cloth === cloaks.royal && i < 14 && end > 2) {
        const dx = Math.abs(j - Math.round(width * .55)), dy = Math.abs(i - 8);
        if (dx + dy === 2 || (dx === 0 && dy <= 4) || (dy === 0 && dx <= 3))
          g.fillStyle = fold > 0 ? '#ffe18d' : '#bc7138';
      }
      g.fillRect(j - drift - 7, i, 1, 1);
    }
  }
  return g.canvas;
}

export function drawWanderer(g: Brush, x: number, y: number, t: number, env: Env, fade: number, glow: HTMLCanvasElement): void {
  if (!portrait) return;
  const { day, night, look } = portrait;
  const frame = Math.floor(t * 2.6) % IDLE;
  const cloth = cloaks[look.cape];
  g.save();
  g.translate(x, y + 1);
  g.globalAlpha = fade * .6;
  g.fillStyle = '#120f1c';
  g.fillRect(-16, -1, 34, 2);
  g.fillRect(-12, 1, 26, 1);
  g.globalAlpha = fade;
  // The cloth streams from the shoulders, behind the figure.
  if (cloth) g.drawImage(mantle(cloth, t, env.wind), -CLOTH_X - 3, -41);
  const body = (sprite: HTMLCanvasElement) => g.drawImage(sprite, 0, frame * H * 2, W * 2, H * 2, -W, 2 - H * 2, W * 2, H * 2);
  body(night);
  g.globalAlpha = fade * env.light;
  body(day);
  g.globalAlpha = fade;
  const scarf = heroClass(look.cls).scarf;
  for (let i = 0; i < 18; i++) {
    const wave = Math.sin(t * 3 - i * .3);
    const sy = -42 + Math.round(i * (.23 + wave * .15 - .22 * Math.abs(env.wind)));
    g.fillStyle = scarf[wave > 0 ? 1 : 0];
    g.fillRect(-9 - i, sy, 1, i > 14 ? 2 : 4);
    g.fillStyle = scarf[2];
    g.fillRect(-9 - i, sy, 1, 1);
  }
  // Breath catches in cold air on the exhale.
  const age = (t * 2.6 / IDLE + .5) % 1;
  if (env.snow > 0 && age < .45) {
    g.fillStyle = '#e1eeff';
    for (let i = 0; i < 5; i++) {
      g.globalAlpha = fade * env.snow * .27 * Math.sin(age * 6.9);
      g.fillRect(12 + Math.round(age * (18 + i * 3)), -47 - Math.round(age * (6 + i * 4)), 2 + i, 2);
    }
  }
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = fade * (.5 + .08 * Math.sin(9 * t) + .09 * Math.sin(4 * t));
  g.drawImage(glow, 2, -38, 30, 30);
  g.restore();
}
