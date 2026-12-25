/**
 * Playing the story together (T-143; the whole of it since T-180): what the games in a room tell each other, and who
 * decides.
 *
 * Everyone moves their own wanderer and takes their own blows, so your own hands never wait for the line. The foes of a
 * place belong to one player there, its keeper: the first to arrive. The keeper's game thinks for them and sends how
 * they stand; the others draw them, and send their hits back. When a keeper leaves, the host names another, who goes on
 * from what they last saw. The host keeps the list of who is where.
 *
 * What changes the journey itself (a boss fallen, a seal broken, a lens lit) is a flag, told to everyone wherever they
 * are, for it is the host's journey and all walk in it. What is only seen or heard goes to those in the place.
 *
 * Node-safe: the game is reached only through `TogetherHost`, so tests/net.test.ts plays rooms of plain objects.
 */
import type { Foe } from '../combat/foes.ts';
import { overlap, type Box } from '../combat/types.ts';
import type { Body } from '../engine/physics.ts';
import { applyFoe, packFoe, type Packed } from './pack.ts';
import type { PlayerInfo, Room } from './room.ts';

/** How often each thing is told (s). */
const EVERY = { me: 1 / 20, foes: 1 / 15, hud: 0.25 } as const;
/** Foes this near to a player in the place stay awake and are told of (px). */
const NEAR = { x: 440, y: 300 } as const;
/** Another player is run ahead of their last word for at most this long, then held where they were last seen (s). Long
 * enough to ride out a short hiccup on the line, short enough that a silent one never slides off or falls away. */
const GLIDE = 0.3;
/** A jump further than this is a step through a door, not a run: no gliding there (px). */
const LEAP = 90;
/** Sounds and sparks are heard this far from the foe that made them (px). */
const EARSHOT = 420;
/** Each player beyond the first adds this share to a boss's staying power. */
const BOSS_PER_PLAYER = 0.6;

/** How a wanderer looks this moment. */
export interface Shot {
  area: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  facing: number;
  anim: string;
  frame: number;
  atk: { t: number; dir: number; n?: number } | null;
  /** A fixed-origin cast (CASTS) is drawn where it began, `x0`/`y0`, inside its wall limits. Older games leave these out. */
  skill: { id: string; t: number; dir: number; x0?: number; y0?: number; castBounds?: { left: number; right: number } } | null;
  hp: number;
  max: number;
  /** Free to act, and so a foe's quarry. */
  active: boolean;
  blink: boolean;
  time: number;
}

/** Another player, as this game shows them. */
export interface Other {
  slot: number;
  info: PlayerInfo;
  shot: Shot | null;
  /** Where they are drawn, gliding after the last word of them. */
  body: Body;
  /** Seconds since the last word of them. */
  quiet: number;
}

export interface TogetherHost {
  area(): string;
  shot(): Shot;
  foes(): Foe[];
  setFoes(foes: Foe[]): void;
  spawn(kind: string, x: number, y: number): Foe | null;
  /** Runs `fn` with the foes' world looking at `other` (null: at this game's own wanderer). */
  facing(other: Other | null, fn: () => void): void;
  strike(f: Foe, dmg: number, dir: number): void;
  hurt(dmg: number, fromX: number): void;
  /** Plays one of the keeper's events: a sound, sparks, souls to pick up, a title. */
  play(event: readonly unknown[]): void;
  flag(key: string): void;
  ordeal(id: string, x: number, y: number, from: number): void;
  setTime(t: number): void;
  changed(): void;
  /** A foe everyone in the place is told of, however far off they stand: the boss whose fight is on. */
  vital?(f: Foe): boolean;
}

interface Meta {
  id: string;
  kind: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  stun: number;
}

const num = (v: unknown, lo = -1e6, hi = 1e6): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : 0);
const word = (v: unknown, n = 60): string => (typeof v === 'string' ? v.slice(0, n) : '');
/** A number only if one was sent. */
const maybe = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? num(v) : undefined);

