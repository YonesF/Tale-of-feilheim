/**
 * The people of the towns (T-172): the Elder with his bell staff, the Archivist reading by her own candle, the Guild
 * Master in his chain of office and the Smith. Four frames of standing still each: a breath, a blink, and one small
 * habit of their own. They look to the right; the game turns them towards the player.
 */
import { hex, type Pixmap } from '../lib/pixmap.ts';
import { Figure, mat, type Mat, type Pt } from '../lib/figure.ts';

export const FOLK_W = 40;
export const FOLK_H = 38;
export const FOLK_FRAMES = 4;

const S = Math.sin,
  TAU = Math.PI * 2;
const DARK = hex('#0b0910');
const SKIN = mat('flesh', '#3b1f22 #6b3d33 #a06a4e #cc9870 #ecc59a');
const PALE = mat('flesh', '#3a2430 #6d4650 #a87e78 #d6b09c #f1d8bf');
const BEARD = mat('cloth', '#4a4650 #7f7a80 #b0aaa6 #d9d3c6 #f5f0e2');
const GREY = mat('cloth', '#15151d #272833 #3e404d #5a5d69 #7d808a');
const WOOD = mat('leather', '#1c1216 #3d2820 #654531 #8d6845 #b8925f');
const BRASS = mat('metal', '#33201c #6d4722 #aa7a31 #e0b65c #fff0b8');
const VIOLET = mat('cloth', '#150f22 #281b3e #3f2c5e #5b4281 #8468a8');
const INNER = mat('cloth', '#0e0a17 #1a1328 #2a1f3c');
const PAPER = mat('bone', '#6b5642 #a88f68 #d9c79a #f6ecc8');
const COAT = mat('cloth', '#1d0a12 #40121c #6b1f25 #953430 #bd5742');
const FUR = mat('cloth', '#1c1518 #382a2a #5b4640 #83695a #ae947a');
const BOOT = mat('leather', '#120d12 #231a1e #3b2c2c #5a4438 #7f6349');
const APRON = mat('leather', '#1a1012 #35201d #57362a #7c5038 #a3714c');
const SHIRT = mat('cloth', '#181821 #2b2d3a #434758 #626779');
const IRON = mat('metal', '#101119 #232632 #40455a #6a7182 #a3a8ac #e4e0d2');
const HAIR = mat('cloth', '#120c10 #251719 #3f2720 #5f3c2b');
const EMBER = hex('#ffb24a');

function boots(f: Figure, xs: readonly [number, number], m: Mat, leg: Mat, top = -9): void {
  xs.forEach((x, i) => {
    f.shade = i ? 0 : -0.9;
    f.limb([[x, top, 1.9], [x - 0.2, -3.4, 1.6]], leg);
    f.one(() => {
      f.limb([[x - 0.2, -5, 1.9], [x - 0.3, -1.6, 1.6]], m);
      f.limb([[x - 0.2, -1.2, 1.4], [x + 2.4, -0.9, 1.1]], m);
    });
  });
  f.shade = 0;
}

