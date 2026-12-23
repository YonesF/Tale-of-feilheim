/** The armour icons for the bag (16 × 16 each, one per piece): `wanderer-dress.ts` lays out the piece as it is worn. */
import { Pixmap } from '../lib/pixmap.ts';
import { PIECES } from '../../src/game/data/armor.ts';
import { pieceIcon } from './wanderer-dress.ts';

export function armorIcons(): Pixmap {
  const sheet = new Pixmap(16 * PIECES.length, 16);
  PIECES.forEach((p, i) => sheet.blit(pieceIcon(p), 16 * i, 0));
  return sheet;
}
