/**
 * Friends in one Hearthwild (T-180, D-149). Everybody's game runs the whole world for the one who sits at it, so nobody
 * ever waits for a wire to dig, build or strike. What two games must agree on goes through here: the ground and what
 * stands on it (ground.ts), the purse, the fire and the neighbours (ledger.ts), who is where (friend.ts), and what else
 * lives here (creatures.ts, village.ts).
 *
 * The world is the host's. Their game alone lets time pass, water run, fields grow and neighbours walk, their word is the
 * truth when two differ, and only they write it down; what a friend carries is written down with it, and waits there for
 * them. When the host goes, everybody goes.
 */
import type { Room } from '../../net/room.ts';
import { itemOf, ITEMS } from '../data/items.ts';
import { mendGuest, num, obj, pack } from '../save.ts';
import { asGuest, freshGuest, type Guest } from '../state.ts';
import type { Drop, HearthGame } from '../game.ts';
import { Creatures } from './creatures.ts';
import { describe, Friend } from './friend.ts';
import { Ground, type Parcel } from './ground.ts';
import { GuestLedger, HostLedger, type Op } from './ledger.ts';
import { Village } from './village.ts';

/** Seconds between two tellings: of oneself, of the ground, and (every so many of those) of everything else. */
const EVERY = { self: 1 / 15, tick: 0.1, whole: 3 } as const;
/** What a guest is given to begin with: the world as it is, and what they left in it. */
export interface HearthWelcome { readonly pack: string; readonly me: Guest | null }
const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
export const toText = (a: Uint8Array): string => { let out = ''; for (let i = 0; i < a.length; i += 0x8000) out += String.fromCharCode(...a.subarray(i, i + 0x8000)); return btoa(out); };
export const toBytes = (text: string): Uint8Array => { const b = atob(text); const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; };

export class Company {
  readonly g: HearthGame;
  readonly room: Room;
  readonly slot: number;
  readonly host: boolean;
  readonly friends = new Map<number, Friend>();
  readonly ground: Ground;
  readonly creatures: Creatures;
  readonly village: Village;
  /** Our own clock in ms, moving evenly with the game's steps: time off the wall would make everybody else tremble. */
  now = performance.now();
  /** The last word on something, for whoever reads the menu. */
  private readonly hostLedger: HostLedger | null;
  private readonly guestLedger: GuestLedger | null;
  /** Guest: the number of what was sent last. Host: the last number heard from each. */
  private n = 0;
  private readonly acks = new Map<number, number>();
  private acked = false;
  private selfT = 0;
  private tickT = 0;
  private turn = 0;
  private quietT = 0;
  private swings = 0;
  private swing: unknown = null;
  private worn = '';
  private kept = '';
  private keptT = 0;
  private nextDrop = 1;
  private over = false;
  /** Bytes sent since the beginning, by kind of message (the tests read them). */
  readonly sent: Record<string, number> = {};

