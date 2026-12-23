/**
 * The four cities beyond the vigils (T-171), each built by the people who keep watch there: chimneys and bone-houses over
 * the charnel road, drowned belfries along the soundings, domes and rings for those who count orbits, and the stepped
 * basilica of the black sun. Two rows deep, the further one half gone into the evening; 480 pixels, joined to itself.
 */
import { hex, mix, Pixmap, rng } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { angel, knight, skull } from './ornament.ts';
import { slates } from './houses.ts';
import { cone, drum, light } from './sun.ts';
import { bell } from './walls.ts';

export const CITY = { w: 480, h: 170 } as const;
type Rand = () => number;
type Kit = { stone: Ramp; roof: Ramp; metal: Ramp; pane: Ramp; haze: string };
const KIT: Readonly<Record<string, Kit>> = {
  charnel: { stone: ramp('1c0f14 2e1a1f 48292c 663a38 885044 ac6c56 cc9270'), roof: ramp('140b12 23121a 381c24 522a2e 703c38 925444 b47258'), metal: ramp('1c1014 3a2020 643630 965440 c67c50 e8ac70 fbdca4'), pane: ramp('5c1c18 9c3820 d8682c f4a048 fcd080 fff0c4'), haze: '#8e3c36' },
  soundings: { stone: ramp('0c1a1f 142a30 204046 305c60 48807e 6ca49c 9cccbe'), roof: ramp('0a141b 10222a 1a363e 285058 3c7074 5a9690 88beb0'), metal: ramp('1c1a14 38301c 5e4c28 8a7038 b4984e d8c27c f0e6b8'), pane: ramp('1c4a48 347c74 5cb4a4 94dcc8 ccf6e6 f4fffa'), haze: '#2f7774' },
  orbits: { stone: ramp('120e20 1e1834 302852 483c78 6658a0 8c7ec4 b8ace2'), roof: ramp('100c1e 1a1432 2a2050 403274 5c4a9a 7e6cbc a898da'), metal: ramp('201a1c 40302a 6c5038 9c784a c6a264 e6ca92 faeccc'), pane: ramp('3a2a78 5e4cb0 8c7ce0 bcb0fa e4dcff ffffff'), haze: '#6249a0' },
  eclipse: { stone: ramp('1a1210 2c1f1a 463128 664839 8a644c b08663 d4ae84'), roof: ramp('140e10 221818 362624 503834 704e42 926a54 b48c6c'), metal: ramp('241608 4c300e 845618 bc8228 e2ae48 f6d67c fff2c0'), pane: ramp('6a3c10 aa6c1c e0a03c fad070 fff0b8 ffffff'), haze: '#a8663c' },
};
const block = (c: Carving, k: Kit, x: number, half: number, top: number, z: number, round = false): void => {
  ashlar(c, k.stone, x - half, top, half * 2 + 1, CITY.h - top, { z, high: [5, 8], long: [8, 15], seed: x * 3 + top, uneven: 0.7, worn: 0.3 });
  if (round) drum(c, x, half, top, CITY.h - 1);
  for (const [y, o] of [[top - 2, 2], [Math.round((top + CITY.h) * 0.54), 1]] as const) turned(c, k.stone, x, y, [[1, half + o, 3], [2, half + o + 1, 4], [1, half + o, 3]], z + (round ? half * 0.5 : 1), { flat: !round, t: 0.08 });
};
const gable = (c: Carving, k: Kit, x: number, half: number, base: number, h: number, z: number): void => {
  slates(c, k.roof, (X, y) => (y > base || y < base - h ? 1 : Math.abs(X - x) - ((y - base + h) / h) * (half + 3)), [x - half - 3, base - h, x + half + 3, base], z, { row: 4, wide: 5, t: 0.02 });
  for (const d of [-1, 1]) limb(c, k.stone, x, base - h, 1, x + d * (half + 3), base, 1.2, z + 3, { t: 0.12 });
};
const panes = (c: Carving, k: Kit, x: number, half: number, top: number, z: number, r: Rand, o: { w?: number; h?: number; step?: number; rows?: number; dark?: number } = {}): void => {
  const { w = 2, h = 9, step = 9, rows = 4, dark = 0.4 } = o;
  for (let q = 0; q < rows; q++) for (let X = x - half + step * 0.7; X < x + half - 2; X += step) { const y = top + 16 + q * 18; if (y < CITY.h - 6) light(c, k.stone, Math.round(X), y, w, h, z, r() < dark ? k.roof : k.pane, 0.06); }
};
const cross = (c: Carving, k: Kit, x: number, y: number, z: number): void => { limb(c, k.metal, x, y, 0.8, x, y - 10, 0.6, z, { t: 0.1 }); limb(c, k.metal, x - 3, y - 7, 0.6, x + 3, y - 7, 0.6, z, { t: 0.14 }); };
const spire = (c: Carving, k: Kit, x: number, half: number, top: number, h: number, z: number, r: Rand): void => { block(c, k, x, half, top, z, true); cone(c, x, half + 1, top - 2, h, z + 2, 0, k.roof); light(c, k.stone, x, top + 18, Math.max(1.4, half * 0.32), 11, z + half * 0.8, k.pane, 0.08); if (top + 48 < CITY.h) light(c, k.stone, x, top + 46, Math.max(1.4, half * 0.28), 9, z + half * 0.8, r() < 0.5 ? k.roof : k.pane, 0.04); };

