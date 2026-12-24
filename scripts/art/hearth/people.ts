/**
 * The lost and the found (T-176). Everybody who comes to the stall is drawn twice from one description: as the Forgetting
 * left them, all ash and a light where the face was, and as they are again once somebody has remembered them.
 * Facing right, the ground at y = 0. Poses: idle 4, walk 6, work 2, sit 1.
 */
import { hex, type Pixmap } from '../../lib/pixmap.ts';
import { elbow, Figure, lerp, mat, type Mat, type Pt, type Pt3 } from '../../lib/figure.ts';
import { p3, step } from '../rig.ts';

const { sin: S, cos: C, PI, abs } = Math;
const DARK = hex('#0b0910');
const WHITE = hex('#fffdf4');
export const PERSON_POSES = 13;
interface Kit { skin: Mat; hair: Mat; coat: Mat; under: Mat; trim: Mat; shoe: Mat }
interface Look { k: Kit; /** Height and breadth: 1 is common. */ h: number; b: number; skirt: number; stoop?: number; hat?: (q: Head) => void; hold?: (f: Figure, h: Pt, a: Moment, k: Kit) => void; dress?: (f: Figure, a: Moment, x: number, y: number, k: Kit) => void }
interface Moment { w: number; step: number; work: number; sit: boolean; lost: boolean }
interface Head { f: Figure; x: number; y: number; k: Kit; a: Moment }

const FAIR = mat('flesh', '#3f1f28 #85483f #c47f5c #ecb585 #ffdcae');
const ROSY = mat('flesh', '#451f28 #94503f #cf8258 #f2b07c #ffd9a8');
const TAN = mat('flesh', '#331a1f #6d3b31 #a66b48 #d0986a #efc592');
const DEEP = mat('flesh', '#1d1018 #472426 #774232 #a66847 #cf9668');
const WHITEHAIR = mat('cloth', '#4c4658 #858092 #b9b4bd #e2ddd6 #fffaea');
const BLACK = mat('cloth', '#0a0810 #1a1622 #302a38 #4e4654 #787080');
const RED = mat('cloth', '#3a0f16 #7a2419 #b8471f #e47a34 #ffb765');
const BROWN = mat('cloth', '#1e1012 #40241e #6b4230 #966448 #c49270');
const GOLDEN = mat('cloth', '#5a2412 #a5541b #e0902c #ffc956 #fff0a4');
const LINEN = mat('cloth', '#453640 #83706c #bda78e #ead9b2 #fffbe0');
const CRIMSON = mat('cloth', '#200a12 #47121c #7a2226 #ab3b32 #d9674a');
const PINE = mat('cloth', '#0c1a1a #1a3630 #305644 #54805a #8fb277');
const VIOLET = mat('cloth', '#160f24 #2b1d42 #473266 #6b4d92 #9c7cc0');
const TEAL = mat('cloth', '#08181f #113440 #1f5a64 #3b8a88 #7cc4b0');
const NIGHT = mat('cloth', '#0c0e22 #1a2046 #2f3c78 #5068b0 #8ea9e4');
const PLUM = mat('cloth', '#1f0a1e #4a163c #83285a #bd4876 #ee8398');
const MUSTARD = mat('cloth', '#2a180c #5a3814 #94641e #c8962e #f0ca5e');
const SLATE = mat('cloth', '#14161e #2a2e3a #474d5a #6c7480 #a0a6aa');
const HIDE = mat('leather', '#1a1012 #35201d #57362a #7c5038 #a3714c');
const BOOT = mat('leather', '#120d12 #231a1e #3b2c2c #5a4438 #7f6349');
const BRASS = mat('metal', '#33201c #6d4722 #aa7a31 #e0b65c #fff0b8');
const IRON = mat('metal', '#101119 #262632 #474a58 #757a86 #b0b1b0 #ece7d8');
const WOOD = mat('leather', '#1c1216 #3d2820 #654531 #8d6845 #b8925f');
const PAPER = mat('bone', '#6b5642 #a88f68 #d9c79a #f6ecc8 #fffbe6');
const FIRE = mat('gem', '#4a0f08 #982409 #dc4f12 #ff8a28 #ffc862 #fff4c0');
const A1 = mat('cloth', '#1a1820 #35323c #5a5660 #87828a #b6b0b2');
const A2 = mat('cloth', '#24222a #45424c #6e6a74 #9c979c #cac4c2');
const A3 = mat('cloth', '#111016 #26242c #423f48 #686470 #969098');
const ASHEN: Kit = { skin: A2, hair: A3, coat: A1, under: A3, trim: A2, shoe: A3 };
const ash = (m: Mat, a: Moment): Mat => (a.lost ? (m === LINEN || m === WHITEHAIR || m === PAPER || m === BRASS ? A2 : m === BLACK || m === BOOT || m === IRON ? A3 : A1) : m);

