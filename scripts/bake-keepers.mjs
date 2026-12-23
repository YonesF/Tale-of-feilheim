// The oath keepers (art/keepers.ts) and what they call up (art/vows.ts), on one sheet: node scripts/bake-keepers.mjs
import { writeFileSync } from 'node:fs';
import { Pixmap } from './lib/pixmap.ts';
import { KEEPER_H, paintKeepers } from './art/keepers.ts';
import { paintVows } from './art/vows.ts';
import { encodePNG } from './lib/png.ts';

const vows = paintVows();
const sheet = new Pixmap(vows.w, KEEPER_H * 4 + vows.h);
sheet.blit(paintKeepers(), 0, 0);
sheet.blit(vows, 0, KEEPER_H * 4);
writeFileSync(new URL('../src/game/world/keepers.png', import.meta.url), encodePNG(sheet));
