/**
 * What hangs in the smith's arsenal and lies in the Ancient Library (T-175): one sign for each tool of the builder's
 * trade, told as a thing the world could hold, and the six tomes. The same bench and light as every other sign.
 */
import { Icon, type M, type Pt } from './sculpt.ts';
import { of } from './core.ts';
import { VOID } from './iso.ts';

type Paint = (k: Icon) => void;
const dark: M = VOID, gold = of('gilded'), iron = of('iron'), silver = of('silver'), bone = of('bone');
const ice = (r: M['r']): M => ({ r, kind: 'ice' }), stone = (r: M['r']): M => ({ r, kind: 'gem' }), cut = (r: M['r']): M => ({ r, kind: 'crystal' });
const leaf = (w: number) => (t: number): Pt => { const q = w * Math.sin(Math.PI * (0.14 + t * 0.86)); return [q, q]; };

function scroll(k: Icon, seal: M['r'], ink: M['r'], rod: M): void {
  k.poly([[4.6, 4], [19.4, 4], [18.8, 20], [5.2, 20]], of('parchment', 'cloth'), { round: 1.2, b: 0.3 });
  for (const y of [4, 20]) { k.tube([[3.4, y, 1.9], [20.6, y, 1.9]], of('parchment', 'cloth'), { b: 0.5 }); for (const x of [2.4, 21.6]) k.ball(x, y, 1.5, 1.9, rod); }
  for (const [y, w] of [[8, 9], [10.6, 7], [13.2, 8]] as const) k.tube([[7.4, y, 0.45], [7.4 + w, y, 0.45]], of(ink, 'cloth'), { b: -1 });
  k.ball(15.6, 16.6, 2.5, 2.4, of(seal, 'wax')); k.ball(15.6, 16.6, 1.1, 1.1, of(seal, 'wax'), { b: 1 });
}
function gear(k: Icon, cx: number, cy: number, r: number, n: number, m: M, turn = 0): void {
  k.poly(Array.from({ length: n * 4 }, (_, i): Pt => { const a = ((i + 0.5) * Math.PI) / (n * 2) + turn, q = i % 4 < 2 ? r : r * 0.76; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; }), m, { round: 1.4 });
}
function tome(k: Icon, cover: M, clasp: M, sign: Paint): void {
  k.poly([[4.4, 4.4], [18.6, 2.6], [21, 5], [21, 20.4], [6.8, 22.4], [4.4, 20]], bone, { round: 0.6, b: -0.4 }); for (const y of [20, 21.2]) k.carve([[7, y + 0.6], [20.6, y - 1.2]], -1, 0);
  k.poly([[3, 3.8], [17.6, 2], [19, 3.4], [19, 18.6], [4.6, 20.8], [3, 19]], cover, { round: 1.5 }); k.tube([[4, 4, 1.2], [4, 19.6, 1.2]], cover, { b: 0.6 });
  for (const [x, y] of [[17, 3.8], [17, 17.2]] as const) k.poly([[x - 2, y - 1.6], [x + 1.8, y - 1.6], [x + 1.8, y + 2]], clasp, { round: 0.6 });
  sign(k);
}
/** Cloth-covered drums, stacked as the archives stack their records. */
function drums(k: Icon, m: M, band: M, n = 3): void {
  for (let i = n - 1; i >= 0; i--) { const y = 5.4 + i * (13.2 / (n - 1)) * 0.86; k.lathe(12, [[y - 1.6, 8.4], [y - 1, 9], [y + 3.4, 9], [y + 4, 8.4]], m); k.lathe(12, [[y + 1.7, 9.2], [y + 3, 9.2]], band); k.ball(12, y - 1.6, 8.4, 1.7, m, { b: 1.2, flat: 0.3 }); }
}

