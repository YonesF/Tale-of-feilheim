/** Title portrait. Build once per outfit, using the same sprite layers as play. */
import { HERO_LOOK } from '../generated/hero-look.ts';
import { DEFAULT_LOOK, HAIR_COLOURS, SKIN_TONES, heroClass, type HeroLook } from '../game/data/looks.ts';
import { piece, type Armor } from '../game/data/armor.ts';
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
  mantle: { length: 17, folds: ['#242638', '#3c3d4c', '#50515f', '#858899'] },
  long: { length: 31, folds: ['#100e1b', '#191929', '#282a43', '#484765'] },
  tattered: { length: 28, folds: ['#2a101c', '#45191c', '#622427', '#873838'], torn: true },
  ember: { length: 29, folds: ['#140f12', '#21171a', '#33232a', '#58332e'], trim: '#f48a35' },
  royal: { length: 31, folds: ['#390f23', '#622427', '#932638', '#bd4839'], trim: '#e5ad57' },
};

let sheet: Promise<HTMLImageElement> | undefined;
let current = '';
let portrait: { day: HTMLCanvasElement; night: HTMLCanvasElement; look: HeroLook } | undefined;

export function setWanderer(look: HeroLook = { ...DEFAULT_LOOK, cape: 'royal' }, armor?: Armor): void {
  const key = JSON.stringify([look, armor?.equipped]);
  if (key === current) return;
  current = key;
  (sheet ??= loadImage(HERO_LOOK.url)).then(image => {
    if (current !== key) return;
    const source = document.createElement('canvas');
    source.width = source.height = HERO_LOOK.cell;
    const g = source.getContext('2d')!;
    // The longer windblown cloth is drawn separately behind the shoulders.
    drawLookFrame(g, recolouredSheet(image, look), { ...look, cape: 'none' }, 'hero.idle.0', 0, 0, 20, 24, armor);
    const pixels = g.getImageData(0, 0, 20, 24).data;
    portrait = { day: illuminate(pixels, false, look, armor), night: illuminate(pixels, true, look, armor), look };
    window.dispatchEvent(new Event('title-portrait-ready'));
  }).catch(error => {
    sheet = undefined;
    current = '';
    console.warn('Title portrait unavailable', error);
  });
}

// Keep the actual silhouette (including crests, horns and tied hair). Paint the
// nape and curved rear shell in place of the front-facing eye and visor pixels.
function turnHead(g: Brush, look: HeroLook, armor?: Armor): void {
  const helm = piece(armor?.equipped.helmet)?.suit;
  const bare = !helm && !look.helm;
  const hair = (HAIR_COLOURS.find(c => c.id === look.hairColour) ?? HAIR_COLOURS[0]).ramp;
  const skin = (SKIN_TONES.find(c => c.id === look.skin) ?? SKIN_TONES[0]).ramp;
  const hood = !helm && (look.cls === 'wind' || look.cls === 'ember');
  const steel = helm ? helm.colors.split(' ').map(c => '#' + c)
    : hood ? heroClass(look.cls).cloak : ['#202132', '#383a50', '#62667b', '#a3a2ae'];
  const bald = look.hair === 'shorn';
  const curls = ['coils', 'curls', 'wild'].includes(look.hair);
  const long = ['bob', 'long', 'locs'].includes(look.hair);
  g.globalCompositeOperation = 'source-atop';
  for (let y = 7; y < 18; y++) {
    for (let x = 11; x < 27; x++) {
      if (bare) {
        if (x < 14) continue;
        const sweep = Math.floor((y - 10) ** 2 / 12);
        const lock = (x + sweep) % 5;
        const edge = 26 - Math.max(0, Math.floor((y - 10) / 2));
        const neck = long ? 19 : 16 + Number(lock < 3) - Number(x > 21);
        if (bald || x >= edge || y >= neck) {
          g.fillStyle = skin[x >= 25 && y < 13 ? 2 : x > 21 ? 1 : 0];
        } else {
          const shine = curls ? (x * 3 + y * 7) % 5 === 0 : y === 9 && lock < 3;
          g.fillStyle = hair[shine ? 2 : lock === 0 || y > 13 || x < 16 ? 0 : 1];
        }
      } else {
        const seam = y + Math.floor((x - 12) / 6);
        const shade = x < 14 || seam >= 17 ? 0 : x < 19 || seam > 14 ? 1 : x < 24 ? 2 : 3;
        g.fillStyle = steel[shade];
        if (hood) {
          if ((x + Math.floor(y / 3)) % 6 === 1) g.fillStyle = steel[1];
        } else {
          if (seam === 13) g.fillStyle = steel[0];
          if (seam === 14 && x % 5 === 1) g.fillStyle = steel[3];
          if (x === 18) g.fillStyle = steel[0];
          if (x === 19) g.fillStyle = steel[2];
          if (helm && seam === 11) g.fillStyle = steel[4];
        }
      }
      g.fillRect(x, y, 1, 1);
    }
  }
  g.globalCompositeOperation = 'source-over';
  if (bare) {
    // Cut the jaw back below the cheek and soften the corners at the crown.
    g.clearRect(26, 15, 2, 3);
    g.clearRect(25, 17, 1, 1);
    g.clearRect(27, 6, 1, 2);
    if (!bald && !curls) {
      g.fillStyle = hair[0];
      g.fillRect(17, 6, 7, 2);
      g.fillStyle = hair[1];
      g.fillRect(19, 6, 6, 2);
    }
  }
}

