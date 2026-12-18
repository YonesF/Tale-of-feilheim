/**
 * The Ossuary Colosseum (T-146), painted in code: a sky through broken arcades, five banks of seats cut from bone, the
 * arena wall with its gates and braziers, and the sand. Each ring has its own light, and the last has gone bad. The
 * crowd are the kingdom's own skeletons: they sway, stamp, send a wave round, and lose their heads when blood falls.
 * No DOM at import.
 */
import type { Renderer } from '../engine/core.ts';
import { COLOSSEUM as C } from '../data/colosseum.ts';

type Ctx = CanvasRenderingContext2D;
const W = C.cols * 16;
const H = C.rows * 16;
const FLOOR = C.floor * 16;
/** The arena wall's top, and where each bank of the crowd has its feet, nearest first. */
const WALL = FLOOR - 66;
const BANKS = [WALL + 8, WALL - 20, WALL - 48, WALL - 75] as const;
const TOP = BANKS[BANKS.length - 1]!;
const STEP = 19;
/** How much slower than the sand the stands and the arcades go by. */
const STANDS = 0.82;
const FAR = 0.4;

/** Each ring's light: the sky's top and foot, the stone, its lit edge, the cloth, the flame, the sand. */
const LOOK = [
  { sky: ['#1a1226', '#5c3a44', '#c9825a'], stone: ['#1c1720', '#3a3038', '#6a5752', '#a38a73', '#dcc6a0'], cloth: ['#4a1420', '#8c2a30', '#c8503e'], flame: '#ffb35c', sand: ['#4a3426', '#7d5a3c', '#ab8256', '#d3ab76'] },
  { sky: ['#170b12', '#561a1c', '#c2452a'], stone: ['#190f14', '#38232a', '#6b4540', '#a6755c', '#e6bd92'], cloth: ['#22161c', '#54303a', '#a4483c'], flame: '#ff8a3c', sand: ['#44241c', '#75402c', '#a5613f', '#d08d5c'] },
  { sky: ['#07131c', '#12394a', '#3f8a8c'], stone: ['#0e171d', '#1e333c', '#3d5b60', '#6f9390', '#b7d3c4'], cloth: ['#0f2a36', '#1f5a64', '#58a79c'], flame: '#7cf0d8', sand: ['#1e2f30', '#3b544e', '#627a68', '#95a688'] },
  { sky: ['#0d0a20', '#33235c', '#9a63b8'], stone: ['#15111f', '#2d2540', '#564872', '#8d7ba6', '#d6c6e4'], cloth: ['#2a1640', '#5c2f7c', '#b878d0'], flame: '#ffd98a', sand: ['#2c2438', '#4c3f58', '#77657c', '#a892a0'] },
  { sky: ['#080a08', '#22301a', '#5f7030'], stone: ['#130e10', '#33222a', '#5d3d40', '#8d615a', '#c99a82'], cloth: ['#2a3016', '#5a6628', '#a5b548'], flame: '#c8f06a', sand: ['#2a1c18', '#4b332a', '#70503c', '#97745a'] },
] as const;

const rnd = (a: number, b = 0) => {
  let n = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
};

interface Plates { far: HTMLCanvasElement; stands: HTMLCanvasElement; ring: HTMLCanvasElement }
let plates: Plates | null = null;
let painted = -1;

