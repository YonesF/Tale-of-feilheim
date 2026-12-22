/** One ovation per bout. No save writes, combat RNG or delayed callbacks. */
import { COLOSSEUM as C } from '../data/colosseum.ts';

export type GiftKind = 'flask' | 'hourglass';
export interface Seat { seat: number; bank: number; x: number }
export interface Gift extends Seat {
  kind: GiftKind;
  target: number;
  side: number;
  release: number;
  taken: boolean;
}
export const GIFT_Y = C.floor * 16 - 10;
export const FLIGHT = .72;
const MAX = 100;
const CHAIN_WINDOW = 1.15;
const MIN_INTERVAL = .28;

export class Favour {
  points = 0;
  notice = '';
  gifts: Gift[] = [];
  age = 0;
  private messageTime = 0;
  private gap = Infinity;
  private chain = 0;
  private dodged = false;
  private fraction?: number;
  private life = 0;
  private escapeWindow = 0;

  get full() { return this.points >= MAX; }

  private say(text: string, seconds: number) {
    this.notice = text;
    this.messageTime = seconds;
  }

  private earn(label: string, amount: number) {
    if (this.full) return;
    const gain = Math.min(MAX - this.points, amount);
    this.points += gain;
    this.say(label + ' +' + gain, .95);
  }

  /** Only a live damage attempt intercepted by a dash reaches this hook. */
  dodge(hp: number) {
    if (this.dodged || hp <= 0) return;
    this.dodged = true;
    if (hp === 1) {
      this.escapeWindow = 0;
      this.earn('Narrow escape', 36);
    }
    else this.earn('Perfect dodge', 24);
  }

  watch(dt: number, hp: number, fraction: number, shield: number) {
    if (shield <= 0) this.dodged = false;
    this.messageTime -= dt;
    if (this.messageTime <= 0) this.notice = '';
    if (this.gifts.length) this.age += dt;
    this.gap += dt;
    const hurt = hp < this.life;
    const hit = this.fraction !== undefined && fraction < this.fraction;
    // Surviving on one heart is a chance to turn the fight, not a prize for taking a hit.
    if (hp !== 1) this.escapeWindow = 0;
    else if (hurt) this.escapeWindow = 2.5;
    else this.escapeWindow -= dt;
    this.life = hp;
    this.fraction = fraction;
    if (hurt || this.gap > CHAIN_WINDOW) this.chain = 0;
    // Treat a spray of hits as one blow. Taking damage alone earns nothing.
    if (hurt || !hit || this.gap < MIN_INTERVAL || hp <= 0 || fraction <= 0) return;
    this.gap = 0;
    this.chain++;
    if (this.escapeWindow > 0) {
      this.escapeWindow = 0;
      this.earn('Last stand', 20);
    } else if (this.chain >= 3) this.earn('Onslaught', 13);
    else if (this.chain === 2) this.earn('Combo', 9);
    else this.earn('Strike', 5);
  }

  /** Two different spectators send gifts to opposite sides of the fighter. */
  offer(seats: Seat[], player: number, cameraOffset: number) {
    if (!this.full || this.gifts.length || seats.length < 2) return false;
    const first = seats[0]!;
    const second = seats.find(s => Math.abs(s.x - first.x) > 100) ?? seats[1]!;
    const center = Math.max((C.ring[0] + 1) * 16 + 50, Math.min(C.ring[1] * 16 - 50, player));
    const left = first.x < second.x ? first : second;
    const right = left === first ? second : first;
    for (const [i, source] of [left, right].entries()) {
      const target = Math.round(center + (i ? 36 : -36));
      this.gifts.push({ ...source, target, side: target < source.x + cameraOffset ? -1 : 1,
        kind: i ? 'hourglass' : 'flask', release: .32 + i * .38, taken: false });
    }
    this.say('Gifts incoming!', 1.5);
    return true;
  }

  collect(x: number, feet: number, celebrate: (kind: GiftKind) => void) {
    for (const gift of this.gifts) {
      if (gift.taken || this.age < gift.release + FLIGHT || Math.abs(gift.target - x) > 16 ||
          Math.abs(feet - GIFT_Y) > 18) continue;
      gift.taken = true;
      celebrate(gift.kind);
      this.say(gift.kind === 'flask' ? 'Ruby trophy' : 'Azure trophy', 1.3);
    }
  }
}