// Subdivide the sprite into half-pixels for bevels, firelight from the left and sky light from above.
function illuminate(src: Uint8ClampedArray, night: boolean, look: HeroLook, armor?: Armor): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 40;
  c.height = 48;
  const g = c.getContext('2d')!;
  const img = g.createImageData(40, 48);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 40; x++) {
    const i = (Math.floor(y / 2) * 20 + Math.floor(x / 2)) * 4;
    img.data.set(src.subarray(i, i + 4), (y * 40 + x) * 4);
  }
  g.putImageData(img, 0, 0);
  turnHead(g, look, armor);
  const back = g.getImageData(0, 0, 40, 48).data;
  const empty = (x: number, y: number) => x < 0 || x >= 40 || y < 0 || y >= 48 || !back[(y * 40 + x) * 4 + 3];
  img.data.fill(0);
  const sky = night ? [112, 160, 222] : [255, 220, 162];
  const fire = [255, 122, 53];
  for (let y = 0; y < 48; y++) for (let x = 0; x < 40; x++) {
    if (empty(x, y)) continue;
    const dest = (y * 40 + x) * 4;
    const rim = empty(x + 1, y - 1) ? .6 : empty(x + 2, y - 2) ? .11 : 0;
    const ember = empty(x - 1, y + 1) ? .41 : empty(x - 2, y) ? .08 : 0;
    const fabric = !armor?.equipped.chestplate && y > 19 && y < 36 && x >= 13 && x < 27;
    const folds = fabric ? 1 + .22 * Math.cos((x + .12 * y) * 1.35) : 1;
    const shade = folds * (.77 + .26 * Math.sin(x * .23 - 3) + .12 * x / 40) * (night ? .83 : 1);
    for (let k = 0; k < 3; k++) {
      const bevel = y > 0 && back[dest + k] > back[dest - 160 + k] + 24 ? 19 : 0;
      img.data[dest + k] = back[dest + k] * shade + sky[k] * rim + fire[k] * ember + bevel;
    }
    img.data[dest + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  if (!armor?.equipped.chestplate) {
    // Embroidered collar, leather baldric and bronze pin on the plain travelling coat.
    for (let i = 0; i < 11; i++) {
      const x = 15 + i, y = 20 + Math.round(i * .8);
      g.fillStyle = '#1c1422';
      g.fillRect(x, y, 1, 3);
      g.fillStyle = i % 3 ? '#6d4230' : '#956240';
      g.fillRect(x, y, 1, 1);
      g.fillStyle = '#171521';
      g.fillRect(x, 30, 1, 2);
    }
    g.fillStyle = '#b27d40';
    g.fillRect(20, 30, 4, 2);
    g.fillRect(15, 19, 4, 4);
    g.fillStyle = '#f3c47a';
    g.fillRect(16, 18, 2, 6);
    g.fillRect(14, 20, 6, 2);
    g.fillStyle = '#9e3731';
    g.fillRect(16, 20, 2, 2);
  }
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
let fabric: Brush | undefined;
let lastCloth: Mantle | undefined;
let lastFrame = -1;
function mantle(cloth: Mantle, t: number, wind: number): HTMLCanvasElement {
  if (!fabric) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 32;
    fabric = c.getContext('2d')!;
    fabric.translate(40, 0);
  }
  const g = fabric;
  const frame = Math.floor(t * 18);
  if (frame === lastFrame && lastCloth === cloth) return g.canvas;
  lastFrame = frame;
  lastCloth = cloth;
  g.clearRect(-40, 0, 64, 32);
  for (let i = 0; i < cloth.length; i++) {
    const drift = hem(i, cloth.length, t, wind);
    const width = 12 + Math.floor(i * (.39 + .05 * Math.sin(t * 2.5 - i * .17)));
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
  const breath = Math.sin(t * 1.85);
  const gaze = Math.pow(.5 - .5 * Math.cos(t * .78), 4);
  const shift = Math.round(.8 * Math.sin(t * .89));
  const lift = Math.round(-.85 * breath);
  const cloth = cloaks[look.cape];
  g.save();
  g.translate(x, y + 1);
  g.globalAlpha = fade * .6;
  g.fillStyle = '#120f1c';
  g.fillRect(-13, -1, 28, 2);
  g.globalAlpha = fade;
  const scarf = heroClass(look.cls).scarf;
  for (let i = 0; i < 13; i++) {
    const wave = Math.sin(t * 3 - i * .36);
    const sy = -29 + lift + Math.round(i * (.23 + wave * .17 - .22 * Math.abs(env.wind)));
    g.fillStyle = scarf[wave > 0 ? 1 : 0];
    g.fillRect(-6 - i, sy, 1, i > 10 ? 2 : 3);
    g.fillStyle = scarf[2];
    g.fillRect(-6 - i, sy, 1, 1);
  }
  // The near shoulder rolls back on the inhale. Turn the head about the
  // neck, keeping the far cheek raised towards the Guardian.
  function body(sprite: HTMLCanvasElement): void {
    g.drawImage(sprite, 0, 36, 40, 12, -20, -12, 40, 12);
    g.drawImage(sprite, 0, 18, 40, 18, -20 + shift, -30 + lift, 40, 18 - lift);
  }
  function head(sprite: HTMLCanvasElement): void {
    g.drawImage(sprite, 0, 0, 40, 18, -20, -17, 40, 18);
  }
  body(night);
  g.globalAlpha = fade * env.light;
  body(day);
  g.globalAlpha = fade;
  if (cloth) g.drawImage(mantle(cloth, t, env.wind), -40 + shift, -30 + lift);
  g.save();
  g.translate(1 + shift + Math.round(.8 * gaze), -30 + lift - Math.round(gaze * .55));
  g.rotate(-.11 - .09 * gaze);
  head(night);
  g.globalAlpha = fade * env.light;
  head(day);
  g.restore();
  // Breath catches in cold air on the exhale.
  const age = (t * 1.85 / (2 * Math.PI) + .5) % 1;
  if (env.snow > 0 && age < .45) {
    g.fillStyle = '#e1eeff';
    for (let i = 0; i < 5; i++) {
      g.globalAlpha = fade * env.snow * .27 * Math.sin(age * 6.9);
      g.fillRect(7 + Math.round(age * (18 + i * 3)), -34 + lift - Math.round(age * (6 + i * 4)), 2 + i, 2);
    }
  }
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = fade * (.57 + .08 * Math.sin(9 * t) + .09 * Math.sin(4 * t));
  g.drawImage(glow, 5 + shift, -25 + lift, 20, 20);
  // A faint glint drifting down the lantern casing as the flame catches.
  g.globalAlpha = fade * Math.pow(Math.max(0, Math.cos(t * 2.3)), 8) * .7;
  g.fillStyle = '#ffedaa';
  g.fillRect(14 + shift, -15 + lift, 3, 1);
  g.fillRect(15 + shift, -16 + lift, 1, 3);
  g.restore();
}