export const TRADES: Record<string, Paint> = {
  javascript: (k) => scroll(k, 'topaz', 'ember', gold),
  /** Two serpents round one staff, a blue and a gold. */
  python: (k) => {
    k.tube([[12, 2.6, 0.9], [12, 22, 0.9]], of('timber')); k.ball(12, 2.6, 1.7, 1.7, gold);
    const coil = (s: number, m: M) => k.tube(Array.from({ length: 15 }, (_, i): [number, number, number] => { const t = i / 14; return [12 + s * Math.sin(t * Math.PI * 2.5 + 0.5) * (6.6 - t * 3), 6.4 + t * 14.8, 1.75 - t * 1.05]; }), m, { smooth: true });
    coil(1, of('blue', 'glass')); coil(-1, of('gilded'));
    for (const [s, m] of [[1, of('blue', 'glass')], [-1, of('gilded')]] as const) { k.ball(12 + s * 5.2, 5.4, 2.6, 2, m, { rot: s * 0.4 }); k.dot(12 + s * 5.8, 4.6, dark, 0); }
  },
  csharp: (k) => tome(k, of('violet', 'leather'), silver, (q) => { for (const d of [0, 3]) { q.tube([[8.6 + d, 6.8, 0.55], [8 + d, 14.6, 0.55]], silver); q.tube([[6.6, 9.4 + d, 0.55], [13.6, 8.6 + d, 0.55]], silver); } }),
  php: (k) => scroll(k, 'amethyst', 'violet', of('violet', 'metal')),
  /** A cog fresh from the coals. */
  rust: (k) => { gear(k, 12, 12, 10.6, 9, of('copper')); k.ball(12, 12, 5.8, 5.8, dark, { b: -4 }); k.ball(12, 12, 4.6, 4.6, of('ember')); k.ball(12, 12, 2.2, 2.2, ice('topaz'), { b: 0.8 }); for (let i = 0; i < 5; i++) { const a = i * 1.257 - 0.6; k.dot(12 + Math.cos(a) * 7.4, 12 + Math.sin(a) * 7.4, dark, 0); } },
  /** A slab of rows and columns. */
  sql: (k) => {
    k.poly([[3, 6], [6, 2.4], [18, 2.4], [21, 6], [21, 21.6], [3, 21.6]], of('stone'), { round: 1.8, b: 0.4 }); k.poly([[5, 7.4], [19, 7.4], [19, 19.8], [5, 19.8]], of('basalt'), { round: 0.8 });
    k.rect(5.4, 7.8, 13.2, 2.4, gold, { round: 0.6 }); for (const y of [12, 14.8, 17.6]) for (const [x, w] of [[6, 3], [10.4, 3], [14.8, 3]] as const) k.rect(x, y - 0.7, w, 1.5, bone, { b: y === 14.8 ? 0.4 : -0.2 }); k.gem(12, 4.7, 1.2, stone('topaz'));
  },
  /** A shield with the two brackets on it. */
  'html-css': (k) => {
    k.poly([[2.6, 2.4], [21.4, 2.4], [19.8, 18], [12, 22.8], [4.2, 18]], of('copper'), { round: 1.6 }); k.poly([[4.6, 4.2], [12, 4.2], [12, 20.6], [6, 16.8]], of('ember', 'metal'), { round: 0.8 }); k.poly([[12, 4.2], [19.4, 4.2], [18, 16.8], [12, 20.6]], of('blue', 'metal'), { round: 0.8 });
    k.tube([[9.8, 8, 0.8], [7.2, 11.4, 0.8], [9.8, 14.8, 0.8]], bone); k.tube([[14.2, 8, 0.8], [16.8, 11.4, 0.8], [14.2, 14.8, 0.8]], bone);
  },
  /** Three rings about one spark. */
  react: (k) => {
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) k.tube(Array.from({ length: 25 }, (_, i): [number, number, number] => { const t = (i / 24) * Math.PI * 2, x = Math.cos(t) * 10.4, y = Math.sin(t) * 3.7; return [12 + x * Math.cos(a) - y * Math.sin(a), 12 + x * Math.sin(a) + y * Math.cos(a), 0.75]; }), of('glass', 'metal'), { b: a ? 0.1 : 0.7 });
    k.gem(12, 12, 2.7, stone('sapphire'));
  },
  /** A thing with sides, turning in the air. */
  threejs: (k) => {
    k.ring(12, 20, 8, 2.4, 0.8, ice('amethyst'), { b: -0.6 }); const c = cut('amethyst');
    k.poly([[12, 1.6], [12, 11.6], [3.6, 9.4]], c, { n: [-0.6, -0.5], b: 0.8 }); k.poly([[12, 1.6], [20.4, 9.4], [12, 11.6]], c, { n: [0.4, -0.3] }); k.poly([[3.6, 9.4], [12, 11.6], [12, 19.6]], c, { n: [-0.4, 0.4], b: -0.6 }); k.poly([[20.4, 9.4], [12, 19.6], [12, 11.6]], c, { n: [0.6, 0.6], b: -1.4 });
    k.tube([[12, 2, 0.4], [12, 19, 0.4]], ice('soul'), { b: 1 }); k.glint(8, 7);
  },
  /** Speed: a feather with the wind still on it. */
  gsap: (k) => {
    for (const [x, y, l] of [[1.6, 8, 8], [2.6, 12.4, 7], [1.4, 17, 6]] as const) k.tube([[x, y, 0.35], [x + l, y, 0.6]], ice('emerald'));
    k.blade([5.4, 21], [21, 2.4], (t) => { const w = 4.2 * Math.sin(Math.PI * (0.06 + t * 0.9)) ** 0.8; return [w, w * 0.8]; }, of('green', 'plant')); k.tube([[2.6, 23, 0.7], [18.6, 5.2, 0.45]], bone); for (const [x, y] of [[11.2, 9.4], [15.6, 15]] as const) k.carve([[x, y], [x + (x < 12 ? 2 : -2.6), y + (x < 12 ? 3 : -2)]], -2, 0.4);
  },
  /** Lightning in a violet stone. */
  vite: (k) => { k.poly([[12, 1.4], [20.4, 6.2], [20.4, 16.4], [12, 22.6], [3.6, 16.4], [3.6, 6.2]], cut('amethyst'), { round: 2.6, b: -0.8 }); k.poly([[14.6, 2.6], [6.8, 13.2], [11.2, 13.2], [9, 21.8], [17.6, 10.2], [13, 10.2]], ice('topaz'), { round: 1, b: 0.8 }); },
  /** The longship and its crates. */
  docker: (k) => {
    for (const [x, y, r] of [[5.4, 9.6, 'blue'], [10, 9.6, 'copper'], [14.6, 9.6, 'blue'], [10, 5.2, 'blue'], [14.6, 5.2, 'copper']] as const) { k.rect(x, y, 4.2, 4, of(r, 'metal'), { round: 0.7 }); k.carve([[x + 2.1, y + 0.8], [x + 2.1, y + 3.4]], -1.4, 0.4); }
    k.poly([[1.4, 11], [3.8, 13.6], [19.4, 13.6], [21.4, 8.6], [22.8, 9.4], [21.2, 16.4], [17.6, 19.6], [6, 19.6], [2.4, 16.4]], of('timber'), { round: 1.8 }); k.tube([[3.4, 15, 0.5], [20.6, 15, 0.5]], gold);
    k.blob([[0.8, 19.4], [6, 18], [12, 19.6], [18, 18], [23.2, 19.4], [21, 22.4], [3, 22.4]], ice('sapphire'), { round: 1.4 });
  },
  /** A compass, open. */
  maplibre: (k) => compass(k, 'blue'),
  /** The land, and where you stand on it. */
  postgis: (k) => {
    k.poly([[1.8, 7.6], [8, 5.4], [15.6, 8], [22.2, 5.8], [22.2, 20], [15.6, 22.2], [8, 19.6], [1.8, 21.8]], of('parchment', 'cloth'), { round: 0.8, b: 0.3 }); k.blob([[4, 11], [8, 9.4], [12, 12.4], [10, 16.6], [5, 17.4]], of('green', 'plant')); k.blob([[14, 17], [18.6, 15], [20.6, 17], [17, 19.8]], of('blue', 'glass')); for (const x of [8, 15.6]) k.carve([[x, 6.6], [x, 20.6]], -1, 0.6);
    k.poly([[8.8, 6.6], [15.8, 6.6], [12.4, 15.2]], of('ruby', 'metal'), { round: 1.2 }); k.ball(12.3, 5.4, 4.2, 4, of('ruby', 'metal')); k.ball(12.3, 5.2, 1.6, 1.6, bone);
  },
  postgresql: (k) => { drums(k, of('blue', 'metal'), silver); k.gem(12, 11.8, 1.8, stone('sapphire')); },
  mariadb: (k) => { drums(k, of('timber'), gold); k.gem(12, 11.8, 1.8, stone('topaz')); },
  /** A tower of blue ice. */
  azure: (k) => {
    k.blob([[2, 20], [8, 18], [16, 18], [22, 20], [16, 22.8], [7, 22.8]], ice('glass'), { round: 1.4, b: -1.4 }); const b = cut('sapphire');
    k.poly([[9.6, 1.8], [12.4, 3], [6.4, 20.4], [2.6, 19]], b, { n: [-0.5, -0.4], b: 0.8 }); k.poly([[12.4, 3], [15, 1.8], [21.6, 19], [17.4, 20.6]], b, { n: [0.5, 0], b: -0.6 }); k.poly([[11.8, 6.6], [15.4, 15.8], [9, 14.2]], cut('diamond'), { b: 0.2 }); k.glint(9.4, 5.4);
  },
  /** One wheel turning another. */
  'github-actions': (k) => { gear(k, 15.8, 8, 6.8, 8, silver, 0.2); k.ball(15.8, 8, 2.6, 2.6, dark, { b: -4 }); gear(k, 8, 15.4, 7.4, 8, iron); k.ball(8, 15.4, 4.4, 4.4, dark, { b: -4 }); k.poly([[6.2, 12.4], [11.4, 15.4], [6.2, 18.4]], cut('emerald'), { round: 1 }); },
  /** One bough that parts and meets again. */
  git: (k) => {
    k.tube([[7, 21, 1.7], [7, 4, 1.4]], of('timber')); k.tube([[7, 16.4, 1.4], [10.4, 14.2, 1.3], [15.6, 12.6, 1.2], [17, 7.4, 1.1]], of('timber'), { smooth: true }); for (const [x, y, r] of [[7, 20.4, 'ember'], [7, 4, 'ember'], [17, 6.6, 'emerald']] as const) { k.ball(x, y, 3.2, 3.2, gold); k.gem(x, y, 1.9, stone(r === 'ember' ? 'topaz' : r)); } k.blade([11.6, 13.6], [14.4, 18], leaf(1.4), of('green', 'plant'));
  },
  /** An eye that never shuts, in the four corners it looks through. */
  'rf-detr': (k) => { eye(k, 'ruby'); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.tube([[12 + x * 10, 12 + y * 5.6, 0.85], [12 + x * 10, 12 + y * 9.6, 0.85], [12 + x * 6, 12 + y * 9.6, 0.85]], gold); },
  /** The same eye, and the road of what it follows. */
  bytetrack: (k) => { for (const [x, y, r] of [[3.4, 20.6, 1.3], [8, 18.6, 1.5], [12.4, 19.6, 1.7], [17, 18, 1.9]] as const) k.ball(x, y, r, r, ice('amethyst'), { b: r - 1.6 }); k.tube([[3.4, 20.6, 0.4], [8, 18.6, 0.4], [12.4, 19.6, 0.4], [17, 18, 0.4]], silver); k.one(() => eye(k, 'amethyst', -3)); },
};

