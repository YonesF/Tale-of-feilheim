/**
 * The Guardian of the title screen (T-167): the last of the Ember Order, grown to the size of a mountain, sculpted
 * from signed distance fields and marched once into a material map (what each pixel is, which way it faces, its
 * creases, how much of the ember's light reaches it). The scene then lights it for every hour and season.
 *
 * World units are the title's native pixels: x = 0 is the statue's axis, y grows down, z towards the viewer.
 */
import { M, makeSheet, put, type Sheet } from '../../src/title-scene/land-sheet.ts';

const { abs, max, min, sin, cos, floor, hypot } = Math;
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ── Noise in space ──────────────────────────────────────────────────────────────────────────────────────────────
function h3(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function n3(x: number, y: number, z: number): number {
  const ix = floor(x), iy = floor(y), iz = floor(z);
  const s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - ix), fy = s(y - iy), fz = s(z - iz);
  const at = (a: number, b: number, c: number) => h3(ix + a, iy + b, iz + c);
  const x0 = mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy);
  const x1 = mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy);
  return mix(x0, x1, fz);
}
const f3 = (x: number, y: number, z: number): number => n3(x, y, z) * 0.55 + n3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + n3(x * 4.3, y * 4.3, z * 4.3) * 0.15;

// ── Shapes ──────────────────────────────────────────────────────────────────────────────────────────────────────
const ell = (x: number, y: number, z: number, a: number, b: number, c: number): number => {
  const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 < 1e-9 ? -min(a, b, c) : (k0 * (k0 - 1)) / k1;
};
const box = (x: number, y: number, z: number, a: number, b: number, c: number, r: number): number => {
  const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
/** A tapered capsule from A (radius ra) to B (radius rb). */
const limb = (x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number): number => {
  const ex = bx - ax, ey = by - ay, ez = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const t = clamp((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez));
  return hypot(px - ex * t, py - ey * t, pz - ez * t) - mix(ra, rb, t);
};
const smin = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };

// ── The body ────────────────────────────────────────────────────────────────────────────────────────────────────
const YAW = -0.3, HYAW = -0.2, HPITCH = 0.17;
const cY = cos(YAW), sY = sin(YAW), cH = cos(HYAW), sH = sin(HYAW), cP = cos(HPITCH), sP = sin(HPITCH);
/** The ember star on the breastplate, in body space. */
const STAR = { x: 0, y: 178, z: 47 };
/** Part ids, for the surface's own detail. */
const P = { HELM: 1, SLIT: 2, HORN: 3, GORGET: 4, CHEST: 5, CORE: 6, BELT: 7, FAULD: 8, PAUL: 9, ARM: 10, ELBOW: 11, FORE: 12, HAND: 13, CAPE: 14, POMMEL: 15, GRIP: 16, GUARD: 17, BLADE: 18, TRIM: 19, SPIKE: 20 } as const;

let bd = 0, bp = 0;
const add = (d: number, p: number): void => { if (d < bd) { bd = d; bp = p; } };
/** The four-pointed star, as a flat distance (negative inside). */
const star4 = (x: number, y: number, r: number): number => { const a = abs(x), b = abs(y); return (a + b + 1.9 * min(a, b) - r) * 0.55; };

function horn(x: number, y: number, z: number, side: number): number {
  // Out from the temple, then sweeping up; the wanderer's left one was struck off long ago.
  const pts = [[21, 66, 0, 9.5], [38, 57, 3, 9], [54, 41, 5, 7.4], [63, 20, 4, 5.2], [64, 0, 0, 2.8], [57, -12, -4, 0.7]];
  const last = side < 0 ? 3 : 6;
  let d = 1e9;
  for (let i = 0; i + 1 < last; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    d = smin(d, limb(x, y, z, a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, a[3]!, b[3]!), 3);
  }
  if (side < 0) d = max(d, (x * 0.62 - y * 0.78) - 5 + 3 * sin(y * 1.1 + z * 0.9));
  return d;
}

