/**
 * How two games find each other and talk (T-143, the online test).
 *
 * Finding: the code names a mailbox at two free public message brokers (MQTT), open to anyone for trying things out. The
 * host listens at it; a guest leaves one note there saying how to be reached, and gets one back. The notes are locked
 * with a key made from the code. Then the two games connect straight to each other (WebRTC, encrypted), and nothing of
 * the game goes through anyone else. The brokers and Cloudflare's STUN server do see the players' internet addresses, and so do
 * the players each other's. There is no relay, so a strict network (some offices, schools and mobile lines) can fail.
 *
 * On Steam this file is what gets replaced: lobbies for the codes, Steam's relay for the links (Room stays as it is).
 */
import { Room, type Link, type Mode, type PlayerInfo, type Welcome } from './room.ts';

const BROKERS: readonly string[] = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
// Dev builds may be pointed at a server of their own, so a test run needs nobody else's (scripts/online-smoke.ts).
const own = import.meta.env.DEV ? new URLSearchParams(location.search).get('introducer') : null;
const ICE: RTCConfiguration = { iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }] };
/** No I, L, O, 0 or 1: a code is read out loud. */
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
/** A message longer than this goes in pieces (characters). */
const PIECE = 14_000;

function roll(n: number): string {
  return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => LETTERS[b % LETTERS.length]).join('');
}

// ── The mailboxes ──────────────────────────────────────────────────────
const bytes = (text: string) => new TextEncoder().encode(text);
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

/** What a code opens: the host's mailbox, and the key every note is locked with. */
async function unlockCode(code: string): Promise<{ box: string; key: CryptoKey }> {
  const base = await crypto.subtle.importKey('raw', bytes(code), 'PBKDF2', false, ['deriveBits', 'deriveKey']);
  const salted = (salt: string) => ({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: 200_000 });
  const box = await crypto.subtle.deriveBits(salted('tale-of-feiliheim box 1'), base, 128);
  const key = await crypto.subtle.deriveKey(salted('tale-of-feiliheim key 1'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { box: 'feiliheim/' + hex(box), key };
}

interface Note {
  desc: RTCSessionDescriptionInit;
  /** A guest's own mailbox, where the answer goes. */
  back?: string;
}

async function lock(key: CryptoKey, note: Note): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes(JSON.stringify(note))));
  return new Uint8Array([...iv, ...shut]);
}
async function open(key: CryptoKey, raw: Uint8Array<ArrayBuffer>): Promise<Note> {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12)))) as Note;
}

/** As much of MQTT 3.1.1 as a mailbox needs: connect, listen at one topic, post, stay awake. */
const text2 = (t: string) => [t.length >> 8, t.length & 255, ...bytes(t)];
function packet(head: number, body: ArrayLike<number>): Uint8Array<ArrayBuffer> {
  const size: number[] = [];
  let n = body.length;
  do {
    size.push((n % 128) | (n > 127 ? 128 : 0));
    n >>= 7;
  } while (n);
  const out = new Uint8Array(1 + size.length + body.length);
  out.set([head, ...size]);
  out.set(body, 1 + size.length);
  return out;
}

/** Listens at a mailbox on every broker until closed, and posts from there. One broker that works is enough. */
class Mailbox {
  private readonly lines = new Set<WebSocket>();
  /** Every socket dialled, answered or not: closing the mailbox closes them all (NET-5). */
  private readonly all = new Set<WebSocket>();
  private readonly posted: Uint8Array<ArrayBuffer>[] = [];
  private closed = false;

  constructor(box: string, heard: (raw: Uint8Array<ArrayBuffer>) => void, ready: () => void, failed: () => void) {
    let opened = false;
    const up = () => {
      if (opened) return;
      opened = true;
      ready();
    };
    setTimeout(() => {
      if (!opened && !this.closed) {
        this.close();
        failed();
      }
    }, 12_000);
    for (const url of own ? [own] : BROKERS) this.dial(url, box, heard, up);
  }