/** Bent under his hood, leaning on the staff that rings when the wind finds it. */
function elder(i: number): Pixmap {
  const f = new Figure(FOLK_W, FOLK_H, 19, FOLK_H - 1);
  const w = (i / FOLK_FRAMES) * TAU,
    b = S(w) * 0.5;
  const hand: Pt = [7.6, -16.4 + b * 0.4];
  // Sandalled feet under the hem.
  for (const [x, s] of [[2.6, -0.8], [-2.6, 0]] as const) {
    f.shade = s;
    f.limb([[x, -1.6, 1.1], [x + 2, -0.9, 0.9]], SKIN);
    f.dot(x + 0.6, -1.6, BOOT, 3);
  }
  f.shade = 0;
  // A bedroll across the small of the back.
  f.limb([[-6.4, -14 + b, 2.1], [-3.2, -12.4 + b, 2.1]], APRON);
  f.carve([[-6, -16 + b], [-5, -12 + b]], 1.4);
  // The robe, worn through at the hem.
  f.cloth([[-3.4, -20 + b], [-5.6, -13], [-6.2, -0.8]], [[3.4, -19 + b], [4.2, -11], [5.2, -0.8]], GREY, { folds: 2.6, phase: 0.6 + S(w) * 0.25, deep: 0.9, torn: 0.28, seed: 6 });
  f.wire([[-5.2, -10.2 + b * 0.5], [0, -9.4 + b * 0.5], [4, -10 + b * 0.5]], WOOD, 3);
  f.wire([[1.4, -9 + b * 0.5], [1.8, -5.4]], WOOD, 2);
  // Shoulder cape with an ember pin.
  f.cloth([[-2.8, -23 + b], [-6.8, -17.4 + b], [-7, -13.6 + b]], [[4, -22.4 + b], [6, -17 + b], [5, -13.8 + b]], GREY, { folds: 2.2, phase: 2 + S(w) * 0.2, deep: 0.8, torn: 0.4, seed: 2, bias: 0.6 });
  // Hood, face and the long beard.
  const x = 2,
    y = Math.round(-26.4 + b);
  f.stamp(['...2344...', '..234554..', '.23455543.', '12344kkk4.', '1233kbbbb3', '1233ksssst', '1233kEsEst', '1223kssstt', '.1223bbbb.', '..122bbbb.'], x - 5, y - 4, {
    1: [GREY, 1], 2: [GREY, 2], 3: [GREY, 3], 4: [GREY, 4], 5: [GREY, 4], k: DARK, b: [BEARD, 3], s: [SKIN, 2], t: [SKIN, 3], E: i === 3 ? [SKIN, 1] : DARK,
  });
  f.dot(x + 4, y + 2.4, SKIN, 4);
  f.poly([[x - 1, y + 4], [x + 5, y + 4], [x + 4.6, y + 9], [x + 2.4, y + 14 + S(w - 0.8) * 0.6], [x + 0.4, y + 10]], BEARD, { round: 2, bias: 0.4 });
  f.carve([[x + 1.4, y + 6], [x + 1.8, y + 12]], -1.4);
  f.carve([[x + 3.4, y + 5], [x + 3, y + 10]], -1);
  f.spot(-1.6, -19 + b, EMBER);
  f.dot(-2.6, -19 + b, BRASS, 2);
  f.dot(-0.6, -19 + b, BRASS, 3);
  // The staff: a crooked branch, a bell in its crook.
  const sway = S(w) * 0.8;
  f.limb([[7.4, -0.6, 0.62], [7.9, -12, 0.75], [7.5, -25, 0.8], [8.6, -30.6, 0.85], [11.6, -32.2, 0.8], [13.2, -29.6, 0.6]], WOOD, { smooth: true, bias: 0.4 });
  f.dot(12.6 + sway * 0.3, -28.4, IRON, 2);
  f.stamp(['.3.', '343', '232', '.k.'], Math.round(11.4 + sway * 0.6), -28, { 2: [BRASS, 2], 3: [BRASS, 3], 4: [BRASS, 4], k: [BRASS, 1] });
  f.limb([[1.6, -18 + b, 2.2], [4.6, -15 + b, 2.1], [6.4, -16 + b * 0.5, 1.7]], GREY, { bias: 0.8 });
  f.ball(hand[0], hand[1], 1.5, 1.3, SKIN, { bias: 0.4 });
  return f.finish();
}

