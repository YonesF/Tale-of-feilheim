/**
 * The title land (T-110): painters. Every layer of the land is painted here once, as material maps (land-sheet.ts):
 * far snowy peaks, a darker ridge, forested hills, the castle on its crag with its bridge, the valley wood, the cliff
 * where the knight kneels, and dark trees at the edges. Pure and deterministic: no DOM, no Math.random.
 */
import { LEFT, W } from './types.ts';
import { M, blob, finish, line, makeSheet, matAt, poly, put, rect, type Sheet } from './land-sheet.ts';
import { clamp, fbm, fbmP, h01, hash, noise1, smoothstep, vnoise, vnoiseP } from './land-util.ts';

/** The painted world spans a little past the view on both sides, for parallax. */
export const X0 = LEFT - 12;
export const X1 = W + 12;
export const WID = X1 - X0;

export interface Spot { x: number; y: number; w: number; h: number; v: number }
export interface Mist { name: string; y0: number; h: number; depth: number; dens: Uint8Array; speed: number; alpha: number }

export interface LandArt {
  /** Back to front; mists go between them by `after`. */
  sheets: Sheet[];
  mists: (Mist & { after: string })[];
  windows: Spot[];
  gate: Spot;
  chimneys: { x: number; y: number }[];
  banners: { x: number; y: number; len: number }[];
  falls: { x: number; y0: number; y1: number }[];
  /** The knight's cape is drawn per frame; its frames hang from here. */
  capeAt: { x: number; y: number };
}


// ---------------------------------------------------------------- trees

/**
 * A fir: overlapping skirts of boughs, each drooping toward its tips, ragged at the ends, lit as a cone. The tops of
 * the skirts face up (snow lies there); their undersides fall into shadow.
 */
export function pine(s: Sheet, cx: number, baseY: number, h: number, half: number, z: number, seed: number, mat: number = M.PINE): void {
  const top = baseY - h;
  const v = (hash(seed, 1) & 3) << 6;
  // Trunk.
  for (let y = Math.floor(baseY - h * 0.3); y < baseY; y++) {
    put(s, cx, y, M.WOOD, z, -0.3, 0, -0.15, v);
    if (h > 60) put(s, cx + 1, y, M.WOOD, z, 0.5, 0, -0.1, v);
  }
  const crownH = h * 0.88;
  const tiers = Math.max(2, Math.round(crownH / (4.2 + h * 0.035)));
  // The tip.
  for (let y = Math.floor(top); y < top + 3; y++) put(s, cx, y, mat, z, 0, -0.6, 0.05, v);
  for (let i = 0; i < tiers; i++) {
    const t1 = (i + 1) / tiers;
    const j0 = i ? (h01(i, 3, seed) - 0.5) * 0.5 : 0, j1 = i < tiers - 1 ? (h01(i + 1, 3, seed) - 0.5) * 0.5 : 0;
    const yt = top + 1 + ((i + j0) / tiers) * crownH * 0.92;
    const yb = top + ((i + 1 + j1) / tiers) * crownH + 1;
    const hwBase = half * (0.16 + 0.84 * Math.pow(t1, 0.85));
    const big = h > 70;
    const kl = (0.78 + h01(i, 1, seed) * 0.42) * (big && h01(i, 4, seed) < 0.18 ? 0.6 : 1);
    const kr = (0.78 + h01(i, 2, seed) * 0.42) * (big && h01(i, 5, seed) < 0.18 ? 0.6 : 1);
    const nb = 1 + Math.floor(hwBase / 6), sc = Math.min(3, hwBase * 0.22), ph = h01(i, 6, seed) * 3;
    const droop = 0.6 + hwBase * 0.35;
    const lean = (noise1(i * 0.7, seed) - 0.5) * Math.min(2, h * 0.03);
    const xl = Math.floor(cx + lean - hwBase * kl - 1), xr = Math.ceil(cx + lean + hwBase * kr + 1);
    for (let x = xl; x <= xr; x++) {
      const dx = x + 0.5 - (cx + lean + 0.5);
      const hw = dx < 0 ? hwBase * kl : hwBase * kr;
      const u = Math.abs(dx) / Math.max(0.6, hw);
      // Ragged bough ends.
      const rag = (h01(x, i, seed + 7) - 0.5) * 0.35 + (vnoise(x * 0.5, i * 3.1, seed + 8) - 0.5) * 0.3;
      if (u > 1 + rag) continue;
      const colTop = yt + u * (yb - yt) * 0.85;
      const colBot = yb + Math.pow(u, 1.6) * droop - Math.abs(Math.sin(u * Math.PI * nb + ph)) * sc * u + (h01(x, i, seed + 9) < 0.25 ? 1 : 0);
      for (let y = Math.floor(colTop); y < colBot; y++) {
        const fy = (y - colTop) / Math.max(1, colBot - colTop);
        const under = fy > 0.7 ? -0.32 : fy > 0.5 ? -0.12 : 0;
        const needle = (h01(x, y, seed + 5) - 0.5) * 0.16 + ((x + y * 2) % 5 === 0 ? -0.1 : 0);
        put(s, x, y, mat, z, clamp(dx / Math.max(1, hw), -1, 1) * 0.9, -0.7 + fy * 1.1, under + needle - (Math.abs(dx) < 1 ? 0.1 : 0), v);
      }
    }
  }
}

/** A broadleaf tree: a forked trunk, twigs, and clumps of leaves that change with the season. */
export function broadleaf(s: Sheet, cx: number, baseY: number, h: number, z: number, seed: number, spread = 1): void {
  const crownY = baseY - h * 0.66;
  const cr = h * 0.3 * spread;
  // Trunk, slightly tapering.
  for (let y = Math.floor(baseY - h * 0.5); y < baseY; y++) {
    const t = (baseY - y) / (h * 0.5);
    const tw = Math.max(1, Math.round(2.4 - t * 1.2 + (y > baseY - 3 ? 1 : 0)));
    const lean = Math.round((noise1(y * 0.1, seed) - 0.5) * 2);
    for (let x = cx - tw + lean; x <= cx + tw - 1 + lean; x++) put(s, x, y, M.WOOD, z, (x - cx - lean + 0.5) / tw, 0, (h01(x, y, seed) - 0.5) * 0.25);
  }
  // Branches: a few limbs, each forking twice.
  const limb = (x: number, y: number, ang: number, len: number, depth: number, k: number): void => {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    line(s, x, y, x2, y2, M.BRANCH, z, Math.cos(ang) * 0.5, -0.3, 0);
    if (depth > 0)
      for (let j = 0; j < 2; j++) {
        const a = ang + (j ? 0.5 : -0.5) + (h01(k, j, seed) - 0.5) * 0.6;
        limb(x2, y2, a, len * 0.62, depth - 1, k * 3 + j + 1);
      }
  };
  const forkY = baseY - h * 0.46;
  for (let i = 0; i < 5; i++) {
    const ang = -Math.PI / 2 + (i - 2) * 0.42 + (h01(i, 9, seed) - 0.5) * 0.3;
    limb(cx, forkY, ang, h * 0.2, 2, i + 1);
  }
  // Leaf clumps.
  const blobs = 7 + (hash(seed, 2) % 4);
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2 + h01(i, 1, seed) * 0.8;
    const d = (0.35 + h01(i, 2, seed) * 0.55) * cr;
    const bx = cx + Math.cos(a) * d * 1.15, by = crownY + Math.sin(a) * d * 0.75 - (i === 0 ? cr * 0.3 : 0);
    const r = cr * (0.42 + h01(i, 3, seed) * 0.25);
    const vr = ((hash(i, seed, 4) & 3) << 6) | ((hash(i, seed, 5) & 63));
    blob(s, bx, by, r * 1.1, r * 0.85, M.LEAF, z + 1, vr, 0.5, seed + i, (x, y) => (vnoise(x * 0.5, y * 0.5, seed) - 0.5) * 0.5);
  }
  blob(s, cx, crownY - cr * 0.1, cr * 0.75, cr * 0.6, M.LEAF, z + 1, ((hash(seed, 7) & 3) << 6) | 20, 0.4, seed + 99, (x, y) => (vnoise(x * 0.5, y * 0.5, seed) - 0.5) * 0.5);
}

