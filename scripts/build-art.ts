/**
 * Art pipeline: paints every pixel-art asset of the game from code and writes
 *   public/art/*.png         parallax layers, sprite atlases, item icons, frames
 *   public/favicon.svg       the bonfire tab icon
 *   src/generated/*.ts       frame maps and hashed URLs for the game
 *
 * Run with `npm run art` (also runs before `dev` and `build`).
 * Taken from the portfolio's build-art.ts with the website-only art left out;
 * the sprites themselves are painted by the same code, so they come out identical.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { P } from './art/palette.ts';
import { paintWordmark } from './art/wordmark.ts';
import { capital, lineCourse, marker, menuStones, plinth } from './art/title-menu.ts';
import { paintTitle } from './art/title.ts';
import { paintVesper } from './art/vesper.ts';
import { paintStarProps, paintStarSky, paintStarTiles } from './art/stjernheim.ts';
import { paintSorenna, paintStarFoes } from './art/stjernheim-foes.ts';
import { paintCryptFoes } from './art/crypt-foes.ts';
import { paintSky, paintFar, paintMid, paintFog } from './art/scenes.ts';
import { heroFrames, heroCombatFrames, slashFrames, npcFrames, bonfireFrames, chestFrames, torchFrames, promptFrames, padPromptFrame, glow } from './art/sprites.ts';
import { tiles, facades, props } from './art/world.ts';
import { skeletonFrames, crowFrames, guardianFrames, shockFrames, cryptTiles, adventureProps, relicIcons } from './art/adventure.ts';
import { A } from './art/aurelheim-palette.ts';
import { paintAurelheimSky, paintAurelheimFar, paintAurelheimMid, paintAurelheimPalace } from './art/aurelheim-scenes.ts';
import { portalFrames, aurelheimTiles, aurelheimProps } from './art/aurelheim-world.ts';
import { swordsmanFrames, sentinelFrames, archerFrames, championFrames, aldricFrames, aurelheimFx } from './art/aurelheim-actors.ts';
import { itemIcon, type RampName } from './art/items.ts';
import { UI_ICONS, maskToPath, frameImage, faviconImage } from './art/icons.ts';
import { heroLookSheet, LOOK_CELL } from './art/hero-look.ts';
import { paintCapeStall, STALL_H, STALL_W } from './art/cloakwright.ts';
import { skillFxSprites } from './art/skill-fx.ts';
import { growthFxSprites } from './art/growth-fx.ts';
import { pointGem, shrine, skillFrame, treeSigils } from './art/skill-tree.ts';
import { inventoryWood, inventoryRim, inventoryMarks } from './art/inventory.ts';
import { chapel } from './art/creator.ts';
import { armorIcons } from './art/armor.ts';
import { compassArt } from './art/compass.ts';
import { hudSkies } from './art/hud-scenes.ts';
import { realmCrest, realmFrame, realmHearts } from './art/realm-hud.ts';
import { SEAL_RELICS } from '../src/game/data/relics.ts';
import { CASTS } from '../src/game/data/casts.ts';
import { treeFxSprites } from './art/tree-fx.ts';
import { abilityFxSprites } from './art/ability-fx.ts';
import { digSheet } from './art/dig.ts';
import { itemSheet, SHEET_COLS } from './art/icons/index.ts';
import { CATALOGUE } from '../src/game/data/catalogue.ts';
import { arsenal } from '../src/content/arsenal.ts';
import { skillTree } from '../src/content/skills.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ART = join(ROOT, 'public', 'art');
const GEN = join(ROOT, 'src', 'generated');
mkdirSync(ART, { recursive: true });
mkdirSync(GEN, { recursive: true });

const t0 = Date.now();
const urls: Record<string, { url: string; w: number; h: number }> = {};
let bytes = 0;

// Relative by default ("./art/…"), so the built game runs from any folder or host path.
const rawBase = process.env.BASE_PATH ?? '.';
const basePrefix = rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');

function save(name: string, img: Pixmap): string {
  const png = encodePNG(img);
  writeFileSync(join(ART, name), png);
  bytes += png.length;
  const hash = createHash('sha1').update(png).digest('hex').slice(0, 8);
  const url = `${basePrefix}/art/${name}?v=${hash}`;
  urls[name.replace(/\.png$/, '')] = { url, w: img.w, h: img.h };
  return url;
}

function strip(frames: Pixmap[]): Pixmap {
  const w = frames[0].w;
  const h = frames[0].h;
  const img = new Pixmap(w * frames.length, h);
  frames.forEach((f, i) => img.blit(f, i * w, 0));
  return img;
}

// ── Parallax scene ────────────────────────────────────────────────────────
const sky = paintSky();
const { far, lights } = paintFar();
const mid = paintMid();
const fog = paintFog();
save('sky.png', sky);
save('wordmark.png', paintWordmark());
save('title.png', paintTitle());
save('wordmark-small.png', paintWordmark(0.64));
save('menu-stones.png', menuStones());
save('menu-line.png', lineCourse());
save('menu-cap.png', capital());
save('menu-base.png', plinth());
save('menu-mark.png', marker());
save('vesper.png', paintVesper());
save('stjernheim-tiles.png', paintStarTiles());
save('stjernheim-sky.png', paintStarSky());
save('stjernheim-props.png', paintStarProps());
save('stjernheim-foes.png', paintStarFoes());
save('sorenna.png', paintSorenna());
save('crypt-foes.png', paintCryptFoes());
save('far.png', far);
save('far-lights.png', lights);
save('mid.png', mid);
save('fog.png', fog);

// ── Sprite strips for CSS animation (the loading bonfire) ─────────────────
const hero = heroFrames();
const fire = bonfireFrames(8);
save('bonfire.png', strip(fire));
const torches = torchFrames();
const chests = chestFrames();
const worldProps = props();

// ── Inventory items + skill-branch icons (the in-game panels) ─────────────
const iconList: Array<{ key: string; img: Pixmap }> = [
  ...arsenal.map((it) => ({ key: `item:${it.id}`, img: itemIcon(it.icon.shape, it.icon.ramp as RampName) })),
  ...skillTree.map((b) => ({ key: `branch:${b.id}`, img: itemIcon(b.icon.shape, b.icon.ramp as RampName) })),
];
save('items.png', strip(iconList.map((i) => i.img)));
const iconIndex = Object.fromEntries(iconList.map((i, n) => [i.key, n]));

// 9-slice frames (panels and toasts)
save('frame-stone.png', frameImage('stone'));
save('frame-gold.png', frameImage('gold'));
for (const state of ['sealed', 'ready', 'held', 'new', 'crown'] as const) save(`socket-${state}.png`, skillFrame(state));
for (const branch of ['blade', 'wind', 'ember', 'bulwark'] as const) save(`shrine-${branch}.png`, shrine(branch));

// The gamepad's Y button over what is in reach (T-010), outside the atlas so no frame moves.
save('inv-wood.png', inventoryWood());
save('inv-rim.png', inventoryRim());
save('inv-marks.png', inventoryMarks());
save('chapel.png', chapel());
save('realm-crest.png', realmCrest());
save('realm-sky.png', hudSkies());
save('compass.png', compassArt());
save('armor.png', armorIcons());
save('realm-frame.png', realmFrame());
save('realm-hearts.png', realmHearts());
save('pad-prompt.png', padPromptFrame());

// ── Game atlas (shelf-packed) ─────────────────────────────────────────────
const sprites: Array<{ name: string; img: Pixmap }> = [];
const add = (name: string, img: Pixmap) => sprites.push({ name, img });
for (const [anim, frames] of Object.entries(hero)) frames.forEach((f, i) => add(`hero.${anim}.${i}`, f));
for (const [who, frames] of Object.entries(npcFrames())) frames.forEach((f, i) => add(`npc.${who}.${i}`, f));
fire.forEach((f, i) => add(`fire.${i}`, f));
chests.forEach((f, i) => add(`chest.${i}`, f));
torches.forEach((f, i) => add(`torch.${i}`, f));
promptFrames().forEach((f, i) => add(`prompt.${i}`, f));
for (const [name, img] of Object.entries(tiles())) add(`tile.${name}`, img);
const facadeSet = facades();
for (const [name, f] of Object.entries(facadeSet)) add(`facade.${name}`, f.img);
for (const [name, frames] of Object.entries(worldProps)) frames.forEach((f, i) => add(`prop.${name}.${i}`, f));
add('glow.lantern', glow(36, P.fire4));
add('glow.torch', glow(24, P.fire3));
add('glow.fire', glow(52, P.fire3));
add('glow.mystic', glow(22, P.mys4));

// Combat: the wanderer's blade, the bestiary, the crypt.
for (const [anim, frames] of Object.entries(heroCombatFrames())) frames.forEach((f, i) => add(`hero.${anim}.${i}`, f));
slashFrames().forEach((f, i) => add(`fx.slash.${i}`, f));
shockFrames().forEach((f, i) => add(`fx.shock.${i}`, f));
const bestiary = { skel: skeletonFrames(), crow: crowFrames(), guard: guardianFrames() };
for (const [who, anims] of Object.entries(bestiary))
  for (const [anim, frames] of Object.entries(anims)) if (anim !== 'run') frames.forEach((f, i) => add(`${who}.${anim}.${i}`, f));
for (const [name, img] of Object.entries(cryptTiles())) add(`tile.${name}`, img);
for (const [name, frames] of Object.entries(adventureProps())) frames.forEach((f, i) => add(`prop.${name}.${i}`, f));
const relicArt = relicIcons();
for (const [id, img] of Object.entries(relicArt)) if (!Object.hasOwn(SEAL_RELICS,id)) add(`relic.${id}`, img);
add('glow.soul', glow(12, P.mys4));
add('glow.ember', glow(18, P.fire4));
// Ancient golden memory portal in Feilheim's crypt (kept compact so Feilheim pays minimal weight).
portalFrames().forEach((f, i) => add(`prop.portal.${i}`, f));
add('glow.portal', glow(44, A.sun2));

const ATLAS_W = 512;
sprites.sort((a, b) => b.img.h - a.img.h || b.img.w - a.img.w);
const frames: Record<string, [number, number, number, number]> = {};
let cx = 0;
let cy = 0;
let rowH = 0;
for (const s of sprites) {
  if (cx + s.img.w > ATLAS_W) {
    cx = 0;
    cy += rowH + 1;
    rowH = 0;
  }
  frames[s.name] = [cx, cy, s.img.w, s.img.h];
  cx += s.img.w + 1;
  rowH = Math.max(rowH, s.img.h);
}
// The Cloakwright's stall (T-046) gets a row of its own below every packed frame, so none of them moves.
const stallY = cy + rowH + 1;
frames['prop.capestall.0'] = [0, stallY, STALL_W, STALL_H];
// The class skills' effects and icons (T-048) are packed in rows of their own below the stall, so none above moves;
// the level-up's frames (T-075) come after them, so none of theirs moves either, and the skill tree's Burn flame, node
// glyphs and lock (T-076) after those, and the four new abilities' effects and icons (T-077) after those.
const skillFx = [...skillFxSprites(), ...growthFxSprites(), ...treeFxSprites(), ...abilityFxSprites(), ...treeSigils(), pointGem()];
for (const id of Object.keys(CASTS)) {
  const icon = skillFx.find(s => s.name === 'sigil.' + id)!;
  skillFx.push({ name: 'skill.' + id, img: icon.img.crop(2, 2, 12, 12) });
}
// Append keeper rewards here so they don't displace any original sprite.
for (const id of Object.keys(SEAL_RELICS)) skillFx.push({name:'relic.' + id, img:relicArt[id]});
// The Guardian's run (T-150) comes last of all, for the same reason.
bestiary.guard.run!.forEach((f, i) => skillFx.push({ name: `guard.run.${i}`, img: f }));
let fxX = 0;
let fxY = stallY + STALL_H + 1;
let fxRowH = 0;
for (const s of skillFx) {
  if (fxX + s.img.w > ATLAS_W) {
    fxX = 0;
    fxY += fxRowH + 1;
    fxRowH = 0;
  }
  frames[s.name] = [fxX, fxY, s.img.w, s.img.h];
  fxX += s.img.w + 1;
  fxRowH = Math.max(fxRowH, s.img.h);
}
const atlas = new Pixmap(ATLAS_W, fxY + fxRowH);
for (const s of sprites) atlas.blit(s.img, frames[s.name][0], frames[s.name][1]);
atlas.blit(paintCapeStall(), 0, stallY);
for (const s of skillFx) atlas.blit(s.img, frames[s.name][0], frames[s.name][1]);
save('atlas.png', atlas);

// ── Realm II — Aurelheim (strictly separate lazy-loaded assets!) ──────────
function saveSeparate(name: string, img: Pixmap): { url: string; w: number; h: number } {
  const png = encodePNG(img);
  writeFileSync(join(ART, name), png);
  bytes += png.length;
  const hash = createHash('sha1').update(png).digest('hex').slice(0, 8);
  return { url: `${basePrefix}/art/${name}?v=${hash}`, w: img.w, h: img.h };
}

const auSky = saveSeparate('aurelheim-sky.png', paintAurelheimSky());
const auFar = saveSeparate('aurelheim-far.png', paintAurelheimFar());
const auMid = saveSeparate('aurelheim-mid.png', paintAurelheimMid());
const auPalace = saveSeparate('aurelheim-palace.png', paintAurelheimPalace());

const auSprites: Array<{ name: string; img: Pixmap }> = [];
const addAu = (name: string, img: Pixmap) => auSprites.push({ name, img });
// Keep Aurelheim's atlas 100% original Realm II art (tiles, architecture, flora, enemies, King Aldric, VFX);
// the renderer looks up hero & slash/HUD sprites in the main atlas.
for (const [name, img] of Object.entries(aurelheimTiles())) addAu(name, img);
for (const [name, frs] of Object.entries(aurelheimProps())) frs.forEach((f, i) => addAu(`${name}.${i}`, f));
const auActors = {
  rsword: swordsmanFrames(),
  rsent: sentinelFrames(),
  rarch: archerFrames(),
  rchamp: championFrames(),
  aldric: aldricFrames(),
};
for (const [who, anims] of Object.entries(auActors))
  for (const [anim, frs] of Object.entries(anims)) frs.forEach((f, i) => addAu(`${who}.${anim}.${i}`, f));
for (const [name, frs] of Object.entries(aurelheimFx())) frs.forEach((f, i) => addAu(`${name}.${i}`, f));

const AU_ATLAS_W = 512;
// King Aldric's run (T-150) is packed after everything else, so no older frame moves.
const late = (name: string) => Number(name.startsWith('aldric.run.'));
auSprites.sort((a, b) => late(a.name) - late(b.name) || b.img.h - a.img.h || b.img.w - a.img.w);
const auFrames: Record<string, [number, number, number, number]> = {};
let acx = 0;
let acy = 0;
let aRowH = 0;
for (const s of auSprites) {
  if (acx + s.img.w > AU_ATLAS_W) {
    acx = 0;
    acy += aRowH + 1;
    aRowH = 0;
  }
  auFrames[s.name] = [acx, acy, s.img.w, s.img.h];
  acx += s.img.w + 1;
  aRowH = Math.max(aRowH, s.img.h);
}
const auAtlas = new Pixmap(AU_ATLAS_W, acy + aRowH);
for (const s of auSprites) auAtlas.blit(s.img, auFrames[s.name][0], auFrames[s.name][1]);
const auAtlasMeta = saveSeparate('aurelheim-atlas.png', auAtlas);

// ── The wanderer's look layers (T-044): outside the atlas, so no frame moves ──
const heroLook = heroLookSheet(new Map(sprites.filter((s) => s.name.startsWith('hero.')).map((s) => [s.name, s.img])));
const heroLookMeta = saveSeparate('hero-look.png', heroLook.img);
// ── Digging and building (T-055): a sheet of its own, so no atlas frame moves ──
const dig = digSheet();
const digMeta = saveSeparate('dig.png', dig.img);
// ── Item icons (T-065, D-050): every catalogue item at its index, 32 to a row; a sheet of its own ──
const itemIcons = itemSheet(CATALOGUE);
const itemIconsMeta = saveSeparate('item-icons.png', itemIcons);
const catalogueHash = createHash('sha1').update(CATALOGUE.map((it) => `${it.id}:${it.icon.t}`).join(',')).digest('hex').slice(0, 8);

// ── Tab icon: the bonfire as crisp SVG rectangles ─────────────────────────
const fav = faviconImage();
const svgRects: string[] = [];
for (let y = 0; y < 16; y++) {
  let x = 0;
  while (x < 16) {
    const c = fav.get(x, y);
    if (!(c & 255)) {
      x++;
      continue;
    }
    let end = x;
    while (end < 16 && fav.get(end, y) === c) end++;
    const hex = `#${(c >>> 8).toString(16).padStart(6, '0')}`;
    svgRects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${hex}"/>`);
    x = end;
  }
}
writeFileSync(
  join(ROOT, 'public', 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${svgRects.join('')}</svg>\n`,
);

// ── Generated TypeScript ──────────────────────────────────────────────────
const banner = '// Generated by scripts/build-art.ts — do not edit by hand.\n';
writeFileSync(
  join(GEN, 'art.ts'),
  `${banner}export const art = ${JSON.stringify(urls, null, 2)} as const;\n\n` +
    `export const iconIndex: Record<string, number> = ${JSON.stringify(iconIndex)};\n`,
);
const symbols = Object.entries(UI_ICONS)
  .map(([name, rows]) => `<symbol id="px-${name}" viewBox="0 0 16 16"><path d="${maskToPath(rows)}"/></symbol>`)
  .join('');
writeFileSync(
  join(GEN, 'ui-icons.ts'),
  `${banner}export const uiIconSprite = ${JSON.stringify(symbols)};\n\nexport type UiIcon = ${Object.keys(UI_ICONS)
    .map((k) => JSON.stringify(k))
    .join(' | ')};\n`,
);
writeFileSync(
  join(GEN, 'atlas.ts'),
  `${banner}export const ATLAS_URL = ${JSON.stringify(urls['atlas'].url)};\n\n` +
    `export const FRAMES: Record<string, readonly [number, number, number, number]> = ${JSON.stringify(frames)};\n\n` +
    `export const FACADE_DOOR_X: Record<string, number> = ${JSON.stringify(
      Object.fromEntries(Object.entries(facadeSet).map(([k, f]) => [k, f.doorX])),
    )};\n`,
);
writeFileSync(
  join(GEN, 'hero-look.ts'),
  `${banner}export const HERO_LOOK = ${JSON.stringify(
    { ...heroLookMeta, cell: LOOK_CELL, layers: heroLook.layers, frames: heroLook.frames },
    null,
    2,
  )} as const;\n`,
);
writeFileSync(
  join(GEN, 'dig.ts'),
  `${banner}export const DIG_ART = ${JSON.stringify({ ...digMeta, frames: dig.frames }, null, 2)} as const;\n`,
);
writeFileSync(
  join(GEN, 'item-icons.ts'),
  `${banner}/** The item icon sheet (T-065): cell i is CATALOGUE[i]; \`catalogue\` is a hash of the ids it was painted for. */\nexport const ITEM_ICONS = ${JSON.stringify({ ...itemIconsMeta, cell: 16, cols: SHEET_COLS, count: CATALOGUE.length, catalogue: catalogueHash })} as const;\n`,
);
writeFileSync(
  join(GEN, 'aurelheim-atlas.ts'),
  `${banner}export const AURELHEIM_ART = ${JSON.stringify(
    { sky: auSky, far: auFar, mid: auMid, palace: auPalace, atlas: auAtlasMeta },
    null,
    2,
  )} as const;\n\n` +
    `export const AURELHEIM_FRAMES: Record<string, readonly [number, number, number, number]> = ${JSON.stringify(auFrames)};\n`,
);

console.log(`art: ${Object.keys(urls).length} images, ${(bytes / 1024).toFixed(1)} KiB, atlas ${ATLAS_W}x${atlas.h}, aurelheim ${AU_ATLAS_W}x${auAtlas.h}, ${Date.now() - t0} ms`);
