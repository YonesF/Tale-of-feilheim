/**
 * Stjernheim's own rules (Realm III): star wells that lift, three lenses that open the Zenith, twelve star shards and
 * the chart that counts them, the trials with their walls of light, false stone that thins when walked into, and the
 * gates home. Owns their state behind a narrow host, so Node tests drive it without a browser.
 *
 * Nothing here rewards leaving and coming back, runs on a clock in the real world, or takes away what was earned.
 *
 * Together (T-180) the realm's keeper runs a trial and the others follow it; its walls hold whoever is inside, in their
 * own game, and let a friend come in. What the realm gives for good it gives to everyone.
 */
import type { Body } from '../engine/physics.ts';
import type { Foe } from '../combat/foes.ts';
import { Star } from '../combat/stars.ts';
import { DROPS } from '../data/drops.ts';
import { SKYWORKS as D, STAR_FLAGS as F } from '../data/stjernheim.ts';
import { SHARDS, TRIALS, WELLS, type Trial } from '../world/stjernheim.ts';
import type { AreaDef, EntityDef } from '../world/types.ts';
import type { Sfx } from '../../scripts/sound.ts';

const T = 16;
export const SHARD_FLAG = (i: number) => `${F.shard}${i}`;
export const TRIAL_FLAG = (id: string) => `${F.trial}${id}`;
/** Names a placed foe by where the map puts it. */
const spot = (kind: string | undefined, x: number, y: number) => `${kind}@${x},${y}`;
const REWARD_FLAG = (n: number) => `${F.reward}${n}`;

/** The foe that keeps each lens shuttered while it stands. */
const WARDENS = ['prismknight-elite', 'acolyte-elite', 'umbral-elite'] as const;
const LENS_LINES = [
  'The western star comes loose and begins, very slowly, to set.',
  'Somewhere above the shelves a clock that had no hands starts to tick.',
  'The light in the glass remembers which way is up.',
] as const;

/** The others in the realm, when the story is played together (T-180). */
export interface SkyCompany {
  /** Whether this game runs the trials here. */
  readonly keeps: boolean;
  /** Whether anyone, you or a friend, stands inside this box (px). */
  standing(box: Room): boolean;
  /** Asks the keeper to begin a trial. */
  ask(id: string): void;
  /** Tells everyone here. */
  tell(...event: unknown[]): void;
}
interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface SkyHost {
  readonly body: Body;
  readonly flags: Record<string, boolean>;
  foes(): readonly Foe[];
  spawnFoe(kind: string, x: number, y: number): Foe | null;
  /** Makes a column solid or open over these rows, inclusive. */
  wall(col: number, rows: readonly [number, number], solid: boolean): void;
  playerActive(): boolean;
  jumpHeld(): boolean;
  dashing(): boolean;
  /** Marks the save as changed. */
  write(): void;
  say(name: string, lines: string[]): void;
  title(title: string, subtitle: string, tone?: 'triumph'): void;
  sfx(name: Sfx): void;
  discover(what: 'shard' | 'lens' | 'trial'): void;
  drop(x: number, y: number, souls: number, flask: number): void;
  relic(x: number, y: number): void;
  armor(boss: boolean): void;
  /** Fades to another spawn of this realm. */
  travel(spawn: string): void;
  /** null when alone. */
  company?(): SkyCompany | null;
  /** Takes these foes away again. */
  dismiss?(foes: readonly Foe[]): void;
  /** What a friend's find is worth to you, who were elsewhere. */
  gift?(name: string, souls: number, relic: boolean, armor: boolean): void;
}

export interface Shard {
  i: number;
  x: number;
  y: number;
  taken: boolean;
}
export interface TrialRun {
  trial: Trial;
  wave: number;
  /** Seconds until the next wave, or -1 while one is being fought. */
  pause: number;
  t: number;
  foes: Foe[];
  /** Together: the keeper runs this one, and this game follows. */
  followed?: boolean;
  /** Together: whether this game's wanderer is shut in, how long nobody has stood inside, and when it is told of again. */
  shut?: boolean;
  empty?: number;
  tellT?: number;
}

