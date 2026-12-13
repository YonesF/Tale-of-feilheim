/**
 * The skill tree's art for step B (T-076, D-058, spec §4 and §6): the Burn flame shown over a burning foe
 * (`fx.burn`, 2 frames of 7 × 9), the twelve node glyphs (a stat gem, a notable star and a keystone for each of the
 * four branch ramps, 12 × 12, `tnode.<branch>.<kind>`), the four hybrid keystones composited from two keystone halves
 * (`tnode.hybrid.<id>`) and the lock (`tnode.lock`, 7 × 8) that marks a locked node without relying on colour; then
 * the sealed tablet (`tnode.soon`, 12 × 12) of a node not built yet, and two bitmap tags lettered in a 3 × 5 pixel
 * hand so they stay crisp where the font would blur: the pending node's NEW plate (`tnode.tag.new`, 18 × 9) and the
 * slotted root's "1" tab (`tnode.tag.slot`, 7 × 9) (the T-076 review).
 *
 * Painted by pixelfx's principles (D-039, docs/production/ART_DIRECTION.md): short ramps with a white-hot core, soft
 * edges only through the 4 × 4 Bayer dither, `put` and no blended smears. Shape tells the kind and the ramp the
 * branch, so the glyphs read in greyscale too. The frames are packed below the level-up's rows, so no frame above
 * moves, and they are their own sheet in code with their own count pin (tests/tree.test.ts).
 */
import { bayer, Pixmap, type Color } from '../lib/pixmap.ts';
import { P, RAMPS } from './palette.ts';

type Ramp = readonly Color[];
type Branch = keyof typeof RAMPS;

/** Burn: a fire6 base, a fire5 and fire4 tongue and a dithered fire2 tip; frame 1 leans its tip to the right. */
const BURN = [
  ['...2...', '..2.2..', '..424..', '.45542.', '.45654.', '4566654', '4566654', '.46664.', '..444..'],
  ['....2..', '...2.2.', '...424.', '..4554.', '.45654.', '4566654', '4566654', '.46664.', '..444..'],
] as const;

function burnFrames(): Pixmap[] {
  const pal: Record<string, Color> = { '2': P.fire2, '4': P.fire4, '5': P.fire5, '6': P.fire6 };
  return BURN.map((rows) => {
    const img = new Pixmap(7, 9);
    img.ascii(rows, pal);
    return img;
  });
}

/** Stat: a cut gem (a rhombus) with a light facet up-left and a dark one down-right. */
function statGlyph(r: Ramp): Pixmap {
  const img = new Pixmap(12, 12);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      const d = Math.abs(x - 5.5) + Math.abs(y - 5.5);
      if (d > 5.6) continue;
      let c: Color;
      if (d > 4.6) c = r[4];
      else if (Math.abs(x - 5.5) + Math.abs(y - 5.5) < 1.2) c = r[0];
      else if (x < 6 && y < 6) c = r[1];
      else if (x >= 6 && y >= 6) c = r[3];
      else c = r[2];
      img.put(x, y, c);
    }
  return img;
}

/** Notable: a four-point star inside a ring, its centre white-hot. */
function notableGlyph(r: Ramp): Pixmap {
  const img = new Pixmap(12, 12);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      const dx = x - 5.5;
      const dy = y - 5.5;
      const d = Math.hypot(dx, dy);
      if (d >= 4.7 && d <= 5.8) img.put(x, y, bayer(x, y) < 0.25 ? r[4] : r[3]);
      // The star: thin arms on the axes, widening into the core.
      const arm = Math.min(Math.abs(dx), Math.abs(dy));
      const reach = Math.max(Math.abs(dx), Math.abs(dy));
      if (reach <= 4.2 && arm <= 1.2 - reach * 0.18) img.put(x, y, reach < 1.3 ? r[0] : reach < 2.6 ? r[1] : r[2]);
    }
  return img;
}

/** Keystone: a bevelled octagon (the shape the screen frames keystones in), light up-left and dark down-right, a gem at its heart. */
function keystoneGlyph(r: Ramp): Pixmap {
  const img = new Pixmap(12, 12);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      const dx = x - 5.5;
      const dy = y - 5.5;
      const ad = Math.abs(dx) + Math.abs(dy);
      if (ad > 8 || Math.abs(dx) > 5.5 || Math.abs(dy) > 5.5) continue;
      let c: Color;
      if (ad > 7 || Math.abs(dx) > 4.5 || Math.abs(dy) > 4.5) c = r[4];
      else if (ad < 1.2) c = r[0];
      else if (ad < 3.2) c = r[1];
      else if (dx + dy < 0) c = r[2];
      else c = bayer(x, y) < 0.5 ? r[3] : r[2];
      img.put(x, y, c);
    }
  return img;
}

