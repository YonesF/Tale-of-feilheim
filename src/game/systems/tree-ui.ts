/**
 * The skill tree screen (T-076, D-058; spec §6): one window, nothing to scroll at 1280 × 720 and up. Four branch
 * columns (Blade, Wind, Ember, Bulwark), each its root, two tier-2 nodes, two notables, three abilities and its keystone,
 * joined by 2-px connectors; the four hybrid keystones in a row under them; an info pane on the right; the foot with
 * the controls and the respec.
 *
 * In the pixel style of the bag (D-053): bevelled slots on dark wells, Jersey 10 titles, Pixel Operator text, node
 * sigils and progress tags painted from code (sigil.* and tnode.* in the atlas). A node's state never rests on colour alone: a locked node shows a
 * lock, one not built yet a sealed tablet, one you can't afford yet a dimmed glyph, an owned one its rank pips filled,
 * a pending one an ember edge and a painted NEW tag, a slotted one a painted "1" or "2" tab (slot 2, T-077). The DOM order is the focus
 * order (Blade T1 … T5, then Wind, Ember, Bulwark, the hybrids, the foot), so ↑ ↓ walk it without the grid component
 * (TD-010); ← → step to the nearest node beside (`nearestNode`), and Q/E or LB/RB jump between branches. The text
 * comes from the string table (src/content/strings.ts, TD-007).
 */
import { FRAMES } from '../../generated/atlas.ts';
import { NODE_TEXT, TREE_TEXT } from '../../content/strings.ts';
import { BRANCH_ROOT, DISPLAY_HP, TREE, TREE_RULES, treeNode, type Branch, type TreeNode } from '../data/tree.ts';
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

/** The tree has its own illustrated sigils. HUD and slotted skill chips keep their combat icons. */
function glyph(n: TreeNode): string {
  return spr(n.soon ? 'tnode.soon' : `sigil.${n.id}`, 2, 'g-tnode-glyph');
}

function kindLabel(n: TreeNode): string {
  if (n.branch === 'hybrid') return TREE_TEXT.kind.hybrid;
  if (n.tier === 1) return TREE_TEXT.kind.root;
  return TREE_TEXT.kind[n.kind];
}

// Five equal rows. Route elbows through the gaps at row boundaries.
const LINKS = [
  ['t2l', 'M50 10V20H25V30'],
  ['t2r', 'M50 10V20H75V30'],
  ['t3l', 'M25 30V50'],
  ['t3r', 'M75 30V50'],
  ['t4', 'M25 50V70'],
  ['t4r', 'M75 50V70'],
  ['t5', 'M25 70V90'],
  ['t5r', 'M75 70V90'],
] as const;

type NodeState = 'locked' | 'soon' | 'open' | 'owned' | 'max';

function stateOf(s: TreeScreen, n: TreeNode): { state: NodeState; check: LearnCheck; rank: number } {
  const rank = rankOf(s.tree, s.cls, n.id);
  const check = canLearn(s.tree, s.cls, n.id, s.points);
  const state: NodeState = n.soon ? 'soon' : check === 'max' ? 'max' : rank > 0 ? 'owned' : check === 'locked' ? 'locked' : 'open';
  return { state, check, rank };
}

