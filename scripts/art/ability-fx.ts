/**
 * The four new abilities' effects and icons (T-077, D-058; spec §4): Iron Gyre's steel ring (`fx.gyre`, 4 frames of
 * 60 × 30, and `fx.gyreback`, its darker half behind the body for f1–f3, drawn before the wanderer), Lingering
 * Shade's tear and wisps (`fx.shade`, 3 frames of 22 × 26), Kindling Pillar's column of fire (`fx.pillar`, 4 frames
 * of 20 × 56), Warding Bell's dome (`fx.bell`, 3 frames of 40 × 36) and its knell (`fx.knell`, 2 frames of 72 × 16;
 * Ward Riposte's pulse draws it too), the four 12 × 12 ability icons on the class skills' plate (`skill.<id>`) and the
 * slot-2 tab of the tree screen (`tnode.tag.slot2`).
 *
 * The effects are painted in blows.ts (T-173), the icons here. Directional frames face right (the renderer mirrors
 * them); ground effects stand on their bottom row; the bell is symmetric, so it never flips. Each act reads as wind-up,
 * release, freeze and recovery. Lights are added by the light pass at runtime, never painted in.
 *
 * The frames are packed after the skill tree's (T-076) below every other frame, so none moves; they are their own
 * sheet in code with their own count pin (tests/abilities.test.ts), so the other sheets' pins stay as they are.
 */
import { Pixmap, type Color } from '../lib/pixmap.ts';
import { bellFrames, gyreBackFrames, gyreFrames, knellFrames, pillarFrames, shadeFrames } from './blows.ts';
import { P, RAMPS } from './palette.ts';
import { icon } from './skill-fx.ts';
import { tag } from './tree-fx.ts';

const TEAL = RAMPS.wind;
const WARD = RAMPS.bulwark;

// ── Icons ──────────────────────────────────────────────────────────────────
function abilityIcons(): Record<string, Pixmap> {
  return {
    // An upright sword through a closed gold ring: the ring's far arc behind the blade, its near arc in front.
    'iron-gyre': icon((img) => {
      const ring = (front: boolean) => {
        for (let t = 0; t < Math.PI * 2; t += 0.02) {
          const x = Math.round(5 + 4 * Math.cos(t));
          const y = Math.round(6 + 2 * Math.sin(t));
          if (y > 6 !== front || (front && y === 6)) continue;
          img.put(x, y, front ? (x > 6 ? P.par4 : P.gold4) : P.gold3);
        }
      };
      ring(false);
      for (let y = 1; y < 10; y++) img.put(5, y, y === 1 ? P.par4 : P.steel6);
      img.put(5, 10, P.gold2);
      ring(true);
    }),
    // Two teal figures: the shade a step behind and above, you in front.
    'lingering-shade': icon((img) => {
      const fig = (ox: number, oy: number, body: Color, head: Color, rim?: Color) => {
        img.ascii(['.hh.', '.hh.', '....', 'bbbb', 'bbbb', '.bb.', '.bb.', '.bb.'], { h: head, b: body }, ox, oy);
        if (rim) for (const y of [3, 4]) img.put(ox + 3, oy + y, rim);
      };
      fig(5, 1, TEAL[3], TEAL[2], TEAL[2]);
      fig(2, 2, TEAL[1], TEAL[0]);
    }),
    // A pillar of flame: uneven tongues at the top, a white-hot heart lower down, a flared foot.
    'kindling-pillar': icon((img) => {
      const rows = ['....3.....', '...34...3.', '...44..43.', '..345543..', '..345543..', '.34566543.', '.34566543.', '.34566543.', '.34566543.', '3345555433'];
      img.ascii(rows, { '3': P.fire3, '4': P.fire4, '5': P.fire5, '6': P.fire6 }, 1, 1);
    }),
    // A bell on a shield: its crown, body and lip clear of the shield's rim, its clapper below.
    'warding-bell': icon((img) => {
      const rows = ['wwwwwwwwww', 'wbbbbbbbbw', 'wbbbSSbbbw', 'wbbsSSsbbw', 'wbbsSSsbbw', 'wbbsSSsbbw', 'wbssssssbw', '.wbbccbbw.', '..wbbbbw..', '...wwww...'];
      img.ascii(rows, { w: P.steel5, b: WARD[3], s: WARD[1], S: WARD[0], c: WARD[2] }, 1, 1);
    }),
  };
}

/** Every frame, named as the game looks them up. */
export function abilityFxSprites(): Array<{ name: string; img: Pixmap }> {
  const out: Array<{ name: string; img: Pixmap }> = [];
  const add = (prefix: string, frames: Pixmap[]) => frames.forEach((img, i) => out.push({ name: `${prefix}.${i}`, img }));
  add('fx.gyre', gyreFrames());
  add('fx.shade', shadeFrames());
  add('fx.pillar', pillarFrames());
  add('fx.bell', bellFrames());
  add('fx.knell', knellFrames());
  for (const [id, img] of Object.entries(abilityIcons())) out.push({ name: `skill.${id}`, img });
  out.push({ name: 'tnode.tag.slot2', img: tag('2', P.gold4) });
  // The gyre's half behind the body (f1–f3), last so the frames above keep their places.
  gyreBackFrames().forEach((img, i) => out.push({ name: `fx.gyreback.${i + 1}`, img }));
  return out;
}
