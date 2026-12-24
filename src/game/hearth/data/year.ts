/** The year (T-176). It turns only where the land is remembered: outside it is always the same grey afternoon. */
import type { Item } from './items.ts';
import { still } from './still.ts';

export type SeasonId = 'thaw' | 'high' | 'fall' | 'white';
export interface Feast { readonly name: string; readonly says: string; readonly asks: number; readonly what: string; readonly gift: string; readonly done: string; readonly lamps: readonly string[] }
export interface Season {
  readonly id: SeasonId; readonly name: string; readonly says: string;
  /** How fast things grow out of doors, and how much more a ripe plant gives. */
  readonly grow: number; readonly yield: number;
  /** How much likelier each weather is than in a year without seasons. */
  readonly sky: Readonly<Record<string, number>>;
  readonly feast: Feast;
}
export const SEASON_DAYS = 7;
/** Which day of a season its feast falls on. */
export const FEAST_DAY = 4;
export const SEASONS = still<Season[]>([
  { id: 'thaw', name: 'The Thaw', says: 'Everything is in a hurry to come up.', grow: 1.25, yield: 0, sky: { rain: 1.7, storm: 0.7, snow: 0.2, ash: 0.5, petals: 3.5, breeze: 1 },
    feast: { name: 'First Sowing', says: 'They stand at the edge of the field with their sleeves rolled up, and wait for you to begin.', asks: 12, what: 'seeds of any kind', gift: 'thaw-pin', done: 'They sowed until it was too dark to see the row. Somebody was singing by then.', lamps: ['#f2a8c4', '#ffe28a', '#a8d88a'] } },
  { id: 'high', name: 'The Long Light', says: 'The evenings forget to end.', grow: 1.1, yield: 0, sky: { clear: 1.8, rain: 0.7, storm: 1.5, snow: 0, petals: 0.5, hush: 1.4, mist: 0.5 },
    feast: { name: 'The Long Table', says: 'Somebody has carried all the tables outside and set them end to end.', asks: 5, what: 'cooked meals', gift: 'high-pin', done: 'It went on until the last chair had been sat in. There was one over. Nobody moved it.', lamps: ['#ffd45e', '#ff9a4a', '#fff2b8'] } },
  { id: 'fall', name: 'The Letting Go', says: 'The trees have been practising this all year.', grow: 1, yield: 1, sky: { breeze: 2.6, mist: 2, rain: 1.2, snow: 0.3, petals: 0, clear: 0.8 },
    feast: { name: 'The Night of Lamps', says: 'One lamp for everybody who is still out there. They have run short of lamps.', asks: 8, what: 'lamps, candles or torches', gift: 'fall-pin', done: 'They set them on the water and in the trees and all along the road. Far off, something set down one of its own.', lamps: ['#ff8a34', '#ffc46a', '#d8482e'] } },
  { id: 'white', name: 'The White Quiet', says: 'Fields sleep. Under glass, things go on growing.', grow: 0.5, yield: 0, sky: { snow: 9, rain: 0.2, storm: 0.4, petals: 0, hush: 1.8, breeze: 0.6 },
    feast: { name: 'The Stillest Evening', says: 'Everybody has wrapped something up. Nobody has written on it whom it is for.', asks: 4, what: 'curios, charms or draughts', gift: 'white-pin', done: 'They all opened somebody else’s, and nobody said so.', lamps: ['#a9e6ff', '#ffffff', '#c9b4ff'] } },
]);
export const seasonNo = (day: number): number => Math.floor(Math.max(0, day - 1) / SEASON_DAYS) % SEASONS.length;
export const seasonOf = (day: number): Season => SEASONS[seasonNo(day)]!;
export const dayOfSeason = (day: number): number => ((Math.max(1, day) - 1) % SEASON_DAYS) + 1;
export const isFeast = (day: number): boolean => dayOfSeason(day) === FEAST_DAY;
/** Whether a thing is what a feast asks for. */
export function suits(id: SeasonId, it: Item, light: (it: Item) => boolean): boolean {
  switch (id) {
    case 'thaw': return it.kind === 'seed';
    case 'high': return it.kind === 'food' && it.tags.includes('meal');
    case 'fall': return light(it);
    case 'white': return it.kind === 'curio' || it.kind === 'trinket' || it.kind === 'draught';
  }
}
/** Neighbours work this much faster for so many days after a feast. */
export const CHEER = still({ by: 1.5, days: 3, name: 12, level: 3 });
