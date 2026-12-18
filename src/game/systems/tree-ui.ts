/** Class skill cards and their shared inspection pane. */
import { BOON_SHEET } from '../data/boons.ts';
import { FRAMES } from '../../generated/atlas.ts';
import { NODE_TEXT, TREE_TEXT } from '../../content/strings.ts';
import { CLASS_BRANCH, DISPLAY_HP, TREE, TREE_RULES, treeNode, type Branch, type TreeNode } from '../data/tree.ts';
import { actionInfo } from '../data/abilities.ts';
import type { ClassId } from '../data/looks.ts';
import { canLearn, canRefund, isOwnRoot, isSlottable, ownedIn, rankOf, slot2Skill, slotOf, slottedSkill, nextCost, type LearnCheck } from './tree.ts';
import { skillHit, swingDamage, type Mods } from './mods.ts';
import type { SaveTree } from './save.ts';
import type { PromptDevice } from './prompts.ts';

const ATLAS_W = 512;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** An atlas frame as an inline sprite (the HUD's `.g-spr`), scaled by whole pixels. */
function spr(key: string, scale: number, cls = ''): string {
  const f = FRAMES[key];
  if (!f) return '';
  return `<i class="g-spr${cls ? ` ${cls}` : ''}" aria-hidden="true" style="width:${f[2] * scale}px;height:${f[3] * scale}px;background-position:${-f[0] * scale}px ${-f[1] * scale}px;background-size:${ATLAS_W * scale}px auto"></i>`;
}

/**
 * What the screen remembers between redraws: the node looked at, the ranks learned since it opened, the last note,
 * and whether the respec was pressed once and waits for the second press that confirms it.
 */
export interface TreeView {
  focus: string | null;
  pending: Record<string, number>;
  note: string;
  armed: boolean;
}

export const newTreeView = (): TreeView => ({ focus: null, pending: {}, note: '', armed: false });

/** Everything the screen shows, gathered by `Game`. */
export interface TreeScreen {
  tree: SaveTree;
  cls: ClassId;
  points: number;
  level: number;
  /** XP into this level and needed for the next (need 0 at the cap). */
  into: number;
  need: number;
  souls: number;
  atShrine: boolean;
  respecPrice: number;
  /** Points spent (nothing to unlearn when 0). */
  spent: number;
  device: PromptDevice;
  /** Foe kinds met (killed at least once), for the breakpoint line. */
  seen: readonly string[];
  mods: Mods;
  /** The aggregate as it would be with one more rank in `id`. */
  modsWith(id: string): Mods;
}

function kindLabel(n: TreeNode): string {
  if (n.branch === 'hybrid') return TREE_TEXT.kind.hybrid;
  if (n.tier === 1) return TREE_TEXT.kind.root;
  return TREE_TEXT.kind[n.kind];
}

type NodeState = 'locked' | 'soon' | 'open' | 'owned' | 'max';

function stateOf(s: TreeScreen, n: TreeNode): { state: NodeState; check: LearnCheck; rank: number } {
  const rank = rankOf(s.tree, s.cls, n.id);
  const check = canLearn(s.tree, s.cls, n.id, s.points);
  const state: NodeState = n.soon ? 'soon' : check === 'max' ? 'max' : rank > 0 ? 'owned' : check === 'locked' ? 'locked' : 'open';
  return { state, check, rank };
}

/** The nine cards share the Colosseum stock. Row and column match bake-skill-cards.mjs. */
const sheet = new URL('../world/skill-cards.png', import.meta.url).href;
function card(s: TreeScreen, n: TreeNode, view: TreeView, i: number): string {
  const { rank, state, check } = stateOf(s,n);
  const hoverAction = rank ? TREE_TEXT.rankUp : TREE_TEXT.learn;
  const slot = slotOf(s.tree,s.cls,n.id);
  const name = NODE_TEXT[n.id].name;
  const price = nextCost(s.tree,s.cls,n.id);
  const status = slot >= 0 ? TREE_TEXT.cardSlot(slot+1) : state === 'locked' ? TREE_TEXT.cardLock :
    rank === n.ranks ? TREE_TEXT.mastered : rank ? rank + '/' + n.ranks : TREE_TEXT.points(price);
  const row = TREE_RULES.branches.indexOf(CLASS_BRANCH[s.cls]);
  const selected = view.focus === n.id;
  return `<button class="g-skill-card is-${state}${selected?' is-focus':''}${slot>=0?' is-equipped':''}"
    type="button" data-node="${n.id}" data-tier="${n.tier}" style="--i:${i}"
    aria-label="${esc(name+', '+kindLabel(n)+', '+status)}"${selected && !view.armed?' data-autofocus':''}>
    <span class="g-boon-face" aria-hidden="true" style="--x:${i*BOON_SHEET.w};--y:${row*BOON_SHEET.h}"></span>
    <span class="g-card-badge" aria-hidden="true">${state === 'locked' ? spr('tnode.lock',2) : esc(status)}</span>
    <span class="g-card-name" aria-hidden="true">${esc(name)}</span>
    ${check === 'ok' ? `<span class="g-card-upgrade" aria-hidden="true">${esc(hoverAction)}</span>` : ''}
    </button>`;
}

/** Hits to bring down `hp` with a repeating damage pattern. */
function hitsFor(hp: number, pattern: readonly number[]): number {
  let n = 0;
  let left = hp;
  while (left > 0 && n < 99) left -= Math.max(1, pattern[n++ % pattern.length]);
  return n;
}

/** The chain's damage pattern under a set of mods: 1, 2 (and the Third Cut's 3 if learned). */
function chain(m: Mods): number[] {
  return m.rules.has('third-cut') ? [swingDamage(m, 1), swingDamage(m, 2), swingDamage(m, 3)] : [swingDamage(m, 1), swingDamage(m, 2)];
}

/**
 * The breakpoint line (spec §6): for a node that changes a number, one foe kind you have met whose hits-to-kill it
 * changes, e.g. "Skeleton: 3→2 hits". Stout Heart counts the blows you can take instead.
 */
export function breakpoint(s: TreeScreen, n: TreeNode): string {
  const next = s.modsWith(n.id);
  if (n.id === 'stout-heart') return TREE_TEXT.breakpoint('One-heart blows', s.mods.maxHearts, next.maxHearts, 'to fall');
  let before: number[] = [];
  let after: number[] = [];
  let what = 'hits';
  if (n.id === 'keen-edge' || n.id === 'third-cut') {
    before = chain(s.mods);
    after = chain(next);
  } else if (n.id === 'high-crescent' || n.id === 'kindled-will') {
    const id = slottedSkill(s.tree, s.cls);
    // The shade strikes with the blade, so Kindled Will does not change its hits.
    if (id === 'lingering-shade') return '';
    before = [skillHit(s.mods, id)];
    after = [skillHit(next, id)];
    what = `${actionInfo(id).short.toLowerCase()} hits`;
    if (n.id === 'high-crescent' && id !== 'rising-arc') return '';
  } else return '';
  for (const kind of s.seen) {
    const foe = DISPLAY_HP[kind];
    if (!foe) continue;
    const a = hitsFor(foe.hp, before);
    const b = hitsFor(foe.hp, after);
    if (a !== b) return TREE_TEXT.breakpoint(foe.name, a, b, what);
  }
  return '';
}

/** The info pane for one node: name, kind, rank, cost, current and next effects, and unmet requirements. */
export function infoHtml(s: TreeScreen, id: string | null, view: TreeView): string {
  const n = id ? treeNode(id) : undefined;
  if (!n || n.branch!==CLASS_BRANCH[s.cls]) return `<p class="g-tree-i-line">${esc(TREE_TEXT.points(s.points))}</p>`;
  const t = NODE_TEXT[n.id];
  const { state, check, rank } = stateOf(s, n);
  const pending = (view.pending[n.id] ?? 0) > 0;
  const now = rank > 0 ? t.ranks[Math.min(rank, t.ranks.length) - 1] : '';
  const nxt = rank < n.ranks ? (n.soon ? (t.soon ?? t.ranks[0]) : t.ranks[rank]) : '';
  const needs = Object.entries(n.needsOwned)
    .map(([b, k]) => {
      const have = ownedIn(s.tree, s.cls, b as Branch) - (n.branch === b && rank > 0 ? 1 : 0);
      return `<li class="${have >= (k ?? 0) ? 'is-ok' : 'is-short'}">${esc(TREE_TEXT.needs(k ?? 0, TREE_TEXT.branch[b as Branch]))} <b>${Math.min(have, k ?? 0)}/${k}</b></li>`;
    })
    .join('');
  const own = isOwnRoot(n, s.cls);
  const cost = own ? TREE_TEXT.free : state === 'max' ? TREE_TEXT.maxed : n.soon ? TREE_TEXT.soon : TREE_TEXT.cost(nextCost(s.tree, s.cls, n.id));
  const bp = n.soon || rank >= n.ranks ? '' : breakpoint(s, n);
  const refund = pending && check !== 'ok' && canRefund(s.tree, s.cls, n.id, view.pending);
  const status = refund === 'needed' ? TREE_TEXT.needed : pending
    ? check === 'ok'
      ? TREE_TEXT.pendingMore(rank + 1)
      : TREE_TEXT.pending
    : check === 'poor'
      ? TREE_TEXT.poor
      : '';
  // A learned skill or ability gets a button for each slot it is not in, for every device (touch has no key for it);
  // the slot it is in is named instead (T-077: two slots).
  const slot = slotOf(s.tree, s.cls, n.id);
  // The pad's buttons are named; the keyboard's 1 and 2 are in the foot's hints.
  const key = (i: number) => (s.device === 'gamepad' ? (i === 0 ? ' · X' : ' · Y') : '');
  const slotBtn =
    isSlottable(n) && rank > 0
      ? `<div class="g-tree-i-slots">${[0, 1]
          .map((i) =>
            slot === i
              ? `<p class="g-tree-i-status">${esc(TREE_TEXT.slotted(i + 1))}</p>`
              : `<button type="button" class="btn btn--sm g-tree-i-slot" data-tree-slot="${n.id}" data-slot-n="${i}" tabindex="-1">${esc(TREE_TEXT.setSlot(i + 1) + key(i))}</button>`,
          )
          .join('')}</div>`
      : '';
  const action = check === 'ok' ? (rank ? TREE_TEXT.rankUp : TREE_TEXT.learn) : refund === 'ok' ? TREE_TEXT.undo : '';
  return `<div class="g-tree-i-head g-tree-col--${n.branch}"><div>
      <h3 class="g-tree-i-name">${esc(t.name)}</h3><p class="g-tree-i-kind">${esc(kindLabel(n))}</p></div></div>
    <p class="g-tree-i-rank"><span>${esc(TREE_TEXT.rank(rank, n.ranks))}</span><span>${esc(cost)}</span></p>
    ${now ? `<p class="g-tree-i-fx"><b>${TREE_TEXT.now}</b> ${esc(now)}</p>` : ''}
    ${nxt ? `<p class="g-tree-i-fx is-next"><b>${rank > 0 ? TREE_TEXT.next : TREE_TEXT.learn}</b> ${esc(nxt)}</p>` : ''}
    ${bp ? `<p class="g-tree-i-bp">${esc(bp)}</p>` : ''}
    ${needs && check === 'locked' ? `<ul class="g-tree-i-needs">${needs}</ul>` : ''}
    ${status ? `<p class="g-tree-i-status">${esc(status)}</p>` : ''}
    ${action ? `<button type="button" class="btn btn--primary btn--sm" data-tree-action="${n.id}" tabindex="-1">${action}</button>` : ''}
    ${slotBtn}`;
}

/** The head's chip for one slot: its skill's icon, the slot's number and the short name (slot 2 may be empty). */
function slotChip(id: string | null, n: number): string {
  if (!id) return `<span class="g-tree-chip is-empty" title="Slot ${n}"><b>${n}</b> —</span>`;
  return `<span class="g-tree-chip" title="Slot ${n}">${spr(`skill.${id}`, 2)}<b>${n}</b> ${esc(actionInfo(id as Parameters<typeof actionInfo>[0]).short)}</span>`;
}

/** One class, one hand. Existing mixed builds keep their saved stats and slots. */
export function renderTree(s: TreeScreen, view: TreeView): string {
  const branch = CLASS_BRANCH[s.cls];
  const nodes = TREE.filter(n=>n.branch===branch);
  const focus = firstFocus(s,view,branch);
  const cards = nodes.map((n,i)=>card(s,n,{...view,focus},i)).join('');
  const canRespec = s.atShrine && s.spent > 0 && s.souls >= s.respecPrice;
  const mixed = Object.entries(s.tree.ranks).some(([id,r])=> r>0 && treeNode(id)?.branch!==branch);
  const respecLabel = view.armed && mixed ? TREE_TEXT.respecMixed : view.armed ? TREE_TEXT.respecSure(s.respecPrice) : TREE_TEXT.respec(s.respecPrice);
  const chip = (id:string|null,i:number) => id && treeNode(id)?.branch!==branch ?
    `<span class="g-tree-chip"><b>${i}</b> ${TREE_TEXT.equipped}</span>` : slotChip(id,i);
  const hint = TREE_TEXT.cardHint[s.device];
  return `<div class="g-tree deck-${branch}${view.note?'':' is-dealing'}" data-tree data-nav="menu" style="--sheet:url('${sheet}');--cols:9">
    <header class="g-tree-head">
      <h2 id="g-panel-h">${TREE_TEXT.branch[branch]} <span>${TREE_TEXT.cards}</span></h2>
      <span class="g-deck-level" title="${s.into} / ${s.need} XP">${TREE_TEXT.level(s.level)}</span>
      <span class="g-deck-points">${spr('sigil.point',2)}${TREE_TEXT.points(s.points)}</span>
      <div class="g-deck-slots">${chip(slottedSkill(s.tree,s.cls),1)}${chip(slot2Skill(s.tree,s.cls),2)}</div>
    </header>
    <div class="g-tree-main">
      <div class="g-tree-board"><div class="g-deck">${cards}</div></div>
      <aside class="g-tree-info" data-tree-info aria-live="polite">${infoHtml(s,focus,view)}</aside>
    </div>
    <div class="g-tree-foot">
      <span class="g-tree-keys${view.note?' is-note':''}" data-tree-note role="status">${esc(view.note || hint)}</span>
      ${s.atShrine ? `<span class="g-deck-souls">${spr('prop.soul.1',1)}${TREE_TEXT.souls(s.souls)}</span>` : ''}
      <button type="button" class="btn btn--sm${view.armed && canRespec?' btn--ember':''}" data-respec${canRespec?'':' aria-disabled="true"'}${view.armed && canRespec?' data-autofocus':''}>${esc(s.atShrine?respecLabel:TREE_TEXT.respecAway)}</button>
      <button type="button" class="btn btn--primary btn--sm" data-tree-close>${TREE_TEXT.close}</button>
    </div>
  </div>`;
}

/**
 * The node beside `from` to the left (-1) or right (+1): the nearest by centre, a row's height counting as three
 * columns' width. The
 * foot's buttons take part too. Null when nothing lies that way.
 */
export function nearestNode(root: ParentNode, from: Element, dir: 1 | -1, vertical = false): HTMLElement | null {
  const at = from.getBoundingClientRect();
  const fx = at.left + at.width / 2;
  const fy = at.top + at.height / 2;
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const el of root.querySelectorAll<HTMLElement>('[data-node], [data-respec], [data-tree-close]')) {
    if (el === from) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2 - fx;
    const y = r.top + r.height / 2 - fy;
    const distance = (vertical ? y : x) * dir;
    if (distance < 4) continue;
    const s = distance + Math.abs(vertical ? x : y) * 3;
    if (s < score) {
      score = s;
      best = el;
    }
  }
  return best;
}

