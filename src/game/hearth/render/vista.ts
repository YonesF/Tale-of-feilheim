/** The picture behind the list of worlds (T-176): one fire on a hill, colour as far as its light goes, and ash beyond. */
import { reducedMotion } from '../../../scripts/settings.ts';
import { WEATHER } from '../rules/weather.ts';
import { drawAt, SHEETS, type HearthArt } from './art.ts';
import { Sky } from './sky.ts';
import { vfbm } from '../gen/noise.ts';

export class Vista {
  private readonly cv: HTMLCanvasElement;
  private readonly art: HearthArt;
  private readonly sky: Sky;
  private readonly far = document.createElement('canvas');
  private readonly near = document.createElement('canvas');
  private raf = 0;
  private t = 0;
  private last = 0;
  private readonly sparks: { x: number; y: number; vx: number; vy: number; t: number }[] = [];
  constructor(cv: HTMLCanvasElement, art: HearthArt) {
    this.cv = cv;
    this.art = art;
    this.sky = new Sky(art);
    this.sky.step(1, 0);
    const loop = (now: number) => { this.raf = requestAnimationFrame(loop); if (now - this.last < 30) return; const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (!reducedMotion() || this.t === 0) this.t += dt; this.draw(dt); };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void { cancelAnimationFrame(this.raf); }
  private hill(x: number, w: number, h: number): number { const d = (x - w * 0.5) / w; return Math.round(h * 0.8 + d * d * h * 0.34 + (vfbm(77, 3, x, 0, 60, 1, 3) - 0.5) * 16); }
  private scene(k: CanvasRenderingContext2D, w: number, h: number, ash: boolean): void {
    const { art, t } = this;
    this.sky.draw(k, w, h, 900 + t * 3, Math.round(h * 0.78), 0.605, t, WEATHER.clear!, ash);
    const cx = Math.round(w * 0.5);
    const img = ash ? art.grounds.ash : art.grounds.as;
    const trees: [string, number, boolean][] = [['tree-oak.0', -0.4, false], ['tree-birch.1', -0.33, true], ['tree-oak.2', -0.25, false], ['tree-rust.1', 0.24, true], ['tree-oak.1', 0.33, false], ['tree-rust.0', 0.42, false], ['tree-birch.0', 0.16, false], ['tree-birch.2', -0.17, true]];
    for (const [n, d, flip] of trees) { const x = Math.round(cx + d * w); drawAt(k, ash ? art.trees.ash : art.trees.as, SHEETS.trees, n, x, this.hill(x, w, h) + 3 - (SHEETS.trees.at[n]?.[3] ?? 100) + (SHEETS.trees.at[n]?.[5] ?? 0), flip, 16); }
    // The hill itself, out of the meadow's own ground.
    for (let x = 0; x < w; x++) { const y = this.hill(x, w, h); k.drawImage(img, (x % 128) + 4, HILL_Y, 1, Math.min(120, h - y), x, y, 1, Math.min(120, h - y)); k.fillStyle = ash ? '#8b8a90' : '#a8b85a'; k.fillRect(x, y, 1, 1); k.fillStyle = ash ? '#6a6970' : '#6f8a3c'; k.fillRect(x, y + 1, 1, 1 + (x * 7 % 3)); }
    const th = art.things;
    const lift = (n: string) => (SHEETS.things.at[n]?.[3] ?? 32) - (SHEETS.things.at[n]?.[5] ?? 0);
    const put = (n: string, dx: number, flip = false) => { const x = cx + dx; drawAt(k, ash ? th.ash : th.as, SHEETS.things, n, x, this.hill(x + 8, w, h) + 2 - lift(n), flip, 16); };
    for (const [n, dx, f] of [['timber-bench', -58, false], ['timber-chest', 46, false], ['flax', -86, false], ['flax', 82, true], ['bush-honeyberry', -120, false], ['stone-heap', 112, false]] as const) { const name = SHEETS.things.at[n] ? n : `${n}.0`; if (SHEETS.things.at[name]) put(name, dx, f); }
  }
  private draw(dt: number): void {
    const box = this.cv.parentElement!;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(box.clientWidth * dpr);
    const H = Math.round(box.clientHeight * dpr);
    if (!W || !H) return;
    const s = Math.max(1, Math.round(Math.max(W / 560, H / 300)));
    const w = Math.ceil(W / s);
    const h = Math.ceil(H / s);
    if (this.cv.width !== w || this.cv.height !== h) for (const c of [this.cv, this.far, this.near]) { c.width = w; c.height = h; }
    this.cv.style.width = `${(w * s) / dpr}px`;
    this.cv.style.height = `${(h * s) / dpr}px`;
    const k = this.cv.getContext('2d')!;
    const a = this.near.getContext('2d')!;
    for (const c of [k, a]) c.imageSmoothingEnabled = false;
    this.scene(k, w, h, true);
    k.fillStyle = '#0b0a16a8';
    k.fillRect(0, 0, w, h);
    const cx = Math.round(w * 0.5);
    const top = this.hill(cx, w, h);
    const R = Math.min(w, h * 1.6) * 0.31 + Math.sin(this.t * 0.7) * 2;
    a.globalCompositeOperation = 'source-over';
    this.scene(a, w, h, false);
    // Kept only where the light falls, with an edge that smoulders in steps.
    a.globalCompositeOperation = 'destination-in';
    a.fillStyle = '#000';
    a.beginPath();
    for (let y = -Math.ceil(R); y <= R; y++) { const j = (vfbm(5, 9, y, this.t * 6, 9, 9, 2) - 0.5) * 9; const q = Math.sqrt(Math.max(0, R * R - y * y)) + j; if (q > 0) a.rect(Math.round(cx - q), top - 18 + y, Math.round(q * 2), 1); }
    a.fill();
    a.globalCompositeOperation = 'source-over';
    k.drawImage(this.near, 0, 0);
    for (let y = -Math.ceil(R); y <= R; y += 1) { const j = (vfbm(5, 9, y, this.t * 6, 9, 9, 2) - 0.5) * 9; const q = Math.sqrt(Math.max(0, R * R - y * y)) + j; if (q <= 0) continue; for (const f of [-1, 1]) { const n = vfbm(8, 4, y * f, this.t * 14, 3, 3, 1); if (n < 0.45) continue; k.fillStyle = n > 0.7 ? '#ffd98a' : '#e0702c'; k.fillRect(Math.round(cx + f * q), top - 18 + y, 1, 1); } }
    // The fire.
    const l = SHEETS.things.at['hearth.0'] ? `hearth.${6 + (Math.floor(this.t * 9) % 6)}` : 'hearth';
    const f = SHEETS.things.at[l]!;
    k.globalCompositeOperation = 'lighter';
    for (const [r, c] of [[R * 0.75, 0.1], [R * 0.45, 0.13], [R * 0.22, 0.2]] as const) { const q = k.createRadialGradient(cx, top - 16, 0, cx, top - 16, r); q.addColorStop(0, `rgba(255,150,60,${c})`); q.addColorStop(1, 'rgba(255,110,30,0)'); k.fillStyle = q; k.fillRect(0, 0, w, h); }
    k.globalCompositeOperation = 'source-over';
    k.drawImage(this.art.things.as, f[0], f[1], f[2], f[3], Math.round(cx - f[2] / 2), top + 3 - f[3], f[2], f[3]);
    if (!reducedMotion() && Math.random() < 0.35) this.sparks.push({ x: cx + (Math.random() - 0.5) * 12, y: top - 26, vx: (Math.random() - 0.5) * 9, vy: -14 - Math.random() * 18, t: 0 });
    for (const q of this.sparks) { q.t += dt; q.x += (q.vx + Math.sin(this.t * 2 + q.y * 0.1) * 6) * dt; q.y += q.vy * dt; k.fillStyle = q.t < 1 ? '#ffe28a' : q.t < 2.4 ? '#ff8a34' : '#9a3a24'; k.fillRect(Math.round(q.x), Math.round(q.y), 1, 1); }
    while (this.sparks[0] && this.sparks[0].t > 4) this.sparks.shift();
  }
}
const HILL_Y = 24;
