/**
 * The class skills' effects and icons (T-048, D-039): a 12 × 12 HUD icon per skill, painted here, and the frames of
 * their effects, painted in blows.ts (T-173).
 *
 * Each class keeps its own colours: steel-white and gold, pale teal, orange and red fire, iron with a blue ward.
 * Directional effects face right (the renderer mirrors them). The frames are packed in rows of their own below the Cloakwright's stall, so no other frame moves.
 */
import { bayer, hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { arcFrames, boltFrames, burstFrames, galeFrames, glintFrames, kindleFrames, stunFrames, wardFrames } from './blows.ts';
import { P } from './palette.ts';

/** Pale teal for the Wind (lightest first). */
const TEAL = [hex('#e6fbf5'), hex('#b8ece0'), hex('#8fd6c8'), hex('#4f9e94'), hex('#2f6466')] as const;
/** The Bulwark's ward blue (lightest first). */
const WARD = [hex('#e8f3ff'), hex('#9cc4ec'), hex('#5b8fc9'), hex('#36598a'), hex('#22344f')] as const;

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
