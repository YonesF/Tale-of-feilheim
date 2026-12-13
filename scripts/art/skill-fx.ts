/**
 * The class skills' effects and icons (T-048, D-039), painted from code like every other sprite: the Rising Arc's
 * crescent, the phantom's wind cut, the ember bolt and its burst, the Shield Bash's ward, stun stars and a 12 × 12 HUD
 * icon per skill.
 *
 * Each class keeps its own colours: steel-white and gold, pale teal, orange and red fire, iron with a blue ward. Edges
 * fade with the 4 × 4 Bayer dither the rest of the art uses, and directional effects face right (the renderer mirrors
 * them). The frames are packed in rows of their own below the Cloakwright's stall, so no other frame moves.
 */
import { bayer, hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { P } from './palette.ts';

/** Pale teal for the Wind (lightest first). */
const TEAL = [hex('#e6fbf5'), hex('#b8ece0'), hex('#8fd6c8'), hex('#4f9e94'), hex('#2f6466')] as const;
/** The Bulwark's ward blue (lightest first). */
const WARD = [hex('#e8f3ff'), hex('#9cc4ec'), hex('#5b8fc9'), hex('#36598a'), hex('#22344f')] as const;

/** The Rising Arc's crescent is drawn from the wanderer's shoulder: this many px in from the frame's left and down from its top. */
export const ARC_PIVOT = { x: 8, y: 40 } as const;
export const ARC_W = 44;
export const ARC_H = 56;

/**
 * One frame of the crescent: the band between `outer` and `outer - thickness`, swept from angle a0 to a1 (radians from
 * straight ahead, negative is up). `tail` fades the trailing end with the dither; `fade` thins the whole frame.
 */
function crescent(a0: number, a1: number, thick: number, tail: number, fade: number): Pixmap {
  const img = new Pixmap(ARC_W, ARC_H);
  const outer = 34;
  for (let y = 0; y < ARC_H; y++)
    for (let x = 0; x < ARC_W; x++) {
      const dx = x - ARC_PIVOT.x;
      const dy = y - ARC_PIVOT.y;
      const a = Math.atan2(dy, dx);
      if (a < a0 || a > a1) continue;
      const r = Math.hypot(dx, dy);
      // Swept from below upwards: t is 0 where the sweep began (in front, low) and 1 at its leading edge (overhead).
      const t = (a1 - a) / (a1 - a0);
      // Thickest just behind the leading edge, tapering to a point at both ends.
      const th = Math.max(1.5, Math.pow(Math.sin(Math.PI * (0.06 + t * 0.9)), 0.6) * thick);
      const inner = outer - th;
      if (r > outer || r < inner) continue;
      if (fade > 0 && bayer(x, y) < fade) continue;
      // The trailing part of the sweep dissolves; the rest is solid.
      if (tail > 0 && t < tail && bayer(x, y) < 1 - t / tail) continue;
      const k = (r - inner) / th;
      const c: Color = k > 0.8 || r > outer - 1.2 ? P.par4 : k > 0.55 ? P.steel6 : k > 0.28 ? P.gold4 : P.gold3;
      img.put(x, y, c);
    }
  return img;
}

function arcFrames(): Pixmap[] {
  return [crescent(-0.35, 0.42, 9, 0, 0), crescent(-1.75, 0.42, 12, 0.3, 0), crescent(-1.85, -0.2, 9, 0.55, 0.2), crescent(-1.9, -0.9, 6, 0.8, 0.55)];
}

/** A four-point glint on the blade while the arc winds up. */
function glintFrames(): Pixmap[] {
  return [0, 1].map((f) => {
    const img = new Pixmap(7, 7);
    const len = f ? 3 : 2;
    for (let i = -len; i <= len; i++) {
      const c = Math.abs(i) <= 1 ? P.par4 : P.gold4;
      img.put(3 + i, 3, c);
      img.put(3, 3 + i, c);
    }
    if (f) {
      img.put(2, 2, P.gold3);
      img.put(4, 4, P.gold3);
      img.put(4, 2, P.gold3);
      img.put(2, 4, P.gold3);
    }
    return img;
  });
}

/** A 16 px link of the phantom's wind cut, seamless when tiled side by side. */
function galeFrames(): Pixmap[] {
  return [0, 1, 2].map((f) => {
    const img = new Pixmap(16, 14);
    for (let x = 0; x < 16; x++) {
      const w1 = Math.sin((x / 16) * Math.PI * 2);
      const w2 = Math.sin((x / 16) * Math.PI * 4 + 1);
      const mid = 7 + Math.round(w1 * (f === 0 ? 1 : 2));
      // The bright cut itself.
      const half = f === 0 ? 1 : f === 1 ? 1 : 0;
      for (let dy = -half; dy <= half; dy++) {
        if (f === 2 && bayer(x, mid + dy) < 0.5) continue;
        img.put(x, mid + dy, dy === 0 ? TEAL[0] : TEAL[1]);
      }
      // Wisps curling off above and below.
      const up = mid - 3 - Math.round((w2 + 1) * (f + 1));
      const dn = mid + 3 + Math.round((1 - w2) * (f + 1));
      if (up >= 0 && bayer(x, up) > 0.3 + f * 0.2) img.put(x, up, f === 0 ? TEAL[2] : TEAL[3]);
      if (dn < 14 && bayer(x + 2, dn) > 0.3 + f * 0.2) img.put(x, dn, f === 0 ? TEAL[2] : TEAL[3]);
      if (f < 2 && bayer(x, mid - 2) > 0.55) img.put(x, mid - 2, TEAL[2]);
      if (f < 2 && bayer(x + 1, mid + 2) > 0.55) img.put(x, mid + 2, TEAL[2]);
    }
    return img;
  });
}

/** The ember bolt in flight, facing right: a white-hot head and a flickering tail. */
function boltFrames(): Pixmap[] {
  return [0, 1].map((f) => {
    const img = new Pixmap(16, 8);
    const hx = 11.5;
    const hy = 3.5;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - hx, y - hy);
        if (d <= 1.6) img.put(x, y, P.fire6);
        else if (d <= 2.6) img.put(x, y, P.fire5);
        else if (d <= 3.6) img.put(x, y, P.fire4);
        else if (x < hx) {
          // The tail narrows and breaks up behind the head.
          const along = (hx - x) / hx;
          const spread = 3.2 * (1 - along) + (f ? 0.6 : 0);
          if (Math.abs(y - hy + (f ? Math.sin(x) * 0.6 : 0)) > spread) continue;
          if (bayer(x + f, y) < along * 0.9) continue;
          img.put(x, y, along < 0.35 ? P.fire3 : along < 0.65 ? P.fire2 : P.fire1);
        }
      }
    return img;
  });
}