/** Distance to the statue at a world point; leaves the part in `bp`. */
function map(wx: number, wy: number, wz: number): number {
  bd = 1e9; bp = 0;
  const x = wx * cY - wz * sY, z = wx * sY + wz * cY, y = wy;
  const ax = abs(x), side = x < 0 ? -1 : 1;

  // The helm, turned a little further and bowed over the town.
  if (y < 152) {
    // A fifth larger than the body asks for: the head is what the sun and the moon stand behind.
    const HS = 1.2;
    let hx = x / HS, hy = (y - 130) / HS + 12, hz = (z - 4) / HS;
    const tx = hx * cH - hz * sH; hz = hx * sH + hz * cH; hx = tx;
    const ty = hy * cP - hz * sP; hz = hy * sP + hz * cP; hy = ty + 118;
    const hax = abs(hx);
    // A great helm: a rounded barrel, flat-topped, keeled down the front and flared at the hem.
    const w = 27 + step(96, 130, hy) * 3 - step(66, 44, hy) * 4;
    const bow = hypot(hx / w, hz / (w * 1.06)) ;
    let d = max((bow - 1) * w * 0.92, abs(hy - 88) - 41);
    const front = hz > 0 ? max(0, 5 - hax * 0.45) : 0;
    d -= front;
    // Rounded shoulders on the crown.
    d = max(d, (hypot(hx, hz) * 0.62 + (54 - hy) * 0.9) - 24);
    // The sight: a slit with a raised brow, and breaths punched below it.
    const slit = max(abs(hy - 84 - hax * 0.05) - 3.1, hax - 21, -hz + 4);
    if (slit < d + 9) d = max(d, -slit);
    add(d * 0.86 * HS, P.HELM);
    if (hz > 0) {
      const inner = max((bow - 1) * w + 5.5, abs(hy - 84) - 6);
      add(inner * HS, P.SLIT);
    }
    // The brow band, the cross of the visor and the hem, in old bronze.
    add(max(abs((bow - 1) * w * 0.92 - front - 0.9) - 1.5, abs(hy - 75.5 - hax * 0.05) - 2.3) * 0.86 * HS, P.TRIM);
    if (hz > 0) add(max(abs((bow - 1) * w * 0.92 - front - 0.8) - 1.3, hax - 2.4, abs(hy - 108) - 18) * 0.86 * HS, P.TRIM);
    add(max(abs((bow - 1) * w * 0.92 - front - 1) - 1.8, abs(hy - 127) - 2.6) * 0.86 * HS, P.TRIM);
    add(horn(hax, hy, hz, hx < 0 ? -1 : 1) * 0.9 * HS, P.HORN);
    // The bronze sockets the horns sit in.
    add((hypot(hypot(hy - 64 + (hax - 24) * 0.5, hz - 1) - 10.5, hax - 25.5) - 2.2) * 0.9 * HS, P.TRIM);
  }

  // The gorget: rings stepping down under the helm.
  for (let i = 0; i < 3; i++) {
    const r = 33 + i * 8, yy = 134 + i * 6;
    const q = hypot(x, z * 1.15);
    add(max(q - r, abs(y - yy - (z > 0 ? q * 0.03 : 0)) - 4.2 + (q - r) * 0.35) * 0.8, P.GORGET);
  }

  // The breastplate, keeled, with the star cut through it, and the fire behind.
  const keel = z > 0 ? max(0, 7 - ax * 0.22) : 0;
  let chest = ell(x, y - 186, z, 72, 68, 44) - keel * 0.8;
  chest = max(chest, y - 226 - ax * 0.12);
  const sx = x - STAR.x, sy = y - STAR.y;
  const st = star4(sx, sy, 27);
  if (z > 0) {
    // A raised rim round the star, then the opening itself.
    const rim = max(abs(st) - 1.9, chest - 2.6);
    add(rim * 0.8, P.TRIM);
    chest = max(chest, -max(st, 14 - z));
    add(max(ell(x, y - 186, z, 65, 61, 37) , st - 5), P.CORE);
  }
  add(chest * 0.9, P.CHEST);
  // The waist: three lames, a belt with a boss, and the skirt of plates.
  for (let i = 0; i < 3; i++) add(max(hypot(x, z * 1.5) - 60 + i * 3 + (y - 228 - i * 8) * 0.18, abs(y - 230 - i * 8) - 5) * 0.75, P.FAULD);
  add(max(hypot(x, z * 1.5) - 60, abs(y - 254) - 4.5) * 0.75, P.BELT);
  if (y > 246) {
    const r = 60 + (y - 256) * 0.42, saw = ((y - 256) % 15) / 15, a = Math.atan2(z * 1.5, x);
    const plate = abs(((a / 0.42) % 1 + 1) % 1 - 0.5);
    add(max(hypot(x, z * 1.5) - r - saw * 5 + step(0.42, 0.5, plate) * 3, 256 - y) * 0.55, P.FAULD);
  }

  // Pauldrons: four plates a side, each rolled out over the next, edged in bronze.
  {
    const crack = side > 0 && y < 170 ? 6 * step(0.58, 0.64, n3(y * 0.09, z * 0.09, 4)) : 0;
    for (let i = 3; i >= 0; i--) {
      const cx = 86 + i * 8, cy = 164 + i * 14, a = 47 - i * 4.5, b = 37 - i * 3.5, c = 45 - i * 4;
      let d = ell(ax - cx, y - cy, z, a, b, c);
      const edge = y - cy - 6 - (ax - cx) * 0.22;
      const lip = max(abs(d - 0.2) - 2, abs(edge + 1.5) - 2);
      d = max(d, edge) + (i === 0 ? crack : 0);
      add(d * 0.85, P.PAUL);
      add(lip * 0.85, P.TRIM);
    }
    // A thorn of iron on each shoulder, as he wore it in life.
    add(max(limb(ax, y, z, 90, 136, 0, 104, 101, -3, 8, 0.6), 0) * 0.8, P.SPIKE);
  }

  // Arms: down to the elbows, then in to the sword.
  {
    const lift = side > 0 ? 0 : 5;
    add(limb(ax, y, z, 104, 190, -2, 117, 244, 12, 21, 17), P.ARM);
    add(ell(ax - 119, y - 250, z - 14, 21, 17, 19) * 0.9, P.ELBOW);
    add(max(ell(ax - 128, y - 250, z - 12, 15, 23, 21), -(ax - 121)) * 0.8, P.TRIM);
    const t = clamp((118 - ax) / 92);
    const flare = 3.4 * step(0.78, 0.98, t) + 2 * step(0.2, 0.02, t);
    add((limb(ax, y, z, 116, 252, 18, 27, 238 + lift, 68, 17, 11) - flare) * 0.8, P.FORE);
    // Gauntlets folded over the grip, one above the other.
    const hy = side > 0 ? 229 : 243;
    add(smin(ell(ax - 15, y - hy, z - 74, 14, 9, 11), limb(ax, y, z, 27, 238 + lift, 68, 14, hy, 74, 10, 8), 5), P.HAND);
    for (let k = 0; k < 4; k++) add(limb(ax, y, z, 12, hy - 6.5 + k * 4, 83 - k * 0.6, -7, hy - 5.5 + k * 4, 84 - k * 0.6, 3.1, 2.5), P.HAND);
  }

  // The sword: pommel, grip, guard and a blade as wide as a road, driven into the earth.
  {
    const zz = z - 74;
    add(ell(x, y - 211, zz, 9.5, 9.5, 8), P.POMMEL);
    add(max(hypot(x, zz) - 5 - 0.6 * sin(y * 1.6), abs(y - 236) - 20), P.GRIP);
    const arm = box(x, y - 259 + ax * 0.04 - step(34, 50, ax) * 4, zz, 50, 5 + ax * 0.03, 7, 3);
    add(arm * 0.9, P.GUARD);
    add(ell(ax - 51, y - 254, zz, 6.5, 8, 7), P.GUARD);
    add(ell(x, y - 260, zz - 5, 9, 9, 6), P.TRIM);
    const bw = 17 - (y - 262) * 0.018;
    add(max(ax - bw, abs(zz) - 6 + ax * 0.32 + (ax < 4.5 ? 1.6 : 0), 262 - y) * 0.85, P.BLADE);
  }

  // The cloak: heavy folds off the shoulders, torn along one side.
  if (y > 132) {
    const fold = 7 * sin(x * 0.115 + 0.9 * sin(y * 0.021) + (x > 0 ? 0.6 : 0)) + 3 * sin(x * 0.27 + y * 0.018);
    const zf = -40 - fold * step(140, 230, y) - (y - 140) * 0.05 - 14 * step(90, 150, ax);
    const w = 112 + (y - 140) * 0.2 + 5 * sin(y * 0.05 + side) - (side > 0 ? 7 * step(0.45, 0.7, n3(y * 0.14, 3, 9)) : 0);
    add(max(abs(z - zf) - 4, ax - w, 138 + ax * 0.12 - y) * 0.6, P.CAPE);
  }
  return bd;
}

