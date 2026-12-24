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
import { oathstone } from './art/typeface.ts';
import { kitPieces } from './art/ui-kit.ts';
import { paintVesper } from './art/vesper.ts';
import { paintStarProps, paintStarSky, paintStarTiles } from './art/stjernheim.ts';
import { paintSorenna } from './art/sorenna.ts';
import { paintStarFoes } from './art/stjernheim-foes.ts';
import { paintCryptFoes } from './art/crypt-foes.ts';
import { roadSheet } from './art/road-foes.ts';
import { armFrames } from './art/arms.ts';
import { hazardFrames } from './art/hazards.ts';
import { packSheet } from './lib/pack.ts';
import { singerSheet } from './art/singers.ts';
import { townSheet } from './art/townsfolk.ts';
import { paintSky, paintFog } from './art/scenes.ts';
import { paintVale } from './art/scenery/vale.ts';
import { shockFrames, slashFrames } from './art/blows.ts';
import { bonfireFrames, chestFrames, torchFrames, promptFrames, padPromptFrame, glow } from './art/sprites.ts';
import { tiles, facades, props } from './art/world.ts';
import { cryptTiles, adventureProps, relicIcons } from './art/adventure.ts';
import { skeletonFrames, crowFrames, guardianFrames } from './art/bestiary.ts';
import { npcFrames } from './art/folk.ts';
import { A } from './art/aurelheim-palette.ts';
import { paintAurelheimSky, paintAurelheimFar, paintAurelheimMid, paintAurelheimPalace } from './art/aurelheim-scenes.ts';
import { portalFrames, aurelheimTiles, aurelheimProps } from './art/aurelheim-world.ts';
import { swordsmanFrames, sentinelFrames, archerFrames, championFrames, aldricFrames, aurelheimFx } from './art/aurelheim-actors.ts';
import { itemIcon, type RampName } from './art/items.ts';
import { KIT_SIGNS, UI_ICONS, maskToPath, frameImage, faviconImage } from './art/icons.ts';
import { heroFrames, heroLookSheet, LOOK_CELL } from './art/hero-look.ts';
import { HERO_H, HERO_W } from './art/wanderer.ts';
import { paintCapeStall, STALL_H, STALL_W } from './art/cloakwright.ts';
import { skillFxSprites } from './art/skill-fx.ts';
import { growthFxSprites } from './art/growth-fx.ts';
import { pointGem, shrine, skillFrame, treeSigils } from './art/skill-tree.ts';
import { inventoryWood, inventoryRim, inventoryMarks } from './art/inventory.ts';
import { chapel } from './art/creator.ts';
import { armorIcons } from './art/armor.ts';
import { buildHearth } from './art/hearth/build.ts';
import { compassArt } from './art/compass.ts';
import { hudSkies } from './art/hud-scenes.ts';
import { realmCrest, realmFrame, realmHearts } from './art/realm-hud.ts';
import { SEAL_RELICS } from '../src/game/data/relics.ts';
import { CASTS } from '../src/game/data/casts.ts';
import { treeFxSprites } from './art/tree-fx.ts';
import { abilityFxSprites } from './art/ability-fx.ts';
import { digSheet } from './art/dig.ts';
import { WORLD } from './art/icons/core.ts';
import { SIGN_COLS, SIGN_KEYS, paintSign, signSheet } from './art/icons/signs.ts';
import { itemSheet, SHEET_COLS } from './art/icons/index.ts';
import { BEAM, MIST } from './art/scenery/air.ts';
import type { Mural } from './art/scenery/crypt.ts';
import { fit } from './art/scenery/fit.ts';
import { altOf, CELL, MASS_COLS, MASSES } from './art/scenery/mass.ts';
import { DELVE_SHINES } from './art/scenery/delves.ts';
import { paintScenery, scenerySheets } from './art/scenery/painters.ts';
import { fenNave } from './art/scenery/fen.ts';
import { LANDS } from './art/scenery/lands.ts';
import { shopSheet, type Flame } from './art/scenery/shops.ts';
import { TOWNS } from './art/scenery/towns.ts';
import { VEIN } from './art/scenery/veins.ts';
import { works, type Prop } from './art/scenery/props.ts';
import { CATALOGUE } from '../src/game/data/catalogue.ts';
import { arsenal } from '../src/content/arsenal.ts';
import { skillTree } from '../src/content/skills.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ART = join(ROOT, 'public', 'art');
const GEN = join(ROOT, 'src', 'generated');
mkdirSync(ART, { recursive: true });
mkdirSync(GEN, { recursive: true });

