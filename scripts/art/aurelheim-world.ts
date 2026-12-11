/**
 * Original Light-Fantasy Tiles, Architecture, Flora & Props for Aurelheim.
 * Also provides the Ancient Golden Memory Portal sprite that awakens in Feilheim.
 *
 * T-049 (D-040) repainted the props in the same sizes: sky-blue cloth in place of burgundy, shading lit from the upper
 * right, and coloured outlines (`selout()`) in place of black ones. The tiles are unchanged but for the barricade's
 * emblem; crimson stays only where it marks the king's corruption (his decree's seal, his portrait's eyes, the note).
 */
import { Pixmap, bayer, rng, valueNoise, fbm, withAlpha, type Color } from '../lib/pixmap.ts';
import { A } from './aurelheim-palette.ts';
import { CLOTH, GOLD, IVORY, LEATHER, ROOF, clamp, cyl, dome, selout, tone } from './aurelheim-paint.ts';

const T = 16;

function ellipse(img: Pixmap, cx: number, cy: number, rx: number, ry: number, c: Color): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) img.set(x, y, c);
}

function archHole(img: Pixmap, cx: number, bottom: number, w: number, h: number, c: Color, rim?: Color): void {
  const r = w / 2;
  for (let y = bottom - h; y < bottom; y++)
    for (let x = Math.floor(cx - r); x < Math.ceil(cx + r); x++) {
      const top = bottom - h + r;
      if (y < top && Math.hypot((x + 0.5 - cx) / r, (y + 0.5 - top) / r) > 1) continue;
      img.put(x, y, c);
    }
  if (rim) {
    for (let y = bottom - h - 1; y < bottom; y++)
      for (let x = Math.floor(cx - r) - 1; x <= Math.ceil(cx + r); x++) {
        if (img.get(x, y) === c) continue;
        const n = img.get(x - 1, y) === c || img.get(x + 1, y) === c || img.get(x, y + 1) === c;
        if (n) img.put(x, y, rim);
      }
  }
}

// ── Ancient Golden Memory Portal (for Feilheim Crypt → Aurelheim) ─────────

export function portalFrames(): Pixmap[] {
  return [0, 1, 2, 3].map((f) => {
    const img = new Pixmap(36, 48);
    const cx = 18;
    const cy = 26;
    // Carved ancient ivory-gold rune arch framing the dimensional opening
    for (let y = 2; y < 48; y++) {
      for (let x = 2; x < 34; x++) {
        const dx = (x - cx) / 14;
        const dy = y < 18 ? (y - 18) / 15 : 0;
        const outer = y < 18 ? Math.hypot(dx, dy) <= 1 : Math.abs(x - cx) <= 14;
        const inner = y < 19 ? Math.hypot((x - cx) / 9.5, (y - 19) / 11) <= 1 : Math.abs(x - cx) <= 9;
        if (outer && !inner) {
          const lit = x > cx + 5 ? A.ivory4 : x < cx - 8 ? A.ivory1 : A.ivory3;
          const joint = (y % 7 === 0) && (x < cx - 9 || x > cx + 9);
          img.put(x, y, joint ? A.ivory0 : lit);
        }
      }
    }
    // Plinth steps at bottom
    img.rect(1, 44, 34, 4, A.ivory2);
    img.hline(1, 34, 44, A.ivory5);
    img.hline(0, 35, 47, A.ivory0);
    // Illuminated ancient golden runes along the arch pillars & crown
    const runeCoords: Array<[number, number]> = [
      [5, 36], [5, 28], [6, 20], [10, 10], [18, 5], [26, 10], [30, 20], [30, 28], [30, 36],
    ];
    runeCoords.forEach(([rx, ry], idx) => {
      const bright = (idx + f) % 2 === 0;
      img.rect(rx - 1, ry - 1, 2, 3, bright ? A.gold6 : A.gold3);
      if (bright) img.set(rx, ry, A.sun4);
    });
    // Swirling golden & ivory dimensional vortex inside the arch
    for (let y = 9; y < 44; y++) {
      for (let x = 9; x <= 27; x++) {
        const dx = (x - cx) / 9.5;
        const dy = (y - cy) / 17.5;
        const d = Math.hypot(dx, dy);
        if (y < 19 && Math.hypot((x - cx) / 9.5, (y - 19) / 11) > 1) continue;
        const ang = Math.atan2(dy, dx);
        const swirl = Math.sin(ang * 3 - d * 6 + f * (Math.PI / 2));
        const val = 1 - d * 0.72 + swirl * 0.2;
        let c: Color;
        if (val > 0.85) c = A.sun4;
        else if (val > 0.62) c = A.gold5;
        else if (val > 0.42) c = A.gold3;
        else if (val > 0.24) c = A.ivory3;
        else c = A.gold1;
        img.put(x, y, c);
      }
    }
    selout(img);
    return img;
  });
}

// ── Outdoor Tiles (16x16) ─────────────────────────────────────────────────

function grassTile(v: number, edge: 'none' | 'l' | 'r' = 'none'): Pixmap {
  const img = new Pixmap(T, T);
  // Rich warm earth underneath emerald turf
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      if (y < 5) {
        const wave = y === 4 && (x + v * 3) % 3 === 0;
        img.put(x, y, y === 0 ? A.leaf6 : y === 1 ? A.leaf5 : y < 4 ? A.leaf4 : wave ? A.leaf2 : A.leaf3);
      } else if (y === 5) {
        img.put(x, y, (x + v) % 4 === 0 ? A.leaf2 : A.earth1);
      }
    }
  }
  paintSoil(img, 540 + v * 11, 6);
  // Wildflower specks on grass lip
  if (v === 1) {
    img.set(4, 1, A.ivory5);
    img.set(11, 2, A.gold5);
  } else if (v === 2) {
    img.set(7, 1, A.blossom3);
    img.set(13, 1, A.lav2);
  }
  if (edge !== 'none') {
    const ex = edge === 'l' ? 0 : T - 1;
    const ix = edge === 'l' ? 1 : T - 2;
    img.put(ex, 0, 0);
    img.put(ex, 1, 0);
    img.put(ix, 0, 0);
    for (let y = 2; y < T; y++) img.put(ex, y, y < 7 ? A.leaf2 : A.earth0);
  }
  return img;
}

/**
 * Soil for rows y0..15 of a tile: soft clumps of darker and lighter earth from a value noise whose 4 × 4 lattice wraps
 * at the tile's edges, so the texture runs on across tiles without seams or a regular pattern, then two lit pebbles.
 */
function paintSoil(img: Pixmap, seed: number, y0: number): void {
  const r = rng(seed);
  const grid = Array.from({ length: 16 }, () => r());
  const at = (i: number, j: number) => grid[(j & 3) * 4 + (i & 3)];
  const s = (u: number) => u * u * (3 - 2 * u);
  for (let y = y0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const i = Math.floor(x / 4);
      const j = Math.floor(y / 4);
      const u = s((x % 4) / 4);
      const w = s((y % 4) / 4);
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
      const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
      const n = top + (bottom - top) * w;
      img.put(x, y, n < 0.2 ? A.earth0 : n > 0.84 ? A.earth2 : A.earth1);
    }
  for (let i = 0; i < 2; i++) {
    const px = 1 + Math.floor(r() * 12);
    const py = y0 + 1 + Math.floor(r() * (T - y0 - 4));
    img.rect(px, py, 3, 2, A.earth2);
    img.set(px, py, A.earth3);
    img.hline(px, px + 2, py + 2, A.earth0);
  }
}

