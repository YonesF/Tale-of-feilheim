/**
 * The four new abilities' effects and icons (T-077, D-058; spec §4): Iron Gyre's steel ring (`fx.gyre`, 4 frames of
 * 60 × 30, and `fx.gyreback`, its dimmed half behind the body for f1–f3, drawn before the wanderer), Lingering
 * Shade's tear and wisps (`fx.shade`, 3 frames of 22 × 26), Kindling Pillar's column of fire (`fx.pillar`, 4 frames
 * of 20 × 56), Warding Bell's dome (`fx.bell`, 3 frames of 40 × 36) and its knell (`fx.knell`, 2 frames of 72 × 16;
 * Ward Riposte's pulse draws it too), the four 12 × 12 ability icons on the class skills' plate (`skill.<id>`) and the
 * slot-2 tab of the tree screen (`tnode.tag.slot2`).
 *
 * Painted by pixelfx's principles (D-039, docs/production/ART_DIRECTION.md, scripts/art/skill-fx.ts as the house
 * style): each class's short ramp with a white-hot core (steel and gold for the Blade, teal for the Wind, flame for
 * the Ember, ward blue for the Bulwark; never #C45A47), soft edges only through the 4 × 4 Bayer dither, `put` and no
 * blended smears or anti-aliasing. Directional frames face right (the renderer mirrors them); ground effects stand on
 * their bottom row; the bell's dome is symmetric, so it never flips. Each act reads as wind-up, release, freeze and recovery:
 * the gyre's glint, ring and thinning band; the pillar's marker, eruption, full burn and collapse; the bell's rise,
 * hold and toll flash. Lights are added by the light pass at runtime, never painted in.
 *
 * The frames are packed after the skill tree's (T-076) below every other frame, so none moves; they are their own
 * sheet in code with their own count pin (tests/abilities.test.ts), so the other sheets' pins stay as they are.
 */
import { bayer, Pixmap, type Color } from '../lib/pixmap.ts';
import { P, RAMPS } from './palette.ts';
import { icon } from './skill-fx.ts';
import { tag } from './tree-fx.ts';

const TEAL = RAMPS.wind;
const WARD = RAMPS.bulwark;

// ── Iron Gyre ──────────────────────────────────────────────────────────────
export const GYRE_W = 60;
export const GYRE_H = 30;
/** The ring's centre in the frame, in pixel-edge coordinates: the body's centre (px). */
const GC = { x: GYRE_W / 2, y: GYRE_H / 2 } as const;
/** The ring's outer radii (px): rx 28, ry 12, as the spec draws it. */
const GR = { rx: 28, ry: 12 } as const;

/**
 * The ring's band: the pixels between the outer ellipse and one `thick` px inside it, with their angle θ round the
 * ellipse (0 to the right, π/2 in front, below the body; −π/2 behind, above it).
 */
function band(thick: number, each: (x: number, y: number, theta: number, edge: number) => void): void {
  for (let y = 0; y < GYRE_H; y++)
    for (let x = 0; x < GYRE_W; x++) {
      const dx = x + 0.5 - GC.x;
      const dy = y + 0.5 - GC.y;
      const outer = (dx / GR.rx) ** 2 + (dy / GR.ry) ** 2;
      const inner = (dx / (GR.rx - thick)) ** 2 + (dy / (GR.ry - thick)) ** 2;
      if (outer > 1 || inner < 1) continue;
      // How far out in the band the pixel is (0 inner, 1 outer edge).
      const edge = Math.min(1, Math.max(0, (Math.sqrt(inner) - 1) / Math.max(0.01, Math.sqrt(inner) - Math.sqrt(outer))));
      each(x, y, Math.atan2(dy / GR.ry, dx / GR.rx), edge);
    }
}

/** The steel's colour by how far behind the leading edge a pixel sits (0 at the edge, 1 a full turn behind). */
function steel(behind: number, edge: number): Color {
  if (behind < 0.07) return P.par4;
  if (behind < 0.22) return edge > 0.5 ? P.par4 : P.steel6;
  if (behind < 0.5) return P.gold4;
  return P.gold3;
}

