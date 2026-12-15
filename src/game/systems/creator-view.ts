/**
 * What "Start your adventure" draws (T-051, D-042): the markup, its pixel icons and the altar the wanderer stands on.
 * Pure, so the tests read it without a browser; creator.ts mounts it, wires it and paints the preview.
 * Every option stays visible and is a real radio: colours show as pixel swatches, and each field names its choice.
 */
import {
  CAPES, DYES, EYES, FACES, HAIR_COLOURS, HAIR_STYLES, HERO_CLASSES, SKIN_TONES, heroClass,
  type CapeOption, type ClassId, type ColourOption, type HeroLook, type LookOption,
} from '../data/looks.ts';
import { CLASS_SKILL, SKILLS } from '../data/skills.ts';
import { esc } from './widgets.ts';

/**
 * A pixel icon from rows of text: '#' is the outline tone, '+' the fill tone (`.px-fill`), anything else is empty.
 * One rect per run, drawn with crisp edges, so it scales by whole pixels like the rest of the art.
 */
export function pxSvg(rows: readonly string[], cls = 'px-icon'): string {
  const w = rows[0].length;
  if (rows.some((r) => r.length !== w)) throw new Error('pxSvg: ragged rows');
  let line = '';
  let fill = '';
  rows.forEach((row, y) => {
    for (const m of row.matchAll(/#+|\++/g)) {
      const rect = `<rect x="${m.index}" y="${y}" width="${m[0].length}" height="1"/>`;
      if (m[0][0] === '#') line += rect;
      else fill += rect;
    }
  });
  return `<svg class="${cls}" viewBox="0 0 ${w} ${rows.length}" width="${w}" height="${rows.length}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${line}${fill ? `<g class="px-fill">${fill}</g>` : ''}</svg>`;
}

export const CLASS_ICONS: Readonly<Record<ClassId, readonly string[]>> = {
  blade: [
    '....#....',
    '...#+#...',
    '...#+#...',
    '...#+#...',
    '...#+#...',
    '...#+#...',
    '.#######.',
    '....#....',
    '....#....',
    '...###...',
    '....#....',
  ],
  wind: [
    '....###..',
    '.......#.',
    '#......#.',
    '.######..',
    '.........',
    '########.',
    '........#',
    '.....#..#',
    '......##.',
    '.........',
    '.........',
  ],
  ember: [
    '....#....',
    '....##...',
    '...###...',
    '..####.#.',
    '..#####..',
    '.###+###.',
    '.##+++##.',
    '##+++++##',
    '##++#++##',
    '.##+++##.',
    '..#####..',
  ],
  bulwark: [
    '#########',
    '#+++#+++#',
    '#+++#+++#',
    '#+++#+++#',
    '#########',
    '#+++#+++#',
    '.#++#++#.',
    '.#++#++#.',
    '..#+#+#..',
    '...###...',
    '....#....',
  ],
};

const LOCK = pxSvg([
  '..###..',
  '.#...#.',
  '.#...#.',
  '#######',
  '###.###',
  '###.###',
  '#######',
], 'px-icon cr-lock');

const DIAMOND = pxSvg([
  '...#...',
  '..#+#..',
  '.#+++#.',
  '#+++++#',
  '.#+++#.',
  '..#+#..',
  '...#...',
], 'px-icon cr-diamond');

/** The top-left corner ornament; CSS mirrors it into the other three corners. */
const CORNER = pxSvg([
  '###########',
  '#+++++++++#',
  '#+#########',
  '#+#........',
  '#+#.###....',
  '#+#.#+#....',
  '#+#.###....',
  '#+#........',
  '#+#........',
  '#+#........',
  '###........',
], 'cr-corner');

const RULE = `<div class="cr-rule" aria-hidden="true">${DIAMOND}</div>`;

// ── The altar ───────────────────────────────────────────────────────────
/** The preview canvas in art pixels; CSS scales it by whole numbers. */
export const ALTAR = { w: 56, h: 48 } as const;
/** Where the 20×24 wanderer frame is drawn, so its feet rest on the plinth's top step. */
export const HERO_AT = { x: 18, y: 15 } as const;
/** The plinth's top row, where the wanderer stands. */
export const PLINTH_TOP = 38;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const GLOW = ['#141117', '#1c1418', '#261819'] as const;

/**
 * The altar behind the preview, as [x, y, colour] pixels: an ember glow dithered by a 4×4 Bayer matrix, a three-step
 * stone plinth with a gold rune, and a candle at each end. It never changes, so it is painted once.
 */
export function altarPixels(): Array<[number, number, string]> {
  const px = new Map<string, [number, number, string]>();
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < ALTAR.w && y < ALTAR.h) px.set(`${x},${y}`, [x, y, c]);
  };
  const row = (y: number, x0: number, x1: number, c: string) => { for (let x = x0; x <= x1; x++) put(x, y, c); };
  for (let y = 0; y < ALTAR.h; y++) {
    for (let x = 0; x < ALTAR.w; x++) {
      const t = 1 - Math.hypot((x - 27.5) / 25, (y - 27) / 22);
      const level = Math.floor(t * 3 + (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5));
      if (level > 0) put(x, y, GLOW[Math.min(level, 3) - 1]);
    }
  }
  // Candlelight: a dithered warm halo around each flame, under everything else.
  for (const cx of [8.5, 46.5]) {
    for (let y = PLINTH_TOP - 5; y <= PLINTH_TOP + 2; y++) {
      for (let x = Math.floor(cx - 4); x <= Math.ceil(cx + 4); x++) {
        const t = 1 - Math.hypot((x - cx) / 4, (y - (PLINTH_TOP - 1)) / 3.5);
        if (t > 0 && t * 2 + BAYER[(y % 4) * 4 + (x % 4)] / 16 > 1) put(x, y, '#2a1b1a');
      }
    }
  }
  // Top step: a lit edge, its face, and a dark lip.
  row(PLINTH_TOP, 11, 44, '#7a7889');
  row(PLINTH_TOP + 1, 10, 45, '#5d5c70');
  row(PLINTH_TOP + 2, 10, 45, '#4a495d');
  row(PLINTH_TOP + 3, 10, 45, '#24232e');
  // The wanderer's shadow on the top step.
  row(PLINTH_TOP, 21, 34, '#55546a');
  // The block: stone courses with mortar, in shadow under the lip, lit on the left and shaded on the right.
  for (let y = PLINTH_TOP + 4; y <= PLINTH_TOP + 7; y++) {
    row(y, 12, 43, y === PLINTH_TOP + 4 ? '#2c2b3a' : '#383748');
    row(y, 12, 13, '#4a495c');
    row(y, 42, 43, '#272632');
    for (const m of y === PLINTH_TOP + 5 ? [19, 36] : y === PLINTH_TOP + 7 ? [23, 32] : []) put(m, y, '#262532');
  }
  // A gold rune at the centre: a small pixel diamond.
  row(PLINTH_TOP + 4, 27, 28, '#c5a46d');
  row(PLINTH_TOP + 5, 26, 29, '#a08050');
  row(PLINTH_TOP + 5, 27, 28, '#e3c891');
  row(PLINTH_TOP + 6, 27, 28, '#6b5634');
  // Base step.
  row(PLINTH_TOP + 8, 7, 48, '#4a495c');
  row(PLINTH_TOP + 9, 7, 48, '#2e2d3a');
  // Candles on the base step's ends, two pixels wide: lit wax, a wick and a two-tone flame.
  for (const cx of [8, 46]) {
    for (let y = PLINTH_TOP + 3; y <= PLINTH_TOP + 7; y++) {
      put(cx, y, '#e7dfce');
      put(cx + 1, y, '#bdb39f');
    }
    put(cx + 1, PLINTH_TOP + 4, '#e7dfce');
    put(cx, PLINTH_TOP + 2, '#3c2e19');
    row(PLINTH_TOP + 1, cx, cx + 1, '#e88b42');
    put(cx, PLINTH_TOP, '#f6b462');
    put(cx + 1, PLINTH_TOP, '#e88b42');
    put(cx, PLINTH_TOP - 1, '#f6b462');
  }
  return [...px.values()];
}

