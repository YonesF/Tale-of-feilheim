/**
 * The skill tree's rules (T-076, D-058): what a node costs, which gates it needs, learning and refunding a rank,
 * the two slots (T-077), the respec and the cleaning of a saved tree. The screen (tree-ui.ts) and `Game` call these; nothing here
 * touches the DOM or the game, only the `SaveTree` it is given.
 *
 * A class's own root is owned from the start and is never stored in `ranks`; every other node is, by id. Pure and
 * Node-safe (tests/tree.test.ts).
 */
import type { ClassId } from '../data/looks.ts';
import { BRANCH_ROOT, CLASS_BRANCH, TREE, TREE_RULES, treeNode, respecCost, type Branch, type TreeNode } from '../data/tree.ts';
import type { ActionId } from '../data/abilities.ts';
import type { SaveTree } from './save.ts';

/** Whether the node is this class's own root (owned for free). */
export function isOwnRoot(node: TreeNode, cls: ClassId): boolean {
  return node.tier === 1 && node.branch === CLASS_BRANCH[cls];
}

/** The rank held in a node: the class's own root is always 1. */
export function rankOf(tree: SaveTree, cls: ClassId, id: string): number {
  const node = treeNode(id);
  if (!node) return 0;
  if (isOwnRoot(node, cls)) return 1;
  return Math.min(node.ranks, tree.ranks[id] ?? 0);
}

/** Nodes in `branch` with at least one rank, the class's own root included. */
export function ownedIn(tree: SaveTree, cls: ClassId, branch: Branch): number {
  let n = 0;
  for (const node of TREE) if (node.branch === branch && rankOf(tree, cls, node.id) > 0) n++;
  return n;
}

/** The points one more rank costs (0 past the last rank). */
export function nextCost(tree: SaveTree, cls: ClassId, id: string): number {
  const node = treeNode(id);
  if (!node) return 0;
  const r = rankOf(tree, cls, id);
  if (r >= node.ranks) return 0;
  if (node.tier === 1) return isOwnRoot(node, cls) ? 0 : TREE_RULES.foreignRootCost;
  return node.cost[r];
}

/** Points spent in the tree: every rank's cost, the own root free. */
export function spentPoints(tree: SaveTree, cls: ClassId): number {
  let n = 0;
  for (const node of TREE) {
    if (isOwnRoot(node, cls)) continue;
    const r = rankOf(tree, cls, node.id);
    for (let i = 0; i < r; i++) n += node.tier === 1 ? TREE_RULES.foreignRootCost : node.cost[i];
  }
  return n;
}

/** Whether a node's gates hold: enough owned in each branch it names, not counting the node itself. */
export function gatesMet(tree: SaveTree, cls: ClassId, node: TreeNode): boolean {
  const self = rankOf(tree, cls, node.id) > 0 ? 1 : 0;
  for (const [b, need] of Object.entries(node.needsOwned) as Array<[Branch, number]>)
    if (ownedIn(tree, cls, b) - (node.branch === b ? self : 0) < need) return false;
  return true;
}

export type LearnCheck = 'ok' | 'max' | 'soon' | 'locked' | 'poor' | 'unknown';

/** Whether one more rank can be learned with `points` to spend, and if not, why. */
export function canLearn(tree: SaveTree, cls: ClassId, id: string, points: number): LearnCheck {
  const node = treeNode(id);
  if (!node) return 'unknown';
  if (rankOf(tree, cls, id) >= node.ranks) return 'max';
  if (node.soon) return 'soon';
  if (!gatesMet(tree, cls, node)) return 'locked';
  if (nextCost(tree, cls, id) > points) return 'poor';
  return 'ok';
}

/** Learns one rank (the caller checked `canLearn`). */
export function learn(tree: SaveTree, cls: ClassId, id: string): void {
  const node = treeNode(id);
  if (!node || isOwnRoot(node, cls)) return;
  tree.ranks[id] = Math.min(node.ranks, (tree.ranks[id] ?? 0) + 1);
}

export type RefundCheck = 'ok' | 'none' | 'not-pending' | 'needed';

/**
 * Whether a rank can be taken back for free: only one learned since the screen opened (`pending` counts them), and
 * only if every other node held still has its gates once it is gone.
 */
export function canRefund(tree: SaveTree, cls: ClassId, id: string, pending: Readonly<Record<string, number>>): RefundCheck {
  const node = treeNode(id);
  if (!node || isOwnRoot(node, cls) || (tree.ranks[id] ?? 0) <= 0) return 'none';
  if ((pending[id] ?? 0) <= 0) return 'not-pending';
  // refund() clears a slotted ability as well as its rank. Preview on independent copies.
  const after: SaveTree = { ...tree, ranks: { ...tree.ranks }, slots: [...tree.slots] };
  refund(after, id);
  for (const other of TREE) if (rankOf(after, cls, other.id) > 0 && !isOwnRoot(other, cls) && !gatesMet(after, cls, other)) return 'needed';
  return 'ok';
}

