/**
 * What the realms are built of (T-170): one ramp for each stone, metal, wood and cloth of the new scenery, from the
 * deepest shade to the glint. All of them bend toward the palette's own blue-violet dark and its warm light, so a wall
 * of any realm belongs to the same night. New colours of the scenery are named here and nowhere else.
 */
import { P } from '../palette.ts';
import { ramp, type Ramp } from './carve.ts';

export const STONE = {
  /** The Hollow Crypt: cold violet-grey. */
  crypt: ramp('08080d 0f0f18 181824 232331 30303f 3f3e4e 514f5f 68656f 858088'),
  /** Its floor and near masonry: the same stone, nearer the lamp. */
  cryptNear: ramp('09090f 13131c 1f1f2b 2d2d3b 3e3d4c 52505f 6a6773 87838c aaa5a9'),
  /** The Cinder Nave: scorched, reddened. */
  cinder: ramp('0b080c 140f15 201720 2f222b 423037 594246 73585a 917270 b09488'),
  /** The Broken Cloister: moon on wet stone. */
  moon: ramp('090b13 10141f 19202e 243042 334158 47586f 61758a 8496a6 b2bfc8'),
  /** The Charnel Pit: rock and old iron water. */
  pit: ramp('08080a 100f12 1a171b 272226 363034 484044 5e5455 786c6a 978a84'),
  /** The Oathbound's hall: dressed stone, almost blue. */
  oath: ramp('080a10 0f121b 181c29 242a3a 333a4c 454d60 5b6476 7a828f a1a6ad'),
  /** The Guardian's chamber: black stone and dying gold. */
  vow: ramp('08070b 110e14 1c1720 2a232d 3b323b 50454c 695b5e 877775 ab9b90'),
} satisfies Record<string, Ramp>;

/** Aurelheim's marble (T-171): its shadows are violet and its lights warm. */
export const MARBLE = ramp('5c5660 857d80 aca49c cec5b2 e4dcc8 f1ebdc faf7ee ffffff');
export const BONE = ramp('15110f 271f1b 3f332b 5b4c3f 7a6956 9a876f b9a78b d6c7aa');
export const IRON = ramp('08080c 12121a 1d1e28 2c2d39 3f404d 585966 787883 9f9da6');
export const WOOD = ramp('0d0a0a 191211 281c18 3a2921 50392b 6a4d38 87674a');
export const GOLD: Ramp = [P.wood0, P.gold0, P.gold1, P.gold2, P.gold3, P.gold4, P.par3];
export const CLOTH: Ramp = [ramp('16090d')[0], P.red0, P.red1, P.red2, P.red3, P.red4, P.red5];
export const MOSS = ramp('0c1211 141d19 1f2c25 2d4034 415744 5b7156 7b8d68');
export const EMBERGLASS = ramp('1d0a0c 3a1114 641d18 943219 c9571f ec8534 fbbd62 fde3a0');
export const MOONGLASS = ramp('0b0f1c 141c30 203049 2f4966 45688a 6a90ad 9cbccb d6e4e4');
