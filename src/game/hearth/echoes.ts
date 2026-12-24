/** Twelve moments of whoever kept the Hearth before (T-176): they play out, pale, where one happens to stand. */
import { ECHO_AT, ECHO_NAME, ECHOES } from './data/echoes.ts';
import { tally } from './state.ts';
import type { HearthGame } from './game.ts';
import type { Walker } from './town.ts';

export class Echoes {
  private who: Walker[] = [];
  private t = 0;
  private n = -1;
  private wait = 2;
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }
  get seen(): number { return this.g.s.told.filter((q) => q.startsWith('echo:')).length; }
  step(dt: number): void {
    const { g } = this;
    if (this.n >= 0) { this.play(dt); return; }
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.7;
    const k = this.seen;
    // Nobody speaks out of the past to somebody who has only just lit a fire.
    if (!g.opened('letters')) return;
    if (k >= ECHOES.length || g.busy || g.lost || g.wild.tide || g.wild.keeper || !g.me.body.grounded) return;
    const c = Math.floor(g.me.cx / 16);
    const r = Math.floor(g.me.foot / 16);
    const z = g.w.sites.find((q) => ECHO_AT[q.kind] && c >= q.c + 1 && c < q.c + q.w - 1 && r >= q.r && r <= q.r + q.h);
    if (!z || g.s.told.includes(`echo@${z.kind}`)) return;
    if (g.wild.foes.some((f) => !f.beast && f.st !== 'die' && Math.abs(f.x - g.me.cx) < 170 && Math.abs(f.foot - g.me.foot) < 90)) return;
    const how = ECHO_AT[z.kind]!;
    // On the floor one stands on, a few steps ahead, inside the walls.
    const side = g.me.cx < (z.c + z.w / 2) * 16 ? 1 : -1;
    const at = [52, 38, 70, 26].map((d) => side * d).map((d) => ({ x: g.me.cx + d, row: g.town.floorTry(g.me.cx + d, r - 1, 2, 2) })).find((q) => q.row !== null);
    if (!at) return;
    g.s.told.push(`echo@${z.kind}`);
    this.n = k;
    this.t = 0;
    const y = (at.row! + 1) * 16;
    const add = (look: string, x: number, dir: 1 | -1) => { const q = g.town.passer({ look, x, y, dir, pale: true, lost: false, doing: 'idle', pace: 16 }); this.who.push(q); return q; };
    const she = add(how.look, at.x, -side as 1 | -1);
    she.lamp = true;
    if (how.does === 'walk') { she.doing = 'go'; she.to = at.x - side * 34; }
    for (let i = 0; i < how.more; i++) add(i ? 'guest-old' : 'guest-child', at.x + side * (15 + i * 14), -side as 1 | -1);
    g.sfx('chime');
  }
  private play(dt: number): void {
    const { g } = this;
    const was = this.t;
    this.t += dt;
    if (was < 2.4 && this.t >= 2.4) {
      const n = this.n;
      g.s.told.push(`echo:${n}`);
      tally(g.s, 'echoes');
      g.ui.say(ECHO_NAME, [ECHOES[n]!], () => this.done(n));
    }
    // Whatever closed the box without an answer closes this too.
    if (this.t > 5 && !g.busy) this.done(this.n);
  }
  private done(n: number): void {
    const { g } = this;
    if (this.n < 0) return;
    this.n = -1;
    this.wait = 6;
    for (const q of this.who) { q.fade = Math.min(q.fade, 0.9); q.doing = 'leave'; q.to = q.x; g.burst(q.x, q.y - 14, 10, ['#cfe4ff', '#ffffff'], 16, -14); q.fade = -1; }
    this.who = [];
    g.first('echo');
    if (n === ECHOES.length - 1) {
      g.drop('sunnivas-lamp', 1, g.me.cx, g.me.cy - 20);
      g.sfx('levelup');
      g.ui.showTitle('The one before', 'She went on to the next place. There is always a next place.', undefined, undefined, 'triumph');
    } else if (n % 4 === 3) g.drop('memory-splinter', 3, g.me.cx, g.me.cy - 20);
    else g.note('memory-splinter', `${n + 1} of ${ECHOES.length} moments of the one before.`);
    g.goals();
    g.save();
  }
}