function eye(k: Icon, r: M['r'], dy = 0): void {
  k.poly(Array.from({ length: 24 }, (_, i): Pt => { const a = (i / 24) * Math.PI * 2, c = Math.cos(a); return [12 + c * 9.4, 12 + dy + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 1.3 * 5.8]; }), gold, { round: 1.2 });
  k.poly(Array.from({ length: 24 }, (_, i): Pt => { const a = (i / 24) * Math.PI * 2; return [12 + Math.cos(a) * 7.4, 12 + dy + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 1.3 * 4]; }), bone, { round: 2 });
  k.gem(12, 12 + dy, 3.4, stone(r)); k.ball(12, 12 + dy, 1.1, 1.9, dark, { b: -4 }); k.glint(10.6, 10.6 + dy);
}
function compass(k: Icon, r: M['r']): void {
  k.ring(12, 2.6, 1.7, 1.7, 0.8, gold); k.ball(12, 13, 9.8, 9.8, gold); k.ball(12, 13, 7.8, 7.8, of(r, 'glass'), { b: -1.4, flat: 0.4 });
  for (let i = 0; i < 4; i++) { const a = i * (Math.PI / 2); k.dot(12 + Math.cos(a) * 6.4, 13 + Math.sin(a) * 6.4, bone, 4); }
  k.poly([[15.8, 7.4], [13.6, 14.4], [10.6, 11.8]], of('ruby', 'metal'), { round: 0.8, b: 0.4 }); k.poly([[8.2, 18.6], [13.6, 14.4], [10.6, 11.8]], silver, { round: 0.8 }); k.ball(12, 13, 1.1, 1.1, gold);
}

