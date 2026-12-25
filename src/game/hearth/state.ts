/**
 * Everything about a world that is not its ground (T-176): who plays it, what they carry, whom they helped. Plain data
 * from end to end, so that a save is this object and the world's arrays and nothing else.
 */
import { DAY, EMBER, PLAYER, type Mode } from './data/balance.ts';
import type { Lean } from './data/items.ts';
import type { Slot } from './world.ts';

/** 2: a world remembers the friends who were in it (T-180). */
export const SAVE_VERSION = 2;
/** So many friends are remembered; whoever was here longest ago is let go first. */
export const GUESTS_KEPT = 24;
/** So many of the last things said are kept. */
export const LATELY = 40;
export type WornSlot = 'weapon' | 'offhand' | 'helm' | 'cuirass' | 'greaves' | 'charm1' | 'charm2' | 'charm3';
export const WORN: readonly WornSlot[] = ['weapon', 'offhand', 'helm', 'cuirass', 'greaves', 'charm1', 'charm2', 'charm3'];
export interface BoonLeft { readonly id: string; left: number }
export interface Folk { /** Keepsakes given back, and sold. */ back: number; sold: number; home: boolean; /** Id of the bed they sleep in. */ bed: number; met: boolean; talk: number }
export interface Room { readonly kind: string | null; readonly grade: number; readonly comfort: number; readonly cells: readonly number[]; readonly c: number; readonly r: number; readonly w: number; readonly h: number; readonly nature: string | null; readonly things: readonly number[]; readonly lacks: string | null }

/** Something asked for at the stall: what, how many, what it pays, and the last day it is wanted. */
export interface Note { readonly id: string; readonly n: number; readonly pay: number; readonly until: number; readonly hand: number; readonly gift?: readonly [string, number] }

export type Tame = 'hen' | 'ewe' | 'cat' | 'hound';
export interface Kept { readonly k: Tame; name: string; home: number; fond: number; pet: number; stay: boolean }

export interface Realm {
  v: number;
  gen: number;
  id: string;
  name: string;
  seed: number;
  seedText: string;
  mode: Mode;
  made: number;
  saved: number;
  /** Seconds played. */
  played: number;
  day: number;
  /** Seconds since first light. */
  time: number;
  /** Counts everything random that happens in play, so that loading again changes nothing. */
  roll: number;
  me: {
    x: number; y: number; hp: number; ember: number; hearts: number;
    bag: Slot[]; hot: number; worn: Record<WornSlot, string | null>;
    food: BoonLeft | null; drink: BoonLeft | null; draughts: BoonLeft[]; rest: number; extra: number;
  };
  glints: number;
  /** Every item ever held, and what plans have taught. */
  known: string[];
  plans: string[];
  hearth: { thing: number; level: number; fed: Partial<Record<Lean, number>>; /** What the land remembers since the last dawn, and how strongly. */ gives: Lean | null; force: number; offered: number; /** What has been put in towards its next size. */ given: Record<string, number>; /** Its light never reaches less far than this: worlds from before it was fed bit by bit keep what they had. */ least: number };
  /** 1 where the first hours open up one thing after another; 0 in worlds that began with everything open. */
  path: 0 | 1;
  /** Whether the spark shows the way. */
  guide: boolean;
  /** What has been said of late, for whoever looked away: the day, a picture, the words. */
  lately: [number, string, string][];
  folk: Record<string, Folk>;
  stall: { open: boolean; wants: string[]; glut: string; sold: number; took: number; best: number; /** What went last night: [item, price]. */ log: [string, number][]; hints: Record<string, number>; /** What was last asked for a thing, whichever shelf it stood on. */ asks: Record<string, number>; /** Whether somebody fills the shelves again before dusk. */ keep: boolean; /** How well it is spoken of. */ name: number };
  notes: Note[];
  /** What will be brought by morning, and whether the village has its wages for today. */
  fetch: [string, number][];
  paid: boolean;
  /** The day each small thing last happened, when a feast was last kept, until when that lifts the work, and whether somebody sleeps here tonight. */
  happened: Record<string, number>;
  feast: number;
  cheer: number;
  /** Which ribbons levers have left pulled. */
  ribbons: Record<string, boolean>;
  /** The animals of the place: which house is theirs, how fond of you they are, and the day they were last stroked. */
  herd: Kept[];
  /** Long Nights outlasted, by name. */
  nights: string[];
  guest: number;
  tide: { next: number; beaten: number };
  star: { day: number; c: number };
  weather: string;
  bells: string[];
  keepers: string[];
  /** Things done for the first time, for the book of days. */
  done: string[];
  sites: number;
  pins: { c: number; r: number; t: string }[];
  blueprints: Blueprint[];
  favourites: string[];
  /** Recipes kept in sight while one gathers for them. */
  wish: string[];
  tally: Record<string, number>;
  land: string;
  whole: boolean;
  told: string[];
  /** Friends who have played here, by the name their own game gave itself (T-180). */
  guests: Record<string, Guest>;
}
/** What belongs to one wanderer and not to the world: the host's is in the realm itself, a friend's waits here until they come again. */
export interface Guest {
  name: string;
  /** The day of this world on which they were last here. */
  day: number;
  me: Realm['me'];
  favourites: string[]; wish: string[]; guide: boolean; lately: [number, string, string][];
  /** The bar's length, what is left in the can and the pail, what they have tried out. */
  tally: Record<string, number>;
}
/** Counts that are about one wanderer: they stay with whoever made them. */
export const OWN_TALLY = /^(slots|can|bucket|did:.*)$/;
export interface Blueprint { name: string; w: number; h: number; tiles: number[]; walls: number[]; things: { k: string; x: number; y: number; flip: boolean }[] }

