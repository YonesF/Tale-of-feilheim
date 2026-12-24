/** Setting things down and taking them up again (T-176). Every "no" comes with its reason, for the ghost to say. */
import { Cell } from '../../engine/physics.ts';
import type { Item } from '../data/items.ts';
import { objOf, type Obj } from '../data/objects.ts';
import { CELLS, T_AIR, T_EDGE, T_FARM, T_LINE, WALL_KIND, tileOf, wallOf } from '../data/tiles.ts';
import { MATERIALS } from '../data/materials.ts';
import type { Placed, World } from '../world.ts';

/** Stones are in the way, a portcullis is. */
export const inTheWay = (name: string): string => `${name} ${/[^si]s$/.test(name) && !/ (of|that) /.test(name) ? 'are' : 'is'} in the way.`;

export interface Where { readonly me: { x: number; y: number; w: number; h: number } | null; readonly lit: (c: number, r: number) => boolean }
export const holds = (w: World, c: number, r: number): boolean => CELLS[w.get(c, r)] !== Cell.Air || tops(w, c, r);
/** A table or a crate carries what is put on it. */
function tops(w: World, c: number, r: number): boolean {
  const t = w.thing(c, r, 1);
  return !!t && t.r === r && objOf(t.k).top === true;
}
function touches(w: World, c: number, r: number): boolean {
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (w.get(c + x, r + y) !== T_AIR || WALL_KIND[w.back(c + x, r + y)]! >= 2) return true;
  return w.back(c, r) !== 0;
}
export function tileFits(w: World, n: number, c: number, r: number, at: Where): string | null {
  if (!w.inside(c, r) || r < 4) return 'The land ends here.';
  const t = tileOf(n);
  const was = w.get(c, r);
  if (was !== T_AIR && was !== T_LINE) return was === n ? 'It is there already.' : 'Something is there already.';
  if (n === T_LINE && was === T_LINE) return 'It is there already.';
  if (t.cell === Cell.Solid) {
    const o = w.thing(c, r, 1);
    if (o) return inTheWay(objOf(o.k).name);
    const b = at.me;
    if (b && c * 16 < b.x + b.w && c * 16 + 16 > b.x && r * 16 < b.y + b.h && r * 16 + 16 > b.y) return 'You are standing there.';
  }
  if (!touches(w, c, r)) return 'It has to touch something.';
  return null;
}
export function wallFits(w: World, n: number, c: number, r: number): string | null {
  if (!w.inside(c, r) || r < 4) return 'The land ends here.';
  if (w.back(c, r) === n) return 'It is there already.';
  if (CELLS[w.get(c, r)] === Cell.Solid && w.get(c, r) !== T_EDGE && tileOf(w.get(c, r)).wild) return 'There is rock there.';
  if (WALL_KIND[w.back(c, r)]! >= 2) return null;
  let near = w.back(c, r) !== 0 || w.get(c, r) !== T_AIR;
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (w.get(c + x, r + y) !== T_AIR || w.back(c + x, r + y) !== 0) near = true;
  return near ? null : 'It has to touch something.';
}
/** Whether a thing would stand there. (c, r) is its upper left cell. */
export function thingFits(w: World, o: Obj, c: number, r: number, except?: Placed): string | null {
  if (!w.inside(c, r) || !w.inside(c + o.w - 1, r + o.h - 1) || r < 4) return 'The land ends here.';
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    if (CELLS[w.get(c + x, r + y)] === Cell.Solid) return 'There is no room for it.';
    if (w.get(c + x, r + y) !== T_AIR && o.tags.includes('door')) return 'There is no room for it.';
  }
  if (!w.clear(c, r, o.w, o.h, o.layer, except)) {
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const t = w.thing(c + x, r + y, o.layer); if (t && t !== except) return inTheWay(objOf(t.k).name); }
  }
  if (o.id === 'hearth' && [...w.things.values()].some((t) => t.k === 'hearth' && t !== except)) return 'There is only one Hearth.';
  if (o.id === 'counter' && [...w.things.values()].some((t) => t.k === 'counter' && t !== except)) return 'One counter is enough.';
  if (o.machine?.kind === 'water') { let wet = false; for (let x = -1; x <= o.w; x++) for (let y = 0; y < o.h + 1; y++) if (w.wet(c + x, r + y) > 3) wet = true; if (!wet) return 'Its foot must stand in water.'; }
  if (o.machine?.kind === 'wind') { for (let y = 1; y < 40; y++) if (CELLS[w.get(c + 1, r - y)] === Cell.Solid) return 'It needs open sky above it.'; }
  switch (o.on) {
    case 'floor': for (let x = 0; x < o.w; x++) if (!holds(w, c + x, r + o.h)) return 'It needs a floor under it.'; return null;
    case 'ceiling': return CELLS[w.get(c + Math.floor(o.w / 2), r - 1)] !== Cell.Air ? null : 'It hangs from a ceiling.';
    case 'wall': for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (!w.back(c + x, r + y)) return 'It hangs on a wall.'; return null;
    case 'torch': return w.back(c, r) || holds(w, c, r + 1) || w.solid(c - 1, r) || w.solid(c + 1, r) ? null : 'It needs a floor or a wall.';
    case 'soil': { if (w.soil(c, r + o.h)) return null; const pot = w.thing(c, r + o.h, 1); return pot && objOf(pot.k).tags.includes('soil') ? null : 'It needs earth to root in.'; }
    case 'pot': case 'free': return null;
  }
}
/** What a piece is, whatever it is made of: a timber table and a gilded one are both tables. */
const kin = (id: string): string => { const i = id.indexOf('-'); return i > 0 && id.slice(0, i) in MATERIALS ? id.slice(i + 1) : /-(rug|curtain|banner)$/.exec(id)?.[1] ?? ''; };
/** The piece of the same sort that stands exactly there, and would change places with a new one. */
export function twin(w: World, o: Obj, c: number, r: number): Placed | null {
  const t = w.thing(c, r, o.layer);
  if (!t || t.c !== c || t.r !== r || t.k === o.id || !kin(o.id)) return null;
  const was = objOf(t.k);
  return kin(was.id) === kin(o.id) && was.w === o.w && was.h === o.h && was.on === o.on ? t : null;
}
/** Sets the new piece in the old one's place, with all that was in it and whoever sleeps there. What will not fit is given back. */
export function trade(w: World, t: Placed, o: Obj): (Placed['bag'] & object)[number][] {
  const over: (Placed['bag'] & object)[number][] = [];
  w.take(t);
  let bag = t.bag;
  if (o.slots) { const full = (t.bag ?? []).filter(Boolean); over.push(...full.slice(o.slots)); const old = t.bag ?? []; bag = Array.from({ length: o.slots }, (_, i) => (old.length <= o.slots! ? old[i] ?? null : full[i] ?? null)); }
  w.put(o.id, t.c, t.r, { flip: t.flip, ...(t.d ? { d: t.d } : {}), ...(bag ? { bag } : {}) }, t.id);
  return over;
}
/** Whether what stands there would still stand; asked after a floor or a wall has gone. */
export const stands = (w: World, t: Placed): boolean => { const o = objOf(t.k); return o.on === 'free' || thingFits({ ...lift(w), clear: () => true } as unknown as World, { ...o, tags: [], machine: undefined } as unknown as Obj, t.c, t.r, t) === null; };
/** The world's questions without its methods' `this`. */
function lift(w: World): Pick<World, 'inside' | 'get' | 'back' | 'solid' | 'soil' | 'thing' | 'wet' | 'things'> {
  return { inside: (c, r) => w.inside(c, r), get: (c, r) => w.get(c, r), back: (c, r) => w.back(c, r), solid: (c, r) => w.solid(c, r), soil: (c, r) => w.soil(c, r) || w.get(c, r) === T_FARM, thing: (c, r, l) => w.thing(c, r, l), wet: (c, r) => w.wet(c, r), things: w.things };
}
/** Things that lose their hold when a cell changes. */
export function falling(w: World, c: number, r: number): Placed[] {
  const out = new Set<Placed>();
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) for (const layer of [0, 1] as const) { const t = w.thing(c + x, r + y, layer); if (t && !out.has(t) && !stands(w, t)) out.add(t); }
  return [...out];
}
/** Where a thing goes when the pointer is on a cell: its foot under the pointer, its middle to the left. */
export const anchor = (o: Obj, c: number, r: number): { c: number; r: number } => ({ c: c - Math.floor((o.w - 1) / 2), r: o.on === 'ceiling' ? r : r - o.h + 1 });
/** Cells of a drag: a straight line, or with the second key a whole field. */
export function dragCells(fc: number, fr: number, tc: number, tr: number, field: boolean, most = 400): [number, number][] {
  const out: [number, number][] = [];
  if (field) {
    const sx = tc >= fc ? 1 : -1;
    const sy = tr >= fr ? 1 : -1;
    for (let r = fr; r !== tr + sy && out.length < most; r += sy) for (let c = fc; c !== tc + sx && out.length < most; c += sx) out.push([c, r]);
    return out;
  }
  const across = Math.abs(tc - fc) >= Math.abs(tr - fr);
  const n = Math.min(most - 1, across ? Math.abs(tc - fc) : Math.abs(tr - fr));
  for (let k = 0; k <= n; k++) out.push(across ? [fc + Math.sign(tc - fc) * k, fr] : [fc, fr + Math.sign(tr - fr) * k]);
  return out;
}
export const placeable = (it: Item): boolean => it.tile !== undefined || it.wall !== undefined || it.object !== undefined;
/** What comes back when a tile, a wall or a thing is taken down: all of it. */
export const tileDrop = (n: number): string | null => tileOf(n).drop;
export const wallDrop = (n: number): string | null => wallOf(n).drop;