// ---------------------------------------------------------------- mountains

interface Peak { x: number; y: number; hw: number }

/** A mountain range: cones with ridged noise, so faces break into spurs and gullies. */
function range(s: Sheet, peaks: readonly Peak[], mat: number, z: number, seed: number, rough: number, fringe = 0): void {
  const top = (x: number): number => {
    let y = Infinity;
    for (const p of peaks) y = Math.min(y, p.y + Math.pow(Math.abs(x - p.x) / p.hw, 1.15) * p.hw * 0.62);
    return y + (fbm(x * 0.03, 0.5, seed) - 0.5) * rough * 2 + (h01(x, 0, seed) - 0.5) * 1.2;
  };
  const surf = (x: number, y: number): number => {
    let best = Infinity, sx = 0;
    for (const p of peaks) {
      const v = p.y + Math.pow(Math.abs(x - p.x) / p.hw, 1.15) * p.hw * 0.62;
      if (v < best) { best = v; sx = x - p.x; }
    }
    const ridged = 1 - Math.abs(fbm(x * 0.045, y * 0.03, seed + 2) * 2 - 1);
    return -Math.abs(sx) * 0.8 + ridged * 26 + fbm(x * 0.12, y * 0.12, seed + 4) * 6;
  };
  // The surface, sampled once on a grid one pixel wider than the sheet, for its gradient.
  const gw = s.w + 2, gh = s.h + 2;
  const grid = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) grid[j * gw + i] = surf(s.x0 - 1 + i, s.y0 - 1 + j);
  const at = (x: number, y: number) => grid[(y - s.y0 + 1) * gw + (x - s.x0 + 1)];
  for (let x = s.x0; x < s.x0 + s.w; x++) {
    const ty = Math.round(top(x));
    for (let y = Math.max(s.y0, ty); y < s.y0 + s.h; y++) {
      const gx = at(x + 1, y) - at(x - 1, y);
      const gy = at(x, y + 1) - at(x, y - 1);
      const nx = clamp(-gx * 0.45, -1, 1);
      const ny = clamp(-0.35 + gy * 0.15, -1, 0.6);
      const streak = (vnoise(x * 0.25 + y * 0.18, y * 0.05, seed + 6) - 0.5) * 0.35;
      put(s, x, y, mat, z, nx, ny, streak + (h01(x, y, seed + 8) - 0.5) * 0.12);
    }
    if (fringe && h01(x, 1, seed + 11) < fringe) {
      const ph = 1 + Math.floor(h01(x, 2, seed + 11) * 3);
      for (let k = 1; k <= ph; k++) put(s, x, ty - k, M.PINE, z, 0, -0.3, -0.2);
    }
  }
}

// ---------------------------------------------------------------- the castle

const brick = (bx: number, by: number, seed: number) => (x: number, y: number): number => {
  const row = y - by;
  const course = Math.floor(row / 4);
  let t = 0;
  if (((row % 4) + 4) % 4 === 3 && h01(x >> 1, course, seed + 1) < 0.7) t -= 0.07;
  else if ((((x - bx) + (course & 1) * 4) % 8 + 8) % 8 === 0 && h01(course, x, seed + 2) < 0.6) t -= 0.06;
  t += (vnoise(x * 0.18, y * 0.12, seed) - 0.5) * 0.22;
  // Rain streaks down the walls.
  if (vnoise(x * 0.9, y * 0.04, seed + 3) > 0.74) t -= 0.1;
  return t;
};

/** A gothic window: a pointed slit, recorded for its glow. */
function gwin(s: Sheet, x: number, y: number, w: number, h: number, z: number, wins: Spot[], seed: number): void {
  const v = hash(x, y, seed) & 255;
  for (let yy = 0; yy < h; yy++)
    for (let xx = 0; xx < w; xx++) {
      if (w >= 2 && yy === 0 && (xx === 0 || xx === w - 1) && w <= 3) continue;
      if (w >= 3 && yy === 0 && xx !== Math.floor(w / 2)) continue;
      put(s, x + xx, y + yy, M.WINDOW, z, 0, 0, (yy / h) * 0.3 - 0.1, v);
    }
  // Sill.
  for (let xx = -1; xx <= w; xx++) put(s, x + xx, y + h, M.STONE, z, 0, -0.8, 0.1);
  wins.push({ x: x + w / 2, y: y + h / 2, w, h, v });
}

