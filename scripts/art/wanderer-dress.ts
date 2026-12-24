/**
 * What the wanderer puts on (T-172): bare heads, hair and faces, the class helms, the Cloakwright's capes, and the 24
 * suits of armour. Every piece is hung on the pose's own joints, so one design serves all the frames.
 */
import { Pixmap, hex, mix, type Color } from '../lib/pixmap.ts';
import { Figure, lerp, mat, type Mat, type Pt } from '../lib/figure.ts';
import type { Piece, Suit } from '../../src/game/data/armor.ts';
import { HAIR_COLOURS, HERO_CLASSES, SKIN_TONES } from '../../src/game/data/looks.ts';
import { P } from './palette.ts';
import { DARK, EMBER, GOLD, HORN, LEATHER, STEEL, bladeHelm, foot, joints, lampGlow, p3, wavy, type Joints, type Pose } from './wanderer.ts';

type Ink = Color | readonly [Mat, number];
export type HeadPainter = (f: Figure, x: number, y: number, quarter: number, p: Pose) => void;

// ── Bare heads ───────────────────────────────────────────────────────────────
// The skin and hair layers hold only the first ramps' shades, which the game swaps for the chosen ones.
const line = '#0b0910';
const SKIN = mat('flat', [...SKIN_TONES[0].ramp], line);
const HAIR = mat('flat', [...HAIR_COLOURS[0].ramp], line);
const FACE_PAL: Record<string, Ink> = {
  z: [SKIN, 0], S: [SKIN, 1], s: [SKIN, 2], E: P.st1, a: [HAIR, 0], A: [HAIR, 1], x: [HAIR, 2],
  r: P.red4, q: P.red2, e: P.fire2, c: P.fire3, w: hex('#9fe8ff'), W: hex('#e8fbff'), k: DARK, b: hex('#3c2422'),
};
const HEAD = [
  '..zSss..',
  '.zSssss.',
  '.zSsssss',
  '.zSzzszz',
  '.zSsEsEs.',
  '.zSssSsss',
  '.zzSssSs',
  '..zSzzzs',
  '..zzSSs.',
];
/** Rows from the crown down, over the head's own 8 × 9. */
const FACE_ROWS: Record<string, string[]> = {
  freckles: ['', '', '', '', '', '...z.z.z', '....z.z'],
  stache: ['', '', '', '', '', '', '....aAAa', '...aa..a'],
  rune: ['', '', '...w', '..wW', '...w', '..w.', '...w'],
  patch: ['', 'k', '.kk', '...kk..', '....kkk', '.....k.k'],
  scar: ['', '', '......r', '.....r..', '.....q', '....r', '....r'],
  paint: ['', '', '', '', '', '..ecece.', '...e.e..'],
  beard: ['', '', '', '', '', '.a', '..aAa.AA', '..aAAAxA', '..aaAAA.', '...aaA', '....a'],
};
/** Hair: sixteen across with the head's left edge at column 4, and the crown at row 3. */
const HAIR_ROWS: Record<string, string[]> = {
  cropped: ['.......aa.a', '.....aAxaAx', '....aAxaAxaAx', '...aAaAxaAxaA', '...aaAaAaAa.a', '....aAaa', '....aaA', '....aa'],
  long: ['.......aaa', '.....aAxxAa', '....aAxAaxAx', '...aAxaAxaAxA', '...aAxAaAxaaA', '..aAxaAaa', '..aAxaAa', '..aAaxAa', '..aAxaA', '.aAxaAa', '.aAxaA', '.aaAxa', '..aAaAa', '..a.aA', '....a'],
  braid: ['.......aaa', '.....aAxxAa', '....aAxAaxAx', '...aAxaAxaAxA', '...aAaAaAxaaA', '...aAaaa', '..aaAaa', '..aAxa', '.aaxAa', '.aAxa', '.aaxAa', '..aAxa', '..aaxa', '...rq', '...xA', '...a'],
  topknot: ['.....aAxa', '....aAxAxa', '.....arqa', '.....aAxAa', '....aAxAxAxa', '....aaAaAaAa', '....aAaa', '....aa'],
  wild: ['....x..a..A', '..a.aAaAxaA', '...aAxaAxAaAx', '.aaAxaAxaAxaA', '..aAxAaAxaAxaA', '.aAaAaAa', '..aaAxaA', '.a.aAaa', '..aaAa', '..a.a'],
  curls: ['.....aAa.aA', '...aAxAaAxAa', '..aAxAaAxAaxA', '..aaAaaAaaAxA', '.aAxAaAxAaaAa', '.aaAAaaa', '..aaaAxa', '..aAxaAa', '..aaAaa', '...aa'],
  coils: ['....aAaAaA', '..aAxaAxaAxA', '.aAaAxaAxaAxa', '.aAxaAxaAxaAa', '.aaAxaAxaAaAa', '.aAxaAaa', '.aaAaAa', '.aAaAaa', '..aaAaa', '...aaa'],
  locs: ['......aAaA', '....aAxAaxA', '...aAxaAxaAx', '..aAxaAxaAxaA', '..aAaAxaAaaAa', '..axaAaxa', '..aAaxaA', '..axaAax', '..aAaxaA', '..axa.ax', '..aAa.aA', '..rxa.a', '...a'],
  bob: ['.......aaa', '.....aAxxAa', '....aAxAaxAx', '...aAxaAxaAxA', '...aAxAaAxaAa', '...aAaxAa', '...aAxaA', '...aAaxA', '...aAxaAa', '...aaxAaA', '....aaAaa'],
  tail: ['.......aaa', '.....aAxxAa', '..aa.aAxAaxA', '.aAxraAxaAxaA', 'aAxaqaAaAaaAa', 'aAxa..aa', 'aAaxa.a', 'aaAxa', '.aAaxa', '..aAxa', '..aaAa', '...aa'],
  hawk: ['...A..x..A', '..aA.Ax.Ax', '..aAaAxaAx', '...aAaAaAa', '..aAa', '.aAa', '.aa'],
};

const bare: HeadPainter = (f, x, y, q) => f.stamp(HEAD, x - 4, y - 4.5, FACE_PAL, q);
export const bareHead = bare;
export const faceLayer = (id: string): HeadPainter | null => (FACE_ROWS[id] ? (f, x, y, q) => f.stamp(q ? squareUp(FACE_ROWS[id], 8, 9) : FACE_ROWS[id], x - 4, y - 4.5, FACE_PAL, q) : null);
export const hairLayer = (id: string): HeadPainter | null =>
  HAIR_ROWS[id]
    ? (f, x, y, q) => {
        if (!q) return f.stamp(HAIR_ROWS[id], x - 8, y - 7.5, FACE_PAL);
        // On the ground only the crown shows; long hair lies behind it.
        const top = HAIR_ROWS[id].slice(1, 9).map((r) => r.padEnd(16, '.').slice(3, 12));
        f.stamp(squareUp(top, 9, 8), x - 3.5, y - 5.5, FACE_PAL, q);
      }
    : null;
/** Pads rows to a full block so a quarter turn keeps their place. */
const squareUp = (rows: readonly string[], w: number, h: number): string[] => Array.from({ length: h }, (_, i) => (rows[i] ?? '').padEnd(w, '.').slice(0, w));