function earthTile(v: number): Pixmap {
  const img = new Pixmap(T, T);
  paintSoil(img, 530 + v * 13, 0);
  return img;
}

function cobbleTop(v: number): Pixmap {
  const img = new Pixmap(T, T);
  const r = rng(560 + v * 19);
  // White/ivory stone paved road over limestone earth
  img.rect(0, 0, T, 6, A.ivory3);
  img.hline(0, T - 1, 0, A.ivory5);
  img.hline(0, T - 1, 1, A.ivory4);
  img.hline(0, T - 1, 5, A.ivory1);
  for (const sx of [4 + (v % 3), 11 + (v % 2)]) {
    img.vline(sx % T, 1, 4, A.ivory1);
    img.set((sx + 1) % T, 1, A.ivory5);
  }
  img.rect(0, 6, T, T - 6, A.ivory2);
  img.hline(0, T - 1, 6, A.ivory3);
  img.hline(0, T - 1, 12, A.ivory3);
  // Subtle masonry joints
  img.hline(0, T - 1, 11, A.ivory0);
  img.vline((6 + v * 4) % T, 6, 10, A.ivory0);
  img.vline((12 + v * 3) % T, 12, 15, A.ivory0);
  if (r() > 0.5) img.set(2, 6, A.leaf3); // tiny moss/grass sprig
  return img;
}

function marbleFloor(v: number): Pixmap {
  const img = new Pixmap(T, T);
  // Polished royal ivory marble with gold trim inlay
  img.rect(0, 0, T, T, A.ivory3);
  img.hline(0, T - 1, 0, A.ivory5);
  img.hline(0, T - 1, 1, A.ivory4);
  img.hline(0, T - 1, 3, A.gold4);
  img.hline(0, T - 1, 4, A.gold2);
  img.hline(0, T - 1, 5, A.ivory1);
  img.vline(v === 1 ? 8 : 0, 5, 15, A.ivory2);
  // Subtle diagonal marble veining
  for (let k = 0; k < 6; k++) img.set((k * 2 + v * 4) % T, 7 + k, A.ivory2);
  img.hline(0, T - 1, 15, A.ivory1);
  return img;
}

function ivoryWallSheet(): Pixmap {
  const S = 32;
  const img = new Pixmap(S, S);
  const r = rng(601);
  const courses = [[0, 10], [10, 21], [21, 32]] as const;
  const joints = [[0, 14, 24], [6, 18, 28], [3, 12, 23]];
  img.rect(0, 0, S, S, A.ivory3);
  courses.forEach(([y0, y1], k) => {
    img.hline(0, S - 1, y1 - 1, A.ivory1);
    for (const jx of joints[k]) img.vline(jx, y0, y1 - 1, A.ivory1);
    for (let x = 0; x < S; x++) if (!joints[k].includes(x) && r() > 0.2) img.set(x, y0, A.ivory5);
    for (const jx of joints[k]) img.set((jx + 1) % S, y0 + 1, A.ivory4);
  });
  // Weathering: one stone in each course a shade darker, and a few small chips along the joints.
  courses.forEach(([y0, y1], k) => {
    const [a, b] = [joints[k][1], joints[k][2]];
    for (let y = y0 + 1; y < y1 - 1; y++) for (let x = a + 1; x < b; x++) img.set(x, y, withAlpha(A.ivory1, 40));
  });
  for (let i = 0; i < 5; i++) {
    const cx = Math.floor(r() * S);
    const cy = courses[i % 3][1] - 2;
    img.set(cx, cy, A.ivory1);
    img.set((cx + 1) % S, cy, A.ivory2);
  }
  return img;
}