/** A round tower: a stone cylinder, a ring of corbels, and a pointed roof or battlements. */
function tower(s: Sheet, cx: number, baseY: number, topY: number, r: number, z: number, roofH: number, wins: Spot[], seed: number, opts: { cren?: boolean; winRows?: number } = {}): { tipX: number; tipY: number } {
  const body = brick(cx, topY, seed);
  for (let y = topY; y < baseY; y++)
    for (let x = Math.round(cx - r); x < Math.round(cx + r); x++) {
      const nx = (x + 0.5 - cx) / r;
      put(s, x, y, M.STONE, z, nx, 0.05, body(x, y) - (y > baseY - 4 ? 0.1 : 0) - (Math.abs(nx) > 0.85 ? 0.08 : 0));
    }
  // Corbelled ring.
  for (let x = Math.round(cx - r - 1); x < Math.round(cx + r + 1); x++) {
    put(s, x, topY, M.STONE, z + 1, (x + 0.5 - cx) / (r + 1), -0.5, 0.05);
    put(s, x, topY + 1, M.STONE, z + 1, (x + 0.5 - cx) / (r + 1), 0.5, -0.25 + (((x - cx) & 1) ? -0.2 : 0));
  }
  if (opts.cren) {
    for (let x = Math.round(cx - r - 1); x < Math.round(cx + r + 1); x++)
      if ((((x - Math.round(cx - r - 1)) % 3) + 3) % 3 !== 2) { put(s, x, topY - 1, M.STONE, z + 1, (x - cx) / r, -0.3, 0); put(s, x, topY - 2, M.STONE, z + 1, (x - cx) / r, -0.6, 0.05); }
  }
  let tip = { tipX: cx, tipY: topY };
  if (roofH > 0) {
    const rr = r + 1.5;
    for (let y = Math.floor(topY - roofH); y < topY; y++) {
      const t = (y - (topY - roofH)) / roofH;
      // Gothic flare: a little concave, wider at the eaves.
      const hw = rr * Math.pow(t, 1.35);
      for (let x = Math.round(cx - hw); x < Math.round(cx + hw); x++) {
        const nx = (x + 0.5 - cx) / Math.max(1, hw);
        const shingle = ((y & 1) === 0 && ((x + (y >> 1)) & 1) === 0) ? -0.12 : 0;
        put(s, x, y, M.ROOF, z + 2, nx * 0.9, -0.45, shingle + (h01(x, y, seed + 3) - 0.5) * 0.1);
      }
    }
    // Finial.
    const ty = Math.floor(topY - roofH);
    put(s, cx - 0.5, ty - 1, M.GOLD, z + 2, 0, -0.5, 0.2);
    put(s, cx - 0.5, ty - 2, M.GOLD, z + 2, 0, -0.5, 0.2);
    tip = { tipX: Math.floor(cx - 0.5), tipY: ty - 2 };
    // Dormer on taller roofs.
    if (roofH > 22) {
      const dy = Math.floor(topY - roofH * 0.38);
      gwin(s, Math.round(cx) - 1, dy, 1, 2, z + 3, wins, seed + 7);
      put(s, Math.round(cx) - 1, dy - 1, M.ROOF, z + 3, 0, -0.8, 0.2);
    }
  }
  // Windows down the shaft.
  const rows = opts.winRows ?? Math.max(1, Math.floor((baseY - topY - 6) / 10));
  for (let i = 0; i < rows; i++) {
    const wy = topY + 5 + i * 10;
    if (wy + 4 > baseY - 2) break;
    const wx = Math.round(cx - 0.5 + (h01(i, seed, 1) - 0.5) * r * 0.6);
    gwin(s, wx, wy, r > 4 ? 2 : 1, r > 4 ? 4 : 3, z + 1, wins, seed + i);
  }
  return tip;
}

/** A wall with battlements on top. */
function wall(s: Sheet, x: number, y: number, w: number, h: number, z: number, seed: number, nx = 0): void {
  const b = brick(x, y, seed);
  rect(s, x, y, w, h, M.STONE, z, () => [nx, 0.05], (xx, yy) => b(xx, yy) + (yy < y + 2 ? 0.08 : 0));
  for (let xx = x; xx < x + w; xx++) {
    if ((xx - x) % 4 < 2) { put(s, xx, y - 1, M.STONE, z, nx, -0.4, 0.05); put(s, xx, y - 2, M.STONE, z, nx, -0.7, 0.1); }
    put(s, xx, y + 1, M.STONE, z, nx, 0.4, -0.22);
  }
}

/** A steep roof over a hall: a gable seen from the side (a trapezoid), shingled. */
function hallRoof(s: Sheet, x: number, y: number, w: number, h: number, z: number, seed: number): void {
  const pts = [x - 1, y + h, x + 3, y, x + w - 3, y, x + w + 1, y + h];
  poly(s, pts, M.ROOF, z, (xx, yy) => {
    const t = (yy - y) / h;
    const nx = xx < x + 3 + t * -4 + 1 ? -0.7 : xx > x + w - 4 ? 0.7 : 0;
    return [nx, -0.55];
  }, (xx, yy) => (((yy - y) % 3 === 2) ? -0.15 : 0) + (h01(xx, yy, seed) - 0.5) * 0.14 + ((xx * 7 + (yy - y) * 3) % 11 === 0 ? -0.12 : 0));
  for (let xx = x + 3; xx < x + w - 3; xx++) put(s, xx, y - 1, M.ROOF, z, 0, -1, 0.2);
}

/** Faceted rock: Voronoi cells, each its own plane, biased to face outward from `cx`. */
function crag(s: Sheet, pts: readonly number[], cx: number, mat: number, z: number, seed: number, cell = 7, tall = 0.8): void {
  poly(s, pts, mat, z, (x, y) => {
    const gx = Math.floor(x / cell), gy = Math.floor(y / (cell * tall));
    let best = 1e9, bi = 0, bj = 0;
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const px = (gx + i + h01(gx + i, gy + j, seed)) * cell;
        const py = (gy + j + h01(gx + i, gy + j, seed + 1)) * cell * tall;
        const d = (px - x) ** 2 + (py - y) ** 2;
        if (d < best) { best = d; bi = gx + i; bj = gy + j; }
      }
    const out = clamp((x - cx) / 40, -1, 1);
    const nx = clamp(out * 0.6 + (h01(bi, bj, seed + 2) - 0.5) * 1.3, -1, 1);
    const ny = clamp(-0.1 + (h01(bi, bj, seed + 3) - 0.5) * 1.1, -0.9, 0.7);
    return [nx, ny];
  }, (x, y) => (fbm(x * 0.15, y * 0.15, seed + 5) - 0.5) * 0.45 + (h01(x, y, seed + 6) - 0.5) * 0.1 - (vnoise(x * 0.6, y * 0.08, seed + 7) > 0.78 ? 0.35 : 0));
}