const t0 = Date.now();
// The realms' scenery is painted by other hands while this one does the rest (T-170).
const painting = paintScenery();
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
const { far, lights } = paintVale();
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
const road = roadSheet();
save('road-foes.png', road.img);
const arms = packSheet({ ...armFrames(), ...hazardFrames() });
save('arms.png', arms.img);
save('townsfolk.png', townSheet());
save('singers.png', singerSheet());
save('far.png', far);
save('far-lights.png', lights);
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
for (const [key, f] of hero) add(key, f);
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
slashFrames().forEach((f, i) => add(`fx.slash.${i}`, f));
shockFrames().forEach((f, i) => add(`fx.shock.${i}`, f));
const bestiary = { skel: skeletonFrames(), crow: crowFrames(), guard: guardianFrames() };
for (const [who, anims] of Object.entries(bestiary))
  for (const [anim, frames] of Object.entries(anims)) if (anim !== 'run') frames.forEach((f, i) => add(`${who}.${anim}.${i}`, f));
for (const [name, img] of Object.entries({ ...cryptTiles(), ...works() })) add(`tile.${name}`, img);
for (const [name, frames] of Object.entries(adventureProps())) frames.forEach((f, i) => add(`prop.${name}.${i}`, f));
const relicArt = Object.fromEntries(Object.keys(relicIcons()).map((id) => [id, paintSign(`relic.${id}`, WORLD)]));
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
const auPalace = saveSeparate('aurelheim-palace.png', fit(paintAurelheimPalace()));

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
// ── Item icons (T-065, T-175): every catalogue item at its index, 32 to a row: for slots, for looking at closely, and
// for lying about in the world ──
const itemIconsMeta = saveSeparate('item-icons.png', itemSheet(CATALOGUE));
const itemIconsLarge = saveSeparate('item-icons-large.png', itemSheet(CATALOGUE, 2));
const itemIconsWorld = saveSeparate('item-icons-world.png', itemSheet(CATALOGUE, WORLD));
const catalogueHash = createHash('sha1').update(CATALOGUE.map((it) => `${it.id}:${it.icon.t}`).join(',')).digest('hex').slice(0, 8);

// What the interface shows that is not an item (T-175): abilities, relics, blessings and the emblems of empty sockets.
const signsMeta = saveSeparate('signs.png', signSheet());
const signsSmall = saveSeparate('signs-small.png', signSheet(WORLD));

// ── The realms' scenery (T-170): the ground and masonry of every place, and the walls behind the rooms ──
const painted = await painting;
save('mid.png', painted('hill')[0].img);
const [cryptWall] = painted('crypt');
const { candles, beams } = cryptWall.extra as Omit<Mural, 'img'>;
const [firstMass, ...otherMass] = scenerySheets.masses.map((id) => painted(id)[0].img);
for (const m of otherMass) firstMass.blit(m, 0, 0);
/** Shelves of props on one sheet, tallest first, and where each lies: `[x, y, w, h, feet from the left, feet from the bottom]`. */
function shelve(list: readonly Prop[], w: number): { img: Pixmap; at: Record<string, number[]> } {
  const order = [...list].sort((a, b) => b.img.h - a.img.h || b.img.w - a.img.w || (a.name < b.name ? -1 : 1));
  const at: Record<string, number[]> = {};
  let x = 0;
  let y = 0;
  let row = 0;
  for (const p of order) {
    if (x + p.img.w > w) { x = 0; y += row + 1; row = 0; }
    at[p.name] = [x, y, p.img.w, p.img.h, Math.floor(p.img.w / 2) + (p.ax ?? 0), p.ay ?? 0];
    x += p.img.w + 1;
    row = Math.max(row, p.img.h);
  }
  const img = new Pixmap(w, y + row);
  for (const p of order) img.blit(p.img, at[p.name][0], at[p.name][1]);
  return { img, at };
}
const propSheet = shelve([...painted('houses'), ...TOWNS.flatMap((id) => painted(`town.${id}`)), ...painted('props')], 1024);
const wallSheet = shelve(scenerySheets.walls.map((id) => painted(id)[0]), 1160);
const shopRooms = shopSheet((id) => { const [p] = painted(`shop.${id}`); return { img: p.img, flames: p.extra as Flame[] }; });
const { lamps, roses } = fenNave();
// Seven lands to a sheet, so that each has colours enough of its own.
const landSheets = [LANDS.slice(0, 7), LANDS.slice(7)].map((ids, i) => { const s = shelve([...ids].flatMap((id) => painted(`land.${id}`)), 1284); return { ...saveSeparate(`scenery-lands-${i + 1}.png`, fit(s.img)), at: s.at }; });
const citySheet = shelve(painted('cities'), 964);
const lifeSheet = shelve(painted('life'), 420);
const starSheet = shelve(painted('star'), 272);
const sunSheet = shelve(painted('sun'), 512);
const scenery = {
  cities: { ...saveSeparate('scenery-cities.png', fit(citySheet.img)), at: citySheet.at },
  life: { ...saveSeparate('scenery-life.png', fit(lifeSheet.img)), at: lifeSheet.at },
  star: { ...saveSeparate('scenery-star.png', fit(starSheet.img)), at: starSheet.at },
  sun: { ...saveSeparate('scenery-sun.png', fit(sunSheet.img)), at: sunSheet.at },
  lands: landSheets,
  fen: { ...saveSeparate('scenery-fen.png', fit(painted('fen')[0].img)), lamps, roses },
  shops: { ...saveSeparate('scenery-shops.png', fit(shopRooms.img)), at: shopRooms.at, flames: shopRooms.flames },
  walls: { ...saveSeparate('scenery-walls.png', fit(wallSheet.img)), at: wallSheet.at, shines: DELVE_SHINES },
  props: { ...saveSeparate('scenery-props.png', fit(propSheet.img)), at: propSheet.at },
  mass: { ...saveSeparate('scenery-mass.png', fit(firstMass)), cell: CELL, cols: MASS_COLS, ids: MASSES.map((m) => m.id), vein: VEIN, alt: altOf() },
  crypt: { ...saveSeparate('scenery-crypt.png', fit(cryptWall.img)), candles: candles.sort((a, b) => a[0] - b[0] || a[1] - b[1]), beams: beams.sort((a, b) => a[0] - b[0]) },
  deep: saveSeparate('scenery-deep.png', fit(painted('deep')[0].img)),
  air: { ...saveSeparate('scenery-air.png', painted('air')[0].img), beam: BEAM, mist: MIST },
};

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
// The interface's kit (T-174): small pieces the stylesheet names by variable. The build folds them into the CSS, so a
// button's lit plate is there the moment the pointer is.
const pieces = Object.entries(kitPieces());
mkdirSync(join(GEN, 'kit'), { recursive: true });
for (const [name, img] of pieces) writeFileSync(join(GEN, 'kit', `${name}.png`), encodePNG(img));
writeFileSync(
  join(GEN, 'kit.css'),
  `/* Generated by scripts/build-art.ts — do not edit by hand. */\n:root {\n${pieces.map(([name]) => `  --kit-${name}: url('./kit/${name}.png');`).join('\n')}\n}\n`,
);
writeFileSync(join(ROOT, 'src', 'styles', 'fonts', 'oathstone.woff2'), oathstone());
const symbols = Object.entries(UI_ICONS)
  .map(([name, rows]) => `<symbol id="px-${name}" viewBox="0 0 16 16"><path d="${maskToPath(rows)}"/></symbol>`)
  .concat(Object.entries(KIT_SIGNS).map(([name, rows]) => `<symbol id="ks-${name}" viewBox="0 0 11 11"><path d="${maskToPath(rows)}"/></symbol>`))
  .join('');