/**
 * The screen's pointer and keys: hovering a node focuses it and focusing one fills the info pane, so the pane, the
 * focus ring and the 1 key always mean the same node; ← → step to the node beside; Q/E step through the cards; 1 and 2
 * put the node in focus into slot 1 or 2 (T-077). Clicks are `Game.onPanelClick`'s (data-node, data-tree-slot,
 * data-respec, data-tree-close).
 */
export function wireTree(
  root: HTMLElement,
  info: (id: string) => string,
  slot: (id: string, slot: 0 | 1) => void,
  move: (dir: 1 | -1) => void,
  cycle: (dir: 1 | -1) => void,
): void {
  const pane = root.querySelector<HTMLElement>('[data-tree-info]');
  let shown = '';
  const show = (el: Element | null) => {
    const id = el?.closest<HTMLElement>('[data-node]')?.dataset.node;
    if (!id || id === shown || !pane) return;
    shown = id;
    root.querySelector('.is-focus')?.classList.remove('is-focus');
    el?.closest('[data-node]')?.classList.add('is-focus');
    pane.innerHTML = info(id);
    pane.scrollTop = 0;
  };
  // Ignore brief crossings on the way to the details pane. Touch inspects before spending.
  let hover = 0;
  let touch = false;
  root.addEventListener('pointerdown', (e) => {
    touch = e.pointerType === 'touch';
    clearTimeout(hover);
  });
  root.addEventListener('pointerover', (e) => {
    clearTimeout(hover);
    const node = (e.target as Element).closest<HTMLElement>('[data-node]');
    if (!node || e.pointerType !== 'mouse') return;
    hover = window.setTimeout(() => {
      if (node.matches(':hover')) node.focus({ preventScroll: true });
    }, 120);
  });
  root.addEventListener('click', (e) => {
    const node = (e.target as Element).closest<HTMLElement>('[data-node]');
    if (node && touch && e.detail > 0) {
      e.stopPropagation();
      node.focus({ preventScroll: true });
      show(node);
    }
  });
  root.addEventListener('focusin', (e) => show(e.target as Element));
  root.addEventListener('keydown', (e) => {
    clearTimeout(hover);
    const card = (e.target as Element).closest<HTMLButtonElement>('[data-node]');
    if (card && e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) card.click();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const target = nearestNode(root,e.target as Element,e.key === 'ArrowDown' ? 1 : -1,true);
      if (target) {
        e.preventDefault();
        e.stopPropagation();
        target.focus();
      }
      return;
    }
    if (pane && (e.key === 'PageDown' || e.key === 'PageUp')) {
      e.preventDefault();
      pane.scrollTop += (e.key === 'PageDown' ? 1 : -1) * pane.clientHeight * 0.85;
      return;
    }
    if (e.repeat && (e.code === 'Digit1' || e.code === 'Digit2')) return;
    if (e.code === 'Digit1' || e.code === 'Digit2') {
      const id = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-node]')?.dataset.node;
      if (id) {
        e.preventDefault();
        slot(id, e.code === 'Digit2' ? 1 : 0);
      }
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(e.key === 'ArrowRight' ? 1 : -1);
    } else if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.repeat) {
      e.preventDefault();
      cycle(e.code === 'KeyE' ? 1 : -1);
    }
  });
}

/** The first node to focus: the one looked at last, else the cheapest one learnable in the class's branch, else its root. */
export function firstFocus(s: TreeScreen, view: TreeView, branch: Branch): string {
  if (view.focus && treeNode(view.focus)?.branch === branch) return view.focus;
  const mine = TREE.filter((n) => n.branch === branch && canLearn(s.tree, s.cls, n.id, s.points) === 'ok').sort((a, b) => nextCost(s.tree, s.cls, a.id) - nextCost(s.tree, s.cls, b.id));
  if (mine[0]) return mine[0].id;
  return TREE.find(n=>n.branch===branch && n.tier===1)!.id;
}
