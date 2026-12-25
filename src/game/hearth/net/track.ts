/**
 * Where something of a friend's is (T-180). What they send arrives a dozen times a second, unevenly, and now and then not
 * at all; what one sees moves in every picture. So everything of theirs is shown a tenth of a second late, walking from one
 * thing heard to the next, and goes on a little by itself where the next is missing. Pure: tests/hearth-net.test.ts.
 */

/** So many milliseconds behind a friend is shown. */
export const LATE = 110;
/** So long, in milliseconds, a thing goes on as it was going when nothing more is heard. */
const GOES_ON = 90;
/** Further than this, in px, between two things heard nobody walks: they stand there at once. */
const LEAP = 96;

/** One friend's clock against ours. What came fastest says how far apart the two are. */
export class Clock {
  private off: number | null = null;
  /** The same, as it is used: when a quicker word shows it to be less, one glides there instead of jumping. */
  private used = 0;
  private at = 0;
  /** Heard now (`ours`, in ms) what was sent at `theirs`. */
  heard(theirs: number, ours: number): void {
    const d = ours - theirs;
    // Slowly back up again, or a clock that runs a little slow would be believed for ever.
    if (this.off === null || d < this.off || d > this.off + 4000) this.off = d; else this.off += (d - this.off) * 0.004;
  }
  /** Which moment of theirs is shown now. */
  shown(ours: number): number {
    const d = (this.off ?? 0) - this.used;
    if (Math.abs(d) > 250) this.used += d; else this.used += d * Math.min(1, Math.max(0, ours - this.at) / 300);
    this.at = ours;
    return ours - this.used - LATE;
  }
}
export class Track {
  x = 0;
  y = 0;
  private readonly q: { t: number; x: number; y: number }[] = [];
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  push(t: number, x: number, y: number): void {
    const { q } = this;
    const last = q[q.length - 1];
    // Out of order: too late to be of use.
    if (last && t <= last.t) return;
    if (last && Math.hypot(x - last.x, y - last.y) > LEAP) q.length = 0;
    // After a silence one starts from where one was seen, or the first step would be a jump.
    else if (last && t - last.t > 400) { q.length = 0; q.push({ t: t - 70, x: last.x, y: last.y }); }
    q.push({ t, x, y });
    if (q.length > 24) q.shift();
  }
  /** Moves to where it was at their moment `t`. */
  go(t: number): void {
    const { q } = this;
    while (q.length > 2 && q[1]!.t <= t) q.shift();
    const a = q[0];
    if (!a) return;
    const b = q[1];
    if (!b || t <= a.t) { this.x = a.x; this.y = a.y; return; }
    const k = Math.min(b.t + GOES_ON, t) - a.t;
    const s = k / (b.t - a.t);
    this.x = a.x + (b.x - a.x) * s;
    this.y = a.y + (b.y - a.y) * s;
  }
  /** Stands somewhere at once. */
  put(x: number, y: number): void { this.q.length = 0; this.x = x; this.y = y; }
}