function readSkill(v: unknown): Shot['skill'] {
  if (!v || typeof v !== 'object') return null;
  const k = v as Record<string, unknown>;
  const out: NonNullable<Shot['skill']> = { id: word(k.id), t: num(k.t), dir: num(k.dir) < 0 ? -1 : 1 };
  const x0 = maybe(k.x0);
  const y0 = maybe(k.y0);
  if (x0 !== undefined && y0 !== undefined) Object.assign(out, { x0, y0 });
  const b = k.castBounds as Record<string, unknown> | null | undefined;
  const left = maybe(b?.left);
  const right = maybe(b?.right);
  if (left !== undefined && right !== undefined && left <= right) out.castBounds = { left, right };
  return out;
}

function readShot(d: unknown): Shot | null {
  if (!d || typeof d !== 'object') return null;
  const s = d as Record<string, unknown>;
  const atk = s.atk && typeof s.atk === 'object' ? (s.atk as NonNullable<Shot['atk']>) : null;
  return {
    area: word(s.area), x: num(s.x), y: num(s.y), vx: num(s.vx, -900, 900), vy: num(s.vy, -900, 900), grounded: s.grounded === true,
    facing: num(s.facing) < 0 ? -1 : 1, anim: word(s.anim), frame: num(s.frame, 0, 99),
    atk: atk ? { t: num(atk.t), dir: num(atk.dir), n: num(atk.n) } : null,
    skill: readSkill(s.skill),
    hp: num(s.hp, 0, 99), max: num(s.max, 1, 99), active: s.active === true, blink: s.blink === true, time: num(s.time),
  };
}

export class Together {
  readonly room: Room;
  readonly others = new Map<number, Other>();
  private readonly host: TogetherHost;
  /** `waiting`: in a new place, not yet told whose foes these are. */
  private role: 'waiting' | 'keeper' | 'guest' = 'waiting';
  private keeper = -1;
  private here = '';
  private readonly metas = new Map<Foe, Meta>();
  private readonly byId = new Map<string, Foe>();
  private count = 0;
  /** Makes this game's foe numbers its own for the room's whole life: a player who drops out and comes back gets the
   * same slot, but a new tag (NET-2). */
  private readonly tag = Math.random().toString(36).slice(2, 7);
  private meT = 0;
  private foesT = 0;
  private askT = 0;
  /** The foes this game built here itself, kept aside while it waits for the keeper's: if it is named keeper before
   * they come (two rising at once, the keeper leaving meanwhile), the place is not left empty (R-1). */
  private spare: Foe[] | null = null;
  /** The keeper's events since the last telling: [lossy, certain]. */
  private soft: unknown[][] = [];
  private firm: unknown[][] = [];
  // The host's book: who is where, and who keeps each place.
  private readonly where = new Map<number, string>();
  private readonly keepers = new Map<string, number>();

  constructor(room: Room, host: TogetherHost) {
    this.room = room;
    this.host = host;
    for (const [slot, info] of room.players) if (slot !== room.slot) this.meet(slot, info);
    room.onJoin = (slot, info) => {
      this.meet(slot, info);
      this.host.play(['say', `${info.name} has joined`]);
      this.host.changed();
    };
    room.onLeave = (slot, info) => {
      this.others.delete(slot);
      if (room.isHost) this.move(slot, '');
      this.host.play(['say', `${info.name} has left`]);
      this.host.changed();
    };
    room.listen((t, d, from) => this.hear(t, d, from));
  }

  private meet(slot: number, info: PlayerInfo): void {
    this.others.set(slot, { slot, info, shot: null, body: { x: 0, y: 0, w: 10, h: 22, vx: 0, vy: 0, grounded: true }, quiet: 0 });
  }

  /** Whether this game thinks for the foes here. */
  get keeps(): boolean {
    return this.role === 'keeper';
  }

  /** The others in this place. */
  get company(): Other[] {
    return [...this.others.values()].filter((o) => o.shot?.area === this.here);
  }

  // ── Places ─────────────────────────────────────────────────────────
  /** The wanderer has come to a place and it has been built, foes and all. */
  arrive(): void {
    this.here = this.host.area();
    this.metas.clear();
    this.byId.clear();
    this.soft = [];
    this.firm = [];
    this.role = 'waiting';
    this.spare = null;
    this.askT = 0;
    this.meT = 0;
    if (this.room.isHost) this.move(0, this.here);
    else this.room.send('at', this.here, 0);
  }