/** The space between a trial's walls (px). */
const roomOf = (t: Trial): Room => ({ left: (t.gates[0] + 1) * T, right: t.gates[1] * T, top: t.rows[0] * T, bottom: (t.rows[1] + 1) * T });
/** Together: a trial nobody stands in any more ends after this long (s), and is told of this often. */
const TOGETHER = { empty: 3, tell: 1.5 } as const;

export class Skyworks {
  readonly host: SkyHost;
  active = false;
  shards: Shard[] = [];
  trial: TrialRun | null = null;
  /** Trials finished since the realm was last entered: the altar sleeps until the next visit. */
  spent = new Set<string>();
  /** Flowers of light still opening: position and age (s). */
  blooms: Array<{ x: number; y: number; t: number }> = [];
  /** Solidity of each group of false stone (1 whole, 0 gone), by the group's number. */
  veils: number[] = [];
  /** Which group a false stone belongs to, by row * cols + col. */
  veilOf = new Map<number, number>();
  /** How strongly a star well holds the wanderer now (0..1), for its light. */
  lift = 0;
  private cols = 0;
  /** The elites and the Wandering Star this visit drew, by spot; drawn anew only on arriving from elsewhere. */
  private drawn: Set<string> | null = null;
  /** Which of them are beaten or gone: they stay so until the next visit. */
  private readonly fallen = new Set<string>();
  private rare: Star[] | null = null;
  /** The spot of each lens's own warden. */
  private wardens: Array<string | undefined> = [];

  constructor(host: SkyHost) {
    this.host = host;
  }