// ── Helms ────────────────────────────────────────────────────────────────────
// Digits are steps of the main material, a–d of the accent; k is the dark behind the visor, e the eyes.
const BASES: Record<string, string[]> = {
  great: ['.1234431', '.2345543', '.2344543', '.1234443', '1abbccba', '.2kkkkkk', '.23kekek', '.1234242', '.1234242', '..122331'],
  sallet: ['...2343.', '..234554', '.1234553', '.1234443', '11223333b', '1abbbccd', '.12kekek', '112kkkk2', '1..12232', '....122.'],
  hood: ['...233..', '..23443.', '.2344332', '.234kkk3', '1233kkkk', '1233ekek', '1223kkkk', '.122kkk2', '.1122321', '..1112..'],
  point: ['....2...', '...234..', '..23454.', '.1234553', '.1234443', '.abbccdb', '.12kekek3', '.123kkk34', '.12233443', '..11223..'],
  skull: ['..2344..', '.234554.', '.2345555', '12345555', '1234kk4k', '1233ek3e', '.1234k43', '..123432', '..1k3k3.', '..1222..'],
  beast: ['.2...3..', '.23.2341', '..234454.', '.1234455.', '.123d4554', '.12344443k', '.1233k3k3', '.12kekek', '..12kkk2', '..11221.'],
  beak: ['...233..', '..23443.', '.234454.', '.2344543', '1234kk2bb', '1233ekbccb', '1223kkkbccb', '.122kkk..bb', '.112221...b', '..1111..'],
  bell: ['....c...', '...bcb..', '...234..', '..23454.', '..23454.', '.1234543', '.1234543', '1abbccdcb', '.12kekek', '..1kkkk1'],
  mask: ['..2344..', '.234554.', '.2345554', '12345555', '12344454', '123ek4ek', '.1234543', '.12334b3', '..12343.', '...122..'],
};
const accent = (g: string, d: string): Mat => mat('metal', [mixh(g, d, 0.72), mixh(g, d, 0.4), g, mixh(g, '#fff8e0', 0.55)]);
const mixh = (a: string, b: string, t: number): string => '#' + (mix(hex(a), hex(b), t) >>> 8).toString(16).padStart(6, '0');

interface Cut {
  helm: string;
  /** What rises from the helm. */
  top?: string;
  /** Shoulder shape. */
  arm: 'round' | 'spike' | 'plate' | 'fur' | 'feather' | 'cloth' | 'crystal' | 'bone' | 'tower';
  chest: 'strap' | 'wrap' | 'apron' | 'cross' | 'thorn' | 'bell' | 'chain' | 'gem' | 'claw' | 'feather' | 'ribs' | 'moon' | 'arch' | 'crack' | 'star' | 'candle' | 'sun' | 'regal' | 'wing' | 'halo' | 'vest' | 'wave';
  legs: 'short' | 'robe' | 'tasset' | 'fur' | 'split';
  back?: 'feathers' | 'flame' | 'shreds' | 'rays' | 'veil' | 'thorn' | 'wings' | 'ribbon';
  soft?: boolean;
}
const CUTS: Record<string, Cut> = {
  watch: { helm: 'sallet', arm: 'round', chest: 'strap', legs: 'short', soft: true },
  reed: { helm: 'hood', top: 'reed', arm: 'cloth', chest: 'wrap', legs: 'split', soft: true },
  cinder: { helm: 'point', arm: 'round', chest: 'apron', legs: 'robe', soft: true },
  iron: { helm: 'great', arm: 'plate', chest: 'cross', legs: 'tasset' },
  thorn: { helm: 'point', top: 'thorns', arm: 'spike', chest: 'thorn', legs: 'tasset' },
  veil: { helm: 'hood', top: 'veil', arm: 'cloth', chest: 'wrap', legs: 'robe', back: 'veil', soft: true },
  vigil: { helm: 'bell', arm: 'plate', chest: 'bell', legs: 'tasset' },
  oracle: { helm: 'mask', top: 'ice', arm: 'crystal', chest: 'gem', legs: 'robe' },
  wolf: { helm: 'beast', arm: 'fur', chest: 'claw', legs: 'fur' },
  eclipse: { helm: 'hood', top: 'ring', arm: 'round', chest: 'moon', legs: 'split' },
  bastion: { helm: 'great', top: 'tower', arm: 'tower', chest: 'arch', legs: 'tasset' },
  dawn: { helm: 'mask', top: 'sun', arm: 'round', chest: 'sun', legs: 'tasset', back: 'rays' },
  censer: { helm: 'point', top: 'mitre', arm: 'cloth', chest: 'chain', legs: 'robe', soft: true },
  raven: { helm: 'beak', arm: 'feather', chest: 'feather', legs: 'split', back: 'feathers', soft: true },
  ossuary: { helm: 'skull', top: 'stag', arm: 'bone', chest: 'ribs', legs: 'tasset' },
  briar: { helm: 'sallet', top: 'briar', arm: 'spike', chest: 'thorn', legs: 'tasset', back: 'thorn' },
  pyre: { helm: 'point', top: 'burning', arm: 'spike', chest: 'crack', legs: 'split', back: 'flame' },
  regent: { helm: 'great', top: 'plume', arm: 'plate', chest: 'regal', legs: 'tasset', back: 'shreds' },
  harrier: { helm: 'beak', top: 'wings', arm: 'feather', chest: 'wing', legs: 'split', back: 'wings' },
  saint: { helm: 'great', top: 'halo', arm: 'tower', chest: 'halo', legs: 'robe' },
  vestry: { helm: 'sallet', top: 'candles', arm: 'plate', chest: 'vest', legs: 'robe', back: 'ribbon' },
  wake: { helm: 'mask', top: 'fins', arm: 'cloth', chest: 'wave', legs: 'robe', back: 'veil' },
  equinox: { helm: 'mask', top: 'stars', arm: 'crystal', chest: 'star', legs: 'robe' },
  votive: { helm: 'bell', top: 'candles', arm: 'tower', chest: 'candle', legs: 'tasset' },
};

interface Stuff {
  main: Mat;
  cloth: Mat;
  acc: Mat;
  eye: Color;
  hot: Color;
  soul: Color;
  cut: Cut;
  tier: number;
}
const stuffs = new Map<string, Stuff>();
function stuff(s: Suit): Stuff {
  let v = stuffs.get(s.key);
  if (v) return v;
  const [d, sh, m, L, g] = s.colors.split(' ').map((c) => '#' + c);
  const cut = CUTS[s.key];
  const ramp = [mixh(d, '#08070d', 0.42), mixh(d, sh, 0.35), mixh(sh, m, 0.2), m, mixh(m, L, 0.62), mixh(L, '#fffaf0', 0.45)];
  v = {
    main: mat(cut.soft ? 'cloth' : cut.helm === 'skull' ? 'bone' : 'metal', ramp),
    cloth: mat('cloth', [ramp[0], ramp[1], mixh(sh, d, 0.2), mixh(sh, m, 0.45), mixh(m, L, 0.15)]),
    acc: accent(g, d), eye: hex(g), hot: hex(mixh(g, '#ffffff', 0.6)), soul: hex(g), cut, tier: s.tier,
  };
  stuffs.set(s.key, v);
  return v;
}

const S = Math.sin,
  C = Math.cos;