const PART_MAT: number[] = [];
PART_MAT[P.HELM] = M.IRON; PART_MAT[P.SLIT] = M.EMBER; PART_MAT[P.HORN] = M.HORN; PART_MAT[P.GORGET] = M.IRON; PART_MAT[P.CHEST] = M.IRON;
PART_MAT[P.CORE] = M.EMBER; PART_MAT[P.BELT] = M.BRONZE; PART_MAT[P.FAULD] = M.IRON; PART_MAT[P.PAUL] = M.IRON; PART_MAT[P.ARM] = M.IRON;
PART_MAT[P.ELBOW] = M.IRON; PART_MAT[P.FORE] = M.IRON; PART_MAT[P.HAND] = M.IRON; PART_MAT[P.CAPE] = M.CAPE; PART_MAT[P.POMMEL] = M.BRONZE;
PART_MAT[P.GRIP] = M.LEATHER; PART_MAT[P.GUARD] = M.BRONZE; PART_MAT[P.BLADE] = M.STEEL; PART_MAT[P.TRIM] = M.BRONZE; PART_MAT[P.SPIKE] = M.IRON;

/** Rays climb a little as they go in: the viewer stands far below and looks up. */
const RISE = -0.2;
const RL = hypot(1, RISE);

interface Hit { part: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; ao: number; emb: number }

