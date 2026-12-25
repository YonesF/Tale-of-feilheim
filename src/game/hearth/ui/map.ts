/** The map (T-176): one pixel for every pace of ground that has been seen, and what is worth finding again on top. */
import { objOf } from '../data/objects.ts';
import { TILES } from '../data/tiles.ts';
import type { MaterialId } from '../data/materials.ts';
import { drawItem } from '../render/art.ts';
import { tint as who } from '../../net/company.ts';
import { esc, sign } from '../../systems/widgets.ts';
import type { HearthGame } from '../game.ts';

const GROUND: Readonly<Record<string, string>> = { mead: '#6f7a3c', rust: '#94502c', frost: '#b9cbdc', mire: '#4a5a3c', ribs: '#b5a688', glass: '#cdae72', petal: '#a8697a', cinder: '#5b3b3c', rootway: '#6b4c36', cistern: '#4b6470', lantern: '#4d5a86', kiln: '#7b3d2c', quarter: '#5e6272', quiet: '#3d3548', edge: '#0c0a14', earth: '#73573c', rubble: '#77747c', sand: '#c9ab70', ruin: '#8c8478', vault: '#a4987e' };
const ORE = ['#22222c', '#4fbf9a', '#d08a68', '#dfe8f4', '#ff8a34', '#ffd45e', '#e0344a', '#8a5ad8', '#7fa0d8', '#c8f0ff', '#d86ae0', '#e8dcc0', '#f4e6ea', '#d8d040', '#c07a54', '#fff2a8'];
const MAT: Readonly<Record<MaterialId, string>> = { timber: '#a87444', stone: '#98969e', bone: '#d8ccb0', copper: '#c87a4a', iron: '#8a93a4', silver: '#c8d4e4', ember: '#e87a34', gilded: '#e0b04a', crimson: '#b0344a', basalt: '#4c4854', obsidian: '#6a4a9a', gatesteel: '#7a90c0' };
const EXTRA: Readonly<Record<string, string>> = { thatch: '#c8a458', clay: '#b85a3c', slate: '#5a6a80', copper: '#58a088', glass: '#a8dce4', plaster: '#d8cdb8', cobble: '#908a80', hedge: '#4f7f3a', lamp: '#ffe9a8', star: '#c8f0ff', path: '#a09888' };
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const COLOR = new Uint8Array(256 * 3);
for (const t of TILES) {
  if (!t || !t.n) continue;
  const l = t.look;
  const hex = l.k === 'ground' ? GROUND[l.g] : l.k === 'ore' ? ORE[l.v] : l.k === 'farm' ? '#5a3c26' : l.k === 'line' ? '#e8b85a' : 'b' in l ? GROUND[l.b] ?? EXTRA[l.b] ?? MAT[l.b.replace(/-brick$/, '') as MaterialId] : undefined;
  COLOR.set(rgb(hex ?? '#7a7480'), t.n * 3);
}
const ZOOMS = [1, 2, 3, 4, 6];
interface Mark { x: number; y: number; icon?: string; label: string; pin?: number; faint?: boolean }
export class MapPage {
  private readonly cv: HTMLCanvasElement;
  private readonly g2: CanvasRenderingContext2D;
  private readonly land: HTMLCanvasElement;
  private readonly tip: HTMLElement;
  private readonly g: HearthGame;
  private readonly host: HTMLElement;
  private readonly ac = new AbortController();
  private z = 2;
  private x = 0;
  private y = 0;
  private raf = 0;
  private marks: Mark[] = [];
  private over: Mark | null = null;
  constructor(g: HearthGame, host: HTMLElement) {
    this.g = g;
    this.host = host;
    host.innerHTML = `<canvas></canvas><p class="hw-map-tip" hidden></p><div class="hw-map-keys"><button type="button" class="btn btn--sm btn--icon" data-z="-1" data-k="zo" aria-label="Further away">−</button><button type="button" class="btn btn--sm btn--icon" data-z="1" data-k="zi" aria-label="Closer">+</button><button type="button" class="btn btn--sm" data-see="me" data-k="sm">Me</button><button type="button" class="btn btn--sm" data-see="hearth" data-k="sh">Hearth</button></div><p class="hw-map-say">${sign('flag')} Right-click, or hold a finger down, to set a pin; again on a pin to pull it out.</p>`;
    this.cv = host.querySelector('canvas')!;
    this.g2 = this.cv.getContext('2d')!;
    this.tip = host.querySelector('.hw-map-tip')!;
    this.land = document.createElement('canvas');
    this.paint();
    this.x = g.me.cx / 16;
    this.y = g.me.cy / 16;
    this.z = host.clientWidth > 900 ? 3 : 2;
    this.collect();
    this.wire();
    const loop = () => { this.draw(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }
  stop(): void { cancelAnimationFrame(this.raf); this.ac.abort(); }
  nudge(x: number, y: number): void { this.x += (x * 40) / this.z; this.y += (y * 40) / this.z; this.hold(); }
  private hold(): void { this.x = Math.max(0, Math.min(this.g.w.cols, this.x)); this.y = Math.max(0, Math.min(this.g.w.rows, this.y)); }
  private zoom(d: number): void { const i = ZOOMS.indexOf(this.z); this.z = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + d))]!; }
  private paint(): void {
    const { w, mem } = this.g;
    const { cols, rows, tile, wall, water, seen, top } = w;
    this.land.width = cols;
    this.land.height = rows;
    const k = this.land.getContext('2d')!;
    const im = k.createImageData(cols, rows);
    const p = im.data;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (!seen[i]) continue;
      const o = i * 4;
      const t = tile[i]!;
      let a = 0, b = 0, d = 0;
      if (t && t !== 19) {
        const n = t * 3;
        // A light edge where ground meets air, so that hills and caves read as shapes.
        const e = r > 0 && !tile[i - cols] ? 1.32 : (c > 0 && !tile[i - 1]) || (c < cols - 1 && !tile[i + 1]) ? 1.1 : 0.9 + ((c * 7 + r * 13) % 5) * 0.02;
        a = COLOR[n]! * e; b = COLOR[n + 1]! * e; d = COLOR[n + 2]! * e;
      } else if (water[i]! > 2) { a = 58; b = 122; d = 160; } else if (wall[i]) { const q = wall[i]! >= 32 ? 0.62 : 0.3; a = 90 * q + 14; b = 78 * q + 12; d = 84 * q + 18; } else if (r <= top[c]! + 2) { const f = Math.min(1, r / 110); a = 54 + f * 58; b = 66 + f * 54; d = 104 + f * 40; } else { a = 22; b = 19; d = 28; }
      // Remembered ground has its colour; the rest is as grey as it looks.
      if (!mem.has(c, r)) { const g = a * 0.33 + b * 0.5 + d * 0.17; a = a * 0.55 + g * 0.45; b = b * 0.55 + g * 0.45; d = d * 0.55 + g * 0.45 + 4; }
      p[o] = Math.min(255, a); p[o + 1] = Math.min(255, b); p[o + 2] = Math.min(255, d); p[o + 3] = 255;
    }
    k.putImageData(im, 0, 0);
  }
  private collect(): void {
    const { w, s } = this.g;
    const out: Mark[] = [];
    for (const z of w.sites) if (z.found) out.push({ x: z.c + z.w / 2, y: z.r + z.h / 2, icon: z.lock && !z.open ? 'cellar-key' : 'folded-map', label: `${z.name}${z.lock && !z.open ? ', sealed' : z.open ? ', opened' : ''}`, faint: !!z.open });
    for (const l of w.landings) if (l.rung || w.seen[Math.floor(l.r) * w.cols + Math.floor(l.c)]) out.push({ x: l.c, y: l.r, icon: 'bellclapper', label: l.rung ? 'A landing of the Well; its bell has been rung' : 'A landing of the Well', faint: !l.rung });
    for (const t of w.things.values()) {
      if (t.k === 'hearth') out.push({ x: t.c + 1.5, y: t.r + 1, icon: 'hearth', label: 'The Hearth' });
      else if (t.k === 'waylight') out.push({ x: t.c + 0.5, y: t.r + 1, icon: 'waylight', label: String(t.d?.name ?? 'Waylight') });
      else if (t.k === 'satchel-lost') out.push({ x: t.c, y: t.r, icon: 'coin-purse', label: 'What you left behind' });
      else if (objOf(t.k).cat === 'wild' && t.k === 'well-winch') out.push({ x: t.c + 1, y: t.r, icon: 'bellclapper', label: 'The Deep Well' });
    }
    if (s.star.day === s.day && s.star.c) out.push({ x: s.star.c, y: w.top[s.star.c]!, icon: 'star-raw', label: 'A star came down here' });
    s.pins.forEach((p, i) => out.push({ x: p.c, y: p.r, label: p.t || 'Your pin', pin: i }));
    this.marks = out;
  }
  private at(e: { clientX: number; clientY: number }): { x: number; y: number; px: number; py: number } { const b = this.cv.getBoundingClientRect(); const px = ((e.clientX - b.left) / b.width) * this.cv.width; const py = ((e.clientY - b.top) / b.height) * this.cv.height; return { px, py, x: this.x + (px - this.cv.width / 2) / this.z, y: this.y + (py - this.cv.height / 2) / this.z }; }
  private pin(e: { clientX: number; clientY: number }): void {
    const { s } = this.g;
    const at = this.at(e);
    const i = s.pins.findIndex((p) => Math.hypot(p.c - at.x, p.r - at.y) * this.z < 14);
    if (i >= 0) s.pins.splice(i, 1);
    else if (s.pins.length < 60) s.pins.push({ c: Math.round(at.x), r: Math.round(at.y), t: this.g.placeOf(Math.floor(at.x), Math.floor(at.y)).name });
    this.g.sfx('notch');
    this.collect();
  }
  private wire(): void {
    const { signal } = this.ac;
    let from: { x: number; y: number; cx: number; cy: number } | null = null;
    let held = 0;
    this.cv.addEventListener('pointerdown', (e) => { if (e.button) return; from = { x: e.clientX, y: e.clientY, cx: this.x, cy: this.y }; this.cv.setPointerCapture(e.pointerId); held = e.pointerType === 'touch' ? window.setTimeout(() => { this.pin(e); from = null; }, 520) : 0; }, { signal });
    this.cv.addEventListener('pointermove', (e) => {
      if (from) { const k = this.cv.width / this.cv.getBoundingClientRect().width; if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6) clearTimeout(held); this.x = from.cx - ((e.clientX - from.x) * k) / this.z; this.y = from.cy - ((e.clientY - from.y) * k) / this.z; this.hold(); }
      const a = this.at(e);
      this.over = this.marks.find((m) => Math.hypot(m.x - a.x, m.y - a.y) * this.z < 12) ?? null;
      this.tip.hidden = !this.over && !this.g.w.seen[Math.floor(a.y) * this.g.w.cols + Math.floor(a.x)];
      if (!this.tip.hidden) { const b = this.host.getBoundingClientRect(); this.tip.innerHTML = esc(this.over?.label ?? this.g.placeOf(Math.floor(a.x), Math.floor(a.y)).name); this.tip.style.translate = `${Math.min(b.width - 180, e.clientX - b.left + 14)}px ${e.clientY - b.top + 14}px`; }
    }, { signal });
    const up = () => { from = null; clearTimeout(held); };
    this.cv.addEventListener('pointerup', up, { signal });
    this.cv.addEventListener('pointercancel', up, { signal });
    this.cv.addEventListener('pointerleave', () => { this.tip.hidden = true; }, { signal });
    this.cv.addEventListener('contextmenu', (e) => { e.preventDefault(); this.pin(e); }, { signal });
    this.cv.addEventListener('wheel', (e) => { e.preventDefault(); const a = this.at(e); this.zoom(e.deltaY < 0 ? 1 : -1); const b = this.at(e); this.x += a.x - b.x; this.y += a.y - b.y; this.hold(); }, { signal, passive: false });
    this.host.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-z],[data-see]');
      if (!t) return;
      if (t.dataset.z) this.zoom(Number(t.dataset.z));
      else { const h = t.dataset.see === 'hearth' ? this.g.hearthAt() : null; this.x = (h?.x ?? this.g.me.cx) / 16; this.y = (h?.y ?? this.g.me.cy) / 16; }
      this.g.sfx('move');
    }, { signal });
  }
  private draw(): void {
    const { cv, g2: k, z, g } = this;
    const dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const W = Math.floor(this.host.clientWidth / dpr) * dpr;
    const H = Math.floor(this.host.clientHeight / dpr) * dpr;
    if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    k.imageSmoothingEnabled = false;
    k.fillStyle = '#0a0810';
    k.fillRect(0, 0, W, H);
    const X = (c: number) => Math.round((c - this.x) * z + W / 2);
    const Y = (r: number) => Math.round((r - this.y) * z + H / 2);
    k.drawImage(this.land, X(0), Y(0), this.land.width * z, this.land.height * z);
    for (const l of g.mem.lit) { k.strokeStyle = '#ffc46a88'; k.lineWidth = 2; k.beginPath(); k.arc(X(l.c), Y(l.r), g.mem.reachOf(l) * z, 0, 7); k.stroke(); }
    const near: Mark[] = [];
    for (const m of this.marks) {
      const x = X(m.x);
      const y = Y(m.y);
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      // Marks that would lie on one another are shown once.
      if (z < 3 && near.some((q) => q.icon === m.icon && Math.hypot(X(q.x) - x, Y(q.y) - y) < 15)) continue;
      near.push(m);
      const big = m === this.over ? 32 : z > 1 ? 24 : 16;
      if (m.icon) { k.globalAlpha = m.faint ? 0.55 : 1; k.fillStyle = '#0a0810aa'; k.fillRect(x - big / 2 - 2, y - big / 2 - 2, big + 4, big + 4); drawItem(k, g.art, m.icon, x - big / 2, y - big / 2, big); k.globalAlpha = 1; } else { k.fillStyle = '#0a0810'; k.fillRect(x - 2, y - 16, 5, 17); k.fillRect(x, y - 17, 13, 10); k.fillStyle = '#e8dcc0'; k.fillRect(x - 1, y - 15, 3, 15); k.fillStyle = '#d8303c'; k.fillRect(x + 2, y - 15, 9, 6); }
    }
    k.font = `${Math.round(17 * dpr)}px "Jersey 10", monospace`;
    k.textAlign = 'center';
    for (const q of g.company?.friendly ?? []) {
      const x = X(q.cx / 16);
      const y = Y(q.cy / 16);
      k.fillStyle = '#0a0810';
      k.fillRect(x - 5, y - 5, 10, 10);
      k.fillStyle = who(q.slot);
      k.fillRect(x - 3, y - 3, 6, 6);
      k.lineWidth = 4;
      k.strokeStyle = '#0a0810';
      k.strokeText(q.name, x, y - 10);
      k.fillText(q.name, x, y - 10);
    }
    const x = X(g.me.cx / 16);
    const y = Y(g.me.cy / 16);
    const beat = 5 + Math.round((Math.sin(performance.now() / 260) + 1) * 3);
    k.strokeStyle = '#ffe9a8';
    k.lineWidth = 2;
    k.strokeRect(x - beat - 3, y - beat - 3, beat * 2 + 6, beat * 2 + 6);
    k.fillStyle = '#0a0810';
    k.fillRect(x - 5, y - 5, 10, 10);
    k.fillStyle = '#ff8a34';
    k.fillRect(x - 3, y - 3, 6, 6);
    k.fillStyle = '#fff3dd';
    k.fillRect(x - 1, y - 1, 2, 2);
  }
}
