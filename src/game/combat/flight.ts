import { FLIGHT, type Flier } from '../data/gaits.ts';
import { COLOSSEUM } from '../data/colosseum.ts';
import { RUN_FRAMES } from '../world/gait.ts';
import type { Foe } from './foes.ts';
import type { World } from './types.ts';

/** Plain snapshot data. Feet stay projected onto the sand for ground attacks.
 * Body, hurtbox and light all use the same altitude. */
export interface Flight {
  kind: Flier;
  from: number;
  to: number;
  age: number;
  up: number;
  pitch: number;
  route: number;
  duration: number;
  height: number;
  strokes: number;
}

export function launch(kind: Flier, x: number, aim: number, w: World, last = -1): Flight {
  const profile = FLIGHT[kind];
  const { radius } = profile;
  // Select a different manoeuvre each pass. High targets encourage climbing and close targets a feint.
  const high = w.player.y + w.player.h < w.map.size * COLOSSEUM.floor - 26;
  const near = Math.abs(x - aim) < 96;
  let route = high ? 1 : near ? 2 : Math.floor(w.rng.next() * 3);
  if (route === last) route = (last + 1 + Math.floor(w.rng.next() * 2)) % 3;
  const duration = profile.duration * (.91 + .18 * w.rng.next());
  const height = profile.height * (high ? 1 : .84 + .16 * w.rng.next());
  const left = COLOSSEUM.ring[0] * w.map.size + radius;
  const right = (COLOSSEUM.ring[1]+1) * w.map.size - radius;
  const side = aim < x ? -1 : 1;
  const span = duration * (kind === 'rime' ? 166 : 241);
  const reach = 58 + 74 * w.rng.next();
  // Rime keeps her distance. The Sun cuts through. A startled insect may flee instead.
  let goal = aim + side * reach;
  if (kind === 'rime' && route !== 1) goal = near ? x - side * 160 : aim - side * 60;
  if (kind === 'cricket' && near && route === 2) goal = x - side * 178;
  if (kind === 'fly' && route === 1) goal = aim + side * 168;
  let to = Math.max(left, Math.min(right, goal));
  // At a gate peel back toward the open side. Never track a dodge after takeoff.
  if (Math.abs(to - x) < 104) to = x < (left+right)/2 ? right : left;
  to = x + Math.max(-span, Math.min(span, to-x));
  w.sfx(kind === 'fly' ? 'buzz' : kind === 'cricket' ? 'chirr' : 'gust');
  return { kind, from:x, to, age:0, up:0, pitch:0, route, height, duration, strokes:0 };
}

/** Non-damaging passes. Return false on touchdown, with zero altitude and no overshoot. */
export function airborne(f: Foe, pass: Flight, dt: number, w: World): boolean {
  const { kind, from, to, height, duration, route } = pass;
  pass.age += dt;
  const u = Math.min(1, pass.age / duration);
  const wave = Math.sin(Math.PI*u);
  let along = .5 - .5*Math.cos(Math.PI*u);
  let lift = wave;
  let rate: number;
  switch (kind) {
    case 'rime': // Floating dip, high wind ride, or a reluctant retreat with a late lift.
      if (route === 0) lift *= 1 - .38 * wave ** 8;
      if (route === 1) lift = Math.sin(Math.PI * along);
      if (route === 2) {
        along += .12 * wave * Math.sin(2*Math.PI*u);
        lift *= .73 - .25 * Math.sin(2*Math.PI*u);
      }
      rate = 1.4 - .94 * wave ** 2;
      break;
    case 'seraph': { // Climb on strong beats, hold the wings open through the dive, flare to land.
      const crest = [ .28, .48, .36 ][route]!;
      const rise = Math.min(1, u / crest);
      const dive = Math.max(0, (u - crest) / (1 - crest));
      along = .13 * rise + .87 * (.5 - .5 * Math.cos(Math.PI * dive));
      lift = Math.sin(rise * Math.PI / 2) * (1 - Math.sin(dive * Math.PI / 2) ** 2);
      if (route === 2) lift += .24 * Math.sin(dive * Math.PI * 2) ** 2 * dive;
      rate = u < crest ? 1.35 : u > .81 ? 1.6 : .2;
      break;
    }
    case 'cricket': { // Bound, vault or stuttering triple skip. Its legs carry it between flurries.
      const jumps = route === 0 ? 2 : route === 1 ? 1 : 3;
      const step = Math.PI * u * jumps;
      lift = .24 * wave + .76 * Math.sin(step) ** 2;
      along = u - .7 * Math.sin(2*step) / (2*Math.PI*jumps);
      rate = 1 + .42 * Math.cos(2*step);
      break;
    }
    case 'fly': { // Looped reversal, weaving overpass or two short false starts.
      const turns = route === 2 ? 2 : 1;
      const weave = Math.sin(2*Math.PI*u*turns);
      along += (route === 1 ? .08 : route === 2 ? -.22 * wave : .33) * wave * weave;
      lift *= route === 1 ? .85 + .15 * weave : .73 + .27 * weave;
      rate = 1 + .23 * Math.cos(6*Math.PI*u);
      break;
    }
  }
  pass.strokes += dt * rate * FLIGHT[kind].beat;
  const x = from + (to - from) * along;
  const dx = x - f.x;
  if (Math.abs(dx) > .1) f.facing = Math.sign(dx);
  f.x = x;
  const up = u === 1 ? 0 : height * lift;
  pass.pitch = w.reduced || !dt ? 0 : Math.max(-.14, Math.min(.14, (pass.up-up)/dt * .0007)) * wave;
  pass.up = up;
  return u < 1;
}

export function wingFrame(pass: Flight): number {
  return Math.floor(pass.strokes * RUN_FRAMES) % RUN_FRAMES;
}