export function aurelheimTiles(): Record<string, Pixmap> {
  const out: Record<string, Pixmap> = {};
  for (let v = 0; v < 3; v++) {
    out[`au.grass-${v}`] = grassTile(v);
    out[`au.earth-${v}`] = earthTile(v);
    out[`au.cobble-${v}`] = cobbleTop(v);
    out[`au.marble-${v}`] = marbleFloor(v);
  }
  out['au.grass-l'] = grassTile(0, 'l');
  out['au.grass-r'] = grassTile(1, 'r');

  const wall = ivoryWallSheet();
  for (let i = 0; i < 4; i++) out[`au.wall-${i}`] = wall.crop((i & 1) * T, (i >> 1) * T, T, T);

  // White stone arched bridge deck with carved ivory piers extending down to the river surface
  const bridge = new Pixmap(T, T);
  bridge.rect(0, 0, T, 7, A.ivory3);
  bridge.hline(0, T - 1, 0, A.ivory5);
  bridge.hline(0, T - 1, 1, A.ivory4);
  bridge.hline(0, T - 1, 5, A.gold3);
  bridge.hline(0, T - 1, 6, A.ivory1);
  // Sculpted masonry arch spandrel & piers meeting the water cleanly
  bridge.rect(0, 7, T, 9, A.ivory2);
  bridge.vline(0, 7, 15, A.ivory1);
  bridge.vline(T - 1, 7, 15, A.ivory4);
  bridge.hline(0, T - 1, 11, A.ivory1);
  // Shadowed arch opening underneath
  for (let y = 9; y < T; y++) {
    for (let x = 2; x <= 13; x++) {
      const dx = (x - 7.5) / 5.5;
      const dy = (y - 15) / 6;
      if (dx * dx + dy * dy <= 1) bridge.put(x, y, y > 13 ? A.water1 : A.water0);
    }
  }
  out['au.bridge'] = bridge;

  // One-way marble terrace / garden balcony ledge
  const ledge = new Pixmap(T, 8);
  ledge.rect(0, 0, T, 5, A.ivory3);
  ledge.hline(0, T - 1, 0, A.ivory5);
  ledge.hline(0, T - 1, 2, A.gold3);
  ledge.hline(0, T - 1, 4, A.ivory1);
  ledge.rect(2, 5, 3, 3, A.ivory2);
  ledge.rect(11, 5, 3, 3, A.ivory2);
  out['au.ledge'] = ledge;

  // Animated clear sunlit river water (4 flowing frames)
  for (let f = 0; f < 4; f++) {
    const w = new Pixmap(T, T);
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const wave = Math.sin(((x + f * 4) / T) * Math.PI * 2);
        const top = y < 2 + (wave > 0.35 ? 1 : 0);
        if (top) w.put(x, y, y === 0 ? A.water5 : A.water4);
        else {
          const glint = ((x + f * 4 + y * 3) % 16) < 3 && y % 4 === 2;
          w.put(x, y, glint ? A.water4 : y < 7 ? A.water3 : y < 12 ? A.water2 : A.water1);
        }
      }
    }
    out[`au.water-${f}`] = w;
  }

  // Animated waterfall column tile (4 frames)
  for (let f = 0; f < 4; f++) {
    const wf = new Pixmap(T, T);
    for (let y = 0; y < T; y++) {
      for (let x = 0; x < T; x++) {
        const yy = (y - f * 4 + T * 4) % T;
        const streak = (x === 2 || x === 7 || x === 12) && yy % 5 < 3;
        const foam = (x === 0 || x === T - 1 || ((x * 5 + yy) % 11 === 0));
        wf.put(x, y, foam ? A.water5 : streak ? A.water4 : A.water3);
      }
    }
    out[`au.waterfall-${f}`] = wf;
  }

  // Breakable royal barricade (timber + gold and sky-blue shield plating, 3 damage states)
  for (let f = 0; f < 3; f++) {
    const bar = new Pixmap(T, T);
    bar.rect(1, 0, 14, T, A.wood2);
    bar.vline(1, 0, 15, A.wood0);
    bar.vline(14, 0, 15, A.wood0);
    for (let y = 0; y < T; y += 4) {
      bar.hline(2, 13, y, A.wood3);
      bar.hline(2, 13, y + 3, A.wood1);
    }
    // Cross brace with gilded royal emblem
    bar.line(2, 1, 13, 14, A.gold2);
    bar.line(13, 1, 2, 14, A.gold3);
    bar.rect(6, 6, 4, 4, CLOTH[2]);
    bar.hline(6, 9, 6, CLOTH[4]);
    bar.set(7, 7, A.gold4);
    bar.set(8, 8, A.gold5);
    if (f >= 1) {
      bar.line(3, 4, 9, 10, A.wood0);
      bar.put(7, 8, 0);
    }
    if (f === 2) {
      bar.line(12, 3, 5, 13, A.wood0);
      bar.put(4, 5, 0);
      bar.put(10, 11, 0);
      bar.put(11, 4, 0);
    }
    out[`au.barricade-${f}`] = bar;
  }

  // Ornate Gilded Gate bars (for timed pressure-plate gate & Sunlit Court barrier)
  const gate = new Pixmap(T, T);
  for (const x of [2, 7, 12]) {
    gate.vline(x, 0, T - 1, A.gold4);
    gate.vline(x + 1, 0, T - 1, A.gold1);
    gate.set(x, 4, A.gold6);
  }
  gate.hline(0, T - 1, 6, A.ivory4);
  gate.hline(0, T - 1, 7, A.gold2);
  out['au.gate'] = gate;

  // Floor pressure plate (0 = raised golden switch, 1 = depressed glowing switch)
  for (let f = 0; f < 2; f++) {
    const plate = new Pixmap(20, 6);
    plate.rect(0, 3, 20, 3, A.ivory2);
    plate.hline(0, 19, 3, A.ivory4);
    const top = f ? 2 : 0;
    plate.rect(2, top, 16, 3, f ? A.gold5 : A.gold3);
    plate.hline(2, 17, top, f ? A.sun4 : A.gold5);
    plate.hline(2, 17, top + 2, A.gold1);
    out[`au.plate-${f}`] = plate;
  }

  // Swaying grass & wildflower tufts (2 frames each for gentle non-synchronized sway)
  for (let v = 0; v < 3; v++) {
    for (let f = 0; f < 2; f++) {
      const r = rng(640 + v * 11);
      const tuft = new Pixmap(T, 10);
      for (let x = 1; x < 15; x += 2) {
        const h = 3 + Math.floor(r() * 5);
        const lean = f === 0 ? 0 : 1;
        for (let k = 0; k < h; k++) {
          const xx = x + (k > h * 0.55 ? lean : 0);
          tuft.set(xx, 9 - k, k === h - 1 ? A.leaf6 : k > h * 0.45 ? A.leaf4 : A.leaf2);
        }
        if (v > 0 && x % 6 === 1) {
          const flowerC = v === 1 ? (x > 7 ? A.ivory5 : A.gold5) : (x > 7 ? A.blossom3 : A.lav2);
          tuft.set(x + lean, 9 - h, flowerC);
          tuft.set(x + lean + 1, 9 - h, A.sun4);
        }
      }
      out[`au.tuft-${v}-${f}`] = tuft;
    }
  }

  return out;
}

// ── Rich Outdoor Props & Architecture ─────────────────────────────────────

function paintTree(blossom: boolean, sway: number): Pixmap {
  const img = new Pixmap(56, 68);
  const rand = rng(blossom ? 711 : 733);
  const cx = 28;
  // Anchored rooted trunk (never shifts!)
  for (let y = 30; y < 68; y++) {
    const t = (y - 30) / 38;
    const w = Math.round(3 + t * 2 + (y > 60 ? (y - 60) * 0.5 : 0));
    img.hline(cx - w, cx + w, y, A.wood1);
    img.vline(cx + w, y, y, A.wood3);
    if (w > 2) img.vline(cx - w + 1, y, y, A.wood0);
    if (y % 4 === 0) img.set(cx, y, A.wood2);
  }
  // Upper branches
  img.line(cx, 34, cx - 10, 22, A.wood1);
  img.line(cx, 34, cx + 11, 23, A.wood2);
  img.line(cx, 32, cx + 1, 18, A.wood1);

  // Layered lush sunlit crown puffs (subtly shifted ±1px by sway only near the top)
  const tones = blossom
    ? [A.blossom0, A.blossom1, A.blossom2, A.blossom3, A.blossom4]
    : [A.leaf1, A.leaf2, A.leaf3, A.leaf4, A.leaf5];
  const clusters: Array<[number, number, number, number]> = [
    [-14, 24, 11, 0], [14, 24, 11, 0], [0, 26, 13, 0],
    [-10, 15, 11, sway], [11, 16, 10, sway], [0, 11, 12, sway],
    [-4, 20, 9, 0], [6, 19, 9, sway],
  ];
  const edge = valueNoise(blossom ? 715 : 737);
  for (const [ox, oy, rad, sx] of clusters) {
    const px = cx + ox + sx;
    const py = oy;
    for (let y = Math.floor(py - rad - 1); y <= Math.ceil(py + rad + 1); y++) {
      for (let x = Math.floor(px - rad - 1); x <= Math.ceil(px + rad + 1); x++) {
        const dx = (x - px) / rad;
        const dy = (y - py) / rad;
        const d = Math.hypot(dx, dy) + (fbm(edge, x / 3.2, y / 3.2, 2) - 0.5) * 0.45;
        if (d > 1) continue;
        const lit = (dx * 0.45 - dy * 0.72) * 0.5 + 0.5 - d * 0.18;
        const s = lit + (bayer(x, y) - 0.5) * 0.16;
        const idx = s > 0.8 ? 4 : s > 0.62 ? 3 : s > 0.42 ? 2 : s > 0.24 ? 1 : 0;
        img.put(x, y, tones[idx]);
      }
    }
  }
  // Tiny golden sunlight glints / blossoms
  for (let i = 0; i < 12; i++) {
    const gx = 10 + Math.floor(rand() * 36) + sway;
    const gy = 5 + Math.floor(rand() * 20);
    if (img.get(gx, gy) & 255) img.set(gx, gy, blossom ? A.blossom4 : A.leaf6);
  }
  selout(img);
  return img;
}