/** What rises over a helm, drawn before it (`behind`) and after. */
function crest(f: Figure, x: number, y: number, s: Stuff, behind: boolean, p?: Pose): void {
  const { main, acc, cloth, eye, hot } = s;
  const horn = (m: Mat, pts: [number, number, number][], shade = 0): void => {
    f.shade = shade;
    f.limb(pts.map(([a, b, r]) => [x + a, y + b, r] as const), m, { smooth: true });
    f.shade = 0;
  };
  const flame = (a: number, b: number, h: number): void => {
    for (let i = 0; i < h; i++) f.spot(x + a + (i > h / 2 ? S(i * 2 + a) * 0.6 : 0), y + b - i, i < h * 0.4 ? hot : i < h * 0.8 ? eye : mix(eye, hex('#5a1420'), 0.45));
  };
  const flow = p?.flow ?? 0.1,
    wave = p?.wave ?? 0;
  switch (s.cut.top) {
    case 'reed':
      if (behind) for (const [a, l] of [[-0.6, 8], [0.5, 6]] as const) f.wire([[x - 2, y - 2], [x - 3.4 - a * 2, y - 2 - l]], main, 3), f.wire([[x - 3.3 - a * 2, y - l + 1], [x - 3.4 - a * 2, y - 2 - l]], acc, 2);
      break;
    case 'thorns':
      horn(behind ? main : main, behind ? [[2.4, -2, 1], [4.8, -3.4, 0.8], [5.2, -6.4, 0.45]] : [[-2.6, -1.6, 1.2], [-5.2, -2.6, 1], [-6.4, -6, 0.5]], behind ? -1 : 0);
      break;
    case 'veil':
      if (behind) f.cloth([[x - 3, y - 2], [x - 5 - flow * 3, y + 3], [x - 5.6 - flow * 7, y + 9 - flow * 4 + S(wave) * 0.8]], [[x - 1, y - 2], [x - 1.6, y + 3], [x - 2 - flow * 4, y + 8 - flow * 3]], cloth, { folds: 1.5, phase: wave, torn: 0.4, seed: 5 });
      break;
    case 'ice':
      if (behind) for (const [a, h] of [[-3.4, 6.4], [-1.2, 8.4], [1.2, 7.6], [3.2, 5.6]] as const) f.poly([[x + a - 1, y - 2], [x + a * 1.35, y - 2.6 - h * 0.72], [x + a + 1, y - 2]], main, { round: 1, bias: 1 });
      break;
    case 'ring':
    case 'halo': {
      if (!behind) break;
      const R = s.cut.top === 'ring' ? 7 : 7.6;
      for (let a = 0; a < 44; a++) f.dot(x - 0.6 + C((a / 44) * 6.283) * R, y - 1.2 + S((a / 44) * 6.283) * R, acc, a > 14 && a < 38 ? 3 : 1);
      if (s.cut.top === 'halo') for (let a = 0; a < 7; a++) { const t = Math.PI + (a / 6) * Math.PI; f.wire([[x - 0.6 + C(t) * (R + 1), y - 1.2 + S(t) * (R + 1)], [x - 0.6 + C(t) * (R + 2.6), y - 1.2 + S(t) * (R + 2.6)]], acc, 2); }
      else f.ball(x - 0.6 - R + 0.5, y - 1.2, 1.2, 1.2, acc, { bias: 1 });
      break;
    }
    case 'tower':
      if (behind) for (const a of [-3.6, -1.2, 1.2, 3.6]) f.poly([[x + a - 0.9, y - 3], [x + a - 0.9, y - 7], [x + a + 0.9, y - 7], [x + a + 0.9, y - 3]], main, { round: 1 });
      else f.wire([[x - 4, y - 4.4], [x + 4, y - 4.4]], acc, 2);
      break;
    case 'sun':
      if (behind) for (let i = 0; i < 9; i++) { const t = Math.PI * (1.02 + (i / 8) * 0.96), l = i % 2 ? 7 : 9.4; f.poly([[x + C(t - 0.16) * 3.4, y - 1.4 + S(t - 0.16) * 3.4], [x + C(t) * l, y - 1.4 + S(t) * l], [x + C(t + 0.16) * 3.4, y - 1.4 + S(t + 0.16) * 3.4]], main, { round: 1, bias: i % 2 ? -0.6 : 0.6 }); }
      break;
    case 'mitre':
      if (behind) f.poly([[x - 3.4, y - 1], [x - 2.4, y - 6.4], [x + 0.4, y - 9], [x + 3, y - 6], [x + 3.6, y - 1]], main, { round: 1.8 }), f.wire([[x + 0.4, y - 8], [x + 0.4, y - 3]], acc, 2);
      break;
    case 'stag':
      for (const [sx, sh] of [[1, -1], [-1, 0]] as const) if (behind === (sx > 0)) horn(HORN, [[2.6 * sx, -2.6, 1], [5 * sx, -4.2, 0.85], [5.8 * sx, -7.4, 0.5]], sh), horn(HORN, [[4.6 * sx, -4, 0.7], [7.4 * sx, -4.8, 0.45]], sh);
      break;
    case 'briar':
      if (behind) for (const [a, b, h] of [[-4.4, -2, 5], [-2.2, -3, 6.6], [0.4, -3.6, 6], [2.8, -3, 5.4], [4.6, -2, 3.8]] as const) f.wire([[x + a, y + b], [x + a * 1.5, y + b - h * 0.7]], main, 3), f.dot(x + a * 1.5, y + b - h * 0.7 - 1, acc, 3);
      else f.wire([[x - 4, y - 0.6], [x - 2, y - 1.6], [x, y - 0.6], [x + 2, y - 1.6], [x + 4, y - 0.8]], acc, 1);
      break;
    case 'burning':
      if (behind) horn(main, [[2.4, -2, 1], [4.6, -4, 0.8], [4.4, -6.4, 0.5]], -1), horn(main, [[-2.6, -2, 1.1], [-5, -3.6, 0.9], [-5.6, -6.4, 0.5]]);
      else flame(-5.6, -7.4, 4), flame(4.4, -7.2, 3), flame(0, -5.4, 5), flame(-1.6, -4.6, 3), flame(1.6, -4.6, 3);
      break;
    case 'plume':
      if (behind) {
        const t = 1 - flow;
        f.limb([[x - 0.5, y - 4.6, 1.1], [x - 3.6, y - 7.4, 1.7], [x - 7.4, y - 5.6 - flow * 1.2, 1.8], [x - 9 - flow * 2, y - 0.6 + t * 3 + S(wave), 1.4], [x - 9.6 - flow * 2.4, y + 3.4 * t + 2 + S(wave) * 1.4, 0.7]], mat('cloth', '#2c0716 #5e0f28 #9c1c38 #d63a4a #ff7a72'), { smooth: true });
      } else horn(HORN, [[2.6, -3, 0.9], [5, -4.4, 0.7], [5.8, -7, 0.4]]);
      break;
    case 'wings':
      if (behind) for (let i = 0; i < 4; i++) f.poly([[x - 2.4, y - 3 + i * 1.4], [x - 8.6 + i * 0.9, y - 9 + i * 2.7], [x - 7.4 + i, y - 5.8 + i * 2.4], [x - 2.4, y - 1.4 + i * 1.2]], main, { round: 1, bias: 0.8 - i * 0.5 });
      break;
    case 'candles':
      if (behind) for (const [a, h] of [[-4.2, 4], [-2, 5.4], [0.4, 6], [2.6, 5]] as const) f.wire([[x + a, y - 2.6], [x + a, y - 2.6 - h * 0.7]], HORN, 3), flame(a, -3.6 - h * 0.7, 3);
      break;
    case 'fins':
      horn(main, behind ? [[2.6, -1.6, 0.9], [5, -4, 0.8], [4.4, -7, 0.4]] : [[-2.8, -1.4, 1], [-6, -3, 0.9], [-6.8, -6.8, 0.4]], behind ? -1 : 0.4);
      break;
    case 'stars':
      if (behind) for (let i = 0; i < 5; i++) { const t = Math.PI * (1.14 + (i / 4) * 0.72), l = i === 2 ? 9.6 : 8; f.wire([[x + C(t) * 4, y - 1 + S(t) * 4], [x + C(t) * l, y - 1 + S(t) * l]], acc, 1); f.spot(x + C(t) * l, y - 1 + S(t) * l, hot); f.dot(x + C(t) * l - 1, y - 1 + S(t) * l, acc, 2); f.dot(x + C(t) * l + 1, y - 1 + S(t) * l, acc, 2); }
      break;
  }
}

