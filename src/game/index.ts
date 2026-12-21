/**
 * Game entry point — src/main.ts calls startAdventure() when the player presses Begin.
 * (On the portfolio, src/scripts/adventure.ts loaded it on demand as Adventure Mode.)
 */
import gameCss from './game.css?inline';
import { setDreadArt } from './combat/dreads.ts';
import { setHorrorArt } from './combat/horrors.ts';
import { setWretchArt } from './combat/wretches.ts';
import { setFarArt } from './world/far-art.ts';
import { setKeeperSheet } from './combat/keepers.ts';
import { Game, type GameOptions } from './game.ts';
import { loadImage } from './engine/core.ts';
import { ATLAS_URL } from '../generated/atlas.ts';
import { art } from '../generated/art.ts';
import { HERO_LOOK } from '../generated/hero-look.ts';
import { DIG_ART } from '../generated/dig.ts';
import { ITEM_ICONS } from '../generated/item-icons.ts';
import { setBaneSheet } from './world/banes-art.ts';

/** Game styles ship inside this chunk so the page's HTML stays lean; the title's panels use them too (T-047). */
export function injectGameStyles(): void {
  if (document.getElementById('game-css')) return;
  const style = document.createElement('style');
  style.id = 'game-css';
  style.textContent = gameCss;
  document.head.append(style);
}

export async function startAdventure(stage: HTMLElement, opts: GameOptions): Promise<() => void> {
  injectGameStyles();
  const [atlas, sky, far, lights, mid, fog, padPrompt, heroLook, dig, items, vesper, fenFx, castFx, riteFx, cryptFoes, cryptFx, starTiles, starSky, starProps, starFoes, sorenna, starFx, keepers, dreads, horrors, farRoad, wretches, dreadRuns, horrorRuns, wretchRuns, banes] = await Promise.all(
    [ATLAS_URL, art.sky.url, art.far.url, art['far-lights'].url, art.mid.url, art.fog.url, art['pad-prompt'].url, HERO_LOOK.url, DIG_ART.url, ITEM_ICONS.url, art.vesper.url, new URL('./world/vesper-fx.png', import.meta.url).href, new URL('./world/skill-casts.png', import.meta.url).href, new URL('./world/rites.png', import.meta.url).href,
     art['crypt-foes'].url, new URL('./world/crypt-fx.png', import.meta.url).href,
     art['stjernheim-tiles'].url, art['stjernheim-sky'].url, art['stjernheim-props'].url, art['stjernheim-foes'].url, art.sorenna.url, new URL('./world/stjernheim-fx.png', import.meta.url).href,
     new URL('./world/keepers.png', import.meta.url).href, new URL('./world/dreads.png', import.meta.url).href,
     new URL('./world/horrors.png', import.meta.url).href, new URL('./world/far-road.png', import.meta.url).href,
     new URL('./world/wretches.png', import.meta.url).href, new URL('./world/dreads-run.png', import.meta.url).href,
     new URL('./world/horrors-run.png', import.meta.url).href, new URL('./world/wretches-run.png', import.meta.url).href,
     new URL('./world/banes.png', import.meta.url).href].map(loadImage),
  );
  setKeeperSheet(keepers);
  setDreadArt(dreads, dreadRuns);
  setHorrorArt(horrors, horrorRuns);
  setFarArt(farRoad);
  setWretchArt(wretches, wretchRuns);
  setBaneSheet(banes);
  const game = new Game(stage, { atlas, sky, far, lights, mid, fog, padPrompt, heroLook, dig, items, vesper, fenFx, castFx, riteFx,
    crypt: { foes: cryptFoes, fx: cryptFx },
    stars: { tiles: starTiles, sky: starSky, props: starProps, foes: starFoes, sorenna, fx: starFx } }, opts);
  game.start();
  // Dev-only handle for debugging from the console; stripped from production builds.
  if (import.meta.env.DEV) (window as unknown as { __game?: Game }).__game = game;
  return () => game.destroy();
}
