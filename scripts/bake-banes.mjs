// The banes' sheet (T-165): every scripts/banes/<kind>.mjs rendered frame by frame on PixelFX core, checked, and packed
// into src/game/world/banes.png, with its frame list src/game/world/bane-sheet.ts. Effects drawn from scratch: no stock
// PixelFX module is used, only its core (painter, particles, lights, composite).
// Run by hand: node scripts/bake-banes.mjs [--strict] (needs the sibling pixelfx checkout, as the other bake scripts do).
// --strict fails on any warning. To look at one boss's bane while making it: node scripts/preview-bane.mjs <kind>.
import { readdirSync, writeFileSync } from 'node:fs';
import { encodePNG } from './lib/png.ts';
import { pack, renderAll, sheetSource } from './lib/bane-bake.mjs';

const dir = new URL('./banes/', import.meta.url);
let files = [];
try {
  files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();
} catch {
  // No banes yet: an empty sheet.
}
const modules = [];
for (const f of files) {
  const m = await import(new URL(f, dir).href);
  modules.push({ kind: f.replace(/\.mjs$/, ''), ANIMS: m.ANIMS ?? [] });
}
const { anims, warnings } = renderAll(modules);
for (const w of warnings) console.warn(`warning: ${w}`);
if (warnings.length && process.argv.includes('--strict')) {
  console.error(`bake-banes: ${warnings.length} warnings, nothing written`);
  process.exit(1);
}
const { sheet, index } = pack(anims);
writeFileSync(new URL('../src/game/world/banes.png', import.meta.url), encodePNG(sheet));
writeFileSync(new URL('../src/game/world/bane-sheet.ts', import.meta.url), sheetSource(index));
const frames = anims.reduce((n, a) => n + a.frames.length, 0);
console.log(`banes: ${modules.length} bosses, ${anims.length} animations, ${frames} frames, sheet ${sheet.w} x ${sheet.h}`);