function helm(f: Figure, x: number, y: number, q: number, s: Stuff, p?: Pose): void {
  if (!q) crest(f, x, y, s, true, p);
  const pal: Record<string, Ink> = { k: DARK, e: s.eye };
  for (let i = 0; i < 6; i++) pal[i] = [s.main, Math.min(i, s.main.c.length - 1)];
  for (let i = 0; i < 4; i++) pal['abcd'[i]] = [s.acc, i];
  const rows = BASES[s.cut.helm];
  f.stamp(q ? squareUp(rows, 11, 10) : rows, x - 4, y - 5.5, pal, q);
  if (!q) crest(f, x, y, s, false, p);
}

/** The four class helms. */
export function classHelm(id: string): HeadPainter {
  if (id === 'blade') return (f, x, y, q) => bladeHelm(f, x, y, q);
  const cls = HERO_CLASSES.find((c) => c.id === id)!;
  const cloak = mat('cloth', [mixh(cls.cloak[0], '#08070d', 0.4), ...cls.cloak, mixh(cls.cloak[3], '#fff4e0', 0.35)]);
  const scarf = mat('cloth', [mixh(cls.scarf[0], '#08070d', 0.3), ...cls.scarf, mixh(cls.scarf[2], '#fff4e0', 0.35)]);
  const pal = (m: Mat, a: Mat, eye: Color): Record<string, Ink> => ({ 0: [m, 0], 1: [m, 1], 2: [m, 2], 3: [m, 3], 4: [m, 4], 5: [m, 5], a: [a, 0], b: [a, 1], c: [a, 2], d: [a, 3], k: DARK, e: eye });
  if (id === 'wind')
    // A deep hood drawn over a wrapped face; pale eyes, and the hood's point hanging behind.
    return (f, x, y, q) => {
      if (!q) f.limb([[x - 2.6, y - 2, 1.5], [x - 5.2, y - 0.6, 1.1], [x - 7, y + 1.6, 0.6]], cloak, { smooth: true });
      f.stamp(['...233..', '..23443.', '.2344433', '1233kkk3', '123kkkkk', '123kekek', '123bccdc', '.12abbcb', '..12abb.', '...112..'], x - 4, y - 5.5, pal(cloak, scarf, hex('#cfeee2')), q);
    };
  if (id === 'ember')
    // The keeper's cowl under a brass circlet, with a live coal set in it.
    return (f, x, y, q) => {
      if (!q) f.wire([[x - 3, y - 4.5], [x - 3.4, y - 7.4]], GOLD, 2), f.wire([[x + 0, y - 5], [x + 0, y - 8.4]], GOLD, 3), f.wire([[x + 3, y - 4.5], [x + 3.4, y - 7]], GOLD, 1);
      f.stamp(['...344..', '..23444.', '.2334443', '.abbcdcb', '1223kkkk', '123kekek', '1233kkkk', '.122kkk3', '.1122332', '..11222.'], x - 4, y - 5.5, pal(cloak, GOLD, EMBER), q);
      if (!q) f.spot(x + 1, y - 3, hex('#fff0b0'));
    };
  // The Bulwark's pot helm: flat-topped, riveted, a breathing grille on the near cheek.
  return (f, x, y, q) => {
    f.stamp(['.2344432', '23455543', '22344432', 'abbcdccb', '12kkkkkk', '123kekek', '12342343', '123b2b43', '12342b43', '.1223332'], x - 4, y - 5.5, pal(STEEL, GOLD, hex('#ffd487')), q);
    if (!q) f.limb([[x - 0.4, y - 5.6, 0.9], [x - 3.4, y - 7, 1.2], [x - 6, y - 5, 1.2], [x - 6.6, y - 2, 0.7]], scarf, { smooth: true });
  };
}

// ── Capes ────────────────────────────────────────────────────────────────────
interface CapeStyle {
  m: Mat;
  trim?: Mat;
  trimRows?: number;
  length: number;
  torn: number;
  wide: number;
  collar?: Mat;
  /** What is worked into the cloth: (across 0 back to 1 front, down 0 to 1). */
  work?: (at: (u: number, v: number) => Pt, f: Figure) => void;
}
const spot = (f: Figure, p: Pt, c: number): void => f.spot(p[0], p[1], c);
export const CAPE_STYLES: Record<string, CapeStyle> = {
  // A short, thick mantle of grey fur.
  mantle: { m: mat('cloth', '#24232c #413f4b #66636f #928d96 #c4bdbd'), length: 9.6, torn: 0.6, wide: 1.4, collar: mat('cloth', '#3a3741 #6b6670 #a39c9f #d9d0c8') },
  // The night itself, to the calves, with its stars.
  long: { m: mat('cloth', '#0b0a1f #181540 #2a2768 #453f98 #7d78d2'), length: 17, torn: 0.12, wide: 1.6, collar: mat('metal', '#3c4568 #8d9cc4 #e6efff'),
    work: (at, f) => { for (const [u, v] of [[0.3, 0.32], [0.62, 0.5], [0.24, 0.68], [0.55, 0.84]] as const) spot(f, at(u, v), hex('#eef2ff')); } },
  // A banner that went to war: sun-bleached ochre, a red band, and holes.
  tattered: { m: mat('cloth', '#2c190e #5a3817 #936426 #c2923f #eccb7e'), trim: mat('cloth', '#3a0d12 #741d20 #a83a2c'), trimRows: 4.4, length: 16, torn: 1, wide: 2 },
  // Burnt black, and the lining still glows.
  ember: { m: mat('cloth', '#0b080d #17111a #281c26 #403038 #665052'), trim: mat('flat', '#d2551f #ff9434 #ffe08a'), trimRows: 1.7, length: 16.6, torn: 0.45, wide: 2.2,
    work: (at, f) => { for (const [u, v, c] of [[0.4, 0.62, '#ff9434'], [0.7, 0.76, '#d2551f'], [0.2, 0.8, '#ffc861']] as const) spot(f, at(u, v), hex(c)); } },
  // Crimson and gold, an ermine collar, the Order's sun on the back.
  royal: { m: mat('cloth', '#33091a #6a1226 #a8222f #d8483d #ff8f68'), trim: mat('metal', '#7a4a1c #d09a3c #fff0b4'), trimRows: 1.9, length: 17.4, torn: 0, wide: 2.4, collar: mat('bone', '#8d8288 #cfc4bb #f4ecdc #ffffff'),
    work: (at, f) => { const [x, y] = at(0.45, 0.42); for (const [i, k] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) f.spot(x + i, y + k, hex(i || k ? '#d09a3c' : '#fff0b4')); } },
};