  constructor(g: HearthGame, room: Room) {
    this.g = g;
    this.room = room;
    this.slot = room.slot;
    this.host = room.isHost;
    const { w, s } = g;
    this.ground = new Ground(w, room.slot, {
      body: (t, keys) => g.bodyCame(t, keys),
      back: (slot, id, n) => this.tell('gift', [id, n], slot),
      refuse: (slot, id, k) => this.tell('noput', [id, k], slot),
      stir: (c, r) => g.water.stir(c, r),
    });
    this.hostLedger = this.host ? new HostLedger(s, w) : null;
    this.guestLedger = this.host ? null : new GuestLedger(s, w);
    this.creatures = new Creatures(this);
    this.village = new Village(this);
    for (const [slot, info] of room.players) if (slot !== room.slot) this.friends.set(slot, new Friend(slot, info, g.opts.heroSheet));
    room.onJoin = (slot, info) => { this.friends.set(slot, new Friend(slot, info, g.opts.heroSheet)); this.worn = ''; g.note('waylight', `${info.name} is here.`); g.sfx('kindle'); this.creatures.greet(slot); };
    room.onLeave = (slot, info) => this.left(slot, info.name);
    room.onEnd = () => { if (!this.over) g.parted(); };
    if (this.host) room.welcome = (slot, key) => ({ progress: null, world: this.welcome(slot, key) });
  }
  /** From here on everything is heard, and first what came while the world was being opened. */
  begin(): void { this.room.listen((type, data, from) => this.hear(type, data, from)); }
  private readonly ready = new Set<number>();
  /** Before one goes: a guest leaves what they carry with the host; the host waits, not long, until everybody has. */
  async farewell(): Promise<void> {
    if (this.over || !this.friends.size) return;
    if (!this.host) { this.kept = ''; this.keep(); }
    this.tell('bye', 0, this.host ? undefined : 0);
    const all = this.host ? [...this.friends.keys()] : [0];
    for (let i = 0; i < 60 && all.some((k) => this.friends.has(k) && !this.ready.has(k)); i++) await wait(25);
  }
  /** The night is over, one way or the other. */
  turned(won: boolean, fresh: boolean): void { this.sync(true); this.tell('turned', [won, fresh ? 1 : 0]); }
  close(): void { if (this.over) return; this.over = true; this.ground.close(); this.room.close(); }
  tell(type: string, data: unknown, to?: number, fast = false): void {
    if (this.over) return;
    if (import.meta.env?.DEV) this.sent[type] = (this.sent[type] ?? 0) + JSON.stringify(data ?? 0).length;
    this.room.send(type, data, to, fast);
  }
  get friendly(): Friend[] { return [...this.friends.values()].filter((f) => f.here); }
  /** The friend nearest to a place, no further off than `reach`. */
  nearest(x: number, y: number, reach: number, seen = false): Friend | null {
    let best: Friend | null = null;
    for (const f of this.friends.values()) { if (!f.here || (seen && !f.seen)) continue; const d = Math.hypot(f.cx - x, f.cy - y); if (d < reach) { reach = d; best = f; } }
    return best;
  }
  /** How many stand together here, oneself included. */
  crowd(x: number, y: number, reach: number): number { let n = Math.hypot(this.g.me.cx - x, this.g.me.cy - y) < reach ? 1 : 0; for (const f of this.friends.values()) if (f.here && Math.hypot(f.cx - x, f.cy - y) < reach) n++; return Math.max(1, n); }

  // ── Every step ─────────────────────────────────────────────────────────────
  step(dt: number): void {
    const { g } = this;
    this.now += dt * 1000;
    const late = performance.now() - this.now;
    if (Math.abs(late) > 160) this.now += late; else this.now += late * 0.03;
    for (const f of this.friends.values()) {
      f.step(dt, this.now);
      // On a lift they stand on its boards, wherever those are here by now.
      const car = f.here && f.climb === null && (f.anim.name === 'idle' || f.anim.name === 'walk') ? g.mech.under(f) : null;
      if (car) f.lift(car.y);
    }
    // Over all that stands in the world about four times a second.
    this.ground.look(Math.ceil(this.ground.size / 15));
    if ((this.selfT -= dt) <= 0) { this.selfT += EVERY.self; if (this.selfT < 0) this.selfT = 0; this.self(); }
    if ((this.tickT -= dt) <= 0) { this.tickT = EVERY.tick; this.tick(); }
    this.creatures.step(dt);
    this.village.step(dt);
    if (this.host && g.abed && !g.sleeping && this.friendly.every((f) => f.abed)) { this.tell('dream', 0); g.doze(); }
  }
  private self(): void {
    if (!this.friends.size) return;
    const { g } = this;
    const { p, held } = { p: g.me, held: g.hands.build ? '' : g.hands.item?.id ?? '' };
    if (p.swing && p.swing !== this.swing) this.swings++;
    this.swing = p.swing;
    this.tell('me', describe({ p, held, ember: g.s.me.ember / g.q.most, hp: g.s.me.hp, max: g.q.full, swings: this.swings, lost: g.lost, abed: g.abed, window: g.ui.panelOpen, hidden: g.veil > 0, home: g.home }, performance.now()), undefined, true);
  }
  private tick(): void {
    const { g } = this;
    const whole = this.turn++ % EVERY.whole === 0;
    if (this.host) this.sync(whole); else this.flush(whole);
    if (!whole) return;
    // What one wears and carries of others: told when it changes, and again when somebody comes.
    const { worn, bag } = g.s.me;
    const mat = (id: string | null) => (id ? itemOf(id).mat ?? null : null);
    const q = { w: [mat(worn.helm), mat(worn.cuirass), mat(worn.greaves)], k: [...new Set(bag.flatMap((b) => (b && itemOf(b.id).keepsake ? [b.id] : [])))], l: g.q.light };
    const text = JSON.stringify(q);
    if (text !== this.worn) { this.worn = text; this.tell('gear', q); }
    if (!this.host && (this.keptT -= EVERY.tick * EVERY.whole) <= 0) this.keep();
  }
  /** Host: tells everybody how things stand, of whatever has changed. */
  sync(whole: boolean): void {
    const { g } = this;
    const p = this.ground.tell(0, whole);
    const s = whole ? this.hostLedger!.tell(g.s, g.w) : [];
    this.quietT += EVERY.tick;
    if (!p && !s.length && !this.acked && this.quietT < 1.5) return;
    this.quietT = 0;
    this.acked = false;
    if (this.friends.size) this.tell('now', { a: Object.fromEntries(this.acks), d: g.s.day, t: Math.round(g.s.time * 100) / 100, ...(p ? { g: p } : {}), ...(s.length ? { s } : {}) });
  }
  /** Guest: sends what was done here. */
  private flush(whole: boolean): void {
    const { g } = this;
    const n = this.n + 1;
    const p = this.ground.tell(n, whole);
    const s = whole ? this.guestLedger!.mine(g.s, g.w, n) : [];
    if (!p && !s.length) return;
    this.n = n;
    this.tell('do', { n, ...(p ? { g: p } : {}), ...(s.length ? { s } : {}) }, 0);
  }
  /** Guest: what one is and carries goes to the host, who keeps it. */
  keep(): void {
    const { g } = this;
    this.keptT = 2;
    if (this.host || g.lost) return;
    g.s.me.x = Math.round(g.me.body.x);
    g.s.me.y = Math.round(g.me.body.y);
    const text = JSON.stringify(asGuest(g.s, this.room.players.get(this.slot)?.name ?? ''));
    if (text === this.kept) return;
    this.kept = text;
    // What came out of a chest is told before whose bag it is in.
    this.ground.look(1e6);
    this.flush(true);
    this.tell('keep', JSON.parse(text), 0);
  }

