import { BOONS, describe, rites } from '../data/set-boons.ts';
import { drawLook, recolouredSheet } from './look.ts';
import { VIGILS } from '../data/vigils.ts';
import { SUITS, suitLayers, suitPieces, armorName, bonus, GEMS, piece, PIECES, price, RARITIES, slotName, SLOTS, type Armor, type Piece, type Slot } from '../data/armor.ts';
import { heroClass, type ClassId, type HeroLook } from '../data/looks.ts';

export interface ArmorView {
  slot: Slot;
  confirm?: string;
}

function icon(p: Piece): string {
  return `<i class="g-armor-icon" style="background-position:-${48*PIECES.indexOf(p)}px 0" aria-hidden="true"></i>`;
}

export function armorSlots(a: Armor, selected?: Slot): string {
  return `<div class="g-armor-slots">${SLOTS.map((slot,i) => {
    const p = piece(a.equipped[slot]);
    return `<button type="button" data-gear="slot-${slot}" data-empty="${!p}" aria-pressed="${selected===slot}"
      title="${p ? armorName(p) : 'Empty ' + slot}" data-info="${p ? armorName(p) + '|Open it to change this piece or take it off.' : 'Empty ' + slot + '|Open it to choose a piece.'}" style="--gem:${p ? GEMS[p.suit.tier] : '#ab774d'}">
      ${p ? icon(p) : icon(PIECES[i])}<span>${slotName(slot)}</span></button>`;
  }).join('')}</div>`;
}

/** What a piece gives; with `worn`, what changes if it takes that piece's place. */
function stats(p: Piece, cls: ClassId, worn?: Piece): string {
  const b = {...bonus(p,cls)};
  if (worn) { const w = bonus(worn,cls); b.hearts -= w.hearts; b.speed -= w.speed; b.haste -= w.haste; b.blade -= w.blade; }
  const signed = (n: number, stat: string) => !n ? '' : `<span class="${n<0?'cost':'gain'}">${n>0?'+':''}${n}${stat}</span>`;
  return [signed(b.hearts,' max HP'), signed(b.speed,'% run'), signed(b.haste,'% haste'), signed(b.blade,' blade')].filter(Boolean).join(' · ');
}

export function armory(a: Armor, cls: ClassId, souls: number, view: ArmorView): string {
  const equipped = a.equipped[view.slot];
  const order = (p: Piece) => p.id === equipped ? -10 : a.owned.includes(p.id) ? -1-p.suit.tier : p.suit.tier;
  const items = PIECES.filter(p=>p.slot===view.slot).sort((a,b)=>order(a)-order(b));
  return `<div class="g-armor-title"><b>${slotName(view.slot)}</b><span>${souls} souls</span></div>
    <div class="g-armor-list">${items.map(p=>{
      const worn = p.id===equipped;
      const owned = a.owned.includes(p.id);
      const cost = price(p);
      const shop = cost !== undefined && !owned;
      const action = worn ? 'Remove' : owned ? 'Equip' : shop ? (view.confirm===p.id ? 'Confirm ' : 'Buy ') + cost : 'Loot';
      const affinity = heroClass(p.suit.affinity).name;
      return `<button type="button" data-gear="item-${p.id}" style="--gem:${GEMS[p.suit.tier]}"
        ${!owned && (!cost || cost>souls) ? 'disabled' : ''} aria-pressed="${worn}">
        ${icon(p)}<span><b>${p.suit.name}</b><small>${RARITIES[p.suit.tier]} · ${affinity}${cls===p.suit.affinity?' ★':''}</small></span>
        <strong>${action}</strong><span class="g-armor-effects">${stats(p,cls)}</span>${equipped && !worn ? `<span class="g-armor-versus">If worn instead: ${stats(p,cls,piece(equipped)) || 'no change'}</span>` : ''}</button>`;
    }).join('')}</div>
    <small class="g-armor-help">★ includes 1% skill haste. Rest to fill extra hearts. Loot comes from bosses and chests.</small>`;
}

/** The gallery never mutates the wardrobe. Start at the signature suit. */
export function setGallery(a: Armor, cls: ClassId): string {
  const suits = SUITS.filter(s => s.affinity === cls).sort((a,b) => b.tier - a.tier);
  return `<div class="g-set-nav">
    <button type="button" data-gear="sets-prev" aria-label="Previous class">◀</button>
    <b>${heroClass(cls).name} · Sets</b>
    <button type="button" data-gear="sets-next" aria-label="Next class">▶</button></div>
    <div class="g-set-list" tabindex="0" aria-label="Armor collection">${suits.map(s => {
      const road = Object.values(VIGILS).find(v => v.suit === s.key);
      const parts = suitPieces(s);
      const count = parts.filter(p => a.owned.includes(p.id)).length;
      const worn = parts.every(p => a.equipped[p.slot] === p.id);
      const boon = BOONS[s.key];
      const power = boon.power && rites[boon.power];
      const wearing = parts.filter(p => a.equipped[p.slot] === p.id).length;
      return `<section style="--gem:${GEMS[s.tier]}">
        <canvas width="36" height="39" aria-label="${s.name} preview" data-suit="${s.key}"></canvas>
        <div><b>${s.name}</b><small>${RARITIES[s.tier]} · ${count}/4 owned</small>
        ${road && count < 4 ? '<small>' + road.name + ' · Keepers & high chests</small>' : ''}
        <div class="g-set-parts">${parts.map(p => `<span title="${slotName(p.slot)} · ${a.owned.includes(p.id) ? 'Owned' : 'Missing'}" class="${a.owned.includes(p.id) ? '' : 'missing'}">${icon(p)}</span>`).join('')}</div>
        ${count === 4 ? `<button type="button" data-gear="wear-${s.key}" ${worn?'disabled':''}>${worn?'Equipped':'Equip set'}</button>` : ''}</div>
        <div class="g-boon"><b>${boon.name}</b> · ${worn?'Active':wearing+'/4 worn'}<br>${describe(boon)}
        ${power ? `<div><b>✦ ${power.name}</b> · On skill cast<br>${power.effect}</div>` : ''}</div>
      </section>`;
    }).join('')}</div>`;
}

export function paintSets(root: HTMLElement, sheet: HTMLImageElement, hero: HeroLook): void {
  const layers = recolouredSheet(sheet, hero);
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>('[data-suit]')) {
    const suit = SUITS.find(s => s.key === canvas.dataset.suit);
    const ctx = canvas.getContext('2d');
    if (!suit || !ctx) continue;
    drawLook(ctx, layers, {...hero, cls:suit.affinity, cape:'none', dye:undefined}, 'hero.idle.0',
      19, 37, {owned:[], equipped:suitLayers(suit)});
  }
}