/** Over the back and the near shoulder: the sword arm and the lantern stay clear of it. */
export function paintCape(f: Figure, p: Pose, c: CapeStyle): void {
  if (p.lying) {
    f.cloth([[-14, -7.4], [-17.5, -0.4]], [[6, -8], [4, -0.4]], c.m, { folds: 5, phase: 1, deep: 0.8, torn: c.torn * 0.5, seed: 8, trim: c.trim });
    return;
  }
  const j = joints(p),
    L = p.lift ?? 0,
    run = Math.min(1.1, p.flow);
  const [nx, ny] = j.neck, [sx, sy] = j.shoulderN;
  const fall = Math.max(0.16, 1 - run * 0.62 - Math.max(0, L) * 0.55);
  const hemY = Math.min(-0.5, ny + c.length * fall + 1),
    out = c.wide + run * c.length * 0.72;
  const w = wavy(p, -1.2, 1.1);
  const back: Pt[] = [[nx - 2.6, ny - 0.6], [nx - 5.4 - out * 0.5, lerp(ny, hemY, 0.45) - 1 - L * 2 + w * 0.5], [nx - 6 - out, hemY - run * 2.6 - L * 3 + w]];
  const front: Pt[] = [[nx + 0.9, ny - 0.2], [lerp(sx + 1.3, nx - 4.4, run * 0.55), lerp(sy, hemY, 0.42)], [nx + 0.8 - run * 10.4, Math.min(-0.5, hemY + 0.6)]];
  f.cloth(back, front, c.m, { folds: 2.6, phase: p.wave * 0.6, deep: 0.9, torn: c.torn, seed: 11, trim: c.trim, trimRows: c.trim ? (c.trimRows ?? 1.6) : 0 });
  const along = (e: Pt[], v: number): Pt => { const q = v * 2, i = Math.min(1, Math.floor(q)), t = q - i; return [lerp(e[i][0], e[i + 1][0], t), lerp(e[i][1], e[i + 1][1], t)]; };
  c.work?.((u, v) => { const [a, b] = [along(back, v), along(front, v)]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; }, f);
  if (c.collar) f.limb([[nx - 3, ny + 0.8, 1.4], [nx - 0.6, ny + 0.5, 1.6], [nx + 1.6, ny + 1, 1.1]], c.collar);
}

// ── Armour ───────────────────────────────────────────────────────────────────
function backpiece(f: Figure, p: Pose, j: Joints, s: Stuff): void {
  const [x, y] = j.body(-0.7, 0.8);
  const fl = p.flow,
    w = wavy(p, -1, 1),
    L = p.lift ?? 0;
  const at = (a: number, r: number): Pt => [x + C(a) * r, y + S(a) * r];
  const spray = (n: number, a0: number, a1: number, r: number, m: Mat, wide: number): void => {
    for (let i = n - 1; i >= 0; i--) {
      const a = lerp(a0, a1, i / (n - 1)) + fl * 0.24 + w * 0.05 - L * 0.2,
        l = r * (1 - 0.32 * Math.abs(i / (n - 1) - 0.35));
      f.poly([at(a - wide, 2), at(a - wide * 0.55, l * 0.7), at(a, l), at(a + wide * 0.55, l * 0.7), at(a + wide, 2)], m, { round: 1.1, bias: 0.5 - i * 0.25 });
    }
  };
  switch (s.cut.back) {
    case 'feathers': return spray(5, 1.9, 2.9, 10.5, s.cloth, 0.2);
    case 'wings': return spray(6, 2.2, 4.05, 14, s.main, 0.16);
    case 'rays': return spray(6, 2.5, 4.1, 13, s.main, 0.12);
    case 'thorn': return spray(4, 2.6, 4, 10, s.main, 0.1);
    case 'veil':
    case 'ribbon':
    case 'shreds': {
      const m = s.cut.back === 'veil' ? s.cloth : mat('cloth', '#2c0716 #5e0f28 #9c1c38 #d63a4a');
      f.cloth([[x - 1, y], [x - 4 - fl * 5, y + 6 - fl * 2 - L * 3], [x - 5 - fl * 10, y + 14 - fl * 7 - L * 6 + w]], [[x + 2, y], [x + 0.6 - fl * 3, y + 6], [x - fl * 7, y + 13 - fl * 5 - L * 4]], m, { folds: 2, phase: p.wave, torn: s.cut.back === 'shreds' ? 1 : 0.6, seed: 13, trim: s.acc });
      return;
    }
    case 'flame':
      for (let i = 0; i < 5; i++) {
        const a = 2.4 + i * 0.32 + w * 0.06,
          l = 8 + (i % 2) * 3;
        f.limb([[...at(a, 1), 1.6], [...at(a + 0.12, l * 0.6), 1.1], [...at(a - 0.1, l), 0.4]], mat('flat', [mixh('#' + (s.soul >>> 8).toString(16).padStart(6, '0'), '#4a1020', 0.35)], '#3a1018'));
        f.limb([[...at(a, 1), 0.9], [...at(a + 0.1, l * 0.55), 0.5]], mat('flat', '#ffd07a', '#3a1018'));
      }
  }
}