function paintCastle(s: Sheet, art: LandArt): void {
  const wins = art.windows;
  const Z = 20;
  // The crag the castle stands on: sheer faces broken into tall facets, its top ragged over the walls' feet.
  const cragPts: number[] = [];
  for (let x = 324; x <= 468; x += 2) {
    const nearGate = x < 346 ? 4 : 0;
    cragPts.push(x, 153 + nearGate + Math.round((noise1(x * 0.08, 44) - 0.5) * 10 + (h01(x, 1, 45) - 0.5) * 2));
  }
  const right: [number, number][] = [[472, 170], [469, 184], [476, 200], [474, 214], [482, 232], [488, 252], [496, 272]];
  const left: [number, number][] = [[294, 272], [300, 250], [298, 236], [306, 222], [304, 206], [312, 192], [314, 178], [320, 168]];
  for (const [x, y] of right) cragPts.push(x + (h01(x, y, 3) - 0.5) * 3, y);
  for (const [x, y] of left) cragPts.push(x + (h01(x, y, 3) - 0.5) * 3, y);
  crag(s, cragPts, 392, M.CLIFF, Z + 12, 41, 7, 2.2);
  // A rock outcrop where the bridge lands on the near side.
  crag(s, [232, 168, 236, 156, 252, 152, 258, 160, 262, 180, 258, 210, 250, 240, 236, 272, 222, 272, 226, 220, 230, 190], 245, M.CLIFF, Z, 43, 6);
  // Moss in the crag's ledges.
  for (let x = 292; x < 495; x++)
    for (let y = 156; y < 272; y++) {
      if (matAt(s, x, y) !== M.CLIFF) continue;
      if (matAt(s, x, y - 1) === 0 || (vnoise(x * 0.2, y * 0.35, 77) > 0.72 && h01(x, y, 78) > 0.3)) put(s, x, y, M.MOSS, Z, 0, -0.6, (h01(x, y, 79) - 0.5) * 0.3, hash(x, y) & 0xc0);
    }

  // The bridge: a long deck on tall arched piers.
  const deckY = 149;
  const bx0 = 242, bx1 = 334;
  for (let x = bx0; x < bx1; x++) {
    for (let y = deckY; y < deckY + 4; y++) put(s, x, y, M.STONE, Z + 2, 0, y === deckY ? -0.7 : 0.1, brick(bx0, deckY, 5)(x, y) + (y === deckY + 3 ? -0.2 : 0));
    // Parapet with gaps.
    if ((x - bx0) % 5 !== 4) put(s, x, deckY - 1, M.STONE, Z + 2, 0, -0.6, 0.1);
    if ((x - bx0) % 5 === 1 || (x - bx0) % 5 === 2) put(s, x, deckY - 2, M.STONE, Z + 2, 0, -0.8, 0.15);
  }
  const piers = [262, 282, 302, 322];
  for (const px of piers) {
    const pw = 5;
    for (let y = deckY + 4; y < 272; y++) {
      const widen = y > 200 ? Math.floor((y - 200) / 18) : 0;
      for (let x = px - widen; x < px + pw + widen; x++) put(s, x, y, M.STONE, Z + 1, (x - px - pw / 2) / (pw / 2 + widen) * 0.8, 0.05, brick(px, deckY, 6)(x, y) - 0.05);
    }
    // Cutwater ledge.
    for (let x = px - 1; x <= px + pw; x++) put(s, x, deckY + 4, M.STONE, Z + 1, 0, -0.6, 0.1);
  }
  // Arches between piers: spandrel walls with round openings.
  const spans = [bx0, ...piers, bx1];
  for (let i = 0; i + 1 < spans.length; i++) {
    const a = spans[i] + (i === 0 ? 0 : 5), b = spans[i + 1];
    const mid = (a + b) / 2, half = (b - a) / 2;
    for (let x = a; x < b; x++) {
      const dx = (x + 0.5 - mid) / half;
      const archTop = deckY + 5 + Math.round((1 - Math.sqrt(Math.max(0, 1 - dx * dx))) * half * 0.9);
      for (let y = deckY + 4; y < archTop; y++) put(s, x, y, M.STONE, Z + 1, 0, 0.1, brick(a, deckY, 8)(x, y) - 0.05);
      // Voussoirs: the arch ring a shade darker underneath.
      put(s, x, archTop - 1, M.STONE, Z + 1, 0, 0.8, -0.3);
    }
  }
  // Lanterns along the bridge.
  for (const lx of [252, 272, 292, 312]) {
    put(s, lx, deckY - 3, M.WOOD, Z + 3, 0, 0, 0);
    put(s, lx, deckY - 4, M.WOOD, Z + 3, 0, 0, 0);
    put(s, lx, deckY - 5, M.WINDOW, Z + 3, 0, 0, 0.3, 10);
    wins.push({ x: lx + 0.5, y: deckY - 4.5, w: 1, h: 1, v: 10 });
  }
  // The bridge's near gate tower on its outcrop.
  tower(s, 245, 158, 128, 5.5, Z + 3, 16, wins, 101, { winRows: 2 });
  wall(s, 238, 140, 4, 18, Z + 2, 9);

  // Curtain wall around the crag top.
  wall(s, 330, 138, 128, 24, Z + 3, 11);
  // Buttresses.
  for (const x of [344, 362, 418, 436, 450]) {
    poly(s, [x, 162, x, 146, x + 1, 143, x + 3, 146, x + 3, 162], M.STONE, Z + 4, (xx) => [xx === x ? -0.6 : 0.4, -0.1], brick(x, 140, 12));
  }
  // Gatehouse and its burning gate, facing the bridge.
  wall(s, 326, 124, 16, 38, Z + 5, 13, -0.15);
  tower(s, 327, 160, 120, 3.2, Z + 6, 13, wins, 103, { winRows: 1 });
  tower(s, 341, 160, 118, 3.2, Z + 6, 14, wins, 104, { winRows: 1 });
  for (let y = 145; y < 160; y++)
    for (let x = 330; x < 338; x++) {
      const dx = (x + 0.5 - 334) / 4;
      if (y < 149 && 145 + (1 - Math.sqrt(Math.max(0, 1 - dx * dx))) * 4 > y) continue;
      put(s, x, y, M.GATE, Z + 6, 0, 0, (y - 145) / 15 * 0.5 - Math.abs(dx) * 0.3, 0);
    }
  for (let x = 329; x < 339; x++) put(s, x, 144, M.STONE, Z + 6, 0, -0.4, 0.15);
  art.gate = { x: 334, y: 153, w: 8, h: 14, v: 0 };

  // Great hall: tall windows under a steep roof, chimneys.
  wall(s, 348, 112, 30, 30, Z + 4, 14);
  for (let i = 0; i < 4; i++) gwin(s, 351 + i * 7, 119, 2, 7, Z + 5, wins, 200 + i);
  for (let i = 0; i < 4; i++) gwin(s, 351 + i * 7, 131, 2, 4, Z + 5, wins, 210 + i);
  hallRoof(s, 347, 92, 32, 20, Z + 5, 15);
  rect(s, 354, 86, 3, 10, M.STONE, Z + 6, (x) => [(x - 355) * 0.6, 0], brick(354, 86, 16));
  rect(s, 372, 89, 2, 8, M.STONE, Z + 6, (x) => [(x - 372.5) * 0.8, 0], brick(372, 89, 17));
  art.chimneys.push({ x: 355.5, y: 85 }, { x: 373, y: 88 });

  // Left round tower over the hall.
  const tl = tower(s, 366, 112, 84, 5, Z + 6, 26, wins, 105);
  art.banners.push({ x: tl.tipX, y: tl.tipY, len: 7 });

  // The keep: tall and square, corner turrets, a needle spire.
  const kx = 384, kw = 28;
  wall(s, kx, 66, kw, 76, Z + 7, 18);
  for (const [r, wy, wh] of [[0, 74, 8], [1, 92, 6], [2, 108, 5], [3, 124, 4]] as const)
    for (let c = 0; c < 3; c++) {
      if (r > 0 && h01(r, c, 31) < 0.3) continue;
      // Twin lancets in the upper hall, single ones below.
      if (r < 2) { gwin(s, kx + 4 + c * 8, wy, 1, wh, Z + 8, wins, 300 + r * 3 + c); gwin(s, kx + 6 + c * 8, wy, 1, wh, Z + 8, wins, 330 + r * 3 + c); }
      else gwin(s, kx + 5 + c * 8, wy, 2, wh, Z + 8, wins, 300 + r * 3 + c);
    }
  // Rose window.
  for (let y = -3; y <= 3; y++)
    for (let x = -3; x <= 3; x++) {
      const d = Math.hypot(x, y);
      if (d < 3.3) put(s, kx + 14 + x, 60 + y, d < 1.2 || (Math.abs(x) === Math.abs(y) && d < 3) || x === 0 || y === 0 ? M.WINDOW : M.STONE, Z + 9, 0, 0, d < 1.2 ? 0.4 : 0, 77);
    }
  wins.push({ x: kx + 14.5, y: 60.5, w: 6, h: 6, v: 77 });
  wall(s, kx + 4, 50, kw - 8, 16, Z + 8, 19);
  // The needle spire.
  const sx = kx + kw / 2;
  for (let y = 4; y < 51; y++) {
    const t = (y - 4) / 47;
    const hw = 1 + Math.pow(t, 1.6) * 10;
    for (let x = Math.round(sx - hw); x < Math.round(sx + hw); x++) {
      const nx = (x + 0.5 - sx) / hw;
      const band = (y % 9 === 0) ? 0.18 : 0;
      put(s, x, y, M.ROOF, Z + 9, nx * 0.9, -0.4, band + ((x + y) % 4 === 0 ? -0.1 : 0) + (h01(x, y, 19) - 0.5) * 0.1);
    }
  }
  for (let y = 0; y < 4; y++) put(s, sx - 0.5, y, M.GOLD, Z + 9, 0, -0.5, 0.25);
  put(s, sx - 1.5, 2, M.GOLD, Z + 9, 0, 0, 0.2);
  put(s, sx + 0.5, 2, M.GOLD, Z + 9, 0, 0, 0.2);
  art.banners.push({ x: Math.floor(sx - 0.5), y: 0, len: 10 });
  // Corner turrets of the keep.
  for (const [tx, top] of [[kx + 1, 48], [kx + kw - 1, 46]] as const) {
    const tp = tower(s, tx, 70, top, 3.4, Z + 10, 20, wins, 400 + tx, { winRows: 1 });
    void tp;
  }
  // Pinnacles on the keep's shoulders.
  for (const px of [kx + 6, kx + kw - 7]) {
    for (let y = 40; y < 50; y++) {
      const hw = (y - 40) / 10 * 1.6;
      for (let x = Math.round(px - hw); x <= Math.round(px + hw); x++) put(s, x, y, M.ROOF, Z + 9, (x - px) / 2, -0.5, 0);
    }
  }

  // Right wing: a big round tower and a smaller one.
  const t2 = tower(s, 425, 140, 74, 7, Z + 6, 34, wins, 106);
  art.banners.push({ x: t2.tipX, y: t2.tipY, len: 8 });
  tower(s, 444, 142, 98, 4.5, Z + 5, 22, wins, 107);
  tower(s, 455, 150, 116, 3, Z + 4, 14, wins, 108, { winRows: 1 });
  // A hall linking keep and wing.
  wall(s, 411, 104, 10, 38, Z + 5, 20);
  hallRoof(s, 410, 92, 12, 12, Z + 5, 21);
  gwin(s, 414, 112, 2, 5, Z + 6, wins, 500);
  gwin(s, 414, 124, 2, 4, Z + 6, wins, 501);
  rect(s, 433, 96, 2, 8, M.STONE, Z + 4, (x) => [(x - 433.5) * 0.8, 0], brick(433, 96, 22));
  art.chimneys.push({ x: 434, y: 95 });
  // A slim tower behind the hall at the left, for a deeper skyline.
  tower(s, 356, 112, 96, 2.6, Z + 2, 16, wins, 109, { winRows: 1 });
  tower(s, 398, 66, 66, 0, Z + 6, 0, wins, 0, { winRows: 0 });

  // A waterfall from a spring in the crag.
  for (let y = 164; y < 238; y++) {
    const x = 349 + Math.round((y - 164) * 0.04);
    for (let k = 0; k < 2 + (y > 200 ? 1 : 0); k++) put(s, x + k, y, M.WATER, Z + 13, k === 0 ? -0.4 : 0.4, 0, (h01(x, y, 61) - 0.5) * 0.4, 0);
  }
  art.falls.push({ x: 349.5, y0: 164, y1: 238 });
}