type Row = (c: Carving, k: Kit, r: Rand) => void;
const BUILT: Readonly<Record<string, readonly [far: Row, near: Row]>> = {
  charnel: [
    (c, k, r) => { for (const [x, h, t] of [[14, 9, 84], [58, 13, 98], [150, 11, 90], [196, 8, 74], [286, 9, 78], [330, 13, 96], [420, 12, 86], [462, 8, 100]] as const) { block(c, k, x, h, t, 0); gable(c, k, x, h, t, 16, 4); panes(c, k, x, h, t, 1, r, { rows: 3 }); if (h < 10) cross(c, k, x, t - 15, 3); } },
    (c, k, r) => {
      // The bone-house: a gabled front with a rose of skulls, and its two chimneys always lit.
      const x = 92; block(c, k, x, 25, 74, 6); gable(c, k, x, 25, 74, 34, 9); for (let a = 0; a < 6.28; a += 0.7) skull(c, x + Math.cos(a) * 9 - 3, 90 + Math.sin(a) * 9 - 3, 11, r, 0.1); egg(c, k.pane, x, 90, 5, 5, 10, 0.5, 0.2); light(c, k.stone, x, 165, 8, 42, 8, k.pane, 0.16); for (const d of [-1, 1]) light(c, k.stone, x + d * 17, 150, 3, 24, 8, k.pane, 0.02); cross(c, k, x, 42, 12);
      for (const [X, t, h] of [[52, 34, 6], [132, 26, 7], [372, 40, 6]] as const) { block(c, k, X, h, t, 4, true); turned(c, k.stone, X, t - 8, [[2, h + 3, 6], [2, h + 1, 5], [3, h + 3, 6]], 6, { t: 0.06 }); for (let i = -h; i <= h; i++) { const tall = (1 - (i / (h + 1)) ** 2) * 9 + Math.abs(Math.sin(i * 1.1 + X)) * 5; for (let j = 0; j < tall; j++) c.put(X + i, t - 9 - j, k.pane, 6, 0.36 - (j / tall) * 0.5); } for (let y = t + 14; y < 150; y += 22) turned(c, k.metal, X, y, [[2, h + 1, 5]], 5, { t: 0 }); }
      for (const [X, h, t] of [[186, 17, 118], [308, 20, 112], [344, 13, 126], [402, 16, 106], [440, 20, 122]] as const) { block(c, k, X, h, t, 5); gable(c, k, X, h, t, h, 8); panes(c, k, X, h, t, 6, r, { rows: 2, w: 2.4 }); }
      angel(c, k.stone, 402, 91, 26, 9, { t: 0.04 });
    },
  ],
  soundings: [
    (c, k, r) => { for (const [x, h, t] of [[28, 8, 70], [74, 11, 94], [160, 8, 82], [300, 10, 88], [350, 7, 66], [440, 11, 80]] as const) spire(c, k, x, h, t, 26, 0, r); },
    (c, k, r) => {
      // Belfries that stand to their windows in the water, their bells still hung; a causeway goes from one to the next.
      const tower = (x: number, half: number, top: number, lean: number) => { block(c, k, x, half, top, 6); const sp = top + half + 6, sd = lancet(x, sp, half * 0.56, top + half * 2.6, 1.2), box = [x - half, top + 2, x + half, top + half * 2.7] as const; inside(sd, box, (X, y) => c.hole(X, y)); mould(c, k.stone, sd, box, [{ from: 0, to: 2, z: 8, as: 'roll', t: 0.08 }, { from: 2, to: 4, z: 7, as: 'flat' }], { stones: 11, cx: x, cy: sp, base: box[3] }); bell(c, k.metal, x, top + 9, half * 1.1, 5, 0.06); cone(c, x + lean, half + 2, top - 2, half * 2.1, 8, 0, k.roof); for (const d of [-1, 1]) cone(c, x + d * half, 2.6, top - 2, 13, 9, 0, k.roof); panes(c, k, x, half, top + half * 2.6, 7, r, { rows: 3, step: 11 }); for (let i = 0; i < 16; i++) { const X = x + (r() - 0.5) * half * 2, y = 150 - r() * 12; for (let j = 0; j < 10 + r() * 12; j++) c.over(X + Math.sin(j * 0.4), y + j, ramp('10241e 1e4030 386448 648c5c a0b880'), 9, 0.04); } };
      tower(112, 17, 50, 0); tower(384, 21, 54, 0); tower(196, 10, 92, 2); tower(312, 11, 86, -2);
      for (let x = 206; x < 302; x++) { const u = ((x - 206) % 32) / 32, arch = 132 - Math.sqrt(Math.max(0, 1 - (u * 2 - 1) ** 2)) * 12 + 14; for (let y = 122; y < Math.max(130, arch); y++) c.put(x, y, k.stone, 4, y === 122 ? 0.2 : y < 125 ? 0 : -0.14); if (x % 6 < 2) for (let y = 117; y < 122; y++) c.put(x, y, k.stone, 4, 0.1); }
      for (const [x, h, t] of [[40, 15, 122], [72, 11, 130], [432, 15, 118], [464, 13, 128]] as const) { block(c, k, x, h, t, 4); gable(c, k, x, h, t, h * 1.1, 7); panes(c, k, x, h, t, 5, r, { rows: 2 }); }
    },
  ],
  orbits: [
    (c, k, r) => { for (const [x, h, t] of [[40, 7, 62], [66, 9, 88], [168, 8, 76], [296, 7, 70], [338, 10, 86], [452, 8, 66]] as const) spire(c, k, x, h, t, 34, 0, r); },
    (c, k, r) => {
      const dome = (x: number, half: number, top: number, eye: number) => {
        block(c, k, x, half, top, 6, true); for (let q = -2; q <= 2; q++) light(c, k.stone, Math.round(x + Math.sin(q * 0.5) * half * 0.92), top + 20, 2, 12, 6 + half * 0.6, k.pane, 0.06);
        for (let j = 0; j <= half; j++) { const h = Math.sqrt(half * half - j * j); for (let X = Math.ceil(x - h); X <= x + h; X++) { const u = (X - x) / (h + 0.4), rib = Math.abs(((Math.asin(u) * 3.4 + 40) % 1) - 0.5) > 0.42, slit = Math.abs(X - x - eye * (half - j) * 0.3) < 2.4; c.put(X, top - 3 - j, slit ? k.pane : k.roof, 8 + Math.sqrt(1 - u * u) * half * 0.8 + (rib ? 1 : 0), slit ? 0.1 : rib ? 0.12 : 0.02); } }
        limb(c, k.metal, x, top - half * 0.6, 3.4, x + eye * half * 1.15, top - half * 1.5, 2.6, 8 + half, { t: 0.04 }); egg(c, k.pane, x + eye * half * 1.18, top - half * 1.53, 2.4, 2.4, 11 + half, 1, 0.2);
      };
      const rings = (x: number, y: number, R: number) => { for (const [a, b, t] of [[R, R, 0], [R, R * 0.3, 0.4], [R * 0.9, R * 0.24, -0.6]] as const) for (let q = 0; q < 6.283; q += 0.4 / R) { const X = Math.cos(q) * a, Y = Math.sin(q) * b; for (const w of [0, 1]) c.over(x + X * Math.cos(t) - Y * Math.sin(t), y + Y * Math.cos(t) + X * Math.sin(t) + w, k.metal, 9 + Math.sin(q) * 5, Math.sin(q) > 0 ? 0.12 : -0.06); } egg(c, k.pane, x, y, R * 0.3, R * 0.3, 10, 0.8, 0.14); };
      dome(104, 28, 82, 1); dome(376, 23, 96, -1); dome(166, 13, 122, -1); dome(436, 15, 116, 1);
      for (const [x, h, t] of [[56, 8, 74], [318, 9, 60]] as const) { block(c, k, x, h, t, 5, true); turned(c, k.stone, x, t - 8, [[2, h + 3, 6], [2, h + 1, 5], [2, 4, 4], [2, 2, 2]].reverse() as never, 7, { t: 0.08 }); rings(x, t - 24, h + 6); light(c, k.stone, x, t + 24, 2.6, 15, 5 + h * 0.8, k.pane, 0.08); light(c, k.stone, x, t + 58, 2.6, 13, 5 + h * 0.8, k.pane, 0); }
      for (const [x, h, t] of [[20, 14, 128], [206, 15, 134], [278, 14, 130], [404, 11, 132], [468, 12, 124]] as const) { block(c, k, x, h, t, 4); panes(c, k, x, h, t, 5, r, { rows: 2 }); for (let X = x - h; X <= x + h; X++) if ((X - x + 60) % 7 < 4) for (let j = 0; j < 4; j++) c.put(X, t - 3 - j, k.stone, 6, 0.1); }
    },
  ],
  eclipse: [
    (c, k, r) => { for (const [x, h, t] of [[20, 8, 86], [60, 6, 70], [178, 7, 82], [290, 6, 74], [324, 8, 90], [456, 7, 78]] as const) { block(c, k, x, h, t, 0); for (let j = 0; j < 30; j++) for (let i = -h * (1 - j / 30); i <= h * (1 - j / 30); i++) c.put(x + i, t - 2 - j, k.stone, 3 + (i < 0 ? i : -i) * 0.4 + 4, i < 0 ? 0.1 : -0.1); egg(c, k.metal, x, t - 33, 2, 2, 6, 1, 0.2); panes(c, k, x, h, t, 1, r, { rows: 3, w: 1.6 }); } },
    (c, k, r) => {
      // The basilica: three steps up to a drum, a gilded dome, and over it the sun that went out, held in its rays.
      const x = 104; for (const [h, t] of [[56, 128], [40, 104], [27, 78]] as const) { block(c, k, x, h, t, 4 + (56 - h) * 0.2); panes(c, k, x, h, t, 6 + (56 - h) * 0.2, r, { rows: 1, step: 11, w: 2.6, h: 12, dark: 0.15 }); for (const d of [-1, 1]) { cone(c, x + d * h, 3.4, t - 2, 17, 10, 0, k.metal); } }
      for (let j = 0; j <= 24; j++) { const h = 25 * Math.sqrt(1 - (j / 24) ** 2); for (let X = Math.ceil(x - h); X <= x + h; X++) { const u = (X - x) / (h + 0.4), rib = Math.abs(((Math.asin(u) * 4 + 40) % 1) - 0.5) > 0.4; c.put(X, 75 - j, k.metal, 9 + Math.sqrt(1 - u * u) * 18 + (rib ? 1.4 : 0), (rib ? 0.1 : -0.04)); } }
      for (let q = 0; q < 20; q++) { const a = (q / 20) * 6.283, L = q % 2 ? 19 : 14; limb(c, k.metal, x + Math.cos(a) * 9, 34 + Math.sin(a) * 9, 1.2, x + Math.cos(a) * L, 34 + Math.sin(a) * L, 0.4, 14, { t: 0.1 }); } egg(c, k.roof, x, 34, 9, 9, 16, 0.6, -0.16); for (let a = 0; a < 6.28; a += 0.06) c.put(x + Math.cos(a) * 9.4, 34 + Math.sin(a) * 9.4, k.metal, 18, 0.24);
      light(c, k.stone, x, 165, 9, 32, 14, k.pane, 0.2);
      // An avenue of kings before an unfinished tower.
      block(c, k, 384, 20, 58, 6); panes(c, k, 384, 20, 58, 7, r, { rows: 5, step: 12, w: 2.6, h: 12 }); for (let X = 362; X < 408; X++) { const t = 58 - Math.abs(c.rough(X, 4, 8, 2)) * 26 - 4; for (let y = Math.round(t); y < 58; y++) c.put(X, y, k.stone, 7, 0.02); } limb(c, k.roof, 372, 60, 1.4, 372, 12, 1.2, 8); limb(c, k.roof, 372, 34, 0.9, 384, 18, 0.9, 8); limb(c, k.roof, 360, 18, 1, 398, 16, 1.1, 9, { t: 0.1 }); for (let y = 17; y < 34; y++) c.put(396, y, k.metal, 8, 0.04);
      for (const X of [196, 226, 300, 330]) { block(c, k, X, 7, 128, 6); knight(c, k.stone, X, 126, 30, 7, { t: 0.06, seed: X }); }
      for (const [X, h, t] of [[28, 13, 126], [436, 17, 112], [470, 12, 128], [344, 12, 118]] as const) { block(c, k, X, h, t, 5); gable(c, k, X, h, t, h, 8); panes(c, k, X, h, t, 6, r, { rows: 2 }); }
    },
  ],
};

export function city(id: string): Pixmap {
  const k = KIT[id], out = new Pixmap(CITY.w, CITY.h), haze = hex(k.haze);
  BUILT[id].forEach((build, near) => {
    const c = new Carving(CITY.w, CITY.h, 2700 + id.length * 7 + near, true);
    build(c, k, rng(2710 + id.charCodeAt(0) + near));
    const p = c.lit({ base: near ? 0.36 : 0.4, gain: 0.44, cast: 0.2, grain: 0.05, seed: near });
    // The evening lies between: thicker further off, thicker toward the ground.
    for (let y = 0; y < CITY.h; y++) for (let x = 0; x < CITY.w; x++) { const q = p.get(x, y); if (!(q & 255)) continue; out.put(x, y, mix(q, haze, (near ? 0.12 : 0.56) + (Math.floor(y / 12) / (CITY.h / 12)) ** 2 * (near ? 0.34 : 0.3))); }
  });
  return out;
}
export const CITIES: Readonly<Record<string, () => Pixmap>> = Object.fromEntries(Object.keys(KIT).map((id) => [`city.${id}`, () => city(id)]));
