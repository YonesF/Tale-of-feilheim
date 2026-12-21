/**
 * What each boss can do that no other can (T-151). Every art is pure: the same cast gives the same shots in every game.
 * tests/arts.test.ts proves each can be lived through by someone who runs, jumps and dashes well.
 *
 * Distances px, times s. A wanderer runs 92 px/s, jumps 44 px high for 0.6 s and dashes 42 px through anything.
 */
import { SILK } from '../data/arts.ts';
import { shot, type Art, type Cast, type Kit, type Shot } from './arts.ts';
import { baneArt } from './bane.ts';
import { BANES } from './banes/index.ts';

const { PI, sin, cos, abs, atan2, max, min } = Math;
const times = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
const art = (name: string, tell: number, make: (c: Cast) => Shot[]): Art => ({ name, tell, make });
/** A number from 0 to 1 that every game gets alike. */
const roll = (c: Cast, i: number): number => {
  const v = sin(c.seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
/** Thrown from (x, y) at an angle. */
const aimed = (name: string, x: number, y: number, t: number, v: number, o: Partial<Shot> = {}): Shot => shot(name, 'bolt', { x, y, vx: cos(t) * v, vy: sin(t) * v, ...o });
/** The way to a wanderer's chest. */
const toward = (c: Cast, x = c.x, y = c.mid): number => atan2(c.y - 12 - y, c.aim - x);
const inside = (c: Cast, x: number, pad = 16): number => max(c.l + pad, min(c.r - pad, x));
/** A ring of shots going outward, with an opening `gap` wide (rad) around the angle `at`. */
const burst = (name: string, c: Cast, n: number, v: number, at: number, gap: number, o: Partial<Shot> = {}): Shot[] =>
  times(n, (i) => (i / n) * 2 * PI).filter((t) => abs(atan2(sin(t - at), cos(t - at))) > gap / 2).map((t) => aimed(name, c.x, c.mid, t, v, { life: 3.4, ...o }));
const on = (c: Cast, x: number): { x: number; y: number } => ({ x, y: c.floor(x) });

const ghoul: Kit = { color: '#9fe07a', voice: 'rattle', h: 34, arts: [
  art('Apples gone to stone', 0.6, (c) => times(4 + c.rage, (i) => shot('apple', 'hop', { wait: i * 0.24, x: c.x + c.dir * 16, vx: c.dir * (96 + i * 26), b: 0.6, c: 26 + (i % 2) * 14, life: 2.9, sw: 11, sh: 11 }))),
  art('Hands through the cellar floor', 0.55, (c) => times(8 + c.rage * 2, (i) => shot('gravehand', 'pool', { wait: i * 0.13, ...on(c, c.x + c.dir * (34 + i * 30)), life: 0.4, sw: 15, sh: 25, ail: 'root' }))),
  art('The ring of keys', 0.55, (c) => times(2 + c.rage, (i) => shot('keys', 'bolt', { wait: i * 0.8, x: c.x, y: c.y - (i % 2 ? 40 : 10), vx: c.dir * 270, ax: -c.dir * 260, life: 2.08, sw: 16, sh: 13 }))),
  art('It brings up the pantry', 0.6, (c) => times(5 + c.rage, (i) => shot('slop', 'lob', { wait: i * 0.1, x: c.x + c.dir * 14, y: c.mid, vx: inside(c, c.x + c.dir * (44 + i * 46)), b: 0.7, c: 50, stay: 1.5, w2: 26, h2: 7, land: 'sloppool', ail: 'mire' }))),
] };

const hart: Kit = { color: '#fe954b', voice: 'gust', h: 39, arts: [
  art('The herd that died with it', 0.8, (c) => times(3 + c.rage, (i) => shot('deer', 'bolt', { wait: i * 0.82, x: c.dir > 0 ? c.l + 14 : c.r - 14, y: c.y - 12, vx: c.dir * 235, life: (c.r - c.l - 28) / 235, sw: 26, sh: 22 }))),
  art('Antlers shed and spinning', 0.6, (c) => times(2 + min(1, c.rage), (i) => shot('antler', 'spin', { x: c.x, y: c.y - 16, b: 22, c: 62, p: (i * 2 * PI) / (2 + min(1, c.rage)) - PI / 2, w: c.dir * 3.1, life: 3.4, sw: 20, sh: 20 }))),
  art('Where its hooves fell', 0.75, (c) => times(Math.floor((c.r - c.l) / 42), (i) => shot('hoof', 'pool', { wait: i % 2 ? 0.95 : 0, ...on(c, c.l + 22 + i * 42), life: 0.55, sw: 30, sh: 18, ail: 'burn' }))),
  art('A breath of cinders', 0.5, (c) => times(7 + c.rage * 2, (i) => aimed('cinder', c.x + c.dir * 24, c.y - 34, (c.dir > 0 ? 0 : PI) + c.dir * (-1.1 + i * 0.16), 165 + i * 9, { wait: i * 0.07, ay: 230, life: 2, sw: 7, sh: 7, ail: 'burn' }))),
] };

const stalker: Kit = { color: '#b48cff', voice: 'blade', h: 50, arts: [
  art('Knives that wait', 0.45, (c) => times(5 + c.rage * 2, (i) => {
    const x = c.aim + (i - 2 - c.rage) * 30;
    const y = c.y - 84 + abs(i - 2 - c.rage) * 8;
    const t = atan2(c.y - 10 - y, c.aim - x);
    return shot('knife', 'hang', { wait: i * 0.06, x, y, b: 0.62 + i * 0.15, vx: cos(t) * 310, vy: sin(t) * 310, p: t, life: 1.3 + i * 0.15, sw: 8, sh: 8 });
  })),
  art('Its own shadows', 0.6, (c) => times(3 + c.rage, (i) => {
    const d = i % 2 ? -1 : 1;
    return shot('shade', 'bolt', { wait: i * 0.66, x: d > 0 ? c.l + 10 : c.r - 10, y: c.y - 14, vx: d * 290, life: (c.r - c.l - 20) / 290, sw: 22, sh: 26 });
  })),
  art('The candles go out', 0.5, (c) => [shot('smoke', 'pool', { x: c.x, y: c.y, sw: 1200, sh: 200, life: 0.2, dmg: 0, ail: 'dark' }), ...times(3 + c.rage, (i) => shot('needle', 'bolt', { wait: 0.5 + i * 0.55, x: c.x, y: c.y - (i % 2 ? 36 : 9), vx: c.dir * 170, life: 2.6, sw: 24, sh: 6 }))]),
  art('A curtsey of blades', 0.5, (c) => times(6 + c.rage, (i) => aimed('thrownknife', c.x, c.y - 30, (c.dir > 0 ? 0 : PI) - c.dir * (0.15 * i - 0.2), 250, { wait: i * 0.05, life: 1.6, sw: 8, sh: 8 }))),
] };

const lantern: Kit = { color: '#7be8d0', voice: 'kindle', h: 56, arts: [
  art('Moths of his light', 0.6, (c) => times(3 + c.rage, (i) => shot('moth', 'chase', { wait: i * 0.4, x: c.x, y: c.mid - 10, vx: c.dir * 60, vy: -40 + i * 10, b: 66 + c.rage * 6, c: 1.9, life: 3.6, sw: 8, sh: 8 }))),
  art('The lamp on its chain', 0.65, (c) => times(6, (i) => shot('lampfire', 'spin', { x: c.x, y: c.y - 22, b: 20, c: 44, p: (i / 6) * 2 * PI, w: 1.7, life: 4, sw: 11, sh: 13, ail: 'burn' }))),
  art('Vigil', 1, (c) => {
    const out: Shot[] = [];
    for (let k = 0; k < 2 + c.rage; k++) {
      const gap = inside(c, c.aim + (roll(c, k) < 0.5 ? -1 : 1) * (30 + k * 12), 40);
      for (let x = c.l + 14; x < c.r - 6; x += 28) if (abs(x - gap) > 27) out.push(shot('candle', 'pool', { wait: k * 1.15, ...on(c, x), life: 0.42, sw: 22, sh: 48 }));
    }
    return out;
  }),
] };

const moorking: Kit = { color: '#5fe09a', voice: 'toll', h: 58, arts: [
  art('The sword goes on without him', 0.7, (c) => times(1 + min(1, c.rage), (i) => shot('greatsword', 'hop', { wait: i * 0.9, x: c.x + c.dir * 18, vx: c.dir * 205, life: 3.4, sw: 26, sh: 26, dmg: 2 }))),
  art('A crown of grave lights', 0.8, (c) => {
    const at = roll(c, 1) * 2 * PI;
    return times(14, (i) => (i / 14) * 2 * PI).filter((t) => t < 2 * PI - 1.25).map((t) => shot('gravelight', 'spin', { x: c.aim, y: c.y - 14, b: 96, c: -38, p: at + t, w: 1.5, life: 2.2, sw: 9, sh: 11 }));
  }),
  art('The drowned army', 0.8, (c) => times(4 + c.rage * 2, (i) => {
    const d = i % 2 ? -1 : 1;
    return shot('drowned', 'bolt', { wait: Math.floor(i / 2) * 1.25 + (i % 2) * 0.55, x: d > 0 ? c.l + 10 : c.r - 10, y: c.y - 11, vx: d * 125, life: (c.r - c.l - 20) / 125, sw: 14, sh: 21, ail: 'mire' });
  })),
  art('The bog remembers', 0.7, (c) => [...[-1, 0, 1].map((k) => shot('bog', 'pool', { ...on(c, inside(c, c.aim + k * 92, 34)), sw: 62, sh: 5, life: 4.5, dmg: 0, ail: 'mire' })), ...times(3 + c.rage, (i) => shot('bogarm', 'pool', { wait: 0.8 + i * 0.6, ...on(c, inside(c, c.aim + (i % 2 ? 1 : -1) * i * 30, 20)), life: 0.4, sw: 26, sh: 34 }))]),
] };

const flayer: Kit = { color: '#ff6a4a', voice: 'metal', h: 68, arts: [
  art('Come here', 0.6, (c) => times(2 + c.rage, (i) => shot('meathook', 'hook', { wait: i * 0.85, x: c.x, y: c.y - (i % 2 ? 42 : 14), p: c.dir > 0 ? 0 : PI, c: 270, life: 0.85, sw: 13, pull: 270 }))),
  art('The cleaver finds its way back', 0.6, (c) => [0, ...(c.rage ? [1] : [])].map((i) => shot('cleaver', 'bolt', { wait: i * 1.1, x: c.x, y: c.y - 27, vx: c.dir * 215, c: 17, b: 3.4, p: i * PI, wall: 1, life: 4.4, sw: 20, sh: 20, dmg: 2 }))),
  art('Heads that still bite', 0.6, (c) => times(4 + c.rage, (i) => shot('head', 'lob', { wait: i * 0.16, x: c.x, y: c.y - 60, vx: inside(c, c.aim + (i - 1.5 - c.rage / 2) * 58), b: 0.85, c: 62, stay: 1.9, sw: 14, sh: 14, w2: 16, h2: 14, land: 'headbite' }))),
] };

const rime: Kit = { color: '#61ddff', voice: 'chime', h: 54, arts: [
  art('Snow that cuts', 0.6, (c) => times(12 + c.rage * 3, (i) => shot('flake', 'spin', { wait: i * 0.13, x: c.x, y: c.mid, b: 8, c: 74, p: i * 2.4, w: 0.7, life: 4, sw: 9, sh: 9, ail: 'chill' }))),
  art('Lances of the long night', 0.75, (c) => times(5 + c.rage, (i) => {
    const d = i % 2 ? -1 : 1;
    return shot('lance', 'bolt', { wait: i * 0.5, x: d > 0 ? c.l + 6 : c.r - 6, y: c.y - (roll(c, i) < 0.55 ? 9 : 34), vx: d * 260, life: (c.r - c.l) / 260, sw: 34, sh: 7, ail: 'chill' });
  })),
  art('Black ice', 0.55, (c) => [shot('ice', 'pool', { x: (c.l + c.r) / 2, y: c.y, sw: c.r - c.l, sh: 3, life: 4.2, dmg: 0, ail: 'slip' }), ...times(5, (i) => shot('snowball', 'hop', { wait: 0.5 + i * 0.5, x: i % 2 ? c.r - 12 : c.l + 12, vx: (i % 2 ? -1 : 1) * 150, life: 3, b: 0.5, c: 8, sw: 14, sh: 14, ail: 'chill' }))]),
  art('Her breath', 0.65, (c) => times(3, (i) => shot('frostbreath', 'sweep', { x: c.x, y: c.mid, p: -PI / 2 - c.dir * i * 0.1, w: c.dir * 1.15, c: 150 - i * 20, life: 1.5, sw: 9, ail: 'chill' }))),
] };

const guardian: Kit = { color: '#f6b462', voice: 'flare', h: 48, arts: [
  art('Wheels of the old forge', 0.65, (c) => [-1, 1].flatMap((d) => times(1 + min(1, c.rage), (i) => shot('firewheel', 'hop', { wait: i * 0.75, x: c.x + d * 14, vx: d * 165, life: 3.6, sw: 20, sh: 20, ail: 'burn' })))),
  art('The floor splits', 0.6, (c) => [-1, 1].flatMap((d) => times(9, (i) => shot('fissure', 'pool', { wait: i * 0.1, ...on(c, c.x + d * (28 + i * 27)), life: 0.26, sw: 25, sh: 26, ail: 'burn' })))),
  art('What he remembers of the sword', 0.7, (c) => times(1 + min(1, c.rage), (i) => {
    const d = i ? -c.dir : c.dir;
    return shot('moltenblade', 'sweep', { wait: i * 1.25, x: c.x, y: c.y - 24, p: -PI / 2 - d * 0.5, w: d * 2.1, c: 118, life: 1.1, sw: 10, dmg: 2, ail: 'burn' });
  })),
  art('His shield comes apart', 0.5, (c) => times(8, (i) => {
    const t = -PI * (i / 7);
    return shot('shieldshard', 'hang', { x: c.x + cos(t) * 34, y: c.y - 26 + sin(t) * 34, b: 0.5 + (i % 4) * 0.26, vx: cos(t) * 190, vy: sin(t) * 60, p: t, life: 2.6, sw: 10, sh: 10 });
  })),
] };

const colossus: Kit = { color: '#43c487', voice: 'bones', h: 54, arts: [
  art('Its ribs close', 0.75, (c) => [...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((d) => shot('rib', 'pool', { wait: i * 0.24, ...on(c, c.aim + d * (122 - i * 28)), life: 1.1 - i * 0.16, sw: 12, sh: 46 }))), shot('ribcage', 'pool', { wait: 1.5, ...on(c, c.aim), life: 0.24, sw: 62, sh: 24, dmg: 2 })]),
  art('Skulls of its herd', 0.6, (c) => times(4 + c.rage, (i) => shot('beastskull', 'hop', { wait: i * 0.35, x: c.x + c.dir * 24, vx: c.dir * (i % 2 ? 175 : 120), b: 0.72, c: i % 2 ? 46 : 0, life: 3, sw: 15, sh: 14 }))),
  art('Thigh bones, thrown high', 0.6, (c) => times(4 + c.rage, (i) => shot('femur', 'bolt', { wait: i * 0.22, x: c.x, y: c.y - 46, vx: c.dir * (170 + i * 34), ax: -c.dir * 130, vy: -190 + i * 14, ay: 225, life: 1.95, sw: 20, sh: 10 }))),
  art('The tail goes round', 0.55, (c) => times(1 + c.rage, (i) => i).flatMap((i) => [-1, 1].map((d) => shot('dustwave', 'wall', { wait: i * 0.66, x: c.x, vx: d * 170, sh: 16, b: 900, c: 901, sw: 20, life: 2.6 })))),
] };

const maw: Kit = { color: '#fa5374', voice: 'squelch', h: 51, arts: [
  art('It spits its young', 0.6, (c) => times(5 + c.rage * 2, (i) => shot('seed', 'lob', { wait: i * 0.13, x: c.x, y: c.mid, vx: inside(c, c.aim + (i - 2 - c.rage) * 50), b: 0.8, c: 72, stay: 1.5, sw: 9, sh: 9, w2: 18, h2: 24, land: 'sprout', ail: 'root' }))),
  art('The tongue', 0.55, (c) => times(2 + c.rage, (i) => shot('tongue', 'hook', { wait: i * 0.75, x: c.x, y: c.mid + 8, p: i % 2 ? (c.dir > 0 ? -0.16 : PI + 0.16) : toward(c, c.x, c.mid + 8), c: 250, life: 0.72, sw: 15, pull: 300 }))),
  art('Spores', 0.6, (c) => times(3 + c.rage, (i) => shot('spore', 'chase', { x: c.x + (i - 1) * 20, y: c.mid - 20, vx: (i - 1) * 40, vy: -30, b: 44, c: 1.5, life: 4.4, sw: 17, sh: 17, ail: 'poison' }))),
  art('Briars lash over', 0.7, (c) => [-1, 1].map((d, i) => shot('briar', 'sweep', { wait: i * 0.75, x: c.x, y: c.y - 5, p: d > 0 ? -PI : 0, w: d * 2.6, c: 135, life: PI / 2.6, sw: 10 }))),
] };

const wyrm: Kit = { color: '#f6b462', voice: 'fire', h: 60, arts: [
  art('Serpents of ash', 0.6, (c) => times(3 + c.rage, (i) => i).flatMap((i) => [-1, 1].map((d) => shot('ashsnake', 'bolt', { wait: i * 0.62, x: c.x, y: c.y - 25, vx: d * 135, c: 17, b: 4.6, p: i * 1.6, life: 3.2, sw: 18, sh: 12, ail: 'burn' })))),
  art('Magma', 0.6, (c) => times(6 + c.rage, (i) => shot('magma', 'lob', { wait: i * 0.15, x: c.x, y: c.y - 50, vx: inside(c, c.l + ((i * 2.618) % 1) * (c.r - c.l), 22), b: 0.95, c: 70, stay: 2.1, sw: 11, sh: 11, w2: 36, h2: 7, land: 'magmapool', ail: 'burn' }))),
  art('It turns over in its sleep', 0.7, (c) => [-1, 1].flatMap((d) => times(8, (i) => shot('mound', 'pool', { wait: i * 0.17 + (d > 0 ? 0 : 0.5), ...on(c, inside(c, (d > 0 ? c.l : c.r) + d * (16 + i * 40))), life: 0.3, sw: 32, sh: 19 })))),
] };

const maera: Kit = { color: '#88dfb3', voice: 'reedBell', h: 45, arts: [
  art('The fourth hymn', 0.65, (c) => times(7 + c.rage * 2, (i) => shot('note', 'bolt', { wait: i * 0.3, x: c.x, y: c.y - [9, 30, 46, 30, 9, 46, 9, 30, 46, 9, 30][i % 11]!, vx: c.dir * 128, c: 4, b: 6, life: 3.6, sw: 10, sh: 11, ail: 'hush' }))),
  art('Breath under the water', 0.7, (c) => times(9 + c.rage * 2, (i) => shot('bubble', 'bolt', { wait: (i % 3) * 0.42, x: inside(c, c.l + (i + 0.5) * ((c.r - c.l) / (9 + c.rage * 2))), y: c.y - 6, vy: -42, c: 9, b: 2.2, p: i, life: 2.6, sw: 15, sh: 15, ail: 'root' }))),
  art('The bell answers', 0.7, (c) => times(1 + min(1, c.rage), (k) => k).flatMap((k) => burst('ripple', c, 20, 98, toward(c) + k * 0.5, 0.85, { wait: k * 0.9, sw: 8, sh: 8 }))),
] };

const seraph: Kit = { color: '#ffca4d', voice: 'flare', h: 58, arts: [
  art('Do not look', 1.15, (c) => [shot('greateye', 'gaze', { x: c.x, y: c.mid, life: 0.16, ail: 'stone' })]),
  art('Feathers, each with an eye', 0.55, (c) => times(12 + c.rage * 2, (i) => {
    const t = (i / (12 + c.rage * 2)) * 2 * PI;
    return shot('feather', 'hang', { x: c.x + cos(t) * 42, y: c.mid + sin(t) * 34, b: 0.35 + (i % 3) * 0.34, vx: cos(t) * 170, vy: sin(t) * 120, p: t, life: 2.8, sw: 9, sh: 9 });
  })),
  art('The one that weeps fire', 0.8, (c) => times(1 + min(1, c.rage), (i) => {
    const d = i ? -c.dir : c.dir;
    return shot('eyebeam', 'sweep', { wait: i * 1.1, x: c.x, y: c.mid, p: PI / 2 + d * 0.35, w: -d * 0.95, c: 360, life: 1.7, sw: 7, dmg: 2 });
  })),
  art('Halos', 0.6, (c) => times(3 + c.rage, (i) => shot('halo', 'bolt', { wait: i * 0.55, x: c.x, y: c.y - (i % 2 ? 38 : 8), vx: c.dir * 300, ax: -c.dir * 250, life: 2.4, sw: 26, sh: 9 }))),
] };

const bride: Kit = { color: '#58f0d8', voice: 'undertow', h: 92, arts: [
  art('The undertow', 0.7, (c) => [shot('undertow', 'field', { x: c.x, y: c.y, vx: 58, life: 2.1, dmg: 0 }), ...times(6, (i) => shot('drownedhand', 'pool', { wait: 0.75 + (i % 2) * 0.2, ...on(c, c.x + (i - 2.5) * 23), life: 1.2, sw: 16, sh: 30, ail: 'root' }))]),
  art('She throws the bouquet', 0.6, (c) => times(5 + c.rage, (i) => shot('bouquet', 'lob', { wait: i * 0.22, x: c.x, y: c.y - 74, vx: inside(c, c.aim + (i - 2) * 46), b: 0.95, c: 46, stay: 1.3, sw: 13, sh: 13, w2: 30, h2: 15, land: 'lilies', ail: 'web' }))),
  art('The tide comes in', 0.9, (c) => times(3 + c.rage, (i) => {
    const d = i % 2 ? -1 : 1;
    return shot('tide', 'wall', { wait: i * 1.2, x: d > 0 ? c.l + 6 : c.r - 6, vx: d * 140, sh: 15, b: 900, c: 901, sw: 30, life: (c.r - c.l - 12) / 140, ail: 'mire' });
  })),
  art('Her last breaths', 0.6, (c) => times(3 + c.rage, (i) => shot('lungbubble', 'chase', { wait: i * 0.3, x: c.x, y: c.y - 70, vx: (i - 1) * 50, vy: -20, b: 54, c: 1.6, life: 4, sw: 15, sh: 15, ail: 'root' }))),
] };

const gallows: Kit = { color: '#ff8a4a', voice: 'caw', h: 104, arts: [
  art('The hanging wood', 0.85, (c) => times(Math.floor((c.r - c.l) / 92), (i) => shot('noose', 'pend', { x: c.l + 46 + i * 92, y: c.y - 152, c: 138, p: 0.62, b: 2.5, w: i % 2 ? PI : 0, life: 4.4, sw: 17, sh: 17, ail: 'web' }))),
  art('A murder', 0.6, (c) => times(8 + c.rage * 2, (i) => shot('carrioncrow', 'bolt', { wait: i * 0.24, x: c.dir > 0 ? c.l + 6 : c.r - 6, y: c.y - 30 - roll(c, i) * 12, vx: c.dir * 185, c: 20, b: 3.2, p: i * 1.3, life: (c.r - c.l) / 185, sw: 12, sh: 8 }))),
  art('The trapdoors', 0.95, (c) => times(2 + c.rage, (k) => k).flatMap((k) => times(Math.floor((c.r - c.l) / 54), (i) => i).filter((i) => i % 2 === k % 2).map((i) => shot('trapdoor', 'pool', { wait: k * 0.95, ...on(c, c.l + 27 + i * 54), life: 0.45, sw: 48, sh: 9, dmg: 2 })))),
  art('Down from the beam', 0.55, (c) => times(5 + c.rage, (i) => aimed('nail', c.x + c.dir * 40, c.y - 96, (c.dir > 0 ? 0.25 : PI - 0.25) + c.dir * i * 0.17, 235, { wait: i * 0.09, life: 1.7, sw: 8, sh: 8 }))),
] };

const sorenna: Kit = { color: '#b9d4ff', voice: 'chime', h: 44, arts: [
  art('She draws a constellation', 0.95, (c) => {
    const n = 6 + c.rage;
    const pts = times(n, (i): [number, number] => [c.l + 20 + (i * (c.r - c.l - 40)) / (n - 1), c.y - (i % 2 ? 4 : 64 + roll(c, i) * 18)]);
    return pts.slice(1).map((p, i) => shot('starline', 'link', { wait: i * 0.17, x: pts[i]![0], y: pts[i]![1], vx: p[0], vy: p[1], life: 0.5, sw: 5 }));
  }),
  art('Three small moons', 0.6, (c) => times(3 + min(1, c.rage), (i) => shot('moon', 'spin', { x: c.x, y: c.y - 18, b: 26, c: 40, p: (i * 2 * PI) / (3 + min(1, c.rage)), w: 2.5, life: 4.2, sw: 14, sh: 14 }))),
  art('A hole in the night', 0.8, (c) => {
    const x = inside(c, c.aim + c.dir * 70, 60);
    return [shot('well', 'field', { x, y: c.y - 24, vx: 50, life: 1.7, dmg: 0 }), shot('wellheart', 'pool', { wait: 0.5, ...on(c, x), life: 1.2, sw: 26, sh: 44, dmg: 2 }), ...times(14, (i) => (i / 14) * 2 * PI).filter((t) => abs(sin(t)) > 0.32 || cos(t) > 0).map((t) => aimed('starspark', x, c.y - 24, t, 130, { wait: 1.85, life: 2, sw: 7, sh: 7 }))];
  }),
] };

const choir: Kit = { color: '#d58bff', voice: 'answerBell', h: 106, arts: [
  art('The wall of sound', 0.9, (c) => times(3 + c.rage, (i) => {
    const low = roll(c, i) < 0.5;
    const d = i % 2 ? -1 : 1;
    // Stand under one; jump into the other.
    return shot('soundwall', 'wall', { wait: i * 1.25, x: d > 0 ? c.l + 6 : c.r - 6, vx: d * 125, sh: 96, b: low ? 0 : 16, c: low ? 30 : 74, sw: 14, life: (c.r - c.l - 12) / 125, ail: 'hush' });
  })),
  art('The window breaks', 0.65, (c) => times(5 + c.rage, (i) => shot('glass', 'ric', { wait: i * 0.1, x: c.x, y: c.mid, vx: (i % 2 ? 1 : -1) * (72 + i * 13), vy: -64 - i * 8, c: 108, life: 4.4, sw: 10, sh: 10 }))),
  art('Light through what was holy', 0.8, (c) => [0, 1, 2].map((i) => shot('stainedbeam', 'sweep', { x: c.x, y: c.y - 98, p: PI / 2 + (i - 1) * 0.75 - c.dir * 0.4, w: c.dir * 0.42, c: 330, life: 2, sw: 8, b: i }))),
] };

const marrow: Kit = { color: '#ff4d6a', voice: 'bones', h: 88, arts: [
  art('Her own ribs, thrown', 0.6, (c) => times(2 + min(1, c.rage), (k) => k).flatMap((k) => times(5, (i) => aimed('ribspear', c.x + c.dir * 20, c.y - 54, toward(c, c.x + c.dir * 20, c.y - 54) + (i - 2) * 0.27 + (k % 2) * 0.135, 215, { wait: k * 0.62, life: 2, sw: 9, sh: 9 })))),
  art('Blossom', 0.6, (c) => times(16 + c.rage * 4, (i) => shot('petal', 'bolt', { wait: i * 0.15, x: i % 2 ? c.l + 8 : c.r - 8, y: c.y - 96 + roll(c, i) * 30, vx: (i % 2 ? 1 : -1) * (70 + roll(c, i + 40) * 40), vy: 24, c: 14, b: 2.6, p: i, life: 4, sw: 8, sh: 7, ail: 'poison' }))),
  art('The brood is let down', 0.65, (c) => times(6 + c.rage * 2, (i) => shot('brood', 'hop', { wait: i * 0.26, x: c.x - c.dir * 20, vx: (i % 3 === 2 ? -1 : 1) * c.dir * (104 + (i % 4) * 18), b: 0.34, c: 6, life: 3.2, sw: 13, sh: 11 }))),
  art('Roots drink upward', 0.75, (c) => times(10, (i) => shot('bloodroot', 'pool', { wait: 0.9 - abs(i - 4.5) * 0.2, ...on(c, inside(c, c.aim + (i - 4.5) * 34)), life: 0.5, sw: 13, sh: 40, ail: 'root' }))),
] };

const god: Kit = { color: '#ffd98a', voice: 'charge', h: 118, arts: [
  art('What it swallowed', 0.85, (c) => {
    const mid = (c.l + c.r) / 2;
    const x = inside(c, mid + (c.aim > mid ? 60 : -60), 70);
    return [shot('blackhole', 'field', { x, y: c.y - 34, vx: 66, life: 2.6, dmg: 0 }), shot('holeheart', 'pool', { wait: 0.6, x, y: c.y, life: 2, sw: 30, sh: 62, dmg: 2 }), ...times(6, (i) => shot('debris', 'spin', { wait: 0.4, x, y: c.y - 34, b: 92, c: -22, p: (i / 6) * 2 * PI, w: 1.5, life: 2.2, sw: 11, sh: 11 }))];
  }),
  art('Eyes opened inward', 0.7, (c) => times(3 + c.rage, (i) => shot('madeye', 'chase', { wait: i * 0.5, x: c.x + (i - 1) * 34, y: c.y - 90, vx: 0, vy: 40, b: 62, c: 1.4, life: 3.4, sw: 13, sh: 13, ail: 'mad' }))),
  art('The sun tries to get out', 0.9, (c) => times(4, (i) => shot('flare', 'sweep', { x: c.x, y: c.y - 60, p: i * (PI / 2) + 0.6, w: c.dir * 0.72, c: 340, life: 2.5 + c.rage * 0.4, sw: 9, dmg: 2, ail: 'burn' }))),
  art('Mouths', 1, (c) => times(4 + c.rage, (i) => shot('jaws', 'pool', { wait: i * 0.52, ...on(c, inside(c, c.aim + (i % 2 ? c.dir : -c.dir) * (i ? 34 + i * 8 : 0), 30)), life: 0.3, sw: 40, sh: 46, dmg: 3 }))),
] };

const cricket: Kit = { color: '#d8ff7a', voice: 'chirr', h: 58, arts: [
  art('It saws its legs', 0.65, (c) => times(4 + c.rage, (i) => i).flatMap((i) => [-1, 1].map((d) => shot('chirp', 'wall', { wait: i * 0.7, x: c.x, vx: d * 205, sh: 15, b: 900, c: 901, sw: 12, life: 2.4, ail: 'hush' })))),
  art('Mucus', 0.55, (c) => times(6 + c.rage, (i) => shot('mucus', 'lob', { wait: i * 0.11, x: c.x + c.dir * 46, y: c.y - 40, vx: inside(c, c.aim + (i - 2.5) * 40), b: 0.62, c: 34, stay: 2.6, sw: 10, sh: 10, w2: 32, h2: 5, land: 'mucuspool', ail: 'web' }))),
  art('Nymphs', 0.6, (c) => times(6 + c.rage, (i) => shot('nymph', 'hop', { wait: i * 0.32, x: c.x, vx: (i % 2 ? -1 : 1) * (84 + roll(c, i) * 66), b: 0.66 + roll(c, i + 9) * 0.3, c: 34 + roll(c, i + 20) * 34, life: 3.6, sw: 12, sh: 10 }))),
  art('One long scream', 0.8, (c) => [shot('scream', 'field', { x: c.x, y: c.mid, vx: -70, life: 1.6, dmg: 0 }), ...times(9 + c.rage * 2, (i) => aimed('screamring', c.x + c.dir * 40, c.y - 34, toward(c, c.x + c.dir * 40, c.y - 34) + sin(i * 1.1) * 0.55, 190, { wait: i * 0.17, life: 2, sw: 10, sh: 10 }))]),
] };

const spider: Kit = { color: '#ff4a5c', voice: 'hiss', h: 62, arts: [
  art('She spits webs', 0.55, (c) => {
    // Lay outward from the target. Skip crowded anchors at a gate and leave a running lane between nets.
    const pins: number[] = [];
    const side = roll(c, 7) < 0.5 ? -1 : 1;
    for (const offset of [0, side, -side, 2 * side, -2 * side]) {
      const x = inside(c, c.aim + offset * 98, SILK.width / 2);
      if (pins.every(p => abs(x - p) >= SILK.width + 24)) pins.push(x);
      if (pins.length === 2 + c.rage) break;
    }
    return pins.map((vx, i) => shot('webball', 'lob', {
      wait: i * 0.19, x: c.x + c.dir * 40, y: c.y - 43, vx, b: 0.66, c: 27 + i * 4,
      stay: SILK.spread + SILK.hold + SILK.tear, sw: 10, sh: 10,
      w2: SILK.width, h2: SILK.height, land: 'webnet', dmg: 0, p: (i + c.seed) % SILK.rows,
    }));
  }),
  art('Reeled in', 0.85, (c) => times(2 + c.rage, (i) => i).flatMap((i) => [shot('silkline', 'hook', { wait: i * 1.05, x: c.x + c.dir * 20, y: c.y - (i % 2 ? 40 : 16), p: c.dir > 0 ? 0 : PI, c: 300, life: 0.62, sw: 11, pull: 340 }), shot('bite', 'pool', { wait: i * 1.05 + 0.62, ...on(c, c.x + c.dir * 50), life: 0.2, sw: 52, sh: 36, dmg: 2, ail: 'poison' })])),
  art('Venom', 0.55, (c) => times(9 + c.rage * 2, (i) => aimed('venomdrop', c.x + c.dir * 34, c.y - 40, (c.dir > 0 ? 0 : PI) - c.dir * (0.05 + i * 0.12), 150 + (i % 3) * 46, { wait: (i % 3) * 0.16, ay: 250, life: 1.9, sw: 8, sh: 8, ail: 'poison' }))),
  art('Her children', 0.75, (c) => times(8 + c.rage * 2, (i) => shot('spiderling', 'hop', { wait: i * 0.46, x: i % 2 ? c.l + 10 : c.r - 10, vx: (i % 2 ? 1 : -1) * (108 + (i % 3) * 16), b: 0.2, c: 3, life: 4, sw: 14, sh: 10, ail: 'poison' }))),
] };

const maggot: Kit = { color: '#c8f06a', voice: 'squelch', h: 112, arts: [
  art('He gives what he was given', 0.65, (c) => times(10 + c.rage * 2, (i) => shot('bilegob', 'lob', { wait: i * 0.14, x: c.x + c.dir * 20, y: c.y - 100, vx: inside(c, c.x + c.dir * (46 + i * 36)), b: 0.72, c: 26, stay: 1.1, sw: 12, sh: 12, w2: 24, h2: 8, land: 'acid', ail: 'poison' }))),
  art('The censer', 0.8, (c) => times(1 + min(1, c.rage), (i) => {
    const d = i ? -c.dir : c.dir;
    return shot('censer', 'pend', { x: c.x + d * (i ? 110 : 60), y: c.y - 124, c: 108, p: 1.15, b: 2.1, w: d > 0 ? PI : 0, life: 4.6, sw: 24, sh: 24, dmg: 2, ail: 'poison' });
  })),
  art('Locusts, by the book', 0.7, (c) => times(2 + min(1, c.rage), (k) => k).flatMap((k) => burst('locust', { ...c, mid: c.y - 40 }, 22, 112, toward(c, c.x, c.y - 40) + (k % 2 ? 0.6 : -0.1), 0.8, { wait: k * 0.95, sw: 8, sh: 7 }))),
  art('The congregation', 0.7, (c) => times(5 + c.rage, (i) => shot('fatgrub', 'hop', { wait: i * 0.5, x: c.x + c.dir * 30, vx: c.dir * (i % 2 ? 150 : 92), b: 0.5, c: 4, life: 3.4, sw: 22, sh: 15 }))),
] };

const fly: Kit = { color: '#ffb03a', voice: 'buzz', h: 74, arts: [
  art('His people', 0.55, (c) => times(6 + c.rage * 2, (i) => shot('littlefly', 'chase', { wait: i * 0.3, x: c.x + cos(i) * 26, y: c.y - 60 + sin(i) * 20, vx: cos(i * 2) * 60, vy: sin(i * 2) * 60, b: 60, c: 1.8, life: 2.2, sw: 6, sh: 6 }))),
  art('Carrion wind', 0.7, (c) => [shot('gale', 'field', { x: c.x, y: c.mid, vx: -84, life: 2.4, dmg: 0 }), ...times(6 + c.rage, (i) => shot('offal', 'bolt', { wait: 0.2 + i * 0.36, x: c.x, y: c.y - (roll(c, i) < 0.55 ? 9 : 36), vx: c.dir * 220, c: 3, b: 9, life: 2.2, sw: 14, sh: 12 }))]),
  art('He lays where he likes', 0.6, (c) => times(7 + c.rage, (i) => shot('eggsac', 'lob', { wait: i * 0.18, x: c.x, y: c.y - 56, vx: inside(c, c.l + 30 + ((i * 0.618 + roll(c, 3)) % 1) * (c.r - c.l - 60)), b: 0.85, c: 22, stay: 1.8, sw: 12, sh: 14, w2: 30, h2: 12, land: 'maggots', ail: 'poison' }))),
  art('The spit that softens', 0.75, (c) => times(3 + c.rage, (k) => k).flatMap((k) => [-0.2, 0, 0.2].map((q) => aimed('spittle', c.x + c.dir * 30, c.y - 50, toward(c, c.x + c.dir * 30, c.y - 50) + q + (k % 2) * 0.1, 205, { wait: k * 0.42, life: 1.8, sw: 9, sh: 9, ail: 'mire' })))),
] };

const centipede: Kit = { color: '#ff7a2a', voice: 'skitter', h: 90, arts: [
  art('He can spare the legs', 0.55, (c) => times(9 + c.rage * 2, (i) => {
    const x = c.x - c.dir * (i * 15 - 30);
    const y = c.y - 108 + i * 3;
    const t = atan2(c.y - 10 - y, c.aim + ((i % 3) - 1) * 26 - x);
    return shot('legspear', 'hang', { x, y, b: 0.4 + i * 0.13, vx: cos(t) * 300, vy: sin(t) * 300, p: t, life: 1.6 + i * 0.13, sw: 9, sh: 9 });
  })),
  art('A length of him rolls off', 0.65, (c) => times(2 + c.rage, (i) => shot('segment', 'hop', { wait: i * 0.8, x: c.x + c.dir * 24, vx: c.dir * (i % 2 ? 130 : 200), life: 4, sw: 22, sh: 22, dmg: 2 }))),
  art('The breath of a thousand mouths', 0.7, (c) => times(4 + min(1, c.rage), (i) => shot('miasma', 'bolt', { wait: i * 0.5, x: c.x + c.dir * 30, y: c.y - (i % 2 ? 46 : 14), vx: c.dir * (84 - i * 9), c: 6, b: 1.8, p: i, life: 3.3, sw: 28, sh: 22, ail: 'poison' }))),
  art('Ink from under the crown', 0.55, (c) => times(8 + c.rage * 2, (i) => aimed('ink', c.x + c.dir * 36, c.y - 104, (c.dir > 0 ? 0 : PI) + c.dir * (-0.35 + i * 0.15), 190, { wait: i * 0.08, ay: 140, life: 1.9, sw: 9, sh: 9, ail: i % 3 ? 'poison' : 'dark' }))),
] };

/** In his own hall King Aldric keeps the duel of his memory; these are for whoever meets him on the sand. */
const aldric: Kit = { color: '#ffd76a', voice: 'clang', h: 46, arts: [
  art('Kneel', 0.95, (c) => times(3 + c.rage, (i) => shot('kneel', 'pool', { wait: i * 0.88, x: (c.l + c.r) / 2, y: c.y, sw: c.r - c.l, sh: 11, life: 0.12, dmg: 2 }))),
  art('The twelve swords of the court', 0.55, (c) => times(12, (i) => {
    const t = -PI * ((i + 0.5) / 12);
    const x = c.aim + cos(t) * 92;
    const y = c.y - 12 + sin(t) * 78;
    const q = atan2(c.y - 10 - y, c.aim - x);
    const b = 0.6 + ((i * 5) % 12) * 0.14;
    return shot('courtsword', 'hang', { wait: i * 0.04, x, y, b, vx: cos(q) * 330, vy: sin(q) * 330, p: q, life: b + 0.5, sw: 9, sh: 9 });
  })),
  art('Half the kingdom', 1, (c) => {
    // The line is drawn beside you, toward the longer side: step over it, and back, and over.
    const way = c.aim < (c.l + c.r) / 2 ? 1 : -1;
    const at = c.aim + way * 46;
    return times(2 + c.rage, (i) => {
      const left = (way > 0) === (i % 2 === 0);
      const [from, to] = left ? [c.l, at - 4] : [at + 4, c.r];
      return shot('decree', 'pool', { wait: i * 1.15, x: (from + to) / 2, y: c.y, sw: to - from, sh: 110, life: 0.3, dmg: 3 });
    });
  }),
  art('The sun wheel', 0.9, (c) => times(4, (i) => shot('sunspoke', 'sweep', { x: c.x, y: c.y - 30, p: i * (PI / 2) + 0.5, w: c.dir * 0.9, c: 360, life: 2.8, sw: 8, dmg: 2, ail: 'burn' }))),
  art('Every king he has been', 0.55, (c) => times(5 + c.rage, (i) => {
    const d = i % 2 ? -1 : 1;
    return shot('kingshade', 'bolt', { wait: i * 0.58, x: d > 0 ? c.l + 10 : c.r - 10, y: c.y - 13, vx: d * 330, life: (c.r - c.l - 20) / 330, sw: 24, sh: 24, dmg: 2 });
  })),
  art('The crown, opened', 0.65, (c) => times(3 + c.rage, (k) => k).flatMap((k) => burst('crownray', c, 24, 132, toward(c) + [0, 0.75, -0.6, 0.4, -0.2][k]!, 0.72, { wait: k * 0.72, sw: 8, sh: 8 }))),
  art('The law of the land', 0.6, (c) => times(6 + c.rage, (i) => {
    const d = i % 2 ? -1 : 1;
    return shot('lawblade', 'bolt', { wait: i * 0.42, x: d > 0 ? c.l + 6 : c.r - 6, y: c.y - (roll(c, i) < 0.5 ? 9 : 36), vx: d * 300, life: (c.r - c.l) / 300, sw: 38, sh: 7, dmg: 2 });
  })),
] };

/** Each kit with its bane as its last art (T-165), so the arts before it keep their numbers online. */
export const KITS: Readonly<Record<string, Kit>> = Object.freeze(Object.fromEntries(Object.entries({
  'ghoul-warden': ghoul, hart, 'stalker-warden': stalker, 'lantern-warden': lantern, moorking, 'flayer-warden': flayer, rime, guardian, colossus, maw, wyrm, maera,
  seraph, bride, gallows, sorenna, choir, marrow, aldric, god, cricket, spider, maggot, fly, centipede,
}).map(([kind, kit]) => [kind, BANES[kind] ? { ...kit, arts: [...kit.arts, baneArt(BANES[kind]!)] } : kit])));