  /** Host: writes down that `slot` is now at `area` and tells everyone who keeps what. */
  private move(slot: number, area: string): void {
    const old = this.where.get(slot);
    if (area) this.where.set(slot, area);
    else this.where.delete(slot);
    // A keeper who comes back into its own place (a rise at a rest there, Go to a friend there) has built it afresh: its
    // foes are new. Those who stayed go on with the ones they are fighting, so the place passes to one of them (NET-1).
    // Alone there, it keeps its own new foes.
    const heir = old && this.keepers.get(old) === slot ? [...this.where].find(([s, a]) => a === old && s !== slot) : undefined;
    if (heir) this.keepers.set(old!, heir[0]);
    else if (old && old !== area && this.keepers.get(old) === slot) this.keepers.delete(old);
    if (area && !this.keepers.has(area)) this.keepers.set(area, slot);
    const book = { where: [...this.where], keepers: [...this.keepers] };
    this.room.send('book', book);
    this.read(book);
  }

  private read(book: { where: [number, string][]; keepers: [string, number][] }): void {
    // A book written before this game's last step says nothing about where it stands now.
    if (new Map(book.where).get(this.room.slot) !== this.here) return;
    const keeper = new Map(book.keepers).get(this.here);
    if (keeper === undefined) return;
    if (keeper === this.room.slot) {
      if (this.role !== 'keeper') {
        // Named keeper before the last keeper's foes came: those built here are the place's foes after all.
        if (this.role === 'guest' && this.askT >= 0 && this.spare) {
          for (const f of this.host.foes()) this.metas.delete(f);
          this.host.setFoes(this.spare);
        }
        this.spare = null;
        this.takeOver();
      }
    } else if (this.role !== 'guest' || this.keeper !== keeper) {
      if (this.role !== 'guest') {
        this.spare = this.host.foes();
        this.host.setFoes([]);
      }
      this.role = 'guest';
      this.askT = 0;
    }
    this.keeper = keeper;
  }

  private takeOver(): void {
    this.role = 'keeper';
    for (const f of this.host.foes()) {
      this.release(f);
      if (!this.metas.has(f)) this.enlist(f);
      this.harden(f);
    }
  }

  /** Gives a foe its number. */
  private enlist(f: Foe): Meta {
    let id = `${this.room.slot}${this.tag}.${this.count++}`;
    while (this.byId.has(id)) id = `${this.room.slot}${this.tag}.${this.count++}`;
    const m: Meta = { id, kind: f.kind, x: f.x, y: f.y, tx: f.x, ty: f.y, stun: 0 };
    this.metas.set(f, m);
    this.byId.set(m.id, f);
    return m;
  }

  // ── Foes ───────────────────────────────────────────────────────────
  /** Bosses take less from each hit the more players there are. */
  private harden(f: Foe): void {
    if (!f.isBoss || Object.hasOwn(f, 'hit')) return;
    const hit = f.hit.bind(f);
    f.hit = (dmg, dir, w) => hit(dmg / (1 + BOSS_PER_PLAYER * this.company.length), dir, w);
  }

  /** A guest's foe: hits on it go to its keeper. */
  private bindGuest(f: Foe, id: string): void {
    f.hit = (dmg, dir) => {
      if (!f.hurtbox()) return false;
      f.flash = 0.12;
      this.room.send('hit', [id, dmg, dir], this.keeper);
      return true;
    };
    f.stagger = (dir, vx) => {
      this.room.send('stag', [id, dir, vx], this.keeper);
      return !f.dead;
    };
    f.launch = (dir, vx, vy) => {
      this.room.send('stag', [id, dir, vx, vy], this.keeper);
      return !f.dead;
    };
  }

  /** Gives a foe its own functions back. */
  private release(f: Foe): void {
    for (const k of ['hit', 'stagger', 'launch'] as const) if (Object.hasOwn(f, k)) delete (f as Partial<Foe>)[k];
  }

