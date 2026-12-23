/**
 * The country behind Feilheim (T-171): mountains with old snow, the crag and its castle, the bridge, the wood, a village
 * that still lights its windows, and the cathedral that everything here was built to look at. 960 px that join end to end,
 * in four depths, each a step further into the haze. What burns in it is a layer of its own, so it can flicker.
 */
import { bayer, hex, mix, Pixmap, rng, withAlpha, type Color } from '../../lib/pixmap.ts';
import { Carving, inside, lancet, mould, ramp, turned, type Ramp } from './carve.ts';
import { EMBERGLASS } from './ramps.ts';

const W = 960, H = 270, BASE = 224;
const ROCK = ramp('12131f 1a1c2b 252839 343849 474c5f 5f6579 7f8598 a7acbb d0d3dc');
const WOODS = ramp('0b0d15 11141e 191d2a 232938 303848 414a5c 566074');
const TOWN = ramp('0c0d16 141622 1e2130 2b2f41 3b4054 50566c 6c7389 9298aa');
const MINSTER = ramp('0a0b14 11131e 1a1d2b 262a3b 363b4e 4c5267 6b7287 959cae c3c8d3');
const HAZE = hex('#3b4160'), GLOW = hex('#4a4a6b');

type Light = readonly [x: number, y: number, w: number, h: number, warm: number];
const wrap = (x: number) => ((x % W) + W) % W;

/** One depth: carved, lit by the moon at the upper left, then drawn toward the haze, most of all where it meets the ground. */
function depth(out: Pixmap, seed: number, haze: number, foot: number, draw: (c: Carving, rand: () => number) => void): void {
  const c = new Carving(W, H + 30, seed, true);
  draw(c, rng(seed * 13 + 1));
  const art = c.lit({ base: 0.4, gain: 0.46, cast: 0.22, grain: 0.06, seed });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = art.get(x, y);
    if (!(p & 255)) continue;
    const v = Math.max(0, Math.min(1, (y - (BASE - foot)) / foot));
    const k = haze + v * v * (0.82 - haze), s = 7;
    out.put(x, y, mix(p, mix(HAZE, GLOW, v), Math.floor(k * s + bayer(x, y) * 0.9) / s));
  }
}
const box = (c: Carving, r: Ramp, x0: number, x1: number, y0: number, y1: number, z: number, t = 0): void => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) c.put(x, y, r, z + (x === x0 || x === x1 - 1 ? -0.8 : 0) + c.rough(x, y, 7) * 0.5 - (((y - y0) % 5 === 4 && (x + ((y / 5) | 0) * 3) % 7 < 5) ? 0.25 : 0), t);
};
const roofed = (c: Carving, r: Ramp, cx: number, y0: number, half: number, tall: number, z: number, t = 0): void => {
  for (let j = 0; j <= tall; j++) { const w = (half * j) / tall; for (let i = -w; i <= w; i++) c.put(cx + i, y0 - tall + j, r, z + (1 - Math.abs(i) / (w + 1)) * half * 0.7, t + (i < 0 ? 0.06 : -0.08) - (j % 4 === 3 ? 0.05 : 0)); }
  for (let j = 1; j < 6; j++) c.put(cx, y0 - tall - j, r, z + 1, 0.1);
};
const crenels = (c: Carving, r: Ramp, x0: number, x1: number, y: number, z: number): void => { for (let x = x0 - 1; x <= x1; x++) for (let j = 0; j < 4; j++) if (j > 1 || (x - x0 + 1) % 4 < 2) c.put(x, y - 3 + j, r, z + 1, j === 0 ? 0.12 : 0.02); };