function paint(ring: number): Plates {
  const L = LOOK[ring]!;
  const S = L.stone;
  const bad = ring === LOOK.length - 1;
  const pen = (g: Ctx) => (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // ── Far: the sky, its moon or worse, and two storeys of arcade open to it ──
  const [far, fg] = canvas(960, H);
  const f = pen(fg);
  for (let y = 0; y < H; y++) {
    const k = Math.min(1, y / 190) * 2;
    for (let x = 0; x < 960; x += 2) {
      const d = k + (rnd(x >> 1, y) - 0.5) * 0.34;
      f(x, y, 2, 1, L.sky[d < 0.66 ? 0 : d < 1.4 ? 1 : 2]);
    }
  }
  for (let i = 0; i < 130; i++) f(rnd(i, 1) * 960, rnd(i, 2) * 90, 1, 1, i % 7 ? '#8f8798' : '#fff6dc');
  for (const mx of [250, 730]) {
    const r = 30;
    for (let y = -r; y <= r; y++) {
      const q = Math.sqrt(r * r - y * y);
      f(mx - q, 62 + y, q * 2, 1, bad ? '#a9b85a' : ring === 1 ? '#f0a060' : '#e9dfc4');
      for (let x = -q; x < q; x += 2) if (rnd(x + 60, y + 60) < 0.16) f(mx + x, 62 + y, 2, 1, bad ? '#5d6a2a' : ring === 1 ? '#b8542e' : '#bfb39a');
    }
    // In the pit even the moon is looking.
    if (bad) {
      f(mx - 12, 50, 24, 24, '#26300f');
      f(mx - 9, 47, 18, 30, '#26300f');
      f(mx - 3, 52, 6, 20, '#d9f07c');
    }
  }
  for (let storey = 0; storey < 2; storey++) {
    const y0 = storey ? 34 : 92;
    const tall = storey ? 56 : 74;
    const step = storey ? 48 : 60;
    for (let x0 = -10; x0 < 960; x0 += step) {
      const broken = rnd(x0 + 99, storey) < (storey ? 0.42 : 0.14);
      const top = broken ? y0 + 12 + rnd(x0, 4) * 26 : y0;
      f(x0, top, 13, tall + 60, S[0]);
      f(x0 + 2, top, 3, tall + 60, S[1]);
      f(x0 + 2, top, 1, tall + 60, S[2]);
      if (broken) continue;
      // The arch, stone by stone, and a cornice with a skull at each crown.
      for (let i = 0; i <= step - 13; i++) {
        const u = (i / (step - 13)) * 2 - 1;
        const h = (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 18;
        f(x0 + 13 + i, y0, 1, 5 + h, S[0]);
        f(x0 + 13 + i, y0 + 4 + h, 1, 1, i % 6 ? S[2] : S[3]);
      }
      f(x0 - 2, y0 - 5, step + 4, 5, S[1]);
      f(x0 - 2, y0 - 6, step + 4, 1, S[3]);
      const sx = x0 + 13 + (step - 13) / 2;
      f(sx - 3, y0 - 1, 7, 6, S[3]);
      f(sx - 2, y0 + 1, 2, 2, S[0]);
      f(sx + 2, y0 + 1, 2, 2, S[0]);
    }
  }

  // ── The stands: five banks, aisles, banners between them ──
  const SW = Math.ceil(W * STANDS + 600);
  const [stands, sg] = canvas(SW, H);
  const s = pen(sg);
  for (let b = BANKS.length - 1; b >= 0; b--) {
    const y = BANKS[b]!;
    const dim = b / BANKS.length;
    s(0, y - 2, SW, H - y + 2, S[0]);
    for (let x = 0; x < SW; x++) {
      const n = rnd(x, b);
      s(x, y - 2, 1, 1, n > 0.12 ? (dim > 0.5 ? S[2] : S[3]) : S[1]);
      s(x, y - 1, 1, 4, n > 0.75 ? S[2] : S[1]);
      if ((x + b * 11) % 23 === 0) s(x, y - 1, 1, 26, S[0]);
    }
    // Long bones set end to end are the lip of every bench.
    for (let x = (b * 7) % 26; x < SW; x += 26) {
      s(x, y + 4, 20, 2, dim > 0.5 ? S[2] : S[3]);
      s(x - 1, y + 3, 3, 4, dim > 0.5 ? S[2] : S[4]);
      s(x + 19, y + 3, 3, 4, dim > 0.5 ? S[2] : S[4]);
    }
  }
  for (let x = 70; x < SW; x += 168) {
    // An aisle, and a banner hung down it on a spear.
    const top = TOP - 34;
    for (let y = top; y < WALL; y++) s(x - 9, y, 18, 1, (y + x) % 8 < 4 ? S[1] : S[0]);
    s(x - 16, top, 33, 2, S[3]);
    const long = 78 + rnd(x, 3) * 22;
    for (let j = 0; j < long; j++) {
      const sway = Math.sin(j * 0.07 + x) * 1.5;
      const torn = j > long - 14 ? ((rnd(x, j >> 1) * 8) | 0) : 0;
      s(x - 13 + sway + torn, top + 2 + j, 26 - torn * 2, 1, L.cloth[j % 9 === 0 ? 0 : 1]!);
      s(x - 13 + sway + torn, top + 2 + j, 2, 1, L.cloth[2]);
      s(x + 11 + sway - torn, top + 2 + j, 2, 1, L.cloth[2]);
    }
    // The sign of the house: a jawed skull in a ring.
    const cy = top + 34;
    for (let a = 0; a < 44; a++) s(x + Math.cos((a / 44) * 6.283) * 9, cy + Math.sin((a / 44) * 6.283) * 9, 1, 1, S[4]);
    s(x - 5, cy - 5, 10, 7, S[4]);
    s(x - 3, cy + 2, 6, 3, S[4]);
    s(x - 4, cy - 3, 3, 3, L.cloth[0]);
    s(x + 1, cy - 3, 3, 3, L.cloth[0]);
    for (let i = -2; i < 3; i += 2) s(x + i, cy + 3, 1, 2, L.cloth[0]);
  }

  // ── The ring: the wall, the two gates, the braziers' irons, and the sand ──
  const [near, ng] = canvas(W, H);
  const p = pen(ng);
  for (let y = WALL; y < FLOOR; y++) {
    const row = Math.floor((y - WALL) / 13);
    for (let x = 0; x < W; x++) {
      const bx = (x + (row % 2) * 17) % 34;
      const seam = bx === 0 || (y - WALL) % 13 === 12;
      const n = rnd(x >> 1, y >> 1);
      const lit = (y - WALL) % 13 === 0 || bx === 1;
      p(x, y, 1, 1, seam ? S[0] : lit ? S[3] : n > 0.86 ? S[3] : n < 0.14 || y > FLOOR - 16 ? S[1] : S[2]);
    }
  }
  // Old blood, higher than it should be, and tallies scratched by those who waited.
  for (let i = 0; i < 26; i++) {
    const x = rnd(i, 21) * W;
    const y = WALL + 20 + rnd(i, 22) * 46;
    for (let j = 0; j < 5 + rnd(i, 23) * 22; j++) p(x + Math.sin(j) * 0.6, Math.min(FLOOR - 1, y + j), 1 + rnd(i, j) * 2, 1, bad ? '#4c5a22' : '#4a1216');
  }
  for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) p(120 + i * 54 + k * 3, WALL + 34 + (i % 3) * 9, 1, 8, S[4]);
  // The cornice, with skulls along it.
  p(0, WALL - 4, W, 6, S[1]);
  p(0, WALL - 5, W, 1, S[4]);
  p(0, WALL + 2, W, 1, S[0]);
  for (let x = 14; x < W; x += 29) {
    p(x - 5, WALL - 3, 11, 9, S[0]);
    p(x - 4, WALL - 3, 9, 6, S[4]);
    p(x - 2, WALL + 3, 5, 3, S[3]);
    p(x - 3, WALL - 1, 2, 2, S[0]);
    p(x + 2, WALL - 1, 2, 2, S[0]);
  }
  // Pillars against the wall, each a spine.
  for (let x = 108; x < W - 60; x += 122) {
    p(x - 8, WALL - 14, 17, FLOOR - WALL + 14, S[0]);
    for (let y = WALL - 12; y < FLOOR - 4; y += 7) {
      p(x - 6, y, 13, 5, S[2]);
      p(x - 6, y, 13, 1, S[4]);
      p(x - 8, y + 2, 2, 2, S[3]);
      p(x + 7, y + 2, 2, 2, S[3]);
    }
    p(x - 10, WALL - 17, 21, 4, S[3]);
    p(x - 10, WALL - 18, 21, 1, S[4]);
    p(x - 11, FLOOR - 6, 23, 6, S[1]);
    // The brazier's iron on top.
    p(x - 7, WALL - 25, 15, 3, '#1a1318');
    p(x - 5, WALL - 22, 11, 4, '#2c2228');
  }
  // The gates at both ends: iron over the dark, in a jaw of stone.
  for (const side of [0, 1]) {
    const gx = side ? W - 64 : 0;
    p(gx, 0, 64, WALL - 4, S[0]);
    for (let y = 0; y < WALL; y += 11) for (let x = 0; x < 64; x += 16) p(gx + x + ((y / 11) % 2) * 8, y, 14, 9, rnd(x + gx, y) > 0.5 ? S[1] : S[2]);
    const cx = gx + 32;
    for (let y = FLOOR - 66; y < FLOOR; y++) {
      const q = y < FLOOR - 44 ? Math.sqrt(Math.max(0, 22 * 22 - (FLOOR - 44 - y) ** 2)) : 22;
      p(cx - q - 5, y, q * 2 + 10, 1, S[3]);
      p(cx - q, y, q * 2, 1, '#060409');
    }
    for (let i = -18; i <= 18; i += 9) p(cx + i, FLOOR - 64 + Math.abs(i) * 0.5, 2, 64 - Math.abs(i) * 0.5, '#3a3238');
    for (let y = FLOOR - 50; y < FLOOR - 4; y += 14) p(cx - 21, y, 42, 2, '#4a4046');
    for (let i = -20; i <= 20; i += 8) {
      p(cx + i - 2, FLOOR - 66 + Math.abs(i) * 0.6, 4, 7, S[4]);
      p(cx + i - 1, FLOOR - 59 + Math.abs(i) * 0.6, 2, 4, S[4]);
    }
  }
  // The sand, raked in rings, with what was not worth picking up.
  for (let y = FLOOR; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = y - FLOOR;
      const wave = Math.sin(x * 0.055 + d * 0.5) + Math.sin(x * 0.021 - d * 0.3);
      const n = rnd(x, y);
      const c = d === 0 ? 3 : d < 3 ? (n > 0.3 ? 3 : 2) : wave > 1.1 ? 3 : wave < -0.9 ? 1 : 2;
      p(x, y, 1, 1, L.sand[Math.max(0, n > 0.93 ? c - 1 : n < 0.04 ? Math.min(3, c + 1) : c - (d > 34 ? 1 : 0))]!);
    }
  for (let i = 0; i < 34; i++) {
    const x = 66 + rnd(i, 31) * (W - 132);
    const y = FLOOR + 5 + rnd(i, 32) * 44;
    if (i % 4 === 0) for (let k = 0; k < 5; k++) p(x + k * 2 - 8, y - 1 + (k % 2), 14 - k * 2, 2, bad ? '#39431a' : '#5c1a1a');
    else if (i % 4 === 1) {
      p(x, y, 9, 2, S[4]);
      p(x - 1, y - 1, 2, 4, S[4]);
      p(x + 8, y - 1, 2, 4, S[4]);
      p(x, y + 2, 9, 1, L.sand[0]);
    } else if (i % 4 === 2) {
      p(x, y, 7, 5, S[4]);
      p(x + 1, y + 2, 2, 2, S[0]);
      p(x + 4, y + 2, 2, 2, S[0]);
    } else p(x, y, 2, 1, L.sand[0]);
  }
  if (bad) {
    // The last ring is being eaten: veins up the wall, sacs between the stones, webs in the corners.
    for (let i = 0; i < 17; i++) {
      let x = 60 + i * 37;
      for (let y = FLOOR - 1; y > WALL - 8 - rnd(i, 41) * 20; y--) {
        x += (rnd(i, y) - 0.5) * 2.4;
        p(x, y, 2, 1, '#6e2430');
        p(x, y, 1, 1, '#b2474c');
      }
    }
    for (let i = 0; i < 15; i++) {
      const x = 84 + rnd(i, 51) * (W - 168);
      const y = WALL + 12 + rnd(i, 52) * 44;
      const r = 5 + rnd(i, 53) * 6;
      for (let j = -r; j <= r; j++) {
        const q = Math.sqrt(r * r - j * j);
        p(x - q, y + j, q * 2, 1, j < -r * 0.3 ? '#e2d08c' : j < r * 0.4 ? '#b59a5a' : '#6d5630');
      }
      p(x - 2, y - 1, 5, 3, '#4c3320');
      p(x - r * 0.4, y - r * 0.6, 2, 2, '#fffbd8');
    }
    ng.strokeStyle = '#cfc7b4';
    ng.globalAlpha = 0.4;
    for (const [x, y] of [[66, WALL + 3], [W - 66, WALL + 3], [300, WALL + 3], [460, WALL + 3]] as const)
      for (let k = 1; k < 5; k++) {
        ng.beginPath();
        ng.moveTo(x - 34, y);
        ng.quadraticCurveTo(x, y + k * 9, x + 34, y);
        ng.stroke();
      }
    ng.globalAlpha = 1;
  }
  paintLedges(ng, S);
  return { far, stands, ring: near };
}

/** One of the crowd this frame: its frame, which way it faces, and how far off its feet it is. */
function dancer(i: number, bank: number, t: number, hype: number): [key: string, flip: boolean, up: number] {
  const h = rnd(i, bank);
  const own = t * (2.2 + h * 1.4) + h * 9;
  const beat = Math.abs(Math.sin(t * 5.2 + h * 1.1));
  // The wave that goes round: arms up, and off the bench.
  const wave = Math.sin(i * 0.32 - t * 2.3 + bank * 0.2);
  if (hype > 0.15 && h < hype) return [Math.floor(own * 3) % 2 ? 'skel.strike.1' : 'skel.windup.0', Math.floor(own) % 2 === 0, beat * 9 * (0.5 + hype * 0.5)];
  if (wave > 0.93) return ['skel.windup.0', i % 2 === 0, (wave - 0.93) * 110];
  // Some dance, stepping from foot to foot and turning on the beat; some only nod and rattle.
  if (h < 0.34) return [`skel.walk.${Math.floor(own * 3) % 4}`, Math.floor(own) % 2 === 0, beat * 3];
  if (h < 0.46) return [Math.floor(own * 2) % 2 ? 'skel.strike.0' : 'skel.windup.0', i % 2 === 0, beat * 4];
  return [`skel.idle.${Math.floor(own) % 2}`, h > 0.72, beat * 1.6];
}

/** `hype` 0–1: how wild the crowd is. `t` is 0 under reduced motion, and then they sit still. */
export function drawColosseum(r: Renderer, camX: number, camY: number, t: number, ring: number, hype: number): void {
  if (!plates || painted !== ring) {
    plates = paint(ring);
    painted = ring;
  }
  const g = r.ctx;
  const L = LOOK[ring]!;
  const fx = Math.round(camX * FAR) % 960;
  const fy = -Math.round(camY * 0.25);
  g.drawImage(plates.far, -fx, fy);
  if (960 - fx < r.w) g.drawImage(plates.far, 960 - fx, fy);
  const sx = Math.round(camX * STANDS);
  g.drawImage(plates.stands, -sx, -camY);
  // The crowd, the furthest bank first, each bank a little nearer the light.
  for (let b = BANKS.length - 1; b >= 0; b--) {
    const y = BANKS[b]! - camY;
    if (y < -4) continue;
    const off = (b % 2) * (STEP / 2);
    const from = Math.floor((sx - 20 - off) / STEP);
    for (let i = from; i * STEP + off < sx + r.w + 20; i++) {
      const x = i * STEP + off;
      // The aisles stay clear, and here and there a seat is empty.
      if (Math.abs(((x - 70 + 1680) % 168) - 0) < 13 || ((x - 70 + 1680) % 168) > 155 || rnd(i, b + 70) < 0.06) continue;
      const [key, flip, up] = dancer(i, b, t, hype);
      r.drawFeet(key, x - sx, y - up + 2, flip);
    }
    if (b) {
      g.fillStyle = L.sky[0];
      g.globalAlpha = 0.15;
      g.fillRect(0, 0, r.w, Math.max(0, y + 8));
      g.globalAlpha = 1;
    }
  }
  g.drawImage(plates.ring, -camX, -camY);
  // Fire on the pillars.
  for (let x = 108, k = 0; x < W - 60; x += 122, k++) {
    const X = x - camX;
    if (X < -20 || X > r.w + 20) continue;
    for (let i = 0; i < 34; i++) {
      const q = (rnd(i, k) + t * (0.9 + rnd(i, 9) * 0.7)) % 1;
      const w = (1 - q) * 7;
      g.fillStyle = q < 0.3 ? '#fff3cf' : q < 0.62 ? L.flame : L.cloth[2];
      g.globalAlpha = 1 - q * 0.5;
      g.fillRect(Math.round(X + Math.sin(i * 2.4 + q * 5) * 4 - w / 2), Math.round(WALL - 26 - q * (15 + hype * 10) - camY), Math.ceil(w), 2);
    }
    g.globalAlpha = 1;
    r.glow('glow.fire', X, WALL - 30 - camY, 0.7 + Math.sin(t * 9 + k) * 0.08);
  }
  // Ash, petals or spores, by the ring.
  g.fillStyle = L.flame;
  for (let i = 0; i < 34; i++) {
    const x = (((i * 137 + Math.sin(t * 0.6 + i) * 14 - camX * 0.7) % r.w) + r.w) % r.w;
    const y = (((i * 71 + t * (ring === 4 ? -7 - (i % 4) : 8 + (i % 5) * 2) - camY) % r.h) + r.h) % r.h;
    g.globalAlpha = 0.25 + (i % 4) * 0.12;
    g.fillRect(Math.round(x), Math.round(y), 1, i % 5 ? 1 : 2);
  }
  g.globalAlpha = 1;
}

let gateArt: HTMLCanvasElement | null = null;
/** The gate in the town: a jaw of stone with fire in it. 132 × 122, feet at (66, 120). */
function gate(): HTMLCanvasElement {
  if (gateArt) return gateArt;
  const [c, g] = canvas(132, 122);
  const S = LOOK[0].stone;
  const b = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // Two storeys of broken arcade, as if the whole of it stood behind.
  for (let i = 0; i < 5; i++) {
    const x = 6 + i * 24;
    const tall = [44, 60, 70, 58, 36][i]!;
    b(x, 120 - 46 - tall, 24, tall + 46, S[0]);
    for (let y = 120 - 45 - tall; y < 118; y += 8) for (let k = 0; k < 3; k++) b(x + k * 8 + ((y >> 3) % 2) * 3, y, 7, 6, rnd(x + k, y) > 0.7 ? S[3] : rnd(x + k, y) > 0.3 ? S[2] : S[1]);
    for (let y = 0; y < 18; y++) {
      const q = y < 6 ? Math.sqrt(36 - (6 - y) ** 2) : 6;
      b(x + 12 - q, 120 - 38 - tall + y + 2, q * 2, 1, '#0b0710');
    }
    b(x + 8, 120 - 24 - tall, 8, 2, LOOK[0].flame);
    for (let k = 0; k < 24; k += 3) b(x + k, 119 - 46 - tall - rnd(x, k) * 5, 3, 5, S[2]);
  }
  // The great skull, and the way in between its teeth.
  for (let y = -34; y <= 30; y++) {
    const q = y < 6 ? Math.sqrt(Math.max(0, 1 - (y / 35) ** 2)) * 37 : 31 - (y - 6) * 0.24;
    b(66 - q - 1, 62 + y, q * 2 + 2, 1, S[0]);
    for (let x = -q; x < q; x++) {
      const l = 0.62 - x / 90 - y / 90 + (rnd(x + 70, y + 70) - 0.5) * 0.34;
      b(66 + x, 62 + y, 1, 1, S[l > 0.85 ? 4 : l > 0.55 ? 3 : l > 0.3 ? 2 : 1]);
    }
  }
  for (const s of [-1, 1]) {
    for (let y = -11; y <= 11; y++) b(66 + s * 16 - Math.sqrt(121 - y * y), 60 + y, Math.sqrt(121 - y * y) * 2, 1, '#0a0508');
    for (let y = -5; y <= 5; y++) b(66 + s * 16 - Math.sqrt(25 - y * y), 61 + y, Math.sqrt(25 - y * y) * 2, 1, y < -1 ? '#ffe3a0' : LOOK[0].flame);
  }
  for (let y = 0; y < 10; y++) b(66 - y * 0.5, 74 + y, y + 1, 1, '#0a0508');
  for (let y = 84; y < 120; y++) b(40, y, 52, 1, y < 88 ? '#140a0e' : '#080509');
  for (let y = 92; y < 120; y += 4) b(44 + (120 - y) * 0.2, y, 44 - (120 - y) * 0.4, 2, y > 106 ? '#5c2f20' : '#34191a');
  for (let i = 0; i < 9; i++) {
    const x = 41 + i * 5.8;
    const l = 10 - Math.abs(i - 4);
    b(x, 85, 5, l, S[4]);
    b(x, 85, 1, l, S[2]);
    b(x + 1, 85 + l, 3, 2, S[3]);
  }
  // Two posts with bowls for fire, and horns over all.
  for (const x of [18, 108]) {
    b(x - 1, 78, 9, 42, S[0]);
    for (let y = 80; y < 118; y += 7) b(x, y, 7, 5, S[3]);
    b(x - 3, 74, 13, 4, '#2c2228');
  }
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) b(66 + s * (30 + Math.sin(i * 0.075) * 22) - 2, 46 - i * 1.5, 5 - i * 0.14, 2, i % 5 ? S[3] : S[4]);
  return (gateArt = c);
}

