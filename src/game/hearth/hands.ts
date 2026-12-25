/**
 * The wanderer's hands (T-176): where they reach, what they dig, set down, swing, throw, sow and catch. The pointer says
 * where; without one the hand finds the nearest sensible place in front of the feet.
 */
import { ARMS, DIG, PLAYER } from './data/balance.ts';
import { FISH, itemOf, type Item } from './data/items.ts';
import { GEMS, URN } from './data/loot.ts';
import { objOf } from './data/objects.ts';
import { CELLS, SOILS, T_AIR, T_BURIED, T_EDGE, T_FARM, T_LINE, tileOf, WALL_KIND, wallOf } from './data/tiles.ts';
import { nextKeepsake } from './rules/ledger.ts';
import { count } from './rules/bag.ts';
import { bestTool } from './rules/tools.ts';
import { anchor, dragCells, falling, holds, thingFits, tileFits, wallFits, trade, twin } from './rules/build.ts';
import { reap } from './rules/day.ts';
import { mightOf } from './rules/self.ts';
import { roll, rollInt, tally, type Blueprint } from './state.ts';
import type { HearthGame } from './game.ts';
import type { Placed, Slot } from './world.ts';

export type BuildMode = 'place' | 'raze' | 'copy' | 'paste';
export interface Cast { x: number; y: number; vx: number; vy: number; wet: boolean; t: number; bite: number; hooked: boolean }
/** What the arms of the old houses do besides cutting, in words; hands.ts and wild.ts make it true. */
export const GIFT_SAYS: Readonly<Record<string, string>> = Object.freeze({
  behind: 'Three times as deep from behind.', reap: 'Every life it ends gives back ember and blood.', harvest: 'Cuts every plant it passes, for twice the yield.',
  wake: 'What it kills rises, and hunts the next.', crows: 'Three crows, and they find their own way.', root: 'What it touches stands rooted.', bones: 'Bones, thrown high.',
  pierce: 'Goes through guards, and through whoever is behind.', stun: 'One blow in three leaves them reeling.', moon: 'By night it is a third sharper and throws a crescent.', burn: 'What it strikes burns.',
  vein: 'Shows ore while it is held, and breaks it loose where its light bursts.', quake: 'The ground runs out from the blow on both sides.', gate: 'Every blow lands on two others as well.', guard: 'While it is in hand, an eighth less of every blow reaches you.', leech: 'Gives back life with every blow.', swift: 'Three bolts to a winding.',
});
export const gemBy = (r: number): string => { let q = r * GEMS.reduce((a, b) => a + b.w, 0); return GEMS.find((g) => (q -= g.w) <= 0)?.id ?? GEMS[0]!.id; };
const DIGS: Readonly<Record<string, readonly string[]>> = { soil: ['#7a5638', '#4c3426', '#a07a52'], stone: ['#8d8894', '#5a5662', '#b4aebb'], wood: ['#a5713f', '#6d4627', '#d0a066'], metal: ['#b8bcc6', '#6a6e7a', '#fff2c8'], glass: ['#bfe8ee', '#7fb6c4', '#ffffff'] };

