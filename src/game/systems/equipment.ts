import { setGallery, armorSlots, armory, type ArmorView } from './armory.ts';
import { armorBonus, type Armor } from '../data/armor.ts';
import { signIcon } from './signs.ts';
import { CAPES, heroClass, type ClassId, type HeroLook } from '../data/looks.ts';
import { ALL_RELICS } from '../data/relics.ts';
import { actionInfo, type ActionId } from '../data/abilities.ts';
import { swingDamage, type Mods } from './mods.ts';
import { esc } from './widgets.ts';

/**
 * The equipment screen (I, or a press of the right stick): the wanderer as they stand, what they wear and carry into
 * a fight, and their live numbers. It was the bag and crafting screen (T-067, T-174) until digging and building left
 * the story for the Hearthwild (T-179, D-148).
 */
export interface GearHero {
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
}

/** What the screen remembers between redraws: the page of numbers, the armour slot looked into, the class whose sets show. */
export interface GearView {
  skillPage?: boolean;
  armorView?: ArmorView;
  sets?: ClassId;
}

export type Emblem = 'helm' | 'cape' | 'relic' | 'star' | 'tree';
/** The bronze emblem that lies in a socket with nothing in it, or names what a socket does. */
const mark = (emblem: Emblem, small = false): string => signIcon(`mark.${emblem}`, small, 'g-pack-mark');

function socket(icon: string, title: string, text: string, action?: string, count = ''): string {
  const info = `class="g-pack-socket" aria-label="${esc(title)}" title="${esc(title)}" data-info="${esc(title)}|${esc(text)}"`;
  const inside = icon + (count && `<b aria-hidden="true">${count}</b>`);
  return action ? `<button type="button" ${info} data-gear="${action}">${inside}</button>`
    : `<span tabindex="0" role="img" ${info}>${inside}</span>`;
}

function meter(title: string, value: string, frac: number): string {
  return `<div class="g-pack-meter"><span>${title}</span><b>${value}</b><em aria-hidden="true"><i style="width:${100*Math.max(0,Math.min(1,frac))}%"></i></em></div>`;
}

/** A purse as it fits a socket: whole up to four figures, then in thousands. */
export const purse = (souls: number): string => souls < 10000 ? String(souls) : Math.floor(souls / 1000) + 'k';

/** All values are the same live modifiers the character uses in play. */
function heroPanels(hero: GearHero, { skillPage = false, armorView: view, sets }: GearView): string {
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
    <h4>Adventure</h4>${line('Move speed', Math.round(mods.runRelic * mods.runLean * mods.runTree * mods.runArmor * 100) + '%')}`;
  const abilities = skills.map((id,i) => `<h4>Skill ${i+1}</h4>${id ? line(actionInfo(id).name, +mods.cooldown[id].toFixed(2) + ' s') : 'Not equipped'}`).join('');
  return `<section class="g-inv-side g-pack-hero" aria-label="Equipment">
    <h3 class="g-inv-title"><b>${esc(look.name || 'Wanderer')}</b><span>${cls.name} · Lv ${xp.level}</span></h3>
    <div class="g-pack-portrait" data-helm="${look.helm}" data-cape="${look.cape !== 'none'}">
      <div>${hero.armor?.equipped.helmet ? socket(mark('helm'), 'Armor helmet', 'Choose or remove your helmet below.', 'helm') : socket(mark('helm'), look.helm ? 'Hide helm' : 'Show helm', 'Toggle your class helm without changing your stats.', 'helm')}
      ${socket(mark('cape'),cape,'Cycle through capes you own. Buy more at the Cloakwright.', 'cape')}
      ${socket(signIcon('rite.soul'), hero.souls + (hero.souls === 1 ? ' soul' : ' souls'), 'What the dead leave you. The smiths, the markets and the Cloakwright all take them.', undefined, purse(hero.souls))}</div>
      <canvas data-gear-hero width="40" height="39" aria-label="Equipped ${cls.name}"></canvas>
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

/** The screen: the wanderer, the numbers beside them, and along the foot what is said of the thing pointed at. */
export function renderGear(hero: GearHero, note = '', view: GearView = {}): string {
  return `<div class="g-inv" data-gear-screen data-nav="menu">
    <h2 class="sr-only" id="g-panel-h">Equipment</h2>
    ${heroPanels(hero, view)}
    <section class="g-inv-side g-pack-info" aria-live="polite">
      <span class="g-inv-look" data-info-icon aria-hidden="true"></span>
      <div><strong data-info-name>Equipment</strong><span data-info-note>Point at a thing to read what it does.</span></div>
      <p class="g-inv-note" role="status">${esc(note)}</p>
    </section>
  </div>`;
}

/** The line along the foot names what the pointer or the focus is on. */
export function wireGear(root: HTMLElement): void {
  const name = root.querySelector<HTMLElement>('[data-info-name]')!;
  const note = root.querySelector<HTMLElement>('[data-info-note]')!;
  const look = root.querySelector<HTMLElement>('[data-info-icon]')!;
  const rest = [name.textContent!, note.textContent!];
  let shown: HTMLElement | null = null;
  const show = (el: HTMLElement | null) => {
    const at = el?.closest<HTMLElement>('[data-info]') ?? null;
    if (at === shown) return;
    shown = at;
    const icon = at?.querySelector('.g-sign, .g-armor-icon')?.cloneNode();
    look.replaceChildren(...(icon ? [icon] : []));
    [name.textContent, note.textContent] = at?.dataset.info?.split('|') ?? rest;
  };
  for (const on of ['pointerover', 'focusin'] as const) root.addEventListener(on, (e) => show(e.target as HTMLElement));
  root.addEventListener('pointerleave', () => show(null));
}