/** The half of the ring behind the body (θ < 0), dimmed: gold3 and gold1 through a 50 % Bayer, drawn before the wanderer. */
function backHalf(x: number, y: number): Color {
  return bayer(x, y) >= 0.5 ? P.gold3 : P.gold1;
}

/** f0, the wind-up: a five-pixel gold4 glint low behind the hero, and a dotted one-pixel steel6 quarter of the ring. */
function gyre0(): Pixmap {
  const img = new Pixmap(GYRE_W, GYRE_H);
  const gx = 14;
  const gy = 21;
  // The quarter behind and in front (θ from π/2 to π), a dot every 2 px of arc, clear of the glint.
  let run = 2;
  let last = '';
  for (let th = Math.PI / 2; th <= Math.PI; th += 0.002) {
    run += 0.002 * Math.hypot((GR.rx - 0.5) * Math.sin(th), (GR.ry - 0.5) * Math.cos(th));
    const x = Math.floor(GC.x + (GR.rx - 0.5) * Math.cos(th));
    const y = Math.floor(GC.y + (GR.ry - 0.5) * Math.sin(th));
    if (run < 2 || `${x},${y}` === last) continue;
    const nearGlint = (Math.abs(x - gx) <= 1 && Math.abs(y - gy) <= 3) || (Math.abs(y - gy) <= 1 && Math.abs(x - gx) <= 3);
    if (nearGlint) continue;
    img.put(x, y, P.steel6);
    last = `${x},${y}`;
    run = 0;
  }
  for (let i = -2; i <= 2; i++) {
    img.put(gx + i, gy, i === 0 ? P.par4 : P.gold4);
    img.put(gx, gy + i, i === 0 ? P.par4 : P.gold4);
  }
  return img;
}

/** f1, the release: the front half of the band, 3 px, its leading edge white at front-right; `back` the dim half behind. */
function gyre1(back: boolean): Pixmap {
  const img = new Pixmap(GYRE_W, GYRE_H);
  const lead = 0.25;
  band(3, (x, y, th, edge) => {
    if (th >= 0 && !back) {
      // The front half sweeps from the left round to the leading edge at front-right.
      if (th < lead - 0.12) return;
      const behind = Math.max(0, (th - lead) / (Math.PI - lead));
      img.put(x, y, steel(behind * 0.9, edge));
    } else if (th < 0 && back && bayer(x, y) >= 0.5) img.put(x, y, edge > 0.6 ? P.gold3 : P.gold1);
  });
  return img;
}

/**
 * f2, the full ring: a 4-px band, its white head in front again a turn on from f1, the steel6 and gold4 trailing it
 * round to the left and into the half behind the body; that half (`back`) is dimmed and drawn before the wanderer, so the ring
 * passes behind the head and in front of the legs. Three gold3 sparks stand just off its rim.
 */
function gyre2(back: boolean): Pixmap {
  const img = new Pixmap(GYRE_W, GYRE_H);
  const lead = 1.2;
  band(4, (x, y, th, edge) => {
    if (th < 0) {
      if (back) img.put(x, y, backHalf(x, y));
      return;
    }
    if (back) return;
    let behind = (th - lead) / (Math.PI * 2);
    behind -= Math.floor(behind);
    // A shorter white head than f1's, so the steel and gold4 trail reads in front.
    img.put(x, y, steel(behind * 1.5, edge));
  });
  // Rim sparks: single gold3 pixels clear of the band, one behind (back), two in front.
  const sparks: ReadonlyArray<readonly [number, number]> = back ? [[46, 3]] : [[54, 24], [8, 25]];
  for (const [x, y] of sparks) img.put(x, y, P.gold3);
  return img;
}

/** f3, the recovery: the band thinned to 2 px and dissolving through the dither, gold3 in front, dimmer behind. */
function gyre3(back: boolean): Pixmap {
  const img = new Pixmap(GYRE_W, GYRE_H);
  band(2, (x, y, th, edge) => {
    if (bayer(x, y) < 0.55 || th < 0 !== back) return;
    img.put(x, y, back ? (edge > 0.5 ? P.gold3 : P.gold1) : P.gold3);
  });
  return img;
}