/** One node's button. */
function nodeHtml(s: TreeScreen, n: TreeNode, view: TreeView): string {
  const { state, check, rank } = stateOf(s, n);
  const t = NODE_TEXT[n.id];
  const pending = (view.pending[n.id] ?? 0) > 0;
  const slot = slotOf(s.tree, s.cls, n.id);
  const slotted = slot >= 0;
  const big = n.kind === 'ability' || n.kind === 'keystone';
  const cls = [
    'g-tnode',
    `g-tnode--${n.kind}`,
    big ? 'g-tnode--big' : '',
    `is-${state}`,
    state === 'owned' || state === 'max' ? 'is-have' : '',
    check === 'ok' ? 'is-can' : '',
    check === 'poor' && rank === 0 ? 'is-poor' : '',
    pending ? 'is-pending' : '',
    view.focus === n.id ? 'is-focus' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const pips = Array.from({ length: n.ranks }, (_, i) => `<i class="${i < rank ? 'is-on' : ''}"></i>`).join('');
  const words = [
    t.name,
    kindLabel(n),
    TREE_TEXT.rank(rank, n.ranks),
    state === 'soon'
      ? TREE_TEXT.soon
      : state === 'locked'
        ? 'locked'
        : check === 'ok'
          ? `can learn, ${TREE_TEXT.cost(nextCost(s.tree, s.cls, n.id)).toLowerCase()}`
          : check === 'poor'
            ? `${TREE_TEXT.cost(nextCost(s.tree, s.cls, n.id)).toLowerCase()}, not enough points`
            : '',
    pending ? 'learned this visit' : '',
    slotted ? TREE_TEXT.slotted(slot + 1).toLowerCase() : '',
  ].filter(Boolean);
  const label = n.branch === 'hybrid' ? '' : `<span class="g-tnode-label" aria-hidden="true">${esc(t.name)}</span>`;
  return `<button type="button" class="${cls}" data-node="${n.id}" data-tier="${n.tier}" aria-label="${esc(words.join(', '))}"${view.focus === n.id && !view.armed ? ' data-autofocus' : ''}>${glyph(n)}${
    state === 'locked' ? spr('tnode.lock', 2, 'g-tnode-lock') : ''
  }${n.kind === 'upgrade' ? '<b class="g-tnode-plus" aria-hidden="true">+</b>' : ''}${slotted ? spr(slot === 0 ? 'tnode.tag.slot' : 'tnode.tag.slot2', 2, 'g-tnode-slot') : ''}${
    pending ? spr('tnode.tag.new', 2, 'g-tnode-new') : ''
  }<span class="g-tnode-pips" aria-hidden="true">${pips}</span>${label}</button>`;
}

function column(s: TreeScreen, b: Branch, view: TreeView): string {
  const nodes = TREE.filter((n) => n.branch === b);
  const owned = ownedIn(s.tree, s.cls, b);
  const have = (spot: string) => {
    const n = nodes.find((x) => x.spot === spot);
    return n ? rankOf(s.tree, s.cls, n.id) > 0 : false;
  };
  // Each connector over a one-pixel shadow below it, so the line reads as cut into the panel.
  const links = LINKS.map(([to, d]) => `<path d="${d}" class="g-tree-sh" transform="translate(0 1)"/><path d="${d}" class="${have(to) ? 'is-lit' : ''}"/>`).join('');
  const meter = Array.from({ length: nodes.length }, (_, i) => `<i class="${i < owned ? 'is-on' : ''}"></i>`).join('');
  return `<section class="g-tree-col g-tree-col--${b}${owned === nodes.length ? ' is-complete' : ''}" style="--lit:${owned / nodes.length}" aria-labelledby="g-tree-h-${b}">
    <h3 class="g-tree-bh" id="g-tree-h-${b}"><span class="g-tree-crest">${spr(`skill.${BRANCH_ROOT[b]}`, 2)}${TREE_TEXT.branch[b]}</span> <span class="g-tree-meter" role="img" aria-label="${owned} of ${nodes.length} owned">${meter}<b>${owned}/${nodes.length}</b></span></h3>
    <div class="g-tree-nodes"><svg class="g-tree-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${links}</svg>${nodes.map((n) => nodeHtml(s, n, view)).join('')}</div>
  </section>`;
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

/** The info pane for one node: name, kind, rank, cost, effect now → next, what it needs, and its line. */
export function infoHtml(s: TreeScreen, id: string | null, view: TreeView): string {
  const n = id ? treeNode(id) : undefined;
  if (!n) return `<p class="g-tree-i-line">${esc(TREE_TEXT.points(s.points))}</p>`;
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
      : check === 'locked'
        ? TREE_TEXT.locked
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
  return `<div class="g-tree-i-head g-tree-col--${n.branch}"><span class="g-tnode g-tnode--${n.kind} is-${state}${rank > 0 ? ' is-have' : ''}" aria-hidden="true">${glyph(n)}</span><div>
      <h3 class="g-tree-i-name">${esc(t.name)}</h3><p class="g-tree-i-kind">${esc(kindLabel(n))} · ${esc(TREE_TEXT.branch[n.branch])}</p></div></div>
    <p class="g-tree-i-rank"><span>${esc(TREE_TEXT.rank(rank, n.ranks))}</span><span>${esc(cost)}</span></p>
    ${now ? `<p class="g-tree-i-fx"><b>${TREE_TEXT.now}</b> ${esc(now)}</p>` : ''}
    ${nxt ? `<p class="g-tree-i-fx is-next"><b>${rank > 0 ? TREE_TEXT.next : TREE_TEXT.learn}</b> ${esc(nxt)}</p>` : ''}
    ${bp ? `<p class="g-tree-i-bp">${esc(bp)}</p>` : ''}
    ${needs ? `<ul class="g-tree-i-needs">${needs}</ul>` : ''}
    ${status ? `<p class="g-tree-i-status">${esc(status)}</p>` : ''}
    ${action ? `<button type="button" class="btn btn--primary btn--sm" data-tree-action="${n.id}" tabindex="-1">${action}</button>` : ''}
    ${slotBtn}<p class="g-tree-i-line">“${esc(t.line)}”</p>`;
}

/** The control hints in the foot, for the device used last. */
function footHint(d: PromptDevice): string {
  if (d === 'gamepad') return 'A learn, again: rank up or take back · X/Y: slot 1/2 · LB/RB branch · B close';
  if (d === 'touch') return 'Tap a skill to inspect it. Learn or equip it in the details.';
  return 'Click or Enter to learn · 1/2 equip · Q/E branch · Esc close';
}

/** The head's chip for one slot: its skill's icon, the slot's number and the short name (slot 2 may be empty). */
function slotChip(id: string | null, n: number): string {
  if (!id) return `<span class="g-tree-chip is-empty" title="Slot ${n}"><b>${n}</b> —</span>`;
  return `<span class="g-tree-chip" title="Slot ${n}">${spr(`skill.${id}`, 2)}<b>${n}</b> ${esc(actionInfo(id as Parameters<typeof actionInfo>[0]).short)}</span>`;
}

/** The whole screen. */
export function renderTree(s: TreeScreen, view: TreeView): string {
  const frac = s.need > 0 ? Math.max(0, Math.min(1, s.into / s.need)) : 1;
  const slot = slottedSkill(s.tree, s.cls);
  const slot2 = slot2Skill(s.tree, s.cls);
  const hybrids = TREE.filter((n) => n.branch === 'hybrid')
    .map((n) => {
      const pair = Object.entries(n.needsOwned)
        .map(([branch, need]) => {
          const b = branch as Branch;
          const ready = ownedIn(s.tree, s.cls, b) >= (need ?? 0);
          return `<span class="g-tree-col--${b}${ready ? ' is-met' : ''}">${esc(TREE_TEXT.branch[b])}</span>`;
        })
        .join(' + ');
      return `<div class="g-tree-hyb-item">${nodeHtml(s, n, view)}<span><b>${esc(NODE_TEXT[n.id].name)}</b><span>${pair}</span></span></div>`;
    })
    .join('');
  const canRespec = s.atShrine && s.spent > 0 && s.souls >= s.respecPrice;
  const respecLabel = !s.atShrine ? TREE_TEXT.respecAway : s.spent <= 0 ? TREE_TEXT.respecNone : view.armed ? TREE_TEXT.respecSure(s.respecPrice) : TREE_TEXT.respec(s.respecPrice);
  return `<div class="g-tree" data-tree data-nav="menu">
    <h2 class="sr-only" id="g-panel-h">Skill tree</h2>
    <header class="g-tree-head">
      <span class="g-tree-title" aria-hidden="true">${TREE_TEXT.title}</span>
      <span class="g-tree-lv">${TREE_TEXT.level(s.level)}</span>
      <span class="g-tree-xp" role="img" aria-label="${Math.round(frac * 100)}% to the next level"><i style="width:${Math.round(frac * 120)}px"></i></span>
      <span class="g-tree-xpn">${s.need > 0 ? `${s.into}/${s.need} XP` : 'max'}</span>
      <span class="g-tree-pts${s.points > 0 ? ' is-some' : ''}">${spr('sigil.point', 2)}${TREE_TEXT.points(s.points)}</span>
      <span class="g-tree-souls">${spr('prop.soul.1', 1)}${TREE_TEXT.souls(s.souls)}</span>
      ${slotChip(slot, 1)}${slotChip(slot2, 2)}
    </header>
    <div class="g-tree-jumps">${[...TREE_RULES.branches, 'hybrid' as const].map((b) =>
      `<button type="button" tabindex="-1" data-jump="${b}"${treeNode(view.focus ?? '')?.branch === b ? ' aria-current="true"' : ''}>${TREE_TEXT.branch[b]}</button>`
    ).join('')}</div>
    <div class="g-tree-main">
      <div class="g-tree-board">
        ${TREE_RULES.branches.map((b) => column(s, b, view)).join('')}
        <section class="g-tree-hyb" aria-labelledby="g-tree-h-hyb"><h3 class="g-tree-bh" id="g-tree-h-hyb">${TREE_TEXT.branch.hybrid}</h3>${hybrids}</section>
      </div>
      <aside class="g-tree-info" data-tree-info aria-live="polite">${infoHtml(s, view.focus, view)}</aside>
    </div>
    <p class="g-tree-note" data-tree-note role="status">${esc(view.note)}</p>
    <div class="g-actions g-tree-foot"><span class="g-tree-keys">${esc(footHint(s.device))}</span><button type="button" class="btn${view.armed && canRespec ? ' btn--ember' : ''}" data-respec${canRespec ? '' : ' aria-disabled="true"'}${view.armed && canRespec ? ' data-autofocus' : ''}>${esc(respecLabel)}</button><button type="button" class="btn btn--primary" data-tree-close>${TREE_TEXT.close}</button></div>
  </div>`;
}

/**
 * The node beside `from` to the left (-1) or right (+1): the nearest by centre, a row's height counting as three
 * columns' width, so → on a root goes to the next branch's root and → on a left node to its right-hand twin. The
 * foot's buttons take part too. Null when nothing lies that way.
 */
export function nearestNode(root: ParentNode, from: Element, dir: 1 | -1): HTMLElement | null {
  const at = from.getBoundingClientRect();
  const fx = at.left + at.width / 2;
  const fy = at.top + at.height / 2;
  let best: HTMLElement | null = null;
  let score = Infinity;
  for (const el of root.querySelectorAll<HTMLElement>('[data-node], [data-respec], [data-tree-close]')) {
    if (el === from) continue;
    const r = el.getBoundingClientRect();
    const dx = (r.left + r.width / 2 - fx) * dir;
    if (dx < 4) continue;
    const s = dx + Math.abs(r.top + r.height / 2 - fy) * 3;
    if (s < score) {
      score = s;
      best = el;
    }
  }
  return best;
}

/**
 * The screen's pointer and keys: hovering a node focuses it and focusing one fills the info pane, so the pane, the
 * focus ring and the 1 key always mean the same node; ← → step to the node beside; Q/E jump between branches; 1 and 2
 * put the node in focus into slot 1 or 2 (T-077). Clicks are `Game.onPanelClick`'s (data-node, data-tree-slot,
 * data-respec, data-tree-close).
 */
export function wireTree(
  root: HTMLElement,
  info: (id: string) => string,
  slot: (id: string, slot: 0 | 1) => void,
  move: (dir: 1 | -1) => void,
  branch: (dir: 1 | -1) => void,
): void {
  const pane = root.querySelector<HTMLElement>('[data-tree-info]');
  let shown = '';
  const show = (el: Element | null) => {
    const id = el?.closest<HTMLElement>('[data-node]')?.dataset.node;
    if (!id || id === shown || !pane) return;
    shown = id;
    root.querySelector('.is-focus')?.classList.remove('is-focus');
    el?.closest('[data-node]')?.classList.add('is-focus');
    root.querySelector('[data-jump][aria-current]')?.removeAttribute('aria-current');
    root.querySelector(`[data-jump="${treeNode(id)?.branch}"]`)?.setAttribute('aria-current', 'true');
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
    const jump = (e.target as Element).closest<HTMLElement>('[data-jump]')?.dataset.jump;
    if (jump) {
      const first = TREE.find((n) => n.branch === jump);
      const target = root.querySelector<HTMLElement>(`[data-node="${first?.id}"]`);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
      return;
    }
    if (node && touch && e.detail > 0) {
      e.stopPropagation();
      node.focus({ preventScroll: true });
      show(node);
    }
  });
  root.addEventListener('focusin', (e) => show(e.target as Element));
  root.addEventListener('keydown', (e) => {
    clearTimeout(hover);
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
      branch(e.code === 'KeyE' ? 1 : -1);
    }
  });
}

/** The first node to focus: the one looked at last, else the cheapest one learnable in the class's branch, else its root. */
export function firstFocus(s: TreeScreen, view: TreeView, branch: Branch): string {
  if (view.focus && treeNode(view.focus)) return view.focus;
  const mine = TREE.filter((n) => n.branch === branch && canLearn(s.tree, s.cls, n.id, s.points) === 'ok').sort((a, b) => nextCost(s.tree, s.cls, a.id) - nextCost(s.tree, s.cls, b.id));
  if (mine[0]) return mine[0].id;
  const any = TREE.find((n) => canLearn(s.tree, s.cls, n.id, s.points) === 'ok');
  return any?.id ?? TREE.find((n) => n.branch === branch && n.tier === 1)!.id;
}
