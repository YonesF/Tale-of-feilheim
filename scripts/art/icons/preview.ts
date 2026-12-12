/**
 * Contact sheets for the item icons (T-065): `node scripts/art/icons/preview.ts <out-dir> [group ...]`.
 * For each template group, one PNG: a row per template, its icon in each of the twelve material tiers (at the tier's
 * own grade) then all three grades in iron, at 4×, over a dark and a light ground, so silhouettes, ramps and outlines
 * can be judged. For the catalogue's own items, `items-<n>.png` pages show every item in catalogue order.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pixmap, hex } from '../../lib/pixmap.ts';
import { encodePNG } from '../../lib/png.ts';
import { ICON, iconOf, type RampId, type Template } from './core.ts';
import { itemIconOf } from './index.ts';
import { CATALOGUE, MATERIALS } from '../../../src/game/data/catalogue.ts';

const out = process.argv[2];
const groups = process.argv.slice(3);
if (!out) throw new Error('usage: preview.ts <out-dir> [gear|wear|build|home|rare|misc|items ...]');
mkdirSync(out, { recursive: true });
const SCALE = 4;
const PAD = 4;
const DARK = hex('#14151b');
const LIGHT = hex('#c9c3b3');

function page(cells: Pixmap[][], name: string): void {
  const cols = Math.max(...cells.map((r) => r.length), 1);
  const cw = ICON * SCALE + PAD;
  const img = new Pixmap(cols * cw + PAD, cells.length * 2 * cw + PAD);
  img.rect(0, 0, img.w, img.h, DARK);
  cells.forEach((row, r) => {
    img.rect(0, (r * 2 + 1) * cw, img.w, cw, LIGHT);
    row.forEach((icon, c) => {
      const big = icon.scale(SCALE);
      img.blit(big, PAD + c * cw, PAD / 2 + r * 2 * cw);
      img.blit(big, PAD + c * cw, PAD / 2 + (r * 2 + 1) * cw);
    });
  });
  writeFileSync(join(out, `${name}.png`), encodePNG(img));
  console.log(`${name}.png: ${cells.length} rows`);
}

for (const g of groups.filter((x) => x !== 'items')) {
  const mod = (await import(`./${g}.ts`)) as { TEMPLATES: Record<string, Template> };
  const rows: Pixmap[][] = [];
  const names: string[] = [];
  for (const [id, t] of Object.entries(mod.TEMPLATES)) {
    names.push(id);
    const row = MATERIALS.map((m, i) => iconOf(t, { p: m.id as RampId }, i <= 3 ? 0 : i <= 7 ? 1 : 2));
    for (let gr = 0; gr < 3; gr++) row.push(iconOf(t, { p: 'iron' }, gr));
    rows.push(row);
  }
  page(rows, g);
  console.log(`  rows: ${names.join(', ')}`);
}

if (groups.includes('items')) {
  const per = 16 * 12;
  for (let p = 0; p * per < CATALOGUE.length; p++) {
    const slice = CATALOGUE.slice(p * per, (p + 1) * per);
    const rows: Pixmap[][] = [];
    for (let i = 0; i < slice.length; i += 16) rows.push(slice.slice(i, i + 16).map(itemIconOf));
    page(rows, `items-${p}`);
    console.log(`  ${slice[0].id} … ${slice[slice.length - 1].id}`);
  }
}
