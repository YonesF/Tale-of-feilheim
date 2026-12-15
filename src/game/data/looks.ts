/**
 * The wanderer's classes and looks (T-044, D-036): the four classes the "Start your adventure" screen offers, the
 * hair, face, skin and cape options, and the small stat lean each class brings.
 *
 * Node-safe and shared by the art build (`scripts/art/hero-look.ts` paints a layer per option) and the game
 * (`src/game/systems/look.ts` recolours and stacks them). Ids are saved, so never rename one.
 */
import { deepFreeze } from './freeze.ts';

export type ClassId = 'blade' | 'wind' | 'ember' | 'bulwark';

/** Three shades, darkest first, as #rrggbb. */
export type Ramp = readonly string[];

export interface HeroClass {
  id: ClassId;
  name: string;
  /** The skill branch the class leans towards (docs/design/SKILL_TREE.md). */
  branch: string;
  blurb: string;
  /** What the lean does, in the player's words. */
  lean: string;
  /** Cloak shades (darkest first, four) and scarf shades (three) that replace the wanderer's own. */
  cloak: readonly string[];
  scarf: Ramp;
}

/** The class lean: small, readable changes, applied by `PlayerController` and `Game` (T-044). */
export interface ClassLean {
  /** Hearts added to the maximum. */
  extraHearts: number;
  /** Multiplies the run speed. */
  runScale: number;
  /** Multiplies the dash cooldown. */
  dashCooldownScale: number;
  /** Hearts added to what an ember flask heals. */
  flaskBonus: number;
}

export const HERO_CLASSES: readonly HeroClass[] = deepFreeze([
  {
    id: 'blade',
    name: 'Blade',
    branch: 'Blade',
    blurb: 'A captain of the Royal Order. Steel, discipline and a lantern that never went out.',
    lean: 'Balanced: the Order’s own form.',
    cloak: ['#1e2131', '#33374d', '#454962', '#555876'],
    scarf: ['#622427', '#873838', '#a6443c'],
  },
  {
    id: 'wind',
    name: 'Wind',
    branch: 'Wind',
    blurb: 'A scout who learned to move before the blow lands. Quiet cloth, quick feet.',
    lean: 'Dashes recover 20% faster.',
    cloak: ['#18221f', '#263630', '#364a41', '#56695d'],
    scarf: ['#3a3b47', '#55566a', '#7a7b8f'],
  },
  {
    id: 'ember',
    name: 'Ember',
    branch: 'Ember',
    blurb: 'A keeper of the old flame. Embers answer the hand that tends them.',
    lean: 'Ember flasks heal one more heart.',
    cloak: ['#24162a', '#38223f', '#4f3058', '#78557f'],
    scarf: ['#9c4520', '#cf6a2c', '#E88B42'],
  },
  {
    id: 'bulwark',
    name: 'Bulwark',
    branch: 'Bulwark',
    blurb: 'A shield of the gate. Heavier plate, slower step, harder to fell.',
    lean: 'One more heart; runs 6% slower.',
    cloak: ['#1d2430', '#2d3848', '#435167', '#71819a'],
    scarf: ['#3f3321', '#6b5634', '#97794a'],
  },
]);

export const CLASS_LEANS: Readonly<Record<ClassId, ClassLean>> = deepFreeze({
  blade: { extraHearts: 0, runScale: 1, dashCooldownScale: 1, flaskBonus: 0 },
  wind: { extraHearts: 0, runScale: 1, dashCooldownScale: 0.8, flaskBonus: 0 },
  ember: { extraHearts: 0, runScale: 1, dashCooldownScale: 1, flaskBonus: 1 },
  bulwark: { extraHearts: 1, runScale: 0.94, dashCooldownScale: 1, flaskBonus: 0 },
});

export interface LookOption {
  id: string;
  name: string;
}

export interface ColourOption extends LookOption {
  ramp: Ramp;
}

export interface CapeOption extends LookOption {
  /** Souls to buy it; 0 is free. */
  price: number;
}

