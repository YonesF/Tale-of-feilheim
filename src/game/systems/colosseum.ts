/**
 * The Colosseum's run (T-146): bout after bout, healed between and dealt a card (T-148), until you fall or nothing is left to send out. Holds no
 * DOM and no rng: tests/colosseum.test.ts plays all twenty-five.
 *
 * With several players one game runs it (the place's keeper, T-143). Who falls waits for the bout to end and rises with
 * the others; when all have fallen the run is over.
 */
import { BOUTS, COLOSSEUM, COL_FLAGS, RINGS, soulsFor } from '../data/colosseum.ts';
import type { Foe } from '../combat/foes.ts';

export interface ColosseumHost {
  flags(): Record<string, boolean>;
  /** How many fighters there are, and whether any is still on their feet. */
  players(): number;
  standing(): boolean;
  /** Clears the sand, then sets a champion and the pit on it. */
  spawn(bout: number): { boss: Foe; pit: Thrower } | null;
  clear(): void;
  rouse(boss: Foe): void;
  /** Fades to black, does `fn`, and back. */
  fade(fn: () => void): void;
  /** Told to every player: a bout begins, is won, or the run is over. */
  begin(bout: number): void;
  won(bout: number, souls: number, last: boolean): void;
  over(bout: number): void;
  bar(bout: number, frac: number): void;
  /** Everyone is dealt their cards; `ready` once all have chosen. */
  choose(bout: number): void;
  ready(): boolean;
}

/** The pit as the run knows it: on or off, how deep, and told to wait while the champion's art is in the air (T-153). */
export type Thrower = { on: boolean; depth: number; hold?: boolean } & Foe;

type Phase = 'idle' | 'fading' | 'intro' | 'fight' | 'after' | 'choice';

export class Colosseum {
  private readonly host: ColosseumHost;
  phase: Phase = 'idle';
  /** The bout on the sand, from 0. */
  bout = 0;
  private t = 0;
  private boss: Foe | null = null;
  private pit: Thrower | null = null;

  constructor(host: ColosseumHost) {
    this.host = host;
  }

  get running(): boolean {
    return this.phase !== 'idle';
  }

  /** A new visit: nothing is going on. */
  reset(): void {
    this.phase = 'idle';
    this.bout = 0;
    this.boss = null;
    this.pit = null;
  }

  /** Every run begins at the first bout; tests and the curious may begin elsewhere. */
  start(bout = 0): void {
    if (this.running) return;
    this.call(Math.max(0, Math.min(BOUTS.length - 1, bout)));
  }

  private call(bout: number): void {
    this.phase = 'fading';
    this.host.fade(() => {
      if (this.phase !== 'fading') return;
      const set = this.host.spawn(bout);
      if (!set) return this.end();
      this.boss = set.boss;
      this.pit = set.pit;
      this.pit.on = false;
      this.pit.depth = Math.min(6, BOUTS[bout]!.pit + COLOSSEUM.pitPerPlayer * Math.max(0, this.host.players() - 1));
      this.boss.vigor = BOUTS[bout]!.vigor / (this.boss.maxHp * (BOUTS[bout]!.share ?? 1));
      this.bout = bout;
      this.t = 0;
      this.phase = 'intro';
      this.host.begin(bout);
    });
  }

  private end(): void {
    const { bout } = this;
    if (this.pit) this.pit.on = false;
    this.boss = null;
    this.pit = null;
    this.phase = 'idle';
    this.host.clear();
    this.host.over(bout);
  }

  update(dt: number): void {
    if (!this.running || this.phase === 'fading') return;
    this.t += dt;
    if (this.phase === 'choice') {
      if (this.host.ready()) this.call(this.bout + 1);
      return;
    }
    const boss = this.boss;
    // A champion who fell in the same step as the last of you is still beaten: the win raises you (BUG-012).
    const beaten = this.phase === 'fight' && Boolean(boss?.dead);
    if (!this.host.standing() && this.phase !== 'after' && !beaten) return this.end();
    // Whoever ran it has left, and this game goes on from what it was shown: the bout begins again.
    if (!boss && this.phase !== 'after') return this.call(this.bout);
    if (this.phase === 'intro') {
      if (this.t < COLOSSEUM.intro) return;
      this.phase = 'fight';
      this.pit!.on = true;
      this.host.rouse(boss!);
      return;
    }
    if (this.phase === 'fight') {
      this.host.bar(this.bout, Math.max(0, boss!.hp / boss!.maxHp));
      // One threat at a time (T-153): the crowd throws between the champion's arts, not on top of them.
      this.pit!.hold = Boolean(boss!.arts && boss!.arts.left > 0);
      if (!boss!.dead) return;
      this.pit!.on = false;
      this.phase = 'after';
      this.t = 0;
      const flag = COL_FLAGS.bout + this.bout;
      const last = this.bout === BOUTS.length - 1;
      const souls = soulsFor(this.bout, Boolean(this.host.flags()[flag])) + (last && !this.host.flags()[COL_FLAGS.won] ? COLOSSEUM.crown : 0);
      this.host.flags()[flag] = true;
      if (last) this.host.flags()[COL_FLAGS.won] = true;
      this.host.won(this.bout, souls, last);
      return;
    }
    if (this.t < COLOSSEUM.after + (this.bout === BOUTS.length - 1 ? 3 : 0)) return;
    if (this.bout === BOUTS.length - 1) this.end();
    else {
      this.phase = 'choice';
      this.host.clear();
      this.host.choose(this.bout);
    }
  }

  /** Another game runs it: what this one shows. */
  mirror(bout: number, phase: Phase): void {
    this.bout = Math.max(0, Math.min(BOUTS.length - 1, bout));
    this.phase = phase;
    this.t = 0;
  }
}

/** "The Bone Ring · 8 of 25" */
export const boutLine = (bout: number): string => `${RINGS[BOUTS[bout]!.ring]!.name} · ${bout + 1} of ${BOUTS.length}`;

/**
 * The death screen's words under YOU DIED (T-152): the champion's own line, where the run ended, and what the fall
 * costs: the cards the house takes back, or, while the rest of your company still fights, what you wait for.
 */
export function fallenText(bout: number, held: number, waiting: boolean): { line: string; where: string; after: string } {
  const b = BOUTS[bout];
  if (!b) return { line: 'You fell to the house.', where: '', after: '' };
  return {
    line: b.death,
    where: `${RINGS[b.ring]!.name} · Bout ${bout + 1} of ${BOUTS.length}`,
    after: waiting ? 'Your company fights on · You rise if they win' : held ? `The house takes back its ${held === 1 ? 'card' : `${held} cards`}` : '',
  };
}