// ---------------------------------------------------------------- the knight

/** The knight kneels facing the castle, both hands on the pommel of a sword planted before him. */
/** The knight's size against the native grid. */
export const KNIGHT_K = 1.3;

function paintKnight(s: Sheet, ox: number, gy: number): void {
  const Z = 200, k = KNIGHT_K;
  const X = (a: number) => ox + a * k, Y = (b: number) => gy + b * k;
  const P = (...p: number[]) => p.map((v, i) => (i & 1 ? Y(v) : X(v)));
  const lame = (_x: number, y: number) => (Math.round((gy - y) / k) % 3 === 0 ? -0.22 : 0);
  // Back leg: thigh down to the knee on the ground, the greave lying behind, the boot's toe dug in.
  poly(s, P(-3, -12, 2, -12, -1, -3, -5, -3), M.STEEL, Z, (x) => [(x - X(-1.5)) / (4 * k), 0.1], () => -0.15);
  poly(s, P(-6, -3, -1, -3, 0, 0, -11, 0, -12, -2), M.STEEL, Z + 1, (_x, y) => [0, y < Y(-1.5) ? -0.7 : 0.3], () => -0.05);
  blob(s, X(-3.5), Y(-2.5), 1.8 * k, 1.6 * k, M.STEEL, Z + 2, 0);
  poly(s, P(-14, -2, -11, -2, -11, 0, -14, 0), M.LEATHER, Z + 1, () => [-0.3, -0.2]);
  // Front leg: thigh forward to a raised knee, shin straight down to the foot.
  poly(s, P(-1, -13, 7, -12, 9, -10, 8, -7, -1, -8), M.STEEL, Z + 3, (_x, y) => [0.2, y < Y(-11) ? -0.75 : 0.25], lame);
  poly(s, P(5, -8, 9, -8, 9, -2, 11, -1, 11, 0, 5, 0), M.STEEL, Z + 3, (x) => [(x - X(7)) / (2.5 * k), 0.1], () => 0);
  poly(s, P(5, -1, 11.5, -1, 11.5, 0.6, 5, 0.6), M.LEATHER, Z + 4, () => [0, 0.5], () => -0.2);
  blob(s, X(8), Y(-9.5), 1.9 * k, 1.8 * k, M.STEEL, Z + 4, 0, 0, 0, () => 0.1);
  // Faulds over the hips, a belt with a gold buckle.
  poly(s, P(-4, -16, 4, -16, 5, -11, -4, -10), M.STEEL, Z + 4, (x) => [(x - ox) / (6 * k), 0.25], lame);
  poly(s, P(-4, -17.2, 5, -17.2, 5, -16, -4, -16), M.LEATHER, Z + 5, () => [0, 0]);
  put(s, X(1), Y(-16.6), M.GOLD, Z + 6, 0, 0, 0.3);
  put(s, X(1) + 1, Y(-16.6), M.GOLD, Z + 6, 0.5, 0, 0.1);
  // The cuirass, leaning toward the sword; a ridge down its middle.
  poly(s, P(-4, -16, 5, -16, 6, -22, 4, -27, -2, -28, -5, -24), M.STEEL, Z + 5,
    (x, y) => [(x - X(0.5)) / (5.5 * k), (y - Y(-22)) / (12 * k)], (x, y) => (Math.abs(x - X(2) - (y - Y(-16)) * 0.08) < 0.6 ? 0.25 : 0));
  // Pauldron in lames.
  blob(s, X(1.5), Y(-26.5), 4.2 * k, 2.6 * k, M.STEEL, Z + 7, 0, 0, 0, (_x, y) => (Math.abs(y - Y(-25.5)) < 0.6 ? -0.25 : 0.05));
  // Arm reaching to the pommel: upper arm, elbow cop, forearm, gauntlet.
  poly(s, P(2, -26, 5, -26, 11, -19, 11, -16, 9, -16, 2, -22), M.STEEL, Z + 8, (x, y) => [(x - X(6)) / (6 * k), (y - Y(-21)) / (5 * k)], () => 0);
  blob(s, X(5.5), Y(-21.5), 1.6 * k, 1.5 * k, M.STEEL, Z + 9, 0, 0, 0, () => 0.15);
  blob(s, X(11.5), Y(-17), 1.7 * k, 1.7 * k, M.STEEL, Z + 10, 0, 0, 0, () => -0.05);
  // Gorget and helm (a great helm with a narrow visor and breaths), a gold circlet.
  poly(s, P(-1, -29, 4, -29, 4, -27, -1, -27), M.STEEL, Z + 8, (x) => [(x - X(1.5)) / (3 * k), 0.3], () => -0.2);
  blob(s, X(2), Y(-31.5), 3.3 * k, 3.6 * k, M.STEEL, Z + 9, 0, 0, 0, () => 0.05);
  for (let x = Math.round(X(2.5)); x <= Math.round(X(5.4)); x++) put(s, x, Y(-32), M.LEATHER, Z + 10, 0, 0, -0.6);
  put(s, X(4.6), Y(-30), M.LEATHER, Z + 10, 0, 0, -0.5);
  put(s, X(4.6), Y(-29), M.LEATHER, Z + 10, 0, 0, -0.5);
  for (let x = Math.round(X(-0.5)); x <= Math.round(X(4.5)); x++) put(s, x, Y(-34.2), M.GOLD, Z + 10, (x - X(2)) / (3 * k), -0.4, 0.05);
  // The sword, planted: pommel, grip in the hands, cross-guard, the blade into the turf.
  const sx = Math.round(X(12));
  for (let x = sx - 1; x <= sx + 1; x++) put(s, x, Y(-20.5), M.GOLD, Z + 7, (x - sx) * 0.5, -0.6, 0.2);
  for (let y = Math.round(Y(-19.5)); y < Y(-16); y++) put(s, sx, y, M.LEATHER, Z + 7, 0, 0, 0);
  for (let x = sx - 4; x <= sx + 4; x++) put(s, x, Y(-15), M.GOLD, Z + 11, (x - sx) / 4, -0.3, 0);
  put(s, sx - 4, Y(-15) - 1, M.GOLD, Z + 11, -0.6, -0.6, 0.1); put(s, sx + 4, Y(-15) - 1, M.GOLD, Z + 11, 0.6, -0.6, 0.1);
  for (let y = Math.round(Y(-14)); y <= gy + 1; y++) {
    put(s, sx - 1, y, M.STEEL, Z + 11, -0.5, 0, 0.5);
    put(s, sx, y, M.STEEL, Z + 11, 0.1, 0, 0.15);
    put(s, sx + 1, y, M.STEEL, Z + 11, 0.7, 0, -0.2);
  }
}