const locks = (q: Head, m: Mat, o: { back?: number; bun?: number; top?: number } = {}): void => { const M = ash(m, q.a); const { f, x, y } = q; f.poly([[x - 3.2, y + 1 + (o.back ?? 0)], [x - 4.2, y - 1], [x - 3.4, y - 4], [x, y - 5 - (o.top ?? 0)], [x + 3, y - 3.8], [x + 3.4, y - 2], [x + 0.6, y - 2.4], [x - 1, y - 0.6], [x - 1.4, y + 1.6 + (o.back ?? 0)]], M, { round: 1.6 }); if (o.bun) f.ball(x - 3.6, y - 3.4, o.bun, o.bun, M, { bias: 0.4 }); };
const beard = (q: Head, m: Mat, l: number): void => q.f.poly([[q.x - 1.6, q.y + 0.8], [q.x + 3.6, q.y + 0.8], [q.x + 3.4, q.y + 2 + l * 0.5], [q.x + 1.4, q.y + 2 + l], [q.x - 1.2, q.y + 1.6 + l * 0.5]], ash(m, q.a), { round: 1.4, bias: 0.3 });
const brim = (q: Head, m: Mat, w: number, h: number, band?: Mat): void => { const { f, x, y, a } = q; f.poly([[x - w * 0.52, y - 2.8], [x - w * 0.42, y - 2.8 - h], [x + w * 0.3, y - 3.2 - h], [x + w * 0.42, y - 3]], ash(m, a), { round: 1.6 }); f.limb([[x - w, y - 2.2, 0.8], [x, y - 3, 1], [x + w, y - 2.4, 0.7]], ash(m, a), { smooth: true, bias: 0.6 }); if (band) f.wire([[x - w * 0.46, y - 3.8], [x + w * 0.38, y - 4]], ash(band, a), 3); };

