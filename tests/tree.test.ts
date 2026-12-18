/**
 * Node unit tests for the skill tree's data and rules (T-076, D-058; docs/design/SKILL_TREE.md): the 40 nodes and
 * their prices, the rules, the respec price, learning and its gates, free take-backs of pending ranks, slot 1, the
 * respec, cleaning a saved tree on load, the string table, the display HP against the foe tables and the art frames.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRANCH_ROOT, CLASS_BRANCH, DISPLAY_HP, RESPEC, TREE, TREE_FX, TREE_RULES, respecCost, treeNode } from '../src/game/data/tree.ts';
import { CLASS_LEANS } from '../src/game/data/looks.ts';
import { computeMods } from '../src/game/systems/mods.ts';
import { infoHtml, newTreeView, renderTree, type TreeScreen } from '../src/game/systems/tree-ui.ts';
import { CLASS_SKILL } from '../src/game/data/skills.ts';
import { SKELETON, CROW } from '../src/game/data/feilheim.ts';
// Tests may read Aurelheim's tables (rule 6 binds the game code only).
import { DAWN_ARCHER, GILDED_CHAMPION, ROYAL_SENTINEL, ROYAL_SWORDSMAN } from '../src/game/data/aurelheim.ts';
import { NODE_TEXT, TREE_TEXT } from '../src/content/strings.ts';
import { CASTS, TRACK } from '../src/game/data/casts.ts';
import { emptySave, parseSave, type SaveTree } from '../src/game/systems/save.ts';
import { pointsAvailable, pointsSpent } from '../src/game/systems/growth.ts';
import {
  canLearn, canRefund, cleanRanks, decayRespecs, gatesMet, heartsAfter, learn, pressNode, nextCost, ownedIn, rankOf, refund, respec, respecPrice, setSlot, slottedSkill, spentPoints,
} from '../src/game/systems/tree.ts';
import { FRAMES } from '../src/generated/atlas.ts';
import { shrine, treeSigils } from '../scripts/art/skill-tree.ts';
import { treeFxSprites } from '../scripts/art/tree-fx.ts';
import { skillFxSprites } from '../scripts/art/skill-fx.ts';
import { growthFxSprites } from '../scripts/art/growth-fx.ts';

const blank = (): SaveTree => ({ ranks: {}, slots: [null, null], respecs: 0, bonusPoints: [] });

test('the deck shows only the current class and only offers valid purchases or pending refunds', () => {
  const view = newTreeView();
  const tree = blank();
  const mods = computeMods({ relics: [], lean: CLASS_LEANS.blade, ranks: tree.ranks, windBlessing: false });
  const screen: TreeScreen = {
    tree, cls: 'blade', level: 2, points: 1, into: 0, need: 30, souls: 0, atShrine: false,
    respecPrice: 0, spent: 0, device: 'touch', seen: [], mods, modsWith: () => mods,
  };
  for(const cls of TREE_RULES.branches) {
    const html = renderTree({...screen, cls}, view);
    assert.equal(html.match(/data-node="/g)?.length, 9);
    const faces = html.matchAll(/<button [^>]*data-node="([^"]+)"[^>]*aria-label="([^"]+)"[^>]*>([^]*?)<\/button>/g);
    let count = 0;
    for (const [,id,label,face] of faces) {
      assert.ok(label.startsWith(NODE_TEXT[id].name));
      assert.match(face, /class="g-boon-face"/);
      assert.match(face, /class="g-card-badge"[^>]*>.+<\/span>/);
      assert.equal(face.includes('class="g-card-upgrade" aria-hidden="true">Learn</span>'),
        canLearn(tree, cls, id, screen.points) === 'ok');
      assert.ok(face.includes('class="g-card-name" aria-hidden="true">' + NODE_TEXT[id].name + '</span>'));
      count++;
    }
    assert.equal(count, 9);
    for(const node of TREE) assert.equal(html.includes('data-node="' + node.id + '"'),node.branch===cls);
    assert.doesNotMatch(html,/data-jump|g-tree-hyb/);
  }
  const legacy = { ...screen, atShrine:true, tree: { ...tree, ranks:{'phantom-step':1}, slots:['phantom-step',null] as SaveTree['slots'] } };
  const cards = renderTree(legacy,{...view, focus:'phantom-step', armed:true});
  assert.doesNotMatch(cards,/Phantom Step|data-node="phantom-step"/);
  assert.ok(cards.includes(TREE_TEXT.respecMixed));
  assert.equal(legacy.tree.slots[0],'phantom-step');
  const inspect = (id: string) => infoHtml(screen, id, view);
  assert.doesNotMatch(inspect('iron-gyre'), /data-tree-action/);
  assert.doesNotMatch(inspect('phantom-step'), /data-tree-action/);
  assert.match(inspect('keen-edge'), /data-tree-action="keen-edge".*>Learn</);
  const hand = () => renderTree(screen,view);
  const keenEdge = () => hand().split('data-node="keen-edge"')[1].split('</button>')[0];
  assert.match(keenEdge(), /class="g-card-upgrade" aria-hidden="true">Learn<\/span>/);
  pressNode(tree, 'blade', 'keen-edge', 1, view.pending);
  screen.points = 0;
  assert.match(inspect('keen-edge'), />Take back</);
  assert.doesNotMatch(hand(), /g-card-upgrade/);
  screen.points = 2;
  assert.match(inspect('keen-edge'), />Rank up</);
  assert.match(keenEdge(), /class="g-card-upgrade" aria-hidden="true">Rank up<\/span>/);
  pressNode(tree, 'blade', 'opening-strike', 2, view.pending);
  screen.points = 0;
  assert.doesNotMatch(inspect('keen-edge'), /data-tree-action/);
  assert.ok(inspect('keen-edge').includes(TREE_TEXT.needed));
});

test('previewing a refund never unequips a newly learned skill from either slot', () => {
  for (const slot of [0, 1] as const) {
    const tree = blank();
    tree.ranks = { 'keen-edge': 1, 'opening-strike': 1, 'rift-cross': 1 };
    tree.slots[slot] = 'rift-cross';
    assert.equal(canRefund(tree, 'blade', 'rift-cross', { 'rift-cross': 1 }), 'ok');
    assert.equal(tree.slots[slot], 'rift-cross');
    assert.equal(tree.ranks['rift-cross'], 1);
  }
});

test('the tree holds 40 nodes: four columns of nine and four hybrids, in focus order, deep-frozen', () => {
  assert.equal(TREE.length, 40);
  assert.deepEqual(
    TREE.map((n) => n.id),
    [
      'rising-arc', 'keen-edge', 'high-crescent', 'opening-strike', 'third-cut', 'iron-gyre', 'rift-cross', 'duelists-oath', 'crownfall',
      'phantom-step', 'fleet-foot', 'long-shadow', 'close-call', 'second-wind', 'lingering-shade', 'gale-snare', 'gale-dancer', 'echo-wing',
      'ember-bolt', 'kindled-will', 'twin-bolt', 'scorch', 'cinder-feast', 'kindling-pillar', 'ash-comet', 'wildfire', 'pyre-heart',
      'shield-bash', 'stout-heart', 'iron-bash', 'aegis-flask', 'ward-riposte', 'warding-bell', 'frostwake', 'last-stand', 'star-aegis',
      'drawing-cut', 'cinder-wake', 'hearth-ward', 'anvil-strike',
    ],
  );
  for (const b of TREE_RULES.branches)
    assert.deepEqual(
      TREE.filter((n) => n.branch === b).map((n) => n.spot),
      ['t1', 't2l', 't2r', 't3l', 't3r', 't4', 't4r', 't5', 't5r'],
      b,
    );
  assert.equal(new Set(TREE.map((n) => n.id)).size, 40);
  assert.ok(Object.isFrozen(TREE) && Object.isFrozen(TREE[1]) && Object.isFrozen(TREE[1].effects) && Object.isFrozen(TREE[1].cost));
  assert.ok(Object.isFrozen(TREE_RULES) && Object.isFrozen(TREE_FX.burn) && Object.isFrozen(RESPEC) && Object.isFrozen(DISPLAY_HP));
  for (const n of TREE) assert.equal(n.cost.length, n.ranks, `${n.id} prices every rank`);
  assert.equal(treeNode('keen-edge')?.kind, 'stat');
  assert.equal(treeNode('nope'), undefined);
});

test('pinned: the rules, the prices and each branch’s total (own root free)', () => {
  assert.deepEqual({ ...TREE_RULES, branches: [...TREE_RULES.branches] }, {
    bossHitCap: 3,
    abilityCooldownFloor: 2,
    dashCooldownFloor: 0.3,
    foreignRootCost: 2,
    wardCap: 1,
    branches: ['blade', 'wind', 'ember', 'bulwark'],
  });
  const total = (b: string) => TREE.filter((n) => n.branch === b && n.tier !== 1).reduce((s, n) => s + n.cost.reduce((a, c) => a + c, 0), 0);
  assert.deepEqual(['blade', 'wind', 'ember', 'bulwark', 'hybrid'].map(total), [23, 22, 22, 22, 12]);
  for (const n of TREE.filter((x) => x.tier === 1)) assert.deepEqual([...n.cost], [TREE_RULES.foreignRootCost], n.id);
  // The class's own root is the class skill.
  for (const cls of ['blade', 'wind', 'ember', 'bulwark'] as const) assert.equal(BRANCH_ROOT[CLASS_BRANCH[cls]], CLASS_SKILL[cls]);
});

test('every slottable action has a PixelFX track and each new ability survives save and reload', () => {
  assert.deepEqual([...TRACK.ids].sort(), TREE.filter(n => n.kind === 'ability').map(n => n.id).sort());
  for (const id of Object.keys(CASTS)) {
    const save = emptySave();
    const tree = save.character.tree;
    const node = treeNode(id)!;
    assert.equal(canLearn(tree, 'blade', id, node.cost[0]), 'locked');
    for (const n of TREE.filter(n => n.branch === node.branch && n.tier <= node.tier - 2)) {
      if (n.id !== 'rising-arc') learn(tree, 'blade', n.id);
    }
    assert.equal(canLearn(tree, 'blade', id, node.cost[0] - 1), 'poor');
    assert.equal(canLearn(tree, 'blade', id, node.cost[0]), 'ok');
    learn(tree, 'blade', id);
    tree.slots[1] = id;
    const restored = parseSave(JSON.stringify(save)).save.character.tree;
    cleanRanks(restored, 'blade');
    assert.equal(restored.slots[1], id);
    assert.deepEqual(FRAMES['skill.' + id].slice(2), [12, 12]);
  }
});

test('the four new abilities are built (T-077): none is "soon", each learnable once its branch is deep enough', () => {
  assert.deepEqual(TREE.filter((n) => n.soon).map((n) => n.id), []);
  const t = blank();
  assert.equal(canLearn(t, 'blade', 'iron-gyre', 99), 'locked');
  t.ranks = { 'keen-edge': 2, 'high-crescent': 2, 'third-cut': 1 };
  assert.equal(canLearn(t, 'blade', 'iron-gyre', 99), 'ok');
  for (const id of ['iron-gyre', 'lingering-shade', 'kindling-pillar', 'warding-bell']) {
    assert.equal(NODE_TEXT[id].soon, undefined, `${id} no longer says soon`);
    assert.equal(TREE.find((n) => n.id === id)?.kind, 'ability', id);
  }
});

test('pinned: the respec price, 20 souls growing ×1.8 to a cap of 300, easing one step a level', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(respecCost), [20, 36, 65, 117, 210, 300, 300]);
  const t = blank();
  t.respecs = 3;
  assert.equal(respecPrice(t), 117);
  decayRespecs(t, 2);
  assert.equal(t.respecs, 1);
  decayRespecs(t, 5);
  assert.equal(t.respecs, 0);
});

test('learning: the own root is free and held, a foreign root costs 2, tiers need owned nodes in their branch', () => {
  const t = blank();
  assert.equal(rankOf(t, 'blade', 'rising-arc'), 1);
  assert.equal(ownedIn(t, 'blade', 'blade'), 1);
  assert.equal(canLearn(t, 'blade', 'rising-arc', 5), 'max');
  assert.equal(nextCost(t, 'blade', 'rising-arc'), 0);
  assert.equal(nextCost(t, 'blade', 'phantom-step'), 2);
  assert.equal(canLearn(t, 'blade', 'fleet-foot', 5), 'locked', 'Wind T2 needs a Wind node owned');
  assert.equal(canLearn(t, 'blade', 'keen-edge', 0), 'poor');
  assert.equal(canLearn(t, 'blade', 'keen-edge', 1), 'ok');
  learn(t, 'blade', 'keen-edge');
  assert.equal(t.ranks['keen-edge'], 1);
  assert.equal(nextCost(t, 'blade', 'keen-edge'), 2, 'rank 2 costs 2');
  assert.equal(canLearn(t, 'blade', 'opening-strike', 9), 'ok', 'two owned in Blade: root + Keen Edge');
  assert.equal(canLearn(t, 'blade', 'duelists-oath', 9), 'locked');
  // A foreign root opens its branch.
  learn(t, 'blade', 'phantom-step');
  assert.equal(canLearn(t, 'blade', 'fleet-foot', 9), 'ok');
  assert.equal(spentPoints(t, 'blade'), 1 + 2);
  assert.equal(canLearn(t, 'blade', 'nope', 9), 'unknown');
  // Hybrids need three owned in each of their two branches.
  assert.equal(canLearn(t, 'blade', 'drawing-cut', 9), 'locked');
  t.ranks = { ...t.ranks, 'high-crescent': 1, 'fleet-foot': 1, 'long-shadow': 1 };
  assert.ok(gatesMet(t, 'blade', treeNode('drawing-cut')!));
});

test('growth counts the tree: points are level − 1 + bonus − spent', () => {
  const s = emptySave('2026-12-12T00:00:00.000Z');
  s.progress.xp.total = 10_000;
  const before = pointsAvailable(s);
  assert.ok(before > 3);
  learn(s.character.tree, 'blade', 'keen-edge');
  learn(s.character.tree, 'blade', 'phantom-step');
  assert.equal(pointsSpent(s), 3);
  assert.equal(pointsAvailable(s), before - 3);
});

test('take-backs are free only for ranks learned this visit, and never pull a gate out from under another node', () => {
  const t = blank();
  const pending: Record<string, number> = {};
  learn(t, 'blade', 'keen-edge');
  pending['keen-edge'] = 1;
  learn(t, 'blade', 'third-cut');
  pending['third-cut'] = 1;
  assert.equal(canRefund(t, 'blade', 'keen-edge', pending), 'needed', 'Third Cut needs two owned in Blade');
  assert.equal(canRefund(t, 'blade', 'third-cut', pending), 'ok');
  assert.equal(canRefund(t, 'blade', 'rising-arc', pending), 'none');
  assert.equal(canRefund(t, 'blade', 'keen-edge', {}), 'not-pending');
  refund(t, 'third-cut');
  assert.equal(t.ranks['third-cut'], undefined);
  assert.equal(canRefund(t, 'blade', 'keen-edge', pending), 'ok');
});

test('a press learns while it can, then takes back every rank learned this visit: 0 → 1 → 2 → 3 → 0 (the T-076 review)', () => {
  const t = blank();
  const pending: Record<string, number> = {};
  const ranks: number[] = [];
  const results: string[] = [];
  for (let i = 0; i < 8; i++) {
    results.push(pressNode(t, 'blade', 'keen-edge', 10 - spentPoints(t, 'blade'), pending));
    ranks.push(rankOf(t, 'blade', 'keen-edge'));
  }
  assert.deepEqual(ranks, [1, 2, 3, 0, 1, 2, 3, 0]);
  assert.deepEqual(results, ['learned', 'learned', 'learned', 'refunded', 'learned', 'learned', 'learned', 'refunded']);
  assert.deepEqual(pending, {});
  // With points for rank 1 only, the second press takes it back.
  assert.equal(pressNode(t, 'blade', 'keen-edge', nextCost(t, 'blade', 'keen-edge'), pending), 'learned');
  assert.equal(pressNode(t, 'blade', 'keen-edge', 0, pending), 'refunded');
  assert.equal(rankOf(t, 'blade', 'keen-edge'), 0);
  // A rank learned before this visit is never taken back by a press; one another node needs stays.
  learn(t, 'blade', 'keen-edge');
  assert.equal(pressNode(t, 'blade', 'keen-edge', 0, {}), 'poor');
  const p2: Record<string, number> = { 'third-cut': 0 };
  assert.equal(pressNode(t, 'blade', 'third-cut', 10, p2), 'learned');
  const p3: Record<string, number> = { 'keen-edge': 1 };
  t.ranks['keen-edge'] = 1;
  assert.equal(pressNode(t, 'blade', 'keen-edge', 0, p3), 'needed', 'Third Cut needs it');
  assert.equal(rankOf(t, 'blade', 'keen-edge'), 1);
});

test('hearts: learning a heart fills it, taking it back this visit removes it, a respec only clamps (the T-076 review)', () => {
  // Stout Heart learned and taken back at 2/5 leaves 2/5, never a free heal.
  assert.equal(heartsAfter(2, 5, 6, 'learn'), 3);
  assert.equal(heartsAfter(3, 6, 5, 'refund'), 2);
  // Duelist's Oath at 3/5: learned 3/4, taken back 3/5.
  assert.equal(heartsAfter(3, 5, 4, 'learn'), 3);
  assert.equal(heartsAfter(3, 4, 5, 'refund'), 3);
  assert.equal(heartsAfter(5, 5, 4, 'learn'), 4);
  // A respec only clamps, whichever way max hearts moves.
  assert.equal(heartsAfter(6, 6, 5, 'respec'), 5);
  assert.equal(heartsAfter(3, 4, 5, 'respec'), 3);
  // Never below 1 on a take-back; a fallen wanderer stays fallen.
  assert.equal(heartsAfter(1, 6, 5, 'refund'), 1);
  assert.equal(heartsAfter(0, 5, 6, 'learn'), 0);
});

test('slot 1: a learned root can go there, the own root is stored as null, a refund or respec puts the class skill back', () => {
  const t = blank();
  assert.equal(slottedSkill(t, 'blade'), 'rising-arc');
  assert.equal(setSlot(t, 'blade', 'ember-bolt'), false, 'not learned');
  assert.equal(setSlot(t, 'blade', 'keen-edge'), false, 'not a skill');
  learn(t, 'blade', 'ember-bolt');
  assert.equal(setSlot(t, 'blade', 'ember-bolt'), true);
  assert.deepEqual(t.slots, ['ember-bolt', null]);
  assert.equal(slottedSkill(t, 'blade'), 'ember-bolt');
  assert.equal(setSlot(t, 'blade', 'rising-arc'), true);
  assert.deepEqual(t.slots, [null, null]);
  setSlot(t, 'blade', 'ember-bolt');
  refund(t, 'ember-bolt');
  assert.equal(slottedSkill(t, 'blade'), 'rising-arc');
  learn(t, 'blade', 'ember-bolt');
  setSlot(t, 'blade', 'ember-bolt');
  respec(t);
  assert.deepEqual(t, { ranks: {}, slots: [null, null], respecs: 0, bonusPoints: [] });
});

test('a saved tree is cleaned on load: unknown, unbuilt, own-root and ungated ranks go, ranks are clamped', () => {
  const t = blank();
  t.ranks = { 'rising-arc': 1, 'keen-edge': 7, 'iron-gyre': 1, ghost: 2, 'fleet-foot': 1, 'gale-dancer': 1 };
  t.slots = ['ghost', 'keen-edge'];
  cleanRanks(t, 'blade');
  // Fleet Foot needs a Wind node, which went with nothing; Gale Dancer needs five.
  assert.deepEqual(t.ranks, { 'keen-edge': 3 });
  assert.deepEqual(t.slots, [null, null]);
});

test('the string table names every node and every rank, and the HUD and screen lines are pinned', () => {
  for (const n of TREE) {
    const s = NODE_TEXT[n.id];
    assert.ok(s?.name && s.line, n.id);
    if (!n.soon) assert.equal(s.ranks.length, n.ranks, `${n.id} describes each rank`);
  }
  assert.equal(Object.keys(NODE_TEXT).length, 40);
  assert.equal(TREE_TEXT.firstLevel, 'Skill point! Press P');
  assert.equal(TREE_TEXT.firstLevelPad, 'Skill point! Press LS');
  assert.equal(TREE_TEXT.pipKey(1, 'P'), '+1 · P');
  assert.equal(TREE_TEXT.pipKey(2, 'LS'), '+2 · LS');
  assert.equal(TREE_TEXT.respecAway, 'Respec: at a shrine');
  assert.equal(TREE_TEXT.breakpoint('Skeleton', 3, 2, 'hits'), 'Skeleton: 3→2 hits');
  // Player text never shows an internal task id (the T-076 review).
  for (const s of Object.values(NODE_TEXT)) for (const line of [s.name, s.line, ...s.ranks, s.soon ?? '']) assert.doesNotMatch(line, /\b(T|D|TD|Q)-\d{3}\b/, line);
});

test('the info pane’s foe HP matches the foe tables', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(DISPLAY_HP).map(([k, v]) => [k, v.hp])),
    { crow: CROW.hp, skeleton: SKELETON.hp, rarch: DAWN_ARCHER.hp, rsword: ROYAL_SWORDSMAN.hp, rsent: ROYAL_SENTINEL.hp, rchamp: GILDED_CHAMPION.hp },
  );
});

test('each node has distinct pixel art and every branch has a reproducible shrine', () => {
  const icons = treeSigils();
  assert.equal(new Set(icons.map(({ img }) => img.data.join(','))).size, TREE.length);
  for (const { name, img } of icons) {
    assert.deepEqual(FRAMES[name].slice(2), [16, 16]);
    assert.ok(img.data.some((v) => v !== 0));
  }
  for (const branch of TREE_RULES.branches) {
    const scene = shrine(branch);
    assert.deepEqual([scene.w, scene.h], [112, 240]);
    assert.deepEqual(scene.data, shrine(branch).data);
  }
});

test('the tree’s art: 22 frames packed after the level-up’s, the right sizes, on the atlas', () => {
  const sprites = treeFxSprites();
  assert.equal(sprites.length, 22);
  const names = sprites.map((s) => s.name);
  assert.deepEqual(names.slice(0, 2), ['fx.burn.0', 'fx.burn.1']);
  for (const b of TREE_RULES.branches) for (const k of ['stat', 'notable', 'keystone']) assert.ok(names.includes(`tnode.${b}.${k}`));
  for (const n of TREE.filter((x) => x.branch === 'hybrid')) assert.ok(names.includes(`tnode.hybrid.${n.id}`));
  assert.ok(names.includes('tnode.lock'));
  // The sealed tablet of a node not built yet, and the NEW and slot-1 tags (the T-076 review).
  assert.deepEqual(names.slice(-3), ['tnode.soon', 'tnode.tag.new', 'tnode.tag.slot']);
  assert.deepEqual(sprites.slice(-3).map((s) => [s.img.w, s.img.h]), [[12, 12], [18, 9], [7, 9]]);
  for (const s of sprites) {
    const f = FRAMES[s.name];
    assert.ok(f, `${s.name} is on the atlas`);
    assert.deepEqual([f[2], f[3]], [s.img.w, s.img.h], s.name);
  }
  assert.deepEqual([sprites[0].img.w, sprites[0].img.h], [7, 9]);
  // Below every frame painted before them, so none of those moved.
  const before = [...skillFxSprites(), ...growthFxSprites()].map((s) => FRAMES[s.name]);
  const lowest = Math.max(...before.map((f) => f[1]));
  for (const s of sprites) assert.ok(FRAMES[s.name][1] >= lowest, s.name);
});