/** Tall and very still in violet, reading by a candle that floats where she needs it. */
function archivist(i: number): Pixmap {
  const f = new Figure(FOLK_W, FOLK_H, 18, FOLK_H - 1);
  const w = (i / FOLK_FRAMES) * TAU,
    b = S(w) * 0.5;
  f.limb([[2.6, -1.2, 1.2], [4.6, -0.8, 0.9]], BOOT);
  // Trailing robe, darker lining where it parts.
  f.cloth([[-2.8, -21 + b], [-4, -12], [-6.8, -0.5]], [[2.8, -21 + b], [3.6, -12], [5, -0.5]], VIOLET, { folds: 2.6, phase: 1 + S(w) * 0.2, deep: 0.95, seed: 4, trim: BRASS, trimRows: 1 });
  f.poly([[1.2, -11.6], [2.6, -11.6], [4, -1.8], [1.6, -1.8]], INNER, { round: 1 });
  // Belt with a ring of keys.
  f.wire([[-3.6, -12.4 + b * 0.5], [0, -11.8 + b * 0.5], [3.4, -12.4 + b * 0.5]], BRASS, 3);
  f.wire([[-2.4, -11.4 + b * 0.5], [-2.4 + S(w) * 0.4, -7.6]], BRASS, 2);
  f.dot(-3.4, -7.8, BRASS, 4);
  f.dot(-1.6, -7.4, BRASS, 3);
  // Mantle.
  f.cloth([[-2.4, -23.4 + b], [-5, -18.8 + b], [-5.2, -15.6 + b]], [[2.8, -23.2 + b], [4.4, -18.8 + b], [3.6, -15.8 + b]], VIOLET, { folds: 1.8, phase: 2.4, deep: 0.7, bias: 0.7, trim: BRASS });
  // The tall hood and the face in its light.
  const x = 0,
    y = Math.round(-27.6 + b);
  f.stamp(['...233....', '..23443...', '.2344443..', '.23444444.', '12344gggg.', '1233khhhh4', '1233khssst', '1233kEsEst', '1223hsssst', '1223hhsmt.', '.122hhkss.', '..1223332.'], x - 5, y - 7, {
    1: [VIOLET, 0], 2: [VIOLET, 1], 3: [VIOLET, 2], 4: [VIOLET, 3], g: [BRASS, 3], h: [HAIR, 2], k: DARK, s: [PALE, 3], t: [PALE, 4], m: [PALE, 1], E: i === 2 ? [PALE, 1] : DARK,
  });
  f.stamp(['.4.', '343', '.2.'], x + 1, y + 5, { 2: [BRASS, 2], 3: [BRASS, 3], 4: [BRASS, 4] });
  // The open tome on her forearm, a ribbon hanging out of it.
  f.limb([[2, -18.6 + b, 2], [4, -14.6 + b, 1.9], [7, -14.4 + b, 1.5]], VIOLET, { bias: 0.5 });
  f.poly([[4.4, -16 + b], [9, -14 + b], [14, -16 + b], [14, -14 + b], [9, -12 + b], [4.4, -14 + b]], APRON, { round: 1 });
  f.poly([[4.8, -18.6 + b], [8.8, -16.6 + b], [8.8, -13.4 + b], [4.8, -15.4 + b]], PAPER, { round: 0 });
  f.poly([[9.2, -16.6 + b], [13.8, -18.6 + b], [13.8, -15.4 + b], [9.2, -13.4 + b]], PAPER, { round: 0, bias: 1 });
  f.carve([[5.4, -16.8 + b], [8, -15.4 + b]], -1.6);
  f.carve([[10.2, -15.4 + b], [13, -16.8 + b]], -1.6);
  f.wire([[8.6, -12.4 + b], [8.8 + S(w) * 0.6, -8.6]], COAT, 3);
  f.ball(6.4, -13.4 + b, 1.2, 1, PALE);
  // Her candle.
  const cy = Math.round(-26.5 + S(w + 1) * 1);
  f.stamp(['34', '23', '23', '12'], 13, cy, { 1: [PAPER, 0], 2: [PAPER, 1], 3: [PAPER, 2], 4: [PAPER, 3] });
  f.stamp([['.f', 'fF', '.f'], ['f.', 'Ff', '.f'], ['.f', '.F', 'ff'], ['.f', 'fF', 'f.']][i], 13, cy - 3, { f: EMBER, F: hex('#fff3c4') });
  f.glow(12, cy + 2, 13, hex('#ff9a4a'), 0.24);
  return f.finish();
}