  /** Keeper: whether anyone else here is close enough to keep this foe awake. */
  near(f: Foe): boolean {
    return this.company.some((o) => Math.abs(o.body.x - f.x) < NEAR.x && Math.abs(o.body.y - f.y) < NEAR.y);
  }

  /** Keeper: who this foe goes for: the nearest player free to act. null is this game's own wanderer. */
  quarry(f: Foe, self: Body, selfActive: boolean): Other | null {
    let best: Other | null = null;
    let d = selfActive ? Math.hypot(self.x - f.x, self.y - f.y) : Infinity;
    for (const o of this.company) {
      const k = o.shot!.active ? Math.hypot(o.body.x - f.x, o.body.y - f.y) : Infinity;
      // A little loyalty to the other one, so a foe between two does not dither.
      if (k + 8 < d) {
        best = o;
        d = k;
      }
    }
    return best;
  }

  /** Keeper: something its foes did that the others should see or hear. `x`: where. */
  event(x: number, ...e: unknown[]): void {
    if (this.role !== 'keeper' || !this.company.length || this.soft.length > 40) return;
    this.soft.push([Math.round(x), ...e]);
  }

  /** The same for what must not be lost: souls, titles, flags. */
  sure(...e: unknown[]): void {
    if (this.company.length) this.firm.push(e);
  }

  /** From anyone, keeper or not, to the others in this place: at once, and certain. */
  tell(...e: unknown[]): void {
    for (const o of this.company) this.room.send('do', e, o.slot);
  }

  /** From here on this foe is moved by this game alone, whatever its keeper says (Aldric over the fallen). */
  loosen(f: Foe): void {
    const m = this.metas.get(f);
    if (this.role !== 'guest' || !m) return;
    this.metas.delete(f);
    this.byId.delete(m.id);
    this.release(f);
  }

  /** The room is over and this game goes on alone: the foes here are its own again. */
  dissolve(): void {
    if (this.role !== 'keeper' && this.spare && !this.host.foes().length) this.host.setFoes(this.spare);
    for (const f of this.host.foes()) this.release(f);
    this.role = 'keeper';
    this.spare = null;
    this.others.clear();
  }

  /** Guest: the foes glide between two words of them. */
  private ease(dt: number): void {
    for (const f of this.host.foes()) {
      const m = this.metas.get(f);
      if (!m) continue;
      f.t += dt;
      f.flash = Math.max(0, f.flash - dt);
      const far = Math.hypot(m.tx - f.x, m.ty - f.y) > LEAP;
      const k = far ? 1 : Math.min(1, dt * 20);
      f.x += (m.tx - f.x) * k;
      f.y += (m.ty - f.y) * k;
      // A skill stunned it here: its keeper has to hear.
      if (f.stunT > m.stun + 0.02) this.room.send('stun', [m.id, f.stunT], this.keeper);
      m.stun = f.stunT = Math.max(0, f.stunT - dt);
    }
  }

  private born(list: unknown): void {
    if (!Array.isArray(list)) return;
    for (const e of list as unknown[]) {
      if (!Array.isArray(e)) continue;
      const id = word(e[0]);
      if (!id || this.byId.has(id)) continue;
      const f = this.host.spawn(word(e[1]), num(e[2]), num(e[3]));
      if (!f) continue;
      const m: Meta = { id, kind: f.kind, x: num(e[2]), y: num(e[3]), tx: f.x, ty: f.y, stun: 0 };
      this.metas.set(f, m);
      this.byId.set(id, f);
      this.bindGuest(f, id);
      this.host.foes().push(f);
      if (e[4]) this.lay(f, m, e[4], true);
    }
  }

  private lay(f: Foe, m: Meta, data: unknown, snap = false): void {
    const { x, y } = f;
    applyFoe(f, data);
    m.tx = f.x;
    m.ty = f.y;
    m.stun = f.stunT;
    if (snap) return;
    f.x = x;
    f.y = y;
  }