/** The bolt's burst: a white flash, a ball of flame, a breaking ring, then smoke. */
function burstFrames(): Pixmap[] {
  return [0, 1, 2, 3].map((f) => {
    const img = new Pixmap(24, 24);
    for (let y = 0; y < 24; y++)
      for (let x = 0; x < 24; x++) {
        const d = Math.hypot(x - 11.5, y - 11.5);
        if (f === 0) {
          if (d <= 3) img.put(x, y, P.fire6);
          else if (d <= 5) img.put(x, y, P.fire5);
          else if (d <= 6 && bayer(x, y) > 0.4) img.put(x, y, P.fire4);
        } else if (f === 1) {
          if (d <= 4) img.put(x, y, P.fire5);
          else if (d <= 7) img.put(x, y, P.fire4);
          else if (d <= 9) img.put(x, y, bayer(x, y) > 0.3 ? P.fire3 : P.fire2);
        } else if (f === 2) {
          if (d >= 7 && d <= 10.5 && bayer(x, y) > 0.35) img.put(x, y, d < 9 ? P.fire3 : P.fire2);
          else if (d < 5 && bayer(x, y) > 0.6) img.put(x, y, P.fire4);
        } else if (d >= 8.5 && d <= 11.5 && bayer(x + 1, y) > 0.7) img.put(x, y, d < 10 ? P.fire1 : P.par0);
      }
    return img;
  });
}

/** The flame gathering in the hand before the bolt leaves. */
function kindleFrames(): Pixmap[] {
  return [0, 1].map((f) => {
    const img = new Pixmap(6, 8);
    const rows = f ? ['..4...', '.443..', '.4554.', '455543', '456654', '.4554.', '..44..', '......'] : ['......', '...4..', '..44..', '.4554.', '456654', '455654', '.4554.', '..44..'];
    const pal: Record<string, Color> = { '3': P.fire2, '4': P.fire3, '5': P.fire5, '6': P.fire6 };
    rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && img.put(x, y, pal[ch])));
    return img;
  });
}

/** The Shield Bash's ward, facing right: a curved pane of blue light in front of the guard; the last frame flares. */
function wardFrames(): Pixmap[] {
  return [0, 1, 2].map((f) => {
    const img = new Pixmap(10, 28);
    for (let y = 0; y < 28; y++) {
      const v = (y - 13.5) / 13.5;
      const bow = 2 + Math.round(5 * (1 - v * v));
      for (let x = bow - 2; x <= bow; x++) {
        if (x < 0 || x > 9) continue;
        const edge = x === bow;
        if (f < 2 && !edge && bayer(x + f * 2, y + f) < 0.35) continue;
        const c = f === 2 ? (edge ? WARD[0] : WARD[1]) : edge ? WARD[1] : x === bow - 1 ? WARD[2] : WARD[3];
        img.put(x, y, c);
      }
      // Iron rivets catch the light at the top, middle and bottom of the guard.
      if (f < 2 && (y === 3 || y === 13 || y === 24)) img.put(bow - 1, y, P.steel5);
    }
    return img;
  });
}