function cast(px: number, py: number): Hit | null {
  let t = 0;
  const Z0 = 130, oy = py - RISE * 130;
  // The ray is written so a point on the statue's own plane (z = 0) lands on its own pixel.
  for (let i = 0; i < 150; i++) {
    const z = Z0 - t / RL, y = oy + (RISE * t) / RL;
    const d = map(px, y, z);
    if (d < 0.07) {
      const part = bp, e = 0.55;
      let nx = map(px + e, y, z) - map(px - e, y, z), ny = map(px, y + e, z) - map(px, y - e, z), nz = map(px, y, z + e) - map(px, y, z - e);
      const l = hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      let occ = 0, w = 1;
      for (const s of [2, 5, 10, 18]) { occ += w * (s - min(s, max(0, map(px + nx * s, y + ny * s, z + nz * s)))) / s; w *= 0.72; }
      const ao = clamp(1 - occ / 2.3);
      return { part, x: px, y, z, nx, ny, nz, ao, emb: emberAt(px, y, z, nx, ny, nz) };
    }
    t += d;
    if (t > 230) return null;
  }
  return null;
}

/** The star's place in the world, a little in front of the breastplate. */
const LX = STAR.x * cY + (STAR.z + 20) * sY, LZ = -STAR.x * sY + (STAR.z + 20) * cY, LY = STAR.y;
export const EMBER_AT = { x: LX - 3, y: LY + 9 };

/** The ember's light on a surface: falling off with distance, shadowed by the arms, the hands and the helm. */
function emberAt(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
  const dx = LX - x, dy = LY - y, dz = LZ - z, D = hypot(dx, dy, dz) || 1;
  const face = (nx * dx + ny * dy + nz * dz) / D;
  if (face <= -0.15) return 0;
  let sh = 1;
  for (let t = 2.5; t < D - 6;) {
    const d = map(x + (dx / D) * t + nx, y + (dy / D) * t + ny, z + (dz / D) * t + nz);
    if (d < 0.1) return 0;
    sh = min(sh, (9 * d) / t);
    t += max(1.2, d);
  }
  return clamp(((face + 0.15) / 1.15) * sh * 1.5 / (1 + (D / 46) ** 2));
}