function paintHouse(variant: 0 | 1): Pixmap {
  const w = variant === 0 ? 84 : 96;
  const h = variant === 0 ? 96 : 104;
  const img = new Pixmap(w, h);
  const roofH = variant === 0 ? 30 : 34;
  const wallTop = roofH;
  const beamY = wallTop + Math.floor((h - wallTop - 10) / 2);
  const tex = valueNoise(variant ? 452 : 451);

  // Chimney behind the roof: ivory brick courses, a lit right side and a cap.
  img.rect(w - 22, 4, 7, 18, A.ivory3);
  img.vline(w - 22, 4, 21, A.ivory1);
  img.vline(w - 16, 4, 21, A.ivory5);
  for (let y = 7; y < 22; y += 3) img.hline(w - 21, w - 17, y, A.ivory2);
  img.rect(w - 23, 2, 9, 2, A.ivory4);
  img.hline(w - 23, w - 15, 2, A.ivory5);

  // Warm plaster walls with a soft mottle, lit from the right, and the eave's shadow under the roof.
  for (let y = wallTop; y < h - 10; y++)
    for (let x = 4; x < w - 4; x++) {
      const n = fbm(tex, x / 5, y / 5, 2);
      const v = 2.5 + ((x - 4) / (w - 8)) * 1.6 + (n - 0.5) * 0.6 - (y < wallTop + 5 ? 1.2 : 0);
      img.set(x, y, tone(IVORY, v, x, y));
    }
  // Half-timber oak frame: every beam has a dark side and a lit side.
  for (let x = 4; x < w - 4; x += 18) {
    img.rect(x, wallTop, 3, h - wallTop - 10, A.wood1);
    img.vline(x, wallTop, h - 11, A.wood0);
    img.vline(x + 2, wallTop, h - 11, A.wood3);
  }
  for (let x = 4; x < w - 22; x += 36) {
    img.line(x + 3, wallTop + 3, x + 20, beamY, A.wood3);
    img.line(x + 4, wallTop + 3, x + 21, beamY, A.wood1);
    img.line(x + 5, wallTop + 3, x + 22, beamY, A.wood0);
  }
  for (const by of [wallTop, beamY]) {
    img.rect(4, by, w - 8, 3, A.wood1);
    img.hline(4, w - 5, by, A.wood3);
    img.hline(4, w - 5, by + 2, A.wood0);
  }

  // Dressed-stone foundation.
  img.rect(2, h - 10, w - 4, 10, A.ivory2);
  img.hline(2, w - 3, h - 10, A.ivory5);
  img.hline(2, w - 3, h - 9, A.ivory4);
  img.hline(2, w - 3, h - 5, A.ivory1);
  for (let x = 4 + variant * 5; x < w - 3; x += 11) {
    img.vline(x, h - 8, h - 6, A.ivory1);
    img.vline(x + 5, h - 4, h - 1, A.ivory1);
  }
  img.hline(2, w - 3, h - 1, A.ivory1);

  // Steep terracotta roof: rows of tiles, each with a lit lip and a shadow beneath, the sunny right slope warmer.
  for (let y = 0; y < roofH; y++) {
    const half = Math.round(((y + 1) / roofH) * (w / 2 + 2));
    const x0 = Math.round(w / 2 - half);
    const x1 = Math.round(w / 2 + half) - 1;
    const row = Math.floor(y / 4);
    const ry = y % 4;
    for (let x = x0; x <= x1; x++) {
      let v = x >= w / 2 ? 2.6 : 1.7;
      if (ry === 0) v += 0.8;
      else if (ry === 3) v -= 1.4;
      if ((x + (row % 2) * 3) % 6 === 0 && ry !== 0) v -= 1;
      if (x === x0 || x === x1) v = 0;
      img.set(x, y, ROOF[clamp(Math.round(v), 0, 3)]);
    }
  }
  // Eave board, ridge and gold finial.
  img.hline(0, w - 1, roofH - 2, A.wood3);
  img.hline(0, w - 1, roofH - 1, A.wood1);
  img.rect(Math.floor(w / 2) - 1, 0, 2, 4, A.gold4);
  img.set(Math.floor(w / 2), 0, A.gold6);

  // Shuttered windows (the town is quiet: nobody opens them), plank shutters, a gold latch, flower boxes.
  for (const wx of [Math.floor(w * 0.24), Math.floor(w * 0.76)]) {
    const wy = wallTop + 10;
    img.hline(wx - 7, wx + 6, wy - 1, A.ivory5);
    img.rect(wx - 6, wy, 12, 14, A.wood0);
    for (const sx of [wx - 5, wx + 1]) {
      img.rect(sx, wy + 1, 4, 12, A.wood2);
      img.vline(sx + 1, wy + 1, wy + 12, A.wood1);
      img.vline(sx + 3, wy + 1, wy + 12, A.wood3);
      img.hline(sx, sx + 3, wy + 3, A.wood3);
      img.hline(sx, sx + 3, wy + 10, A.wood3);
    }
    img.set(wx, wy + 6, A.gold5);
    img.set(wx - 1, wy + 7, A.gold3);
    img.rect(wx - 7, wy + 14, 14, 3, A.wood1);
    img.hline(wx - 7, wx + 6, wy + 14, A.wood3);
    for (let k = 0; k < 6; k++) {
      const fx = wx - 6 + k * 2;
      img.set(fx, wy + 13, k % 2 ? A.leaf5 : A.leaf3);
      img.set(fx + 1, wy + 13, A.leaf4);
      img.set(fx, wy + 12, [A.blossom3, A.gold5, A.ivory5, A.lav2, A.blossom2, A.gold4][k]);
    }
  }

  // Heavy closed oak door with iron bands, a gold ring and a stone step.
  const dx = Math.floor(w / 2);
  archHole(img, dx, h - 6, 16, 26, A.wood1, A.ivory4);
  for (let y = h - 32; y < h - 6; y++)
    for (let x = dx - 8; x < dx + 8; x++) {
      if (img.get(x, y) !== A.wood1) continue;
      const k = (x - dx + 8) % 4;
      img.put(x, y, k === 0 ? A.wood0 : k === 3 ? A.wood3 : A.wood2);
    }
  for (const by of [h - 24, h - 12])
    for (let x = dx - 7; x < dx + 7; x++) if (img.get(x, by) & 255) img.put(x, by, x > dx + 3 ? A.steel3 : A.steel1);
  img.set(dx + 4, h - 18, A.gold5);
  img.set(dx + 4, h - 17, A.gold3);
  img.rect(dx - 10, h - 6, 20, 2, A.ivory4);
  img.hline(dx - 10, dx + 9, h - 6, A.ivory5);

  // A sky-blue royal pennant hangs over the door of the larger house.
  if (variant === 1) {
    img.hline(dx - 4, dx + 4, wallTop + 5, A.gold3);
    img.set(dx + 4, wallTop + 5, A.gold5);
    for (let y = wallTop + 6; y < wallTop + 22; y++)
      for (let x = dx - 3; x <= dx + 3; x++) {
        if (y > wallTop + 18 && Math.abs(x - dx) < y - wallTop - 18) continue;
        img.set(x, y, x === dx - 3 ? A.gold2 : x === dx + 3 ? A.gold4 : tone(CLOTH, 2.2 + (x - dx + 3) * 0.45, x, y));
      }
    img.set(dx, wallTop + 11, A.gold6);
    img.set(dx - 1, wallTop + 12, A.gold4);
    img.set(dx + 1, wallTop + 12, A.gold5);
    img.set(dx, wallTop + 12, A.sun4);
    img.set(dx, wallTop + 13, A.gold4);
  }
  selout(img);
  return img;
}