  // ── Who comes and goes ─────────────────────────────────────────────────────
  /** Host: whose bag is written down under which name. Two windows of one player are two people, and only the first is remembered. */
  private readonly keys = new Map<number, string>();
  private welcome(slot: number, key: string): HearthWelcome {
    const { w, s } = this.g;
    this.acks.set(slot, 0);
    if (key && ![...this.keys.values()].includes(key)) this.keys.set(slot, key); else this.keys.delete(slot);
    return { pack: toText(pack(w, { ...s, guests: {}, me: freshGuest('', s.day, s.path).me })), me: s.guests[this.keys.get(slot) ?? ''] ?? null };
  }
  private left(slot: number, name: string): void {
    const { g } = this;
    this.creatures.left(slot);
    this.village.left(slot);
    this.friends.delete(slot);
    this.acks.delete(slot);
    this.keys.delete(slot);
    for (let i = g.drops.length - 1; i >= 0; i--) if (g.drops[i]!.from === slot) g.drops.splice(i, 1);
    g.note('waylight', `${name} has gone.`);
    if (this.host) void g.save();
  }

  // ── What is heard ──────────────────────────────────────────────────────────
  private hear(type: string, data: unknown, from: number): void {
    const f = this.friends.get(from);
    if (!f || this.over) return;
    const { g } = this;
    // The host's word counts for the world, a guest's for what they did.
    const king = from === 0;
    switch (type) {
      case 'me': { const was = f.abed; f.hear(data, performance.now()); if (f.abed && !was && !g.abed) g.note('timber-bed', `${f.name} has lain down. The night passes when everybody has.`); return; }
      case 'gear': f.gear(data); return;
      case 'do': if (this.host) this.obey(from, data); return;
      case 'now': if (king) this.take(data); return;
      case 'keep': if (this.host) { const key = this.keys.get(from); if (key) { const q = mendGuest(data, g.w, g.s); q.day = g.s.day; g.s.guests[key] = q; } } return;
      case 'noput': if (king && Array.isArray(data)) { const [id, k] = data as [number, string]; if (this.ground.unput(num(id, 0))) { const it = [...ITEMS.values()].find((q) => q.object === k); if (it) g.drop(it.id, 1, g.me.cx, g.me.cy); g.hands.say('Something stands there already.'); } } return;
      case 'gift': if (king && Array.isArray(data)) g.drop(String(data[0]), Math.floor(num(data[1], 0, 0, 1e5)), g.me.cx, g.me.cy - 8); return;
      case 'dawn': if (king) { const q = obj(data); g.woken(q.s === true, (Array.isArray(q.n) ? q.n : []).map((x) => ({ icon: String(obj(x).icon ?? ''), text: String(obj(x).text ?? '') }))); } return;
      case 'dream': if (king) g.doze(); return;
      case 'rested': if (king) g.rested(); return;
      case 'seen': if (Array.isArray(data)) g.reveal(num(data[0], 0), num(data[1], 0), num(data[2], 0, 0, 30)); return;
      case 'found': if (this.host) { const z = g.w.sites[num(data, -1)]; if (z && !z.found) { z.found = true; g.sited(); g.panels.mapStale = true; } } return;
      // Somebody is about to go, and waits a moment: the host for what everybody carries, a guest until theirs has arrived.
      case 'bye': if (king) { g.tuck(); this.kept = ''; this.keep(); } this.tell('ready', 0, from); return;
      case 'ready': this.ready.add(from); return;
      case 'drop': case 'want': case 'have': case 'took': if (Array.isArray(data)) this.dropped(type, data, from); return;
      default: if (!this.creatures.hear(type, data, from)) this.village.hear(type, data, from);
    }
  }
  private obey(from: number, raw: unknown): void {
    const { g } = this;
    const q = obj(raw);
    if (q.g) this.ground.obey(from, q.g);
    if (q.s) g.came(this.hostLedger!.take(g.s, g.w, q.s));
    this.acks.set(from, num(q.n, 0, 0));
    this.acked = true;
    if (q.g) g.unstick();
  }
  private take(raw: unknown): void {
    const { g } = this;
    const q = obj(raw);
    const ack = num(obj(q.a)[this.slot], 0);
    if (q.g || q.s) { this.ground.glance(q.g); this.flush(true); }
    const day = Math.floor(num(q.d, g.s.day, 1));
    const time = num(q.t, g.s.time, 0);
    // The hour of the day drifts towards the host's, and jumps only when they are far apart.
    if (day !== g.s.day || Math.abs(time - g.s.time) > 2.5) g.s.time = time; else g.s.time += (time - g.s.time) * 0.25;
    g.s.day = day;
    this.ground.hear(ack, (q.g ?? null) as Parcel | null);
    let ops: Op[] = [];
    if (q.s) ops = this.guestLedger!.take(g.s, g.w, ack, q.s);
    if (ops.length) g.came(ops);
    if (q.g) g.unstick();
  }

