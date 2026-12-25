/** Rooms that want to be understood before they open (T-176). Everything they know lies on the things in them, so a save holds it. */
import { DAY } from './data/balance.ts';
import { GLYPHS, VAULT_GIVES, VAULTS, type VaultHow } from './data/vaults.ts';
import { tally } from './state.ts';
import type { HearthGame } from './game.ts';
import type { Placed } from './world.ts';

interface Room { gate: Placed | null; how: VaultHow; readonly lamps: Placed[]; readonly plates: Placed[] }
export class Vaults {
  private readonly rooms = new Map<string, Room>();
  /** A song being shown: which room, which of its notes, and when the next comes. */
  private song: { z: string; i: number; t: number } | null = null;
  private t = 0;
  private readonly paid = new Set<number>();
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }
  read(): void {
    this.rooms.clear();
    for (const t of this.g.w.things.values()) {
      const z = t.d?.z;
      if (z === undefined) continue;
      let q = this.rooms.get(String(z));
      if (!q) { q = { gate: null, how: 'order', lamps: [], plates: [] }; this.rooms.set(String(z), q); }
      if (t.d!.how) { q.gate = t; q.how = t.d!.how as VaultHow; } else if (t.d!.glyph !== undefined) q.lamps.push(t); else if (t.k === 'floor-plate') q.plates.push(t);
    }
    for (const q of this.rooms.values()) q.lamps.sort((a, b) => a.c - b.c);
  }
  verb(t: Placed): string | null {
    const q = this.rooms.get(String(t.d!.z));
    if (t.d!.sealed) return 'Try the gate';
    if (!q?.gate?.d?.sealed || t.d!.glyph === undefined) return null;
    return `Touch ${q.how === 'lights' ? 'the lamp' : `the lamp of ${GLYPHS[Number(t.d!.glyph)]!}`}`;
  }
  touch(t: Placed): void {
    const { g } = this;
    const z = String(t.d!.z);
    const q = this.rooms.get(z);
    if (!q?.gate) return;
    if (t.d!.sealed) { g.sfx('deny'); g.hands.say('It has no lock. There is something written by the door.'); return; }
    if (!q.gate.d!.sealed || this.song) return;
    if (q.how === 'lights') {
      const i = q.lamps.indexOf(t);
      for (const k of [i - 1, i, i + 1]) if (q.lamps[k]) this.lit(q.lamps[k]!, !!q.lamps[k]!.d!.out);
      g.sfx('kindle');
      if (q.lamps.every((l) => !l.d!.out)) this.solve(q);
      return;
    }
    if (!t.d!.out) return;
    const order = String(q.gate.d!.order);
    const got = q.lamps.filter((l) => !l.d!.out).length;
    if (Number(order[got]) === Number(t.d!.glyph)) { this.lit(t, true); g.sfx('chime'); if (got + 1 >= q.lamps.length) this.solve(q); return; }
    for (const l of q.lamps) this.lit(l, false);
    g.sfx('ash');
    g.hands.say(VAULTS[q.how].again);
  }
  /** The written stone at the door: what it says, and for a song, the song. */
  stone(t: Placed): void {
    const { g } = this;
    const how = String(t.d!.clue) as VaultHow;
    const z = String(t.d!.z);
    const q = this.rooms.get(z);
    g.ui.say(VAULTS[how].name, [VAULTS[how].clue], () => undefined);
    if (how === 'song' && q?.gate?.d?.sealed) { for (const l of q.lamps) this.lit(l, false); this.song = { z, i: 0, t: 0.8 }; }
  }
  private lit(t: Placed, on: boolean): void {
    const d = { ...t.d };
    if (on) delete d.out; else d.out = true;
    t.d = d;
    this.g.changed();
    if (on) this.g.burst(t.c * 16 + 8, t.r * 16 + 4, 8, ['#ffe2a0', '#fff6d8'], 30, 40);
  }
  pressed(t: Placed, _on: boolean): void {
    const q = t.d?.z === undefined ? null : this.rooms.get(String(t.d.z));
    if (q?.gate?.d?.sealed && q.how === 'weigh' && q.plates.length && q.plates.every((p) => p.d?.open)) this.solve(q);
  }
  private solve(q: Room): void {
    const { g } = this;
    const t = q.gate!;
    const { sealed: _gone, ...d } = t.d!;
    t.d = d;
    this.song = null;
    g.mech.gate(t, true);
    tally(g.s, 'vaults');
    tally(g.s, `vault:${q.how}`);
    // Among friends whoever stands by has solved it with them.
    if (!g.company || Math.hypot(t.c * 16 - g.me.cx, t.r * 16 - g.me.cy) < 420) this.prize(t, q.how);
    g.company?.tell('vault', [t.id, q.how]);
    g.first('vault');
    g.goals();
    g.save();
  }
  prize(t: Placed, how: string): void {
    const { g } = this;
    // Two may have solved it at the same moment.
    if (!(how in VAULTS) || this.paid.has(t.id)) return;
    this.paid.add(t.id);
    g.sfx('relic');
    g.feel.shake(0.25);
    for (const l of this.rooms.get(String(t.d?.z))?.lamps ?? []) g.burst(l.c * 16 + 8, l.r * 16 + 4, 14, ['#ffe2a0', '#a9e6ff', '#fff6d8'], 60, 20);
    g.ui.showTitle('It opens', `${VAULTS[how as VaultHow].name}.`, undefined, undefined, 'triumph');
    g.drop('memory-splinter', VAULT_GIVES.splinters, t.c * 16 + 8, t.r * 16 + 20);
  }
  step(dt: number): void {
    const { g } = this;
    if (this.song) {
      const s = this.song;
      const q = this.rooms.get(s.z);
      if (!q?.gate) { this.song = null; return; }
      if ((s.t -= dt) > 0) return;
      const order = String(q.gate.d!.order);
      if (s.i > 0) { const was = q.lamps.find((l) => Number(l.d!.glyph) === Number(order[s.i - 1])); if (was && !was.d!.out) { this.lit(was, false); s.t = 0.16; if (s.i >= order.length) this.song = null; return; } }
      const l = q.lamps.find((k) => Number(k.d!.glyph) === Number(order[s.i]));
      if (l) { this.lit(l, true); g.sfx('bell'); }
      s.i++;
      s.t = VAULT_GIVES.step;
      return;
    }
    if ((this.t += dt) < 0.5) return;
    this.t = 0;
    const dark = (g.hour >= DAY.night && g.hour < DAY.late) || g.events.gloom > 0.7;
    if (!dark) return;
    for (const q of this.rooms.values()) if (q.how === 'moon' && q.gate?.d?.sealed && Math.hypot(q.gate.c * 16 - g.me.cx, q.gate.r * 16 - g.me.cy) < 190) this.solve(q);
  }
}
