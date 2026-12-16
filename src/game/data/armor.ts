import type { ClassId } from './looks.ts';

import { BOONS, type Boon } from './set-boons.ts';
export const SLOTS = ['helmet', 'chestplate', 'leggings', 'boots'] as const;
export type Slot = typeof SLOTS[number];
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const;
export const GEMS = ['#d7cabb', '#8ce9a2', '#83ccff', '#e0a2ff', '#ffcb53'];
export interface Armor {
  owned: string[];
  equipped: Partial<Record<Slot, string>>;
}
export interface Bonus {
  set?: Boon;
  /** What the smiths' works add beyond the four stats (T-142). Units as in data/havens.ts. */
  forge?: { opener: number; finisher: number; magic: number; shield: number; dash: number };
  hearts: number;
  speed: number;
  haste: number;
  blade: number;
}
export interface Suit {
  key: string;
  name: string;
  affinity: ClassId;
  tier: number;
  shape: number;
  colors: string;
  // Each row is helmet, chestplate, leggings, boots. Units are hearts, run %, skill haste %, blade damage.
  stats: [number, number, number, number][];
}
export const SUITS: Suit[] = [
  {key:'watch', name:'Old Watch', affinity:'blade', tier:0, shape:0, colors:'36303c 62505a a48671 dfbf91 e48544',
    stats:[[0,-1,2,0],[1,-9,0,0],[0,2,0,0],[0,4,0,0]]},
  {key:'reed', name:'Reedrunner', affinity:'wind', tier:0, shape:1, colors:'192a32 344748 597469 a3b488 e8ae58',
    stats:[[0,1,1,0],[0,3,1,0],[0,4,-1,0],[0,6,-2,0]]},
  {key:'cinder', name:'Kiln Keeper', affinity:'ember', tier:0, shape:2, colors:'3a202a 703238 a94732 d98548 ffda84',
    stats:[[0,0,3,0],[0,-3,5,0],[0,-2,4,0],[0,2,2,0]]},
  {key:'iron', name:'Iron Pilgrim', affinity:'bulwark', tier:0, shape:3, colors:'212132 454359 74798c b9bfc4 f8b845',
    stats:[[1,-8,0,0],[1,-6,0,0],[1,-9,0,0],[1,-10,0,0]]},
  {key:'thorn', name:'Thorn Knight', affinity:'blade', tier:1, shape:4, colors:'30192e 65233b a03545 f48b74 ffc562',
    stats:[[0,2,3,0],[0,-8,0,1],[1,-4,0,0],[0,6,1,0]]},
  {key:'veil', name:'Mist Veil', affinity:'wind', tier:1, shape:5, colors:'132439 225064 419592 9eded0 f6db88',
    stats:[[0,4,1,0],[1,-2,0,0],[0,6,0,0],[0,8,0,0]]},
  {key:'vigil', name:'Bell Vigil', affinity:'bulwark', tier:1, shape:6, colors:'352237 693e35 aa703e f4cb7d 91ebda',
    stats:[[1,-4,0,0],[2,-10,0,0],[1,-5,2,0],[1,-3,0,0]]},
  {key:'oracle', name:'Frost Oracle', affinity:'ember', tier:2, shape:7, colors:'1b274a 375c94 6aafe1 d8f6ff 87ffed',
    stats:[[0,2,6,0],[1,0,5,0],[0,4,4,0],[0,7,3,0]]},
  {key:'wolf', name:'Ashen Wolf', affinity:'blade', tier:2, shape:8, colors:'242237 4a4455 948497 e7d6bb ff623a',
    stats:[[1,0,1,0],[0,-2,3,1],[1,1,0,0],[0,10,0,0]]},
  {key:'eclipse', name:'Eclipse', affinity:'wind', tier:3, shape:9, colors:'231938 4e327e 8854bc dbacff fbe277',
    stats:[[0,5,5,0],[1,6,2,0],[0,8,4,0],[0,11,3,0]]},
  {key:'bastion', name:'Grave Bastion', affinity:'bulwark', tier:3, shape:10, colors:'122137 274360 497e90 b8e6db ffce68',
    stats:[[1,0,4,0],[2,-4,5,0],[1,0,4,0],[1,3,0,0]]},
  {key:'dawn', name:'Lost Sovereign', affinity:'ember', tier:4, shape:11, colors:'492338 985036 df973d fff2ae 96fff9',
    stats:[[1,2,6,0],[1,0,4,1],[1,5,3,0],[1,8,2,0]]},
  {key:'censer', name:'Ash Cantor', affinity:'ember', tier:1, shape:12, colors:'261528 522039 9d3941 da7862 ffc364',
    stats:[[0,0,5,0],[1,-4,3,0],[0,1,4,0],[0,4,3,0]]},
  {key:'raven', name:'Raven Spy', affinity:'wind', tier:2, shape:13, colors:'17132d 342c55 585186 b1acca 91f9ee',
    stats:[[0,4,3,0],[1,2,1,0],[0,7,2,0],[0,9,1,0]]},
  {key:'ossuary', name:'Ossuary Guard', affinity:'bulwark', tier:2, shape:14, colors:'211923 4a3740 937865 f2dcaa 91edb5',
    stats:[[1,-2,3,0],[2,-6,0,0],[1,-2,3,0],[1,1,0,0]]},
  {key:'briar', name:'Briar Baron', affinity:'blade', tier:3, shape:15, colors:'231427 52213b 933142 e57a6e ffc447',
    stats:[[1,1,2,0],[0,1,4,1],[1,3,1,0],[0,10,3,0]]},
  {key:'pyre', name:'Black Pyre', affinity:'ember', tier:3, shape:16, colors:'17121e 382339 74506a b77a8c ff6b24',
    stats:[[0,3,7,0],[1,1,6,0],[1,0,5,0],[0,8,4,0]]},
  {key:'regent', name:'Blood Regent', affinity:'blade', tier:4, shape:17, colors:'150f21 34223c 625574 b5b8de ff324b',
    stats:[[1,4,3,0],[1,2,2,1],[1,5,2,0],[1,9,1,0]]},
  {key:'harrier', name:'Storm Harrier', affinity:'wind', tier:4, shape:18, colors:'081c2b 18415a 277993 9cd3df 50ffcf',
    stats:[[1,5,3,0],[1,6,4,0],[1,7,3,0],[0,13,4,0]]},
  {key:'saint', name:'Hollow Saint', affinity:'bulwark', tier:4, shape:19, colors:'18162a 383053 685d93 b3a4be bd78ff',
    stats:[[1,2,4,0],[2,0,4,0],[1,3,4,0],[1,6,2,0]]},
  {key:'vestry', name:'Ash Vespers', affinity:'blade', tier:2, shape:20, colors:'22151e 58313a 975145 db975f ffc670',
    stats:[[0,1,2,0],[0,-4,1,1],[1,0,1,0],[0,7,0,0]]},
  {key:'wake', name:'Pale Wake', affinity:'wind', tier:2, shape:21, colors:'101e2c 20444e 438582 9edfc9 ffe6a9',
    stats:[[0,3,3,0],[1,-1,4,0],[0,4,2,0],[0,9,0,0]]},
  {key:'equinox', name:'Starless Choir', affinity:'ember', tier:3, shape:22, colors:'19132c 362c52 7752a3 c7bafa 86e6ff',
    stats:[[0,2,6,0],[1,-2,7,0],[1,0,3,0],[0,6,4,0]]},
  {key:'votive', name:'Sunless Crown', affinity:'bulwark', tier:3, shape:23, colors:'241523 5f3442 ad6746 f7cd83 fff1b0',
    stats:[[1,0,3,0],[1,-5,1,1],[1,-1,4,0],[1,4,1,0]]},
];
export const PIECES = SUITS.flatMap(suit => SLOTS.map((slot, i) => {
  const [hearts,speed,haste,blade] = suit.stats[i];
  return { id: suit.key + '.' + slot, slot, suit, hearts, speed, haste, blade };
}));
export type Piece = typeof PIECES[number];
const catalog = new Map(PIECES.map(p => [p.id,p]));
export const piece = (id?: string) => id ? catalog.get(id) : undefined;
export const slotName = (s: Slot) => s[0].toUpperCase() + s.slice(1);
export const armorName = (p: Piece) => p.suit.name + ' ' + slotName(p.slot);

