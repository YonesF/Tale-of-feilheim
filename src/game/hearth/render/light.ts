/**
 * Light (T-176): one number a tile for red, green and blue, spread from the sky and from every lamp in view by a few
 * sweeps, then laid over the finished picture as a small image scaled up. Rock swallows it, air hardly does.
 */
import { CELLS, DIM, GLOW, TILES, WALL_KIND } from '../data/tiles.ts';
import { objOf } from '../data/objects.ts';
import type { World } from '../world.ts';
import { canvas, inkOf, type Ink } from './art.ts';

const PAD = 14;
/** Roofs: however thick, one looks at their outside. */
const SLATES = new Uint8Array(256);
for (const t of TILES) if (t?.look.k === 'roof') SLATES[t.n] = 1;
export const TONES: Readonly<Record<string, readonly [number, number, number]>> = { warm: [1, 0.74, 0.44], cold: [0.62, 0.8, 1], violet: [0.78, 0.56, 1], green: [0.6, 1, 0.66], white: [0.92, 0.94, 1] };
export interface Lamp { readonly x: number; readonly y: number; /** 0 to 15 tiles or so. */ readonly r: number; readonly tone: readonly [number, number, number] }

export class Light {
  private readonly w: World;
  private cols = 0;
  private rows = 0;
  private v = new Float32Array(0);
  private lose = new Float32Array(0);
  private c = canvas(1, 1);
  private g = inkOf(this.c);
  private img: ImageData | null = null;
  private c0 = 0;
  private r0 = 0;
  constructor(w: World) { this.w = w; }
  /**
   * Works out the light of a view. `sky` 0–1 how bright the day is and its colour; `lamps` whatever moves and glows
   * (the player's ember, sparks, foes); things and tiles that glow are found here.
   */
  read(camX: number, camY: number, w: number, h: number, sky: readonly [number, number, number], lamps: readonly Lamp[], t: number, still: boolean): void {
    const { w: world } = this;
    const cols = Math.ceil(w / 16) + 1 + PAD * 2;
    const rows = Math.ceil(h / 16) + 1 + PAD * 2;
    if (cols !== this.cols || rows !== this.rows) { this.cols = cols; this.rows = rows; this.v = new Float32Array(cols * rows * 3); this.lose = new Float32Array(cols * rows); this.c = canvas(cols, rows); this.g = inkOf(this.c); this.img = this.g.createImageData(cols, rows); }
    const c0 = (this.c0 = Math.floor(camX / 16) - PAD);
    const r0 = (this.r0 = Math.floor(camY / 16) - PAD);
    const { v, lose } = this;
    v.fill(0);
    const W = world.cols;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = c0 + x;
      const r = r0 + y;
      const i = y * cols + x;
      if (c < 0 || c >= W || r >= world.rows) { lose[i] = 0.4; continue; }
      if (r < 0) { lose[i] = 0.05; v[i * 3] = sky[0]; v[i * 3 + 1] = sky[1]; v[i * 3 + 2] = sky[2]; continue; }
      const k = r * W + c;
      const n = world.tile[k]!;
      const solid = CELLS[n] === 1;
      lose[i] = solid ? DIM[n]! * 0.052 + 0.05 : world.water[k]! > 3 ? 0.105 : 0.058;
      if (!solid) { const wall = WALL_KIND[world.wall[k]!]!; if ((wall === 0 && r < world.top[c]! + 40) || (wall === 3 && r < world.top[c]! + 6)) { const q = wall === 3 ? 0.85 : 1; v[i * 3] = sky[0] * q; v[i * 3 + 1] = sky[1] * q; v[i * 3 + 2] = sky[2] * q; } }
      const glow = GLOW[n]!;
      if (glow) this.add(i, glow / 15, n >= 32 && n < 48 ? TONES[n === 36 || n === 37 || n === 38 || n === 45 ? 'warm' : 'cold']! : n === 24 ? TONES.violet! : TONES.warm!);
    }
    for (const t0 of world.things.values()) {
      if (t0.c < c0 - 3 || t0.c > c0 + cols || t0.r < r0 - 4 || t0.r > r0 + rows) continue;
      const o = objOf(t0.k);
      if (!o.light || t0.d?.out || (o.machine && !t0.d?.on)) continue;
      const lit = o.id === 'camp-ring' ? (t0.d?.lit ? 11 : 0) : o.light[0];
      if (!lit) continue;
      const x = t0.c + (o.w - 1) / 2 - c0;
      const y = t0.r + (o.h > 2 ? 1 : (o.h - 1) / 2) - r0;
      const beat = still || o.fps < 5 ? 1 : 0.93 + 0.07 * Math.sin(t * 7 + t0.id * 2.1) * Math.sin(t * 3.1 + t0.id);
      this.lamp(x, y, (lit / 15) * beat * (o.light[1] === 'warm' ? 1.16 : 1.06), TONES[o.light[1]]!);
    }
    for (const l of lamps) this.lamp(l.x / 16 - 0.5 - c0, l.y / 16 - 0.5 - r0, l.r / 15, l.tone);
    // Four sweeps carry every light to where it ends.
    for (let pass = 0; pass < 2; pass++) { this.sweep(1); this.sweep(-1); }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const c = c0 + x;
      const r = r0 + y;
      if (c < 0 || c >= W || r < 0 || r >= world.rows || !SLATES[world.tile[r * W + c]!] || r > world.top[c]! + 2) continue;
      const j = (y * cols + x) * 3;
      for (let k = 0; k < 3; k++) v[j + k] = Math.max(v[j + k]!, sky[k]! * 0.84);
    }
    const p = this.img!.data;
    for (let i = 0, j = 0, q = 0; i < cols * rows; i++, j += 3, q += 4) {
      p[q] = tone(v[j]!); p[q + 1] = tone(v[j + 1]!); p[q + 2] = tone(v[j + 2]! + 0.018); p[q + 3] = 255;
    }
    this.g.putImageData(this.img!, 0, 0);
  }
  private add(i: number, k: number, t: readonly [number, number, number]): void { const { v } = this; for (let q = 0; q < 3; q++) v[i * 3 + q] = Math.max(v[i * 3 + q]!, k * t[q]!); }
  /** A lamp between four tiles is shared by them, so that one carried along does not jump. */
  private lamp(x: number, y: number, k: number, t: readonly [number, number, number]): void {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) { if (X + a < 0 || Y + b < 0 || X + a >= this.cols || Y + b >= this.rows) continue; const d = Math.hypot(X + a - x, Y + b - y); this.add((Y + b) * this.cols + X + a, Math.max(0, k - d * 0.062), t); }
  }
  private sweep(dir: 1 | -1): void {
    const { cols, rows, v, lose } = this;
    const n = cols * rows;
    const up = cols * dir;
    for (let q = 0; q < n; q++) {
      const i = dir > 0 ? q : n - 1 - q;
      const x = i % cols;
      const l = lose[i]!;
      const side = dir > 0 ? x > 0 : x < cols - 1;
      const far = dir > 0 ? x < cols - 1 : x > 0;
      const above = i - up >= 0 && i - up < n;
      for (let k = 0; k < 3; k++) {
        const j = i * 3 + k;
        let m = v[j]!;
        if (side) { const a = v[j - 3 * dir]! - l; if (a > m) m = a; }
        if (above) {
          const a = v[j - up * 3]! - l; if (a > m) m = a;
          if (side) { const b = v[j - (up + dir) * 3]! - l * 1.4; if (b > m) m = b; }
          if (far) { const b = v[j - (up - dir) * 3]! - l * 1.4; if (b > m) m = b; }
        }
        v[j] = m;
      }
    }
  }
  /** How bright a place is, 0 to 1, for whatever must know: foes, plants, the photographer. */
  at(c: number, r: number): number { const x = c - this.c0; const y = r - this.r0; if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return 0; const i = (y * this.cols + x) * 3; return Math.max(this.v[i]!, this.v[i + 1]!, this.v[i + 2]!); }
  draw(g: Ink, camX: number, camY: number): void {
    g.save();
    g.globalCompositeOperation = 'multiply';
    g.imageSmoothingEnabled = true;
    g.drawImage(this.c, this.c0 * 16 - camX, this.r0 * 16 - camY, this.cols * 16, this.rows * 16);
    g.restore();
    g.imageSmoothingEnabled = false;
  }
}
const LUT = new Uint8Array(1025);
for (let i = 0; i <= 1024; i++) { const x = i / 1024; LUT[i] = Math.round(255 * Math.min(1, 0.045 + 1.02 * (1 - (1 - x) ** 2) * (0.62 + 0.38 * x))); }
const tone = (x: number): number => LUT[x <= 0 ? 0 : x >= 1 ? 1024 : (x * 1024) | 0]!;