/** The ring in front of the body, f0–f3 (`fx.gyre.<f>`). */
export function gyreFrames(): Pixmap[] {
  return [gyre0(), gyre1(false), gyre2(false), gyre3(false)];
}

/** The half behind the body for f1–f3 (`fx.gyreback.<f>`; f0 has none), drawn before the wanderer. */
export function gyreBackFrames(): Pixmap[] {
  return [gyre1(true), gyre2(true), gyre3(true)];
}

// ── Lingering Shade ────────────────────────────────────────────────────────
export const SHADE_W = 22;
export const SHADE_H = 26;

/**
 * f0, the arrival: a tear, a 2-px #e6fbf5 core column 26 px tall with #b8ece0 and #8fd6c8 flanks dithered outward; its
 * three end rows narrow to 2 px and cool, so the white stays in the middle.
 */
function shade0(): Pixmap {
  const img = new Pixmap(SHADE_W, SHADE_H);
  const cx = SHADE_W / 2;
  for (let y = 0; y < SHADE_H; y++) {
    const end = Math.min(y, SHADE_H - 1 - y);
    if (end < 3) {
      // The pointed ends: #8fd6c8, then #b8ece0, then the core flanked by #8fd6c8.
      const c = end === 0 ? TEAL[2] : end === 1 ? TEAL[1] : TEAL[0];
      img.put(cx - 1, y, c);
      img.put(cx, y, c);
      if (end === 2) {
        img.put(cx - 2, y, TEAL[2]);
        img.put(cx + 1, y, TEAL[2]);
      }
      continue;
    }
    // Widest a little below the middle.
    const hw = 1 + 4.2 * Math.sin((Math.PI * (y + 0.5)) / SHADE_H) ** 1.4;
    for (let x = 0; x < SHADE_W; x++) {
      const d = Math.abs(x + 0.5 - cx);
      if (d > hw || d > 3.2) continue;
      if (d <= 1) img.put(x, y, TEAL[0]);
      else if (d <= 2) img.put(x, y, TEAL[1]);
      else if (bayer(x, y) < 0.7) img.put(x, y, TEAL[2]);
    }
  }
  return img;
}

/**
 * f1 and f2, while it lives: four wisps rising off a 20-px #4f9e94 foot line, two on each flank of the body so they show
 * beside it. In f2 each wisp but its two root pixels sits 1 px higher (the root stretched to meet it), and its top third thins through the dither.
 */
function shadeWisps(up: number, sparse: number): Pixmap {
  const img = new Pixmap(SHADE_W, SHADE_H);
  img.hline(1, 20, SHADE_H - 1, TEAL[3]);
  // [root x, height, phase, sway direction]
  const wisps: Array<[number, number, number, number]> = [
    [1, 9, 0, 1],
    [3, 14, 1.6, -1],
    [18, 13, 0.8, 1],
    [20, 8, 2.4, -1],
  ];
  for (const [x0, h, ph, sway] of wisps)
    for (let i = 1; i <= h; i++) {
      const y = SHADE_H - 1 - i - (i >= 3 ? up : 0);
      if (y < 0) continue;
      const x = Math.min(SHADE_W - 1, Math.max(0, x0 + Math.round(Math.sin(i * 0.5 + ph) * 0.9 * sway)));
      const k = i / h;
      if (sparse > 0 && k > 2 / 3 && bayer(x, y) < sparse) continue;
      const c = k > 0.85 ? TEAL[0] : k > 0.55 ? TEAL[1] : k > 0.25 ? TEAL[2] : TEAL[3];
      img.put(x, y, c);
      // Lifted, the root stretches a pixel to meet the rest.
      if (i === 2 && up > 0) img.put(x, y - 1, c);
    }
  return img;
}

export function shadeFrames(): Pixmap[] {
  return [shade0(), shadeWisps(0, 0), shadeWisps(1, 0.3)];
}

// ── Kindling Pillar ────────────────────────────────────────────────────────
export const PILLAR_W = 20;
export const PILLAR_H = 56;
const PCX = 9.5;

/** The flame's ramp from its heart out to its rim. */
const FLAME_RAMP = [P.fire6, P.fire5, P.fire4, P.fire3] as const;

