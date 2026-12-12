/**
 * The skill tree's rules (T-076, D-058): what a node costs, which gates it needs, learning and refunding a rank,
 * the slot, the respec and the cleaning of a saved tree. The screen (tree-ui.ts) and `Game` call these; nothing here
 * touches the DOM or the game, only the `SaveTree` it is given.
 *
 * A class's own root is owned from the start and is never stored in `ranks`; every other node is, by id. Pure and
 * Node-safe (tests/tree.test.ts).
 */
import type { ClassId } from '../data/looks.ts';
import { BRANCH_ROOT, CLASS_BRANCH, TREE, TREE_RULES, treeNode, respecCost, type Branch, type TreeNode } from '../data/tree.ts';
import type { SkillId } from '../data/skills.ts';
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
  const after: SaveTree = { ...tree, ranks: { ...tree.ranks } };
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
  return back > 0 ? 'refunded' : 'needed';
}

/** Takes one rank back (the caller checked `canRefund`). A root taken out of slot 1 leaves the class's own there. */
export function refund(tree: SaveTree, id: string): void {
  const r = (tree.ranks[id] ?? 0) - 1;
  if (r > 0) tree.ranks[id] = r;
  else {
    delete tree.ranks[id];
    if (tree.slots[0] === id) tree.slots[0] = null;
    if (tree.slots[1] === id) tree.slots[1] = null;
  }
}

/** The skill in slot 1: the one put there if it is still owned, else the class's own. */
export function slottedSkill(tree: SaveTree, cls: ClassId): SkillId {
  const id = tree.slots[0];
  const node = id ? treeNode(id) : undefined;
  if (node?.root && node.kind === 'ability' && node.tier === 1 && rankOf(tree, cls, node.id) > 0) return node.root;
  return BRANCH_ROOT[CLASS_BRANCH[cls]];
}

/** The skills that can be slotted: every root held (step B; the new abilities come with T-077). */
export function ownedSkills(tree: SaveTree, cls: ClassId): SkillId[] {
  return TREE.filter((n) => n.tier === 1 && n.root && rankOf(tree, cls, n.id) > 0).map((n) => n.root!);
}

/** Puts an owned skill in slot 1 (the class's own is stored as null). Returns false if it cannot go there. */
export function setSlot(tree: SaveTree, cls: ClassId, id: string): boolean {
  const node = treeNode(id);
  if (!node?.root || node.kind !== 'ability' || node.tier !== 1 || rankOf(tree, cls, id) <= 0) return false;
  tree.slots[0] = isOwnRoot(node, cls) ? null : id;
  return true;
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
 * back, as points are counted from ranks), and a slot that names something not held is emptied.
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
  for (const i of [0, 1] as const) {
    const id = tree.slots[i];
    if (id !== null && (i === 1 || !setSlot({ ...tree, slots: [null, null] }, cls, id) || isOwnRoot(treeNode(id)!, cls))) tree.slots[i] = null;
  }
}