/** A hybrid keystone: the left half of one branch's keystone and the right half of the other's. */
function hybridGlyph(a: Branch, b: Branch): Pixmap {
  const left = keystoneGlyph(RAMPS[a]);
  const right = keystoneGlyph(RAMPS[b]);
  const img = new Pixmap(12, 12);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      const c = (x < 6 ? left : right).get(x, y);
      if (c) img.put(x, y, c);
    }
  // A one-pixel seam down the middle, so the two halves read as joined.
  for (let y = 2; y < 11; y++) if (img.get(5, y)) img.put(5, y, P.par4);
  return img;
}

/** The lock: a steel shackle over a body with a keyhole. */
function lockGlyph(): Pixmap {
  const img = new Pixmap(7, 8);
  img.ascii(['..sSs..', '.s...s.', '.s...s.', 'bbbbbbb', 'bBBkBBb', 'bBBkBBb', 'bBBBBBb', 'bbbbbbb'], {
    s: P.steel4,
    S: P.steel5,
    b: P.steel2,
    B: P.steel5,
    k: P.st0,
  });
  return img;
}

/** Not built yet: a stone tablet sealed with a dim gold "?", so it never reads as the padlock of a gated node. */
function soonGlyph(): Pixmap {
  const img = new Pixmap(12, 12);
  img.ascii(
    [
      '.oooooooooo.',
      'ohhhhhhhhhdo',
      'ohssssssssdo',
      'ohsssggsssdo',
      'ohssgssgssdo',
      'ohsssssgssdo',
      'ohssssgsssdo',
      'ohssssssssdo',
      'ohssssgsssdo',
      'ohssssssssdo',
      'oddddddddddo',
      '.oooooooooo.',
    ],
    { o: P.st0, h: P.st6, s: P.st4, d: P.st2, g: P.gold2 },
  );
  return img;
}

/** The 3 × 5 letters the tags are lettered in ('e' is ink). */
const GLYPHS: Record<string, readonly string[]> = {
  N: ['e..e', 'ee.e', 'e.ee', 'e..e', 'e..e'],
  E: ['eee', 'e..', 'ee.', 'e..', 'eee'],
  W: ['e...e', 'e...e', 'e.e.e', 'e.e.e', '.e.e.'],
  '1': ['.e.', 'ee.', '.e.', '.e.', 'eee'],
  // The slot-2 tab (T-077, painted by ability-fx.ts).
  '2': ['.e.', 'e.e', '..e', '.e.', 'eee'],
};

/** A tag (the slot-2 tab uses it too, T-077): a dark plate with a one-pixel rim and clipped corners, the word in `ink` with one pixel between letters. */
export function tag(word: string, ink: Color): Pixmap {
  const letters = [...word].map((ch) => GLYPHS[ch]);
  const inner = letters.reduce((w, g) => w + g[0].length, 0) + letters.length - 1;
  const w = inner + 4;
  const img = new Pixmap(w, 9);
  for (let y = 0; y < 9; y++)
    for (let x = 0; x < w; x++) {
      const corner = (x === 0 || x === w - 1) && (y === 0 || y === 8);
      if (!corner) img.put(x, y, x === 0 || y === 0 || x === w - 1 || y === 8 ? P.abyss : P.st2);
    }
  let x0 = 2;
  for (const g of letters) {
    img.ascii(g, { e: ink }, x0, 2);
    x0 += g[0].length + 1;
  }
  return img;
}

/** The hybrids and the branches whose keystones they join (left, right). */
export const HYBRID_GLYPHS: ReadonlyArray<[string, Branch, Branch]> = [
  ['drawing-cut', 'blade', 'wind'],
  ['cinder-wake', 'wind', 'ember'],
  ['hearth-ward', 'ember', 'bulwark'],
  ['anvil-strike', 'blade', 'bulwark'],
];

/** Every frame, named as the game looks them up. */
export function treeFxSprites(): Array<{ name: string; img: Pixmap }> {
  const out: Array<{ name: string; img: Pixmap }> = [];
  burnFrames().forEach((img, i) => out.push({ name: `fx.burn.${i}`, img }));
  for (const b of Object.keys(RAMPS) as Branch[]) {
    out.push({ name: `tnode.${b}.stat`, img: statGlyph(RAMPS[b]) });
    out.push({ name: `tnode.${b}.notable`, img: notableGlyph(RAMPS[b]) });
    out.push({ name: `tnode.${b}.keystone`, img: keystoneGlyph(RAMPS[b]) });
  }
  for (const [id, a, b] of HYBRID_GLYPHS) out.push({ name: `tnode.hybrid.${id}`, img: hybridGlyph(a, b) });
  out.push({ name: 'tnode.lock', img: lockGlyph() });
  out.push({ name: 'tnode.soon', img: soonGlyph() });
  out.push({ name: 'tnode.tag.new', img: tag('NEW', P.fire4) });
  out.push({ name: 'tnode.tag.slot', img: tag('1', P.gold4) });
  return out;
}