export const HAIR_STYLES: readonly LookOption[] = deepFreeze([
  { id: 'cropped', name: 'Cropped' },
  { id: 'long', name: 'Long' },
  { id: 'braid', name: 'Braid' },
  { id: 'topknot', name: 'Topknot' },
  { id: 'wild', name: 'Wild' },
  { id: 'shorn', name: 'Shorn' },
  { id: 'curls', name: 'Curls' },
  { id: 'coils', name: 'Coils' },
  { id: 'locs', name: 'Locs' },
  { id: 'bob', name: 'Bob' },
  { id: 'tail', name: 'Ponytail' },
  { id: 'hawk', name: 'Mohawk' },
]);

/** The first ramp is the one the art build paints hair with; the game recolours it to the chosen one. */
export const HAIR_COLOURS: readonly ColourOption[] = deepFreeze([
  { id: 'ash', name: 'Ash', ramp: ['#4a4954', '#75737f', '#a19fa9'] },
  { id: 'raven', name: 'Raven', ramp: ['#121219', '#22222e', '#383846'] },
  { id: 'umber', name: 'Umber', ramp: ['#2c1a12', '#4a2d1c', '#6b4429'] },
  { id: 'auburn', name: 'Auburn', ramp: ['#4a1d14', '#7a3220', '#a8502e'] },
  { id: 'wheat', name: 'Wheat', ramp: ['#7a5f36', '#ab8a52', '#d6b77a'] },
  { id: 'frost', name: 'Frost', ramp: ['#8f93a6', '#c4c7d4', '#eceef4'] },
  { id: 'copper', name: 'Copper', ramp: ['#70251a', '#d9602b', '#ffaf59'] },
  { id: 'honey', name: 'Honey', ramp: ['#ae6928', '#e3ae54', '#ffe59d'] },
  { id: 'chestnut', name: 'Chestnut', ramp: ['#48221b', '#834636', '#ac6743'] },
  { id: 'rose', name: 'Rose', ramp: ['#6d324c', '#cc6e85', '#f6b1ab'] },
  { id: 'indigo', name: 'Indigo', ramp: ['#31294f', '#685295', '#ac95db'] },
  { id: 'sea', name: 'Sea glass', ramp: ['#14454e', '#337d83', '#91d6c6'] },
]);

/** The first ramp is the one the art build paints skin with. */
export const SKIN_TONES: readonly ColourOption[] = deepFreeze([
  { id: 'pale', name: 'Pale', ramp: ['#b58d80', '#dbb3a1', '#f0d3c0'] },
  { id: 'fair', name: 'Fair', ramp: ['#a8765e', '#cc9878', '#e3b897'] },
  { id: 'olive', name: 'Olive', ramp: ['#87603f', '#a87c55', '#c79b6e'] },
  { id: 'bronze', name: 'Bronze', ramp: ['#5f3d27', '#80553a', '#a0704d'] },
  { id: 'umber', name: 'Umber', ramp: ['#3b251a', '#553626', '#734b34'] },
  { id: 'porcelain', name: 'Porcelain', ramp: ['#c49590', '#edc4b4', '#ffe1d4'] },
  { id: 'sand', name: 'Sand', ramp: ['#ae7050', '#d79566', '#f5c593'] },
  { id: 'sienna', name: 'Sienna', ramp: ['#77432e', '#a35c40', '#ca8560'] },
  { id: 'walnut', name: 'Walnut', ramp: ['#4b2c24', '#693d2c', '#91593e'] },
  { id: 'ebony', name: 'Ebony', ramp: ['#271923', '#3d2729', '#583833'] },
]);

export const FACES: readonly LookOption[] = deepFreeze([
  { id: 'plain', name: 'Plain' },
  { id: 'scar', name: 'Scarred' },
  { id: 'paint', name: 'War paint' },
  { id: 'beard', name: 'Beard' },
  { id: 'freckles', name: 'Freckles' },
  { id: 'stache', name: 'Moustache' },
  { id: 'rune', name: 'Rune' },
  { id: 'patch', name: 'Eye patch' },
]);

/** Capes are bought with souls (T-046); 'none' is always owned. */
export const CAPES: readonly CapeOption[] = deepFreeze([
  { id: 'none', name: 'No cape', price: 0 },
  { id: 'mantle', name: 'Ashen Mantle', price: 30 },
  { id: 'long', name: 'Night Cloak', price: 60 },
  { id: 'tattered', name: 'Tattered Banner', price: 90 },
  { id: 'ember', name: 'Emberlined Cape', price: 140 },
  { id: 'royal', name: 'Cape of the Order', price: 220 },
]);