/**
 * A column of fire `w` px wide: a 2-px fire6 core, fire5 then fire4 bands outward and a fire3 rim on every row. Each
 * side wavers a pixel on its own phase (the right a 0.7π behind the left), and `phase` moves the waver up from frame to
 * frame, so it reads as flame and not beads. The tip (`tipRows`) narrows and cools: no fire6 in it or the 6 rows under
 * it, its core fire4 and fire3 near the top, and its top thinned to fire2 through the dither.
 */
function column(img: Pixmap, w: number, tipRows: number, phase = 0): void {
  for (let y = 0; y < PILLAR_H; y++) {
    const taper = y < tipRows ? (y + 1) / (tipRows + 1) : 1;
    const wave = y >= tipRows ? 0.8 : 0;
    const left = (w / 2) * taper + Math.sin(y * 0.6 + phase) * wave;
    const right = (w / 2) * taper + Math.sin(y * 0.6 + phase + 0.7 * Math.PI) * wave;
    // How far the ramp is cooled here: 2 steps at the top of the tip, 1 below it, none from 6 rows under the tip.
    const cool = y < tipRows / 2 ? 2 : y < tipRows + 6 ? 1 : 0;
    const row: number[] = [];
    for (let x = 0; x < PILLAR_W; x++) {
      const off = x + 0.5 - PCX - 0.5;
      if (off < -left || off > right) continue;
      row.push(x);
    }
    if (!row.length) continue;
    const xl = row[0];
    const xr = row[row.length - 1];
    for (const x of row) {
      const d = Math.abs(x + 0.5 - PCX - 0.5);
      const half = Math.max(1, x < PCX + 0.5 ? left : right);
      const k = d / half;
      let c: Color;
      if (x === xl || x === xr) c = P.fire3;
      else c = FLAME_RAMP[Math.min(3, (d <= 1 ? 0 : k < 0.6 ? 1 : 2) + cool)];
      // The top of the tip thins: where the dither passes, its rim cools to fire2.
      if (y < tipRows / 2 && (x === xl || x === xr) && bayer(x, y) > taper + 0.25) c = P.fire2;
      img.put(x, y, c);
    }
  }
}

/** f0, the wind-up's target marker: only the bottom 6 rows, a fire3–fire5 spark row with a 2-px fire6 centre. */
function pillar0(): Pixmap {
  const img = new Pixmap(PILLAR_W, PILLAR_H);
  for (let y = PILLAR_H - 6; y < PILLAR_H; y++) {
    const row = PILLAR_H - 1 - y;
    const half = 8 - row * 1.2;
    for (let x = 0; x < PILLAR_W; x++) {
      const d = Math.abs(x + 0.5 - PCX - 0.5);
      if (d > half) continue;
      if (d <= 1 && row <= 3) img.put(x, y, P.fire6);
      else if (row === 0) img.put(x, y, d < 4 ? P.fire5 : P.fire4);
      else if (bayer(x, y) < 0.45 - row * 0.05) img.put(x, y, d < 3 ? P.fire4 : P.fire3);
    }
  }
  return img;
}

/** f1, the eruption: a 10-px column at full height, a tapered tip and an 18-px flare at its base. */
function pillar1(): Pixmap {
  const img = new Pixmap(PILLAR_W, PILLAR_H);
  column(img, 10, 12, 0);
  // The base flare: the bottom four rows spread to 18 px outside the column, fire3, its rim fire2 broken by the
  // dither (whole on the ground row, so it stands on it).
  for (let y = PILLAR_H - 4; y < PILLAR_H; y++) {
    const half = 5 + (y - (PILLAR_H - 5)) * 1;
    for (let x = 1; x < PILLAR_W - 1; x++) {
      const d = Math.abs(x + 0.5 - PCX - 0.5);
      if (d > half || img.get(x, y)) continue;
      if (d > half - 1.5) {
        if (y === PILLAR_H - 1 || bayer(x, y) >= 0.5) img.put(x, y, P.fire2);
      } else img.put(x, y, P.fire3);
    }
  }
  return img;
}

