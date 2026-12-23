/**
 * The props of the realms as they are now carved (T-170): `SCENERY.props` holds a picture for each old sprite name,
 * most of them in several cuts. This picks the cut for the place and the moment and sets it by its feet, exactly where
 * the old one stood; what a prop is and does stays with its entity.
 */
import { SCENERY } from '../../generated/scenery.ts';
import type { ScenerySheets } from './scenery.ts';
import type { EntityDef } from './types.ts';

/** The Wildlands' own trees and stones lie on two sheets of their own, seven lands on the first and six on the other (T-171). */
const LANDS = SCENERY.lands as unknown as ReadonlyArray<{ url: string; at: Readonly<Record<string, readonly number[]>> }>;
const AT: Readonly<Record<string, readonly number[]>> = Object.assign({}, SCENERY.props.at as unknown as Record<string, readonly number[]>, SCENERY.sun.at as unknown as Record<string, readonly number[]>, ...LANDS.map((s) => s.at));
/** The sheet a picture lies on. */
export function sheetOf(sheets: ScenerySheets, key: string): HTMLImageElement {
  if (key in SCENERY.props.at) return sheets.props;
  if (key in SCENERY.sun.at) return sheets.sun;
  return sheets.lands[LANDS.findIndex((s) => key in s.at)];
}
/** Aurelheim's things as they are now carved (T-171): water that falls, cloth that moves, and the rest as it stands. */
export function sunFixture(sprite: string, t: number, phase: number): string | null {
  const key = `${sprite}.${sprite === 'au.fountain' ? Math.floor(t * 6 + phase) % 3 : sprite === 'au.banner' ? Math.floor(t * 2.6 + phase) % 3 : 0}`;
  return key in SCENERY.sun.at ? key : null;
}
/** How many cuts there are of each, counted off the sheet. */
const CUTS = new Map<string, number>();
for (const key of Object.keys(AT)) {
  const m = /^(.*?)\.(\d+)(?:\.\d+)?$/.exec(key);
  if (m) CUTS.set(m[1], Math.max(CUTS.get(m[1]) ?? 0, Number(m[2]) + 1));
}

type Shown = Pick<EntityDef, 'kind' | 'sprite' | 'x' | 'y'> & { phase: number; lit?: boolean; read?: boolean; opened?: boolean; openT?: number; done?: boolean };

/** The leaves of the Wildlands' biomes: ferns, then bushes. */
const LAND: Readonly<Record<string, readonly [string, string]>> = {
  r: ['red', 'red'], f: ['ash', 'ash'], s: ['frost', 'frost'], m: ['green', 'moss'], b: ['ash', 'ash'], c: ['ash', 'char'], t: ['briar', 'briar'],
  h: ['ash', 'ash'], d: ['weed', 'weed'], g: ['red', 'red'], n: ['briar', 'briar'], a: ['red', 'petal'], e: ['ash', 'char'],
};

/** Counts each kind of thing from west to east, so that two standing side by side are cut differently. */
export function takeTurns<E extends Pick<EntityDef, 'sprite' | 'x'>>(things: readonly E[]): WeakMap<E, number> {
  const turns = new WeakMap<E, number>();
  const count = new Map<string, number>();
  for (const e of things.filter((q) => q.sprite).sort((a, b) => a.x - b.x)) {
    const n = count.get(e.sprite!) ?? 0;
    turns.set(e, n);
    count.set(e.sprite!, n + 1);
  }
  return turns;
}

/**
 * Which picture shows this thing now, or null when the sheet has none for it. `t` 0 holds everything still, `land` is
 * the biome it stands in, and `turn` its number among its kind (without one its place decides).
 */
export function fixture(e: Shown, t: number, area: string, land?: string, turn?: number): string | null {
  const f = (fps: number, n: number) => Math.floor(t * fps + e.phase * 3) % n;
  const cut = (n: number) => { if (turn !== undefined) return turn % n; const h = Math.imul(Math.round(e.x / 16) + 11, 0x9e3779b1); return ((h ^ (h >>> 15)) >>> 0) % n; };
  let key: string | null = null;
  switch (e.kind) {
    case 'bonfire': key = `fire.${f(9, 8)}`; break;
    case 'torch': key = `torch.${f(9, 6)}`; break;
    case 'lamp': key = `lamp.${f(8, 6)}`; break;
    case 'chest': key = e.sprite ? null : `chest.${e.opened ? ((e.openT ?? 1) < 0.5 ? 1 : 2) : 0}`; break;
    case 'milestone': key = `prop.milestone.${e.read ? 1 : 0}`; break;
    case 'lectern': key = `prop.lectern.${f(2, 2)}`; break;
    case 'shrine': key = e.sprite && e.sprite !== 'prop.shrine' ? null : `prop.shrine.${e.lit ? 1 + f(9, 4) : 0}`; break;
    case 'urn': key = 'prop.urn.0'; break;
    case 'facade': key = e.sprite ?? null; break;
    default: {
      const s = e.sprite;
      if (!s) return null;
      const n = CUTS.get(s) ?? 0;
      if (s === 'prop.candles') key = `${s}.${cut(n)}.${f(6, 4)}`;
      else if (s === 'prop.mushroom' || s === 'prop.runestone') key = `${s}.${cut(n)}.${f(1.5, 2)}`;
      else if (s === 'prop.tablet') key = `${s}.${f(1.5, 2)}`;
      else if (s === 'prop.door') key = `${s}.${area === 'crypt' ? 0 : 1}`;
      // Under the ground the ferns are green; on it, leaves wear the colour of the land.
      else if (s === 'prop.fern' || s === 'prop.bush') key = `${s}.${(land && LAND[land]?.[s === 'prop.fern' ? 0 : 1]) ?? (area === 'crypt' ? 'green' : 'red')}.${cut(2)}`;
      // Every land grows its own trees, and breaks its own stone.
      else if (land && (s === 'prop.deadtree' || s === 'prop.rock')) key = `${s === 'prop.rock' ? 'rock' : 'tree'}.${land}.${cut(2)}`;
      else key = `${s}.${cut(n)}`;
    }
  }
  return key && AT[key] ? key : null;
}

/** Sets a picture by its feet. */
export function drawFixture(g: CanvasRenderingContext2D, sheet: HTMLImageElement, key: string, x: number, y: number, flip = false): void {
  const [sx, sy, w, h, ax, ay] = AT[key];
  const X = Math.round(x);
  const Y = Math.round(y) - h + ay;
  if (!flip) { g.drawImage(sheet, sx, sy, w, h, X - ax, Y, w, h); return; }
  g.save();
  g.translate(X, 0);
  g.scale(-1, 1);
  g.drawImage(sheet, sx, sy, w, h, -ax, Y, w, h);
  g.restore();
}
/** The dark shapes nearest the eye, along the foot of the view: they pass faster than the ground does. */
export function drawForeground(g: CanvasRenderingContext2D, sheet: HTMLImageElement, w: number, camX: number, y: number): void {
  const p = AT['fore.yard'];
  if (!p) return;
  const off = ((Math.round(camX * 1.36) % p[2]) + p[2]) % p[2];
  for (let x = -off; x < w; x += p[2]) g.drawImage(sheet, p[0], p[1], p[2], p[3], x, Math.round(y), p[2], p[3]);
}
/** A picture's place on the sheet: x, y, w, h, then its foot from the left and the bottom. */
export const picture = (key: string): readonly number[] | undefined => AT[key];
/** How tall a picture stands over its feet. */
export const fixtureHeight = (key: string): number => AT[key][3] - AT[key][5];