// ── Markup ──────────────────────────────────────────────────────────────
type Option = LookOption & Partial<ColourOption> & Partial<CapeOption>;

function radio(o: Option, on: boolean, cls: string, inner: string, extra = ''): string {
  return `<button type="button" class="cr-opt ${cls}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-value="${esc(o.id)}" data-name="${esc(o.name)}"${extra}>${inner}</button>`;
}

function field(name: string, label: string, value: string, values: readonly Option[], opt: (o: Option, on: boolean) => string, kind: string): string {
  const id = `creator-${name}-label`;
  return `<div class="cr-field cr-field--${kind}">
    <div class="cr-field-head"><span class="cr-label" id="${id}">${esc(label)}</span><span class="cr-value" data-creator-value="${esc(name)}">${esc(values.find((o) => o.id === value)?.name ?? '')}</span></div>
    <div class="cr-options" role="radiogroup" aria-labelledby="${id}" data-setting="${esc(name)}">${values.map((o) => opt(o, o.id === value)).join('')}</div>
  </div>`;
}

const words = (name: string, label: string, value: string, values: readonly LookOption[]) =>
  field(name, label, value, values, (o, on) => radio(o, on, 'cr-word', esc(o.name)), 'words');

/** A colour is a pixel swatch named by its label, its tooltip and the field's value text, never by sight alone. */
const swatches = (name: string, label: string, value: string, values: readonly ColourOption[]) =>
  field(name, label, value, values, (o, on) => radio(o, on, 'cr-swatch', '<span class="cr-chip" aria-hidden="true"></span>',
    ` aria-label="${esc(o.name)}" title="${esc(o.name)}" style="--c1:${esc(o.ramp![0])};--c2:${esc(o.ramp![1])};--c3:${esc(o.ramp![2])}"`), 'swatches');

