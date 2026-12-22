/**
 * A room of up to four (T-143, the online test). The host is slot 0 and every guest is linked to the host alone, who
 * passes on what is meant for the others. Who sent a message is stamped by the host from the link it came in on, so a
 * guest can only speak as itself. Knows nothing of WebRTC or the game: tests/net.test.ts joins rooms with plain objects.
 */

/** One connection, whatever carries it. `fast` may be lost or late; the rest arrives whole and in order. */
export interface Link {
  send(text: string, fast?: boolean): void;
  close(): void;
  onText: ((text: string) => void) | null;
  onClose: (() => void) | null;
}

export const MAX_PLAYERS = 4;
/** Raised whenever two builds could no longer understand each other. */
export const PROTOCOL = 1;

/** Who someone is. `look` and `armor` are checked by the game before it draws them. */
export interface PlayerInfo {
  name: string;
  look: unknown;
  armor: unknown;
}

/** What a guest is told of the host's world on arriving. */
export interface Welcome {
  progress: unknown;
  world: unknown;
}

interface Packet {
  t: string;
  d?: unknown;
  /** Sender's slot, and the one it is for (left out: everyone else). */
  s?: number;
  to?: number;
}

export type Handler = (type: string, data: unknown, from: number) => void;

const clean = (v: unknown): PlayerInfo => {
  const i = (v && typeof v === 'object' ? v : {}) as Partial<PlayerInfo>;
  const name = typeof i.name === 'string' ? i.name.replace(/[^\p{L}\p{N} .'’-]/gu, '').trim().slice(0, 18) : '';
  return { name: name || 'Wanderer', look: i.look ?? null, armor: i.armor ?? null };
};

function parse(text: string): Packet | null {
  try {
    const p = JSON.parse(text) as Packet;
    return p && typeof p === 'object' && typeof p.t === 'string' ? p : null;
  } catch {
    return null;
  }
}

export class Room {
  readonly code: string;
  readonly slot: number;
  /** Everyone here by slot, yourself included. */
  readonly players = new Map<number, PlayerInfo>();
  onMessage: Handler | null = null;
  onJoin: ((slot: number, info: PlayerInfo) => void) | null = null;
  onLeave: ((slot: number, info: PlayerInfo) => void) | null = null;
  /** The room is over: the host has gone, or the link to them has. */
  onEnd: (() => void) | null = null;
  /** The host's world as it is now, asked for each time someone arrives. */
  welcome: (() => Welcome) | null = null;
  private readonly links = new Map<number, Link>();
  /** Host: connections that have not said hello yet. Closed with the room all the same (NET-5). */
  private readonly strangers = new Set<Link>();
  private closed = false;
  /** Messages that came before the game was ready to hear them. */
  private early: [string, unknown, number][] = [];
  private shut: (() => void) | null = null;

  private constructor(code: string, slot: number) {
    this.code = code;
    this.slot = slot;
  }

  get isHost(): boolean {
    return this.slot === 0;
  }

  static host(code: string, me: PlayerInfo, shut?: () => void): Room {
    const room = new Room(code, 0);
    room.players.set(0, clean(me));
    room.shut = shut ?? null;
    return room;
  }

  /** Host: a new connection. It is nobody until it has said hello. */
  admit(link: Link): void {
    if (this.closed) return link.close();
    let slot = -1;
    this.strangers.add(link);
    link.onText = (text) => {
      const p = parse(text);
      if (!p || this.closed) return;
      if (slot < 0) {
        if (p.t !== 'hello') return link.close();
        const { v, me } = (p.d ?? {}) as { v?: number; me?: unknown };
        const refuse = (why: string) => {
          link.send(JSON.stringify({ t: 'no', d: why }));
          setTimeout(() => link.close(), 300);
        };
        if (v !== PROTOCOL) return refuse('You and the host have different versions of the game.');
        const free = [1, 2, 3].find((s) => !this.links.has(s));
        if (free === undefined) return refuse('That world is full: four are already in it.');
        if (!this.welcome) return refuse('The host is still entering the world. Try again in a moment.');
        slot = free;
        this.strangers.delete(link);
        const info = clean(me);
        // Two of the same name could not be told apart.
        const taken = new Set([...this.players.values()].map((q) => q.name));
        for (let n = 2, base = info.name; taken.has(info.name); n++) info.name = `${base} ${n}`;
        this.players.set(slot, info);
        this.links.set(slot, link);
        link.send(JSON.stringify({ t: 'welcome', d: { slot, players: [...this.players], world: this.welcome() } }));
        this.pass({ t: 'joined', d: { slot, info }, s: 0 }, slot);
        this.onJoin?.(slot, info);
        return;
      }
      // A link already let go of (or whose slot is someone else's now) speaks for nobody.
      if (this.links.get(slot) !== link) return;
      if (['welcome', 'joined', 'left', 'no'].includes(p.t)) return;
      p.s = slot;
      // Kept for whoever comes next, who is told everyone's look in the welcome (NET-7).
      if (p.t === 'info') this.players.set(slot, { ...clean(p.d), name: this.players.get(slot)!.name });
      if (p.to === undefined) {
        this.pass(p, slot, p.t === 'me' || p.t === 'f');
        this.hear(p);
      } else if (p.to === 0) this.hear(p);
      else this.links.get(p.to)?.send(JSON.stringify(p), p.t === 'me' || p.t === 'f');
    };
    link.onClose = () => {
      this.strangers.delete(link);
      if (slot < 0 || this.links.get(slot) !== link) return;
      const info = this.players.get(slot)!;
      this.links.delete(slot);
      this.players.delete(slot);
      this.pass({ t: 'left', d: slot, s: 0 });
      this.onLeave?.(slot, info);
    };
  }

  /** Guest: says hello over `link` and waits to be let in. */
  static join(code: string, link: Link, me: PlayerInfo, waitMs = 12_000): Promise<{ room: Room; world: Welcome }> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        link.close();
        reject(new Error('The host did not answer.'));
      }, waitMs);
      const stop = (why: string) => {
        clearTimeout(timer);
        link.close();
        reject(new Error(why));
      };
      link.onClose = () => stop('The connection closed before you were let in.');
      link.onText = (text) => {
        const p = parse(text);
        if (p?.t === 'no') return stop(String(p.d));
        if (p?.t !== 'welcome') return;
        const d = p.d as { slot?: unknown; players?: unknown; world?: Welcome } | null;
        const slot = d?.slot;
        const isSlot = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < MAX_PLAYERS;
        // A welcome this game cannot read ends the join with a reason, not a wait that never ends (NET-6).
        if (!d || !isSlot(slot) || slot === 0 || !Array.isArray(d.players) || !d.players.every((e) => Array.isArray(e) && isSlot(e[0])))
          return stop('The host sent something this game could not read. You may have different versions of the game.');
        clearTimeout(timer);
        const room = new Room(code, slot);
        for (const [s, info] of d.players as [number, unknown][]) room.players.set(s, clean(info));
        room.follow(link);
        resolve({ room, world: d.world ?? { progress: null, world: null } });
      };
      link.send(JSON.stringify({ t: 'hello', d: { v: PROTOCOL, me } }));
    });
  }

  private follow(link: Link): void {
    this.links.set(0, link);
    link.onText = (text) => {
      const p = parse(text);
      if (!p || this.closed) return;
      if (p.t === 'joined') {
        const { slot, info } = (p.d ?? {}) as { slot?: unknown; info?: unknown };
        if (!Number.isInteger(slot) || (slot as number) < 1 || (slot as number) >= MAX_PLAYERS) return;
        const who = clean(info);
        this.players.set(slot as number, who);
        this.onJoin?.(slot as number, who);
      } else if (p.t === 'left') {
        const slot = p.d as number;
        const who = this.players.get(slot);
        this.players.delete(slot);
        if (who) this.onLeave?.(slot, who);
      } else this.hear(p);
    };
    link.onClose = () => {
      if (this.closed) return;
      this.closed = true;
      this.onEnd?.();
    };
  }

  private hear(p: Packet): void {
    const from = p.s ?? 0;
    if (this.onMessage) this.onMessage(p.t, p.d, from);
    else if (this.early.length < 400) this.early.push([p.t, p.d, from]);
  }

  /** The game is ready: from now on it hears everything, and first what it missed. */
  listen(handler: Handler): void {
    this.onMessage = handler;
    const missed = this.early;
    this.early = [];
    for (const [t, d, from] of missed) handler(t, d, from);
  }

  private pass(p: Packet, except = -1, fast = false): void {
    const text = JSON.stringify(p);
    for (const [slot, link] of this.links) if (slot !== except) link.send(text, fast);
  }

  /** Sends to `to`, or to everyone else. */
  send(t: string, d: unknown, to?: number, fast = false): void {
    if (this.closed || to === this.slot) return;
    if (!this.isHost) this.links.get(0)?.send(JSON.stringify(to === undefined ? { t, d } : { t, d, to }), fast);
    else if (to === undefined) this.pass({ t, d, s: 0 }, -1, fast);
    else this.links.get(to)?.send(JSON.stringify({ t, d, s: 0 }), fast);
  }

  /** Who you are has changed (a new cape, other armour). */
  rename(info: PlayerInfo): void {
    this.players.set(this.slot, clean(info));
    this.send('info', info);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const link of [...this.links.values(), ...this.strangers]) link.close();
    this.links.clear();
    this.strangers.clear();
    this.shut?.();
  }
}