/** Fir after fir along a line of ground, darker between them. */
function firs(c: Carving, r: Ramp, x0: number, x1: number, at: (x: number) => number, tall: number, rand: () => number, z: number): void {
  for (let x = x0; x < x1; x += 1.6 + rand() * 3.4) {
    const h = tall * (0.5 + rand() * 0.7), b = at(x) + 3;
    for (let j = 0; j < h; j++) { const u = j / h, w = (0.4 + u * h * 0.24) * (0.62 + ((j % 4) / 4) * 0.5); for (let i = -w; i <= w; i++) c.put(x + i, b - h + j, r, z + 1 + (1 - Math.abs(i) / (w + 0.6)) * 1.6, -0.06 + (i < 0 ? 0.12 : -0.08) - u * 0.12); }
  }
}

export function paintVale(): { far: Pixmap; lights: Pixmap } {
  const far = new Pixmap(W, H), lights = new Pixmap(W, H), lit: Light[] = [];
  const hillsAt = (seed: number, y: number, amp: number, size: number) => { const n = new Carving(1, 1, seed); return (x: number) => { const a = (wrap(x) / W) * 6.28318; return y - (Math.sin(a * 2 + seed) * 0.4 + Math.sin(a * 5 + seed * 2) * 0.3 + n.rough(Math.cos(a) * 240 + 500, Math.sin(a) * 240 + 500, size, 3) * 1.6) * amp; }; };

  // The mountains: ridges that come down from each peak, snow where the slope can hold it.
  depth(far, 301, 0.44, 110, (c, rand) => {
    const peaks = Array.from({ length: 17 }, (_, i) => [i * 57 + rand() * 26, 96 + ((i * 37) % 60) + (i > 7 && i < 13 ? 26 : 0), 60 + rand() * 46] as const);
    const crest = (x: number) => { let y = 214; for (const [px, py, w] of peaks) for (const s of [-W, 0, W]) { const d = Math.abs(x - px - s) / w; if (d < 1.4) y = Math.min(y, py + d ** 0.86 * 78); } return y + c.rough(x, 7, 34, 2) * 22 + c.rough(x, 90, 9, 3) * 8; };
    for (let x = 0; x < W; x++) {
      const top = crest(x);
      let own = 0, best = 1e9; peaks.forEach(([px, py, w], i) => { for (const s of [-W, 0, W]) { const d = py + (Math.abs(x - px - s) / w) ** 0.86 * 78; if (d < best) { best = d; own = x - px - s + i * 0; } } });
      for (let y = Math.floor(top); y < BASE + 8; y++) {
        // Spurs run down and out from the crest, breaking as they go; each has a lit side and a side in shade.
        const side = own < 0 ? -1 : 1, down = y - top, spur = (own + c.rough(x * 0.6, y * 0.6, 30, 2) * 34) - side * down * 0.42;
        const cut = c.rough(spur * 1.15 + side * 400, y * 0.26, 15, 3), gully = 1 - Math.abs(cut) * 4.4;
        const face = own + c.rough(own * 0.4 + 300, y * 0.7, 26, 3) * 46 < cut * 40;
        const snow = down < 30 + c.rough(x, y, 12, 2) * 46 - Math.max(0, top - 130) * 0.6 && gully > -0.2;
        c.put(x, y, ROCK, gully * 3.2 + c.rough(x, y, 5) * 1.6, (face ? 0.1 : -0.16) + (snow ? 0.24 : -0.04) + gully * 0.05 - Math.min(0.12, down * 0.0016));
      }
    }
  });

  // The crag, the castle on it, and the bridge that was the only way up.
  const hillA = hillsAt(311, 196, 15, 90);
  depth(far, 302, 0.3, 74, (c, rand) => {
    const cx = 214, crag = (x: number) => { const d = Math.abs(x - cx) / 62; return d < 1 ? 146 + d ** 2.4 * 58 + c.rough(x, 3, 9, 2) * 8 : 999; };
    for (let x = 0; x < W; x++) { const top = Math.min(hillA(x), crag(x)); for (let y = Math.floor(top); y < BASE + 6; y++) { const rock = y < hillA(x), rib = Math.sin((x + c.rough(x * 0.5, y, 14, 2) * 16) * 0.42); c.put(x, y, rock ? ROCK : WOODS, rock ? rib * 2.4 : c.rough(x, y, 12, 2) * 3, rock ? -0.1 + rib * 0.06 + (y - top < 2 ? 0.16 : 0) : (y - top < 2 ? 0.1 : -0.06)); } }
    // Curtain wall, gatehouse, towers of three heights and the keep with its crown gone.
    box(c, TOWN, 172, 258, 138, 156, 4); crenels(c, TOWN, 172, 258, 138, 4);
    for (const [x, w, y] of [[168, 13, 118], [250, 14, 122], [196, 11, 104], [236, 10, 110]] as const) { box(c, TOWN, x, x + w, y, 158, 7, 0.02); crenels(c, TOWN, x - 1, x + w + 1, y, 7); if (x !== 236) roofed(c, TOWN, x + w / 2, y - 3, w / 2 + 2, 20 + (x % 3) * 4, 8, 0.02); }
    box(c, TOWN, 206, 238, 88, 158, 9, 0.03); crenels(c, TOWN, 205, 239, 88, 10); for (const x of [204, 234]) { box(c, TOWN, x, x + 6, 78, 100, 12, 0.05); roofed(c, TOWN, x + 3, 78, 5, 14, 12, 0.05); }
    for (const [x, y] of [[214, 100], [228, 100], [221, 116], [200, 116], [174, 130], [256, 132], [240, 124]]) { for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) c.put(x + i, y + j, TOWN, 3, -0.4); }
    lit.push([221, 116, 2, 5, 0.9], [200, 117, 2, 4, 0.6], [256, 133, 2, 4, 0.7]);
    for (let j = 0; j < 14; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i / 5, Math.max(0, 5 - j) / 5) < 1) c.put(220 + i, 144 + j, TOWN, 5, -0.42);
    // The bridge: tall arches down to the mist, one span fallen.
    for (let x = 270; x < 392; x++) for (let j = 0; j < 5; j++) if (x < 330 || x > 352) c.put(x, 160 + j + (x - 270) * 0.05, TOWN, 5 - (j > 2 ? 1 : 0), j === 0 ? 0.16 : 0);
    for (let k = 0; k <= 5; k++) { const x = 272 + k * 23, y = 164 + Math.round(k * 1.1); if (k !== 3) box(c, TOWN, x - 3, x + 4, y, BASE, 4); if (k < 5 && k !== 2 && k !== 3) { const sd = lancet(x + 11.5, y + 12, 8.5, 999, 1); for (let yy = y; yy < y + 12; yy++) for (let i = x + 3; i < x + 21; i++) if (sd(i, yy) > 0) c.put(i, yy, TOWN, 3.4, -0.04); } }
    firs(c, WOODS, 0, 160, hillA, 15, rand, 2); firs(c, WOODS, 392, 470, hillA, 13, rand, 2); firs(c, WOODS, 668, W, hillA, 16, rand, 2);
  });

  // The cathedral. West front to the road: two towers, the rose between them, three doors, and one of them open.
  depth(far, 303, 0.13, 46, (c) => {
    const X = 565, r = MINSTER;
    // Behind it the crossing and its needle.
    box(c, r, 551, 580, 88, 180, -8); crenels(c, r, 551, 580, 88, -8);
    for (const x of [551, 579]) roofed(c, r, x, 88, 3, 22, -7);
    for (let j = 0; j < 72; j++) { const w = (12 * j) / 72; for (let i = -w; i <= w; i++) c.put(X + i, 15 + j, r, -7 + (1 - Math.abs(i) / (w + 1)) * 6, (i < 0 ? 0.08 : -0.1) + (j % 9 === 8 ? 0.08 : 0)); if (j % 9 === 8) for (const d of [-1, 1]) for (let q = 0; q < 2; q++) c.put(X + d * (w + 1 + q), 15 + j - q, r, -4, 0.14); }
    for (let j = 0; j < 9; j++) c.put(X, 6 + j, r, -4, 0.14); for (let i = -3; i <= 3; i++) c.put(X + i, 9, r, -4, 0.14);
    // Nave and aisles to either side, tall lights between the buttresses.
    for (const d of [-1, 1]) {
      const a = d < 0 ? 424 : 636, b = d < 0 ? 494 : 706;
      box(c, r, a, b, 150, BASE, -6, -0.04); box(c, r, a - 6, b + 6, 182, BASE, -2, -0.02);
      for (let x = a - 2; x < b + 2; x++) for (let j = 0; j < 13; j++) c.put(x, 137 + j, r, -9 + j * 0.8, -0.1 + ((x + ((j / 3) | 0) * 2) % 5 === 0 ? 0.08 : 0) + (j === 0 ? 0.2 : 0));
      for (let k = 0; k < 5; k++) {
        const x = a + 7 + k * 14;
        for (const [y, h] of [[156, 20], [190, 20]] as const) { const sd = lancet(x, y + 5, 3, y + h, 1.3); inside(sd, [x - 3, y - 2, x + 3, y + h], (i, j) => c.put(i, j, r, -9, -0.36)); mould(c, r, sd, [x - 3, y - 2, x + 3, y + h], [{ from: 0, to: 1.5, z: y < 180 ? -4 : 0, as: 'flat', t: 0.12 }]); }
        if ((k * 7 + (d > 0 ? 2 : 0)) % 5 < 2) lit.push([x - 1, 193, 3, 14, 0.5 + k * 0.06]);
        // Buttress, pinnacle and the flyer over the aisle roof.
        const bx = x + 7; box(c, r, bx - 1, bx + 2, 176, BASE, 3, 0.05); roofed(c, r, bx + 0.5, 176, 2.4, 11, 3, 0.06); for (let q = 0; q < 15; q++) for (let w = 0; w < 2; w++) c.put(bx + (q % 2), 160 + q + w, r, 1, 0.06);
      }
    }
    // The towers.
    for (const x of [492, 608]) {
      const m = x + 15;
      box(c, r, x, x + 30, 88, BASE, 4, 0.02);
      for (const e of [x - 2, x + 28]) { for (const [y0, w] of [[88, 4], [130, 5], [176, 6]] as const) box(c, r, e + (e < m ? 4 - w : 0), e + (e < m ? 4 : w), y0, BASE, 7, 0.05); roofed(c, r, e + 2, 88, 3, 20, 7, 0.06); }
      for (const y of [118, 152, 184]) turned(c, r, m, y, [[1, 17, 4], [1, 16, 2]], 6, { flat: true, t: 0.14 });
      for (const [dx, y, half, h] of [[-6, 94, 3, 22], [6, 94, 3, 22], [0, 124, 5, 26], [0, 157, 4, 25]] as const) { const sd = lancet(m + dx, y + half * 2, half, y + h, 1.35); inside(sd, [m + dx - half, y - 2, m + dx + half, y + h], (i, j) => c.put(i, j, r, -2, -0.4 + (half > 3 && Math.round(i) === m + dx ? 0.3 : 0))); mould(c, r, sd, [m + dx - half, y - 2, m + dx + half, y + h], [{ from: 0, to: 1.8, z: 7, as: 'roll', t: 0.12 }]); }
      // Openwork spires, crocketed.
      for (let j = 0; j < 52; j++) { const w = (14 * j) / 52; for (let i = -w; i <= w; i++) c.put(m + i, 37 + j, r, 5 + (1 - Math.abs(i) / (w + 1)) * 7, (i < 0 ? 0.08 : -0.12) - (j > 14 && j % 12 > 7 && Math.abs(i) < w * 0.4 ? 0.26 : 0)); if (j % 7 === 6) for (const d of [-1, 1]) { c.put(m + d * (w + 1), 37 + j, r, 9, 0.16); c.put(m + d * (w + 2), 36 + j, r, 9, 0.2); } }
      for (let j = 0; j < 7; j++) c.put(m, 30 + j, r, 9, 0.16); for (let i = -2; i <= 2; i++) c.put(m + i, 32, r, 9, 0.16);
      if (x === 608) lit.push([m + 5, 98, 3, 17, 0.95]); lit.push([m - 3, 130, 3, 19, x === 492 ? 0.7 : 0.4], [m + 1, 130, 3, 19, x === 492 ? 0.7 : 0.4]); if (x === 608) lit.push([m - 2, 164, 5, 17, 0.7]);
    }
    // The gable, the rose, the row of kings and the doors.
    for (let j = 0; j < 42; j++) { const w = 5 + j * 0.95; for (let i = -w; i <= w; i++) c.put(X + i, 108 + j, r, 3 + (Math.abs(Math.abs(i) - w) < 2.4 ? 2.4 : 0), Math.abs(Math.abs(i) - w) < 2.4 ? 0.12 : 0); }
    box(c, r, 522, 608, 149, BASE, 3); roofed(c, r, X, 109, 3, 12, 6, 0.1);
    const ring = (x: number, y: number) => Math.hypot(x - X, y - 140) - 14; mould(c, r, ring, [X - 14, 126, X + 14, 154], [{ from: 0, to: 2, z: 7, as: 'roll', t: 0.14 }, { from: 2, to: 4, z: 5, as: 'flat', t: 0.02 }]);
    inside(ring, [X - 14, 126, X + 14, 154], (x, y) => { const q = Math.hypot(x - X, y - 140), a = ((Math.atan2(y - 140, x - X) / 6.2832 + 1) * 12) % 1; const bar = Math.abs(a - 0.5) * q * 0.52 < 0.6 || Math.abs(q - 7) < 0.7 || q < 1.5; c.put(x, y, r, bar ? 4 : -1, bar ? 0.06 : -0.36); if (!bar) lights.put(x, y, q < 7 ? hex(bayer(x, y) < 0.5 ? '#a98be0' : '#7c5cc0') : hex(bayer(x, y) < 0.4 ? '#c9713a' : '#5a49a0')); });
    for (let x = 525; x < 606; x += 6) { for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) c.put(x + i, 161 + j, r, 0, -0.34); for (let j = 1; j < 9; j++) for (let i = 1; i < 3; i++) c.put(x + i, 161 + j, r, 4, j < 3 ? 0.14 : 0); }
    for (const y of [158, 172]) turned(c, r, X, y, [[1, 43, 4], [1, 42, 2]], 5, { flat: true, t: 0.16 });
    for (const [x, half, y] of [[X, 11, 196], [534, 7, 204], [596, 7, 204]] as const) {
      const sd = lancet(x, y, half - 3, BASE, 1.2), bx = [x - half, y - half * 2, x + half, BASE] as const;
      inside(sd, bx, (i, j) => c.put(i, j, r, -6, -0.42));
      mould(c, r, sd, bx, [{ from: 0, to: 1.6, z: 2, as: 'roll', t: 0.06 }, { from: 1.6, to: 3.2, z: 4, as: 'roll', t: 0.1 }, { from: 3.2, to: 5, z: 6, as: 'roll', t: 0.16 }]);
      if (x === X) inside(sd, bx, (i, j) => { const v = (j - 182) / 42 + (bayer(Math.round(i), Math.round(j)) - 0.5) * 0.3; if (Math.round(i) > x - half + 5) lights.put(Math.round(i), Math.round(j), EMBERGLASS[Math.max(3, Math.min(7, Math.round(3 + v * 4)))]); });
    }
  });

  // The near rise: hedges, the village that is left, and the wood closing in on it.
  const hillB = hillsAt(323, 215, 8, 60);
  depth(far, 304, 0.1, 30, (c, rand) => {
    for (let x = 0; x < W; x++) { const top = x > 414 && x < 716 ? Math.max(hillB(x), 220) : hillB(x); for (let y = Math.floor(top); y < H + 20; y++) c.put(x, y, WOODS, c.rough(x, y, 11, 3) * 4, (y - top < 2 ? 0.14 : -0.04) - Math.min(0.1, (y - top) * 0.006)); }
    const cottage = (x: number, w: number, h: number, chimney: boolean) => {
      const b = Math.round(hillB(x + w / 2)) + 3, y = b - h;
      box(c, TOWN, x, x + w, y, b, 4, 0.02);
      for (let j = 0; j < h * 0.95; j++) { const e = 2 - j * 0.42; for (let i = x - e; i < x + w + e; i++) c.put(i, y - j, TOWN, 6 + j * 0.3, (j % 3 === 0 ? -0.02 : 0.06) + (j > h * 0.95 - 1.4 ? 0.14 : 0)); }
      if (chimney) box(c, TOWN, x + w - 5, x + w - 2, y - Math.round(h * 0.95) - 4, y, 7, 0.06);
      lit.push([x + 2 + Math.floor(rand() * 3), y + 2, 2, 3, 0.9]); if (w > 12) lit.push([x + w - 5, y + 2, 2, 3, 0.75]);
    };
    for (const [x, w, h, k] of [[30, 13, 8, 1], [47, 10, 7, 0], [62, 16, 9, 1], [92, 11, 7, 0], [348, 12, 8, 1], [364, 16, 10, 1], [386, 10, 7, 0], [764, 14, 9, 1], [782, 11, 7, 0], [798, 17, 9, 1], [826, 12, 8, 1], [844, 10, 6, 0]] as const) cottage(x, w, h, k === 1);
    // The village's own small church.
    { const b = Math.round(hillB(80)) + 3; box(c, TOWN, 78, 87, b - 26, b, 6, 0.04); roofed(c, TOWN, 82.5, b - 26, 6, 18, 7, 0.06); lit.push([82, b - 22, 1, 4, 0.7]); }
    firs(c, WOODS, 112, 330, hillB, 19, rand, 5); firs(c, WOODS, 404, 424, hillB, 14, rand, 5); firs(c, WOODS, 712, 756, hillB, 18, rand, 5); firs(c, WOODS, 864, 984, hillB, 21, rand, 5);
    // Bare ground in front: field walls and a leaning row of crosses.
    for (let k = 0; k < 26; k++) { const x = rand() * W, b = hillB(x) + 8 + rand() * 8, h = 4 + rand() * 4; if (x > 414 && x < 716) continue; for (let j = 0; j < h; j++) c.put(x, b - j, TOWN, 7, 0.1); for (let i = -1; i <= 1; i++) c.put(x + i, b - h + 1.4, TOWN, 7, 0.14); }
  });

  // Mist lying where the depths meet, in long flat bands.
  for (let y = 176; y < BASE; y++) for (let x = 0; x < W; x++) { const n = Math.sin(x * 0.0131 + y * 0.22) + Math.sin(x * 0.0327 - y * 0.34) * 0.7 + Math.sin(x * 0.0065 * 3 + 2); if (n + (bayer(x, y) - 0.5) > 1.2 && far.get(x, y) & 255) far.put(x, y, mix(far.get(x, y), GLOW, 0.24)); }
  for (const [x, y, w, h, warm] of lit) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) lights.put(wrap(x + i), y + j, mix(hex('#a4562c'), hex(j < h * 0.4 ? '#ffce7a' : '#f39a48'), warm));
  const glow = (cx: number, cy: number, R: number, col: Color, a: number) => { for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y) / R; if (d >= 1 || lights.get(wrap(cx + x), cy + y) & 255) continue; const v = (1 - d) ** 2 * a; if (v > 0.04) lights.put(wrap(cx + x), cy + y, withAlpha(col, Math.round(Math.floor(v * 10 + bayer(x + 50, y + 50)) * 14))); } };
  for (const [x, y, w, h, warm] of lit) glow(Math.round(x + w / 2), Math.round(y + h / 2), 5 + Math.round(h * 0.6), hex('#d8783a'), 0.5 * warm);
  glow(565, 214, 30, hex('#e08a40'), 0.8); glow(565, 140, 22, hex('#8a6cd0'), 0.5);
  return { far, lights };
}
