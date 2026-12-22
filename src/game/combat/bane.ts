/**
 * The banes (T-165): for every boss one attack that no other boss has and no art before it had, built from scratch with
 * PixelFX. A bane is an art like the others in kits.ts: the boss performs it, it shows at once and can hurt only once its
 * warning is over, and online every game works it out from one short message (arts.ts ArtCall). What is new is its shape:
 * where it hurts at each age is its own code (combat/banes/<kind>.ts), and what is seen is PixelFX animations baked by
 * scripts/bake-banes.mjs from scripts/banes/<kind>.mjs into world/banes.png (their frames listed in world/bane-sheet.ts).
 *
 * What every bane keeps (tests/banes.test.ts, and tests/arts.test.ts walks through it like any art):
 * - pure: the same cast gives the same shots, hurt boxes and pictures in every game; chance only from roll(seed, i);
 * - nothing hurts before age 0, the end of its warning, and the warning marks every place that will hurt;
 * - honest: every hurt box lies inside what is drawn at that moment; what is drawn beyond it is only to be looked at;
 * - a very good wanderer can always get through, from anywhere, the boss whole or hurt;
 * - at most 4 shots, 12 hurt boxes and 16 sprites at a time; what it leaves behind does not wound.
 *
 * Distances px, times s, like every art. A wanderer runs 92 px/s, jumps 42.6 px high for 0.63 s and dashes 42 px in
 * 0.16 s through anything, then waits 0.45 s.
 */
import { shot, type Art, type Cast, type Shot } from './arts.ts';
import type { Box } from './types.ts';
import type { Sfx } from '../../scripts/sound.ts';

/** One sprite of a bane at a moment: frame `f` of animation `anim` (world/bane-sheet.ts), its pivot at (x, y) in the world. */
export interface Glyph {
  anim: string;
  /** Wrapped round if the animation loops, held at its last frame if not. */
  f: number;
  x: number;
  y: number;
  /** Mirrored left to right about its pivot. */
  flip?: boolean;
  /** 0 to 1. */
  alpha?: number;
  /** Drawn over the wanderer rather than under. */
  front?: boolean;
}

export interface Bane {
  /** The name its shots carry (Shot.art): `bane.<kind>`. */
  id: string;
  /** The boss it belongs to, as in BOUTS and KITS. */
  kind: string;
  /** In the game's voice, like every art's name. */
  name: string;
  /** Its warning before it can hurt (s), before the ring's press scales it (pressOf().tell); never under ART_RULES.leastTell. */
  tell: number;
  /** Its shots, made with part(): whatever it fixes at the start goes into their numbers and q. Pure. */
  make(c: Cast): Shot[];
  /** Where a shot hurts at age a (a >= 0; nothing before). */
  hurt(s: Shot, a: number): Box[];
  /** What a shot shows at age a, from -wait (its warning begins) until its life is over. t: the game's clock, for what flickers. */
  look(s: Shot, a: number, t: number): Glyph[];
  /** Lights in dark places: [x, y, radius, strength]. */
  light?(s: Shot, a: number): [number, number, number, number][];
  /** As its warning begins, as it first strikes, and at further ages of its shots. */
  sound: { tell: Sfx; strike: Sfx; more?: readonly { at: number; sfx: Sfx }[] };
  /** Spent on whom it strikes: a thing that flies. */
  spent?: boolean;
  /** When a shot stops wounding, if that is before its life ends (what is left is only to be looked at). */
  until?(s: Shot): number;
}

/** A shot of a bane. */
export const part = (b: Pick<Bane, 'id'>, o: Partial<Shot>): Shot => shot(b.id, 'bane', o);

/** A number from 0 to 1 that every game gets alike. */
export const roll = (seed: number, i: number): number => {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A box standing with its feet at (x, y): w wide, h high. */
export const stand = (x: number, y: number, w: number, h: number): Box => ({ x: x - w / 2, y: y - h, w, h });
/** A box about its middle. */
export const about = (x: number, y: number, w: number, h: number): Box => ({ x: x - w / 2, y: y - h / 2, w, h });
/** 0 below a, 1 above b, straight between. */
export const ramp = (v: number, a: number, b: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** The frame of an animation `fps` fast that age `a` past its start falls on (0 before it). */
export const frameAt = (a: number, fps: number): number => Math.max(0, Math.floor(a * fps));

/** The art a kit gets for its bane. */
export const baneArt = (b: Bane): Art => ({ name: b.name, tell: b.tell, bane: true, make: (c: Cast) => b.make(c) });