  /** Called as an area is built; does nothing but stand down anywhere else. */
  enter(area: AreaDef): void {
    const stayed = this.active && area.id === 'stjernheim';
    for (const f of this.rare ?? []) if (f.dead || f.gone) this.fallen.add(spot(f.kind, ...f.home));
    this.rare = null;
    this.active = area.id === 'stjernheim';
    this.trial = null;
    // A gate, the map or a death inside the realm is the same visit: nothing that was won wakes again.
    if (!stayed) {
      this.spent.clear();
      this.fallen.clear();
      this.drawn = null;
    }
    this.blooms = [];
    this.veils = [];
    this.veilOf.clear();
    this.shards = [];
    this.lift = 0;
    if (!this.active) return;
    this.cols = area.cols;
    this.wardens = WARDENS.map((kind) => {
      const e = area.entities.find((d) => d.kind === 'foe' && d.foe === kind && !d.group);
      return e && spot(e.foe, e.x, e.y);
    });
    this.shards = SHARDS.map(([c, r], i) => ({ i, x: c * T + T / 2, y: r * T - 13, taken: Boolean(this.host.flags[SHARD_FLAG(i)]) }));
    // Neighbouring false stones clear together.
    for (let r = 0; r < area.rows; r++)
      for (let c = 0; c < area.cols; c++) {
        if (area.tiles[r]![c] !== 'I' || this.veilOf.has(r * area.cols + c)) continue;
        const group = this.veils.push(1) - 1;
        const queue: Array<[number, number]> = [[c, r]];
        while (queue.length) {
          const [x, y] = queue.pop()!;
          const key = y * area.cols + x;
          if (area.tiles[y]?.[x] !== 'I' || this.veilOf.has(key)) continue;
          this.veilOf.set(key, group);
          queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
      }
  }

  /** Settles which elites and rare foes stand in the realm: those this visit drew, less those beaten. */
  roster(area: AreaDef, defs: EntityDef[]): EntityDef[] {
    if (!this.active) return defs;
    const rare = (d: EntityDef) => d.kind === 'foe' && Boolean(d.foe?.endsWith('-elite') || d.foe === 'wanderstar');
    const name = (d: EntityDef) => spot(d.foe, d.x, d.y);
    this.drawn ??= new Set(defs.filter(rare).map(name));
    const { drawn, fallen } = this;
    return [...defs.filter((d) => !rare(d)), ...area.entities.filter((d) => rare(d) && drawn.has(name(d)) && !fallen.has(name(d)))];
  }

  get lensesLit(): number {
    return F.lens.filter((f) => this.host.flags[f]).length;
  }
  get shardsFound(): number {
    return SHARDS.filter((_, i) => this.host.flags[SHARD_FLAG(i)]).length;
  }

  /** The way to the Zenith stands open once all three lenses burn. */
  get domeOpen(): boolean {
    return this.lensesLit === F.lens.length;
  }

  /** The elite still standing guard over a lens, if any. */
  warden(i: number): Foe | undefined {
    return this.host.foes().find((f) => !f.dead && f instanceof Star && spot(f.kind, ...f.home) === this.wardens[i]);
  }

  /** Whether something offers nothing just now: no altar can be used while a trial runs. */
  quiet(e: EntityDef): boolean {
    return this.trial !== null && Boolean(e.id?.startsWith('star-trial-'));
  }

  /** Answers the realm's own furniture. Returns false for anything that is not its own. */
  interact(e: EntityDef): boolean {
    const id = e.id ?? '';
    if (!this.active || !id.startsWith('star-')) return false;
    if (id === 'star-chart') this.readChart(e);
    else if (id === 'star-dome') this.tryDome();
    else if (id.startsWith('star-lens-')) this.lightLens(Number(id.slice(10)), e);
    else if (id.startsWith('star-gate-')) this.stepThrough(Number(id.slice(10)));
    else if (id.startsWith('star-trial-')) this.beginTrial(id.slice(11));
    else return false;
    return true;
  }

  private readChart(e: EntityDef): void {
    const found = this.shardsFound;
    const { flags } = this.host;
    const due = D.chart.find((c) => found >= c.shards && !flags[REWARD_FLAG(c.shards)]);
    if (due) {
      flags[REWARD_FLAG(due.shards)] = true;
      this.host.write();
      this.reward(due, e.x, e.y);
      return;
    }
    const next = D.chart.find((c) => found < c.shards);
    this.host.sfx('blip');
    this.host.say('The star chart', [
      `${found} of ${SHARDS.length} shards are set in the chart.`,
      next ? `${next.name} needs ${next.shards}. A shard hums when you are near it.` : 'Every figure is whole. The chart is warm to the touch.',
    ]);
  }

  private reward(due: (typeof D.chart)[number], x: number, y: number): void {
    this.blooms.push({ x, y: y - 44, t: 0 });
    this.host.sfx('relic');
    this.host.title(due.name, `A constellation completed: ${due.shards} of ${SHARDS.length} shards`, 'triumph');
    // One drop holds only so many souls, twice as many asked for under a blessing: pay in parts that both fit.
    const part = DROPS.maxSoulsPerDrop / 2;
    for (let left: number = due.souls; left > 0; left -= part) this.host.drop(x, y - 40, Math.min(part, left), left === due.souls ? 1 : 0);
    if ('relic' in due) this.host.relic(x, y - 40);
    if ('armor' in due) this.host.armor(true);
  }

  /** A friend has done something here for good (T-180): `flag` is theirs, and now yours. */
  came(flag: string, area: AreaDef | undefined): void {
    const { flags } = this.host;
    if (flags[flag]) return;
    flags[flag] = true;
    this.host.write();
    const place = (id: string) => (this.active ? area?.entities.find((e) => e.id === id) : undefined);
    if (flag.startsWith(F.shard)) {
      this.host.discover('shard');
      const s = this.shards.find((q) => SHARD_FLAG(q.i) === flag);
      if (s && !s.taken) {
        s.taken = true;
        this.blooms.push({ x: s.x, y: s.y, t: 0 });
        this.host.sfx('chime');
      }
      return;
    }
    const lens = (F.lens as readonly string[]).indexOf(flag);
    if (lens >= 0) {
      this.host.discover('lens');
      const e = place(`star-lens-${lens}`);
      if (!e) return;
      this.blooms.push({ x: e.x, y: e.y - 44, t: 0 });
      this.host.sfx('portal');
      this.host.title(`${e.name ?? 'The lens'} is lit`, this.domeOpen ? 'The Zenith door stands open' : `${this.lensesLit} of 3 · ${LENS_LINES[lens]}`);
      return;
    }
    const trial = TRIALS.find((t) => TRIAL_FLAG(t.id) === flag);
    if (trial) {
      // Whoever was in the realm was paid as it was won.
      this.host.discover('trial');
      this.host.gift?.(trial.name, D.trial.first.souls, false, true);
      return;
    }
    if (!flag.startsWith(F.reward)) return;
    const due = D.chart.find((c) => REWARD_FLAG(c.shards) === flag);
    if (!due) return;
    const e = place('star-chart');
    if (e && Math.abs(e.x - this.host.body.x) < 500) this.reward(due, e.x, e.y);
    else this.host.gift?.(due.name, due.souls, 'relic' in due, 'armor' in due);
  }

  private tryDome(): void {
    if (this.domeOpen) {
      this.host.sfx('portalEnter');
      this.host.travel('zenith');
      return;
    }
    this.host.sfx('blip');
    const names = ['Dawn, in the isles above', 'Noon, at the end of the archive', 'Dusk, in the deeps below'];
    this.host.say('The Zenith door', [
      `${this.lensesLit} of 3 lenses are lit.`,
      `Still dark: ${names.filter((_, i) => !this.host.flags[F.lens[i]!]).join('; ')}.`,
    ]);
  }

  private lightLens(i: number, e: EntityDef): void {
    const flag = F.lens[i];
    if (!flag) return;
    if (this.host.flags[flag]) {
      this.host.sfx('blip');
      this.host.say(e.name ?? 'The lens', ['It is lit, and it is moving. The gate beside it leads back to the court.']);
      return;
    }
    if (this.warden(i)) {
      this.host.sfx('blip');
      this.host.say(e.name ?? 'The lens', ['The shutter is held closed. Its warden is still standing.']);
      return;
    }
    this.host.flags[flag] = true;
    this.host.write();
    this.host.discover('lens');
    this.host.sfx('portal');
    this.blooms.push({ x: e.x, y: e.y - 44, t: 0 });
    this.host.drop(e.x, e.y - 40, 20, 1);
    this.host.title(`${e.name ?? 'The lens'} is lit`, this.domeOpen ? 'The Zenith door stands open' : `${this.lensesLit} of 3 · ${LENS_LINES[i]}`);
  }

  private stepThrough(i: number): void {
    const lens = F.lens[i];
    if (lens && !this.host.flags[lens]) {
      this.host.sfx('blip');
      this.host.say('A sleeping gate', ['It wakes when the lens beside it is lit.']);
      return;
    }
    this.host.sfx('portalEnter');
    this.host.travel('court');
  }

  private beginTrial(id: string): void {
    const trial = TRIALS.find((t) => t.id === id);
    if (!trial || this.trial) return;
    if (this.spent.has(id)) {
      this.host.sfx('blip');
      this.host.say(trial.name, ['The altar sleeps. It will wake when you next come to Stjernheim.']);
      return;
    }
    const co = this.host.company?.() ?? null;
    if (co && !co.keeps) return co.ask('star-trial-' + id);
    this.trial = { trial, wave: 0, pause: D.trial.between, t: 0, foes: [] };
    if (co) this.tellTrial(co);
    // Together each is shut in by their own game, once inside (update).
    else for (const g of trial.gates) this.host.wall(g, trial.rows, true);
    this.host.sfx('gate');
    this.host.title(trial.name, `${trial.waves.length} waves. The walls fall when the last is done.`);
  }

  // ── Together (T-180) ─────────────────────────────────────────────────
  private tellTrial(co: SkyCompany): void {
    const run = this.trial;
    if (run) run.tellT = TOGETHER.tell;
    co.tell('trial', run?.trial.id ?? '', run?.wave ?? 0, run?.pause ?? 0);
  }

  /** Keeper: a friend at an altar asks for its trial. */
  asked(id: string): void {
    const co = this.host.company?.();
    if (!co?.keeps || this.trial) return;
    // Beaten already on this visit, before they came.
    if (this.spent.has(id)) return co.tell('trial', id, -1, 0);
    this.beginTrial(id);
  }

  /** How the keeper's trial stands: none (`id` empty), asleep (`wave` below 0), or at this wave. */
  follow(id: string, wave: number, pause: number): void {
    const run = this.trial;
    if (wave < 0) this.spent.add(id);
    if (!id || wave < 0) {
      if (run) this.openWalls(run.trial);
      this.trial = null;
      return;
    }
    const trial = TRIALS.find((t) => t.id === id);
    if (!trial || !this.active) return;
    if (run?.trial === trial) {
      if (!run.followed) return;
      // -1 is a wave on its feet; the pause before it runs down here by itself.
      if (pause === -1 && run.pause !== -1) this.host.sfx('answerBell');
      run.wave = wave;
      run.pause = pause;
      return;
    }
    if (run) this.openWalls(run.trial);
    this.trial = { trial, wave, pause, t: 0, foes: [], followed: true };
    this.host.sfx('gate');
    this.host.title(trial.name, `${trial.waves.length} waves. The walls fall when the last is done.`);
  }

  /** The keeper's trial is won, in so many seconds: won here too. */
  followWon(id: string, seconds: number): void {
    const trial = TRIALS.find((t) => t.id === id);
    if (!trial || !this.active) return;
    this.winTrial({ trial, wave: 0, pause: 0, t: seconds, foes: [] });
  }

  private runTogether(run: TrialRun, co: SkyCompany, dt: number): void {
    const { trial } = run;
    const room = roomOf(trial);
    const p = this.host.body;
    // The walls hold you once you are wholly inside; until then you may walk in to help.
    const inside = p.x >= room.left && p.x + p.w <= room.right && p.y + p.h > room.top && p.y < room.bottom;
    if (inside !== Boolean(run.shut)) {
      for (const g of trial.gates) this.host.wall(g, trial.rows, inside);
      run.shut = inside;
    }
    run.t += dt;
    // Never past 0: below it a wave is on its feet.
    if (run.pause > 0) run.pause = Math.max(0, run.pause - dt);
    if (!co.keeps) return;
    if (run.followed) {
      // The keeper has left, and this game goes on with what stands here.
      run.followed = false;
      run.foes = this.host.foes().filter((f) => !f.dead && f.x > room.left - T && f.x < room.right + T && f.y > room.top && f.y <= room.bottom + T);
    }
    run.empty = co.standing(room) ? 0 : (run.empty ?? 0) + dt;
    if (run.empty > TOGETHER.empty) {
      this.host.dismiss?.(run.foes.filter((f) => !f.dead));
      this.openWalls(trial);
      this.trial = null;
      return co.tell('trial', '', 0, 0);
    }
    run.tellT = (run.tellT ?? 0) - dt;
    if (run.pause >= 0) {
      if (run.pause > 0) {
        if (run.tellT <= 0) this.tellTrial(co);
        return;
      }
      this.spawnWave(run);
      return this.tellTrial(co);
    }
    if (run.foes.some((f) => !f.dead)) {
      if (run.tellT <= 0) this.tellTrial(co);
      return;
    }
    run.wave++;
    if (run.wave >= trial.waves.length) {
      co.tell('trial-won', trial.id, run.t);
      return this.winTrial(run);
    }
    run.pause = D.trial.between;
    this.tellTrial(co);
  }

  /** The columns that hold the realm's foes in just now, though a wanderer outside may pass (T-180). */
  get held(): { cols: readonly number[]; rows: readonly [number, number] } | null {
    return this.trial && this.host.company?.() ? { cols: this.trial.trial.gates, rows: this.trial.trial.rows } : null;
  }

  private spawnWave(run: TrialRun): void {
    const { trial } = run;
    const px = this.host.body.x + this.host.body.w / 2;
    const left = (trial.gates[0] + 2.5) * T;
    const right = (trial.gates[1] - 1.5) * T;
    const kinds = trial.waves[run.wave]!;
    run.foes = kinds.flatMap((kind, i) => {
      let x = left + ((right - left) * (i + 0.5)) / kinds.length;
      // Never on top of the wanderer.
      if (Math.abs(x - px) < 64) x = px + 72 > right ? px - 72 : px + 72;
      const f = this.host.spawnFoe(kind, x, trial.floor * T);
      return f ? [f] : [];
    });
    run.pause = -1;
    this.host.sfx('answerBell');
  }

  private winTrial(run: TrialRun): void {
    const { trial } = run;
    const flag = TRIAL_FLAG(trial.id);
    const first = !this.host.flags[flag];
    const x = trial.altar * T + T / 2;
    const y = trial.floor * T;
    this.openWalls(trial);
    this.trial = null;
    this.spent.add(trial.id);
    this.blooms.push({ x, y: y - 36, t: 0 });
    this.host.sfx('relic');
    this.host.drop(x, y - 34, first ? D.trial.first.souls : D.trial.again.souls, 1);
    if (first) {
      this.host.flags[flag] = true;
      this.host.discover('trial');
      this.host.armor(false);
      this.host.write();
    }
    this.host.title(`${trial.name} · won`, `${Math.round(run.t)} seconds`, 'triumph');
  }

  private openWalls(trial: Trial): void {
    for (const g of trial.gates) this.host.wall(g, trial.rows, false);
  }

  update(dt: number): void {
    if (!this.active) return;
    this.rare ??= this.host.foes().filter((f): f is Star => f instanceof Star && (f.elite || f.base === 'wanderstar'));
    for (const b of this.blooms) b.t += dt;
    if (this.blooms.length) this.blooms = this.blooms.filter((b) => b.t < 0.75);
    const p = this.host.body;
    const cx = p.x + p.w / 2;
    const feet = p.y + p.h;
    this.updateWells(cx, feet, dt);

    // False stone thins while the wanderer stands in it.
    const here = this.veilOf.get(Math.floor((feet - 6) / T) * this.cols + Math.floor(cx / T)) ?? this.veilOf.get(Math.floor((p.y + 4) / T) * this.cols + Math.floor(cx / T));
    for (let i = 0; i < this.veils.length; i++) {
      const goal = i === here ? 0.15 : 1;
      this.veils[i]! += (goal - this.veils[i]!) * Math.min(1, dt * D.veil);
    }

    const co = this.trial && this.host.company?.();
    if (co) this.runTogether(this.trial!, co, dt);
    if (!this.host.playerActive()) return;
    for (const s of this.shards) {
      if (s.taken || Math.abs(s.x - cx) > D.shard.reach || Math.abs(s.y - (p.y + p.h / 2)) > D.shard.reach + 6) continue;
      s.taken = true;
      this.host.flags[SHARD_FLAG(s.i)] = true;
      this.host.write();
      this.host.discover('shard');
      this.host.sfx('levelup');
      this.blooms.push({ x: s.x, y: s.y, t: 0 });
      this.host.drop(s.x, s.y, D.shard.souls, 0);
      const found = this.shardsFound;
      const done = D.chart.find((c) => c.shards === found);
      this.host.title(`Star shard · ${found} of ${SHARDS.length}`, done ? `${done.name} is complete. Take it to the chart in the court.` : 'The chart in the court keeps count');
    }

    const run = this.trial;
    if (!run || co) return;
    run.t += dt;
    if (run.pause > 0) {
      run.pause -= dt;
      if (run.pause <= 0) this.spawnWave(run);
    } else if (run.foes.every((f) => f.dead)) {
      run.wave++;
      if (run.wave >= run.trial.waves.length) this.winTrial(run);
      else run.pause = D.trial.between;
    }
  }

  /** A star well lifts whoever is in it. With jump let go the rise is gentler: the jump's own cut sees to that. */
  private updateWells(cx: number, feet: number, dt: number): void {
    const p = this.host.body;
    let held = false;
    // A trial stills the wells; together, only for whoever is shut in with it.
    const bound = this.trial && (!this.host.company?.() || this.trial.shut);
    if (this.host.playerActive() && !this.host.dashing() && !bound)
      for (const w of WELLS) {
        if (Math.abs(cx - (w.col * T + T / 2)) > D.well.half || feet <= w.top * T || feet > w.base * T + 2) continue;
        held = true;
        p.vy = Math.max(-D.well.lift, Math.min(p.vy, 0) - D.well.ease - 900 * dt);
        if (!this.host.jumpHeld()) p.vy = Math.max(p.vy, -130);
        p.grounded = false;
      }
    this.lift += ((held ? 1 : 0) - this.lift) * Math.min(1, dt * 8);
  }
}