/**
 * The hearts held after the tree changed max hearts from `before` to `after` (Stout Heart, Duelist's Oath). A heart
 * learned comes full; taking it back this visit takes that heart away again (never below 1), so learning and taking
 * back never heals; a heart lost to a learn or a respec only clamps (spec §5). A fallen wanderer (0) stays at 0.
 */
export function heartsAfter(hp: number, before: number, after: number, how: 'learn' | 'refund' | 'respec'): number {
  if (hp <= 0) return hp;
  let h = hp;
  if (how === 'learn' && after > before) h += after - before;
  if (how === 'refund' && after < before) h = Math.max(1, h - (before - after));
  return Math.min(h, after);
}

/** What one press of a node did: learned or took back ranks, or why it did neither. */
export type PressResult = 'learned' | 'refunded' | 'needed' | Exclude<LearnCheck, 'ok'>;

/**
 * One press of a node on the screen (spec §5 and §6, as built after the T-076 review): it learns the next rank while
 * one can be learned; once none can (the last rank, or too few points), a press on a node learned this visit takes
 * back every rank learned this visit that can go. So a two-rank node with points to spare goes 0 → 1 → 2 → 0, and a
 * misclick is always undone by pressing on. `pending` (ranks learned since the screen opened) is updated in place.
 */
export function pressNode(tree: SaveTree, cls: ClassId, id: string, points: number, pending: Record<string, number>): PressResult {
  const check = canLearn(tree, cls, id, points);
  if (check === 'ok') {
    learn(tree, cls, id);
    pending[id] = (pending[id] ?? 0) + 1;
    return 'learned';
  }
  if ((pending[id] ?? 0) <= 0) return check;
  let back = 0;
  while ((pending[id] ?? 0) > 0 && canRefund(tree, cls, id, pending) === 'ok') {
    refund(tree, id);
    pending[id]--;
    back++;
  }
  if (pending[id] === 0) delete pending[id];
  normalizeSlots(tree, cls);
  return back > 0 ? 'refunded' : 'needed';
}

/** Takes one rank back (the caller checked `canRefund`). An ability taken back leaves its slot: slot 1 to the class's own, slot 2 empty. */
export function refund(tree: SaveTree, id: string): void {
  const r = (tree.ranks[id] ?? 0) - 1;
  if (r > 0) tree.ranks[id] = r;
  else {
    delete tree.ranks[id];
    if (tree.slots[0] === id) tree.slots[0] = null;
    if (tree.slots[1] === id) tree.slots[1] = null;
  }
}

/** Whether a node is something a slot can hold: a root (a class skill) or a tier-4 ability (T-077). */
export function isSlottable(node: TreeNode | undefined): node is TreeNode {
  return node?.kind === 'ability';
}

/** What a slottable node casts: a root's class skill, or the ability named by its id. */
export function actionOf(node: TreeNode): ActionId {
  return node.root ?? (node.id as ActionId);
}

/** Whether a slot may hold `id`: a skill or ability held (a rank in it, or the class's own root). */
function holdable(tree: SaveTree, cls: ClassId, id: string | null): id is string {
  const node = id ? treeNode(id) : undefined;
  return isSlottable(node) && rankOf(tree, cls, node.id) > 0;
}

/** The skill in slot 1: the one put there if it is still held, else the class's own. */
export function slottedSkill(tree: SaveTree, cls: ClassId): ActionId {
  const id = tree.slots[0];
  if (holdable(tree, cls, id)) return actionOf(treeNode(id)!);
  return BRANCH_ROOT[CLASS_BRANCH[cls]];
}

/** The skill in slot 2 (T-077): the one put there if it is still held and not the one in slot 1, else none. */
export function slot2Skill(tree: SaveTree, cls: ClassId): ActionId | null {
  const id = tree.slots[1];
  if (!holdable(tree, cls, id)) return null;
  const a = actionOf(treeNode(id)!);
  return a === slottedSkill(tree, cls) ? null : a;
}

/** Which slot holds `id` now: 0, 1, or -1 for none. */
export function slotOf(tree: SaveTree, cls: ClassId, id: string): 0 | 1 | -1 {
  const node = treeNode(id);
  if (!isSlottable(node)) return -1;
  const a = actionOf(node);
  return a === slottedSkill(tree, cls) ? 0 : a === slot2Skill(tree, cls) ? 1 : -1;
}

/** The skills and abilities that can be slotted: every root and tier-4 ability held, in the tree's order. */
export function ownedSkills(tree: SaveTree, cls: ClassId): ActionId[] {
  return TREE.filter((n) => isSlottable(n) && rankOf(tree, cls, n.id) > 0).map(actionOf);
}

