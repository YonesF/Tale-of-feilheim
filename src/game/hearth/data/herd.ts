/** Animals that come to live with one (T-176). They are never hurt and never starve; the fonder, the more they give. */
import { still } from './still.ts';
import type { Tame } from '../state.ts';
export interface Kin {
  readonly name: string;
  readonly house: string;
  readonly room: number;
  /** What brings one in: any of these, one of them, out of the stores. */
  readonly likes: readonly string[];
  readonly gives: string | null;
  readonly every: number;
  readonly pace: number;
  readonly w: number;
  readonly h: number;
  readonly came: string;
  readonly voice: string;
}
export const KIN = still<Record<Tame, Kin>>({
  hen: { name: 'hen', house: 'coop', room: 3, likes: ['emberwheat', 'cindercorn', 'seed-emberwheat'], gives: 'egg', every: 1, pace: 26, w: 9, h: 9, came: 'has followed the grain in, and has opinions about the coop', voice: 'skitter' },
  ewe: { name: 'ewe', house: 'manger', room: 2, likes: ['emberwheat', 'fogleaf', 'flax'], gives: 'fleece', every: 2, pace: 20, w: 20, h: 14, came: 'was standing at the manger this morning as if it had an appointment', voice: 'chirr' },
  cat: { name: 'cat', house: 'cat-basket', room: 1, likes: ['silver-dace', 'fish-supper', 'meat'], gives: null, every: 4, pace: 44, w: 11, h: 9, came: 'has decided that this is its house', voice: 'chirr' },
  hound: { name: 'hound', house: 'kennel', room: 1, likes: ['meat', 'roast', 'bone'], gives: null, every: 0, pace: 128, w: 18, h: 13, came: 'has come in out of the grey, and lain down across the door', voice: 'hiss' },
});
export const HERD = still({ fond: 10, most: 24, bite: 9, perFond: 2.2, perLevel: 2, every: 1.3, sees: 150, far: 620, gift: 0.3 });
export const NAMES = still<Record<Tame, string[]>>({
  hen: ['Dame Olga', 'Button', 'Pepper', 'The Widow', 'Crumb', 'Marzipan', 'Lady Grey', 'Nettle', 'Second Helga', 'Toast'],
  ewe: ['Cloud', 'Agnes', 'Old Wool', 'Bramble', 'Temperance', 'Fog', 'Mildred', 'Snowdrop'],
  cat: ['Ash', 'Nobody', 'Sexton', 'Inkpot', 'Mister Low', 'Soot', 'Candle', 'Provost'],
  hound: ['Bram', 'Garm', 'Rowan', 'Old Faithful', 'Tack', 'Hob', 'Lark', 'Warden'],
});