/** Marks and weather on each part: joints, rivets, scratches, cracks, streaks of rust. Light units, about -1..0.5. */
function detail(h: Hit): number {
  const x = h.x * cY - h.z * sY, z = h.x * sY + h.z * cY, y = h.y, ax = abs(x);
  let t = (f3(x * 0.11, y * 0.11, z * 0.11) - 0.5) * 0.5;
  // Old cracks.
  const c = abs(f3(x * 0.045 + 7, y * 0.045, z * 0.045) - 0.5);
  if (h.part !== P.CAPE && h.part !== P.CORE && h.part !== P.SLIT && c < 0.012) t -= 0.4;
  // Rain streaks down the plates.
  if (h.nz > 0.2) t -= 0.16 * step(0.6, 0.85, n3(x * 0.42, y * 0.03, z * 0.42));
  switch (h.part) {
    case P.HELM: {
      // Breaths punched in the visor, rivets on the brow.
      if (z > 8 && y > 98 && y < 122) { const u = ((x * 0.95 + 200) % 6), v = (y + 200) % 6; if (ax > 6 && ax < 22 && u < 2 && v < 2.4) t -= 0.75; }
      break;
    }
    case P.CHEST: {
      const e = abs(ell(x, y - 186, 0, 58, 52, 40)); if (e < 1.1) t -= 0.4; else if (e < 2.4) t += 0.18;
      break;
    }
    case P.PAUL: case P.FAULD: case P.GORGET: {
      const r = (Math.atan2(z, ax - (h.part === P.PAUL ? 86 : 0)) * 9 + 100) % 1.6; if (r < 0.26 && h.ny > -0.2 && h.ny < 0.45) t += 0.24;
      break;
    }
    case P.FORE: { if (((ax + 3) % 21) < 1.4) t -= 0.35; break; }
    case P.HAND: { if (((ax + 40) % 5.5) < 1) t -= 0.25; break; }
    case P.HORN: { if ((hypot(ax - 21, y - 70) % 7) < 1.2) t -= 0.32; break; }
    case P.BLADE: { if (ax < 4.5) t -= 0.2; if (n3(x * 0.3, y * 0.5, 1) > 0.74) t += 0.25; if (ax < 3 && ((y + 3) % 11) < 6 && abs(ax - 1.4) < 1) t -= 0.4; break; }
    case P.GRIP: { if (((y + x * 0.5) % 4 + 4) % 4 < 1.3) t -= 0.4; break; }
    case P.TRIM: case P.BELT: case P.GUARD: case P.POMMEL: { if (n3(x * 0.4, y * 0.4, z * 0.4) > 0.66) t -= 0.25; break; }
  }
  return t;
}

/** Beaten iron: the surface leans a little this way and that, a hand's breadth at a time. */
function beaten(h: Hit, part: number): [number, number] {
  const k = part === P.CAPE ? 0.1 : part === P.BLADE ? 0.12 : 0.3, q = 0.17;
  const g = (a: number, b: number, c: number) => n3(a * q, b * q, c * q) * 0.6 + n3(a * q * 2.6, b * q * 2.6, c * q * 2.6) * 0.4;
  const o = g(h.x, h.y, h.z);
  return [(g(h.x + 2, h.y, h.z) - o) * k * 5, (g(h.x, h.y + 2, h.z) - o) * k * 5];
}

/** Where the painted Guardian lies in the world, native px. */
export const SPAN = { x0: -176, y0: -34, w: 352, h: 394 };

/**
 * Paints rows of the Guardian into a sheet, two by two samples a pixel: the part most samples hit, its light
 * averaged. The bake shares the rows out over the machine's cores.
 */