/** Draws `col.gate` (the town's), `col.gong` and `col.door` with their feet at (x, y). */
export function drawColosseumProp(g: Ctx, sprite: string, x: number, y: number, t: number): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  const b = (dx: number, dy: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(Math.round(X + dx), Math.round(Y + dy), Math.round(w), Math.round(h));
  };
  const fire = (dx: number, dy: number, n: number) => {
    for (let i = 0; i < 9; i++) {
      const q = (rnd(i, n) + t * 1.2) % 1;
      b(dx + Math.sin(i * 2 + q * 5) * 3 - (1 - q) * 2, dy - q * 15, Math.ceil((1 - q) * 4), 2, q < 0.35 ? '#fff0c4' : q < 0.7 ? '#ffb35c' : '#c8503e');
    }
  };
  if (sprite === 'col.gate') {
    g.drawImage(gate(), X - 66, Y - 120);
    fire(-45, -46, 1);
    fire(45, -46, 2);
    return;
  }
  if (sprite !== 'col.gong') return;
  // A gong hung between two tusks, beaten thin, with a face in it.
  for (const s of [-1, 1]) for (let i = 0; i < 46; i++) b(s * (21 - Math.sin(i * 0.07) * 5) - 2, -i, 5 - i * 0.04, 1, i % 6 ? '#a38a73' : '#dcc6a0');
  b(-20, -48, 41, 3, '#3a3038');
  b(-20, -49, 41, 1, '#dcc6a0');
  const swing = Math.sin(t * 1.7) * 0.8;
  for (let j = -14; j <= 14; j++) {
    const q = Math.sqrt(196 - j * j);
    b(swing - q, -27 + j, q * 2, 1, j < -8 ? '#e9bd5a' : j < 2 ? '#b98030' : j < 9 ? '#7d4b1c' : '#432613');
    b(swing - q, -27 + j, 2, 1, '#fff0b4');
  }
  b(swing - 6, -31, 4, 4, '#2a160c');
  b(swing + 2, -31, 4, 4, '#2a160c');
  for (let i = -3; i <= 3; i++) b(swing + i * 2, -23 + Math.abs(i % 2), 1, 5, '#2a160c');
}