/** Broad as a door: red coat, fur collar, the guild's chain, both hands on a cane. */
function guildmaster(i: number): Pixmap {
  const f = new Figure(FOLK_W, FOLK_H, 20, FOLK_H - 1);
  const w = (i / FOLK_FRAMES) * TAU,
    b = S(w) * 0.5;
  boots(f, [3.6, -2.8], BOOT, GREY);
  // Coat skirts over the belly.
  f.cloth([[-6, -16 + b], [-7.4, -10], [-7.6, -4.6]], [[6, -16 + b], [7.6, -10], [7, -4.6]], COAT, { folds: 2.6, phase: 0.8 + S(w) * 0.15, deep: 0.8, seed: 3, trim: BRASS, trimRows: 1 });
  f.poly([[1.2, -10], [2.4, -10], [3.4, -4.4], [0.8, -4.4]], INNER, { round: 0 });
  f.ball(0.6, -14.8 + b, 7, 6.6, COAT, { bias: 0.2 });
  f.wire([[1.8, -20 + b], [2.6, -15 + b], [2, -10]], BRASS, 2);
  for (const y of [-17.4, -15, -12.8]) f.dot(3.4, y + b, BRASS, 4);
  f.wire([[-6.4, -11.4 + b * 0.5], [0, -10 + b * 0.5], [6.8, -11.2 + b * 0.5]], BOOT, 3);
  f.stamp(['343', '3k3', '232'], 1, -12, { 2: [BRASS, 2], 3: [BRASS, 3], 4: [BRASS, 4], k: DARK });
  // Fur on the shoulders, gold plates over it.
  f.limb([[-6.4, -21 + b, 2.7], [0, -20.6 + b, 2.9], [6, -21 + b, 2.5]], FUR, { smooth: true });
  for (const [x, y] of [[-7.6, -19.6], [-5, -18.4], [-1.6, -18], [2.6, -18], [5.4, -18.8]] as const) f.ball(x, y + b, 1.3, 1.5, FUR, { bias: -0.6 });
  // Chain of office.
  f.wire([[-3.8, -20 + b], [-1.4, -16.4 + b], [1.6, -15.4 + b], [4.4, -17 + b], [5, -20 + b]], BRASS, 3);
  f.stamp(['.3.', '3r4', '.2.'], 0, Math.round(-16 + b), { 2: [BRASS, 2], 3: [BRASS, 3], 4: [BRASS, 4], r: hex('#e2503c') });
  const x = 0.6,
    y = Math.round(-26.6 + b);
  f.poly([[x - 3, y + 2], [x + 5, y + 1], [x + 5.4, y + 6], [x + 2.6, y + 9.6], [x - 1.4, y + 8]], BEARD, { round: 2.6 });
  f.stamp(['..12333...', '.12344443.', '112233333r', '.gGHHHHHG.', '.bksssss..', '.bkeessee.', '.bbsEstEt.', '.bbssstTt.', '..bbBBBBB.', '..bBkkBBB.'], Math.round(x - 5), y - 6, {
    1: [COAT, 0], 2: [COAT, 1], 3: [COAT, 2], 4: [COAT, 3], r: [COAT, 4], g: [BRASS, 1], G: [BRASS, 2], H: [BRASS, 3], k: [SKIN, 0], s: [SKIN, 2], t: [SKIN, 3], T: [SKIN, 4], b: [BEARD, 1], B: [BEARD, 3], e: [BEARD, 2], E: i === 1 ? [SKIN, 1] : DARK,
  });
  f.carve([[x + 0.6, y + 5], [x + 1.4, y + 8.6]], -1.2);
  f.carve([[x + 3.4, y + 4.6], [x + 3.2, y + 8]], -1);
  // A feather in the hat.
  f.limb([[-3.4, y - 4, 0.8], [-6.4, y - 7.4, 1], [-8.6 + S(w) * 0.5, y - 7.6, 0.4]], BEARD, { smooth: true, bias: 0.2 });
  // Cane and sleeves.
  f.wire([[10.4, -0.6], [10.4, -14]], WOOD, 2);
  f.stamp(['.34.', '3455', '1343', '.12.'], 9, -18, { 1: [BRASS, 0], 2: [BRASS, 1], 3: [BRASS, 2], 4: [BRASS, 3], 5: [BRASS, 4] });
  f.limb([[5.6, -19 + b, 2.6], [7.6, -14.4 + b, 2.4], [9, -13.6, 1.8]], COAT, { bias: -0.4 });
  f.limb([[-6.4, -19 + b, 3], [-4.6, -12.4 + b, 2.7], [6, -13 + b * 0.4, 2.1]], COAT, { bias: 0.8 });
  f.limb([[5.4, -13 + b * 0.4, 2], [7, -13.2, 1.8]], FUR);
  f.ball(9.6, -13.8, 1.8, 1.5, SKIN, { bias: 0.4 });
  f.dot(10.6, -13.6, BRASS, 4);
  // The near shoulder's gold cap.
  f.ball(-6.6, -20 + b, 3.6, 2.6, BRASS, { bias: -0.3 });
  f.carve([[-9.6, -19 + b], [-6.6, -18.4 + b], [-3.6, -19 + b]], -1.2);
  return f.finish();
}