/**
 * f2, at full burn: a 12-px column with three tongues licking up and out of its sides, each leaning out from the rim
 * a pixel every two rows, its body fire3 (the rim's own colour, so the ramp never inverts) and its tip fire2 through the
 * dither, painted only where the column is not.
 */
function pillar2(): Pixmap {
  const img = new Pixmap(PILLAR_W, PILLAR_H);
  column(img, 12, 9, 2.1);
  const tongues: Array<[number, number, number]> = [
    // [side, root row, length]
    [-1, 25, 7],
    [1, 36, 7],
    [-1, 47, 6],
  ];
  for (const [side, root, len] of tongues)
    for (let i = 0; i < len; i++) {
      const y = root - i;
      // The column's rim on that side, on this row: the tongue leans out from it a pixel every two rows.
      let rim = side < 0 ? 0 : PILLAR_W - 1;
      while (rim >= 0 && rim < PILLAR_W && !img.get(rim, y)) rim -= side;
      const x = Math.min(PILLAR_W - 2, Math.max(1, rim + side * (1 + Math.floor(i / 2))));
      if (img.get(x, y)) continue;
      if (i === len - 1) {
        if (bayer(x, y) < 0.6) img.put(x, y, P.fire2);
      } else img.put(x, y, P.fire3);
      // Joined to the rim: the pixels between are the tongue's body too.
      for (let gx = rim + side; gx !== x; gx += side) if (!img.get(gx, y)) img.put(gx, y, P.fire3);
    }
  return img;
}

/**
 * f3, the collapse: the column cut down to its lower half, its top rows narrowing and dissolving through the dither
 * (fewer kept the higher), with a few small fire1 and fire0 smoke puffs rising off it.
 */
function pillar3(): Pixmap {
  const img = new Pixmap(PILLAR_W, PILLAR_H);
  column(img, 12, 6, 4.2);
  const from = 20;
  const to = 29;
  for (let y = 0; y < to; y++)
    for (let x = 0; x < PILLAR_W; x++) {
      if (y < from) img.put(x, y, 0);
      else {
        // Narrowing and thinning towards the top, so what is left reads as a dying flame.
        const k = (y - from) / (to - from);
        if (Math.abs(x + 0.5 - PCX - 0.5) > 1.5 + k * 5 || bayer(x, y) >= 0.3 + k * 0.55) img.put(x, y, 0);
      }
    }
  // Smoke: small puffs (2 × 1, 1 × 2) over what is left.
  const puffs: Array<[number, number, number, number, Color]> = [
    [7, 18, 2, 1, P.fire1],
    [12, 16, 1, 2, P.fire1],
    [9, 13, 1, 1, P.fire0],
    [5, 15, 1, 1, P.fire0],
  ];
  for (const [x, y, w, h, c] of puffs) img.rect(x, y, w, h, c);
  return img;
}

export function pillarFrames(): Pixmap[] {
  return [pillar0(), pillar1(), pillar2(), pillar3()];
}

// ── Warding Bell and its knell ─────────────────────────────────────────────
export const BELL_W = 40;
export const BELL_H = 36;

/** Paints the left half of a symmetric frame and mirrors it, so the bell never needs to flip. */
function mirrored(w: number, h: number, paint: (img: Pixmap) => void): Pixmap {
  const img = new Pixmap(w, h);
  paint(img);
  for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) img.put(w - 1 - x, y, img.get(x, y));
  return img;
}

/**
 * The dome: a half-ellipse standing on the bottom row (rx 19, ry 34), its band `thick` px. `each` gets the pixel, how
 * far up the dome it is (0 at the ground, 1 at the apex) and how far out in the band (0 inner, 1 outer).
 */
function dome(thick: number, each: (x: number, y: number, up: number, edge: number) => void): void {
  const cx = BELL_W / 2;
  const base = BELL_H;
  for (let y = 0; y < BELL_H; y++)
    for (let x = 0; x < BELL_W / 2; x++) {
      const dx = (x + 0.5 - cx) / 19.5;
      const dy = (y + 0.5 - base) / 34.5;
      const o = dx * dx + dy * dy;
      const ix = (x + 0.5 - cx) / (19.5 - thick);
      const iy = (y + 0.5 - base) / (34.5 - thick);
      const i = ix * ix + iy * iy;
      if (o > 1 || i < 1) continue;
      each(x, y, 1 - (y + 0.5) / base, Math.min(1, (Math.sqrt(i) - 1) / Math.max(0.01, Math.sqrt(i) - Math.sqrt(o))));
    }
}

