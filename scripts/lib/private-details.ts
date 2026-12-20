/**
 * Keeps the portfolio's private details out of the desktop edition (T-130, D-110). What to look for comes from its
 * profile, projects and journey, read when a package is made, so a detail added to those is looked for from then on.
 * The rest of src/content/ is kept out by the build itself (vite.desktop.config.ts).
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { basename, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The portfolio's pictures, logos and CV. The game uses none of them. */
const ASSETS = fileURLToPath(new URL('../../public/assets/', import.meta.url));

/** What the desktop game says on purpose: its maker in the credits, and whose narration voice the film has. */
export const SAID_ON_PURPOSE: readonly string[] = [
  'A game by</dt><dd>Yones Feili</dd>',
  '© 2026 Yones Feili. All rights reserved.',
  '"repository": "YonesF/YonesF-Tale-of-feilheim-releases"',
  'by:`Google`',
  'Gemini 3.8 Flash TTS by Google',
  'Google Gemini API terms',
  '"author": "Yones Feili"',
];

/** Files read as text. Anything else (pictures, fonts, the film) is searched byte by byte, for what its tags may say. */
const TEXT = new Set(['.cjs', '.css', '.html', '.js', '.json', '.svg', '.txt']);
/** The shortest text or name looked for in those: a shorter one turns up in 28 MB of pictures by chance. */
const MIN_IN_BYTES = 8;

/** Fields that hold ordinary words, which the game may use for its own things. */
const ORDINARY = new Set(
  ['id', 'kind', 'sort', 'landmark', 'year', 'category', 'tier', 'tech', 'skills', 'icon', 'label', 'fit', 'position', 'languages', 'focus'],
);

/**
 * The portfolio's texts and names that are only a year, or a word the game uses for something of its own: its picture
 * atlas, Electron's shell. A new word that stops a package is added here once someone has looked at where it stands.
 */
const COMMON = /^(?:\d{4}|atlas|expo|ratio|shell)$/i;

export function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name));
}

/** Every text in a value, however deep, but for the ordinary words. */
function* texts(value: unknown): Generator<string> {
  if (typeof value === 'string') yield value;
  else if (value && typeof value === 'object') {
    for (const [field, inner] of Object.entries(value)) if (!ORDINARY.has(field)) yield* texts(inner);
  }
}

/** What to look for, read from the portfolio. */
export interface PrivateDetails {
  /** The texts that name or describe a person, their work or an employer, and the names of the portfolio's files. */
  texts: string[];
  /**
   * The names in them as people write them, whole words in any case: "University of Agder (UiA)" is also the University
   * of Agder, and UiA. The desktop town's words get rewritten by hand, and a slip there should stop a package too.
   */
  names: RegExp;
}

export async function privateDetails(): Promise<PrivateDetails> {
  // src/lib/url.ts reads Vite's import.meta.env, which Node has not (TD-020).
  const hook = registerHooks({
    load(url, context, next) {
      if (!url.endsWith('/src/lib/url.ts')) return next(url, context);
      return { format: 'module', shortCircuit: true, source: 'export const withBase = (p) => p;' };
    },
  });
  try {
    const [{ profile }, { projects }, { journey }] = await Promise.all([
      import('../../src/content/profile.ts'),
      import('../../src/content/projects.ts'),
      import('../../src/content/journey.ts'),
    ]);
    const number = profile.phone?.href.replace(/\D/g, '') ?? '';
    const found = [...texts([profile, projects, journey]), ...filesIn(ASSETS).map((f) => basename(f)), number];
    const named = [
      ...profile.name.split(' '),
      profile.email.split('@')[0],
      ...profile.socials.map((s) => (s.handle ?? '').replace('@', '')),
      ...[...journey.map((j) => j.org), ...projects.map((p) => p.title)].flatMap((name) => name.split(/ — | for |[()]/)),
      ...[...journey, ...projects].map((entry) => entry.id),
    ].map((name) => name.trim());
    const words = named.filter((name) => name.length >= 3 && !COMMON.test(name)).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // The end of the phone number, with or without spaces and the country's code.
    if (number) words.push([...number.slice(-8)].join('[ .-]?'));
    return {
      texts: [...new Set(found.filter((t) => t.length >= 4 && !COMMON.test(t)))],
      names: new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...new Set(words)].join('|')})(?![\\p{L}\\p{N}])`, 'giu'),
    };
  } finally {
    hook.deregister();
  }
}

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

/** What is wrong with `files`, one line each, named from `folder`; empty when nothing private is in them. */
export async function findPrivateDetails(
  files: readonly string[],
  folder: string,
  user = basename(process.env.USERPROFILE ?? ''),
): Promise<string[]> {
  const look = await privateDetails();
  const assets = new Set(filesIn(ASSETS).map((f) => sha(readFileSync(f))));
  const here = user ? new RegExp(`[\\\\/]Users[\\\\/]+${user.replace(/\W/g, '.')}\\b`, 'i') : null;
  const wrong: string[] = [];
  for (const file of files) {
    const name = relative(folder, file);
    const bytes = readFileSync(file);
    const isText = TEXT.has(extname(file).toLowerCase());
    // latin1 gives one character for each byte; a text is turned into bytes the same way before it is looked for.
    let text = bytes.toString(isText ? 'utf8' : 'latin1');
    for (const said of SAID_ON_PURPOSE) text = text.replaceAll(said, '');
    if (assets.has(sha(bytes))) wrong.push(`${name} is one of the portfolio's files`);
    // Told without repeating the detail, since this ends up in a terminal or a log.
    const texts = look.texts.filter((t) => text.includes(isText ? t : Buffer.from(t).toString('latin1')));
    for (const [what, found] of [['text', texts], ['name', new Set(text.match(look.names))]] as const) {
      for (const t of found) {
        if (isText || t.length >= MIN_IN_BYTES) wrong.push(`${name} holds a ${what} of the portfolio that starts with "${t.slice(0, 3)}…"`);
      }
    }
    // The licence texts name their authors' addresses, as they must.
    if (isText && !/licen[cs]es/i.test(name) && /[\w.%+-]+@[\w-]+\.[a-z]{2,}/i.test(text)) wrong.push(`${name} holds an email address`);
    if (here?.test(text)) wrong.push(`${name} holds a path on this computer`);
  }
  return wrong;
}
