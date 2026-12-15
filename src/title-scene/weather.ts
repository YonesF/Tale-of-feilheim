/**
 * The living title scene's weather (T-110): what moves in front of the land. Snow in three depths, soft rain,
 * tumbling autumn leaves, spring petals, summer fireflies, the brand's embers rising from the valley by the castle at
 * dusk and night, birds crossing the day sky and bats around the towers at dusk.
 *
 * Every particle's place is a pure function of time and a seeded hash (fixed pools, nothing allocated per frame);
 * only the wind's drift is carried from frame to frame, so a change of wind never makes the flakes jump.
 * With reduced motion nothing moves: a still frame may show a few resting flakes.
 */
import type { Env, Frame } from './types.ts';
import { clamp01, hash, smoothstep } from './clock.ts';

/** How far the wind has carried things so far, native px (wind 1 = 24 px/s). */
let windAcc = 0;

const fract = (v: number): number => v - Math.floor(v);
const wrap = (v: number, lo: number, span: number): number => lo + (((v - lo) % span) + span) % span;

export function drawWeather(f: Frame, env: Env): void {
  const ctx = f.ctx;
  windAcc += env.wind * f.dt * 24;
  const m = ctx.getTransform();
  const ox = m.e, oy = m.f, s = f.s;
  const snapX = (x: number) => (Math.round(x * s + ox) - ox) / s;
  const snapY = (y: number) => (Math.round(y * s + oy) - oy) / s;
  const night = 1 - smoothstep(0, 0.3, env.light);
  const now = f.now;

  if (f.reduced) {
    if (env.precip.kind === 'snow') stillSnow(ctx, f, env, snapX, snapY);
    return;
  }

  // Birds by day, bats at dusk: up in the sky, behind the falling things.
  birds(ctx, env, now, snapX, snapY);
  bats(ctx, env, now, snapX, snapY);
  embers(ctx, f, env, night, now, snapX, snapY);
  fireflies(ctx, f, env, night, now, snapX, snapY);
  switch (env.precip.kind) {
    case 'snow': snow(ctx, f, env, now, snapX, snapY); break;
    case 'rain': rain(ctx, f, env, now); break;
    case 'leaves': leaves(ctx, f, env, now, snapX, snapY); break;
    case 'petals': petals(ctx, f, env, now, snapX, snapY); break;
    default: break;
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

type Snap = (v: number) => number;

// ── Snow ────────────────────────────────────────────────────────────────────────────────────────────────────────

const N_SNOW = 320;
const SNOW_V = [8, 14, 23];
const SNOW_SIZE = [0.55, 1, 1.6];
const SNOW_A = [0.5, 0.78, 0.95];
const SNOW_DRIFT = [0.5, 1, 1.7];

function snowColour(env: Env): string {
  const k = env.light;
  const r = 186 + 69 * k, g = 200 + 55 * k, b = 236 + 19 * k;
  const w = env.warmth * (1 - env.light * 0.4);
  return `rgb(${Math.round(r + (255 - r) * w)},${Math.round(g + (222 - g) * w)},${Math.round(b + (206 - b) * w)})`;
}

function snow(ctx: CanvasRenderingContext2D, f: Frame, env: Env, now: number, snapX: Snap, snapY: Snap): void {
  const amt = env.precip.amount;
  const L = f.viewL - 10, span = f.viewR - f.viewL + 20, top = -10, ht = f.viewB + 20;
  ctx.fillStyle = snowColour(env);
  const px1 = 1 / f.s;
  for (let i = 0; i < N_SNOW; i++) {
    const h = hash(i, 201);
    if (h > amt) continue;
    const layer = i % 3;
    const v = SNOW_V[layer]! * (0.8 + 0.4 * hash(i, 202));
    const y = top + fract(hash(i, 203) + (now * v) / ht) * ht;
    const sway = (2 + layer * 3) * Math.sin(now * (0.5 + 0.7 * hash(i, 204)) + 6.28 * hash(i, 205));
    const x = wrap(L + hash(i, 206) * span + windAcc * SNOW_DRIFT[layer]! + sway, L, span);
    ctx.globalAlpha = SNOW_A[layer]! * smoothstep(h, h + 0.08, amt);
    const sz = Math.max(px1, Math.round(SNOW_SIZE[layer]! * f.s) / f.s);
    ctx.fillRect(snapX(x), snapY(y), sz, sz);
  }
}

function stillSnow(ctx: CanvasRenderingContext2D, f: Frame, env: Env, snapX: Snap, snapY: Snap): void {
  ctx.fillStyle = snowColour(env);
  const n = Math.round(60 * env.precip.amount);
  for (let i = 0; i < n; i++) {
    const layer = i % 3;
    ctx.globalAlpha = SNOW_A[layer]!;
    const sz = Math.max(1 / f.s, Math.round(SNOW_SIZE[layer]! * f.s) / f.s);
    ctx.fillRect(snapX(f.viewL + hash(i, 206) * (f.viewR - f.viewL)), snapY(hash(i, 203) * f.viewB), sz, sz);
  }
  ctx.globalAlpha = 1;
}

// ── Rain ────────────────────────────────────────────────────────────────────────────────────────────────────────

const N_RAIN = 170;
function rain(ctx: CanvasRenderingContext2D, f: Frame, env: Env, now: number): void {
  const amt = env.precip.amount;
  const L = f.viewL - 20, span = f.viewR - f.viewL + 40, ht = f.viewB + 30;
  const slant = 0.12 + env.wind * 0.3;
  const lit = 120 + 90 * env.light;
  for (let layer = 0; layer < 2; layer++) {
    ctx.strokeStyle = `rgba(${Math.round(lit + 10)},${Math.round(lit + 22)},${Math.round(lit + 50)},${(layer ? 0.42 : 0.26) * Math.min(1, amt * 1.5)})`;
    ctx.lineWidth = (layer ? 1.6 : 1) / f.s;
    ctx.beginPath();
    for (let i = layer; i < N_RAIN; i += 2) {
      const h = hash(i, 211);
      if (h > amt) continue;
      const v = (layer ? 300 : 210) * (0.85 + 0.3 * hash(i, 212));
      const len = layer ? 9 : 6;
      const y = -10 + fract(hash(i, 213) + (now * v) / ht) * ht;
      const x = wrap(L + hash(i, 214) * span + windAcc * 3 + y * slant, L, span);
      ctx.moveTo(x, y);
      ctx.lineTo(x - slant * len, y - len);
    }
    ctx.stroke();
  }
}

// ── Leaves and petals ───────────────────────────────────────────────────────────────────────────────────────────

const LEAF_COLS = ['#b5341f', '#d9622a', '#eba23a', '#8c3622', '#c9862c', '#a4481c'];
const PETAL_COLS = ['#f6bccd', '#ffe6ef', '#ffffff', '#eaa2bd'];
const N_LEAF = 46, N_PETAL = 80;

function tumblers(
  ctx: CanvasRenderingContext2D, f: Frame, env: Env, now: number, snapX: Snap, snapY: Snap,
  n: number, seed: number, cols: readonly string[], vFall: number, swayAmp: number, drift: number, size: number,
): void {
  const amt = env.precip.amount;
  const L = f.viewL - 16, span = f.viewR - f.viewL + 32, ht = f.viewB + 24;
  const dim = 0.45 + 0.55 * Math.max(env.light, env.warmth * 0.8);
  for (let i = 0; i < n; i++) {
    const h = hash(i, seed);
    if (h > amt) continue;
    const near = hash(i, seed + 1) > 0.6;
    const v = vFall * (0.7 + 0.6 * hash(i, seed + 2)) * (near ? 1.4 : 1);
    const ph = 6.28 * hash(i, seed + 3);
    const y = -12 + fract(hash(i, seed + 4) + (now * v) / ht) * ht;
    const sway = swayAmp * Math.sin(now * (0.6 + 0.5 * hash(i, seed + 5)) + ph);
    const x = wrap(L + hash(i, seed + 6) * span + windAcc * drift * (near ? 1.5 : 1) + sway + now * 3, L, span);
    // Tumbling: the leaf turns edge-on and back.
    const turn = Math.abs(Math.cos(now * (1.6 + 2 * hash(i, seed + 7)) + ph));
    const sz = (near ? size * 1.5 : size);
    const w = Math.max(1 / f.s, Math.round(sz * (0.35 + 0.65 * turn) * f.s) / f.s);
    const hh = Math.max(1 / f.s, Math.round(sz * 0.6 * f.s) / f.s);
    const ci = i % cols.length;
    ctx.fillStyle = cols[ci]!;
    ctx.globalAlpha = smoothstep(h, h + 0.08, amt) * dim * (near ? 1 : 0.8);
    const X = snapX(x - w / 2), Y = snapY(y);
    ctx.fillRect(X, Y, w, hh);
    // A second, shaded lobe offset by the turn, so a tumbling leaf reads as a leaf and not a speck.
    if (near) {
      ctx.fillStyle = cols[(ci + 1) % cols.length]!;
      const flip = Math.sin(now * 2.3 + ph) > 0 ? 1 : -1;
      ctx.fillRect(X + (flip > 0 ? w * 0.5 : 0), Y + hh - 0.5 / f.s, w * 0.5, Math.max(1 / f.s, hh * 0.6));
    }
  }
}

function leaves(ctx: CanvasRenderingContext2D, f: Frame, env: Env, now: number, snapX: Snap, snapY: Snap): void {
  tumblers(ctx, f, env, now, snapX, snapY, N_LEAF, 221, LEAF_COLS, 12, 12, 1.6, 2.6);
}
function petals(ctx: CanvasRenderingContext2D, f: Frame, env: Env, now: number, snapX: Snap, snapY: Snap): void {
  tumblers(ctx, f, env, now, snapX, snapY, N_PETAL, 231, PETAL_COLS, 7, 9, 1.3, 2);
}

// ── Fireflies ───────────────────────────────────────────────────────────────────────────────────────────────────

const N_FLY = 40;
function fireflies(ctx: CanvasRenderingContext2D, f: Frame, env: Env, night: number, now: number, snapX: Snap, snapY: Snap): void {
  const rainy = env.precip.kind === 'rain' ? env.precip.amount : 0;
  const amt = env.weights.summer * (1 - smoothstep(0.05, 0.4, env.light)) * (1 - rainy) * (0.5 + 0.5 * night);
  if (amt < 0.02) return;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < N_FLY; i++) {
    const hx = 150 + hash(i, 241) * 340, hy = 176 + hash(i, 242) * 78;
    if (hx < f.viewL - 10 || hx > f.viewR + 10) continue;
    const r = 0.6 + 0.8 * hash(i, 243);
    const x = hx + 10 * Math.sin(now * 0.31 * r + 6.28 * hash(i, 244)) + 4 * Math.sin(now * 0.83 + i);
    const y = hy + 5 * Math.sin(now * 0.43 * r + 6.28 * hash(i, 245)) + 2 * Math.sin(now * 1.3 + i * 2);
    const b = Math.pow(Math.max(0, Math.sin(now * (0.9 + 0.8 * hash(i, 246)) + 6.28 * hash(i, 247))), 3) * amt;
    if (b < 0.02) continue;
    const X = snapX(x), Y = snapY(y);
    ctx.fillStyle = '#b4ff5a';
    ctx.globalAlpha = 0.1 * b;
    ctx.fillRect(X - 2, Y - 2, 5, 5);
    ctx.globalAlpha = 0.22 * b;
    ctx.fillRect(X - 1, Y - 1, 3, 3);
    ctx.fillStyle = '#f6ffc0';
    ctx.globalAlpha = b;
    ctx.fillRect(X, Y, 1, 1);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ── Embers (the brand's): rising from the valley by the castle at dusk and night ────────────────────────────────

const N_EMBER = 46;
function embers(ctx: CanvasRenderingContext2D, f: Frame, env: Env, night: number, now: number, snapX: Snap, snapY: Snap): void {
  const w = env.weights;
  const season = w.autumn * 1 + w.winter * 0.45 + w.spring * 0.6 + w.summer * 0.8;
  const wet = env.precip.kind === 'rain' ? env.precip.amount : env.precip.kind === 'snow' ? env.precip.amount * 0.5 : 0;
  const amt = clamp01(night * 0.75 + env.warmth * 0.7) * season * (1 - wet);
  if (amt < 0.02) return;
  ctx.globalCompositeOperation = 'lighter';
  const px1 = 1 / f.s;
  for (let i = 0; i < N_EMBER; i++) {
    if (hash(i, 251) > amt) continue;
    const P = 4 + 3 * hash(i, 252);
    const cyc = now / P + hash(i, 253);
    const n = Math.floor(cyc);
    const age = cyc - n;
    const x0 = 300 + hash(n * 61 + i, 254) * 170;
    const y0 = 150 + hash(n * 61 + i, 255) * 50;
    const rise = (7 + 8 * hash(i, 256)) * age * P;
    const x = x0 + 6 * Math.sin(now * (0.8 + hash(i, 257)) + i) + windAcc * 0.25 + age * P * 1.5;
    const y = y0 - rise;
    const a = Math.sin(Math.PI * age) * amt * (0.6 + 0.4 * Math.sin(now * 7 + i * 3));
    if (a < 0.03) continue;
    const X = snapX(wrap(x, f.viewL - 4, f.viewR - f.viewL + 8)), Y = snapY(y);
    ctx.fillStyle = age < 0.3 ? '#ffd890' : age < 0.65 ? '#ff8a34' : '#d23a1e';
    ctx.globalAlpha = a * 0.18;
    ctx.fillRect(X - 1, Y - 1, 3, 3);
    ctx.globalAlpha = a;
    const sz = i % 4 === 0 ? 1 : Math.max(px1, Math.round(0.6 * f.s) / f.s);
    ctx.fillRect(X, Y, sz, sz);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// ── Birds and bats ──────────────────────────────────────────────────────────────────────────────────────────────

/** A small bird or bat: body and two wings, the wings up or down. */
function flapper(ctx: CanvasRenderingContext2D, X: number, Y: number, up: boolean, wide: boolean): void {
  ctx.fillRect(X, Y, 1, 1);
  const wy = up ? Y - 1 : Y;
  ctx.fillRect(X - 1, wy, 1, 1);
  ctx.fillRect(X + 1, wy, 1, 1);
  if (wide) {
    const ty = up ? Y - 2 : Y + 1;
    ctx.fillRect(X - 2, ty, 1, 1);
    ctx.fillRect(X + 2, ty, 1, 1);
  }
}

function birds(ctx: CanvasRenderingContext2D, env: Env, now: number, snapX: Snap, snapY: Snap): void {
  const day = smoothstep(0.35, 0.8, env.light) * (1 - 0.7 * (env.precip.kind === 'rain' ? env.precip.amount : 0));
  if (day < 0.02) return;
  const SLOT = 30;
  const slot = Math.floor(now / SLOT);
  if (hash(slot, 261) > 0.55) return;
  const DUR = 24;
  const age = now - slot * SLOT - hash(slot, 262) * (SLOT - DUR);
  if (age < 0 || age > DUR) return;
  const dir = hash(slot, 263) < 0.5 ? 1 : -1;
  const n = 3 + Math.floor(hash(slot, 264) * 5);
  const y0 = 46 + hash(slot, 265) * 60;
  const x0 = dir > 0 ? 120 : 500;
  const v = (380 / DUR) * dir;
  ctx.fillStyle = env.warmth > 0.4 ? '#1a0f18' : '#262a38';
  ctx.globalAlpha = 0.85 * day * Math.min(1, age, DUR - age);
  for (let j = 0; j < n; j++) {
    const row = Math.ceil(j / 2), sideJ = j % 2 ? 1 : -1;
    const x = x0 + v * age - dir * row * 7 + Math.sin(now * 0.7 + j) * 1.2;
    const y = y0 + (j ? sideJ * row * 3.5 : 0) + Math.sin(now * 1.1 + j * 1.7) * 1.5;
    flapper(ctx, snapX(x), snapY(y), Math.sin(now * 8 + j * 1.9) > 0, j % 3 === 0);
  }
  ctx.globalAlpha = 1;
}

const N_BAT = 6;
function bats(ctx: CanvasRenderingContext2D, env: Env, now: number, snapX: Snap, snapY: Snap): void {
  const amt = smoothstep(0.62, 0.76, env.day) * (1 - smoothstep(0.9, 0.98, env.day)) * (1 - env.weights.winter) * (1 - env.precip.amount * 0.6);
  if (amt < 0.02) return;
  ctx.fillStyle = '#0b0910';
  for (let i = 0; i < N_BAT; i++) {
    if (hash(i, 271) > amt) continue;
    const r = 0.7 + 0.6 * hash(i, 272);
    const x = 382 + 46 * Math.sin(now * 0.37 * r + 6.28 * hash(i, 273)) + 14 * Math.sin(now * 1.9 * r + i);
    const y = 92 + 22 * Math.sin(now * 0.53 * r + 6.28 * hash(i, 274)) + 7 * Math.sin(now * 2.7 + i * 2);
    ctx.globalAlpha = Math.min(1, amt * 1.4);
    flapper(ctx, snapX(x), snapY(y), Math.sin(now * 17 * r + i) > 0, true);
  }
  ctx.globalAlpha = 1;
}