/**
 * The pane inside the dome, painted after the dome is mirrored, across its full width (so the dither has no seam down
 * the middle): `density` of the Bayer in `c`, under the outer arc, never within a pixel of the band.
 */
function pane(img: Pixmap, c: Color, density: number): void {
  for (let y = 0; y < BELL_H; y++)
    for (let x = 0; x < BELL_W; x++) {
      const dx = (x + 0.5 - BELL_W / 2) / 19.5;
      const dy = (y + 0.5 - BELL_H) / 34.5;
      if (dx * dx + dy * dy > 1 || bayer(x, y) >= density) continue;
      let near = false;
      for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (img.get(x + i, y + j)) near = true;
      if (!near) img.put(x, y, c);
    }
}

/** f0, rising: the lower half of the dome's arc in 1-px #9cc4ec, and an #e8f3ff apex where it will close. */
function bell0(): Pixmap {
  return mirrored(BELL_W, BELL_H, (img) => {
    dome(1.2, (x, y, up) => {
      if (up < 0.5) img.put(x, y, WARD[1]);
    });
    // The apex on the dome's own top row (y 2 in f1 and f2), so it does not jump as the dome closes.
    img.put(19, 2, WARD[0]);
    img.put(19, 3, WARD[1]);
  });
}

/** f1, the hold: the full dome, a 2-px band (#e8f3ff outer, #9cc4ec inner) over a 12% Bayer pane of #5b8fc9. */
function bell1(): Pixmap {
  const img = mirrored(BELL_W, BELL_H, (m) => dome(2, (x, y, _up, edge) => m.put(x, y, edge > 0.5 ? WARD[0] : WARD[1])));
  pane(img, WARD[2], 0.12);
  return img;
}

/** f2, a toll: a 3-px band all #e8f3ff, a brighter pane and four rivet sparks round it, each 2 px clear of the band. */
function bell2(): Pixmap {
  const img = mirrored(BELL_W, BELL_H, (m) => {
    dome(3, (x, y) => m.put(x, y, WARD[0]));
    // Two rivets a side (mirrored to four): a white core and four ward-blue points.
    for (const [x, y] of [[2, 11], [9, 3]] as const) {
      m.put(x, y, WARD[0]);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (!m.get(x + dx, y + dy)) m.put(x + dx, y + dy, WARD[1]);
    }
  });
  pane(img, WARD[1], 0.12);
  return img;
}

export function bellFrames(): Pixmap[] {
  return [bell0(), bell1(), bell2()];
}

export const KNELL_W = 72;
export const KNELL_H = 16;

/**
 * f0: a line along the ground, 3 rows thick at the centre (#e8f3ff, its top row #9cc4ec), thinning outward to one row
 * of #9cc4ec, its last 6 px at each end dissolving through the dither.
 */
function knell0(): Pixmap {
  return mirrored(KNELL_W, KNELL_H, (img) => {
    for (let x = 0; x < KNELL_W / 2; x++) {
      const k = x / (KNELL_W / 2);
      const rows = k > 0.66 ? 3 : k > 0.25 ? 2 : 1;
      // The ends fade: the share kept falls from 1 to 0.25 over the outermost 6 px.
      if (x < 6 && bayer(x, KNELL_H - 1) >= 0.25 + (x / 6) * 0.75) continue;
      for (let r = 0; r < rows; r++) img.put(x, KNELL_H - 1 - r, rows === 1 || r === rows - 1 ? WARD[1] : WARD[0]);
    }
  });
}

