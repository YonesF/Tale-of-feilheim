/** Reads rooms (T-176): where one is closed, what it is, how good, and what it does for the homestead. */
import { Cell } from '../../engine/physics.ts';
import { GRADES, ROOMS, type RoomKind } from '../data/rooms.ts';
import { MATERIALS, type MaterialId } from '../data/materials.ts';
import { objOf } from '../data/objects.ts';
import { CELLS, GLOW, LADDER, WALL_KIND } from '../data/tiles.ts';
import type { Folk, Room } from '../state.ts';
import type { World } from '../world.ts';

const MOST = 520;
/** Shuts a room: rock, block, a walkway, a door, or a ladder where it passes through a floor. */
function shuts(w: World, c: number, r: number): boolean {
  const t = w.get(c, r);
  if (CELLS[t] !== Cell.Air) return true;
  if (w.thing(c, r, 1) && objOf(w.thing(c, r, 1)!.k).tags.includes('door')) return true;
  return LADDER[t] === 1 && CELLS[w.get(c - 1, r)] !== Cell.Air && CELLS[w.get(c + 1, r)] !== Cell.Air;
}
/** The closed space a cell lies in, or what is wrong with it. */
export function spaceAt(w: World, c: number, r: number): { cells: number[] } | { wrong: string } {
  if (shuts(w, c, r)) return { wrong: 'This is not inside a room.' };
  const seen = new Set<number>([r * w.cols + c]);
  const queue = [r * w.cols + c];
  let bare = false;
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % w.cols;
    const y = (i - x) / w.cols;
    if (WALL_KIND[w.wall[i]!]! < 2) bare = true;
    if (bare) return { wrong: 'It has no wall behind it somewhere.' };
    if (seen.size > MOST) return { wrong: 'It is open somewhere, or too large to be one room.' };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const j = (y + dy) * w.cols + x + dx;
      if (!w.inside(x + dx, y + dy)) return { wrong: 'It is open at the edge.' };
      if (seen.has(j) || shuts(w, x + dx, y + dy)) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return { cells: [...seen] };
}
/** Counts what a kind asks for: an id, or a tag. */
const has = (things: readonly string[], want: string): number => things.reduce((n, k) => n + (k === want || objOf(k).tags.includes(want) || objOf(k).station === want ? 1 : 0), 0);
export function judge(things: readonly string[]): { kind: RoomKind | null; near: string | null } {
  let best: RoomKind | null = null;
  let score = 0;
  let near: string | null = null;
  let close = 0;
  for (const k of ROOMS) {
    let got = 0;
    let all = 0;
    const lack: string[] = [];
    for (const [tag, n] of k.needs) { const h = Math.min(n, has(things, tag)); got += h; all += n; if (h < n) lack.push(`${n - h} × ${TAG_NAMES[tag] ?? tag}`); }
    if (got === all) { if (all > score) { best = k; score = all; } } else if (got / all > close && got > 0) { close = got / all; near = `${k.name}: needs ${lack.join(', ')}`; }
  }
  return { kind: best, near };
}
/** What the tags are called to those who build. */
export const TAG_NAMES: Readonly<Record<string, string>> = Object.freeze({
  cookfire: 'cookfire', table: 'table', kitchen: 'kitchen things (sink, pots, herbs, shelf, barrel)', furnace: 'furnace', forge: 'anvil', workbench: 'workbench', store: 'chest or crate', books: 'bookcase, desk or globe', seat: 'seat',
  counter: 'stall counter', shelf: 'trader’s shelf', alembic: 'alembic', brew: 'still or hanging herbs', loom: 'loom', cloth: 'curtain or banner', jeweller: 'lapidary wheel', fine: 'fine thing (painting, bust, mirror, vase)', engine: 'machine', soil: 'planter box',
  light: 'lamp', bath: 'bath or washstand', memory: 'keepsake table', dead: 'urn or skull', telescope: 'telescope', music: 'instrument', guard: 'arms rack, statue, bell or ward', bed: 'bed', barrel: 'barrel', plant: 'potted plant', work: 'workbench or furnace',
});
export function readRoom(w: World, c: number, r: number): Room | string {
  const space = spaceAt(w, c, r);
  if ('wrong' in space) return space.wrong;
  const { cells } = space;
  if (cells.length < 16) return 'It is too small: sixteen open cells at least.';
  const ids = new Set<number>();
  let door = false;
  let light = false;
  let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
  for (const i of cells) {
    const x = i % w.cols;
    const y = (i - x) / w.cols;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (const layer of [0, 1] as const) { const t = w.thing(x, y, layer); if (t) ids.add(t.id); }
    if (WALL_KIND[w.wall[i]!] === 3) light = true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const t = w.thing(x + dx, y + dy, 1);
      if (t && objOf(t.k).tags.includes('door')) door = true;
      const n = w.get(x + dx, y + dy);
      if (LADDER[n] || CELLS[n] === Cell.OneWay) door = true;
      if (GLOW[n]! > 5) light = true;
    }
  }
  const things = [...ids].map((id) => w.things.get(id)!).filter(Boolean);
  if (things.some((t) => objOf(t.k).light && !t.d?.out)) light = true;
  if (!door) return 'It has no door.';
  if (!light) return 'It has no light and no window.';
  const kinds = things.map((t) => t.k);
  const { kind, near } = judge(kinds);
  // A thing of a kind counts once in full, and once more for half.
  const seen = new Map<string, number>();
  let comfort = 0;
  const mats = new Map<string, number>();
  for (const t of things) {
    const o = objOf(t.k);
    const key = o.kind ?? o.id;
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    comfort += n === 0 ? o.comfort ?? 0 : n === 1 ? (o.comfort ?? 0) / 2 : 0;
    if (o.mat) mats.set(o.mat, (mats.get(o.mat) ?? 0) + 1);
  }
  if (cells.length > 60) comfort += 1;
  comfort = Math.floor(comfort);
  const only = mats.size === 1 && [...mats.values()][0]! >= 4 ? [...mats.keys()][0]! : null;
  const grade = comfort >= GRADES[2]! ? 2 : comfort >= GRADES[1]! ? 1 : 0;
  return { kind: kind?.id ?? null, grade, comfort, cells, c: x0, r: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, nature: only, things: [...ids], lacks: near };
}
/** Every room of the homestead: looked for from its doors, beds, lamps and stations outward. */
export function readRooms(w: World, inLight: (c: number, r: number) => boolean): Room[] {
  const rooms: Room[] = [];
  const known = new Set<number>();
  for (const t of w.things.values()) {
    const o = objOf(t.k);
    if (o.cat === 'wild' || !inLight(t.c, t.r)) continue;
    const spots: [number, number][] = o.tags.includes('door') ? [[t.c - 1, t.r + o.h - 1], [t.c + 1, t.r + o.h - 1]] : [[t.c, t.r + o.h - 1]];
    for (const [c, r] of spots) {
      if (!w.inside(c, r) || known.has(r * w.cols + c) || WALL_KIND[w.back(c, r)]! < 2) continue;
      const room = readRoom(w, c, r);
      if (typeof room === 'string') { known.add(r * w.cols + c); continue; }
      for (const i of room.cells) known.add(i);
      rooms.push(room);
    }
  }
  return rooms;
}
/** What all rooms together do: the best of each kind counts, and a second one of it for a third. */
export function powers(rooms: readonly Room[]): Record<string, number> {
  const all: Record<string, number> = {};
  const list = new Map<string, number[]>();
  for (const q of rooms) if (q.kind) { const k = ROOMS.find((r) => r.id === q.kind)!; (list.get(k.power) ?? list.set(k.power, []).get(k.power)!).push(k.by[q.grade]!); }
  for (const [power, by] of list) { by.sort((a, b) => b - a); all[power] = by[0]! + (by[1] ?? 0) / 3; }
  for (const q of rooms) if (q.nature) all[`nature:${q.nature}`] = 1;
  return all;
}
export const natureSays = (id: string): string => MATERIALS[id as MaterialId].nature;
/** A free bed in a closed room for a person who asks. The first is glad of any; whoever comes later would like something they are fond of beside it. */
export function bedFor(w: World, rooms: readonly Room[], folk: Readonly<Record<string, Folk>>, wants: string, any = false): number {
  const taken = new Set(Object.values(folk).filter((f) => f.home).map((f) => f.bed));
  let plain = 0;
  for (const q of rooms) for (const id of q.things) {
    const t = w.things.get(id);
    if (!t || taken.has(id) || t.d?.mine || !objOf(t.k).tags.includes('bed')) continue;
    const fits = q.things.some((o) => { const k = w.things.get(o); return k && (k.k === wants || objOf(k.k).tags.includes(wants)); });
    if (fits) return id;
    plain ||= id;
  }
  return any || !taken.size ? plain : 0;
}