export function freshRealm(id: string, name: string, seed: number, seedText: string, mode: Mode, now: number, gen: number): Realm {
  // One thing, and one thing to do with it. The fire gives the rest when there is a use for it.
  const bag: Slot[] = Array.from({ length: PLAYER.bag }, () => null);
  bag[0] = { id: 'hearth', n: 1 };
  return {
    v: SAVE_VERSION, gen, id, name, seed, seedText, mode, made: now, saved: now, played: 0, day: 1, time: DAY.long * DAY.morning, roll: seed >>> 0,
    me: { x: 0, y: 0, hp: PLAYER.hearts, ember: EMBER.full, hearts: 0, bag, hot: 0, worn: { weapon: 'timber-sword', offhand: null, helm: null, cuirass: null, greaves: null, charm1: null, charm2: null, charm3: null }, food: null, drink: null, draughts: [], rest: 0, extra: 0 },
    glints: 0, known: ['timber-sword', 'hearth'], plans: [],
    hearth: { thing: 0, level: 1, fed: {}, gives: null, force: 0, offered: 0, given: {}, least: 0 }, path: 1, guide: true, lately: [],
    folk: {}, stall: { open: false, wants: [], glut: '', sold: 0, took: 0, best: 0, log: [], hints: {}, asks: {}, keep: false, name: 0 }, notes: [], fetch: [], paid: false, happened: {}, feast: 0, cheer: 0, ribbons: {}, herd: [], nights: [], guest: 0,
    tide: { next: 5, beaten: 0 }, star: { day: 0, c: 0 }, weather: 'clear', bells: [], keepers: [], done: [], sites: 0, pins: [], blueprints: [], favourites: [], wish: [], tally: {}, land: '', whole: false, told: [], guests: {},
  };
}
/** Somebody who comes to a friend's world for the first time: no fire of their own, but the first tools, and a torch for the way. */
export function freshGuest(name: string, day: number, path: 0 | 1): Guest {
  const bag: Slot[] = Array.from({ length: PLAYER.bag }, () => null);
  ['timber-axe', 'timber-pick'].forEach((id, i) => { bag[i] = { id, n: 1 }; });
  bag[2] = { id: 'timber-torch', n: 5 };
  return { name, day, me: { x: 0, y: 0, hp: PLAYER.hearts, ember: EMBER.full, hearts: 0, bag, hot: 0, worn: { weapon: 'timber-sword', offhand: null, helm: null, cuirass: null, greaves: null, charm1: null, charm2: null, charm3: null }, food: null, drink: null, draughts: [], rest: 0, extra: 0 }, favourites: [], wish: [], guide: path === 1, lately: [], tally: {} };
}
/** The wanderer who plays here now, as they would be kept in somebody else's world. */
export const asGuest = (s: Realm, name: string): Guest => ({ name, day: s.day, me: s.me, favourites: s.favourites, wish: s.wish, guide: s.guide, lately: s.lately, tally: Object.fromEntries(Object.entries(s.tally).filter(([k]) => OWN_TALLY.test(k))) });
/** Puts a friend in the host's place in a copy of their world. */
export function seat(s: Realm, q: Guest): void { s.me = q.me; s.favourites = q.favourites; s.wish = q.wish; s.guide = q.guide; s.lately = q.lately; for (const k of Object.keys(s.tally)) if (OWN_TALLY.test(k)) delete s.tally[k]; Object.assign(s.tally, q.tally); s.guests = {}; }
/** The next random number of this world. */
export function roll(s: Realm): number {
  s.roll = (s.roll + 0x6d2b79f5) >>> 0;
  let t = s.roll;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rollInt = (s: Realm, a: number, b: number): number => a + Math.floor(roll(s) * (b - a + 1));
export const tally = (s: Realm, key: string, n = 1): number => (s.tally[key] = (s.tally[key] ?? 0) + n);
/** 0 at first light to 1 at the next. */
export const hour = (s: Realm): number => s.time / DAY.long;
export const isNight = (s: Realm): boolean => { const h = hour(s); return h >= DAY.night && h < DAY.late; };
/** How bright the sky is, 0 to 1. */
export function skyLight(h: number): number {
  const up = Math.min(1, Math.max(0, (h - 0) / DAY.morning));
  const down = Math.min(1, Math.max(0, (h - DAY.dusk) / (DAY.night - DAY.dusk)));
  const dawn = Math.min(1, Math.max(0, (h - DAY.late) / (1 - DAY.late)));
  return h < DAY.dusk ? 0.55 + 0.45 * up : h < DAY.late ? 1 - 0.88 * down : 0.12 + 0.43 * dawn;
}
export function clock(h: number): string {
  // A day of play is a day of the clock: first light at six.
  const m = Math.floor(DAY.clock + h * 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor((m % 60) / 10) * 10).padStart(2, '0')}`;
}
export const folkOf = (s: Realm, id: string): Folk => (s.folk[id] ??= { back: 0, sold: 0, home: false, bed: 0, met: false, talk: 0 });