writeFileSync(
  join(GEN, 'ui-icons.ts'),
  `${banner}export const uiIconSprite = ${JSON.stringify(symbols)};\n\nexport type UiIcon = ${Object.keys(UI_ICONS)
    .map((k) => JSON.stringify(k))
    .join(' | ')};\nexport type KitSign = ${Object.keys(KIT_SIGNS)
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
    { ...heroLookMeta, cell: LOOK_CELL, frameW: HERO_W, frameH: HERO_H, layers: heroLook.layers, frames: heroLook.frames },
    null,
    2,
  )} as const;\n`,
);
writeFileSync(
  join(GEN, 'dig.ts'),
  `${banner}export const DIG_ART = ${JSON.stringify({ ...digMeta, frames: dig.frames }, null, 2)} as const;\n`,
);
writeFileSync(
  join(GEN, 'road-foes.ts'),
  `${banner}/** The East Road's bestiary: [x, y, w, h, feet x, feet y] on the sheet. */\nexport const ROAD_FRAMES: Record<string, readonly [number, number, number, number, number, number]> = ${JSON.stringify(road.frames)};\n`,
);
writeFileSync(
  join(GEN, 'arms.ts'),
  `${banner}/** What the Colosseum's bosses throw and call up (T-151, T-173): [x, y, w, h, anchor x, anchor y] on the sheet. */\nexport const ARMS_FRAMES: Record<string, readonly [number, number, number, number, number, number]> = ${JSON.stringify(arms.frames)};\n`,
);
writeFileSync(join(GEN, 'scenery.ts'), `${banner}export const SCENERY = ${JSON.stringify(scenery)} as const;\n`);
writeFileSync(
  join(GEN, 'item-icons.ts'),
  `${banner}/** The item icon sheets (T-065, T-175): cell i is CATALOGUE[i]; \`catalogue\` is a hash of the ids it was painted for. */\nexport const ITEM_ICONS = ${JSON.stringify({ ...itemIconsMeta, cell: 24, cols: SHEET_COLS, count: CATALOGUE.length, catalogue: catalogueHash, large: { ...itemIconsLarge, cell: 48 }, world: { ...itemIconsWorld, cell: 16 } })} as const;\n`,
);
writeFileSync(
  join(GEN, 'signs.ts'),
  `${banner}/** The interface's own icons (T-175): a sign's cell is its place in \`keys\`, on the sheet for slots and on the small one. */\nexport const SIGNS = ${JSON.stringify({ ...signsMeta, cell: 24, cols: SIGN_COLS, small: { ...signsSmall, cell: 16 }, keys: SIGN_KEYS })} as const;\n`,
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
// The sandbox's sheets are its own and load with it (T-176).
console.log(`hearth: ${buildHearth(basePrefix).length} sheets, ${Date.now() - t0} ms`);