/** Bare arms black to the elbow, the big hammer over a shoulder, the forge still in his eyes. */
function smith(i: number): Pixmap {
  const f = new Figure(FOLK_W, FOLK_H, 20, FOLK_H - 1);
  const w = (i / FOLK_FRAMES) * TAU,
    b = S(w) * 0.5;
  boots(f, [4, -3.2], BOOT, SHIRT, -11);
  // Far fist on the hip.
  f.shade = -0.7;
  f.limb([[5.4, -20 + b, 2.6], [8.8, -15.6 + b, 2.1]], SKIN);
  f.limb([[8.8, -15.6 + b, 2.2], [6, -11.6, 1.7]], SKIN, { bias: -0.8 });
  f.shade = 0;
  // Barrel chest under the shirt, the scarred apron over it.
  f.poly([[-5.8, -21.6 + b], [5.6, -21.6 + b], [5.2, -15], [4.4, -9.4], [-4.4, -9.4], [-5.4, -15]], SHIRT, { round: 4 });
  f.cloth([[-2, -20.4 + b], [-3.4, -12.6], [-4.4, -3.8]], [[5.2, -20.4 + b], [5, -12.6], [5.4, -3.8]], APRON, { folds: 1.2, phase: 0.4 + S(w) * 0.1, deep: 0.5, torn: 0.12, seed: 5, bias: 0.4 });
  f.carve([[-1.6, -19 + b], [4.6, -19 + b]], 1);
  f.wire([[-1.8, -20 + b], [-3.4, -22.6 + b]], BOOT, 3);
  f.wire([[4.6, -20 + b], [4.6, -22.6 + b]], BOOT, 2);
  f.wire([[-4.6, -11.6], [0, -10.8], [5, -11.6]], BOOT, 3);
  f.dot(1, -10.8, IRON, 5);
  for (const [x, y] of [[0, -7.4], [2.4, -14], [3.4, -6]] as const) f.carve([[x, y], [x + 1.4, y + 1]], -1.4);
  // Tongs through the belt.
  f.wire([[-2.4, -12.6], [-3, -5.4]], IRON, 3);
  f.wire([[-1.4, -12.4], [-3.6, -6]], IRON, 2);
  // The hammer rides behind the neck: haft up over the near shoulder.
  f.limb([[-3.6, -17 + b, 0.8], [-9.4, -27.4 + b, 0.8]], WOOD, { bias: 0.6 });
  f.one(() => {
    f.poly([[-14.4, -28.6 + b], [-8, -32.4 + b], [-5.2, -27.8 + b], [-11.8, -24 + b]], IRON, { round: 2.4, bias: 0.2 });
  });
  f.carve([[-12.8, -29 + b], [-10.4, -25 + b]], -1.4);
  f.carve([[-8.4, -31.6 + b], [-6, -27.6 + b]], -1.4);
  // Head: cropped, soot on the brow, a cloth band and a short black beard.
  const x = 1,
    y = Math.round(-26 + b);
  f.limb([[x - 0.4, y + 3, 2.4], [x - 0.2, y + 6, 2.8]], SKIN, { bias: -0.6 });
  f.stamp(['...1221...', '..122332..', '.1rRRRRRr.', '.12sssstt.', '.1kksskkt.', '.1ssEstEt.', '.11ssstTt.', '.11hhhhhh.', '..1hhkkh..', '...1hhh...'], x - 5, y - 6, {
    1: [HAIR, 1], 2: [HAIR, 2], 3: [HAIR, 3], h: [HAIR, 2], r: [COAT, 1], R: [COAT, 3], s: [SKIN, 2], t: [SKIN, 3], T: [SKIN, 4], k: [HAIR, 1], E: i === 0 ? [SKIN, 1] : DARK,
  });
  // The near arm: a shoulder like an anvil, a glove at the haft.
  f.limb([[-5.8, -20 + b, 3.2], [-7.4, -16.4 + b, 2.8], [-7.6, -14.6 + b, 2.4]], SKIN);
  f.limb([[-7.6, -14.8 + b, 2.4], [-4.8, -17.4 + b, 1.9]], SKIN, { bias: 0.4 });
  f.carve([[-5, -18 + b], [-6.4, -15.8 + b]], -1);
  f.limb([[-5.8, -16.6 + b, 2.2], [-4.2, -18 + b, 1.9]], APRON, { bias: 0.4 });
  return f.finish();
}

export function npcFrames(): Record<string, Pixmap[]> {
  const four = (paint: (i: number) => Pixmap): Pixmap[] => Array.from({ length: FOLK_FRAMES }, (_, i) => paint(i));
  return { elder: four(elder), archivist: four(archivist), guildmaster: four(guildmaster), smith: four(smith) };
}
