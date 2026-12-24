import { setGallery, armorSlots, armory, type ArmorView } from './armory.ts';
import { armorBonus, type Armor } from '../data/armor.ts';
import { signIcon } from './signs.ts';
import { CAPES, heroClass, type HeroLook } from '../data/looks.ts';
import { ALL_RELICS } from '../data/relics.ts';
import { actionInfo, type ActionId } from '../data/abilities.ts';
import { swingDamage, type Mods } from './mods.ts';
import { esc } from './widgets.ts';

export interface BagHero {
  look: HeroLook;
  armor?: Armor;
  mods: Mods;
  forged?: ReturnType<typeof armorBonus>;
  hp: number;
  ward: number;
  souls: number;
  relics: readonly string[];
  xp: { level: number; into: number; need: number; frac: number };
  skills: [ActionId, ActionId | null];
  points: number;
  mining: number;
  hand: string;
}

export type Emblem = 'helm' | 'cape' | 'hand' | 'relic' | 'star' | 'tree' | 'bin' | 'undo';
/** The bronze emblem that lies in a socket with nothing in it, or names what a socket does. */
export const mark = (emblem: Emblem, small = false): string => signIcon(`mark.${emblem}`, small, 'g-pack-mark');

function socket(icon: string, title: string, text: string, action?: string): string {
  const info = `class="g-pack-socket" aria-label="${esc(title)}" title="${esc(title)}" data-info="${esc(title)}|${esc(text)}"`;
  return action ? `<button type="button" ${info} data-gear="${action}">${icon}</button>`
    : `<span tabindex="0" role="img" ${info}>${icon}</span>`;
}

function meter(title: string, value: string, frac: number): string {
  return `<div class="g-pack-meter"><span>${title}</span><b>${value}</b><em aria-hidden="true"><i style="width:${100*Math.max(0,Math.min(1,frac))}%"></i></em></div>`;
}

/** All values are the same live modifiers the character uses in play. */
export function heroPanels(hero: BagHero, skillPage: boolean, heldIcon: string, view?: ArmorView, sets?: HeroLook['cls']): string {
  const {look, mods, xp, skills} = hero;
  const cape = CAPES.find(c => c.id === look.cape)?.name ?? 'No cape';
  const cls = heroClass(look.cls);
  const gear = hero.forged ?? (hero.armor && armorBonus(hero.armor,look.cls));
  const relics = Object.entries(ALL_RELICS).map(([id,relic]) => hero.relics.includes(id)
    ? socket(signIcon('relic.' + id, true), relic.name, relic.text)
    : socket(mark('relic', true), 'Relic slot', 'Sold for souls at the markets of the gate towns.')).join('');
  const skillIcons = skills.map(id => socket(id ? signIcon('skill.' + id) : mark('star'),
    id ? actionInfo(id).name : 'Empty skill slot', 'Choose your equipped skills in the skill tree.', 'tree')).join('');
  const line = (key: string, val: string | number) => `<div class="g-pack-line"><span>${esc(key)}</span><b>${val}</b></div>`;
  const stats = `${meter('Health', hero.hp + ' / ' + mods.maxHearts, hero.hp / mods.maxHearts)}
    ${meter('Experience', xp.need ? xp.into + ' / ' + xp.need : 'MAX', xp.frac)}
    ${gear?.set ? line('4/4 active',gear.set.name) : ''}
    <h4>Defence</h4>${line('Ward', hero.ward + (hero.ward === 1 ? ' heart' : ' hearts'))}
    ${gear ? line('Armor health', '+' + gear.hearts) : ''}
    <h4>Offence</h4>${line('Blade damage', swingDamage(mods,1))}
    ${gear ? line('Skill recovery', gear.haste + '%') : ''}
    <h4>Adventure</h4>${line('Mining power',hero.mining)}
    ${line('Move speed', Math.round(mods.runRelic * mods.runLean * mods.runTree * mods.runArmor * 100) + '%')}`;
  const abilities = skills.map((id,i) => `<h4>Skill ${i+1}</h4>${id ? line(actionInfo(id).name, +mods.cooldown[id].toFixed(2) + ' s') : 'Not equipped'}`).join('');
  return `<section class="g-inv-side g-pack-hero" aria-label="Equipment">
    <h3 class="g-inv-title"><b>${esc(look.name || 'Wanderer')}</b><span>${cls.name} · Lv ${xp.level}</span></h3>
    <div class="g-pack-portrait" data-helm="${look.helm}" data-cape="${look.cape !== 'none'}">
      <div>${hero.armor?.equipped.helmet ? socket(mark('helm'), 'Armor helmet', 'Choose or remove your helmet below.', 'helm') : socket(mark('helm'), look.helm ? 'Hide helm' : 'Show helm', 'Toggle your class helm without changing your stats.', 'helm')}
      ${socket(mark('cape'),cape,'Cycle through capes you own. Buy more at the Cloakwright.', 'cape')}
      ${socket(heldIcon || mark('hand'), hero.hand,'Select a hotbar slot to change the item in your hand.')}</div>
      <canvas data-bag-hero width="40" height="39" aria-label="Equipped ${cls.name}"></canvas>
      <div>${skillIcons}${socket(mark('tree'),'Skill tree','Learn abilities and choose your two active skills.', 'tree')}</div>
    </div>
    ${hero.armor ? armorSlots(hero.armor, view?.slot) : ''}
    <div class="g-pack-relics"><span>Relics</span>${relics}</div>
  </section>
  <section class="g-inv-side g-pack-stats" aria-label="Character statistics">
    <div class="g-pack-pages">${(hero.armor ? ['Stats','Skills','Sets'] : ['Stats','Skills']).map((name,i)=>`<button type="button" data-gear="${name.toLowerCase()}" aria-pressed="${!view && i === (sets ? 2 : Number(skillPage))}">${name}</button>`).join('')}</div>
    ${sets && hero.armor ? setGallery(hero.armor, sets) : view && hero.armor ? armory(hero.armor,look.cls,hero.souls,view) : skillPage ? `${abilities}<h4>Training</h4>${line('Skill points',hero.points)}${line('Air dashes',mods.airDashes)}
      <button type="button" class="btn btn--sm" data-gear="tree">Open skill tree</button>` : stats}
  </section>`;
}
