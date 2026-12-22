/** The gallery's two keepsakes, painted on the same grid as the combat sprites. */
import { FLIGHT, GIFT_Y, type Favour } from '../systems/favour.ts';
import { banks, STANDS } from './gallery.ts';

const palette: Record<string, string> = {
  '#': '#130d20', b: '#693624', g: '#cc7733', y: '#ffca55', w: '#fff7cb',
  d: '#720f34', r: '#e1253b', h: '#ff7164', s: '#4e4c6e', v: '#a6d7f0',
  n: '#174164', t: '#13a4b6', a: '#72ffe0',
};
const flask = [
  '.....#####.....',
  '....#ygggb#....',
  '....#bygyb#....',
  '.....#wvs#.....',
  '....#wygyg#....',
  '...#vsdddsb#...',
  '..#wvshrrdsb#..',
  '.#vwvrrrrrdsb#.',
  '.#vwhhrrrddds#.',
  '.#vhhrrrrddds#.',
  '.#ygrrrrdddgy#.',
  '..#ygrrdddgy#..',
  '...#bygygyb#...',
  '....##bgb##....',
  '......###......',
];
const hourglass = [
  '.....#####.....',
  '...##ywwwy##...',
  '..#wyyggggyb#..',
  '...#bvaaavb#...',
  '...#gnattng#...',
  '...#g#van#g#...',
  '...#y#nan#y#...',
  '..#gwg#w#gwg#..',
  '...#g#nan#g#...',
  '...#g#nan#g#...',
  '...#bntatnb#...',
  '...#baawtab#...',
  '..#wyyggggyb#..',
  '...##gyyyg##...',
  '.....#####.....',
];

export function drawGifts(g: CanvasRenderingContext2D, favour: Favour, camX: number, camY: number, reduced: boolean) {
  const { round, sin, cos, PI } = Math;
  for (const gift of favour.gifts) {
    if (gift.taken) continue;
    const age = favour.age - gift.release;
    if (age < -.24 || (reduced && age < FLIGHT)) continue;
    const u = Math.min(1, Math.max(0, age / FLIGHT));
    const start = gift.x - round(camX * STANDS) + 7 * gift.side;
    const top = banks[gift.bank]! - camY - 26;
    const end = gift.target - camX;
    const bottom = GIFT_Y - camY;
    const ruby = gift.kind === 'flask';
    const accent = ruby ? '#ff5b60' : '#53fadb';
    const grid = ruby ? flask : hourglass;
    const t = reduced ? 0 : favour.age;
    const arc = (k: number) => top + k * (bottom - top) - 122 * k * (1 - k);
    g.save();
    const dot = (colour: string, x: number, y: number, w = 1, h = 1) => {
      g.fillStyle = colour;
      g.fillRect(round(x), round(y), w, h);
    };
    if (u < 1) {
      // A broken ribbon of gold, distinct from the champion's attack trails.
      for (let i = 1; i <= 9 && u > i * .023; i++) {
        const k = u - i * .023;
        g.globalAlpha = 1 - i / 10;
        dot(i % 3 ? '#ffdf88' : accent, start + (end - start) * k, arc(k) + sin(i * 2) * 2, 2, 2);
      }
    } else {
      g.globalAlpha = .65;
      dot('#160e20', end - 9, bottom + 9, 19, 2);
      dot(accent, end - 6, bottom + 9, 13);
      if (!reduced) for (let i = 0; i < 6; i++) {
        const phase = (age * .78 + i / 6) % 1;
        g.globalAlpha = sin(PI * phase);
        dot(i % 2 ? '#ffdc89' : accent, end + cos(t * 2 + i * 7) * 11, bottom + 8 - phase * 24, 1, 2);
      }
    }
    const x = round(start + u * (end - start));
    const y = round(arc(u) - (u === 1 && !reduced ? 2 + 2 * sin(t * 4) : 0));
    g.globalAlpha = 1;
    for (let j = 0; j < grid.length; j++) for (let i = 0; i < 15; i++) {
      const c = grid[j]![i]!;
      if (c !== '.') dot(palette[c]!, x + i - 7, y + j - 7);
    }
    const glint = sin(t * 4 + gift.bank);
    if (!reduced && glint > .72) {
      g.globalAlpha = (glint - .72) / .28;
      dot('#fffdda', x - 7, y - 5, 7);
      dot('#fffdda', x - 4, y - 8, 1, 7);
    }
    g.restore();
  }
}