/** Where the cape hangs from in its own sheet. */
export const CAPE_AX = 39, CAPE_AY = 13;

/** The cape's moods, from calm to a gale, and its frames per flap. */
export const CAPE_WINDS = [0.15, 0.55, 1] as const;
export const CAPE_PHASES = 8;

/** Every frame of the cape: CAPE_PHASES per wind, winds in order. */
export function paintCapes(): Sheet[] {
  const out: Sheet[] = [];
  for (const wv of CAPE_WINDS) for (let p = 0; p < CAPE_PHASES; p++) out.push(paintCape(p / CAPE_PHASES, wv));
  return out;
}

/** The cape (and helm plume) for one moment of wind: a small material map of its own. */
export function paintCape(phase: number, wind: number): Sheet {
  const k = KNIGHT_K;
  const s = makeSheet('cape', 0, 0, 52, 52, 0.82, { hazeTo: 'dark', rim: 1 });
  // Anchored at the shoulders; it streams back (left) and falls to the ground about 26 units below.
  const ax = CAPE_AX, ay = CAPE_AY;
  const blow = 0.35 + Math.abs(wind) * 0.65;
  const ph = phase * Math.PI * 2;
  const len = 16;
  const runX = -(6 + 16 * blow) * k, runY = (27 - 9 * blow) * k;
  const ang = Math.atan2(runY, runX);
  const px = -Math.sin(ang), py = Math.cos(ang);
  // Solid cloth: quads between samples of the centre line, shaded by folds running down its length.
  const C = (t: number): [number, number, number] => {
    const wave = Math.sin(ph - t * 5.2) * (1.2 + t * 2.6) * blow * k;
    return [ax - 3 * k + t * runX + wave * 0.4, ay + t * runY + wave * 0.9, (2.4 + t * (4.4 + 1.2 * blow)) * k];
  };
  for (let i = 0; i < len; i++) {
    const t0 = i / len, t1 = (i + 1) / len;
    const [x0, y0, h0] = C(t0), [x1, y1, h1] = C(t1);
    const tm = (t0 + t1) / 2, cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2, hm = (h0 + h1) / 2;
    const ripple = Math.cos(ph - tm * 5.2);
    poly(s, [x0 + px * h0, y0 + py * h0, x1 + px * h1, y1 + py * h1, x1 - px * h1, y1 - py * h1, x0 - px * h0, y0 - py * h0], M.CAPE, 10,
      (x, y) => {
        const q = ((x + 0.5 - cxm) * px + (y + 0.5 - cym) * py) / hm;
        const fold = Math.sin(q * 3.2 + ph * 0.5 + tm * 2.2);
        return [clamp(-0.2 + fold * 0.55 + ripple * 0.3, -1, 1), clamp(-0.1 + ripple * 0.25, -1, 1)];
      },
      (x, y) => {
        const q = ((x + 0.5 - cxm) * px + (y + 0.5 - cym) * py) / hm;
        return (Math.abs(q) > 0.85 ? -0.12 : 0) - tm * 0.15 + Math.sin(q * 3.2 + ph * 0.5 + tm * 2.2) * 0.12;
      });
  }
  // A ragged hem.
  for (let x = 0; x < s.w; x++)
    for (let y = s.h - 1; y > 0; y--) {
      if (s.mat[y * s.w + x] === M.CAPE) {
        if (h01(x, 3, 5) < 0.4) s.mat[y * s.w + x] = 0;
        break;
      }
    }
  // The plume from the helm's crest, streaming with the wind.
  const n = Math.round(9 * k);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = ax + 3 * k - i * (0.9 + blow * 0.5);
    const y = ay - 9 * k + t * t * 4 * k + Math.sin(ph * 1.3 - t * 4) * t * 1.6 * blow * k;
    put(s, x, y, M.PLUME, 12, -0.3, -0.6, 0.2 - t * 0.2);
    put(s, x, y + 1, M.PLUME, 12, -0.3, 0.4, -0.15);
    if (i < n * 0.6) put(s, x, y - 1, M.PLUME, 12, -0.2, -0.9, 0.3);
  }
  finish(s, () => 0);
  return s;
}