function shoulder(f: Figure, [x, y]: Pt, s: Stuff, far: boolean): void {
  const k = far ? 0.8 : 1;
  switch (s.cut.arm) {
    case 'cloth':
      f.cloth([[x - 2.6 * k, y - 1.6], [x - 3.4 * k, y + 3.6]], [[x + 2 * k, y - 1.6], [x + 2.4 * k, y + 3]], s.cloth, { folds: 1.4, torn: 0.4, seed: 3, bias: 0.6 });
      f.wire([[x - 2.4 * k, y - 1.4], [x + 1.8 * k, y - 1.4]], s.acc, 2);
      return;
    case 'fur':
      for (const [a, b, r] of [[-2.4, 0.6, 1.7], [1.6, 0.8, 1.6], [-0.4, -0.7, 2]] as const) f.ball(x + a * k, y + b, r * k, r * k, s.main, { bias: 0.4 });
      for (const a of [-3, -1, 1]) f.dot(x + a * k, y + 2.8, s.main, 4);
      return;
    case 'feather':
      for (let i = 0; i < 3; i++) f.poly([[x - 2.6 + i * 1.6, y - 1], [x - 4.6 + i * 1.9, y + 4], [x - 1 + i * 1.6, y + 0.6]], s.main, { round: 1, bias: 0.6 - i * 0.3 });
      f.ball(x, y - 0.4, 2.2 * k, 1.6 * k, s.main, { bias: 0.8 });
      return;
    case 'bone':
      f.ball(x, y + 0.2, 2.6 * k, 2.3 * k, HORN);
      f.dot(x - 1, y + 0.4, HORN, 0);
      f.dot(x + 1, y + 0.4, HORN, 0);
      f.wire([[x - 1, y + 2.4], [x + 1, y + 2.4]], HORN, 1);
      return;
    case 'crystal':
      f.ball(x, y + 0.4, 2.3 * k, 1.9 * k, s.main);
      for (const [a, h] of [[-1.8, 4.6], [0, 5.6], [1.6, 3.6]] as const) f.poly([[x + a - 1, y], [x + a * 1.6, y - h], [x + a + 1, y]], s.main, { round: 0.9, bias: 1 });
      return;
    case 'spike':
      f.ball(x, y + 0.3, 2.7 * k, 2.2 * k, s.main);
      f.limb([[x - 0.8, y - 0.8, 1.1], [x - 2.4, y - 3.4, 0.8], [x - 2.2, y - 5.6, 0.4]], s.main, { bias: 0.6 });
      f.dot(x + 0.5, y + 2.2, s.acc, 2);
      return;
    case 'tower':
      f.poly([[x - 3.6 * k, y - 2.6], [x + 2.8 * k, y - 2.8], [x + 3 * k, y + 2.4], [x - 0.2, y + 3.8], [x - 3.4 * k, y + 2.2]], s.main, { round: 1.8 });
      f.wire([[x - 3.2 * k, y - 2.2], [x + 2.4 * k, y - 2.4]], s.acc, 2);
      f.dot(x - 0.4, y + 0.6, s.acc, 3);
      return;
    case 'plate':
      f.one(() => {
        f.ball(x - 0.2, y + 1.4, 3 * k, 2.2, s.main, { bias: -0.4 });
        f.ball(x, y - 0.3, 2.9 * k, 2, s.main, { bias: 0.4 });
      });
      f.carve([[x - 2.8, y + 1.2], [x + 2.6, y + 1.4]], -1.6);
      f.wire([[x - 2 * k, y + 3], [x + 1.6 * k, y + 3.1]], s.acc, 2);
      return;
    default:
      f.ball(x, y + 0.2, 2.6 * k, 2.3 * k, s.main);
      f.carve([[x - 2.2, y + 1.4], [x + 2, y + 1.6]], -1.3);
      f.dot(x, y - 0.4, s.acc, 3);
  }
}

function motif(f: Figure, b: Joints['body'], s: Stuff): void {
  const { acc, cloth } = s;
  const A = (x: number, y: number, t: number): void => f.dot(...b(x, y), acc, t);
  const W = (t: number, ...q: Pt[]): void => f.wire(q.map(([x, y]) => b(x, y)), acc, t);
  switch (s.cut.chest) {
    case 'strap': return W(1, [-0.7, 0.86], [0.7, 0.24]), A(0, 0.55, 3);
    case 'wrap':
      for (const y of [0.75, 0.52, 0.3]) f.carve([b(-0.8, y + 0.1), b(0.9, y - 0.12)], -1.2);
      return W(2, [-0.6, 0.94], [0.8, 0.62]);
    case 'apron':
      f.poly([b(-0.3, 0.78), b(0.76, 0.76), b(0.86, 0.1), b(-0.4, 0.1)], cloth, { round: 1.4, bias: -0.6 });
      return A(-0.2, 0.74, 3), A(0.66, 0.72, 3), A(0.24, 0.42, 2);
    case 'cross': return W(2, [0.3, 0.84], [0.3, 0.24]), W(2, [-0.1, 0.62], [0.7, 0.62]);
    case 'thorn': return W(1, [-0.6, 0.84], [-0.1, 0.6], [0.4, 0.76], [0.7, 0.5]), W(2, [0.3, 0.4], [0.3, 0.2]), A(-0.1, 0.42, 3), A(0.66, 0.36, 3);
    case 'bell': return W(2, [0.06, 0.4], [0.2, 0.74], [0.42, 0.74], [0.6, 0.4], [0.06, 0.4]), A(0.32, 0.28, 3);
    case 'chain': return W(1, [-0.5, 0.92], [0.3, 0.44], [0.86, 0.9]), A(0.3, 0.36, 3), f.spot(...b(0.3, 0.26), s.hot);
    case 'gem': return f.spot(...b(0.34, 0.64), s.hot), A(0.1, 0.64, 2), A(0.58, 0.64, 2), A(0.34, 0.78, 3), A(0.34, 0.5, 1);
    case 'claw': return W(2, [-0.2, 0.7], [0, 0.3]), W(2, [0.16, 0.72], [0.34, 0.32]), W(2, [0.5, 0.72], [0.66, 0.34]);
    case 'feather':
      for (const [x, y] of [[-0.5, 0.7], [0, 0.7], [0.5, 0.7], [-0.25, 0.46], [0.25, 0.46], [0.6, 0.46]] as const) f.carve([b(x, y), b(x + 0.12, y - 0.12)], -1.4);
      return A(0.4, 0.86, 3);
    case 'ribs':
      for (const y of [0.76, 0.56, 0.36]) f.wire([b(-0.7, y), b(0.1, y - 0.1), b(0.8, y)], HORN, 3), f.carve([b(-0.7, y - 0.1), b(0.8, y - 0.1)], -2);
      return f.wire([b(0.2, 0.84), b(0.2, 0.24)], HORN, 4);
    case 'moon': return W(3, [0.5, 0.82], [0.12, 0.7], [0.08, 0.46], [0.5, 0.32]), A(0.56, 0.58, 1);
    case 'arch': return W(2, [0, 0.24], [0, 0.6], [0.32, 0.8], [0.64, 0.6], [0.64, 0.24]), f.spot(...b(0.32, 0.46), s.eye);
    case 'crack': return [[-0.5, 0.8], [-0.2, 0.62], [0.1, 0.68], [0.36, 0.42], [0.6, 0.5], [0.3, 0.26]].forEach(([x, y], i) => f.spot(...b(x, y), i % 2 ? s.hot : s.eye));
    case 'star': return f.spot(...b(0.32, 0.6), s.hot), A(0.08, 0.6, 2), A(0.56, 0.6, 2), A(0.32, 0.78, 2), A(0.32, 0.42, 2), A(-0.5, 0.36, 3), A(-0.3, 0.82, 1), A(0.7, 0.28, 3);
    case 'candle': return W(2, [0.3, 0.3], [0.3, 0.6]), f.spot(...b(0.3, 0.76), s.hot), A(0, 0.32, 3), A(0.6, 0.32, 3);
    case 'sun':
      for (let i = 0; i < 8; i++) A(0.3 + C(i * 0.785) * 0.42, 0.58 + S(i * 0.785) * 0.2, i % 2 ? 2 : 3);
      return f.spot(...b(0.3, 0.58), hex('#ffffff'));
    case 'regal': return W(3, [-0.6, 0.86], [0.3, 0.3], [0.88, 0.86]), f.spot(...b(0.3, 0.56), hex('#ff5a5a')), A(0.3, 0.7, 2);
    case 'wing': return W(3, [0.3, 0.4], [-0.3, 0.8]), W(3, [0.3, 0.4], [0.84, 0.8]), W(2, [0.3, 0.26], [-0.4, 0.56]), W(2, [0.3, 0.26], [0.84, 0.56]);
    case 'halo':
      for (let i = 0; i < 10; i++) A(0.3 + C(i * 0.628) * 0.46, 0.56 + S(i * 0.628) * 0.24, i > 4 ? 3 : 1);
      return f.spot(...b(0.3, 0.56), s.hot);
    case 'vest':
      f.poly([b(-0.05, 0.9), b(0.6, 0.9), b(0.66, 0.1), b(-0.02, 0.1)], mat('cloth', '#3a0d1c #6e1a2c #a13038 #d05a48'), { round: 1.6 });
      return W(2, [0.3, 0.8], [0.3, 0.3]), W(2, [0.08, 0.62], [0.52, 0.62]);
    case 'wave': return W(2, [-0.7, 0.6], [-0.3, 0.72], [0.1, 0.56], [0.5, 0.7], [0.86, 0.56]), W(1, [-0.6, 0.36], [-0.1, 0.46], [0.3, 0.32], [0.8, 0.42]);
  }
}

