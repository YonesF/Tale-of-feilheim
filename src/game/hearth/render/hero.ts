/**
 * The wanderer as the Hearthwild draws them (T-176): their own look from the story, the armour they made here, and in
 * their hands the lantern with what is left of the ember, and whatever they are holding.
 */
import { HERO_LOOK } from '../../../generated/hero-look.ts';
import type { Armor } from '../../data/armor.ts';
import type { HeroLook } from '../../data/looks.ts';
import { lookLayers, recolouredSheet } from '../../systems/look.ts';
import type { MaterialId } from '../data/materials.ts';
import type { Wanderer } from '../player.ts';
import { canvas, drawItem, inkOf, type HearthArt, type Ink } from './art.ts';

const SUIT: Readonly<Record<MaterialId, string | null>> = { timber: null, stone: 'bastion', bone: 'ossuary', copper: 'watch', iron: 'iron', silver: 'saint', ember: 'pyre', gilded: 'dawn', crimson: 'thorn', basalt: 'cinder', obsidian: 'eclipse', gatesteel: 'regent' };
/** Where the lantern hangs in each picture, from its left and top. */
const LAMP: Readonly<Record<string, readonly [number, number]>> = {
  'idle.0': [26, 25], 'idle.1': [26, 24], 'idle.2': [26, 24], 'idle.3': [26, 25], 'idle.4': [26, 25], 'idle.5': [26, 25],
  'walk.0': [26, 25], 'walk.1': [27, 24], 'walk.2': [28, 24], 'walk.3': [28, 24], 'walk.4': [26, 25], 'walk.5': [25, 26], 'walk.6': [24, 26], 'walk.7': [24, 24],
  'jump.0': [26, 23], 'jump.1': [26, 23], 'fall.0': [26, 22], 'fall.1': [26, 22], 'sit.0': [31, 32], 'sit.1': [31, 32],
  'attack.0': [14, 25], 'attack.1': [14, 25], 'attack.2': [14, 25], 'attack.3': [14, 26], 'dash.0': [16, 27], 'dash.1': [16, 27], 'hurt.0': [26, 21],
  'death.0': [25, 21], 'death.1': [25, 31], 'death.2': [28, 32], 'death.3': [30, 32], 'death.4': [32, 32],
};
export type Worn = Readonly<Record<'helm' | 'cuirass' | 'greaves', MaterialId | null>>;
export class HeroArt {
  private readonly sheet: HTMLImageElement;
  private readonly look: HeroLook;
  private readonly c = canvas(HERO_LOOK.w, HERO_LOOK.cell);
  private key = '';
  private readonly white = canvas(HERO_LOOK.w, HERO_LOOK.cell);
  constructor(sheet: HTMLImageElement, look: HeroLook) { this.sheet = sheet; this.look = look; }
  /** Paints the figure again when what they wear has changed. */
  dress(worn: Worn): void {
    const key = `${worn.helm}|${worn.cuirass}|${worn.greaves}`;
    if (key === this.key) return;
    this.key = key;
    const suit = (m: MaterialId | null, part: string): string | undefined => { const s = m && SUIT[m]; return s ? `${s}.${part}` : undefined; };
    const equipped = { helmet: suit(worn.helm, 'helmet'), chestplate: suit(worn.cuirass, 'chestplate'), leggings: suit(worn.greaves, 'leggings'), boots: suit(worn.greaves, 'boots') };
    const layers = lookLayers(this.look, { equipped } as unknown as Armor).filter((l) => l !== 'front');
    const from = recolouredSheet(this.sheet, this.look);
    const g = inkOf(this.c);
    g.clearRect(0, 0, this.c.width, this.c.height);
    const q = HERO_LOOK.cell;
    for (const l of layers) {
      const own = from.rows.get(l);
      if (own !== undefined) g.drawImage(from.own!, 0, own * q, HERO_LOOK.w, q, 0, 0, HERO_LOOK.w, q);
      else g.drawImage(from.sheet, 0, HERO_LOOK.layers.indexOf(l as never) * q, HERO_LOOK.w, q, 0, 0, HERO_LOOK.w, q);
    }
    const h = inkOf(this.white);
    h.clearRect(0, 0, this.white.width, this.white.height);
    h.drawImage(this.c, 0, 0);
    h.globalCompositeOperation = 'source-atop';
    h.fillStyle = '#ffe9d0';
    h.fillRect(0, 0, this.white.width, this.white.height);
    h.globalCompositeOperation = 'source-over';
  }
  /** One picture, its feet on (x, y). */
  frame(g: Ink, key: string, x: number, y: number, flip: boolean, alpha = 1, white = false): void {
    const i = HERO_LOOK.frames.indexOf(key as never);
    if (i < 0) return;
    const { cell, frameW, frameH } = HERO_LOOK;
    if (alpha < 1) g.globalAlpha = alpha;
    const X = Math.round(x);
    const Y = Math.round(y) - frameH + 1;
    const src = white ? this.white : this.c;
    if (flip) { g.save(); g.translate(X * 2, 0); g.scale(-1, 1); g.drawImage(src, i * cell, 0, frameW, frameH, X - frameW / 2, Y, frameW, frameH); g.restore(); } else g.drawImage(src, i * cell, 0, frameW, frameH, X - frameW / 2, Y, frameW, frameH);
    if (alpha < 1) g.globalAlpha = 1;
  }
  /** Where the lantern is now, in the world. */
  lamp(p: Wanderer): { x: number; y: number } { const q = LAMP[`${p.anim.name}.${p.anim.frame}`] ?? LAMP['idle.0']!; return { x: p.cx + (q[0] - 20) * p.facing, y: p.foot + q[1] - 35 }; }
  /** The lantern: brass, and the ember in it as bright as it still is. */
  lantern(g: Ink, x: number, y: number, ember: number, t: number, still: boolean): void {
    const X = Math.round(x) - 2;
    const Y = Math.round(y) - 3;
    g.fillStyle = '#1a1018'; g.fillRect(X - 1, Y, 6, 7); g.fillRect(X + 1, Y - 2, 2, 2);
    g.fillStyle = '#a97a3a'; g.fillRect(X, Y, 4, 1); g.fillRect(X, Y + 6, 4, 1);
    g.fillStyle = '#e8bd6a'; g.fillRect(X + 1, Y, 1, 1);
    const beat = still ? 0 : Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.5;
    if (ember <= 0) { g.fillStyle = '#3a333e'; g.fillRect(X, Y + 1, 4, 5); g.fillStyle = '#5a525e'; g.fillRect(X + 1, Y + 4, 2, 1); return; }
    const low = ember < 0.25;
    g.fillStyle = low ? '#5a2018' : '#c4481c'; g.fillRect(X, Y + 1, 4, 5);
    const h = Math.max(1, Math.round(1 + ember * 3.4 + beat * 0.6));
    g.fillStyle = low ? '#c4481c' : '#ff9a34'; g.fillRect(X, Y + 6 - h, 4, h);
    if (!low) { g.fillStyle = '#ffe9a8'; g.fillRect(X + 1, Y + 6 - Math.max(1, h - 1), 2, Math.max(1, h - 1)); }
  }
  /** What is in their hand: swung through an arc, thrust, held out, or shouldered while they walk. */
  held(g: Ink, art: HearthArt, p: Wanderer, id: string, x: number, y: number): void {
    const s = p.swing;
    const f = p.facing;
    let a = -0.5;
    let hx = 7;
    let hy = -14;
    let out = 7;
    if (s) {
      const q = Math.min(1, s.t / s.time);
      if (s.how === 'arms') { const e = q < 0.24 ? -1.9 + q * 0.6 : -1.75 + 3.3 * Math.min(1, ((q - 0.24) / 0.4) ** 0.7); a = e; out = 10; hx = 4 + Math.cos(e) * 3; } else if (s.how === 'tool') { a = -1.5 + 2.3 * Math.sin(Math.min(1, q * 1.15) * Math.PI * 0.5) - (q > 0.7 ? (q - 0.7) * 1.4 : 0); out = 8; } else { a = f > 0 ? s.angle : Math.PI - s.angle; out = s.how === 'thrust' ? 6 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 9 : 8; hx = 3; }
    } else if (p.climb !== null) return;
    else if (p.anim.name === 'walk') { hy += p.anim.frame % 4 < 2 ? 0 : 1; a = -0.75; }
    g.save();
    g.translate(Math.round(x) + hx * f, Math.round(y) + hy);
    g.scale(f, 1);
    // Item pictures point up and to the right; that is turned to lie along the arm.
    g.rotate(a + Math.PI / 4);
    g.translate(out * 0.707, -out * 0.707);
    drawItem(g, art, id, -8, -8);
    g.restore();
  }
}
/** The arc a blade leaves: a few arcs of pixels, bright at its edge. */
export function drawArc(g: Ink, x: number, y: number, f: number, reach: number, high: number, q: number, color: string): void {
  if (q < 0.2 || q > 0.75) return;
  const k = (q - 0.2) / 0.55;
  const a1 = -1.75 + 3.1 * Math.min(1, k * 1.6);
  const a0 = a1 - 1.25 * (1 - k * 0.6);
  const ry = Math.min(reach, high * 0.72 + 6);
  for (let i = 0; i < 26; i++) {
    const a = a0 + ((a1 - a0) * i) / 25;
    const e = i / 25;
    for (let j = 0; j < 4; j++) {
      const r = 1 - j * 0.07;
      g.globalAlpha = (1 - k) * e * (j === 0 ? 1 : 0.5 - j * 0.1);
      g.fillStyle = j === 0 ? '#fff6e0' : color;
      g.fillRect(Math.round(x + Math.cos(a) * reach * r * f), Math.round(y + Math.sin(a) * ry * r), 2, 2);
    }
  }
  g.globalAlpha = 1;
}