  private dial(url: string, box: string, heard: (raw: Uint8Array<ArrayBuffer>) => void, up: () => void): void {
    if (this.closed) return;
    const ws = new WebSocket(url, 'mqtt');
    this.all.add(ws);
    ws.binaryType = 'arraybuffer';
    let beat = 0;
    ws.onopen = () => ws.send(packet(0x10, [...text2('MQTT'), 4, 2, 0, 60, ...text2('tof' + roll(16))]));
    ws.onmessage = (e) => {
      if (this.closed) return ws.close();
      const b = new Uint8Array(e.data as ArrayBuffer);
      const kind = b[0]! >> 4;
      if (kind === 2 && b[3] === 0) ws.send(packet(0x82, [0, 1, ...text2(box), 0]));
      else if (kind === 9) {
        this.lines.add(ws);
        beat = window.setInterval(() => ws.send(new Uint8Array([0xc0, 0])), 30_000);
        for (const p of this.posted) ws.send(p);
        up();
      } else if (kind === 3) {
        let at = 1;
        while (b[at]! & 128) at++;
        at++;
        heard(b.slice(at + 2 + ((b[at]! << 8) | b[at + 1]!)));
      }
    };
    ws.onclose = () => {
      window.clearInterval(beat);
      this.lines.delete(ws);
      this.all.delete(ws);
      // A host stays findable for as long as the world is open.
      if (!this.closed) setTimeout(() => this.dial(url, box, heard, up), 5000);
    };
  }

  /** Posts to `box`; a broker that only answers later gets it then. */
  post(box: string, raw: Uint8Array<ArrayBuffer>, keep = false): void {
    const p = packet(0x30, [...text2(box), ...raw]);
    if (keep) this.posted.push(p);
    for (const ws of this.lines) ws.send(p);
  }

  close(): void {
    this.closed = true;
    for (const ws of this.all) ws.close();
  }
}

// ── The link ───────────────────────────────────────────────────────────
/** A link over two data channels: one that keeps order, one that would rather drop a message than wait for it. */
class PeerLink implements Link {
  onText: ((text: string) => void) | null = null;
  onClose: (() => void) | null = null;
  readonly pc = new RTCPeerConnection(ICE);
  private readonly sure: RTCDataChannel;
  private readonly fast: RTCDataChannel;
  private pieces: string[] = [];
  private over = false;
  private grace = 0;

  constructor(ready: (link: PeerLink) => void) {
    this.sure = this.pc.createDataChannel('sure', { negotiated: true, id: 1 });
    this.fast = this.pc.createDataChannel('fast', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 });
    let open = 0;
    for (const ch of [this.sure, this.fast]) {
      ch.onopen = () => ++open === 2 && ready(this);
      ch.onclose = () => this.end();
    }
    this.sure.onmessage = (e) => {
      const text = String(e.data);
      this.pieces.push(text.slice(1));
      if (this.pieces.length > 2000) return this.close();
      if (text[0] === '+') return;
      const whole = this.pieces.join('');
      this.pieces = [];
      this.onText?.(whole);
    };
    this.fast.onmessage = (e) => this.onText?.(String(e.data));
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState;
      window.clearTimeout(this.grace);
      if (s === 'failed' || s === 'closed') this.end();
      // A dropped connection often comes back by itself within seconds.
      else if (s === 'disconnected') this.grace = window.setTimeout(() => this.end(), 8000);
    };
  }

  /** Resolves with every way to reach this game that was found, at most after three seconds. */
  async describe(desc: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    await this.pc.setLocalDescription(desc);
    if (this.pc.iceGatheringState !== 'complete')
      await new Promise<void>((done) => {
        const timer = setTimeout(done, 3000);
        this.pc.addEventListener('icegatheringstatechange', () => {
          if (this.pc.iceGatheringState !== 'complete') return;
          clearTimeout(timer);
          done();
        });
      });
    const d = this.pc.localDescription!;
    // Ways in over TCP never work between two players at home; without them the note stays short enough to post.
    return { type: d.type, sdp: d.sdp.split('\r\n').filter((l) => !(l.startsWith('a=candidate:') && / tcp /i.test(l))).join('\r\n') };
  }

  send(text: string, fast = false): void {
    if (this.over) return;
    try {
      if (fast) {
        // Behind already: this one would only arrive later still.
        if (this.fast.readyState === 'open' && this.fast.bufferedAmount < 120_000) this.fast.send(text);
        return;
      }
      if (this.sure.readyState !== 'open') return;
      for (let i = 0; i < text.length || i === 0; i += PIECE) this.sure.send((i + PIECE < text.length ? '+' : '.') + text.slice(i, i + PIECE));
    } catch {
      this.end();
    }
  }

  close(): void {
    this.end();
  }

  private end(): void {
    if (this.over) return;
    this.over = true;
    window.clearTimeout(this.grace);
    // Closed a moment later, so a last word already sent still gets out.
    setTimeout(() => this.pc.close(), 250);
    this.onClose?.();
  }
}