  private forget(ids: unknown): void {
    if (!Array.isArray(ids)) return;
    const gone = new Set((ids as unknown[]).map((id) => this.byId.get(word(id))));
    this.host.setFoes(this.host.foes().filter((f) => !gone.has(f)));
    for (const id of ids as unknown[]) {
      const f = this.byId.get(word(id));
      if (f) this.metas.delete(f);
      this.byId.delete(word(id));
    }
  }

  /** Keeper: tells of foes that have come or gone since the last look. */
  private muster(): void {
    const foes = this.host.foes();
    const now = new Set(foes);
    const gone: string[] = [];
    for (const [f, m] of this.metas)
      if (!now.has(f)) {
        gone.push(m.id);
        this.metas.delete(f);
        this.byId.delete(m.id);
      }
    const fresh: unknown[] = [];
    for (const f of foes)
      if (!this.metas.has(f)) {
        const m = this.enlist(f);
        this.harden(f);
        fresh.push([m.id, m.kind, m.x, m.y, packFoe(f)]);
      }
    for (const o of this.company) {
      if (gone.length) this.room.send('gone', gone, o.slot);
      if (fresh.length) this.room.send('born', fresh, o.slot);
    }
  }

  // ── The clock ──────────────────────────────────────────────────────
  /** Once a step, before the foes think. */
  update(dt: number): void {
    for (const o of this.others.values()) {
      if (!o.shot) continue;
      const b = o.body;
      const s = o.shot;
      // Run a little ahead of the last word, then settle into the next. A word that does not come is not guessed at for
      // long: they are held where they were last seen, not sent sliding off or falling through the floor (NET-4).
      o.quiet += dt;
      if (o.quiet <= GLIDE) {
        s.x += s.vx * dt * 0.8;
        if (!s.grounded) s.y += s.vy * dt * 0.8;
      }
      const k = Math.hypot(s.x - b.x, s.y - b.y) > LEAP ? 1 : Math.min(1, dt * 18);
      b.x += (s.x - b.x) * k;
      b.y += (s.y - b.y) * k;
      b.vx = s.vx;
      b.vy = s.vy;
      b.grounded = s.grounded;
      if (s.atk) s.atk.t += dt;
      if (s.skill) s.skill.t += dt;
    }
    if ((this.meT -= dt) <= 0) {
      this.meT = EVERY.me;
      if (this.others.size) this.room.send('me', this.host.shot(), undefined, true);
    }
    if (this.role === 'guest') {
      this.ease(dt);
      // Until the foes have come, ask again now and then: the keeper may itself just have been named.
      if (this.askT >= 0 && (this.askT -= dt) <= 0) {
        this.askT = 1;
        this.room.send('foes?', null, this.keeper);
      }
      return;
    }
    if (this.role !== 'keeper') return;
    this.muster();
    if ((this.foesT -= dt) > 0) return;
    this.foesT = EVERY.foes;
    const soft = this.soft;
    const firm = this.firm;
    this.soft = [];
    this.firm = [];
    for (const o of this.company) {
      const list: [string, Packed][] = [];
      for (const f of this.host.foes())
        if ((Math.abs(f.x - o.body.x) < NEAR.x && Math.abs(f.y - o.body.y) < NEAR.y) || this.host.vital?.(f)) list.push([this.metas.get(f)!.id, packFoe(f)]);
      if (list.length || soft.length) this.room.send('f', [list, soft], o.slot, true);
      if (firm.length) this.room.send('ev', firm, o.slot);
    }
  }