/** Capes owned can be chosen; the others show a padlock and their price, and stay locked (T-046, D-038). */
const capes = (value: string, owned: ReadonlySet<string>) =>
  field('cape', 'Cape', value, CAPES, (o, on) => owned.has(o.id)
    ? radio(o, on, 'cr-cape', `<span class="cr-cape-name">${esc(o.name)}</span><span class="cr-cape-cost">${o.price ? 'Owned' : 'Free'}</span>`)
    : radio(o, on, 'cr-cape', `<span class="cr-cape-name">${esc(o.name)}</span><span class="cr-cape-cost">${LOCK}${o.price} souls</span>`,
      ` aria-disabled="true" data-locked aria-label="${esc(o.name)}, locked: ${o.price} souls"`), 'capes');

/** The one note under the choices: what the helm hides, and where locked capes are sold while any are locked. */
export function creatorNote(look: HeroLook, owned: ReadonlySet<string>): string {
  const helm = look.helm ? 'The helm hides hair and face.' : 'Helm off: hair and face show.';
  return CAPES.every((c) => owned.has(c.id)) ? helm : `${helm} Locked capes are sold at the Cloakwright's stall.`;
}

export const classSkill = (cls: ClassId) => SKILLS[CLASS_SKILL[cls]].name;

/** The whole screen for `look`, with `owned` capes unlocked. */
export function renderCreator(look: HeroLook, owned: ReadonlySet<string>): string {
  const cls = heroClass(look.cls);
  return `${['tl', 'tr', 'bl', 'br'].map((c) => `<span class="cr-corner-at cr-corner-at--${c}" aria-hidden="true">${CORNER}</span>`).join('')}
    <div class="creator-frame">
      <header class="creator-header">
        <span class="kicker">Tale of Feiliheim</span>
        <h1 id="creator-title">Create your wanderer</h1>
      </header>
      ${RULE}
      <div class="creator-body">
        <section class="creator-hero" aria-labelledby="creator-class-label">
          <h2 id="creator-class-label"><span>01</span> Choose your calling</h2>
          <figure class="creator-altar">
            <canvas width="${ALTAR.w}" height="${ALTAR.h}" data-creator-preview role="img" aria-label="${esc(cls.name)} wanderer preview"></canvas>
            <figcaption id="creator-class-about">
              <strong data-creator-class-name>${esc(cls.name)}</strong>
              <p data-creator-blurb>${esc(cls.blurb)}</p>
              <p class="creator-lean">${DIAMOND}<span data-creator-lean>${esc(cls.lean)}</span></p>
              <p class="creator-skill">Skill · <span data-creator-skill>${esc(classSkill(cls.id))}</span></p>
            </figcaption>
          </figure>
          <div class="creator-class-list" role="radiogroup" aria-labelledby="creator-class-label" aria-describedby="creator-class-about" data-setting="cls">
            ${HERO_CLASSES.map((c) => radio(c, c.id === look.cls, 'creator-class', `${pxSvg(CLASS_ICONS[c.id])}<span>${esc(c.name)}</span>`)).join('')}
          </div>
          <div class="cr-identity">
            <label for="cr-name">Name</label>
            <input id="cr-name" type="text" data-creator-name maxlength="18" autocomplete="off" spellcheck="false" placeholder="Wanderer" value="${esc(look.name ?? '')}">
            <button type="button" class="btn btn--sm" data-shuffle>Random look</button>
            <button type="button" class="btn btn--sm" data-undo disabled>Undo</button>
          </div>
          <p class="creator-note" data-creator-note>${esc(creatorNote(look, owned))}</p>
        </section>
        <section class="creator-look" aria-labelledby="creator-look-label">
          <h2 id="creator-look-label"><span>02</span> Appearance<canvas width="20" height="24" aria-hidden="true" data-creator-mini></canvas></h2>
          <div class="creator-panel">
            ${words('hair', 'Hair style', look.hair, HAIR_STYLES)}
            ${swatches('hairColour', 'Hair colour', look.hairColour, HAIR_COLOURS)}
            ${swatches('skin', 'Skin tone', look.skin, SKIN_TONES)}
            <div class="cr-colours">
              ${swatches('eyes', 'Eyes', look.eyes ?? 'dark', EYES)}
              ${swatches('dye', 'Outfit', look.dye ?? 'class', DYES)}
            </div>
            <div class="cr-pair">
              ${words('face', 'Face', look.face, FACES)}
              <div class="cr-field cr-field--helm">
                <div class="cr-field-head"><span class="cr-label" id="creator-helm-label">Class helm</span></div>
                <button type="button" class="cr-opt cr-switch" role="switch" aria-checked="${look.helm}" aria-labelledby="creator-helm-label" data-setting="helm"><span class="cr-switch-knob" aria-hidden="true"></span><span class="g-switch-text">${look.helm ? 'On' : 'Off'}</span></button>
              </div>
            </div>
            ${capes(look.cape, owned)}
          </div>
        </section>
      </div>
      ${RULE}
      <footer class="creator-footer">
        <button type="button" class="btn" data-creator-back>Back</button>
        <p class="creator-controls" data-creator-controls></p>
        <button type="button" class="btn btn--primary" data-creator-begin>Begin journey</button>
      </footer>
    </div>`;
}