/** Stars circling a stunned foe's head: three five-pixel stars that trade places. */
function stunFrames(): Pixmap[] {
  const star = (img: Pixmap, x: number, y: number, bright: boolean) => {
    const core = bright ? P.par4 : P.gold4;
    img.put(x, y, core);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) img.put(x + dx, y + dy, P.gold4);
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) img.put(x + dx, y + dy, P.gold2);
  };
  return [0, 1].map((f) => {
    const img = new Pixmap(19, 7);
    if (f === 0) {
      star(img, 3, 3, true);
      star(img, 15, 3, false);
      img.put(9, 1, P.gold3);
    } else {
      star(img, 9, 3, true);
      img.put(2, 4, P.gold3);
      img.put(16, 2, P.gold3);
    }
    return img;
  });
}

/** A 12 × 12 HUD icon on a dark plate with a gold rim, so it reads over any sky (the new abilities' icons use it too, T-077). */
export function icon(paint: (img: Pixmap) => void): Pixmap {
  const img = new Pixmap(12, 12);
  img.rect(1, 1, 10, 10, P.st1);
  img.hline(1, 10, 0, P.gold1);
  img.hline(1, 10, 11, P.gold1);
  img.vline(0, 1, 10, P.gold1);
  img.vline(11, 1, 10, P.gold1);
  paint(img);
  return img;
}

function skillIcons(): Record<string, Pixmap> {
  return {
    'rising-arc': icon((img) => {
      // A crescent sweeping up from the lower left, white at its edge.
      for (let y = 1; y < 11; y++)
        for (let x = 1; x < 11; x++) {
          const d = Math.hypot(x - 2.5, y - 9.5);
          const a = Math.atan2(y - 9.5, x - 2.5);
          if (a > 0.1 || a < -1.75) continue;
          if (d >= 4.6 && d <= 7.6) img.put(x, y, d > 6.7 ? P.par4 : d > 5.6 ? P.gold4 : P.gold3);
        }
    }),
    'phantom-step': icon((img) => {
      for (const [ox, c] of [[2, TEAL[3]], [5, TEAL[2]], [8, TEAL[0]]] as const) {
        img.put(ox, 3, c);
        img.put(ox + 1, 4, c);
        img.put(ox + 2, 5, c);
        img.put(ox + 2, 6, c);
        img.put(ox + 1, 7, c);
        img.put(ox, 8, c);
      }
    }),
    'ember-bolt': icon((img) => {
      for (let y = 2; y < 10; y++)
        for (let x = 2; x < 10; x++) {
          const d = Math.hypot(x - 6.5, y - 5.5);
          if (d <= 1.2) img.put(x, y, P.fire6);
          else if (d <= 2.2) img.put(x, y, P.fire5);
          else if (d <= 3.2) img.put(x, y, P.fire3);
          else if (x < 6 && Math.abs(y - 5.5) < 2 && bayer(x, y) > 0.4) img.put(x, y, P.fire2);
        }
    }),
    'shield-bash': icon((img) => {
      const rows = ['.wwwwww.', 'wbbbbbbw', 'wbBBBBbw', 'wbBssBbw', 'wbBssBbw', '.wbBBbw.', '..wbbw..', '...ww...'];
      const pal: Record<string, Color> = { w: P.steel5, b: WARD[3], B: WARD[2], s: WARD[0] };
      rows.forEach((row, y) => [...row].forEach((ch, x) => ch !== '.' && img.put(2 + x, 2 + y, pal[ch])));
    }),
  };
}

/** Every frame, named as the game looks them up. */
export function skillFxSprites(): Array<{ name: string; img: Pixmap }> {
  const out: Array<{ name: string; img: Pixmap }> = [];
  const add = (prefix: string, frames: Pixmap[]) => frames.forEach((img, i) => out.push({ name: `${prefix}.${i}`, img }));
  add('fx.arc', arcFrames());
  add('fx.glint', glintFrames());
  add('fx.gale', galeFrames());
  add('fx.bolt', boltFrames());
  add('fx.burst', burstFrames());
  add('fx.kindle', kindleFrames());
  add('fx.ward', wardFrames());
  add('fx.stun', stunFrames());
  for (const [id, img] of Object.entries(skillIcons())) out.push({ name: `skill.${id}`, img });
  return out;
}