/**
 * The ledges (T-153, redrawn as stone in T-154): thick slabs of rough-hewn stone let into the wall, each on two
 * corbels. A slab is a few uneven blocks with a worn, lit top, a dark underside, chipped corners, a crack or two and
 * the grain of the stone, in the ring's own light. Painted once into the ring's plate from `COLOSSEUM.ledges`, since
 * the tile layer is not drawn here.
 */
function paintLedges(g: Ctx, S: readonly string[]): void {
  const dot = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const THICK = 12;
  C.ledges.forEach(([row, a, b], n) => {
    const x = a * 16 - 2;
    const y = row * 16;
    const w = (b - a + 1) * 16 + 4;
    // Its shadow on the wall behind and below.
    g.globalAlpha = 0.4;
    dot(x + 3, y + THICK, w - 6, 8, '#000');
    g.globalAlpha = 0.2;
    dot(x + 6, y + THICK + 8, w - 12, 5, '#000');
    g.globalAlpha = 1;
    // Two corbels carry it: blocks stepping back into the wall.
    for (const cx of [x + 5, x + w - 15]) {
      dot(cx - 1, y + THICK - 1, 12, 9, S[0]!);
      dot(cx, y + THICK, 10, 7, S[2]!);
      dot(cx, y + THICK, 10, 1, S[1]!);
      dot(cx + 2, y + THICK + 7, 8, 5, S[0]!);
      dot(cx + 3, y + THICK + 7, 6, 4, S[1]!);
      dot(cx + 1, y + THICK + 2, 2, 1, S[3]!);
    }
    // The slab: a dark edge all round, the body, a worn lit top and a heavy underside.
    dot(x - 1, y - 1, w + 2, THICK + 2, S[0]!);
    dot(x, y, w, THICK, S[2]!);
    dot(x, y, w, 2, S[4]!);
    dot(x, y + 2, w, 1, S[3]!);
    dot(x, y + THICK - 3, w, 3, S[1]!);
    // The grain of the stone: flecks lighter and darker, never on the lit top.
    for (let px = 0; px < w; px += 2)
      for (let py = 3; py < THICK - 3; py += 2) {
        const k = rnd(px + n * 97, py + 31);
        if (k > 0.8) dot(x + px, y + py, 2, 1, S[3]!);
        else if (k < 0.2) dot(x + px, y + py, 2, 1, S[1]!);
      }
    // The top is worn uneven: a few shallow dips where feet and blades have been.
    for (let k = 0; k < w / 14; k++) dot(x + 4 + rnd(k, n + 5) * (w - 12), y, 3 + Math.floor(rnd(k, n + 6) * 3), 1, S[3]!);
    // The blocks it is laid from, of uneven length, with a lit edge after each seam.
    for (let px = 12 + Math.floor(rnd(n, 1) * 8); px < w - 8; px += 15 + Math.floor(rnd(px, n) * 9)) {
      dot(x + px, y + 1, 1, THICK - 1, S[0]!);
      dot(x + px + 1, y + 3, 1, THICK - 6, S[3]!);
    }
    // A crack or two running down from the top.
    for (let k = 0; k < 2; k++) {
      let cx = x + 8 + rnd(k + 3, n) * (w - 16);
      for (let py = 2; py < 4 + rnd(k, n + 9) * 7; py++) {
        dot(cx, y + py, 1, 1, S[0]!);
        cx += rnd(py, k + n) > 0.5 ? 1 : 0;
      }
    }
    // Chipped corners: the wall's colour shows where stone has broken away.
    for (const [cx, cy, cw] of [[x - 1, y - 1, 2], [x + w - 1, y - 1, 2], [x - 1, y + THICK - 1, 3], [x + w - 2, y + THICK - 1, 3]] as const) dot(cx, cy, cw, 2, S[1]!);
    dot(x + 1, y + 1, 1, 1, S[4]!);
    dot(x + w - 2, y + 1, 1, 1, S[4]!);
  });
}