export function starterArmor(cls: ClassId): Armor {
  return {owned: PIECES.filter(p => !p.suit.tier && p.suit.affinity === cls).map(p => p.id), equipped:{}};
}

export function cleanArmor(value: unknown, cls: ClassId): Armor {
  const a = starterArmor(cls);
  if (!value || typeof value !== 'object') return a;
  const { owned, equipped } = value as Armor;
  if (Array.isArray(owned)) {
    for (const id of owned) if (catalog.has(id) && !a.owned.includes(id)) a.owned.push(id);
  }
  for (const slot of SLOTS) {
    const id = equipped?.[slot];
    if (id && piece(id)?.slot === slot && a.owned.includes(id)) a.equipped[slot] = id;
  }
  return a;
}

export function bonus(p: Piece, cls: ClassId): Bonus {
  return { hearts:p.hearts, speed:p.speed, haste:p.haste + Number(p.suit.affinity === cls), blade:p.blade };
}

export function armorBonus(a: Armor, cls: ClassId): Bonus {
  const total: Bonus = {hearts:0, speed:0, haste:0, blade:0};
  for (const slot of SLOTS) {
    const p = piece(a.equipped[slot]);
    if (!p || p.slot !== slot || !a.owned.includes(p.id)) continue;
    const b = bonus(p,cls);
    total.hearts += b.hearts;
    total.speed += b.speed;
    total.haste += b.haste;
    total.blade += b.blade;
  }
  const suit = piece(a.equipped.helmet)?.suit;
  if (suit && SLOTS.every(slot => {
    const id = a.equipped[slot];
    return id && a.owned.includes(id) && piece(id)?.slot === slot && piece(id)?.suit === suit;
  })) {
    total.set = BOONS[suit.key];
    for (const stat of ['hearts','speed','haste','blade'] as const) total[stat] += total.set[stat] ?? 0;
  }
  return total;
}