export const TOMES: Record<string, Paint> = {
  gis: (k) => tome(k, of('blue', 'leather'), gold, (q) => { q.ring(11, 11, 4.6, 4.6, 0.8, gold); q.poly([[13.4, 7.6], [12.2, 12], [9.8, 10.2]], of('ruby', 'metal')); q.poly([[8.6, 14.6], [12.2, 12], [9.8, 10.2]], silver); }),
  ai: (k) => tome(k, of('violet', 'leather'), gold, (q) => { q.ring(11, 11, 4.8, 3, 0.7, gold); q.gem(11, 11, 2.2, stone('amethyst')); for (const [x, y] of [[11, 5.8], [11, 16.2]] as const) q.ball(x, y, 0.8, 0.8, gold); }),
  frontend: (k) => tome(k, of('ember', 'leather'), gold, (q) => { q.blade([7.6, 16], [15.4, 5.8], leaf(2.2), bone); q.tube([[6.4, 17.4, 0.5], [13.6, 8, 0.4]], gold); }),
  backend: (k) => tome(k, of('basalt', 'leather'), iron, (q) => { gear(q, 11, 11, 5.4, 8, silver); q.ball(11, 11, 2, 2, dark, { b: -4 }); }),
  data: (k) => tome(k, of('leather'), gold, (q) => { for (const y of [7.6, 10.8, 14]) q.rect(7, y - 0.9, 8, 2, bone, { round: 0.6 }); for (const y of [7.6, 10.8, 14]) q.dot(8, y, dark, 1); }),
  workflow: (k) => tome(k, of('green', 'leather'), gold, (q) => { q.blob([[6.6, 13.4], [6.6, 10.4], [8.8, 9.6], [10, 7.2], [13, 7.4], [13.8, 9.6], [15.8, 10.6], [15.6, 13.2]], ice('white'), { round: 1.6 }); q.blade([11, 17], [11, 11], (t) => [t < 0.5 ? 0.6 : 2.2 * (1 - t) * 2, t < 0.5 ? 0.6 : 2.2 * (1 - t) * 2], gold); }),
};
