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
]);

/** The first ramp is the one the art build paints hair with; the game recolours it to the chosen one. */
export const HAIR_COLOURS: readonly ColourOption[] = deepFreeze([
  { id: 'ash', name: 'Ash', ramp: ['#4a4954', '#75737f', '#a19fa9'] },
  { id: 'raven', name: 'Raven', ramp: ['#121219', '#22222e', '#383846'] },
  { id: 'umber', name: 'Umber', ramp: ['#2c1a12', '#4a2d1c', '#6b4429'] },
  { id: 'auburn', name: 'Auburn', ramp: ['#4a1d14', '#7a3220', '#a8502e'] },
  { id: 'wheat', name: 'Wheat', ramp: ['#7a5f36', '#ab8a52', '#d6b77a'] },
  { id: 'frost', name: 'Frost', ramp: ['#8f93a6', '#c4c7d4', '#eceef4'] },
]);

/** The first ramp is the one the art build paints skin with. */
export const SKIN_TONES: readonly ColourOption[] = deepFreeze([
  { id: 'pale', name: 'Pale', ramp: ['#b58d80', '#dbb3a1', '#f0d3c0'] },
  { id: 'fair', name: 'Fair', ramp: ['#a8765e', '#cc9878', '#e3b897'] },
  { id: 'olive', name: 'Olive', ramp: ['#87603f', '#a87c55', '#c79b6e'] },
  { id: 'bronze', name: 'Bronze', ramp: ['#5f3d27', '#80553a', '#a0704d'] },
  { id: 'umber', name: 'Umber', ramp: ['#3b251a', '#553626', '#734b34'] },
]);

export const FACES: readonly LookOption[] = deepFreeze([
  { id: 'plain', name: 'Plain' },
  { id: 'scar', name: 'Scarred' },
  { id: 'paint', name: 'War paint' },
  { id: 'beard', name: 'Beard' },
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

export interface HeroLook {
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
  return {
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
  return look.cls === 'blade' && look.helm && look.cape === 'none';
}

export function heroClass(id: ClassId): HeroClass {
  return HERO_CLASSES.find((c) => c.id === id) ?? HERO_CLASSES[0];
}

export function capePrice(id: string): number {
  return CAPES.find((c) => c.id === id)?.price ?? 0;
}