  // ── What the others say ────────────────────────────────────────────
  /** One message from another game. Its shape is checked here, so one that cannot be read is dropped (NET-6); what the
   * game itself then does with it is not guarded, so a bug there still shows. */
  private hear(t: string, d: unknown, from: number): void {
    const other = this.others.get(from);
    const fromKeeper = this.role === 'guest' && from === this.keeper;
    switch (t) {
      case 'me': {
        const s = readShot(d);
        if (!other || !s) return;
        const moved = other.shot?.area !== s.area;
        other.shot = s;
        other.quiet = 0;
        if (moved) {
          other.body.x = s.x;
          other.body.y = s.y;
          this.host.changed();
        }
        if (from === 0) this.host.setTime(s.time);
        return;
      }
      case 'info':
        if (!other || !d || typeof d !== 'object') return;
        other.info = { ...other.info, look: (d as PlayerInfo).look, armor: (d as PlayerInfo).armor };
        return this.host.changed();
      case 'at':
        if (this.room.isHost) this.move(from, word(d));
        return;
      case 'book': {
        const b = d as { where?: unknown; keepers?: unknown } | null;
        const pairs = (v: unknown) => Array.isArray(v) && v.every((e) => Array.isArray(e) && e.length === 2);
        if (from === 0 && b && pairs(b.where) && pairs(b.keepers)) this.read(b as { where: [number, string][]; keepers: [string, number][] });
        return;
      }
      case 'foes?': {
        if (this.role !== 'keeper') return;
        this.muster();
        const all = this.host.foes().filter((f) => !f.gone).map((f) => {
          const m = this.metas.get(f)!;
          return [m.id, m.kind, m.x, m.y, packFoe(f)];
        });
        this.room.send('foes', all, from);
        return;
      }
      case 'foes':
        if (!fromKeeper || !Array.isArray(d)) return;
        this.askT = -1;
        this.spare = null;
        this.host.setFoes([]);
        this.metas.clear();
        this.byId.clear();
        return this.born(d);
      case 'born':
        if (fromKeeper && this.askT < 0) this.born(d);
        return;
      case 'gone':
        if (fromKeeper) this.forget(d);
        return;
      case 'f': {
        if (!fromKeeper || !Array.isArray(d)) return;
        const [list, events] = d as unknown[];
        if (Array.isArray(list))
          for (const e of list as unknown[]) {
            if (!Array.isArray(e)) continue;
            const f = this.byId.get(word(e[0]));
            if (f) this.lay(f, this.metas.get(f)!, e[1]);
          }
        const x = this.host.shot().x;
        if (Array.isArray(events))
          for (const e of events as unknown[]) if (Array.isArray(e) && Math.abs(num(e[0]) - x) < EARSHOT) this.host.play(e.slice(1));
        return;
      }
      case 'do':
        if (Array.isArray(d) && other?.shot?.area === this.here) this.host.play(d);
        return;
      case 'ev':
        if (fromKeeper && Array.isArray(d)) for (const e of d as unknown[]) if (Array.isArray(e)) this.host.play(e);
        return;
      case 'hit':
      case 'stag':
      case 'stun': {
        if (this.role !== 'keeper' || !Array.isArray(d)) return;
        const f = this.byId.get(word(d[0]));
        if (!f || f.dead || !other) return;
        this.host.facing(other, () => {
          if (t === 'hit') this.host.strike(f, num(d[1], 0, 60), num(d[2]) < 0 ? -1 : 1);
          else if (t === 'stun') f.stunT = Math.max(f.stunT, num(d[1], 0, 4));
          else if (d[3] === undefined) f.stagger(num(d[1], -1, 1), num(d[2], -600, 600));
          else f.launch(num(d[1], -1, 1), num(d[2], -600, 600), num(d[3], -600, 600));
        });
        return;
      }
      case 'hurt':
        if (Array.isArray(d)) this.host.hurt(num(d[0], 0, 9), num(d[1]));
        return;
      case 'ordeal':
        if (this.role === 'keeper' && Array.isArray(d)) this.host.ordeal(word(d[0]), num(d[1]), num(d[2]), from);
        return;
      case 'flag':
        this.host.flag(word(d));
        return;
    }
  }

  /** A blow the foes dealt by name, not by touch, to another player. */
  hurt(other: Other, dmg: number, fromX: number): void {
    this.room.send('hurt', [dmg, fromX], other.slot);
  }
  /** Asks the keeper to begin something only they can: a cursed stone, the gong, a trial. */
  askOrdeal(id: string, x: number, y: number): void {
    this.room.send('ordeal', [id, x, y], this.keeper);
  }
  flag(key: string): void {
    this.room.send('flag', key);
  }
}

/** Whether a foe's live box touches the wanderer (shared by the keeper and the guests). */
export const touches = (f: Foe, box: Box): boolean => {
  const hit = f.attackBox(box);
  return Boolean(hit && overlap(hit, box));
};
