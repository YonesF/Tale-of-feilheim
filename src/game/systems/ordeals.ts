/**
 * The ordeals of the cursed stones (T-142): touch one and what is buried round it gets up, wave after wave. Win and it
 * pays, once in full and a little each visit after; walk away or fall and it is over. One win a visit.
 * Holds no DOM and no rng of its own, so tests/ordeals.test.ts plays it through.
 */
import { GARRISON, ORDEAL, payAt, ROAD_PAY, wavesAt } from '../data/roadside.ts';
import type { Foe } from '../combat/foes.ts';

const T = 16;
/** Half the plinth the stone stands on (px): foes over it rise on top of it. */
const PLINTH = 2.5 * T;

export interface OrdealHost {
  flags(): Record<string, boolean>;
  /** The wanderer's middle (px), and whether they are still in the fight. */
  playerX(): number;
  standing(): boolean;
  spawn(kind: string, x: number, y: number): Foe | null;
  /** Takes the ordeal's living foes out of the world. */
  dismiss(foes: readonly Foe[]): void;
  title(title: string, subtitle: string, tone?: 'triumph'): void;
  bar(name: string, frac: number): void;
  hideBar(): void;
  pay(x: number, y: number, souls: number): void;
  /** The first win of a stone: its XP. */
  won(): void;
  sfx(name: 'answerBell' | 'relic' | 'gate' | 'blip'): void;
}

export interface Stone { id: string; x: number; y: number }

export class Ordeals {
  private readonly host: OrdealHost;
  private run: { stone: Stone; land: number; waves: readonly string[]; wave: number; pause: number; foes: Foe[]; size: number } | null = null;
  private readonly spent = new Set<string>();

  constructor(host: OrdealHost) {
    this.host = host;
  }

  get active(): boolean {
    return this.run !== null;
  }

  /** Where the stone of the ordeal going on stands (px), or null. */
  get stoneX(): number | null {
    return this.run?.stone.x ?? null;
  }

  /** A new area: whatever was going on is over, and the stones are ready again. */
  clear(): void {
    if (this.run) this.host.hideBar();
    this.run = null;
    this.spent.clear();
  }

  begin(stone: Stone): void {
    if (this.run) return;
    const biome = stone.id.slice('ordeal-'.length);
    const land = Object.keys(GARRISON).indexOf(biome);
    if (land < 0) return;
    if (this.spent.has(stone.id)) {
      this.host.sfx('blip');
      this.host.title('The stone is quiet', 'It will wake when you next walk the road');
      return;
    }
    const waves = wavesAt(land);
    this.run = { stone, land, waves, wave: 0, pause: ORDEAL.pause, foes: [], size: 0 };
    this.host.sfx('gate');
    this.host.title('The ordeal begins', `${waves.length} waves · Do not leave the stone`);
  }

  update(dt: number): void {
    const run = this.run;
    if (!run) return;
    if (!this.host.standing() || Math.abs(this.host.playerX() - run.stone.x) > ORDEAL.leave) {
      this.host.dismiss(run.foes.filter((f) => !f.dead));
      this.host.hideBar();
      this.run = null;
      if (this.host.standing()) this.host.title('You turned back', 'The stone forgets you');
      return;
    }
    const alive = run.foes.filter((f) => !f.dead);
    const left = run.size ? alive.length / run.size : 1;
    this.host.bar(`The ordeal · wave ${Math.min(run.wave + 1, run.waves.length)} of ${run.waves.length}`, run.pause > 0 ? 1 : left);
    if (run.pause > 0) {
      run.pause -= dt;
      if (run.pause <= 0) this.raise();
      return;
    }
    if (alive.length) return;
    run.wave++;
    if (run.wave < run.waves.length) {
      run.pause = ORDEAL.pause;
      return;
    }
    this.run = null;
    this.spent.add(run.stone.id);
    this.host.hideBar();
    const flag = ORDEAL.flag + run.stone.id.slice('ordeal-'.length);
    const first = !this.host.flags()[flag];
    const souls = first ? payAt(ROAD_PAY.ordeal, run.land) : ROAD_PAY.ordeal.again;
    this.host.flags()[flag] = true;
    this.host.sfx('relic');
    this.host.pay(run.stone.x, run.stone.y - 20, souls);
    this.host.title('The ordeal is won', `${souls} souls`, 'triumph');
    if (first) this.host.won();
  }

  private raise(): void {
    const run = this.run!;
    const wave = run.waves[run.wave]!;
    const { light, heavy } = Object.values(GARRISON)[run.land]!;
    const px = this.host.playerX();
    run.foes = [...wave].flatMap((ch, i) => {
      const kind = ch === 'F' ? heavy : light[(i + run.wave) % light.length]!;
      let x = run.stone.x + ORDEAL.spread * (wave.length === 1 ? 0 : (2 * i) / (wave.length - 1) - 1);
      if (Math.abs(x - px) < ORDEAL.clear) x = px + (px > run.stone.x ? -1 : 1) * (ORDEAL.clear + 10);
      const y = run.stone.y + (Math.abs(x - run.stone.x) < PLINTH + 8 ? 0 : T);
      const f = this.host.spawn(kind, x, y - (kind === 'imp' ? T : 0));
      return f ? [f] : [];
    });
    run.size = run.foes.length;
    this.host.sfx('answerBell');
  }
}