export const EYES: readonly ColourOption[] = deepFreeze([
  { id: 'dark', name: 'Onyx', ramp: ['#080809', '#14151d', '#434152'] },
  { id: 'brown', name: 'Brown', ramp: ['#341714', '#743b24', '#af663b'] },
  { id: 'green', name: 'Green', ramp: ['#0c3122', '#277248', '#62b36d'] },
  { id: 'blue', name: 'Blue', ramp: ['#12304c', '#336fa8', '#80cfff'] },
  { id: 'amber', name: 'Amber', ramp: ['#983617', '#eb8629', '#ffdb67'] },
  { id: 'ice', name: 'Ice', ramp: ['#537f97', '#b0e9f9', '#ffffff'] },
]);

export const DYES: readonly ColourOption[] = deepFreeze([
  { id: 'class', name: 'Class', ramp: ['#1e2131', '#33374d', '#555876'] },
  { id: 'wine', name: 'Wine', ramp: ['#341321', '#702038', '#b7504c'] },
  { id: 'moss', name: 'Moss', ramp: ['#132729', '#265849', '#659769'] },
  { id: 'royal', name: 'Royal', ramp: ['#21163b', '#523379', '#9275b7'] },
  { id: 'azure', name: 'Azure', ramp: ['#101e37', '#21487c', '#6299b6'] },
  { id: 'ivory', name: 'Ivory', ramp: ['#483c37', '#a9967f', '#e8d9ba'] },
]);

export interface HeroLook {
  name?: string;
  eyes?: string;
  dye?: string;
  cls: ClassId;
  hair: string;
  hairColour: string;
  skin: string;
  face: string;
  cape: string;
  /** The class's helm on (hides hair and face) or off. */
  helm: boolean;
}

/** Today's wanderer: the Blade class with its horned helm on and no cape. */
export const DEFAULT_LOOK: HeroLook = deepFreeze({
  cls: 'blade',
  hair: 'cropped',
  hairColour: 'ash',
  skin: 'fair',
  face: 'plain',
  cape: 'none',
  helm: true,
});

const has = (list: readonly LookOption[], id: unknown): id is string => typeof id === 'string' && list.some((o) => o.id === id);

/** Reads a saved look, keeping every valid field and falling back to the default for the rest; null if not a record. */
export function cleanLook(raw: unknown): HeroLook | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? Array.from(r.name.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()).slice(0, 18).join('') : '';
  return {
    ...(name && { name }),
    ...(has(EYES, r.eyes) && r.eyes !== 'dark' && { eyes: r.eyes }),
    ...(has(DYES, r.dye) && r.dye !== 'class' && { dye: r.dye }),
    cls: has(HERO_CLASSES, r.cls) ? (r.cls as ClassId) : DEFAULT_LOOK.cls,
    hair: has(HAIR_STYLES, r.hair) ? r.hair : DEFAULT_LOOK.hair,
    hairColour: has(HAIR_COLOURS, r.hairColour) ? r.hairColour : DEFAULT_LOOK.hairColour,
    skin: has(SKIN_TONES, r.skin) ? r.skin : DEFAULT_LOOK.skin,
    face: has(FACES, r.face) ? r.face : DEFAULT_LOOK.face,
    cape: has(CAPES, r.cape) ? r.cape : DEFAULT_LOOK.cape,
    helm: typeof r.helm === 'boolean' ? r.helm : DEFAULT_LOOK.helm,
  };
}

/** True when the look draws exactly the atlas's own wanderer, so nothing needs repainting. */
export function drawsAsAtlas(look: HeroLook): boolean {
  return (!look.dye || look.dye === 'class') && look.cls === 'blade' && look.helm && look.cape === 'none';
}

export function heroClass(id: ClassId): HeroClass {
  return HERO_CLASSES.find((c) => c.id === id) ?? HERO_CLASSES[0];
}

export function capePrice(id: string): number {
  return CAPES.find((c) => c.id === id)?.price ?? 0;
}
