/** Air (T-176): the sky by the hour, the lands far off, and what falls out of it. Drawn once in colour and once without. */
import { DAY } from '../data/balance.ts';
import { landN } from '../data/lands.ts';
import type { Weather } from '../rules/weather.ts';
import type { SeasonId } from '../data/year.ts';
import { canvas, inkOf, SHEETS, type HearthArt, type Ink } from './art.ts';
import { dressHill } from './season.ts';

type RGB = readonly [number, number, number];
const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** The hour, and the sky at the top, in the middle and at the hills. */
const HOURS: readonly (readonly [number, RGB, RGB, RGB])[] = ([
  [0, '#4a5a8c', '#c98a8a', '#ffd09a'], [0.07, '#5b8fc0', '#a5c8d4', '#ffe9c2'], [0.2, '#4f97cf', '#92c8dc', '#dcefe0'], [0.42, '#4b8fca', '#93c4d8', '#e6eccf'],
  [0.56, '#5a7fb8', '#c0b0b4', '#ffd79c'], [0.62, '#4b4a86', '#c4687a', '#ffa566'], [0.68, '#23224e', '#5f3a68', '#c0616a'], [0.74, '#0c1030', '#1c2150', '#3a3868'],
  [0.86, '#080b24', '#141b44', '#2a3060'], [0.94, '#1b2150', '#4a3f70', '#96647c'], [1, '#4a5a8c', '#c98a8a', '#ffd09a'],
] as const).map(([h, a, b, c]) => [h, rgb(a), rgb(b), rgb(c)] as const);
const lerp3 = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const css = (c: RGB, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export function skyAt(h: number): readonly [RGB, RGB, RGB] {
  let i = 0;
  while (i < HOURS.length - 2 && HOURS[i + 1]![0] <= h) i++;
  const a = HOURS[i]!;
  const b = HOURS[i + 1]!;
  const k = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0])));
  return [lerp3(a[1], b[1], k), lerp3(a[2], b[2], k), lerp3(a[3], b[3], k)];
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rnd = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export class Sky {
  private readonly art: HearthArt;
  /** The sky's gradient, dithered and one pixel for one, painted again as the hour turns. */
  private readonly back = [canvas(8, 8), canvas(8, 8)] as const;
  private readonly keys = ['', ''];
  private readonly cloud: HTMLCanvasElement[] = [];
  private readonly dyed = new Map<string, { c: HTMLCanvasElement; key: string }>();
  private readonly views = new Map<string, { c: HTMLCanvasElement; key: string }>();
  private season: SeasonId = 'high';
  /** The hills in this season's colours, and the one being dyed. */
  private hills = new Map<string, HTMLCanvasElement>();
  /** Next season's hills, until those in view are ready. */
  private coming: { season: SeasonId; hills: Map<string, HTMLCanvasElement> } | null = null;
  private dyeing: { name: string; go: Generator<void, HTMLCanvasElement> } | null = null;
  private from = 1;
  private to = 1;
  private k = 1;
  constructor(art: HearthArt) { this.art = art; for (let i = 0; i < 5; i++) this.cloud.push(makeCloud(i)); }
  /** Which land is behind the player; the views change over in a couple of seconds. */
  step(land: number, dt: number): void {
    if (land !== this.to && this.k >= 1) { this.from = this.to; this.to = land; this.k = 0; }
    this.k = Math.min(1, this.k + dt * 0.45);
    this.dye();
  }
  /** Another season: the hills are dyed again a strip at a time, those in view first, and hang there once they are done. */
  wear(season: SeasonId, now: boolean): void {
    this.dyeing = null;
    this.coming = { season, hills: new Map() };
    if (now || season === 'high') this.hang();
  }
  private hang(): void { if (!this.coming) return; this.season = this.coming.season; this.hills = this.coming.hills; this.coming = null; this.views.clear(); }
  private dye(): void {
    const season = this.coming?.season ?? this.season;
    const hills = this.coming?.hills ?? this.hills;
    if (season === 'high') return;
    if (!this.dyeing) {
      const seen = [this.to, this.from].flatMap((n) => [`${landN(n).id}.far`, `${landN(n).id}.near`]);
      if (this.coming && seen.every((q) => hills.has(q))) { this.hang(); return; }
      const name = [...seen, ...Object.keys(SHEETS.plates.at)].find((q) => !hills.has(q));
      if (!name) return;
      this.dyeing = { name, go: dressHill(this.art.plates.as, SHEETS.plates.at[name]!, season) };
    }
    const q = this.dyeing.go.next();
    if (q.done) { hills.set(this.dyeing.name, q.value); this.dyeing = null; }
  }
  private hill(name: string): HTMLCanvasElement {
    let c = this.hills.get(name);
    if (c) return c;
    const go = !this.coming && this.dyeing?.name === name ? this.dyeing.go : dressHill(this.art.plates.as, SHEETS.plates.at[name]!, this.season);
    if (!this.coming && this.dyeing?.name === name) this.dyeing = null;
    for (;;) { const q = go.next(); if (q.done) { c = q.value; break; } }
    this.hills.set(name, c);
    return c;
  }
  jump(land: number): void { this.from = this.to = land; this.k = 1; }
  draw(g: Ink, w: number, h: number, camX: number, horizon: number, hour: number, t: number, weather: Weather, ash: boolean): void {
    const [a, b, c] = skyAt(hour);
    const i = ash ? 1 : 0;
    const key = `${w}x${h}:${Math.round(hour * 500)}:${weather.id}`;
    const bg = this.back[i]!;
    if (this.keys[i] !== key) { this.keys[i] = key; this.paintSky(bg, w, h, a, b, c, weather.dim, ash); }
    g.drawImage(bg, 0, 0);
    const night = hour > 0.66 && hour < 0.96 ? Math.min(1, (hour - 0.66) / 0.08, (0.96 - hour) / 0.06) : 0;
    if (night > 0.02) for (let s = 0; s < 90; s++) {
      const x = Math.floor(rnd(s) * (w + 40) - 20 - ((camX * 0.02) % 1));
      const y = Math.floor(rnd(s + 200) * h * 0.72);
      const tw = 0.55 + 0.45 * Math.sin(t * (0.8 + rnd(s + 9) * 2) + s);
      g.fillStyle = ash ? `rgba(226,226,236,${night * tw * 0.3})` : s % 9 === 0 ? `rgba(255,226,180,${night * tw})` : `rgba(224,234,255,${night * tw * 0.85})`;
      g.fillRect(x, y, 1, 1);
      if (s % 13 === 0 && tw > 0.8 && !ash) { g.globalAlpha = 0.4 * night; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); g.globalAlpha = 1; }
    }
    // Sun by day, moon by night, each on its own arc.
    const day = hour < 0.67;
    const p = day ? (hour + 0.03) / 0.7 : (hour - 0.67) / 0.31;
    const sx = Math.round(w * (0.08 + 0.84 * p));
    const sy = Math.round(h * 0.62 - Math.sin(Math.max(0, Math.min(1, p)) * Math.PI) * h * 0.5);
    if (weather.dim < 0.22) this.orb(g, sx, sy, day, ash, weather.dim);
    const many = weather.dim >= 0.22 ? 12 : 7;
    for (let n = 0; n < many; n++) {
      const img = this.clouds(n % 5, ash, b, c, night, weather.dim);
      const span = w + 300;
      const x = ((((n * 137 + t * (1.2 + (n % 3) * 0.7) * (0.6 + weather.wind)) - camX * (0.03 + (n % 3) * 0.02)) % span) + span) % span - 150;
      const y = 8 + (n * 53) % Math.round(h * 0.38);
      g.globalAlpha = (many > 7 ? 0.95 : 0.86) * (1 - night * 0.45) * (n % 2 ? 0.78 : 1);
      g.drawImage(img, Math.round(x), y);
    }
    g.globalAlpha = 1;
    const dark = Math.min(0.78, night * 0.66 + weather.dim * 0.3);
    this.plate(g, 'far', w, h, camX * 0.12, horizon, ash, c, 0.3 + weather.dim * 0.8, dark);
    this.plate(g, 'near', w, h, camX * 0.3, horizon, ash, c, 0.1 + weather.dim * 0.6, dark);
  }
  /** A cloud in this hour's colours: its crown takes the light, its belly the sky behind it. */
  private clouds(n: number, ash: boolean, mid: RGB, low: RGB, night: number, dim: number): HTMLCanvasElement {
    const id = `${n}:${ash ? 1 : 0}`;
    const key = [...mid, ...low].map((v) => v >> 3).join() + `:${Math.round(night * 8)}:${Math.round(dim * 20)}`;
    let q = this.dyed.get(id);
    if (q?.key === key) return q.c;
    const src = this.cloud[n]!;
    if (!q) { q = { c: canvas(src.width, src.height), key }; this.dyed.set(id, q); }
    q.key = key;
    const crown = lerp3(lerp3([255, 253, 246], low, 0.22 + night * 0.3), [44, 50, 84], night * 0.72);
    const belly = lerp3(lerp3(mid, [96, 112, 150], 0.34), [16, 18, 44], night * 0.6);
    const steps = [0, 1, 2, 3, 4].map((i) => {
      let k = lerp3(belly, crown, [0, 0.3, 0.58, 0.82, 1][i]!);
      if (dim >= 0.22) k = lerp3(k, [58 + i * 13, 64 + i * 14, 82 + i * 15], Math.min(0.92, dim * 2.4));
      if (ash) { const l = (k[0] * 0.34 + k[1] * 0.5 + k[2] * 0.16) * 0.5 + 84; k = [l, l, l * 1.03 + 2]; }
      return k;
    });
    const g = inkOf(q.c);
    const img = inkOf(src).getImageData(0, 0, src.width, src.height);
    for (let o = 0; o < img.data.length; o += 4) if (img.data[o + 3]) { const k = steps[img.data[o]!]!; for (let i = 0; i < 3; i++) img.data[o + i] = k[i]!; }
    g.putImageData(img, 0, 0);
    return q.c;
  }
  /** A far view under this hour's air: hazed toward the sky at the hills and darkened by the night, kept until either turns. */
  private hazed(name: string, ash: boolean, air: RGB, haze: number, dark: number): HTMLCanvasElement {
    const id = `${name}:${ash ? 1 : 0}`;
    const key = `${air[0] >> 2}:${air[1] >> 2}:${air[2] >> 2}:${Math.round(haze * 40)}:${Math.round(dark * 40)}`;
    let q = this.views.get(id);
    if (q?.key === key) return q.c;
    const at = SHEETS.plates.at[name]!;
    if (!q) { if (this.views.size > 10) this.views.clear(); q = { c: canvas(at[2], at[3] + 1), key }; this.views.set(id, q); }
    q.key = key;
    const g = inkOf(q.c);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, q.c.width, q.c.height);
    if (!ash && this.season !== 'high') g.drawImage(this.hill(name), 0, 0); else g.drawImage(ash ? this.art.plates.ash : this.art.plates.as, at[0], at[1], at[2], at[3], 0, 0, at[2], at[3]);
    g.globalCompositeOperation = 'source-atop';
    if (ash) { g.fillStyle = `rgba(178,178,190,${haze})`; g.fillRect(0, 0, at[2], at[3]); } else { g.fillStyle = css(air, haze); g.fillRect(0, 0, at[2], at[3]); }
    g.fillStyle = `rgba(12,14,38,${dark})`;
    g.fillRect(0, 0, at[2], at[3]);
    return q.c;
  }
  private plate(g: Ink, which: 'far' | 'near', w: number, h: number, off: number, horizon: number, ash: boolean, air: RGB, haze: number, dark: number): void {
    const rest = h * 0.6;
    const y = Math.round(which === 'far' ? rest - 104 + (horizon - rest) * 0.34 : rest - 84 + (horizon - rest) * 0.56);
    if (y > h) return;
    for (const [n, al] of this.k >= 1 ? [[this.to, 1] as const] : [[this.from, 1] as const, [this.to, this.k * this.k * (3 - 2 * this.k)] as const]) {
      const img = this.hazed(`${landN(n).id}.${which}`, ash, air, haze, dark);
      const x0 = -(((Math.round(off) % img.width) + img.width) % img.width);
      g.globalAlpha = al;
      for (let x = x0; x < w; x += img.width) {
        g.drawImage(img, x, y);
        // Its last row goes on down, so that no gap opens under it.
        const foot = y + img.height - 1;
        if (foot < h) g.drawImage(img, 0, img.height - 2, img.width, 1, x, foot, img.width, h - foot);
      }
    }
    g.globalAlpha = 1;
  }
  private orb(g: Ink, x: number, y: number, day: boolean, ash: boolean, dim: number): void {
    const r = day ? 9 : 8;
    const core = ash ? '#d6d5dc' : day ? '#fff6d2' : '#e8eefc';
    const halo: RGB = ash ? [214, 213, 222] : day ? [255, 222, 150] : [150, 180, 255];
    const k = 1 - dim;
    for (const [q, a] of [[r + 22, 0.05], [r + 13, 0.08], [r + 6, 0.13]] as const) { g.fillStyle = css(halo, a * k); disc(g, x, y, q); }
    g.globalAlpha = 0.35 + 0.65 * k;
    g.fillStyle = core;
    disc(g, x, y, r);
    if (!day) { g.fillStyle = ash ? '#bdbcc6' : '#b9c6e6'; for (const [i, j, q] of [[-3, -2, 2], [2, 3, 1.6], [3, -4, 1], [-1, 5, 1]] as const) disc(g, x + i, y + j, q); } else if (!ash) { g.fillStyle = '#fffdf0'; disc(g, x - 1, y - 1, r - 3); }
    g.globalAlpha = 1;
  }
  private paintSky(c: HTMLCanvasElement, w: number, h: number, a: RGB, b: RGB, d: RGB, dim: number, ash: boolean): void {
    c.width = w;
    c.height = h;
    const g = inkOf(c);
    // The dither repeats every four pixels across, so a strip that wide is painted and laid out over the whole width.
    const img = g.createImageData(4, h);
    const p = img.data;
    const grey: RGB = [128, 134, 150];
    const bright = (a[0] + a[1] + a[2]) / 765;
    for (let y = 0; y < h; y++) {
      const v = Math.min(1, y / (h * 0.82));
      let k = v < 0.5 ? lerp3(a, b, v * 2) : lerp3(b, d, v * 2 - 1);
      if (dim) k = lerp3(k, [grey[0] * (0.3 + bright), grey[1] * (0.3 + bright), grey[2] * (0.3 + bright)], Math.min(0.85, dim * 1.8));
      if (ash) { const l = (k[0] * 0.34 + k[1] * 0.5 + k[2] * 0.16) * 0.62 + 62; k = [l, l, l * 1.05 + 2]; }
      for (let x = 0; x < 4; x++) {
        // Ordered dither between steps of six keeps the bands from showing.
        const q = (BAYER[(y & 3) * 4 + x]! / 16 - 0.5) * 6;
        const o = (y * 4 + x) * 4;
        for (let i = 0; i < 3; i++) p[o + i] = Math.round((k[i]! + q) / 5) * 5;
        p[o + 3] = 255;
      }
    }
    const strip = canvas(4, h);
    inkOf(strip).putImageData(img, 0, 0);
    g.fillStyle = g.createPattern(strip, 'repeat-x')!;
    g.fillRect(0, 0, w, h);
  }
}
export function disc(g: Ink, x: number, y: number, r: number): void { for (let j = -Math.ceil(r); j <= r; j++) { const k = Math.floor(Math.sqrt(Math.max(0, r * r - j * j))); if (k > 0 || j === 0) g.fillRect(x - k, y + j, k * 2 + 1, 1); } }
/** A cloud as light on heaped spheres: five steps of shade in it, kept as grey, and coloured by the hour when it is drawn. */
function makeCloud(n: number): HTMLCanvasElement {
  const W = 150;
  const H = 46;
  const c = canvas(W, H);
  const g = inkOf(c);
  const puffs: (readonly [number, number, number])[] = [];
  const long = 42 + rnd(n * 13 + 1) * 24;
  for (let i = 0; i < 15; i++) {
    const u = i / 14 - 0.5;
    const swell = Math.sqrt(Math.max(0, 1 - u * u * 4)) * (0.72 + rnd(n * 31 + i) * 0.5);
    const r = 4 + swell * 11;
    puffs.push([W / 2 + u * 2 * long + (rnd(n * 17 + i) - 0.5) * 7, H - 11 - r * 0.62 - rnd(n * 5 + i * 3) * 7 * swell, r]);
    if (i % 3 === 1) puffs.push([W / 2 + u * 2 * long, H - 10, r * 0.6]);
  }
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let best = -1;
    let lit = 0;
    for (const [px, py, r] of puffs) {
      const dx = x - px;
      const dy = (y - py) * 1.12;
      const z2 = r * r - dx * dx - dy * dy;
      if (z2 <= 0) continue;
      const z = Math.sqrt(z2) + r * 0.25;
      if (z > best) { best = z; lit = (-dx * 0.5 - dy * 0.78 + Math.sqrt(z2) * 0.38) / r; }
    }
    const floor = H - 8 - Math.round(rnd(n * 91 + (x >> 2)) * 2);
    if (best < 0 || y > floor) continue;
    const deep = Math.max(0, (y - (H - 22)) / 14);
    const v = Math.max(0, Math.min(4, Math.floor((lit * 0.62 + 0.55 - deep * 0.5) * 5 + BAYER[(y & 3) * 4 + (x & 3)]! / 16 - 0.5)));
    const o = (y * W + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = v;
    img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}
/** Rain, snow, ash, leaves and petals: every drop's place follows from its number and the clock, so none is ever kept. */
export function drawFall(g: Ink, w: number, h: number, camX: number, camY: number, t: number, q: Weather, ash: boolean, open: (x: number, y: number) => boolean): void {
  if (!q.fall) return;
  const n = q.fall === 'rain' ? (q.wind > 1.5 ? 150 : 90) : q.fall === 'leaves' || q.fall === 'petals' ? 26 : 70;
  const speed = q.fall === 'rain' ? 330 : q.fall === 'snow' ? 26 : q.fall === 'ash' ? 20 : 24;
  const slant = q.wind * (q.fall === 'rain' ? 46 : 14);
  for (let i = 0; i < n; i++) {
    const depth = 0.7 + rnd(i) * 0.5;
    const y = (((rnd(i + 50) * 997 + t * speed * depth - camY) % (h + 30)) + h + 30) % (h + 30) - 15;
    const sway = q.fall === 'rain' ? 0 : Math.sin(t * (0.9 + rnd(i + 7)) + i) * 7;
    const x = (((rnd(i + 90) * 1873 + t * slant * depth - camX + sway) % (w + 30)) + w + 30) % (w + 30) - 15;
    if (!open(x + camX, y + camY)) continue;
    const X = Math.round(x);
    const Y = Math.round(y);
    if (q.fall === 'rain') { g.fillStyle = ash ? 'rgba(214,214,222,.32)' : 'rgba(176,208,236,.42)'; g.fillRect(X, Y, 1, 5); g.fillRect(X + 1, Y + 5, 1, 3); continue; }
    if (q.fall === 'snow') g.fillStyle = ash ? 'rgba(236,236,240,.6)' : 'rgba(250,252,255,.85)';
    else if (q.fall === 'ash') g.fillStyle = i % 9 === 0 && !ash ? 'rgba(255,150,70,.8)' : 'rgba(92,86,92,.7)';
    else if (q.fall === 'petals') g.fillStyle = ash ? 'rgba(220,218,224,.7)' : i % 3 ? '#ffc4d4' : '#fff0f0';
    else g.fillStyle = ash ? 'rgba(190,188,196,.7)' : ['#e08a34', '#c8542c', '#f0b848'][i % 3]!;
    const turn = Math.floor(t * 4 + i) % 3;
    g.fillRect(X, Y, q.fall === 'snow' || q.fall === 'ash' ? 1 + (i % 4 === 0 ? 1 : 0) : turn === 0 ? 3 : 2, turn === 1 && q.fall !== 'snow' && q.fall !== 'ash' ? 2 : 1);
  }
}
export const isDusk = (h: number): boolean => h >= DAY.dusk && h < DAY.night;