const OFFLINE = 'Could not reach the service that connects players. Check your internet and try again.';

/** Opens a room and gives it once its code works. */
export async function hostRoom(me: PlayerInfo, mode: Mode = 'story'): Promise<Room> {
  const code = roll(CODE_LENGTH);
  const { box, key } = await unlockCode(code);
  return new Promise((resolve, reject) => {
    const met = new Set<string>();
    /** Links still being made: a world closed meanwhile closes them too (NET-5). */
    const pending = new Set<PeerLink>();
    let shut = false;
    const mail = new Mailbox(
      box,
      (raw) =>
        void (async () => {
          const n = await open(key, raw);
          // The same note comes once from each broker.
          if (n.desc?.type !== 'offer' || typeof n.back !== 'string' || !/^feiliheim\/\w{8,60}$/.test(n.back) || met.has(n.back)) return;
          met.add(n.back);
          if (shut) return;
          const link = new PeerLink((l) => {
            pending.delete(l);
            room.admit(l);
          });
          pending.add(link);
          // The room sets its own when it takes the link.
          link.onClose = () => pending.delete(link);
          await link.pc.setRemoteDescription(n.desc);
          const desc = await link.describe(await link.pc.createAnswer());
          if (shut) return link.close();
          mail.post(n.back, await lock(key, { desc }));
        })().catch(() => undefined),
      () => resolve(room),
      () => reject(new Error(OFFLINE)),
    );
    const room = Room.host(code, me, () => {
      shut = true;
      mail.close();
      for (const link of [...pending]) link.close();
      pending.clear();
    }, mode);
  });
}

/** Joins the room with this code. */
export async function joinRoom(code: string, me: PlayerInfo, guest = ''): Promise<{ room: Room; world: Welcome }> {
  const { box, key } = await unlockCode(code);
  return new Promise((resolve, reject) => {
    const back = 'feiliheim/' + roll(24).toLowerCase();
    let settled = false;
    let timer = 0;
    const finish = (err: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      mail.close();
      if (err) {
        link.close();
        reject(new Error(err));
      }
    };
    const wait = (ms: number, err: string) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => finish(err), ms);
    };
    const link: PeerLink = new PeerLink((l) => {
      finish(null);
      Room.join(code, l, me, undefined, guest).then(resolve, reject);
    });
    const mail: Mailbox = new Mailbox(
      back,
      (raw) =>
        void (async () => {
          const n = await open(key, raw);
          if (n.desc?.type !== 'answer' || link.pc.signalingState !== 'have-local-offer') return;
          wait(20_000, 'You found the world, but your two networks would not connect. Try another network, such as a phone hotspot.');
          await link.pc.setRemoteDescription(n.desc);
        })().catch(() => undefined),
      () =>
        void (async () => {
          const desc = await link.describe(await link.pc.createOffer());
          wait(12_000, 'No world answered to that code. Check it with the host, who must still be in their world.');
          mail.post(box, await lock(key, { desc, back }), true);
        })().catch(() => finish('This computer could not open a connection.')),
      () => finish(OFFLINE),
    );
  });
}