export function aurelheimProps(): Record<string, Pixmap[]> {
  const out: Record<string, Pixmap[]> = {};

  // Flowering cherry tree & sunlit emerald oak (2 gentle breeze frames each)
  out['au.cherry'] = [paintTree(true, 0), paintTree(true, 1)];
  out['au.oak'] = [paintTree(false, 0), paintTree(false, 1)];

  // Medieval houses
  out['au.house-0'] = [paintHouse(0)];
  out['au.house-1'] = [paintHouse(1)];

  // Ivy-covered white stone ruin arch (iconic foreground framing from reference art!)
  {
    const img = new Pixmap(48, 56);
    img.rect(2, 12, 11, 44, A.ivory3);
    img.rect(35, 14, 11, 42, A.ivory3);
    img.rect(2, 6, 44, 12, A.ivory3);
    // Weathering & stone joints
    for (let y = 14; y < 56; y += 7) {
      img.hline(2, 12, y, A.ivory1);
      img.hline(35, 45, y, A.ivory1);
    }
    img.vline(12, 12, 55, A.ivory5);
    img.vline(45, 14, 55, A.ivory5);
    img.vline(2, 12, 55, A.ivory1);
    archHole(img, 24, 56, 22, 42, 0, A.ivory5);
    // Ruined chipped top blocks
    img.rect(4, 3, 12, 4, A.ivory4);
    img.rect(24, 4, 14, 3, A.ivory3);
    img.put(18, 6, 0);
    img.put(19, 6, 0);
    // Creeping green ivy & tiny pink blossoms
    const r = rng(751);
    for (let i = 0; i < 42; i++) {
      const ix = 3 + Math.floor(r() * 42);
      const iy = 4 + Math.floor(r() * 34);
      if (img.get(ix, iy) & 255) {
        img.set(ix, iy, i % 7 === 0 ? A.blossom3 : i % 2 ? A.leaf4 : A.leaf2);
      }
    }
    selout(img);
    out['au.ruin-arch'] = [img];
  }

  // Ornate Ivory Garden Fountain (3 animated sparkling water frames!)
  out['au.fountain'] = [0, 1, 2].map((f) => {
    const img = new Pixmap(44, 38);
    // Basin water, glinting.
    for (let y = 24; y < 28; y++)
      for (let x = 3; x < 41; x++) img.set(x, y, y === 24 ? A.water4 : (x + y + f * 3) % 9 === 0 ? A.water5 : y === 25 ? A.water3 : A.water2);
    for (let x = 5 + f * 3; x < 40; x += 9) {
      img.set(x, 24, A.water5);
      img.set(x + 1, 24, A.sun4);
    }
    // Wide carved marble basin: a moulded lip, a gold band and panels, lit from the right.
    cyl(img, 2, 29, 40, 9, IVORY, 1.2, 5, 0.4);
    for (let x = 7; x < 40; x += 7) {
      img.vline(x, 33, 36, A.ivory1);
      img.vline(x + 1, 33, 36, A.ivory5);
    }
    img.hline(4, 39, 31, A.gold3);
    img.hline(22, 39, 31, A.gold5);
    img.hline(2, 41, 37, A.ivory1);
    cyl(img, 0, 27, 44, 3, IVORY, 2.5, 5.5, 0);
    img.hline(0, 43, 27, A.ivory5);
    img.hline(0, 43, 29, A.ivory1);
    // Tiered pedestal: a fluted column, a shallow dish, a gold cup.
    cyl(img, 19, 13, 6, 14, IVORY, 1.5, 5.5, 0.3);
    img.vline(21, 20, 26, A.ivory2);
    cyl(img, 13, 16, 18, 3, IVORY, 2, 5.5, 0);
    img.hline(13, 30, 16, A.ivory5);
    img.hline(14, 29, 19, A.ivory1);
    cyl(img, 17, 10, 10, 3, GOLD, 2, 6.3, 0);
    img.hline(17, 26, 10, A.gold5);
    dome(img, 22, 9, 1.6, 1.4, GOLD, 3, 6);
    selout(img);
    // The jet, its arcs and the spill from the dish into the basin, drawn over the outline so the water stays light.
    const lift = f === 1 ? -1 : 0;
    img.vline(21, 3 + lift, 8, A.water4);
    img.vline(22, 2 + lift, 8, A.water5);
    img.set(22, 1 + lift, A.sun4);
    for (const dir of [-1, 1]) {
      for (let k = 1; k <= 7; k++) img.set(22 + dir * k, 3 + lift + Math.floor((k * k) / 4), (k + f) % 2 ? A.water5 : A.water4);
      for (let y = 19; y < 26; y++) {
        img.set(22 + dir * 9, y, (y + f) % 2 ? A.water4 : A.water3);
        img.set(22 + dir * 8, y, A.water5);
      }
      img.set(22 + dir * 10, 24, A.water5);
      img.set(22 + dir * 7, 24, A.ivory5);
    }
    return img;
  });

  // Royal sky-blue & gold banner (3 gentle waving breeze frames)
  out['au.banner'] = [0, 1, 2].map((f) => {
    const img = new Pixmap(16, 36);
    img.rect(1, 0, 14, 2, A.gold3);
    img.hline(1, 14, 0, A.gold5);
    img.set(0, 0, A.gold6);
    img.set(15, 0, A.gold6);
    for (let y = 2; y < 34; y++) {
      const wave = y > 10 ? Math.round(Math.sin(y * 0.25 + f * 2.1) * (y > 22 ? 1.2 : 0.6)) : 0;
      const x0 = 3 + wave;
      const x1 = 12 + wave;
      const fold = Math.sin(y * 0.25 + f * 2.1 + 1.2);
      for (let x = x0; x <= x1; x++) {
        if (y > 28 && Math.abs(x - (x0 + x1) / 2) < (y - 28) * 0.9) continue;
        const c = x === x0 ? A.gold2 : x === x1 ? A.gold4 : tone(CLOTH, 1.9 + ((x - x0) / (x1 - x0)) * 2.2 + fold * 0.7, x, y);
        img.put(x, y, c);
      }
      if (y < 30) img.set(x0 + 1, y, A.gold3);
    }
    // Golden sunburst crest.
    const cx = 7 + (f === 1 ? 1 : 0);
    dome(img, cx + 0.5, 13.5, 1.8, 1.8, GOLD, 3, 6.4);
    img.set(cx + 1, 13, A.sun4);
    for (const [dx, dy] of [[0, -3], [0, 4], [-3, 0], [4, 0], [-2, -2], [3, -2], [-2, 3], [3, 3]]) img.set(cx + dx, 13 + dy, dx > 0 ? A.gold5 : A.gold4);
    selout(img);
    return img;
  });

  // Abandoned Market Stall (Area III — a striped sky-blue awning over an empty wooden counter)
  {
    const img = new Pixmap(46, 36);
    // Turned wooden posts.
    for (const px of [3, 40]) {
      img.rect(px, 10, 3, 26, A.wood1);
      img.vline(px + 2, 10, 35, A.wood3);
      img.vline(px, 10, 35, A.wood0);
    }
    // Plank counter.
    img.rect(2, 24, 42, 12, A.wood2);
    for (let y = 28; y < 36; y += 4) img.hline(3, 42, y, A.wood1);
    for (let x = 9; x < 42; x += 11) img.vline(x, 26, 35, A.wood1);
    img.vline(43, 24, 35, A.wood3);
    img.hline(2, 43, 24, A.wood4);
    img.hline(2, 43, 25, A.wood3);
    // What was left behind: two loaves, a basket with a few apples, a folded cloth.
    for (const lx of [8, 12]) {
      dome(img, lx + 1.5, 22, 2.4, 1.6, [A.wheat0, A.wheat1, A.wheat2, A.wheat3], 0.5, 3.4);
      img.set(lx + 1, 21, A.wheat3);
    }
    cyl(img, 28, 20, 9, 4, [A.wood1, A.wood2, A.wood3, A.wood4], 0.5, 3.5, 0);
    for (let x = 28; x < 37; x += 2) img.set(x, 21, A.wood1);
    img.set(30, 19, A.blossom1);
    img.set(31, 19, A.blossom2);
    img.set(33, 19, A.leaf4);
    img.set(34, 19, A.gold4);
    img.rect(18, 22, 6, 2, CLOTH[3]);
    img.hline(18, 23, 22, CLOTH[5]);
    // Striped sky-blue & ivory awning, brighter where it catches the sun.
    for (let y = 2; y < 13; y++) {
      const inset = Math.floor((12 - y) * 0.35);
      for (let x = inset; x < 46 - inset; x++) {
        const stripe = Math.floor(x / 6) % 2 === 0;
        const v = 2.2 + (12 - y) * 0.18 + (x % 6 === 5 ? -0.6 : 0);
        img.put(x, y, stripe ? tone(CLOTH, v + 0.6, x, y) : tone(IVORY, v + 1.2, x, y));
      }
    }
    // Scalloped hem, each tab the colour of its stripe, edged in gold.
    for (let x = 0; x < 46; x++) {
      const stripe = Math.floor(x / 6) % 2 === 0;
      const k = x % 6;
      img.set(x, 13, stripe ? CLOTH[2] : A.ivory2);
      if (k > 0 && k < 5) img.set(x, 14, stripe ? CLOTH[1] : A.ivory1);
      if (k === 0) img.set(x, 13, A.gold4);
    }
    img.hline(0, 45, 12, A.gold3);
    selout(img);
    out['au.stall'] = [img];
  }

  // Golden Wheat Sheaves (2 gently swaying frames)
  out['au.wheat'] = [0, 1].map((f) => {
    const img = new Pixmap(24, 18);
    const r = rng(761);
    for (let x = 2; x < 22; x += 2) {
      const h = 11 + Math.floor(r() * 5);
      for (let k = 0; k < h; k++) {
        const bend = k > h * 0.5 ? (f ? 2 : 1) : 0;
        img.set(x + bend, 17 - k, k > h - 4 ? A.wheat3 : k > h * 0.45 ? A.wheat2 : A.wheat0);
      }
    }
    return img;
  });

  // Abandoned Personal Belongings (knapsack, a dropped sky-blue cloak, a folded letter)
  {
    const img = new Pixmap(22, 13);
    cyl(img, 2, 5, 9, 7, LEATHER, 1, 4.2, 0.3);
    img.hline(3, 9, 5, LEATHER[4]);
    img.rect(5, 7, 3, 2, A.gold3);
    img.set(7, 7, A.gold5);
    img.vline(4, 5, 11, LEATHER[1]);
    for (let y = 8; y < 12; y++) for (let x = 11; x < 20; x++) img.set(x, y, tone(CLOTH, 1.8 + (x - 11) * 0.3 + (y === 8 ? 1.4 : 0) - ((x + y) % 4 === 0 ? 0.8 : 0), x, y));
    img.rect(14, 9, 4, 3, A.ivory4);
    img.hline(14, 17, 9, A.ivory5);
    img.set(16, 10, A.gold4);
    selout(img);
    out['au.belongings'] = [img];
  }

  // Damaged Statue of a Forgotten Warrior (defaced face, chipped blade — environmental clue!)
  {
    const img = new Pixmap(26, 44);
    cyl(img, 3, 38, 20, 6, IVORY, 1.2, 4.6, 0.3);
    img.hline(3, 22, 38, A.ivory5);
    cyl(img, 5, 35, 16, 3, IVORY, 2, 5.2, 0);
    // Armoured legs and torso in weathered marble.
    cyl(img, 9, 22, 4, 13, IVORY, 1.5, 3.5, 0.2);
    cyl(img, 14, 22, 4, 13, IVORY, 2.5, 5, 0.2);
    cyl(img, 7, 11, 12, 12, IVORY, 1.5, 5.2, 0.3);
    img.hline(7, 18, 17, A.ivory2);
    dome(img, 7.5, 12, 2, 1.6, IVORY, 1.5, 4);
    dome(img, 18, 12, 2.2, 1.7, IVORY, 2.5, 5);
    // Broken sword planted in front, a gold guard.
    img.rect(12, 16, 2, 18, A.ivory4);
    img.vline(13, 17, 33, A.ivory5);
    img.hline(9, 16, 16, A.gold3);
    img.hline(13, 16, 16, A.gold5);
    img.put(12, 16, 0);
    // Chiselled, defaced head (deliberately erased from memory!).
    dome(img, 13, 8, 3, 3, IVORY, 1, 4);
    img.put(13, 6, 0);
    img.put(14, 7, 0);
    img.put(15, 7, 0);
    img.line(11, 7, 14, 10, A.ivory0);
    // A crimson wildflower at its base.
    img.set(6, 37, A.crim2);
    img.set(7, 37, A.crim3);
    img.set(6, 36, A.leaf3);
    selout(img);
    out['au.statue-broken'] = [img];
  }

  // Imposing Colossal Sculpted Marble Statue of King Aldric (Areas II & IV)
  {
    const img = new Pixmap(34, 58);
    // Pedestal with a golden plaque and plinth moulding.
    cyl(img, 3, 46, 28, 12, IVORY, 1.2, 4.8, 0.3);
    cyl(img, 5, 42, 24, 5, IVORY, 2, 5.2, 0);
    img.hline(3, 30, 46, A.ivory5);
    img.hline(5, 28, 42, A.ivory5);
    img.hline(3, 30, 57, A.ivory1);
    cyl(img, 13, 49, 8, 5, GOLD, 2, 6, 0);
    img.hline(14, 19, 51, A.gold2);
    // Robes with deep carved folds.
    cyl(img, 9, 18, 16, 24, IVORY, 1.2, 5.4, 0.25);
    for (const fx of [12, 16, 21]) {
      img.vline(fx, 24, 41, A.ivory1);
      img.vline(fx + 1, 24, 41, A.ivory5);
    }
    // Mantle shoulders and sash.
    cyl(img, 7, 18, 20, 6, IVORY, 2.5, 5.5, 0);
    img.hline(7, 26, 18, A.ivory5);
    img.hline(9, 24, 24, A.gold3);
    img.hline(17, 24, 24, A.gold5);
    // Golden sceptre raised in the right hand.
    img.vline(28, 7, 41, A.gold2);
    img.vline(29, 7, 41, A.gold5);
    dome(img, 28.5, 5.5, 2.4, 1.8, GOLD, 2.5, 6.4);
    img.set(28, 3, A.gold6);
    // Bearded head and a gilded crown.
    cyl(img, 13, 8, 8, 8, IVORY, 1.5, 5, 0.2);
    for (let y = 14; y < 22; y++) for (let x = 14 - (y > 18 ? -1 : 0); x < 20 - (y > 18 ? 1 : 0); x++) img.set(x, y, tone(IVORY, 2.4 + (x - 14) * 0.4 - ((x + y) % 3 === 0 ? 0.7 : 0), x, y));
    img.set(15, 11, A.ivory1);
    img.set(18, 11, A.ivory1);
    img.hline(15, 18, 10, A.ivory2);
    cyl(img, 12, 4, 10, 4, GOLD, 2, 6.2, 0);
    img.hline(12, 21, 7, A.gold5);
    img.set(13, 3, A.gold5);
    img.set(17, 2, A.gold6);
    img.set(17, 3, A.gold4);
    img.set(20, 3, A.gold5);
    selout(img);
    out['au.statue-king'] = [img];
  }

  // Royal Decree Stele (ivory marble proclamation pillar; the king's crimson seal)
  {
    const img = new Pixmap(18, 26);
    cyl(img, 2, 22, 14, 4, IVORY, 1.2, 4.5, 0);
    img.hline(2, 15, 22, A.ivory5);
    cyl(img, 3, 4, 12, 18, IVORY, 1.5, 5, 0.25);
    img.hline(3, 14, 4, A.ivory5);
    cyl(img, 2, 2, 14, 2, GOLD, 2.5, 6, 0);
    img.rect(5, 7, 8, 11, A.ivory5);
    img.vline(5, 7, 17, A.ivory3);
    img.hline(5, 12, 17, A.ivory3);
    for (let y = 9; y <= 15; y += 2) img.hline(6, 11, y, y === 9 ? A.gold3 : A.ivory1);
    dome(img, 9.5, 16, 1.7, 1.5, [A.crim0, A.crim1, A.crim2, A.crim3, A.crim4], 1, 4);
    selout(img);
    out['au.decree'] = [img];
  }

  // Crimson-Eyed Royal Portrait of King Aldric (Area III — unmistakable clue!)
  {
    const img = new Pixmap(26, 32);
    // Ornate golden frame, bevelled: lit on top and right, shaded bottom and left.
    img.rect(0, 0, 26, 32, A.gold3);
    img.hline(0, 25, 0, A.gold5);
    img.vline(25, 0, 31, A.gold5);
    img.hline(0, 25, 31, A.gold1);
    img.vline(0, 0, 31, A.gold2);
    img.rect(2, 2, 22, 28, A.gold4);
    img.hline(2, 23, 2, A.gold6);
    for (let k = 4; k < 22; k += 4) {
      img.set(k, 1, A.gold6);
      img.set(k, 30, A.gold2);
    }
    img.rect(3, 3, 20, 26, A.gold1);
    // Deep sky-blue field.
    for (let y = 4; y < 28; y++) for (let x = 4; x < 22; x++) img.set(x, y, tone(CLOTH, 0.6 + (x - 4) / 18 * 1.6 - (y - 4) / 24 * 0.4, x, y));
    // Portrait bust: white hair, crown, an old face, a long white beard, ivory robes.
    cyl(img, 7, 9, 12, 10, IVORY, 3, 5.4, 0.3);
    for (let y = 9; y < 16; y++) for (let x = 9; x < 17; x++) img.set(x, y, tone([A.skin0, A.skin1, A.skin2, A.skin3], 1.3 + (x - 9) * 0.25, x, y));
    img.hline(10, 16, 10, A.ivory5);
    cyl(img, 8, 6, 10, 3, GOLD, 2.5, 6.2, 0);
    img.set(13, 5, A.gold6);
    img.set(9, 5, A.gold5);
    img.set(17, 5, A.gold5);
    // The unmistakable glowing crimson eyes.
    img.set(11, 11, A.crim4);
    img.set(15, 11, A.crim4);
    img.set(11, 12, A.crim2);
    img.set(15, 12, A.crim2);
    for (let y = 15; y < 24; y++) for (let x = 9 + (y > 21 ? 1 : 0); x < 17 - (y > 21 ? 1 : 0); x++) img.set(x, y, tone(IVORY, 3.2 + (x - 9) * 0.25 - ((x + y) % 3 === 0 ? 0.8 : 0), x, y));
    cyl(img, 4, 22, 5, 6, IVORY, 2, 4, 0);
    cyl(img, 17, 22, 5, 6, IVORY, 3, 5.4, 0);
    img.hline(4, 8, 22, A.gold3);
    img.hline(17, 21, 22, A.gold5);
    selout(img);
    out['au.portrait'] = [img];
  }

  // Hidden Resistance Note / Carved Memorial Stone
  {
    const img = new Pixmap(14, 16);
    cyl(img, 2, 4, 10, 12, IVORY, 1, 4.5, 0.3);
    cyl(img, 3, 2, 8, 3, IVORY, 2, 5, 0);
    img.hline(3, 10, 2, A.ivory5);
    // Parchment pinned under the stone, marked with the crimson-crossed crown.
    img.rect(4, 6, 6, 6, A.sun3);
    img.hline(4, 9, 6, A.sun4);
    img.vline(4, 7, 11, A.sun1);
    img.hline(5, 8, 8, A.wood1);
    img.hline(5, 8, 10, A.wood1);
    img.set(7, 7, A.crim3);
    img.set(6, 7, A.gold3);
    selout(img);
    out['au.note'] = [img];
  }

  // Sunlit Resting Shrine (marble pedestal with golden sun-chalice, 0=calm, 1..2=kindled)
  out['au.shrine'] = [0, 1, 2].map((f) => {
    const img = new Pixmap(22, 32);
    cyl(img, 3, 27, 16, 5, IVORY, 1.2, 4.6, 0);
    img.hline(3, 18, 27, A.ivory5);
    cyl(img, 7, 15, 8, 12, IVORY, 1.5, 5.4, 0.3);
    img.vline(9, 17, 25, A.ivory2);
    img.vline(12, 17, 25, A.ivory5);
    cyl(img, 5, 12, 12, 3, GOLD, 2, 6.2, 0);
    img.hline(5, 16, 12, A.gold5);
    // Golden sun chalice.
    cyl(img, 7, 8, 8, 4, GOLD, 2.5, 6.4, 0);
    img.hline(8, 13, 11, A.gold2);
    img.hline(7, 14, 8, A.gold5);
    if (f > 0) {
      // A warm flame of light: a gold body and a white-hot heart.
      const lift = f === 2 ? 1 : 0;
      for (let y = 2 - lift; y < 8; y++) {
        const half = y < 4 - lift ? 1 : 2;
        for (let x = 11 - half; x < 11 + half; x++) img.set(x, y, y < 5 - lift ? A.gold5 : A.gold4);
      }
      img.vline(10, 4 - lift, 7, A.sun4);
      img.set(11, 3 - lift, A.sun4);
      img.set(10, 1 - lift, A.gold6);
    }
    selout(img);
    return img;
  });

  // Grand Ivory & Gold Palace Column (Area IV & Area V Sunlit Court)
  {
    const img = new Pixmap(20, 96);
    img.rect(2, 88, 16, 8, A.ivory2);
    img.hline(2, 17, 88, A.ivory5);
    img.rect(4, 10, 12, 78, A.ivory3);
    img.vline(5, 10, 87, A.ivory2);
    img.vline(9, 10, 87, A.ivory2);
    img.vline(13, 10, 87, A.ivory4);
    img.vline(15, 10, 87, A.ivory5);
    // Ornate golden capital
    img.rect(1, 0, 18, 6, A.ivory4);
    img.rect(2, 6, 16, 4, A.gold3);
    img.hline(1, 18, 0, A.gold5);
    img.hline(2, 17, 6, A.gold5);
    out['au.pillar'] = [img];
  }

  // Ornate Royal Ceremonial Throne Platform (Area V — The Sunlit Court)
  {
    const img = new Pixmap(52, 64);
    // Marble dais steps under a sky-blue carpet edged in gold.
    cyl(img, 0, 56, 52, 8, IVORY, 1.5, 5, 0.2);
    img.hline(0, 51, 56, A.ivory5);
    cyl(img, 6, 50, 40, 6, IVORY, 2.2, 5.5, 0.2);
    img.hline(6, 45, 50, A.ivory5);
    for (let y = 50; y < 64; y++) for (let x = 17; x < 35; x++) img.set(x, y, tone(CLOTH, 2 + (x - 17) / 18 * 2 - (y === 55 || y === 56 ? 1 : 0), x, y));
    img.vline(16, 50, 63, A.gold3);
    img.vline(35, 50, 63, A.gold5);
    // Sunburst crest behind the throne.
    for (let a = 0; a < 7; a++) {
      const ang = -Math.PI + (a / 6) * Math.PI;
      img.line(26, 14, 26 + Math.cos(ang) * 14, 14 + Math.sin(ang) * 12, a > 3 ? A.gold5 : A.gold4);
      img.set(Math.round(26 + Math.cos(ang) * 14), Math.round(14 + Math.sin(ang) * 12), A.gold6);
    }
    // High-backed ivory throne with a sky-blue cushioned back.
    cyl(img, 15, 14, 22, 36, IVORY, 2, 5.5, 0.2);
    for (let y = 16; y < 46; y++) for (let x = 17; x < 35; x++) img.set(x, y, tone(CLOTH, 1.6 + (x - 17) / 18 * 2.4 - ((y - 16) % 7 === 0 ? 0.9 : 0), x, y));
    for (let y = 19; y < 46; y += 7) for (const bx of [21, 26, 31]) img.set(bx, y, A.gold5);
    cyl(img, 14, 10, 24, 5, GOLD, 2, 6.3, 0);
    img.hline(14, 37, 10, A.gold5);
    dome(img, 26, 12, 4, 4, GOLD, 3, 6.4);
    img.disc(26, 12, 2, A.sun4);
    // Gold armrests and the seat.
    cyl(img, 12, 34, 5, 16, GOLD, 1.5, 5, 0.2);
    cyl(img, 35, 34, 5, 16, GOLD, 2.5, 6.3, 0.2);
    img.hline(12, 16, 34, A.gold6);
    img.hline(35, 39, 34, A.gold6);
    cyl(img, 16, 38, 20, 4, GOLD, 2.5, 6.2, 0);
    img.hline(16, 35, 38, A.gold6);
    selout(img);
    out['au.throne'] = [img];
  }

  // Marble Balustrade rail (for gardens, bridges & Sunlit Court)
  {
    const img = new Pixmap(32, 14);
    img.rect(0, 0, 32, 3, A.ivory4);
    img.hline(0, 31, 0, A.ivory5);
    img.hline(0, 31, 2, A.gold3);
    img.rect(0, 11, 32, 3, A.ivory2);
    for (let x = 3; x < 30; x += 6) {
      img.rect(x, 3, 3, 8, A.ivory3);
      img.vline(x + 2, 3, 10, A.ivory5);
    }
    out['au.balustrade'] = [img];
  }

  // Drifting Fluffy Pixel Clouds (3 distinct cloud shapes for smooth outdoor sky animation)
  const makeCloud = (w: number, h: number, puffs: Array<[number, number, number]>) => {
    const img = new Pixmap(w, h);
    for (const [cx, cy, r] of puffs) ellipse(img, cx, cy, r, r * 0.72, A.cloud2);
    for (const [cx, cy, r] of puffs) ellipse(img, cx, cy - 1.5, r * 0.88, r * 0.62, A.cloud3);
    for (const [cx, cy, r] of puffs) ellipse(img, cx + 1, cy - 2.5, r * 0.62, r * 0.44, A.cloud4);
    // Flat soft sunlit cloud base shadow
    for (let x = 2; x < w - 2; x++) {
      for (let y = h - 4; y < h; y++) {
        if (img.get(x, y) & 255) img.put(x, y, y === h - 1 ? A.cloud0 : A.cloud1);
      }
    }
    return img;
  };
  out['au.cloud-0'] = [makeCloud(56, 20, [[14, 13, 9], [26, 9, 11], [39, 12, 9], [46, 14, 6]])];
  out['au.cloud-1'] = [makeCloud(42, 16, [[11, 11, 7], [21, 8, 9], [31, 11, 7]])];
  out['au.cloud-2'] = [makeCloud(68, 22, [[15, 14, 10], [29, 10, 12], [44, 11, 11], [55, 14, 8]])];

  // Distant flying birds (2 wing frames)
  out['au.bird'] = [0, 1].map((f) => {
    const img = new Pixmap(9, 5);
    img.set(4, 2, A.ivory5);
    if (f === 0) {
      img.line(1, 0, 4, 2, A.ivory4);
      img.line(7, 0, 4, 2, A.ivory4);
    } else {
      img.line(1, 3, 4, 2, A.ivory4);
      img.line(7, 3, 4, 2, A.ivory4);
    }
    return img;
  });

  // Occasional sunlit butterflies (2 gentle flutter frames)
  out['au.butterfly'] = [0, 1].map((f) => {
    const img = new Pixmap(7, 6);
    img.vline(3, 2, 4, A.wood1);
    if (f === 0) {
      img.rect(1, 1, 2, 3, A.gold5);
      img.rect(4, 1, 2, 3, A.gold5);
      img.set(1, 1, A.sun4);
      img.set(5, 1, A.sun4);
    } else {
      img.rect(2, 2, 1, 2, A.blossom3);
      img.rect(4, 2, 1, 2, A.blossom3);
    }
    return img;
  });

  // Royal Chest (ivory & gold reliquary chest, 3 states: closed, opening, open)
  out['au.chest'] = [0, 1, 2].map((f) => {
    const img = new Pixmap(18, 15);
    cyl(img, 1, 6, 16, 9, IVORY, 1.5, 5.2, 0.3);
    cyl(img, 1, 6, 16, 2, GOLD, 2, 6, 0);
    img.vline(1, 6, 14, A.gold2);
    img.vline(16, 6, 14, A.gold4);
    img.vline(5, 8, 14, A.gold3);
    img.vline(12, 8, 14, A.gold4);
    dome(img, 8.5, 9.5, 1.4, 1.8, GOLD, 3, 6.4);
    img.set(8, 10, A.gold1);
    if (f === 0) {
      cyl(img, 1, 2, 16, 5, IVORY, 2.5, 5.5, 0);
      img.hline(2, 15, 2, A.gold4);
      img.hline(9, 15, 2, A.gold6);
      img.hline(1, 16, 6, A.gold2);
      img.vline(5, 3, 5, A.gold3);
      img.vline(12, 3, 5, A.gold5);
    } else if (f === 1) {
      cyl(img, 1, 0, 16, 4, IVORY, 2.5, 5.5, 0);
      img.hline(1, 16, 3, A.gold3);
      img.rect(2, 4, 14, 3, A.sun3);
      img.hline(3, 14, 4, A.sun4);
    } else {
      img.rect(2, 4, 14, 3, A.gold1);
      img.hline(2, 15, 4, A.gold4);
      img.set(6, 5, A.gold5);
      img.set(11, 5, A.sun4);
    }
    selout(img);
    return img;
  });

  return out;
}
