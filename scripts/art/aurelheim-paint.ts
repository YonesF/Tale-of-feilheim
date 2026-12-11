/**
 * Shared painting tools for Aurelheim's sprites (T-049, D-040): the colour ramps, shading helpers lit from the upper
 * right, and the coloured outline `selout()` that edges every part in the darkest shade of its own ramp instead of black.
 */
import { Pixmap, bayer, hex, mix, withAlpha, type Color } from '../lib/pixmap.ts';
import { A } from './aurelheim-palette.ts';

export type Ramp = readonly Color[];

export const STEEL: Ramp = [A.steel0, A.steel1, A.steel2, A.steel3, A.steel4, A.steel5, A.steel6];
export const IVORY: Ramp = [A.ivory0, A.ivory1, A.ivory2, A.ivory3, A.ivory4, A.ivory5];
export const GOLD: Ramp = [A.gold0, A.gold1, A.gold2, A.gold3, A.gold4, A.gold5, A.gold6];
/** The Order's sky-blue cloth (tabards, capes, plumes, the archers' hoods, Aldric's stole). */
export const CLOTH: Ramp = [hex('#203F63'), hex('#2C5884'), hex('#3C74A6'), hex('#5A93C4'), hex('#82B4DC'), hex('#B4D5EE'), hex('#E2F0FA')];
export const SKIN: Ramp = [A.skin0, A.skin1, A.skin2, A.skin3];
export const WOOD: Ramp = [A.wood0, A.wood1, A.wood2, A.wood3, A.wood4];
export const HAIR: Ramp = [hex('#8E8C94'), hex('#B9B7BF'), hex('#DAD8DE'), hex('#F0EFF2'), hex('#FFFFFF')];
export const CRIM: Ramp = [A.crim0, A.crim1, A.crim2, A.crim3, A.crim4, A.crim5];
export const LEAF: Ramp = [A.leaf0, A.leaf1, A.leaf2, A.leaf3, A.leaf4, A.leaf5, A.leaf6];
export const BLOSSOM: Ramp = [A.blossom0, A.blossom1, A.blossom2, A.blossom3, A.blossom4];
export const ROOF: Ramp = [A.roof0, A.roof1, A.roof2, A.roof3];
export const WATER: Ramp = [A.water0, A.water1, A.water2, A.water3, A.water4, A.water5];
export const WHEAT: Ramp = [A.wheat0, A.wheat1, A.wheat2, A.wheat3];
export const LEATHER: Ramp = [hex('#3A2A22'), hex('#56402F'), hex('#755A40'), hex('#957652'), hex('#B69468')];

/** Each colour's outline: the darkest shade of its own ramp. */
const OUTLINE = new Map<Color, Color>();
for (const [r, edge] of [
  [STEEL, mix(A.steel0, A.ink, 0.25)],
  [IVORY, mix(A.ivory0, A.ink, 0.45)],
  [GOLD, mix(A.gold0, A.ink, 0.15)],
  [CLOTH, mix(CLOTH[0], A.ink, 0.25)],
  [SKIN, mix(A.skin0, A.ink, 0.5)],
  [WOOD, A.wood0],
  [HAIR, mix(HAIR[0], A.ink, 0.45)],
  [CRIM, A.crim0],
  [LEATHER, mix(LEATHER[0], A.ink, 0.2)],
  [LEAF, mix(A.leaf0, A.ink, 0.2)],
  [BLOSSOM, mix(A.blossom0, A.ink, 0.35)],
  [ROOF, mix(A.roof0, A.ink, 0.35)],
  [WATER, mix(A.water0, A.ink, 0.2)],
  [WHEAT, mix(A.wheat0, A.wood0, 0.5)],
] as const) for (const c of r as Ramp) OUTLINE.set(c, edge as Color);

/** The outline colour for a painted colour: its ramp's edge shade, or (off every ramp) the colour itself darkened. */
export function outlineOf(c: Color): Color {
  return OUTLINE.get(withAlpha(c, 255)) ?? mix(withAlpha(c, 255), A.ink, 0.6);
}

const lum = (c: Color) => ((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.59 + ((c >>> 8) & 255) * 0.11;

/** The coloured outline: every empty pixel beside the figure takes the outline of the darkest part it touches. */
export function selout(img: Pixmap): void {
  const copy = new Pixmap(img.w, img.h);
  copy.data.set(img.data);
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (copy.get(x, y) & 255) continue;
      let best: Color = 0;
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
        const n = copy.get(x + dx, y + dy);
        if ((n & 255) < 160) continue;
        const o = outlineOf(n);
        if (!best || lum(o) < lum(best)) best = o;
      }
      if (best) img.put(x, y, best);
    }
}

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** A ramp shade for a fractional index: clean bands, dithered only in a narrow seam between two shades. */
export function tone(r: Ramp, v: number, x: number, y: number): Color {
  const f = Math.floor(v);
  const t = v - f;
  const step = t > 0.62 ? 1 : t < 0.38 ? 0 : bayer(x, y) < (t - 0.38) / 0.24 ? 1 : 0;
  return r[clamp(f + step, 0, r.length - 1)];
}

/** A domed ellipse lit from the upper right: helms, pauldrons, heads, gems. */
export function dome(img: Pixmap, cx: number, cy: number, rx: number, ry: number, r: Ramp, lo: number, hi: number): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d);
      const l = clamp((nx * 0.55 - ny * 0.55 + nz * 0.7 + 0.35) / 1.45, 0, 1);
      img.set(x, y, tone(r, lo + (hi - lo) * l, x, y));
    }
}

/** A box shaded like an upright cylinder (torsos, robes, legs of plate): dark at the back, a highlight near the front edge. */
export function cyl(img: Pixmap, x0: number, y0: number, w: number, h: number, r: Ramp, lo: number, hi: number, fall = 0.5): void {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const t = (x - x0 + 0.5) / w;
      const nx = t * 2 - 1;
      const l = clamp(0.5 + nx * 0.45 + Math.sqrt(Math.max(0, 1 - nx * nx)) * 0.25 - (t > 0.88 ? 0.3 : 0) - ((y - y0) / h) * fall * 0.5, 0, 1);
      img.set(x, y, tone(r, lo + (hi - lo) * l, x, y));
    }
}

/** A rounded limb from one point to another, with a lit edge on the sun's side. */
export function limb(img: Pixmap, x0: number, y0: number, x1: number, y1: number, rad: number, r: Ramp, base: number): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    img.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rad, r[clamp(base, 0, r.length - 1)]);
  }
  const hl = r[clamp(base + 1, 0, r.length - 1)];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    img.set(Math.round(x0 + (x1 - x0) * t + rad * 0.5), Math.round(y0 + (y1 - y0) * t - rad * 0.4), hl);
  }
}

export function ellipse(img: Pixmap, cx: number, cy: number, rx: number, ry: number, c: Color): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) img.set(x, y, c);
}

