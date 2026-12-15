/**
 * Builds the game for the desktop edition (T-130, D-110): vite.config.ts with the portfolio left out. The web edition's
 * town opens panels about a person, their work and their employers; none of that belongs in a game people download.
 * `npm run desktop` (scripts/desktop.ts) runs this build, and checks the finished package again for personal details.
 */
import { fileURLToPath } from 'node:url';
import { defineConfig, mergeConfig, normalizePath, type Plugin } from 'vite';
import web from './vite.config.ts';

const ROOT = normalizePath(fileURLToPath(new URL('.', import.meta.url)));

/** Files of the web edition, and what the desktop edition reads in their place. */
export const SWAPS: Readonly<Record<string, string>> = Object.freeze({
  'src/content/town.ts': 'src/desktop/town.ts',
  'src/content/journey.ts': 'src/desktop/journey.ts',
  'src/content/skills.ts': 'src/desktop/skills.ts',
  'src/game/systems/panels.ts': 'src/desktop/panels.ts',
  // The MP4 is there for browsers without VP9. The desktop game brings its own Chromium, so 42 MB stay at home.
  'src/film/opening.mp4?url': 'src/film/opening.webm?url',
});

/** The game's own words in src/content/. Everything else there is the portfolio, and so is a file that comes later. */
const OWN_WORDS = new Set(['src/content/achievements.ts', 'src/content/strings.ts']);

/** Whether a file of the project belongs to the web edition alone. The build stops if one finds another way in. */
export const isLeftOut = (file: string): boolean =>
  Object.hasOwn(SWAPS, file) || file === 'src/lib/url.ts' || (file.startsWith('src/content/') && !OWN_WORDS.has(file));

/**
 * What only the portfolio's panels use of two files that `npm run art` writes for both editions: LinkedIn's mark, and
 * which of the owner's tools has which icon.
 */
const CUTS: Readonly<Record<string, RegExp>> = {
  'src/generated/ui-icons.ts': /<symbol id=\\"px-linkedin\\".*?<\/symbol>/,
  'src/generated/art.ts': /"item:[^"]+":\d+,/g,
};

/** The files that differ. Vite keeps a worker's plugins apart from the page's, so each gets one (`page`: the page's). */
function desktopEdition(page: boolean): Plugin {
  const swaps = new Map(Object.entries(SWAPS).map(([web, desktop]) => [ROOT + web, ROOT + desktop]));
  return {
    name: 'desktop-edition',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      const found = await this.resolve(source, importer, { ...options, skipSelf: true });
      return (found && swaps.get(normalizePath(found.id))) ?? null;
    },
    transform(code, id) {
      const cut = CUTS[normalizePath(id).replace(ROOT, '')];
      if (!cut) return null;
      const rest = code.replace(cut, '');
      if (rest === code) this.error('What the desktop edition cuts out of this file is no longer written there like that.');
      return { code: rest, map: null };
    },
    generateBundle() {
      const inside = new Set([...this.getModuleIds()].map((id) => normalizePath(id).replace(ROOT, '')));
      const wrong = [...inside].filter(isLeftOut);
      if (wrong.length) this.error(`The desktop edition leaves these out, but something still imports them: ${wrong.join(', ')}`);
      const missing = page ? Object.values(SWAPS).filter((file) => !inside.has(file)) : [];
      if (missing.length) this.error(`The desktop edition should use these, but nothing imports them: ${missing.join(', ')}`);
    },
  };
}

export default mergeConfig(
  web,
  defineConfig({
    plugins: [desktopEdition(true)],
    worker: { plugins: () => [desktopEdition(false)] },
    build: {
      outDir: 'release/game',
      emptyOutDir: true,
      // public/assets holds the portfolio's pictures, so scripts/desktop.ts copies only what the game uses.
      copyPublicDir: false,
    },
  }),
);