/** A preview uses the same four layers as play. Ownership is checked before committing. */
export function suitPieces(suit: Suit): Piece[] {
  return PIECES.filter(p => p.suit === suit);
}

export function suitLayers(suit: Suit): Armor['equipped'] {
  return Object.fromEntries(suitPieces(suit).map(p => [p.slot, p.id]));
}

export function wearSuit(a: Armor, suit: Suit): boolean {
  const parts = suitPieces(suit);
  if (parts.length !== SLOTS.length || !parts.every(p => a.owned.includes(p.id))) return false;
  a.equipped = suitLayers(suit);
  return true;
}

export function equip(a: Armor, slot: Slot, id?: string): boolean {
  if (!id) delete a.equipped[slot];
  else if (piece(id)?.slot === slot && a.owned.includes(id)) a.equipped[slot] = id;
  else return false;
  return true;
}

// Cumulative probabilities. A full tier can only fall back to a lower tier.
export function findArmor(a: Armor, boss: boolean, next: () => number, cls?: ClassId): Piece | undefined {
  const roll = next();
  const table = boss ? [0.005, 0.025, 0.10, 0.65, 1] : [0.001, 0.006, 0.04, 0.28, 1];
  for (let i = table.findIndex(limit => roll < limit); i >= 0 && i < table.length; i++) {
    const pool = PIECES.filter(p => p.suit.tier === 4-i && !a.owned.includes(p.id));
    // Prioritise the wearer's silhouette for loot-only ranks. Once the class
    // set is complete the rest of the rank is still collectible.
    const matching = i <= 2 ? pool.filter(p => p.suit.affinity === cls) : [];
    const choices = matching.length ? matching : pool;
    if (choices.length) return choices[Math.floor(next()*choices.length)];
  }
  return undefined;
}

/** Only the two lower tiers can be bought. */
export function price(p: Piece): number | undefined {
  return [180, 480][p.suit.tier];
}