function chest(f: Figure, p: Pose, s: Stuff): void {
  if (p.lying) {
    f.poly([[-2, -6.8], [5.6, -7.2], [6.8, -2], [-1, -1.4]], s.main, { round: 2.6 });
    f.carve([[0, -5], [6, -5]], -1.2);
    f.limb([[3, -4.6, 2], [6, -1.7, 1.6], [9.6, -1.1, 1.4]], s.main);
    shoulder(f, [2.6, -5.2], s, false);
    return;
  }
  const j = joints(p),
    b = j.body;
  if (s.cut.back) backpiece(f, p, j, s);
  f.shade = -1;
  f.limb([p3(j.shoulderF, 1.9), p3(j.elbowF, 1.6), p3([lerp(j.elbowF[0], j.handF[0], 0.72), lerp(j.elbowF[1], j.handF[1], 0.72)], 1.4)], s.main);
  f.shade = 0;
  f.poly([b(-1.06, 0.94), b(1, 0.94), b(1.12, 0.56), b(0.8, 0.12), b(-0.84, 0.12), b(-1.1, 0.5)], s.main, { round: 2.8, n: [0.1, -0.14] });
  f.carve([b(-0.7, 0.24), b(0.8, 0.2)], -1);
  motif(f, b, s);
  f.limb([p3(b(-0.86, 0.1), 0.75), p3(b(0.86, 0.08), 0.75)], LEATHER);
  f.dot(...b(0.4, 0.09), s.acc, 3);
  shoulder(f, [j.shoulderF[0] + 0.4, j.shoulderF[1]], s, true);
  // The near arm in the suit's own plate, with a cuff in the accent.
  f.limb([p3(j.shoulderN, 2), p3(j.elbowN, 1.65), p3(j.handN, 1.3)], s.cut.soft ? s.cloth : s.main);
  const cuff = (t: number): Pt => [lerp(j.elbowN[0], j.handN[0], t), lerp(j.elbowN[1], j.handN[1], t)];
  f.limb([p3(cuff(0.25), 1.65), p3(cuff(0.75), 1.4)], s.main, { bias: 0.3 });
  f.dot(...cuff(0.3), s.acc, s.tier > 1 ? 3 : 2);
  f.ball(j.handN[0], j.handN[1], 1.3, 1.25, LEATHER, { bias: 0.6 });
  shoulder(f, j.shoulderN, s, false);
  lampGlow(f, p, j);
}

function leggings(f: Figure, p: Pose, s: Stuff): void {
  if (p.lying) {
    f.limb([[-10, -2.6, 2], [-3, -3.4, 2.5]], s.main);
    f.cloth([[-6, -6.4], [-8, -1.4]], [[0, -6.8], [0, -1.4]], s.cloth, { folds: 2, torn: 0.3, seed: 6, trim: s.acc });
    return;
  }
  const j = joints(p),
    b = j.body,
    L = p.lift ?? 0;
  const leg = (hip: Pt, knee: Pt, ankle: Pt, sh: number): void => {
    f.shade = sh;
    f.limb([p3(hip, 2.4), p3(knee, 1.95)], s.main);
    f.limb([p3(knee, 1.7), p3([lerp(knee[0], ankle[0], 0.45), lerp(knee[1], ankle[1], 0.45)], 1.5)], s.main, { bias: -0.5 });
    f.ball(knee[0] + 0.3, knee[1], 1.9, 1.8, s.main, { bias: 0.5 });
    f.shade = 0;
    f.dot(knee[0] + 0.4, knee[1], s.acc, sh ? 1 : 3);
  };
  const fl = p.flow;
  leg(j.hipF, j.kneeF, j.ankleF, -1);
  const long = s.cut.legs === 'robe' ? 8.4 : s.cut.legs === 'split' ? 6.6 : 4.6;
  if (s.cut.legs === 'robe' || s.cut.legs === 'split')
    f.cloth([b(-0.9, 0.16), [j.hip[0] - 3.8 - fl * 2.6, j.hip[1] + long * 0.6 - L * 2], [j.hip[0] - 4.2 - fl * 5, Math.min(-0.8, j.hip[1] + long - fl * 1.6 - L * 5 + wavy(p, 0, 0.6))]], [b(0.2, 0.14), [j.hip[0] + 0.2 - fl * 2, j.hip[1] + long * 0.7], [j.hip[0] - fl * 3.6, Math.min(-0.8, j.hip[1] + long * 0.94 - L * 4)]], s.cloth, { folds: 1.8, phase: p.wave * 0.5, torn: s.cut.legs === 'split' ? 0.7 : 0.15, seed: 21, trim: s.acc });
  leg(j.hipN, j.kneeN, j.ankleN, 0);
  if (s.cut.legs === 'robe' || s.cut.legs === 'split')
    f.cloth([b(-0.1, 0.14), [j.hip[0] - 0.4 - fl, j.hip[1] + long * 0.72 - L * 3]], [b(0.9, 0.14), [j.hip[0] + 3.6 - fl * 0.6, j.hip[1] + long * 0.66 - L * 3]], s.cloth, { folds: 1.3, phase: 2, torn: 0.15, seed: 22, bias: 0.4, trim: s.acc });
  else if (s.cut.legs === 'fur')
    for (let i = 0; i < 5; i++) f.poly([b(-0.95 + i * 0.4, 0.18), b(-0.95 + i * 0.4 - 0.05, -0.36 - (i % 2) * 0.12), b(-0.5 + i * 0.4, 0.18)], s.main, { round: 1, bias: i % 2 ? 0.6 : 0 });
  else if (s.cut.legs === 'tasset')
    for (const [x0, x1, d] of [[0.2, 1.05, 0], [-1.1, 0.1, 1]] as const) {
      f.poly([b(x0, 0.16), b(x1, 0.16), b(x1 + 0.1, -0.22), b((x0 + x1) / 2, -0.44), b(x0 - 0.1, -0.24)], s.main, { round: 1.5, bias: d ? 0.2 : -0.4 });
      f.wire([b(x0 - 0.06, -0.2), b((x0 + x1) / 2, -0.38), b(x1 + 0.06, -0.2)], s.acc, d ? 2 : 1);
    }
  else f.cloth([b(-0.95, 0.16), b(-1.1, -0.38)], [b(0.95, 0.16), b(1.05, -0.36)], s.cloth, { folds: 2.4, torn: 0.3, seed: 5, bias: 0.3, trim: s.acc });
  lampGlow(f, p, j);
}