  // ── What is thrown to one another ──────────────────────────────────────────
  /** Something let go of on purpose lies there for everybody. */
  threw(d: Drop): void { d.gid = this.slot * 1e6 + this.nextDrop++; this.tell('drop', [d.gid, d.id, d.n, Math.round(d.x), Math.round(d.y), Math.round(d.vx), Math.round(d.vy)]); }
  /** Asks for something a friend threw. */
  want(d: Drop): void { if ((d.asked ?? 0) > this.now) return; d.asked = this.now + 700; this.tell('want', [d.gid], d.from); }
  /** One's own is gone, or less of it lies there. */
  took(d: Drop): void { if (d.gid !== undefined && d.from === undefined) this.tell('took', [d.gid, d.n]); }
  private dropped(type: string, q: unknown[], from: number): void {
    const { g } = this;
    const gid = num(q[0], -1);
    const i = g.drops.findIndex((d) => d.gid === gid);
    const d = g.drops[i];
    if (type === 'drop') { const [, id, n, x, y, vx, vy] = q as [number, string, number, number, number, number, number]; if (!d && ITEMS.has(id) && g.drops.length < 400) g.drops.push({ id, n: Math.floor(num(n, 1, 1, 9999)), x, y, vx, vy, px: x, py: y, t: -0.4, gid, from }); return; }
    // Two may reach for it at once; whoever threw it says who has it.
    if (type === 'want') { if (!d || d.from !== undefined) { this.tell('took', [gid, 0], from); return; } g.drops.splice(i, 1); this.tell('have', [gid, d.id, d.n], from); this.tell('took', [gid, 0]); return; }
    if (type === 'took') { if (d?.from === undefined) return; d.n = Math.floor(num(q[1], 0, 0)); if (!d.n) g.drops.splice(i, 1); return; }
    if (i >= 0) g.drops.splice(i, 1);
    if (ITEMS.has(String(q[1]))) g.drops.push({ id: String(q[1]), n: Math.floor(num(q[2], 1, 1, 9999)), x: d?.x ?? g.me.cx, y: d?.y ?? g.me.cy, vx: 0, vy: 0, px: d?.x ?? g.me.cx, py: d?.y ?? g.me.cy, t: 0.4, mine: true });
  }
}