/** How a slot is stored: slot 1 keeps the class's own as null (its default); slot 2 keeps the id. */
function store(tree: SaveTree, cls: ClassId, slot: 0 | 1, id: string | null): void {
  const node = id ? treeNode(id) : undefined;
  tree.slots[slot] = slot === 0 && node && isOwnRoot(node, cls) ? null : id;
}

export type SlotResult = 'ok' | 'same' | 'not-held' | 'not-skill' | 'only';

/**
 * Puts a held skill or ability in slot `slot` (spec §3; slot 2 from T-077). One already in the other slot trades places
 * with what this slot held. Slot 1 is never empty: the class's own skill cannot leave it for an empty slot 2 ('only').
 */
export function assignSlot(tree: SaveTree, cls: ClassId, id: string, slot: 0 | 1): SlotResult {
  const node = treeNode(id);
  if (!isSlottable(node)) return 'not-skill';
  if (rankOf(tree, cls, id) <= 0) return 'not-held';
  const one = slottedSkill(tree, cls);
  const two = slot2Skill(tree, cls);
  const a = actionOf(node);
  const here = slot === 0 ? one : two;
  if (a === here) return 'same';
  const there = slot === 0 ? two : one;
  if (a === there) {
    // Trading places: what this slot held goes to the other.
    if (slot === 1 && two === null && isOwnRoot(node, cls)) return 'only';
    store(tree, cls, slot === 0 ? 1 : 0, here);
  }
  store(tree, cls, slot, id);
  normalizeSlots(tree, cls);
  return 'ok';
}

/** Puts a held skill in slot 1 (the class's own is stored as null). Returns false if it cannot go there. */
export function setSlot(tree: SaveTree, cls: ClassId, id: string): boolean {
  const r = assignSlot(tree, cls, id, 0);
  return r === 'ok' || r === 'same';
}

/**
 * A skill or ability just learned (a foreign root or a tier-4 ability) fills an empty slot by itself (spec §3, T-077):
 * slot 1 always holds something, so that is slot 2. Returns the slot filled, or -1.
 */
export function autoSlot(tree: SaveTree, cls: ClassId, id: string): 1 | -1 {
  const node = treeNode(id);
  if (!isSlottable(node) || rankOf(tree, cls, id) <= 0 || slotOf(tree, cls, id) !== -1 || slot2Skill(tree, cls) !== null) return -1;
  tree.slots[1] = id;
  return 1;
}

/** Drops what a slot no longer holds: a slot naming nothing held is emptied, and slot 2 never repeats slot 1. */
export function normalizeSlots(tree: SaveTree, cls: ClassId): void {
  if (tree.slots[0] !== null && (!holdable(tree, cls, tree.slots[0]) || isOwnRoot(treeNode(tree.slots[0])!, cls))) tree.slots[0] = null;
  if (tree.slots[1] !== null && slot2Skill(tree, cls) === null) tree.slots[1] = null;
}

/** The next respec's price (souls). */
export function respecPrice(tree: SaveTree): number {
  return respecCost(tree.respecs);
}

/** A full respec: every point back, the slots back to the class's own. The caller takes the souls and counts it. */
export function respec(tree: SaveTree): void {
  tree.ranks = {};
  tree.slots = [null, null];
}

/** A level gained: the respec counter drops by one per level, so a rare respec stays cheap (spec §5). */
export function decayRespecs(tree: SaveTree, levels: number): void {
  tree.respecs = Math.max(0, tree.respecs - Math.max(0, levels));
}

/**
 * Cleans a saved tree against the tree as it is (on load): ids it no longer knows, ranks past a node's last, ranks
 * in a node not yet built, the class's own root and nodes whose gates no longer hold are dropped (their points come
 * back, as points are counted from ranks), and a slot that names something not held, or slot 2 repeating slot 1, is
 * emptied.
 */
export function cleanRanks(tree: SaveTree, cls: ClassId): void {
  const ranks: Record<string, number> = {};
  for (const [id, r] of Object.entries(tree.ranks)) {
    const node = treeNode(id);
    if (!node || node.soon || isOwnRoot(node, cls) || !(r > 0)) continue;
    ranks[id] = Math.min(node.ranks, Math.floor(r));
  }
  tree.ranks = ranks;
  // Drop what lost its gates, until nothing more falls (a root gone takes its branch's tiers with it).
  for (let changed = true; changed; ) {
    changed = false;
    for (const id of Object.keys(tree.ranks)) {
      const node = treeNode(id)!;
      if (!gatesMet(tree, cls, node)) {
        delete tree.ranks[id];
        changed = true;
      }
    }
  }
  normalizeSlots(tree, cls);
}