function boots(f: Figure, p: Pose, s: Stuff): void {
  if (p.lying) return foot(f, [-9, -2.4], [-13.4, -1.6], 1.35, s.main, s.main, 1.1);
  const j = joints(p);
  const one = (knee: Pt, ankle: Pt, t: number, sh: number): void => {
    f.shade = sh;
    foot(f, knee, ankle, t, s.main, s.cloth, s.cut.soft ? 1.02 : 1.14);
    f.shade = 0;
    const c: Pt = [lerp(knee[0], ankle[0], 0.34), lerp(knee[1], ankle[1], 0.34)];
    f.wire([[c[0] - 1.4, c[1]], [c[0] + 1.4, c[1] + 0.2]], s.acc, sh ? 1 : 2);
    if (s.tier >= 2) f.dot(ankle[0] + 0.4, ankle[1] - 0.6, s.acc, 3);
    if (s.tier >= 3) f.poly([[c[0] - 1.2, c[1] - 0.2], [c[0] - 3, c[1] - 2.6], [c[0] + 0.2, c[1] - 0.8]], s.acc, { round: 1 });
  };
  one(j.kneeF, j.ankleF, p.far[2], -1);
  one(j.kneeN, j.ankleN, p.near[2], 0);
  lampGlow(f, p, j);
}

/** One armour piece on one pose. */
export function paintPiece(f: Figure, p: Pose, piece: Piece, head: { x: number; y: number; quarter: number }): void {
  const s = stuff(piece.suit);
  if (piece.slot === 'helmet') helm(f, head.x, head.y, head.quarter, s, p);
  else if (piece.slot === 'chestplate') chest(f, p, s);
  else if (piece.slot === 'leggings') leggings(f, p, s);
  else boots(f, p, s);
}

// ── Icons ────────────────────────────────────────────────────────────────────
/** A piece laid out for the bag: 24 × 24, in the same shapes and materials as on the body, as large as its cell takes. */
export function pieceIcon(piece: Piece): Pixmap {
  for (const zoom of [2.25, 2, 1.75, 1.5, 1.25, 1]) {
    const p = layOut(piece, zoom);
    let [x0, y0, x1, y1] = [p.w, p.h, -1, -1];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y)) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w <= 24 && h <= 24) return p.crop(x0 - ((24 - w) >> 1), y0 - ((24 - h) >> 1), 24, 24);
  }
  throw new Error(`${piece.id} does not fit its cell`);
}
function layOut(piece: Piece, zoom: number): Pixmap {
  const s = stuff(piece.suit);
  const big = new Figure(64, 64, 32, 32, zoom);
  if (piece.slot === 'helmet') helm(big, 0, 2, 0, { ...s, cut: { ...s.cut } });
  else if (piece.slot === 'chestplate') {
    const b = (x: number, y: number): [number, number] => [x * 4.6, 4.6 - y * 9.6];
    big.poly([b(-0.94, 0.94), b(-0.4, 1), b(0, 0.84), b(0.4, 1), b(0.94, 0.94), b(1.04, 0.5), b(0.8, 0), b(0, -0.12), b(-0.8, 0), b(-1.04, 0.5)], s.main, { round: 3, n: [-0.05, -0.12] });
    motif(big, (x, y) => b(x - 0.3, y), s);
    shoulder(big, [-4.8, -4], s, false);
    shoulder(big, [4.8, -4], s, false);
  } else if (piece.slot === 'leggings') {
    // The legs of a suit are told apart by what hangs over them: plates, a robe, a split coat, fur, or a short skirt.
    const legs = s.cut.legs, long = legs === 'robe' ? 7 : legs === 'split' ? 4.6 : legs === 'tasset' ? 0.6 : -0.8;
    for (const [d, sh] of [[3, -0.4], [-3, 0]] as const) {
      big.shade = sh;
      big.limb([[d * 0.7, -4, 2.6], [d, 1, 2.1], [d, 6, 1.7]], s.cut.soft ? s.cloth : s.main);
      if (!s.cut.soft) big.poly([[d - 2.2, -0.6], [d, -1.8], [d + 2.2, -0.6], [d + 1.6, 2], [d, 3.4], [d - 1.6, 2]], s.main, { round: 1.6, bias: 0.7 });
      big.shade = 0;
      if (s.cut.soft) big.wire([[d - 1.5, 3], [d + 1.5, 3.6]], s.acc, 1);
      else big.carve([[d - 1.4, 4.6], [d + 1.4, 4.6]], -1.4);
    }
    if (legs === 'tasset') {
      for (const x of [-3.5, 3.5, 0]) big.poly([[x - 2.1, -5.6], [x + 2.1, -5.6], [x + 2.4, long - 1.2], [x, long + (x ? 0.4 : 1.8)], [x - 2.4, long - 1.2]], s.main, { round: 1.5, bias: x ? 0 : 0.5 });
      for (const x of [-3.5, 3.5, 0]) big.carve([[x - 1.6, -2.8], [x + 1.6, -2.8]], -1.5);
    } else if (legs === 'split') {
      big.cloth([[-4.6, -6], [-6, long]], [[-0.6, -6], [-2.2, long - 2]], s.cloth, { folds: 1.4, torn: 0.5, seed: 21, trim: s.acc });
      big.cloth([[0.6, -6], [2.2, long - 2]], [[4.6, -6], [6, long]], s.cloth, { folds: 1.4, torn: 0.5, seed: 8, trim: s.acc });
    } else big.cloth([[-4.6, -6], [legs === 'robe' ? -6 : -5, long]], [[4.6, -6], [legs === 'robe' ? 6 : 5, long]], legs === 'fur' ? s.main : s.cloth, { folds: legs === 'robe' ? 3 : 2, torn: legs === 'fur' ? 1.4 : legs === 'robe' ? 0.2 : 0.5, seed: 5, trim: legs === 'fur' ? undefined : s.acc });
    big.limb([[-4.4, -5.8, 0.95], [4.4, -5.8, 0.95]], LEATHER);
    big.poly([[-1.2, -6.8], [1.2, -6.8], [1.2, -4.8], [-1.2, -4.8]], GOLD, { round: 0.8 });
  } else {
    for (const [dx, dy, sh] of [[2.4, -1.4, -0.7], [-2.8, 1.4, 0]] as const) {
      big.shade = sh;
      foot(big, [dx - 0.4, dy - 7.6], [dx, dy + 2.8], 0, s.cut.soft ? LEATHER : s.main, s.cloth, 1.25);
      if (s.cut.soft) big.cloth([[dx - 2.5, dy - 7.4], [dx - 2.9, dy - 4.4]], [[dx + 2, dy - 7.4], [dx + 2.4, dy - 4.4]], s.main, { folds: 1, torn: s.cut.legs === 'fur' ? 1.2 : 0.3, seed: 3 });
      else big.poly([[dx - 2.5, dy - 6.8], [dx - 0.4, dy - 9], [dx + 2.2, dy - 6.8], [dx + 1.4, dy - 4.2], [dx - 1.8, dy - 4.2]], s.main, { round: 1.5, bias: 0.7 });
      big.shade = 0;
      if (s.cut.soft) for (const y of [-2.6, -0.8]) big.wire([[dx - 1.6, dy + y], [dx + 1.6, dy + y + 0.7]], s.acc, sh ? 1 : 2);
      else { big.carve([[dx + 0.8, dy + 3.4], [dx + 1.4, dy + 5]], -1.5); big.wire([[dx - 1.7, dy - 3.6], [dx + 1.6, dy - 3.6]], s.acc, sh ? 1 : 3); }
    }
  }
  return big.finish();
}