const L = (k: Partial<Kit>, o: Partial<Look>): Look => ({ k: { skin: FAIR, hair: BROWN, coat: SLATE, under: LINEN, trim: BRASS, shoe: BOOT, ...k }, h: 1, b: 1, skirt: 0, ...o });
const apron = (m: Mat, w = 1): Look['dress'] => (f, a, x, y) => f.cloth([[x - 1.6 * w, y - 4], [x - 2.2 * w, y + 5]], [[x + 3.6, y - 4], [x + 4.4, y + 5]], ash(m, a), { folds: 1.4, phase: a.w * 0.3, seed: 3, bias: 0.5 });
export const LOOKS: Record<string, Look> = {
  halla: L({ skin: ROSY, hair: WHITEHAIR, coat: CRIMSON }, { h: 0.88, b: 1.32, skirt: 1, dress: apron(LINEN, 1.2), hat: (q) => { locks(q, WHITEHAIR, { bun: 2.2 }); q.f.poly([[q.x - 4, q.y - 2.6], [q.x - 3, q.y - 5.4], [q.x + 1.6, q.y - 5.8], [q.x + 3.4, q.y - 3.4]], ash(LINEN, q.a), { round: 1.4 }); }, hold: (f, h, a) => { f.limb([[h[0], h[1], 0.7], [h[0] + 3.4, h[1] - 5.4, 0.7]], ash(WOOD, a)); f.ball(h[0] + 4, h[1] - 6.4, 1.8, 1.5, ash(BRASS, a), { bias: 0.4 }); } }),
  wick: L({ skin: FAIR, hair: BROWN, coat: NIGHT }, { h: 1.1, b: 0.82, hat: (q) => { locks(q, BROWN); brim(q, BLACK, 4.4, 5.4, GOLDEN); }, hold: (f, h, a) => { f.limb([[h[0] - 1, h[1] + 8, 0.6], [h[0] + 2, h[1] - 16, 0.6]], ash(WOOD, a)); f.poly([[h[0] + 0.4, h[1] - 16], [h[0] + 4, h[1] - 16], [h[0] + 3.4, h[1] - 20.4], [h[0] + 1, h[1] - 20.4]], ash(BRASS, a), { round: 1 }); if (!a.lost) { f.ball(h[0] + 2.2, h[1] - 18, 1.2, 1.5, FIRE, { bias: 2 }); f.glow(h[0] + 2.2, h[1] - 18, 7, hex('#ffd98a'), 0.3); } } }),
  tamsin: L({ skin: DEEP, hair: BLACK, coat: PINE }, { h: 0.96, skirt: 0.8, dress: apron(HIDE), hat: (q) => { locks(q, BLACK, { back: 4 }); brim(q, GOLDEN, 6, 2.8, CRIMSON); }, hold: (f, h, a) => { f.poly([[h[0] - 1, h[1]], [h[0] + 5, h[1]], [h[0] + 4, h[1] + 4], [h[0], h[1] + 4]], ash(BRASS, a), { round: 1.2 }); f.limb([[h[0] + 4.6, h[1] + 3, 0.6], [h[0] + 7.6, h[1] - 0.6, 0.6]], ash(BRASS, a)); } }),
  orrin: L({ skin: TAN, hair: BLACK, coat: HIDE }, { h: 0.98, b: 1.24, stoop: 1.6, hat: (q) => { locks(q, BLACK); beard(q, BLACK, 4.4); q.f.poly([[q.x - 4.2, q.y - 2.2], [q.x - 3, q.y - 5.6], [q.x + 1.8, q.y - 6], [q.x + 4.4, q.y - 2.6]], ash(IRON, q.a), { round: 1.8 }); if (!q.a.lost) { q.f.spot(q.x + 3.4, q.y - 4, hex('#fff3c4')); q.f.glow(q.x + 4, q.y - 4, 6, hex('#ffd98a'), 0.3); } }, hold: (f, h, a) => { f.limb([[h[0] - 4, h[1] + 5, 0.8], [h[0] + 3, h[1] - 6, 0.8]], ash(WOOD, a)); f.limb([[h[0] - 1.4, h[1] - 8.4, 0.5], [h[0] + 3.4, h[1] - 6.8, 1.1], [h[0] + 7, h[1] - 2.4, 0.4]], ash(IRON, a), { smooth: true, bias: 0.6 }); } }),
  ebba: L({ skin: FAIR, hair: GOLDEN, coat: LINEN, trim: NIGHT }, { h: 1.02, b: 0.94, skirt: 1.1, hat: (q) => { q.f.poly([[q.x - 4.6, q.y + 5], [q.x - 4.6, q.y - 1.6], [q.x - 1.6, q.y - 5.4], [q.x + 2.6, q.y - 4.8], [q.x + 3.4, q.y - 2.6], [q.x, q.y - 2.4], [q.x - 1.4, q.y + 4]], ash(NIGHT, q.a), { round: 1.8 }); q.f.wire([[q.x - 1.4, q.y - 3.6], [q.x + 3.2, q.y - 3]], ash(LINEN, q.a), 4); }, dress: (f, a, x, y) => { f.wire([[x - 2, y - 5], [x + 0.6, y - 1], [x + 2.6, y - 5]], ash(BRASS, a), 4); f.dot(x + 0.6, y, ash(BRASS, a), 5); }, hold: (f, h, a) => { f.poly([[h[0] - 0.6, h[1] - 3], [h[0] + 4, h[1] - 3.4], [h[0] + 4.4, h[1] + 2], [h[0] - 0.2, h[1] + 2.4]], ash(CRIMSON, a), { round: 0.8 }); f.wire([[h[0] + 0.6, h[1] - 1], [h[0] + 3, h[1] - 1.2]], ash(BRASS, a), 4); } }),
  jory: L({ skin: TAN, hair: RED, coat: MUSTARD }, { h: 1, b: 1.06, hat: (q) => { locks(q, RED); q.f.limb([[q.x + 1, q.y + 1.6, 0.8], [q.x + 4.4, q.y + 1.4, 0.7], [q.x + 6, q.y + 0.2, 0.3]], ash(RED, q.a), { smooth: true }); brim(q, PINE, 5, 2.6); q.f.limb([[q.x - 1.6, q.y - 5, 0.6], [q.x - 5, q.y - 9.4, 0.4]], ash(CRIMSON, q.a), { bias: 0.8 }); }, dress: (f, a, x, y) => { f.poly([[x - 9.4, y - 7], [x - 3.4, y - 7.6], [x - 3, y + 4], [x - 9, y + 4.6]], ash(HIDE, a), { round: 2.2 }); f.limb([[x - 9, y - 8.6, 1.4], [x - 3.6, y - 9, 1.4]], ash(CRIMSON, a)); for (const [q, m] of [[-8.6, BRASS], [-5.6, IRON]] as const) f.limb([[x + q, y + 4, 0.4], [x + q, y + 7 + S(a.w + q) * 0.4, 0.9]], ash(m, a)); }, hold: (f, h, a) => f.limb([[h[0], h[1] - 12, 0.7], [h[0] + 0.6, h[1] + 9, 0.7]], ash(WOOD, a)) }),
  maren: L({ skin: DEEP, hair: WHITEHAIR, coat: TEAL }, { h: 1.02, b: 0.9, hat: (q) => { locks(q, WHITEHAIR, { back: 2, bun: 1.8 }); if (!q.a.lost) { for (const x of [0.8, 3.4]) q.f.spot(q.x + x, q.y - 0.2, hex('#bfe4f0')); q.f.wire([[q.x - 2, q.y - 0.8], [q.x + 4, q.y - 0.8]], BRASS, 4); } }, dress: (f, a, x, y) => { f.limb([[x - 6, y - 11, 1.3], [x - 3, y + 3, 1.3]], ash(PAPER, a)); f.limb([[x - 6.2, y - 11.6, 1.6], [x - 6, y - 10.6, 1.6]], ash(CRIMSON, a)); }, hold: (f, h, a) => { f.poly([[h[0] - 2, h[1] - 4], [h[0] + 5, h[1] - 5], [h[0] + 5.6, h[1] + 1.6], [h[0] - 1.4, h[1] + 2.4]], ash(PAPER, a), { round: 0.4 }); f.wire([[h[0], h[1] - 1], [h[0] + 2, h[1] - 2.6], [h[0] + 4, h[1] - 0.4]], ash(CRIMSON, a), 2); } }),
  bertil: L({ skin: ROSY, hair: WHITEHAIR, coat: SLATE, under: CRIMSON }, { h: 0.86, b: 1.1, stoop: 1, dress: apron(HIDE), hat: (q) => { q.f.ball(q.x - 3.4, q.y - 0.4, 1.8, 2, ash(WHITEHAIR, q.a)); q.f.limb([[q.x + 1, q.y + 1.8, 1.1], [q.x + 4, q.y + 2, 0.9]], ash(WHITEHAIR, q.a), { bias: 0.6 }); q.f.wire([[q.x - 4, q.y - 3], [q.x + 3.4, q.y - 3.2]], ash(HIDE, q.a), 2); q.f.ball(q.x + 2.4, q.y - 3, 1.7, 1.6, ash(BRASS, q.a)); if (!q.a.lost) q.f.spot(q.x + 2.6, q.y - 3.2, hex('#a8f0e0')); }, hold: (f, h, a) => { f.ball(h[0] + 2, h[1] - 0.6, 2.6, 2.6, ash(BRASS, a)); f.ball(h[0] + 2, h[1] - 0.6, 1.6, 1.6, ash(PAPER, a), { bias: 0.8 }); f.spot(h[0] + 2, h[1] - 0.6, DARK); } }),
  isolde: L({ skin: FAIR, hair: BLACK, coat: PLUM }, { h: 1.02, b: 0.88, skirt: 1.2, hat: (q) => { locks(q, BLACK, { bun: 2.4, top: 0.6 }); q.f.wire([[q.x - 5.6, q.y - 5], [q.x - 1.8, q.y - 2.4]], ash(BRASS, q.a), 4); }, dress: (f, a, x, y) => { f.limb([[x - 4, y - 8, 0.8], [x - 1, y - 3, 0.7], [x + 4, y - 7.4, 0.8]], ash(LINEN, a), { smooth: true, bias: 0.6 }); }, hold: (f, h, a) => { f.poly([[h[0] - 1, h[1] - 2], [h[0] + 5, h[1] - 1.4], [h[0] + 4 + S(a.w) * 0.5, h[1] + 6], [h[0] - 0.4, h[1] + 5]], ash(CRIMSON, a), { round: 1 }); f.limb([[h[0], h[1] - 1, 0.35], [h[0] + 3.4, h[1] - 5, 0.3]], ash(IRON, a), { bias: 1 }); } }),
  garrick: L({ skin: TAN, hair: BROWN, coat: IRON, under: CRIMSON }, { h: 1.12, b: 1.22, hat: (q) => { locks(q, BROWN); beard(q, BROWN, 2.4); if (!q.a.lost) q.f.carve([[q.x + 1.6, q.y - 2.4], [q.x + 2.6, q.y + 1.4]], -1); }, dress: (f, a, x, y) => { f.poly([[x - 4.6, y - 9], [x + 4.6, y - 9], [x + 3.8, y + 5], [x - 3.8, y + 5]], ash(CRIMSON, a), { round: 1.4, bias: 0.2 }); f.ball(x + 0.4, y - 3.6, 2, 2, ash(BRASS, a), { bias: 0.5 }); f.limb([[x - 4, y + 1.6, 0.8], [x + 4, y + 1.6, 0.8]], ash(HIDE, a)); }, hold: (f, h, a) => { f.limb([[h[0], h[1] - 18, 0.7], [h[0] + 0.4, h[1] + 9, 0.7]], ash(WOOD, a)); f.poly([[h[0] - 1.6, h[1] - 17.6], [h[0], h[1] - 23.4], [h[0] + 1.6, h[1] - 17.6]], ash(IRON, a), { round: 0.8, bias: 1 }); } }),
  liv: L({ skin: ROSY, hair: GOLDEN, coat: MUSTARD, under: LINEN }, { h: 0.98, b: 1.2, skirt: 0.9, dress: apron(CRIMSON), hat: (q) => { locks(q, GOLDEN, { back: 1 }); for (let i = 0; i < 4; i++) q.f.ball(q.x - 4 - (i % 2) * 0.7, q.y + 1.4 + i * 1.8, 1.4, 1.2, ash(GOLDEN, q.a), { bias: i % 2 ? -0.3 : 0.5 }); if (!q.a.lost) { q.f.spot(q.x - 5 + S(q.a.w) * 2, q.y - 7 + C(q.a.w) * 1.4, hex('#ffd84a')); q.f.spot(q.x - 4 + S(q.a.w) * 2, q.y - 7 + C(q.a.w) * 1.4, DARK); } }, hold: (f, h, a) => { f.poly([[h[0], h[1] - 3], [h[0] + 4.4, h[1] - 3], [h[0] + 4, h[1] + 2.4], [h[0] + 0.4, h[1] + 2.4]], ash(WOOD, a), { round: 1.2 }); for (const x of [0.6, 2.2, 3.8]) f.ball(h[0] + x, h[1] - 3.4, 1.1, 0.9, ash(LINEN, a), { bias: 1 }); } }),
  corvin: L({ skin: FAIR, hair: BLACK, coat: VIOLET, under: LINEN }, { h: 1.04, b: 0.84, hat: (q) => { locks(q, BLACK, { back: 3, top: 0.6 }); q.f.limb([[q.x + 2, q.y - 4, 0.9], [q.x + 4, q.y - 1.6, 0.5]], ash(BLACK, q.a), { bias: 0.4 }); }, dress: (f, a, x, y) => { f.poly([[x - 3.6, y + 1], [x - 1, y + 1], [x - 5, y + 10], [x - 7, y + 9]], ash(VIOLET, a), { round: 1 }); f.poly([[x + 0.4, y - 9], [x + 3.2, y - 8.6], [x + 2.4, y - 5]], ash(LINEN, a), { round: 0.8, bias: 1 }); }, hold: (f, h, a) => { const s = a.work ? (a.work === 1 ? -3 : 3) : 0; f.ball(h[0] - 1, h[1] - 6, 2.6, 2.1, ash(CRIMSON, a), { rot: -0.4 }); f.ball(h[0] + 1.6, h[1] - 7.2, 2, 1.6, ash(CRIMSON, a), { rot: -0.4 }); f.limb([[h[0] + 2.4, h[1] - 7.6, 0.6], [h[0] + 7, h[1] - 9.4, 0.5]], ash(WOOD, a)); f.limb([[h[0] + 2 + s, h[1] + 1.6, 0.35], [h[0] + s * 0.6, h[1] - 11, 0.35]], ash(LINEN, a), { bias: 1 }); } }),
  // Those who only pass through; nobody has remembered them yet.
  'guest-shawl': L({ coat: CRIMSON }, { h: 0.92, b: 1.05, skirt: 1.2, stoop: 1.4, hat: (q) => q.f.poly([[q.x - 4.6, q.y + 5], [q.x - 4.6, q.y - 2], [q.x - 1, q.y - 5.4], [q.x + 3, q.y - 4], [q.x + 3.6, q.y - 1.8], [q.x, q.y - 2], [q.x - 1, q.y + 4]], ash(NIGHT, q.a), { round: 1.8 }), hold: (f, h, a) => { f.poly([[h[0] - 2, h[1] + 1], [h[0] + 3.6, h[1] + 1], [h[0] + 3, h[1] + 5], [h[0] - 1.4, h[1] + 5]], ash(WOOD, a), { round: 1 }); f.wire([[h[0] - 1.6, h[1] + 1], [h[0] + 0.8, h[1] - 2], [h[0] + 3.2, h[1] + 1]], ash(WOOD, a), 3); } }),
  'guest-tall': L({ coat: NIGHT }, { h: 1.18, b: 0.84, hat: (q) => { locks(q, BLACK); brim(q, BLACK, 5.2, 3.6); } }),
  'guest-child': L({ coat: MUSTARD }, { h: 0.62, b: 0.86, hat: (q) => { locks(q, RED); q.f.poly([[q.x - 3.6, q.y - 2.6], [q.x - 1, q.y - 7], [q.x + 3.4, q.y - 3]], ash(PINE, q.a), { round: 1.2 }); q.f.ball(q.x - 1.2, q.y - 7.2, 1.2, 1.2, ash(LINEN, q.a)); } }),
  'guest-old': L({ coat: SLATE }, { h: 0.88, b: 1, stoop: 2.6, hat: (q) => { q.f.ball(q.x - 3, q.y - 0.4, 1.8, 2, ash(WHITEHAIR, q.a)); beard(q, WHITEHAIR, 5); }, hold: (f, h, a) => f.limb([[h[0] - 0.6, h[1] - 3, 0.9], [h[0] + 1, h[1] - 2.6, 0.7], [h[0] + 1.4, h[1] + 9, 0.6]], ash(WOOD, a), { smooth: true }) }),
  'guest-broad': L({ coat: HIDE }, { h: 1.04, b: 1.4, hat: (q) => { locks(q, BROWN); beard(q, BROWN, 3); brim(q, HIDE, 4.6, 2); } }),
  'guest-lady': L({ coat: VIOLET }, { h: 1.04, b: 0.86, skirt: 1.4, hat: (q) => { locks(q, GOLDEN, { bun: 2.6, top: 1 }); q.f.limb([[q.x - 1, q.y - 5, 0.6], [q.x - 3, q.y - 10, 0.4]], ash(CRIMSON, q.a), { bias: 0.6 }); } }),
};
export function moment(frame: number, lost: boolean): Moment {
  if (frame < 4) return { w: (frame / 4) * PI * 2, step: -1, work: 0, sit: false, lost };
  if (frame < 10) return { w: ((frame - 4) / 6) * PI * 2, step: (frame - 4) / 6, work: 0, sit: false, lost };
  return frame < 12 ? { w: frame - 10, step: -1, work: frame - 9, sit: false, lost } : { w: 0, step: -1, work: 0, sit: true, lost };
}
export function paintPerson(id: string, frame: number, lost: boolean, zoom = 1): { img: Pixmap; ox: number; oy: number } {
  const q = LOOKS[id]!;
  const f = new Figure(Math.ceil(56 * zoom), Math.ceil(60 * zoom), Math.round(28 * zoom), Math.round(50 * zoom), zoom);
  const a = moment(frame, lost);
  const k = lost ? ASHEN : q.k;
  const { h, b } = q;
  const y = a.sit ? 4 : S(a.w) * 0.35 + (a.step >= 0 ? -abs(S(a.w)) * 0.7 : 0);
  const lean = (q.stoop ?? 0) + (a.work === 2 ? 1 : 0) + (a.step >= 0 ? 0.6 : 0);
  const hip = -10.4 * h + y;
  const top = hip - 9.6 * h;
  const ft = (o: number): Pt3 => { if (a.sit) return [6 + o * 2, 0, 0]; if (a.step < 0) return [o ? 1.8 : -1.8, 0, 0]; const s = step(a.step + o * 0.5, 4.4 * h, 2.2); return [s[0], s[1], 0]; };
  const legs = (o: number, bias: number): void => { const p = ft(o); const H: Pt = [o ? 0.9 : -0.9, hip]; const K = elbow(H, [p[0], p[1] - 1.2], 5 * h, 5 * h, -1); f.limb([p3(H, 1.8 * b), p3(K, 1.4), p3([p[0], p[1] - 1.2], 1.1)], ash(k.under === LINEN ? HIDE : k.under, a), { smooth: true, bias }); f.limb([[p[0] - 0.6, p[1] - 0.9, 1], [p[0] + 1.8, p[1] - 0.8, 0.9]], k.shoe, { bias }); };
  const hand: Pt = a.work ? [lean + 6 * h, top + (a.work === 1 ? 3 : 6.4)] : a.step >= 0 ? [lean + 3 - S(a.w) * 2.4, top + 9.4 * h] : [lean + 4.4, top + 8.6 * h + S(a.w) * 0.3];
  const arms = (near: boolean): void => { const sh: Pt = [lean * 0.7 + (near ? -1.6 : 1.8) * b, top + 1.8]; const H: Pt = near ? hand : [lean + 3.4 + S(a.w) * (a.step >= 0 ? 2.4 : 0) + (a.work ? 3 : 0), top + 8.4 * h - (a.work ? 2 : 0)]; const E = elbow(sh, H, 5 * h, 5 * h, 1); f.limb([p3(sh, 1.7 * Math.sqrt(b)), p3(E, 1.4), p3([lerp(E[0], H[0], 0.8), lerp(E[1], H[1], 0.8)], 1.2)], k.coat, { smooth: true, bias: near ? 0.4 : -1 }); f.ball(H[0], H[1], 1.2, 1.2, k.skin, { bias: near ? 0.3 : -0.8 }); };
  arms(false);
  if (!q.skirt || a.sit) { legs(1, -1); legs(0, 0.1); } else { for (const o of [1, 0]) { const p = ft(o); f.limb([[p[0] - 0.6, p[1] - 0.9, 1], [p[0] + 1.8, p[1] - 0.8, 0.9]], k.shoe, { bias: o ? -0.8 : 0 }); } }
  const wide = 3.6 * b;
  f.poly([[lean * 0.7 - wide, top + 1.4], [lean * 0.7 - wide * 0.4, top - 0.2], [lean * 0.7 + wide * 0.7, top], [lean * 0.7 + wide, top + 2], [wide * 0.92, hip + 1], [-wide * 0.96, hip + 1]], k.coat, { round: 2.2 });
  const s = a.step >= 0 ? S(a.w) * 1 : S(a.w) * 0.2;
  if (q.skirt) f.cloth([[-wide * 0.94, hip - 1], [-wide * (1 + q.skirt * 0.34) - s * 0.5, -1.4]], [[wide * 0.92, hip - 1], [wide * (1 + q.skirt * 0.3) + s, -1.4]], k.coat, { folds: 2.4, phase: a.w * 0.5, seed: 5, trim: k.trim, trimRows: 1 });
  else f.cloth([[-wide * 0.96, hip - 1], [-wide * 1.1 - s * 0.4, hip + 4.4 * h]], [[wide * 0.92, hip - 1], [wide * 1.02 + s * 0.6, hip + 4 * h]], k.coat, { folds: 1.6, phase: a.w * 0.5, seed: 5 });
  q.dress?.(f, a, lean * 0.6, hip, k);
  const [hx, hy] = [lean * 1.4 + 0.6, top - 4];
  f.limb([[lean * 0.8, top, 1.4], [hx, hy + 2, 1.4]], k.skin, { bias: -0.6 });
  f.ball(hx, hy, 3.4, 3.7, k.skin);
  if (lost) { for (let j = -2.2; j <= 2.2; j += 0.5 / zoom) for (let i = -1.7; i <= 1.7; i += 0.5 / zoom) { const d = (i / 1.8) ** 2 + (j / 2.3) ** 2; if (d <= 1) f.spot(hx + 1.3 + i, hy + 0.2 + j, d < 0.08 ? WHITE : d < 0.4 ? hex('#cfe0f0') : DARK); } f.glow(hx + 1.3, hy, 5, hex('#cfe0f0'), 0.2); }
  else { f.dot(hx + 3.6, hy + 0.4, k.skin, 4); const shut = frame === 3; for (const x of [1, 3]) f.spot(hx + x, hy - 0.4, shut ? hex('#7a4436') : DARK); f.dot(hx + 2, hy + 2, k.skin, 1); f.dot(hx - 0.2, hy + 0.8, k.skin, 1); }
  q.hat?.({ f, x: hx, y: hy, k, a });
  if (!a.sit) q.hold?.(f, hand, a, k);
  arms(true);
  return { img: f.finish(), ox: Math.round(28 * zoom), oy: Math.round(50 * zoom) };
}
export const FOLK = Object.keys(LOOKS);