// ---------------------------------------------------------------- mist

function mist(name: string, y0: number, h: number, depth: number, peak: number, seed: number, speed: number, alpha: number): Mist {
  const dens = new Uint8Array(WID * h);
  for (let y = 0; y < h; y++) {
    const ty = y / h;
    const prof = Math.pow(Math.sin(Math.min(1, ty / peak) * Math.PI * 0.5), 1.4) * (ty > peak ? 1 - smoothstep(peak, 1, ty) * 0.15 : 1);
    for (let x = 0; x < WID; x++) {
      // Tileable across WID: 8 and 33 lattice cells over the width.
      const d = fbmP((x * 8) / WID, y * 0.05, 8, seed, 4) * 0.7 + vnoiseP((x * 33) / WID, y * 0.12, 33, seed + 3) * 0.3;
      const v = clamp((d - 0.32) * 2.2) * prof;
      dens[y * WID + x] = Math.round(v * 255);
    }
  }
  return { name, y0, h, depth, dens, speed, alpha };
}

// ---------------------------------------------------------------- the whole land

/** Haze from far layers' base (valley mist rising) and the foreground's darkening toward the left and the bottom. */
const hazeAir = (base: number, top: number, bottom: number, more: number) => (_x: number, y: number) => clamp(base + smoothstep(top, bottom, y) * more);

