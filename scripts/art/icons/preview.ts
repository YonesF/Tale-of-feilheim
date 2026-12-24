/**
 * A contact sheet of item icons, for looking at while painting (T-065, T-175):
 *   node scripts/art/icons/preview.ts <out.png> [cell scale] [1|2] [columns] [template or id …]
 * Without names it shows the whole catalogue. Writes nothing else.
 */
import { writeFileSync } from 'node:fs';
import { Pixmap, hex } from '../../lib/pixmap.ts';
import { encodePNG } from '../../lib/png.ts';
import { CATALOGUE } from '../../../src/game/data/catalogue.ts';
import { itemIconOf } from './index.ts';

const [out, scale = '3', size = '1', columns = '20', ...names] = process.argv.slice(2);
if (!out) throw new Error('usage: preview.ts <out.png> [scale] [1|2] [columns] [names]');
const S = size === '2' ? 2 : 1, K = Number(scale), cols = Number(columns), cell = 24 * S * K + 8;
const list = CATALOGUE.filter((it) => !names.length || names.includes(it.icon.t) || names.includes(it.id));
const p = new Pixmap(cols * cell, Math.ceil(list.length / cols) * cell);
p.rect(0, 0, p.w, p.h, hex('#0c0a12'));
list.forEach((it, i) => p.blit(itemIconOf(it, S).scale(K), (i % cols) * cell + 4, Math.floor(i / cols) * cell + 4));
writeFileSync(out, encodePNG(p));
