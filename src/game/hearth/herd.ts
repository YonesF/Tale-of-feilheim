/** The animals of the place as one sees them (T-176): they wander by their houses, sleep at night, and a hound comes along. */
import { DAY } from './data/balance.ts';
import { HERD, KIN } from './data/herd.ts';
import { objOf } from './data/objects.ts';
import { POSES } from './data/foes.ts';
import { moveBody, type Body } from '../engine/physics.ts';
import { itemOf } from './data/items.ts';
import { tally, type Kept } from './state.ts';
import type { HearthGame } from './game.ts';

export interface Beast { readonly q: Kept; readonly body: Body; px: number; py: number; dir: 1 | -1; t: number; wait: number; to: number; walk: boolean; bite: number; stuck: number; love: number; best: number; /** Among friends: which of them a hound goes with, if not the host (T-180). */ lead?: number | undefined }
export class Herd {
  readonly list: Beast[] = [];
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }
  private place(q: Kept): { x: number; y: number } | null {
    const t = this.g.w.things.get(q.home);
    if (t) return { x: (t.c + objOf(t.k).w / 2) * 16, y: (t.r + objOf(t.k).h) * 16 };
    const h = this.g.hearthThing();
    return h ? { x: h.c * 16 - 24, y: (h.r + 3) * 16 } : null;
  }
  read(): void {
    const { s } = this.g;
    for (let i = this.list.length - 1; i >= 0; i--) if (!s.herd.includes(this.list[i]!.q)) this.list.splice(i, 1);
    for (const q of s.herd) {
      if (this.list.some((b) => b.q === q)) continue;
      const at = this.place(q);
      if (!at) continue;
      const k = KIN[q.k];
      const b: Body = { x: at.x - k.w / 2, y: at.y - k.h - 0.01, w: k.w, h: k.h, vx: 0, vy: 0, grounded: true };
      this.list.push({ q, body: b, px: b.x, py: b.y, dir: 1, t: Math.random() * 3, wait: Math.random() * 3, to: at.x, walk: false, bite: 0, stuck: 0, love: 0, best: Infinity });
    }
  }
  near(x: number, foot: number): Beast | null { let best: Beast | null = null; let d = 24; for (const b of this.list) { const q = Math.abs(b.body.x + b.body.w / 2 - x); if (q < d && Math.abs(b.body.y + b.body.h - foot) < 20 && (b.q.pet !== this.g.s.day || b.q.k === 'hound') && !(b.q.k === 'hound' && !b.q.stay && b.q.pet === this.g.s.day && this.g.focus)) { d = q; best = b; } } return best; }
  verb(b: Beast): string { return b.q.pet !== this.g.s.day ? `Stroke ${b.q.name}` : b.q.stay ? `Call ${b.q.name} along` : `Send ${b.q.name} home`; }
  stroke(b: Beast): void {
    const { g } = this;
    const { q } = b;
    if (q.pet !== g.s.day) {
      q.pet = g.s.day;
      q.fond = Math.min(HERD.fond, q.fond + 1);
      b.love = 1.4;
      b.wait = 2.5;
      b.walk = false;
      g.sfx('heal');
      g.burst(b.body.x + b.body.w / 2, b.body.y - 4, 7, ['#ff9ab4', '#ffd0dc'], 18, -20);
      tally(g.s, 'strokes');
      if (q.fond === HERD.fond) g.note(KIN[q.k].house, `${q.name} would know you anywhere now.`);
      g.first(`pet:${q.k}`);
      return;
    }
    if (q.k !== 'hound') return;
    q.stay = !q.stay;
    b.wait = 0;
    g.sfx(q.stay ? 'notch' : 'chime');
    g.note('kennel', q.stay ? `${q.name} will wait at home.` : `${q.name} is coming with you.`);
    if (!q.stay) g.first('hound');
    b.lead = undefined;
    if (!g.leads) g.company?.tell('pet', [g.s.herd.indexOf(q), q.stay ? 0 : 1], 0);
  }
  /** Host: a friend has called one along, or sent it home. */
  called(i: number, slot: number, along: boolean): void { const q = this.g.s.herd[i]; const b = q && this.list.find((z) => z.q === q); if (!b) return; q.stay = !along; b.lead = along ? slot : undefined; b.wait = 0; }
  step(dt: number): void {
    const { g } = this;
    const night = g.hour > DAY.night || g.hour < 0.03;
    if (!g.leads) { for (const b of this.list) g.company!.village.trail(b, dt); return; }
    for (const b of this.list) {
      const { q, body } = b;
      const kin = KIN[q.k];
      b.px = body.x;
      b.py = body.y;
      b.t += dt;
      b.love = Math.max(0, b.love - dt);
      b.bite = Math.max(0, b.bite - dt);
      const x = body.x + body.w / 2;
      const friend = b.lead === undefined ? null : g.company?.friends.get(b.lead) ?? null;
      const who = friend?.here ? { cx: friend.cx, foot: friend.foot, facing: friend.facing, stands: friend.climb === null, lost: friend.lost } : { cx: g.me.cx, foot: g.me.foot, facing: g.me.facing, stands: g.me.body.grounded, lost: g.lost };
      const along = q.k === 'hound' && !q.stay && !who.lost;
      const home = this.place(q);
      if (!home) continue;
      // Those far out of sight need no feet.
      if (!along && !g.anyone(x, body.y, 900)) continue;
      let pace = kin.pace;
      let prey: { x: number; foot: number } | null = null;
      if (along) {
        const foe = g.wild.foes.filter((f) => !f.beast && f.st !== 'die' && f.k.id !== 'keeper' && Math.abs(f.x - x) < HERD.sees && Math.abs(f.foot - body.y - body.h) < 40).sort((m, n) => Math.abs(m.x - x) - Math.abs(n.x - x))[0];
        prey = foe ?? null;
        if (foe && Math.abs(foe.x - x) < foe.body.w / 2 + 14 && Math.abs(foe.foot - body.y - body.h) < 26 && b.bite <= 0) {
          b.bite = HERD.every;
          b.dir = foe.x < x ? -1 : 1;
          g.wild.hurtFoe(foe, (HERD.bite + q.fond * HERD.perFond + g.s.hearth.level * HERD.perLevel), x);
        }
        b.to = foe ? foe.x : who.cx - who.facing * 26;
        b.walk = Math.abs(b.to - x) > (foe ? 12 : 30);
        const d = Math.hypot(x - who.cx, body.y + body.h - who.foot);
        if (d > HERD.far || (b.stuck > 2.2 && d > 60) || (!foe && Math.abs(body.y + body.h - who.foot) > 90 && b.stuck > 1)) { if (who.stands) { body.x = who.cx - who.facing * 14 - body.w / 2; body.y = who.foot - body.h - 0.02; body.vy = 0; b.px = body.x; b.py = body.y; b.stuck = 0; g.burst(body.x + 8, body.y + 8, 6, ['#d8b183', '#f0d0a0'], 20, 10); } }
      } else {
        pace *= 0.6;
        const off = Math.abs(x - home.x) > 200 || Math.abs(body.y + body.h - home.y) > 120;
        if (off && (b.stuck > 3 || Math.abs(x - g.me.cx) > 420)) { body.x = home.x - body.w / 2; body.y = home.y - body.h - 0.02; body.vy = 0; b.px = body.x; b.py = body.y; b.stuck = 0; b.walk = false; }
        if ((b.wait -= dt) <= 0) { b.wait = 2 + Math.random() * 5; b.walk = night ? Math.abs(x - home.x) > 14 : Math.random() < 0.6; b.to = night ? home.x + (Math.random() - 0.5) * 16 : home.x + (Math.random() - 0.5) * (q.k === 'cat' ? 220 : 130); }
        if (Math.abs(b.to - x) < 5) b.walk = false;
      }
      if (b.walk) {
        b.dir = b.to < x ? -1 : 1;
        const hurry = along && Math.abs(b.to - x) > 120 ? 1.35 : 1;
        body.vx = b.dir * pace * hurry;
        const c = Math.floor((x + b.dir * (body.w / 2 + 5)) / 16);
        const r = Math.floor((body.y + body.h - 2) / 16);
        const map = g.w.forPlayer;
        const wall = map.cell(c, r) === 1;
        // At home nobody jumps off a roof; a hound that follows goes where one goes.
        if (!along && body.grounded && ![0, 1, 2].some((i) => map.cell(c, r + 1 + i) !== 0)) { b.walk = false; body.vx = 0; b.wait = 0.6; }
        if (body.grounded && (wall || (along && who.foot < body.y - 10 && Math.abs(b.to - x) < 60 && who.stands))) { if (map.cell(c, r - 1) !== 1 || map.cell(c, r - 2) !== 1 || along) body.vy = along ? -262 : -170; else { b.walk = false; b.wait = 1; } }
      } else body.vx = 0;
      body.vy = Math.min(340, body.vy + 760 * dt);
      moveBody(body, dt, g.w.forPlayer);
      if (b.walk && Math.abs(body.x - b.px) < 0.15) b.stuck += dt; else b.stuck = Math.max(0, b.stuck - dt * (along ? 0.6 : 2));
      if (prey) b.stuck = 0;
      if (!b.walk && Math.random() < dt * 0.03 && Math.hypot(x - g.me.cx, body.y - g.me.cy) < 160) g.sfx(KIN[q.k].voice as 'chirr');
    }
  }
  frame(b: Beast): string {
    const [at, n] = !b.body.grounded ? POSES.move : b.bite > HERD.every - 0.3 ? POSES.hit : b.walk ? POSES.move : (this.g.hour > DAY.night && b.q.stay) ? POSES.tell : POSES.idle;
    return `${b.q.k}.${at + (Math.floor(b.t * (b.walk ? 9 : 3)) % n)}`;
  }
}
export const isFeed = (id: string): boolean => Object.values(KIN).some((k) => k.likes.includes(id)) && !!itemOf(id);