/** f1: two crescents rolling outward, #9cc4ec at their front and #5b8fc9 behind, dissolving where the Bayer is past 0.5. */
function knell1(): Pixmap {
  return mirrored(KNELL_W, KNELL_H, (img) => {
    // The left crescent: an arc bulging left, its front edge at x 0 halfway up, standing on the ground row.
    for (let y = 0; y < KNELL_H; y++) {
      const t = (KNELL_H - 1 - y) / (KNELL_H - 1);
      const front = Math.round(Math.pow(Math.abs(t - 0.45) / 0.55, 2) * 9);
      for (let w = 0; w < 4; w++) {
        const x = front + w;
        if (w > 0 && bayer(x, y) > 0.5 + (w === 1 ? 0.3 : 0)) continue;
        img.put(x, y, w === 0 ? WARD[1] : WARD[2]);
      }
    }
  });
}

export function knellFrames(): Pixmap[] {
  return [knell0(), knell1()];
}

// ── Icons ──────────────────────────────────────────────────────────────────
function abilityIcons(): Record<string, Pixmap> {
  return {
    // An upright sword through a closed gold ring: the ring's far arc behind the blade, its near arc in front.
    'iron-gyre': icon((img) => {
      const ring = (front: boolean) => {
        for (let t = 0; t < Math.PI * 2; t += 0.02) {
          const x = Math.round(5 + 4 * Math.cos(t));
          const y = Math.round(6 + 2 * Math.sin(t));
          if (y > 6 !== front || (front && y === 6)) continue;
          img.put(x, y, front ? (x > 6 ? P.par4 : P.gold4) : P.gold3);
        }
      };
      ring(false);
      for (let y = 1; y < 10; y++) img.put(5, y, y === 1 ? P.par4 : P.steel6);
      img.put(5, 10, P.gold2);
      ring(true);
    }),
    // Two teal figures: the shade a step behind and above, you in front.
    'lingering-shade': icon((img) => {
      const fig = (ox: number, oy: number, body: Color, head: Color, rim?: Color) => {
        img.ascii(['.hh.', '.hh.', '....', 'bbbb', 'bbbb', '.bb.', '.bb.', '.bb.'], { h: head, b: body }, ox, oy);
        if (rim) for (const y of [3, 4]) img.put(ox + 3, oy + y, rim);
      };
      fig(5, 1, TEAL[3], TEAL[2], TEAL[2]);
      fig(2, 2, TEAL[1], TEAL[0]);
    }),
    // A pillar of flame: uneven tongues at the top, a white-hot heart lower down, a flared foot.
    'kindling-pillar': icon((img) => {
      const rows = ['....3.....', '...34...3.', '...44..43.', '..345543..', '..345543..', '.34566543.', '.34566543.', '.34566543.', '.34566543.', '3345555433'];
      img.ascii(rows, { '3': P.fire3, '4': P.fire4, '5': P.fire5, '6': P.fire6 }, 1, 1);
    }),
    // A bell on a shield: its crown, body and lip clear of the shield's rim, its clapper below.
    'warding-bell': icon((img) => {
      const rows = ['wwwwwwwwww', 'wbbbbbbbbw', 'wbbbSSbbbw', 'wbbsSSsbbw', 'wbbsSSsbbw', 'wbbsSSsbbw', 'wbssssssbw', '.wbbccbbw.', '..wbbbbw..', '...wwww...'];
      img.ascii(rows, { w: P.steel5, b: WARD[3], s: WARD[1], S: WARD[0], c: WARD[2] }, 1, 1);
    }),
  };
}

/** Every frame, named as the game looks them up. */
export function abilityFxSprites(): Array<{ name: string; img: Pixmap }> {
  const out: Array<{ name: string; img: Pixmap }> = [];
  const add = (prefix: string, frames: Pixmap[]) => frames.forEach((img, i) => out.push({ name: `${prefix}.${i}`, img }));
  add('fx.gyre', gyreFrames());
  add('fx.shade', shadeFrames());
  add('fx.pillar', pillarFrames());
  add('fx.bell', bellFrames());
  add('fx.knell', knellFrames());
  for (const [id, img] of Object.entries(abilityIcons())) out.push({ name: `skill.${id}`, img });
  out.push({ name: 'tnode.tag.slot2', img: tag('2', P.gold4) });
  // The gyre's half behind the body (f1–f3), last so the frames above keep their places.
  gyreBackFrames().forEach((img, i) => out.push({ name: `fx.gyreback.${i + 1}`, img }));
  return out;
}
