/** The armour icons for the bag (24 × 24 each, one per piece): `wanderer-dress.ts` lays out the piece as it is worn. */
import { Pixmap } from '../lib/pixmap.ts';
import { PIECES } from '../../src/game/data/armor.ts';
import { pieceIcon } from './wanderer-dress.ts';

export function armorIcons(): Pixmap {
  const sheet = new Pixmap(24 * PIECES.length, 24);
  PIECES.forEach((p, i) => sheet.blit(pieceIcon(p), 24 * i, 0));
  return sheet;
}