export function paintLand(): LandArt {
  const art: LandArt = { sheets: [], mists: [], windows: [], gate: { x: 0, y: 0, w: 0, h: 0, v: 0 }, chimneys: [], banners: [], falls: [], capeAt: { x: 0, y: 0 } };

  // Far peaks: snow all year up high.
  const peaks = makeSheet('peaks', X0, 50, WID, 150, 0.04, { snowBase: 0.3, rim: 0.4, flat: 0.55 });
  range(peaks, [
    { x: -150, y: 96, hw: 60 }, { x: -70, y: 84, hw: 70 }, { x: 20, y: 100, hw: 55 }, { x: 96, y: 74, hw: 75 },
    { x: 170, y: 88, hw: 55 }, { x: 236, y: 104, hw: 50 }, { x: 300, y: 124, hw: 50 }, { x: 380, y: 138, hw: 55 },
    { x: 470, y: 116, hw: 50 },
  ], M.FAR, 1, 101, 3);
  finish(peaks, hazeAir(0.3, 110, 195, 0.45), (_x, y) => (1 - smoothstep(80, 135, y)) * 0.55, 11);
  art.sheets.push(peaks);

  // A nearer ridge, darker, a fringe of firs on its crest.
  const ridge = makeSheet('ridge', X0, 95, WID, 120, 0.1, { rim: 0.6, flat: 0.35 });
  range(ridge, [
    { x: -140, y: 128, hw: 50 }, { x: -60, y: 118, hw: 60 }, { x: 30, y: 136, hw: 50 }, { x: 110, y: 122, hw: 55 },
    { x: 190, y: 134, hw: 45 }, { x: 262, y: 142, hw: 50 }, { x: 350, y: 150, hw: 60 }, { x: 440, y: 140, hw: 50 },
  ], M.ROCK, 1, 202, 4, 0.35);
  finish(ridge, hazeAir(0.14, 135, 210, 0.55), (_x, y) => (1 - smoothstep(118, 142, y)) * 0.2, 12);
  art.sheets.push(ridge);
  art.mists.push({ ...mist('mistFar', 150, 60, 0.12, 0.65, 301, 1.2, 0.75), after: 'ridge' });

  // Forested hills in the valley.
  const hills = makeSheet('hills', X0, 140, WID, 95, 0.2, { rim: 0.5, flat: 0.2 });
  for (let x = X0; x < X1; x++) {
    const ty = Math.round(178 + (noise1(x * 0.018, 5) - 0.5) * 28 + (noise1(x * 0.06, 6) - 0.5) * 6 - smoothstep(120, 300, x) * 4);
    for (let y = ty; y < 235; y++) put(hills, x, y, M.MOSS, 1, (noise1(x * 0.05, 7) - 0.5) * 1.2, -0.4, (h01(x, y, 8) - 0.5) * 0.2, hash(x, 1) & 0xc0);
    if (h01(x, 3, 9) < 0.5) pine(hills, x, ty + 3 + Math.floor(h01(x, 4, 9) * 4), 5 + Math.floor(h01(x, 5, 9) * 6), 1.6 + h01(x, 6, 9), 2 + (x & 1), x * 7 + 1);
  }
  finish(hills, hazeAir(0.08, 172, 230, 0.6), () => 0, 13);
  art.sheets.push(hills);

  // The castle on its crag, and its bridge.
  const castle = makeSheet('castle', 222, 0, X1 - 222, 272, 0.3, { rim: 1 });
  paintCastle(castle, art);
  finish(castle, (_x, y) => clamp(smoothstep(185, 262, y) * 0.8), (_x, y) => (y > 150 ? 0.05 : 0), 14);
  art.sheets.push(castle);
  art.mists.push({ ...mist('mistMid', 172, 76, 0.36, 0.55, 302, 2.2, 0.85), after: 'castle' });

  // The valley wood: tall firs and broadleaf trees, under the bridge and the crag.
  const wood = makeSheet('wood', X0, 150, WID, 122, 0.5, { rim: 0.55 });
  for (let x = X0; x < X1; x++) {
    const gy = Math.round(238 + (noise1(x * 0.02, 21) - 0.5) * 14);
    for (let y = gy; y < 272; y++) put(wood, x, y, M.MOSS, 1, (noise1(x * 0.1, 22) - 0.5), -0.5, (h01(x, y, 23) - 0.5) * 0.25, hash(x, 2) & 0xc0);
  }
  for (let i = 0; i < 70; i++) {
    const x = X0 + 6 + h01(i, 1, 24) * (WID - 12);
    const gy = Math.round(238 + (noise1(x * 0.02, 21) - 0.5) * 14) + 2;
    const bigger = x > 150 && x < 330 ? 1.3 : 1;
    const h = (16 + h01(i, 2, 24) * 22) * bigger;
    if (h01(i, 3, 24) < 0.28 && x > 60) broadleaf(wood, Math.round(x), gy, h * 0.85, 10 + (i % 5) * 2, 600 + i, 1.1);
    else pine(wood, Math.round(x), gy, h, h * 0.2, 10 + (i % 5) * 2, 700 + i);
  }
  finish(wood, (_x, y) => clamp(0.15 + smoothstep(200, 265, y) * 0.5), () => 0, 15);
  art.sheets.push(wood);
  art.mists.push({ ...mist('mistLow', 214, 58, 0.6, 0.6, 303, 3.4, 0.7), after: 'wood' });

  // The cliff, its grass, two young firs and a broadleaf, and the knight.
  const cliff = makeSheet('cliff', X0, 130, WID, 142, 0.82, { hazeTo: 'dark', rim: 1 });
  const top = (x: number): number => 207 + Math.round((noise1(x * 0.04, 31) - 0.5) * 6 + (h01(x, 0, 32) < 0.15 ? -1 : 0) - smoothstep(0, -150, x) * 6);
  const brink = 318;
  const pts: number[] = [];
  for (let x = X0; x <= brink; x += 3) pts.push(x, top(x) + 1);
  pts.push(brink + 4, 211, brink + 8, 218, brink + 6, 226, brink + 12, 236, brink + 10, 248, brink + 18, 262, brink + 22, 274, X0, 274);
  crag(cliff, pts, 200, M.CLIFF, 10, 51, 9);
  for (let x = X0; x <= brink + 3; x++) {
    const ty = top(x);
    if (x > brink) { if (matAt(cliff, x, ty + 2) !== M.CLIFF) continue; }
    // Turf: a few pixels of grass and soil over the rock.
    const depth = 2 + Math.floor(h01(x, 1, 33) * 3);
    for (let y = ty; y < ty + depth + 2; y++) put(cliff, x, y, y < ty + depth ? M.GRASS : M.DIRT, 12, 0, y === ty ? -0.9 : -0.3, (h01(x, y, 34) - 0.5) * 0.3, hash(x, 3) & 0xc0);
    // Tufts.
    if (h01(x, 2, 35) < 0.45) {
      const th = 1 + Math.floor(h01(x, 3, 35) * (x > 230 && x < 320 ? 4 : 3));
      const lean = h01(x, 4, 35) < 0.5 ? 0 : (h01(x, 5, 35) < 0.5 ? -1 : 1);
      for (let k = 1; k <= th; k++) put(cliff, x + (k === th ? lean : 0), ty - k, M.GRASS, 13, lean * 0.6, -0.6, 0.1 * k, hash(x, 3) & 0xc0);
    }
  }
  // Rocks on the brink.
  blob(cliff, 314, 206, 5, 3.5, M.CLIFF, 14, 0, 0.6, 36);
  blob(cliff, 248, 207, 3, 2, M.CLIFF, 14, 0, 0.6, 37);
  blob(cliff, 150, 206, 6, 3, M.CLIFF, 14, 0, 0.6, 38);
  // Two young firs and a broadleaf behind the knight.
  pine(cliff, 214, top(214) + 2, 40, 7, 16, 801);
  pine(cliff, 238, top(238) + 2, 28, 5.5, 17, 802);
  broadleaf(cliff, 194, top(194) + 2, 40, 15, 803, 1.15);
  const kx = 286, gy = top(286);
  paintKnight(cliff, kx, gy);
  art.capeAt = { x: kx - 2 * KNIGHT_K - CAPE_AX, y: gy - 26 * KNIGHT_K - CAPE_AY };
  finish(cliff, (x, y) => clamp(0.4 + smoothstep(210, 262, y) * 0.55 + smoothstep(170, -120, x) * 0.35 - (Math.abs(x - 288) < 24 && y < gy + 1 ? 0.45 : 0)), () => 0, 16);
  art.sheets.push(cliff);

  // The edges: tall dark firs framing the view, grass in the corner.
  const edgeL = makeSheet('edge', X0, 0, WID, 272, 1, { hazeTo: 'dark', rim: 0.8 });
  pine(edgeL, 472, 272, 250, 26, 10, 901);
  pine(edgeL, 488, 272, 210, 22, 9, 902);
  pine(edgeL, 455, 272, 120, 14, 11, 903);
  pine(edgeL, -150, 272, 240, 28, 10, 904);
  pine(edgeL, -110, 272, 170, 20, 11, 905);
  pine(edgeL, 18, 272, 96, 13, 12, 906);
  for (let x = X0; x < X1; x++) {
    const gy2 = 262 + Math.round((noise1(x * 0.03, 41) - 0.5) * 8);
    for (let y = gy2; y < 272; y++) put(edgeL, x, y, M.GRASS, 8, 0, y === gy2 ? -0.9 : 0, -0.3, hash(x, 4) & 0xc0);
    if (h01(x, 1, 42) < 0.5) {
      const th = 1 + Math.floor(h01(x, 2, 42) * 5);
      for (let k = 1; k <= th; k++) put(edgeL, x + (k > 3 ? 1 : 0), gy2 - k, M.GRASS, 8, 0.3, -0.6, 0, hash(x, 4) & 0xc0);
    }
  }
  finish(edgeL, (x, y) => clamp(0.68 + smoothstep(240, 272, y) * 0.3 + smoothstep(200, -100, x) * 0.15), () => 0, 17);
  art.sheets.push(edgeL);
  return art;
}