export function paintColossus(from = 0, to = SPAN.h, every = 1): Sheet {
  const { x0: X, y0: Y, w: WD, h: HT } = SPAN;
  const s = makeSheet('guardian', X, Y, WD, HT, 0.32, { rim: 1, flat: 0.04 });
  const O = [0.25, 0.75];
  for (let j = from; j < to; j += every) for (let i = 0; i < WD; i++) {
    const hs: Hit[] = [];
    for (const v of O) for (const u of O) { const h = cast(X + i + u, Y + j + v); if (h) hs.push(h); }
    if (hs.length < 2) continue;
    // The part with most votes, the nearest winning a tie, so thin trims stay whole.
    hs.sort((a, b) => b.z - a.z);
    let part = hs[0]!.part, votes = 0;
    for (const a of hs) { const n = hs.filter((b) => b.part === a.part).length; if (n > votes) { votes = n; part = a.part; } }
    const own = hs.filter((h) => h.part === part);
    const N = own.length, avg = (f: (h: Hit) => number) => own.reduce((a, h) => a + f(h), 0) / N;
    let nx = avg((h) => h.nx), ny = avg((h) => h.ny);
    const ao = avg((h) => h.ao), z = avg((h) => h.z);
    let tex = (ao - 1) * 0.95 + 0.06 + avg(detail);
    let mat = PART_MAT[part]!, emb = avg((h) => h.emb);
    const h = own[0]!;
    const bx = h.x * cY - h.z * sY, bz = h.x * sY + h.z * cY;
    const beat = beaten(h, part);
    nx = clamp(nx + beat[0], -1, 1); ny = clamp(ny + beat[1], -1, 1);
    if (part === P.CORE) {
      // White at the heart, falling to red coals at the points of the star, with veins of black slag.
      const r = hypot(bx - STAR.x, h.y - STAR.y);
      const slag = abs(f3(bx * 0.16, h.y * 0.16, 2) - 0.5);
      tex = 0.95 - r * 0.042 - (slag < 0.03 && r > 7 ? 0.5 : 0) + (f3(bx * 0.3, h.y * 0.3, 5) - 0.5) * 0.4;
      nx = ny = 0; emb = 0;
    } else if (part === P.SLIT) {
      // Two eyes burning in the dark of the sight.
      const lx = ((bx * cH - (bz - 4) * sH)) / 1.2, eye = hypot((abs(lx) - 11.5) / 5.4, (h.y - 76) / 3.1);
      tex = eye < 0.55 ? 1.05 : eye < 0.9 ? 0.72 : eye < 1.25 ? 0.4 : eye < 1.7 ? 0.05 : -0.36;
      nx = ny = 0; emb = 0;
    } else if (part === P.CHEST || part === P.PAUL || part === P.GORGET) {
      // Fire showing through the cracks, thinner the farther from the star.
      const r = hypot(bx - STAR.x, h.y - STAR.y, (bz - STAR.z) * 0.7);
      const v = abs(f3(bx * 0.055 + 3, h.y * 0.055 + 1, bz * 0.055) - 0.5);
      if (r > 19 && r < 74 && v < 0.0135 * (1 - r / 80)) { mat = M.EMBER; tex = 0.55 - r * 0.011; nx = ny = 0; emb = 0; }
    }
    // Moss, lichen and turf where rain has stood for an age.
    const up = -avg((q) => q.ny);
    const damp = f3(h.x * 0.05, h.y * 0.07, h.z * 0.05);
    if ((mat === M.IRON || mat === M.BRONZE) && part !== P.HAND && part !== P.HELM && up > 0.62 - (damp - 0.5) * 1.1 && ao > 0.35) {
      mat = M.MOSS; tex = tex * 0.6 + (h3(X + i, Y + j, 5) - 0.5) * 0.35;
    } else if (part === P.HELM && up > 0.8 - (damp - 0.5) * 0.9) { mat = M.MOSS; tex *= 0.7; }
    const vr = (floor(h3(floor(h.x / 9), floor(h.y / 7), part) * 4) << 6) | (floor(h3(X + i, Y + j, 1) * 64));
    put(s, X + i, Y + j, mat, clamp(128 + z * 0.8, 1, 255), nx, ny, clamp(tex, -1.27, 1.2), vr);
    s.emb[j * WD + i] = Math.round(clamp(emb) * 255);
  }
  return s;
}