/** So long is a press still a click. */
const HOLD = 0.55;
/** How many cells to either side a whole building may go. */
const KIT_REACH = 11;
export class Hands {
  /** The pointer in the view, when there is one. */
  pointer: { x: number; y: number } | null = null;
  /** The cell the hand is at, and the point in the world. */
  at = { c: 0, r: 0, x: 0, y: 0, by: false };
  /** When the pointer last moved or another thing was taken in hand. */
  moved = 0;
  private was = '';
  /** Held down: the main button, and the other. */
  press = false;
  build: { mode: BuildMode; item: string | null; field: boolean; drag: { c: number; r: number } | null; paste: Blueprint | null } | null = null;
  flip = false;
  readonly cracks = new Map<number, { hp: number; most: number; t: number }>();
  cast: Cast | null = null;
  /** Until a thing can be used, struck, eaten again. */
  cool = 0;
  sated = 0;
  draughtCool = 0;
  shield = 0;
  combo = 0;
  why: { text: string; t: number } | null = null;
  /** A click so short that no step saw it. */
  poked = false;
  /** A thing that is used when the button is let go again, and not taken down. */
  private tap: { t: Placed; for: number } | null = null;
  private digT = 0;
  private fresh = true;
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }

  get item(): Item | null { if (this.build) return this.build.item ? itemOf(this.build.item) : null; const b = this.g.s.me.bag[this.g.s.me.hot]; return b ? itemOf(b.id) : null; }
  /** The arm one strikes with: what is in the hand if it is one, else what is worn. */
  get arm(): Item | null { const it = this.build ? null : this.item; if (it?.arms) return it; const w = this.g.s.me.worn.weapon; return w ? itemOf(w) : null; }
  get reach(): number { const { g } = this; return (g.home && this.build ? 18 : g.home ? PLAYER.reach + 2.5 : PLAYER.reach) + g.q.reach; }
  say(text: string): void { if (this.why?.text !== text || this.why.t < 0.6) this.g.sfx('deny'); this.why = { text, t: 1.6 }; }

  // ── Where ──────────────────────────────────────────────────────────────────
  find(up: boolean, down: boolean): void {
    const { g } = this;
    const p = g.me;
    const now = this.pointer ? `${Math.round(this.pointer.x)},${Math.round(this.pointer.y)},${g.s.me.hot},${this.press}` : '';
    if (now !== this.was) { this.was = now; this.moved = g.t; }
    const it = this.item;
    if (this.pointer) {
      const x = this.pointer.x + g.cam.x;
      const y = this.pointer.y + g.cam.y;
      this.at = { x, y, c: Math.floor(x / 16), r: Math.floor(y / 16), by: true };
      if (it && !this.build?.drag) this.ease(it);
      if (!this.build) this.mean(it);
      return;
    }
    const c0 = Math.floor(p.cx / 16);
    const foot = Math.floor((p.foot - 1) / 16);
    const f = p.facing;
    const set = (c: number, r: number) => { this.at = { c, r, x: c * 16 + 8, y: r * 16 + 8, by: false }; };
    const things = !!it && !it.grows && (it.tile !== undefined || it.object !== undefined || it.wall !== undefined || it.kit !== undefined);
    const digs = !!it && !things && !it.grows && !it.arms && !it.tool?.does && !this.spends(it);
    if (digs || !it) {
      // The first thing in the way, from the feet up; or straight down, or overhead.
      const cells: [number, number][] = down ? [[c0, foot + 1], [c0 + f, foot + 1], [c0, foot + 2]] : up ? [[c0, foot - 2], [c0 + f, foot - 2], [c0, foot - 3]] : [[c0 + f, foot], [c0 + f, foot - 1], [c0 + f * 2, foot], [c0 + f * 2, foot - 1], [c0 + f, foot + 1]];
      for (const [c, r] of cells) if ((g.w.get(c, r) !== T_AIR && tileOf(g.w.get(c, r)).need < 99) || g.w.any(c, r)) { set(c, r); return; }
      set(...cells[0]!);
      return;
    }
    if (things) {
      const o = it.object ? objOf(it.object) : null;
      const cells: [number, number][] = down ? [[c0 + f, foot + 1], [c0, foot + 1], [c0 + f * 2, foot + 1]] : up ? [[c0 + f, foot - 1], [c0, foot - 3], [c0 + f, foot - 2]] : [[c0 + f * (o ? 1 + (o.w >> 1) : 1), foot], [c0 + f * 2, foot], [c0 + f, foot - 1], [c0 + f, foot + 1], [c0 + f * 2, foot + 1]];
      for (const [c, r] of cells) if (!this.no(it, c, r)) { set(c, r); return; }
      set(...cells[0]!);
      return;
    }
    if (it.tool?.does === 'hoe') { set(c0 + (down ? 0 : f), foot + 1); return; }
    if (it.grows) { set(c0 + (down ? 0 : f), foot); return; }
    if (it.tool?.does) { set(c0 + f * (down ? 1 : 2), foot + 1); return; }
    set(c0 + f * 5, up ? foot - 5 : foot - 1);
  }
  /** A thing that stands on the ground is held out over the ground, and never further off than the arm goes. */
  private ease(it: Item): void {
    const { g, at } = this;
    const { w } = g;
    const o = it.object ? objOf(it.object) : null;
    if (!it.kit && o?.on !== 'floor') return;
    const most = it.kit ? KIT_REACH : Math.floor(this.reach);
    const c0 = Math.floor(g.me.cx / 16);
    if (!w.any(at.c, at.r)) at.c = Math.max(c0 - most, Math.min(c0 + most, at.c));
    if (it.kit) return;
    const c1 = at.c;
    const r1 = at.r;
    const ground = (c: number): number => { let r = r1; for (let k = 0; k < 7 && w.solid(c, r); k++) r--; for (let k = 0; k < 12 && !holds(w, c, r + 1); k++) r++; return r; };
    at.r = ground(c1);
    // If something stands there already, right beside it will do as well.
    if (!this.build && this.no(it, at.c, at.r)) for (const d of [1, -1, 2, -2, 3, -3, 4, -4]) { const r = ground(c1 + d); if (this.near(c1 + d, r) && !this.no(it, c1 + d, r)) { at.c = c1 + d; at.r = r; break; } }
  }
  /**
   * What somebody means who points nearly at a thing: at the leaves of a tree, right beside a stone, or at the little
   * picture that hangs over it. Where the hand could set down what it holds, it means just that place.
   */
  private mean(it: Item | null): void {
    const { g, at } = this;
    const { w } = g;
    if (it?.tool?.does || it?.grows || it?.kit) return;
    const p = this.pointer!;
    const sign = this.signs.find((q) => p.x >= q.x && p.x < q.x + q.w && p.y >= q.y && p.y < q.y + q.h);
    const row = Math.floor(g.me.cy / 16);
    const aim = (t: Placed): void => { const o = objOf(t.k); at.c = Math.max(t.c, Math.min(t.c + o.w - 1, at.c)); at.r = Math.max(t.r, Math.min(t.r + o.h - 1, o.wild?.tree ? row : at.r)); };
    if (sign) { const t = w.things.get(sign.id); at.x = sign.tx; at.y = sign.ty; at.c = Math.floor(at.x / 16); at.r = Math.floor(at.y / 16); if (t) aim(t); return; }
    const under = w.any(at.c, at.r);
    if (under) { if (objOf(under.k).wild?.tree) aim(under); return; }
    if (CELLS[w.get(at.c, at.r)] === 1 || (it && this.sets(it) && this.near() && !this.no(it, at.c, at.r))) return;
    let best: Placed | null = null;
    let far = 1e9;
    for (const t of w.near(at.c, at.r, 6)) {
      const o = objOf(t.k);
      if (!o.wild || o.tags.includes('cache')) continue;
      const [x, y] = [t.c * 16, t.r * 16];
      // The crown of a tree is much wider than the stem it stands on.
      const [l, u, d] = o.wild.tree ? [30, 30, 0] : [9, 9, 4];
      if (at.x < x - l || at.x > x + o.w * 16 + l || at.y < y - u || at.y > y + o.h * 16 + d) continue;
      const k = Math.hypot(at.x - x - o.w * 8, (at.y - y - o.h * 8) / 2);
      if (k < far) { far = k; best = t; }
    }
    if (best) aim(best);
  }
  /** Little pictures on the glass that stand for something in the world: the view hangs them up, the hand may point at them. */
  readonly signs: { x: number; y: number; w: number; h: number; tx: number; ty: number; id: number }[] = [];
  near(c = this.at.c, r = this.at.r): boolean { const p = this.g.me; return Math.hypot(c * 16 + 8 - p.cx, r * 16 + 8 - p.cy) <= this.reach * 16 + 8; }
  /** Why an item cannot be put there, or null. */
  no(it: Item, c: number, r: number): string | null {
    const { g } = this;
    if (it.kit) { const plan = g.raising.plan(it.kit); const a = g.raising.corner(plan, c, r); return g.raising.no(plan, a.c, a.r); }
    if (it.object && objOf(it.object).station && !g.mem.has(c, r)) return 'It only works in the light.';
    // What the house is asking for would not count out there.
    if (it.object && it.object !== 'hearth' && g.s.path && g.guide.now?.step.do === 'put' && g.guide.now.step.id === it.id && !g.mem.has(c, r)) return 'Put it nearer to the fire.';
    if (it.tile !== undefined) {
      const was = g.w.get(c, r);
      // Over something built of the same kind: it changes places with it.
      if (was !== T_AIR && was !== it.tile && was !== T_LINE && it.tile !== T_LINE && !tileOf(was).wild && tileOf(was).need < 99 && tileOf(was).cell === tileOf(it.tile).cell && was !== T_FARM) return null;
      if (CELLS[it.tile] === 1 && g.company?.friendly.some((f) => f.body.x < c * 16 + 16 && f.body.x + 10 > c * 16 && f.body.y < r * 16 + 16 && f.foot > r * 16)) return 'Somebody is standing there.';
      return tileFits(g.w, it.tile, c, r, { me: g.me.body, lit: (a, b) => g.mem.has(a, b) });
    }
    if (it.wall !== undefined) return wallFits(g.w, it.wall, c, r);
    if (it.object) { const o = objOf(it.object); const a = anchor(o, c, r); const old = twin(g.w, o, a.c, a.r); if (old) return null; const no = thingFits(g.w, o, a.c, a.r); if (no) return no; if (o.id === 'waylight' && g.mem.lit.length === 0) return 'Light your Hearth first.'; return null; }
    return 'That cannot be set down.';
  }

  // ── Every step ─────────────────────────────────────────────────────────────
  step(dt: number, up: boolean, down: boolean): void {
    const { g } = this;
    this.cool = Math.max(0, this.cool - dt);
    this.digT = Math.max(0, this.digT - dt);
    this.sated = Math.max(0, this.sated - dt);
    this.draughtCool = Math.max(0, this.draughtCool - dt);
    this.shield = Math.max(0, this.shield - dt);
    if (this.why && (this.why.t -= dt) <= 0) this.why = null;
    for (const [i, q] of this.cracks) if ((q.t -= dt) <= 0) this.cracks.delete(i);
    this.find(up, down);
    if (this.item?.tool && !this.item.tool.does) this.lastTool = g.s.me.hot;
    this.fish(dt);
    const on = this.press || this.poked;
    this.poked = false;
    if (this.tap) {
      this.tap.for += dt;
      const { t } = this.tap;
      if (!this.press) { this.tap = null; this.fresh = true; if (g.w.things.has(t.id)) g.touch(t); return; }
      if (this.tap.for < HOLD || !this.item?.tool || this.item.tool.does) return;
      this.tap = null;
    }
    if (!this.press) this.held1 = false;
    if (!on) { this.fresh = true; return; }
    if (this.held1) return;
    if (g.me.stun > 0 || g.busy) return;
    // A press that comes a moment too soon waits its turn, and is not lost.
    if (this.fresh && this.cool > 0) return;
    this.main();
    this.fresh = !this.press;
  }
  /** The main button, held. */
  /** What somebody has built: things, blocks, and the walls behind. */
  private built(c: number, r: number): boolean { const { w } = this.g; const n = w.get(c, r); const t = CELLS[n] === 1 ? null : w.any(c, r); return t ? !objOf(t.k).wild : n !== T_AIR ? !tileOf(n).wild : WALL_KIND[w.back(c, r)]! >= 2; }
  private onBuilt = false;
  private main(): void {
    // A hand that is digging does not go on into a house because the pointer slid over it.
    if (this.fresh) this.onBuilt = this.built(this.at.c, this.at.r); else if (this.item?.tool && !this.item.tool.does && !this.build) { const mine = this.built(this.at.c, this.at.r); if (mine && !this.onBuilt) return; this.onBuilt = mine; }
    const { g } = this;
    const p = g.me;
    if (this.at.by && Math.abs(this.at.x - p.cx) > 6 && !p.swing) p.facing = this.at.x < p.cx ? -1 : 1;
    if (this.build) { this.buildAt(); return; }
    const it = this.item;
    const danger = this.foeNear();
    const { c, r } = this.at;
    const t = g.w.any(c, r);
    // A click on something with a use, uses it; held down with a tool in the hand, it is taken up again.
    if (this.fresh && t && !danger && !it?.kit && !(it && this.sets(it) && !this.no(it, c, r))) {
      const verb = g.verb(t);
      if (verb && (this.at.by ? Math.hypot(this.at.x - p.cx, this.at.y - p.cy) < 110 : this.near())) { this.tap = { t, for: 0 }; return; }
      if (verb && this.at.by) { this.say('Walk closer.'); return; }
    }
    if (it?.tool?.does) { if (this.fresh || it.tool.does === 'hoe' || it.tool.does === 'can') this.work(it); return; }
    if (it?.grows) { this.sow(it); return; }
    // On something wild, a full hand takes; in an empty place, it sets down.
    if (this.fresh) this.takes = !!it && this.sets(it) && this.wants(c, r) && (!it.object || !!t) && !!this.no(it, c, r);
    if (this.takes) { if (!this.built(c, r) && this.wants(c, r)) { const tool = this.toolFor(c, r); if (tool) this.dig(tool); } return; }
    if (it && this.sets(it) && danger && this.fresh && this.foeAt()) { this.strike(); return; }
    if (it && this.sets(it)) { if (this.fresh || (it.object === undefined && !it.kit)) this.put(it); return; }
    if (danger || (it?.arms && !this.wants(c, r))) { this.strike(); return; }
    // Nobody eats because they pointed at a wall.
    const hard = this.near(c, r) && CELLS[g.w.get(c, r)] === 1;
    if (it && this.spends(it) && !hard && !(t && objOf(t.k).wild)) { if (this.fresh) this.spend(it); return; }
    const tool = this.toolFor(c, r);
    if (tool) { this.dig(tool); return; }
    if (hard) { if (this.fresh) this.say('Take a pick in your hand for what somebody built.'); return; }
    if (!it || it.arms) { if (this.fresh && this.pluck()) return; this.strike(); return; }
    if (this.fresh) this.spend(it);
  }
  private takes = false;
  /** Something that means harm, right under the pointer. */
  private foeAt(): boolean { const { at } = this; return this.g.wild.foes.some((f) => !f.beast && f.st !== 'die' && Math.abs(f.x - at.x) < f.body.w / 2 + 12 && Math.abs(f.y - f.body.h / 2 - at.y) < f.body.h / 2 + 12); }
  private sets(it: Item): boolean { return it.tile !== undefined || it.wall !== undefined || it.object !== undefined || it.kit !== undefined; }
  private spends(it: Item): boolean { return ['food', 'drink', 'draught', 'use', 'plan', 'keepsake'].includes(it.kind) || !!it.use || !!it.heals; }
  /** Something that means harm, close enough and on the side one looks to. */
  private foeNear(): boolean {
    const { g } = this;
    const { cx, cy, facing } = g.me;
    const far = 26 + (this.arm?.arms ? ARMS[this.arm.arms.kind]!.reach : 16);
    return g.wild.foes.some((f) => !f.beast && f.st !== 'die' && Math.abs(f.y - f.body.h / 2 - cy) < 34 && ((f.x - cx) * facing > -14) && Math.abs(f.x - cx) < far + f.body.w / 2);
  }
  /** Whether there is something wild at a cell that a tool would work on, near enough to reach. */
  private wants(c: number, r: number): boolean { const { w } = this.g; const t = w.any(c, r); return this.near(c, r) && (t ? !!objOf(t.k).wild && !objOf(t.k).tags.includes('cache') : (tileOf(w.get(c, r)).wild ?? false) && tileOf(w.get(c, r)).need < 99); }
  /**
   * The tool for what lies there: the one in the hand if it will do, or else the best in the bag. Nobody has to change
   * tools between a tree and a stone. What somebody built is only taken down by a tool held for it.
   */
  private toolFor(c: number, r: number): Item | null {
    const { w, s } = this.g;
    const held = this.item?.tool && !this.item.tool.does ? this.item : null;
    const n = w.get(c, r);
    const t = CELLS[n] === 1 ? null : w.any(c, r);
    const wild = t ? objOf(t.k).wild : null;
    if (t && !wild) return held;
    if (!t && !(n !== T_AIR && tileOf(n).wild)) return held;
    if (wild?.tool === 'hand') return held ?? bestTool(s.me.bag, 'pick', 0) ?? bestTool(s.me.bag, 'axe', 0);
    const kind = wild ? (wild.tool as 'axe' | 'pick') : 'pick';
    const need = wild ? wild.need : tileOf(n).need;
    if ((held?.tool![kind] ?? -1) >= need) return held;
    const best = bestTool(s.me.bag, kind, need) ?? bestTool(s.me.bag, kind, 0);
    if (best) return best;
    if (!t && tileOf(n).sound === 'soil') return held ?? bestTool(s.me.bag, 'axe', 0);
    if (this.fresh && this.near(c, r)) this.say(kind === 'axe' ? 'You need an axe for this.' : 'You need a pick for this.');
    return held;
  }

  // ── Digging ────────────────────────────────────────────────────────────────
  /** Something wild one can take by hand, right there. */
  pluck(): boolean {
    const t = this.g.w.any(this.at.c, this.at.r);
    if (!t || !this.near()) return false;
    const o = objOf(t.k);
    if (o.wild?.tool === 'hand' && !o.tags.includes('cache')) { this.g.me.swing = this.swingOf('tool', '', 0.2); this.gather(t, 1); this.cool = 0.12; return true; }
    return false;
  }
  private swingOf(how: 'arms' | 'thrust' | 'tool' | 'aim', item: string, time: number): NonNullable<HearthGame['me']['swing']> { const p = this.g.me; return { t: 0, time, how, dir: p.facing, item, angle: Math.atan2(this.at.y - (p.cy - 3), this.at.x - p.cx), struck: false, hit: new Set() }; }
  private dig(it: Item): void {
    if (this.digT > 0) return;
    const { g } = this;
    const { w } = g;
    const { c, r } = this.at;
    const tool = it.tool!;
    const speed = tool.speed * (1 + g.q.dig);
    this.digT = DIG.hit;
    g.me.swing = this.swingOf('tool', it.id, DIG.hit * 1.05);
    const n = w.get(c, r);
    const t = w.any(c, r);
    if (!this.near()) { if (this.fresh && (t ? objOf(t.k).wild : CELLS[n] === 1)) this.say('Walk closer.'); return; }
    const chop = tool.axe !== undefined;
    // What stands there comes before the ground behind it.
    if (t && !(CELLS[n] === 1)) {
      const o = objOf(t.k);
      if (o.tags.includes('cache') && t.k !== 'urn' && !t.d?.open) { this.say('Open it. It has waited long enough.'); this.digT = 0.5; return; }
      if (o.tags.some((q) => q === 'bell' || q === 'seal' || q === 'exit' || q === 'lore' || q === 'lost')) return;
      if (t.d?.lock) { this.say('Locked. It wants its key.'); this.digT = 0.5; return; }
      if (t.d?.z !== undefined) { this.say('It belongs to the wall, and the wall is not finished with it.'); this.digT = 0.5; return; }
      const wild = o.wild;
      if (wild && wild.tool !== 'hand') {
        const power = wild.tool === 'axe' ? tool.axe : tool.pick;
        if (power === undefined) { this.digT = 0.4; return; }
        if (power < wild.need) { this.say('You need a better pick for this.'); this.digT = 0.4; return; }
      }
      if (t.bag?.some(Boolean)) { this.say('Empty it first.'); this.digT = 0.5; return; }
      if (t.k === 'hearth') { this.digT = 0.6; return; }
      // What has a use is not taken up by a hand that only rested on it.
      const hp = wild ? wild.hp : g.verb(t) ? 1 : 0.4;
      g.sfx(o.mat === 'timber' || wild?.tool === 'axe' ? 'swing' : 'hit');
      g.chips(t.c * 16 + o.w * 8, r * 16 + 8, wild?.tool === 'axe' || !wild ? 'wood' : 'stone', 3);
      if (this.crack(c, r, hp, (wild?.tool === 'axe' && !chop ? 0.3 : speed) * DIG.hit, t)) { if (wild) this.gather(t, 1); else this.raze(t); }
      else g.shaken = { id: t.id, t: 0.16 };
      return;
    }
    if (n === T_AIR || (CELLS[n] === 0 && tileOf(n).need >= 99)) {
      if (WALL_KIND[w.back(c, r)]! >= 2 && this.g.home) { if (this.crack(c, r, 0.35, speed * DIG.hit)) this.razeWall(c, r); g.sfx('step'); }
      return;
    }
    const tile = tileOf(n);
    if (tile.need >= 99) { this.say(n === T_EDGE ? 'The land ends here.' : 'This wall will not be broken. There is a door.'); this.digT = 0.5; return; }
    const power = tool.pick ?? (tile.sound === 'wood' || tile.sound === 'soil' ? 1 : 0);
    if (power < tile.need) { g.sfx('clang'); g.chips(c * 16 + 8, r * 16 + 8, 'metal', 2); this.say('You need a better pick for this.'); this.digT = 0.5; return; }
    // The ground does not go from under a bench because somebody dug beside it.
    const above = this.above(c, r);
    if (above) { this.say(above); this.digT = 0.5; return; }
    g.sfx(tile.sound === 'soil' ? 'step' : tile.sound === 'metal' ? 'metal' : tile.sound === 'wood' ? 'swing' : 'hit');
    g.chips(c * 16 + 8, r * 16 + 8, tile.sound, 2);
    const by = chop && tile.sound !== 'wood' && tile.sound !== 'soil' ? 0.3 : 1;
    if (this.crack(c, r, tile.hp, speed * by * DIG.hit)) this.breakTile(c, r, it);
  }
  /** Something on this ground that must not fall. */
  /** What stands on a cell and keeps it from being dug, in the words the hand says it with. The spark asks the same, or it would point at it. */
  above(c: number, r: number): string | null { return this.held(c, r) ?? (tileOf(this.g.w.get(c, r)).wild ? this.stood(c, r) : null); }
  private held(c: number, r: number): string | null {
    const { w } = this.g;
    for (const layer of [0, 1] as const) { const t = w.thing(c, r - 1, layer); if (!t || t.r + objOf(t.k).h !== r) continue; if (t.k === 'hearth') return 'The Hearth stands on this.'; if (t.bag?.some(Boolean)) return `${objOf(t.k).name} stands on this, and is not empty.`; if (objOf(t.k).tags.some((q) => q === 'bell' || q === 'seal' || q === 'exit' || (q === 'cache' && t.k !== 'urn' && !t.d?.open))) return 'Something stands on this.'; }
    return null;
  }
  private stood(c: number, r: number): string | null {
    const t = this.g.w.any(c, r - 1);
    return t && !objOf(t.k).wild && objOf(t.k).on === 'floor' && t.r + objOf(t.k).h === r ? `${objOf(t.k).name} stands on this.` : null;
  }
  private crack(c: number, r: number, most: number, by: number, t?: Placed): boolean {
    const i = t ? -t.id : r * this.g.w.cols + c;
    const q = this.cracks.get(i) ?? { hp: most, most, t: 0 };
    q.hp -= by;
    q.t = 5;
    if (q.hp <= 0.001) { this.cracks.delete(i); return true; }
    this.cracks.set(i, q);
    return false;
  }
  breakTile(c: number, r: number, by: Item | null): void {
    const { g } = this;
    const { w, s } = g;
    const n = w.get(c, r);
    const tile = tileOf(n);
    if (n === T_AIR || tile.need >= 99) return;
    w.set(c, r, T_AIR);
    g.chips(c * 16 + 8, r * 16 + 8, tile.sound, 7);
    g.sfx(tile.sound === 'soil' ? 'thud' : tile.sound === 'glass' ? 'break' : 'crumble');
    const x = c * 16 + 8;
    const y = r * 16 + 8;
    let id = tile.drop;
    let k = 1;
    if (id === 'gem') { id = gemBy(roll(s)); g.sfx('chime'); tally(s, 'gems'); }
    if (n === T_BURIED) { id = nextKeepsake(s) ?? 'memory-splinter'; g.sfx('relic'); g.note(id, 'Something small, in the earth. Somebody carried this.'); }
    if (tile.wild) {
      if (by?.mat === 'ember' && id?.endsWith('-raw') && !['crimson-raw', 'basalt-raw', 'obsidian-raw'].includes(id)) id = id.replace('-raw', '-bar');
      if (id?.endsWith('-raw') || id === 'coal') { tally(s, 'ore'); if (roll(s) < 0.12 + g.q.luck * 0.5) k++; if (s.hearth.gives === 'vein' && g.mem.has(c, r) && roll(s) < s.hearth.force * 0.12) k++; }
      if (by?.mat === 'bone' && n === 43) k++;
      if (n === 13 && roll(s) < 0.1) g.drop('gear', 1, x, y);
      if ((n === 4 || n === 9) && roll(s) < 0.04) g.drop('clay', 1, x, y);
    }
    if (id) g.drop(id, k, x, y);
    tally(s, 'dug');
    if (by) g.guide.did('take');
    g.first('dig');
    this.settle(c, r);
  }
  /** What has lost its hold comes down. */
  settle(c: number, r: number): void {
    const { g } = this;
    for (let q = falling(g.w, c, r), guard = 0; q.length && guard < 8; q = falling(g.w, c, r), guard++) for (const t of q) { if (!g.w.things.has(t.id)) continue; if (objOf(t.k).wild) this.gather(t, 1); else this.raze(t); }
  }
  /** Takes up something built: all of it comes back. */
  raze(t: Placed): void {
    const { g } = this;
    const o = objOf(t.k);
    if (t.bag) for (const b of t.bag) if (b) g.drop(b.id, b.n, t.c * 16 + o.w * 8, t.r * 16 + 8);
    g.w.take(t);
    if (o.cat !== 'wild') g.drop(o.id, 1, t.c * 16 + o.w * 8, t.r * 16 + o.h * 8);
    g.chips(t.c * 16 + o.w * 8, t.r * 16 + o.h * 8, 'wood', 8);
    g.sfx('thud');
    g.changed();
  }
  razeWall(c: number, r: number): void { const { g } = this; const q = wallOf(g.w.back(c, r)); g.w.setBack(c, r, r > (g.w.top[c] ?? 0) + 1 ? g.placeOf(c, r).n : 0); if (q.drop) g.drop(q.drop, 1, c * 16 + 8, r * 16 + 8); g.chips(c * 16 + 8, r * 16 + 8, 'wood', 4); this.settle(c, r); g.changed(); }
  /** What grows wild, or has ripened, comes into the bag. */
  gather(t: Placed, by: number): void {
    const { g } = this;
    const { s, w } = g;
    const o = objOf(t.k);
    const x = t.c * 16 + o.w * 8;
    const y = t.r * 16 + o.h * 16 - 8;
    if (t.k === 'crop') {
      const best = g.at('tamsin') && s.folk.tamsin!.back >= 3 && roll(s) < 0.25;
      const got = reap(w, s, t, best || by > 1);
      if (!got.length) { this.say('It is not ripe yet.'); return; }
      for (const [id, n] of got) g.drop(id, n, x, y);
      g.sfx('kindle');
      g.chips(x, y, 'soil', 6);
      g.first('reap');
      return;
    }
    w.take(t);
    this.cracks.delete(-t.id);
    if (!g.raising.busy) g.guide.did('take');
    if (t.k === 'urn') { let q = roll(s) * URN.reduce((a, b) => a + b.w, 0); const row = URN.find((u) => (q -= u.w) <= 0) ?? URN[0]!; g.drop(row.id, rollInt(s, row.n[0], row.n[1]), x, y); g.glint(rollInt(s, 1, 4) * (1 + Number(t.d?.tier ?? 0)), x, y); g.sfx('break'); g.chips(x, y, 'stone', 9); tally(s, 'urns'); return; }
    for (const [id, a, b, p] of o.wild?.drops ?? []) if (roll(s) < p + g.q.luck * 0.3) g.drop(id === 'gem' ? gemBy(roll(s)) : id, rollInt(s, a, b) * by, x + (roll(s) - 0.5) * o.w * 12, y - (o.wild?.tree ? roll(s) * 50 : 0));
    if (o.wild?.tree) { g.sfx('crumble'); g.feel.shake(0.12); for (let i = 0; i < 5; i++) g.leaves(x + (roll(s) - 0.5) * 40, t.r * 16 + 10 + i * 6, t.k); tally(s, 'felled'); g.first('fell'); } else { g.sfx('step'); tally(s, 'plucked'); }
    g.chips(x, y, o.wild?.tool === 'pick' ? 'stone' : 'wood', o.wild?.tree ? 14 : 5);
  }

  // ── Setting down ───────────────────────────────────────────────────────────
  /** One of the thing in the hand, or from the stores while building. */
  /** Takes one of a thing out of the bag; while building also out of the stores, or makes it from what lies there. */
  private pay(id: string): boolean { const { g } = this; if (this.build && this.owned(id) < 1) g.panels.autoMake(id); for (const b of this.build ? g.bags() : [g.s.me.bag]) { const i = b === g.s.me.bag && !this.build && b[g.s.me.hot]?.id === id ? g.s.me.hot : b.findIndex((q) => q?.id === id); if (i < 0) continue; const q = b[i]!; if (--q.n <= 0) { b[i] = null; if (b === g.s.me.bag && i === g.s.me.hot && !this.build) this.toTool(); } return true; } return false; }
  /** The last of something is gone: the hand takes up a tool again, not whatever comes to lie there next. */
  private toTool(): void { this.held1 = this.press; const { me } = this.g.s; const is = (i: number) => { const b = me.bag[i]; return !!b && !!itemOf(b.id).tool && !itemOf(b.id).tool!.does; }; if (is(this.lastTool)) { me.hot = this.lastTool; return; } for (let i = 0; i < PLAYER.hot; i++) if (is(i)) { me.hot = i; return; } }
  private lastTool = 0;
  /** The button is still down from setting down the last one: the tool that came into the hand waits until it is let go. */
  private held1 = false;
  owned(id: string): number { const { g } = this; return (this.build ? g.bags() : [g.s.me.bag]).reduce((n, b) => n + count(b, id), 0); }
  put(it: Item, c = this.at.c, r = this.at.r, quiet = false): boolean {
    const { g } = this;
    const { w } = g;
    if (!quiet && this.cool > 0) return false;
    if (!quiet && !it.kit && !this.near(c, r)) { if (this.fresh) this.say('Walk closer.'); return false; }
    const no = this.no(it, c, r);
    if (no) { if (this.fresh && !quiet) this.say(no); return false; }
    if (!this.pay(it.id)) { if (!quiet) this.say(`No ${it.name.toLowerCase()} left.`); return false; }
    if (it.kit) { const a = g.raising.corner(g.raising.plan(it.kit), c, r); g.raising.start(it.kit, a.c, a.r); this.cool = 0.4; return true; }
    if (it.tile !== undefined) {
      const was = w.get(c, r);
      w.set(c, r, it.tile);
      if (was !== T_AIR && tileOf(was).drop) g.drop(tileOf(was).drop!, 1, c * 16 + 8, r * 16 + 8);
      const back = w.thing(c, r, 1);
      if (back && CELLS[it.tile] === 1 && objOf(back.k).wild) this.gather(back, 1);
      g.sfx(tileOf(it.tile).sound === 'soil' ? 'step' : tileOf(it.tile).sound === 'metal' ? 'metal' : 'land');
    } else if (it.wall !== undefined) { const was = wallOf(w.back(c, r)); w.setBack(c, r, it.wall); if (was.drop) g.drop(was.drop, 1, c * 16 + 8, r * 16 + 8); g.sfx('step'); } else {
      const o = objOf(it.object!);
      const a = anchor(o, c, r);
      const old = twin(w, o, a.c, a.r);
      if (old) {
        const x = (a.c + o.w / 2) * 16;
        const y = (a.r + o.h) * 16 - 8;
        g.drop(old.k, 1, x, y);
        for (const b of trade(w, old, o)) if (b) g.drop(b.id, b.n, x, y);
        g.sfx('chest');
        g.chips(x, y, 'wood', 6);
        g.changed();
        this.cool = 0.22;
        return true;
      }
      const t = w.put(o.id, a.c, a.r, { flip: this.flip && o.flips, ...(o.slots ? { bag: Array.from({ length: o.slots }, () => null) } : {}) });
      g.sfx(o.id === 'hearth' || o.id === 'waylight' ? 'kindle' : 'chest');
      g.placed(t);
      this.cool = 0.18;
    }
    g.fx.emit(c * 16 + 8, r * 16 + 14, 0, -6, 0.3, '#d8c8a8', 1, 1);
    tally(g.s, 'built');
    if (!quiet) this.cool = Math.max(this.cool, 0.055);
    g.changed();
    return true;
  }
  private sow(it: Item): void {
    if (this.cool > 0) return;
    const { g } = this;
    const { w } = g;
    const { c } = this.at;
    let { r } = this.at;
    if (w.get(c, r) === T_FARM) r--;
    this.cool = 0.12;
    if (!this.near(c, r)) return;
    const under = w.thing(c, r + 1, 1);
    const pot = !!under && under.r === r + 1 && objOf(under.k).tags.includes('soil');
    if (w.get(c, r) !== T_AIR || w.thing(c, r, 1) || w.wet(c, r)) { if (this.fresh) this.say('There is no room for it.'); return; }
    const tree = it.id === 'sapling' || it.id === 'acorn';
    if (tree ? !w.soil(c, r + 1) && w.get(c, r + 1) !== T_FARM : w.get(c, r + 1) !== T_FARM && !pot) { if (this.fresh) this.say(tree ? 'It needs earth to root in.' : 'Till the earth first, or give it a planter.'); return; }
    if (!g.mem.has(c, r)) { if (this.fresh) this.say('Nothing grows where nobody remembers.'); return; }
    if (!this.pay(it.id)) return;
    if (tree) w.put('sprout', c, r, { d: { g: 0, tree: g.treeHere(c) } });
    else w.put('crop', c, r, { d: { seed: it.grows!, g: 0, wet: 0 } });
    g.sfx('step');
    g.first('sow');
    tally(g.s, 'sown');
  }
  /** Hoe, can, bucket and rod. */
  private work(it: Item): void {
    if (this.cool > 0) return;
    const { g } = this;
    const { w, s } = g;
    const { c, r } = this.at;
    this.cool = 0.26;
    g.me.swing = this.swingOf(it.tool!.does === 'rod' ? 'aim' : 'tool', it.id, 0.26);
    switch (it.tool!.does) {
      case 'hoe': {
        let y = r;
        if (!w.solid(c, y) && w.solid(c, y + 1)) y++;
        if (!this.near(c, y) || !SOILS.has(w.get(c, y))) return;
        if (w.solid(c, y - 1)) return;
        const over = w.thing(c, y - 1, 1);
        if (over) { if (objOf(over.k).wild?.tool === 'hand') this.gather(over, 1); else return; }
        w.set(c, y, T_FARM);
        g.sfx('squelch');
        g.chips(c * 16 + 8, y * 16 + 2, 'soil', 4);
        g.first('till');
        return;
      }
      case 'can': {
        const wet = this.wetNear(c, r) || [...w.near(c, r, 2)].some((t) => t.k === 'draw-well' || t.k === 'fountain');
        if (wet && this.near()) { if ((s.tally.can ?? 0) < 30) { s.tally.can = 30; g.sfx('undertow'); g.splash(c * 16 + 8, r * 16 + 8); } return; }
        if ((s.tally.can ?? 0) <= 0) { if (this.fresh) this.say('The can is empty. Fill it at any water.'); return; }
        let any = false;
        for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { const t = w.thing(c + x, r + y, 1); if (t && (t.k === 'crop' || t.k === 'sprout')) { t.d = { ...t.d, wet: 1 }; any = true; } }
        if (any) s.tally.can!--;
        for (let i = 0; i < 9; i++) g.fx.emit(c * 16 + 2 + Math.random() * 14, r * 16 - 6, 0, 30, 0.4, i % 2 ? '#8fd0ea' : '#d8f4ff', 1, 1);
        g.sfx('hiss');
        if (any) g.first('water');
        return;
      }
      case 'bucket': {
        if (!this.near()) return;
        const has = s.tally.bucket ?? 0;
        if (has < 8 && w.wet(c, r) > 0) { const k = Math.min(8 - has, w.wet(c, r)); s.tally.bucket = has + k; w.water[r * w.cols + c] = w.wet(c, r) - k; g.poured(c, r); g.sfx('undertow'); return; }
        if (has > 0 && !w.solid(c, r)) { const k = Math.min(has, 8 - w.wet(c, r)); w.water[r * w.cols + c] = w.wet(c, r) + k; s.tally.bucket = has - k; g.poured(c, r); g.sfx('undertow'); g.splash(c * 16 + 8, r * 16 + 8); return; }
        if (this.fresh) this.say(has ? 'It will not go there.' : 'There is no water there.');
        return;
      }
      case 'rod': {
        if (this.cast) { this.pull(); return; }
        const p = g.me;
        const a = Math.max(-1, Math.min(1, (this.at.x - p.cx) / 90));
        this.cast = { x: p.cx + p.facing * 12, y: p.cy - 14, vx: a * 170 || p.facing * 90, vy: -130, wet: false, t: 0, bite: 0, hooked: false };
        g.sfx('swing');
        return;
      }
      default:
    }
  }
  private wetNear(c: number, r: number): boolean { for (let y = 0; y <= 1; y++) if (this.g.w.wet(c, r + y) > 2) return true; return false; }
  private fish(dt: number): void {
    const q = this.cast;
    if (!q) return;
    const { g } = this;
    q.t += dt;
    if (this.item?.tool?.does !== 'rod' || Math.hypot(q.x - g.me.cx, q.y - g.me.cy) > 210) { this.cast = null; return; }
    const c = Math.floor(q.x / 16);
    const r = Math.floor(q.y / 16);
    if (!q.wet) {
      q.vy += 380 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (g.w.wet(c, r) >= 4) { q.wet = true; q.t = 0; q.y = r * 16 + 16 - g.w.wet(c, r) * 2 + 1; while (g.w.wet(c, Math.floor(q.y / 16) - 1) >= 4) q.y -= 16; q.bite = 1.6 + roll(g.s) * 5; g.splash(q.x, q.y); g.sfx('step'); } else if (g.w.solid(c, r) || q.t > 3) this.cast = null;
      return;
    }
    if (!q.hooked && q.t > q.bite) { q.hooked = true; q.t = 0; g.sfx('blip'); g.splash(q.x, q.y); }
    else if (q.hooked && q.t > 0.85) { q.hooked = false; q.t = 0; q.bite = 1.4 + roll(g.s) * 4; }
  }
  private pull(): void {
    const q = this.cast!;
    const { g } = this;
    this.cast = null;
    if (!q.hooked) { g.sfx('step'); return; }
    const c = Math.floor(q.x / 16);
    const place = g.placeOf(c, Math.floor(q.y / 16));
    const list = FISH.filter((f) => f[3] === place.id || (f[3] === 'surface' && !place.deep));
    const f = (list.length ? list : FISH.slice(0, 2))[Math.floor(roll(g.s) * (list.length || 2))]!;
    const luck = roll(g.s);
    const id = luck < 0.07 ? 'memory-splinter' : luck < 0.13 ? 'salt' : f[0];
    g.drop(id, id === 'salt' ? 4 : 1, g.me.cx, g.me.cy - 20);
    g.splash(q.x, q.y);
    g.sfx('undertow');
    tally(g.s, 'fished');
    g.first('fish');
  }

  // ── Using up ───────────────────────────────────────────────────────────────
  /** Eats, drinks, throws or reads one. */
  spend(it: Item, from?: { bag: Slot[]; i: number }): boolean {
    const { g } = this;
    const { s } = g;
    const me = s.me;
    if (this.cool > 0) return false;
    const one = () => { const b = from ? from.bag[from.i] : null; if (b && b.id === it.id) { if (--b.n <= 0) from!.bag[from!.i] = null; } else this.pay(it.id); };
    this.cool = 0.3;
    if (it.kind === 'food' || it.kind === 'drink' || (it.kind === 'draught') || it.heals) {
      const heal = it.heals ?? 0;
      if (it.kind === 'draught' ? this.draughtCool > 0 && heal > 0 : heal > 0 && this.sated > 0 && !it.boon) { this.say(it.kind === 'draught' ? 'Another so soon would undo the first.' : 'You are full. Give it a moment.'); return false; }
      one();
      if (heal && (it.kind === 'draught' || this.sated <= 0)) g.heal(heal);
      if (it.kind === 'draught') { if (heal) this.draughtCool = 24; } else this.sated = 14;
      if (it.warms) g.warm(it.warms);
      if (it.lasts) {
        const long = it.lasts * 60 * (it.kind === 'draught' ? 1 : 1 + (g.power.meals ?? 0) + (g.power['nature:timber'] ? 0.25 : 0) + (g.kept(it) ? 0.25 : 0));
        const l = { id: it.id, left: Math.round(long) };
        if (it.kind === 'food') me.food = l; else if (it.kind === 'drink') me.drink = l; else { me.draughts = me.draughts.filter((d) => d.id !== it.id); me.draughts.push(l); if (me.draughts.length > 3) me.draughts.shift(); }
      }
      g.sfx(it.kind === 'food' ? 'skitter' : 'heal');
      tally(s, 'eaten');
      g.first('eat');
      g.count();
      return true;
    }
    const p = g.me;
    const throwIt = (kind: string, color: string, fuse = 3) => { one(); const a = Math.atan2(this.at.y - p.cy + 6 - Math.abs(this.at.x - p.cx) * 0.25, this.at.x - p.cx); g.wild.shots.push({ x: p.cx, y: p.cy - 8, vx: Math.cos(a) * 230, vy: Math.sin(a) * 230 - 40, g: 480, turn: 0, hurt: 0, kind, life: fuse, mine: true, r: 5, pierce: 0, hit: new Set(), color }); p.swing = this.swingOf('tool', it.id, 0.24); g.sfx('swing'); };
    const [use, more] = it.use?.startsWith('chart-') ? ['chart', it.use.slice(6)] : [it.use, ''];
    switch (use) {
      case 'warm': one(); g.warm(1); g.sfx('kindle'); return true;
      case 'throw-fire': throwIt('fire-flask', '#ff8a34'); return true;
      case 'throw-frost': throwIt('frost-flask', '#a9e6ff'); return true;
      case 'blast': throwIt('charge', '#ff5a34', 1.7); return true;
      case 'veil': one(); g.veil = 9; g.sfx('gust'); g.burst(p.cx, p.cy, 30, ['#4a3a6a', '#2a2040', '#7a6aa0'], 60, 10); return true;
      case 'home': if (!g.mem.lit.length) { this.say('There is no Hearth to go to.'); return false; } one(); g.goHome(); return true;
      case 'grapple': {
        const a = Math.atan2(this.at.y - p.cy, this.at.x - p.cx);
        for (let d = 14; d < 200; d += 6) { const x = p.cx + Math.cos(a) * d; const y = p.cy + Math.sin(a) * d; if (CELLS[g.w.get(Math.floor(x / 16), Math.floor(y / 16))]) { p.line = { x, y, t: 0 }; p.climb = null; g.sfx('chirr'); tally(s, 'lines'); this.cool = 0.8; return true; } }
        this.say('Nothing there to hold on to.');
        return false;
      }
      case 'learn': if (s.plans.includes(it.id)) { this.say('You know this one by heart.'); return false; } one(); s.plans.push(it.id); g.sfx('learn'); g.note(it.id, `${it.name}: ${it.note}`); g.first('plan'); return true;
      case 'heart': if (PLAYER.hearts + s.me.hearts >= PLAYER.most) { this.say('You can hold no more than you do.'); return false; } one(); s.me.hearts++; g.count(); g.heal(2); g.sfx('levelup'); g.ui.showTitle('A heart more', 'It goes on beating, next to yours.', undefined, undefined, 'triumph'); return true;
      case 'chart': one(); g.chart(more); g.sfx('learn'); return true;
      default:
    }
    if (it.keepsake) { g.readKeepsake(it.id); return true; }
    this.say(it.kind === 'curio' ? 'Somebody will want it. Put it on a shelf.' : it.burn ? 'Not a thing to use by itself.' : 'Nothing happens.');
    return false;
  }

  // ── Striking ───────────────────────────────────────────────────────────────
  strike(): void {
    const { g } = this;
    const p = g.me;
    if (p.swing || p.stun > 0 || p.climb !== null || this.cool > 0) return;
    const it = this.arm;
    const k = it?.arms ? ARMS[it.arms.kind]! : { time: 0.32, reach: 16, high: 18, might: 1, push: 0.6, says: '' } as (typeof ARMS)[string];
    const gift = it?.arms?.gift ?? '';
    const time = k.time * (gift === 'swift' ? 0.55 : 1);
    p.sitting = false;
    if (k.shoots) {
      const ember = k.spends ? k.spends * (g.home ? 0.4 : 1) : 0;
      if (ember && g.s.me.ember < ember) { this.say('Your ember is too low for it.'); this.cool = 0.4; return; }
      let ammo: Item | null = null;
      if (k.shoots === 'arrow' || k.shoots === 'bolt') { ammo = this.quiver(); if (!ammo) { this.say('No arrows.'); this.cool = 0.4; return; } if (roll(g.s) > g.q.luck * 0.3) this.payFrom(ammo.id); }
      g.s.me.ember -= ember;
      p.swing = this.swingOf('aim', it!.id, time);
      this.cool = time;
      this.shoot(it!, k, gift, ammo);
      return;
    }
    p.swing = this.swingOf(k.high <= 12 ? 'thrust' : 'arms', it?.id ?? '', time);
    this.combo = (this.combo + 1) % 3;
    g.sfx(time < 0.25 ? 'blade' : 'swing');
    // A step into the blow, on the ground.
    if (p.body.grounded && !this.at.by) p.body.vx += p.facing * 30;
  }
  private quiver(): Item | null { let best: Item | null = null; for (const b of this.g.s.me.bag) if (b && itemOf(b.id).kind === 'ammo' && (!best || itemOf(b.id).tier > best.tier)) best = itemOf(b.id); return best; }
  private payFrom(id: string): void { const b = this.g.s.me.bag; const i = b.findIndex((q) => q?.id === id); if (i >= 0 && --b[i]!.n <= 0) b[i] = null; }
  private shoot(it: Item, k: (typeof ARMS)[string], gift: string, ammo: Item | null): void {
    const { g } = this;
    const p = g.me;
    const a = Math.atan2(this.at.y - (p.cy - 5), this.at.x - p.cx);
    const hurt = mightOf(it, g.q) * k.might * (ammo ? 1 + ammo.tier * 0.05 : 1);
    const tone = gift === 'burn' ? '#ff9a4a' : gift === 'root' ? '#a8e07a' : gift === 'leech' ? '#ff7a9a' : gift === 'vein' ? '#7ff0d8' : gift === 'gate' ? '#c9b4ff' : k.shoots === 'orb' ? '#ffd98a' : k.shoots === 'spark' ? '#b8e4ff' : '#e8dcc0';
    const one = (da: number, v: number, kind: string, more: { g?: number; turn?: number; pierce?: number; by?: number; r?: number; up?: number } = {}) => g.wild.shots.push({ x: p.cx + Math.cos(a) * 12, y: p.cy - 5 + Math.sin(a) * 8, vx: Math.cos(a + da) * v, vy: Math.sin(a + da) * v - (more.up ?? 0), g: more.g ?? 0, turn: more.turn ?? 0, hurt: hurt * (more.by ?? 1), kind, life: 1.7, mine: true, r: more.r ?? 4, pierce: more.pierce ?? 0, hit: new Set(), gift, color: tone });
    const what = it.arms!.kind;
    if (gift === 'crows') { for (const d of [-0.5, 0, 0.5]) one(d, 150, 'crow', { turn: 3.4, by: 0.55 }); g.sfx('caw'); return; }
    if (gift === 'bones') { for (const d of [-0.18, 0, 0.18]) one(d, 210, 'bone', { g: 420, up: 90, by: 0.6 }); g.sfx('bones'); return; }
    if (k.shoots === 'arrow') { one(0, 380, 'arrow', { g: 130 }); g.sfx('bow'); } else if (k.shoots === 'bolt') { for (let i = 0; i < (gift === 'swift' ? 3 : 1); i++) one((i - 1) * (gift === 'swift' ? 0.06 : 0) , 470, 'bolt', { pierce: gift === 'swift' ? 0 : 2, by: gift === 'swift' ? 0.5 : 1 }); g.sfx('arrow'); } else if (what === 'tome') { for (const d of [-0.2, 0, 0.2]) one(d, 190, 'orb', { by: 0.55, r: 5 }); g.sfx('lightCast'); } else if (what === 'orb') { for (const d of [-0.35, 0.35]) one(d, 170, 'spark', { turn: 4.2, by: 0.6 }); g.sfx('lightCast'); } else if (k.shoots === 'orb') { one(0, 170, 'orb', { r: 7 }); g.sfx('flare'); } else { one(0, 330, 'spark'); g.sfx('bolt'); }
  }
  /** While a blade is on its way: whom it meets. */
  sweep(): void {
    const { g } = this;
    const p = g.me;
    const q = p.swing;
    if (!q || q.how === 'aim' || q.how === 'tool') return;
    const it = q.item ? itemOf(q.item) : null;
    const k = it?.arms ? ARMS[it.arms.kind]! : { time: 0.32, reach: 16, high: 18, might: 1, push: 0.6, says: '', crowd: false };
    const u = q.t / q.time;
    if (u < 0.22 || u > 0.68) return;
    const gift = it?.arms?.gift ?? '';
    const flail = it?.arms?.kind === 'flail';
    const w = k.reach + 6;
    // Aimed up or down with the pointer or the keys, the stroke follows.
    const dy = q.how === 'thrust' ? 0 : Math.sin(q.angle) * k.high * 0.45;
    const box = { x: flail ? p.cx - w : p.facing > 0 ? p.cx - 5 : p.cx - w + 5, y: p.cy - 3 - k.high / 2 + dy, w: flail ? w * 2 : w, h: k.high + 6 };
    if (!q.struck) {
      q.struck = true;
      if (gift === 'harvest' || it?.arms?.kind === 'sickle' || it?.arms?.kind === 'scythe') this.cut(box, gift === 'harvest' ? 3 : 2);
      if (gift === 'moon' && g.night && this.combo === 0) g.wild.shots.push({ x: p.cx + p.facing * 14, y: p.cy - 4, vx: p.facing * 240, vy: 0, g: 0, turn: 0, hurt: mightOf(it, g.q) * 0.8, kind: 'crescent', life: 0.7, mine: true, r: 9, pierce: 9, hit: new Set(), color: '#dce8ff' });
      if ((gift === 'quake' || (it?.mat === 'basalt' && this.combo === 0)) && p.body.grounded) { g.wild.ring(p.cx, p.foot, mightOf(it, g.q) * (gift === 'quake' ? 0.8 : 0.45), '#d8a878'); g.feel.shake(0.3); g.sfx('thud'); }
    }
    g.wild.meet(box, it, k, gift, q.hit);
  }
  /** A stroke through grass and grain. */
  private cut(box: { x: number; y: number; w: number; h: number }, by: number): void {
    const { w } = this.g;
    for (let r = Math.floor(box.y / 16); r <= Math.floor((box.y + box.h + 6) / 16); r++) for (let c = Math.floor(box.x / 16); c <= Math.floor((box.x + box.w) / 16); c++) {
      const t = w.thing(c, r, 1);
      if (!t) continue;
      const o = objOf(t.k);
      if (t.k === 'crop' ? Number(t.d?.g ?? 0) >= 1 : o.wild?.tool === 'hand' && !o.tags.includes('cache') && t.k !== 'sprout') this.gather(t, by);
    }
  }

  // ── The building book ──────────────────────────────────────────────────────
  private buildAt(): void {
    const b = this.build!;
    const { c, r } = this.at;
    if (b.mode === 'paste') { if (this.fresh && b.paste) this.paste(b.paste, c, r); return; }
    if (b.mode === 'copy' || b.field) { if (this.fresh) b.drag = { c, r }; return; }
    if (b.mode === 'raze') { if (this.digT <= 0) { this.digT = 0.05; this.unbuild(c, r, this.fresh); } return; }
    const it = this.item;
    if (!it) { if (this.fresh) this.say('Choose something to build with.'); return; }
    if (it.object ? this.fresh : true) this.put(it);
  }
  /** Takes down one built thing, whatever is in front first. */
  unbuild(c: number, r: number, loud: boolean): boolean {
    const { g } = this;
    if (!this.near(c, r)) { if (loud) this.say('Walk closer.'); return false; }
    const t = g.w.any(c, r);
    if (t && objOf(t.k).cat !== 'wild' && t.k !== 'road-door') { if (t.bag?.some(Boolean)) { if (loud) this.say('Empty it first.'); return false; } if (t.d?.lock || t.d?.z !== undefined) return false; this.raze(t); return true; }
    const n = g.w.get(c, r);
    if (n !== T_AIR && !tileOf(n).wild && tileOf(n).need < 99 && n !== T_FARM) { const no = this.held(c, r); if (no) { if (loud) this.say(no); return false; } this.breakTile(c, r, null); return true; }
    if (WALL_KIND[g.w.back(c, r)]! >= 2) { this.razeWall(c, r); return true; }
    return false;
  }
  /** The other half of a drag: everything between where it began and here. */
  release(): void {
    const b = this.build;
    if (!b?.drag) return;
    const from = b.drag;
    b.drag = null;
    const { c, r } = this.at;
    if (b.mode === 'copy') { this.copy(from.c, from.r, c, r); return; }
    const it = this.item;
    let n = 0;
    const cells = dragCells(from.c, from.r, c, r, true);
    // Floors before what stands on them.
    if (b.mode === 'place') cells.sort((x, y) => y[1] - x[1]);
    for (const [x, y] of cells) { if (!this.near(x, y)) continue; if (b.mode === 'raze' ? this.unbuild(x, y, false) : it && this.put(it, x, y, true)) n++; }
    if (!n) this.say(b.mode === 'raze' ? 'Nothing of yours there.' : 'None of it would hold.');
  }
  copy(c0: number, r0: number, c1: number, r1: number): void {
    const { g } = this;
    const { w } = g;
    const a = Math.min(c0, c1);
    const b = Math.min(r0, r1);
    const wide = Math.min(48, Math.abs(c1 - c0) + 1);
    const high = Math.min(32, Math.abs(r1 - r0) + 1);
    const plan: Blueprint = { name: `Plan ${g.s.blueprints.length + 1}`, w: wide, h: high, tiles: [], walls: [], things: [] };
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) { const n = w.get(a + x, b + y); plan.tiles.push(n && !tileOf(n).wild && tileOf(n).need < 99 && n !== T_FARM ? n : 0); const q = w.back(a + x, b + y); plan.walls.push(WALL_KIND[q]! >= 2 ? q : 0); }
    for (const t of w.things.values()) { const o = objOf(t.k); if (o.cat !== 'wild' && o.id !== 'hearth' && o.id !== 'road-door' && t.c >= a && t.r >= b && t.c + o.w <= a + wide && t.r + o.h <= b + high) plan.things.push({ k: t.k, x: t.c - a, y: t.r - b, flip: t.flip }); }
    if (!plan.tiles.some(Boolean) && !plan.walls.some(Boolean) && !plan.things.length) { this.say('There is nothing built there.'); return; }
    if (g.s.blueprints.length >= 12) g.s.blueprints.shift();
    g.s.blueprints.push(plan);
    this.build = { ...this.build!, mode: 'paste', paste: plan };
    g.sfx('learn');
    g.note('blank-plan', `Drawn: ${plan.name}, ${wide} by ${high}.`);
  }
  /** Sets down a whole drawing, as far as the stores allow. */
  paste(plan: Blueprint, c: number, r: number): void {
    const { g } = this;
    const { c: x0, r: y0 } = this.corner(plan, c, r);
    let done = 0;
    let lack = 0;
    const lacking = new Set<string>();
    const lay = (id: string | null, x: number, y: number) => { if (!id) return; if (!this.near(x, y)) { lack++; return; } const it = itemOf(id); if (this.owned(id) < 1 && !g.panels.autoMake(id)) { lack++; lacking.add(it.name.toLowerCase()); return; } if (this.put(it, x, y, true)) done++; };
    // A roof holds on to walls that may not stand yet, so go over it until nothing more will hold.
    for (let pass = 0, was = -1; pass < 40 && done !== was; pass++) {
      was = done;
      lack = 0;
      lacking.clear();
      for (let y = plan.h - 1; y >= 0; y--) for (let x = 0; x < plan.w; x++) { const n = plan.tiles[y * plan.w + x]!; if (n && g.w.get(x0 + x, y0 + y) !== n) lay(tileOf(n).drop, x0 + x, y0 + y); }
      for (let y = plan.h - 1; y >= 0; y--) for (let x = 0; x < plan.w; x++) { const n = plan.walls[y * plan.w + x]!; if (n && g.w.back(x0 + x, y0 + y) !== n) lay(wallOf(n).drop, x0 + x, y0 + y); }
    }
    const was = this.flip;
    for (const t of [...plan.things].sort((a, b) => b.y - a.y)) { const o = objOf(t.k); if (g.w.thing(x0 + t.x, y0 + t.y, o.layer)?.k === t.k) continue; this.flip = t.flip; lay(o.id, x0 + t.x + Math.floor((o.w - 1) / 2), o.on === 'ceiling' ? y0 + t.y : y0 + t.y + o.h - 1); }
    this.flip = was;
    if (lack) this.say(lacking.size ? `Still wanting ${[...lacking].slice(0, 3).join(', ')}.` : 'Part of it is out of reach.');
    else if (!done) this.say('It stands there already.');
    if (done) g.sfx('chest');
  }
  corner(plan: Blueprint, c: number, r: number): { c: number; r: number } { return { c: c - (plan.w >> 1), r: r - plan.h + 1 }; }
}
export const chipColors = (kind: string): readonly string[] => DIGS[kind] ?? DIGS.stone!;
