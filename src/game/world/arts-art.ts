/**
 * What the bosses throw (T-151), off the sheet scripts/art/arms.ts and hazards.ts paint (T-173): things that fly, what
 * comes up out of the ground, the fronts that cross it and what is thrown on a line. Beams, sound and what drags at you
 * are drawn as they are. Every art shows itself before it can hurt: where it will lie, where it comes from, or the line
 * it will take.
 */
import { ARMS_FRAMES } from '../../generated/arms.ts';
import { line, place, type Arsenal, type Shot } from '../combat/arts.ts';
import { AILS, SILK, type Ail } from '../data/arts.ts';
import { drawBane, lightBane } from './banes-art.ts';
import { drawBeam } from './beam.ts';

type Ink = CanvasRenderingContext2D;
const OUT = '#0b0910';
const { PI, sin, cos, abs, max, min, round, floor, hypot, atan2 } = Math;

let sheet: HTMLImageElement | null = null;
export function setArmsSheet(image: HTMLImageElement): void {
  sheet = image;
}

/** How it flies: 0 as painted, faced the way it goes; 1 pointed along its way; 2 tumbling, this fast; 3 never turned. */
const TURN: Record<string, readonly [0 | 1 | 2 | 3, number?]> = {
  apple: [2, 7], keys: [2, 11], slop: [1], deer: [0], antler: [2, 9], cinder: [3], knife: [1], thrownknife: [1], needle: [1], shade: [0], moth: [3], lampfire: [3],
  greatsword: [2, 13], gravelight: [3], drowned: [0], cleaver: [2, 14], head: [2, 8], flake: [2, 4], lance: [1], snowball: [2, 6], firewheel: [2, 12], shieldshard: [2, 8],
  beastskull: [2, 7], femur: [2, 12], seed: [2, 10], spore: [3], ashsnake: [1], magma: [2, 6], note: [3], bubble: [3], ripple: [3], feather: [1], halo: [3],
  bouquet: [2, 6], lungbubble: [3], noose: [3], carrioncrow: [0], nail: [1], moon: [3], starspark: [2, 5], glass: [2, 6], ribspear: [1], petal: [2, 3], brood: [0],
  madeye: [3], debris: [2, 4], mucus: [1], nymph: [0], screamring: [1], venomdrop: [1], spiderling: [0], bilegob: [1], censer: [3], locust: [1], fatgrub: [0],
  littlefly: [3], offal: [2, 8], eggsac: [2, 4], spittle: [1], legspear: [1], segment: [2, 11], miasma: [3], ink: [1], courtsword: [1], crownray: [1], lawblade: [1], kingshade: [0],
};

/** One picture off the sheet, its anchor on (x, y); only its uppermost `show` rows, standing on the anchor's row. */
function put(g: Ink, name: string, f: number, x: number, y: number, show = Infinity): void {
  const c = ARMS_FRAMES[`${name}.${f}`];
  if (!c || !sheet) return;
  const [sx, sy, w, h, ox, oy] = c;
  const n = show >= oy ? h : max(0, round(show));
  if (n) g.drawImage(sheet, sx, sy, w, n, round(x) - ox, round(y) - (show >= oy ? oy : n), w, n);
}
/** The same picture end to end along x from x0 to x1: `every` px of it at a time. */
function strip(g: Ink, name: string, f: number, every: number, x0: number, x1: number, y: number, show = Infinity): void {
  const c = ARMS_FRAMES[`${name}.${f}`];
  if (!c || !sheet) return;
  const [sx, sy, w, h, ox, oy] = c;
  const n = show >= oy ? h : max(0, round(show));
  if (n) for (let x = round(x0); x < x1; x += every) g.drawImage(sheet, sx, sy, min(w, round(x1) - x), n, x - ox, round(y) - (show >= oy ? oy : n), min(w, round(x1) - x), n);
}
/** The same along any line. */
function along(g: Ink, name: string, f: number, every: number, x0: number, y0: number, x1: number, y1: number): void {
  g.save();
  g.translate(round(x0), round(y0));
  g.rotate(atan2(y1 - y0, x1 - x0));
  strip(g, name, f, every, 0, hypot(x1 - x0, y1 - y0), 0);
  g.restore();
}

function stamp(g: Ink, s: Shot, x: number, y: number, a: number, alpha = 1): void {
  const [turn, rate] = TURN[s.art] ?? [3];
  const [x1, y1] = place(s, a + 0.03);
  const [x0, y0] = place(s, a);
  const going = hypot(x1 - x0, y1 - y0) > 0.05;
  g.save();
  g.globalAlpha = alpha;
  g.translate(round(x), round(y));
  if (turn === 1) g.rotate(s.m === 'hang' && !going ? atan2(s.vy, s.vx) : s.m === 'chase' ? atan2(s.vy, s.vx) : atan2(y1 - y0, x1 - x0));
  else if (turn === 2) g.rotate(round((a * (rate ?? 6) * (x1 < x0 ? -1 : 1)) / (PI / 8)) * (PI / 8));
  else if (turn === 0 && x1 < x0) g.scale(-1, 1);
  put(g, s.art, floor(max(0, a) * 10) % 4, 0, 0);
  g.restore();
}

const rect = (g: Ink, c: string, x: number, y: number, w: number, h: number): void => {
  g.fillStyle = c;
  g.fillRect(round(x), round(y), round(w), round(h));
};
/** A line of square dots, `t` thick. */
function rod(g: Ink, c: string, x0: number, y0: number, x1: number, y1: number, t: number, skip = 1, off = 0): void {
  const n = max(1, Math.ceil(hypot(x1 - x0, y1 - y0) / max(1, t * 0.6)));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) {
    if (skip > 1 && (i + off) % skip) continue;
    g.fillRect(round(x0 + ((x1 - x0) * i) / n - t / 2), round(y0 + ((y1 - y0) * i) / n - t / 2), max(1, round(t)), max(1, round(t)));
  }
}

/** What covers a whole stretch of floor, and how wide one piece of it is. */
const FLOORS: Record<string, number> = { ice: 64, kneel: 44, decree: 40 };
/** What lies or rises where it is: x the middle, y the floor, w its width, k how far it has come up (0 to 1). */
function rise(g: Ink, art: string, x: number, y: number, w: number, k: number, t: number): void {
  const f = floor(t * 9) % 4, c = ARMS_FRAMES[`${art}.${f}`];
  if (!c) return;
  const every = FLOORS[art];
  if (art === 'ice') return strip(g, art, f, every!, x - (w / 2) * k, x + (w / 2) * k, y);
  if (every) {
    if (art === 'decree') g.globalAlpha = 0.8;
    return strip(g, art, f, every, x - w / 2, x + w / 2, y, k < 1 ? c[5] * k : Infinity);
  }
  // Fangs come down; what hangs in the air is simply there.
  if (art === 'bite' || art === 'wellheart' || art === 'holeheart') {
    g.globalAlpha = k;
    return put(g, art, f, x, y - (art === 'bite' ? (1 - k) * 26 : 0));
  }
  put(g, art, f, x, y, k < 1 ? c[5] * k : Infinity);
}

/** How beams look: edge, body, heart. */
const BEAMS: Record<string, readonly [string, string, string]> = {
  frostbreath: ['#455a96', '#83f4ff', '#ffffff'], moltenblade: ['#98321a', '#f6b462', '#fff6d2'], briar: ['#241225', '#932649', '#ff8059'], eyebeam: ['#9f3f47', '#ffcf53', '#fffbc1'],
  flare: ['#a52f2c', '#ffc45c', '#ffffff'], sunspoke: ['#a8741c', '#ffd76a', '#fffbe8'], starline: ['#4a5aa8', '#b9d4ff', '#ffffff'],
};
const GLASS = ['#b02a3c', '#2c6fd0', '#c9a22f'] as const;

function hook(g: Ink, s: Shot, x: number, y: number, t: number): void {
  const [x0, y0, x1, y1] = line(s);
  const X = x1 - x, Y = y1 - y, back = cos(s.p) < 0, f = floor(t * 12) % 4;
  if (s.art === 'silkline') {
    rod(g, '#928c92', x0 - x, y0 - y, X, Y, 2); rod(g, '#f2ecdf', x0 - x, y0 - y - 1, X, Y - 1, 1); rod(g, '#c8c2be', x0 - x, y0 - y + 3 * sin(t * 30), X, Y, 1, 2);
  } else if (s.art === 'tongue') along(g, 'tongue', f, 32, x0 - x, y0 - y, X, Y);
  else along(g, 'chain', 0, 10, x0 - x, y0 - y, X, Y);
  g.save();
  g.translate(round(X), round(Y));
  if (back) g.scale(-1, 1);
  put(g, s.art === 'tongue' ? 'tonguetip' : s.art === 'silkline' ? 'silktip' : 'meathook', f, 0, 0);
  g.restore();
}

/** A front that crosses the ground. */
function front(g: Ink, s: Shot, x: number, y: number, t: number): void {
  const d = s.vx < 0 ? -1 : 1;
  if (s.art === 'soundwall') {
    for (const [lo, hi] of [[0, s.b], [s.c, s.sh]] as const) {
      if (hi - lo < 2) continue;
      const c = ARMS_FRAMES[`scream.${floor(t * 10) % 4}`];
      if (!c || !sheet) continue;
      for (let j = lo; j < hi; j += 24) { const n = round(min(24, hi - j)); g.drawImage(sheet, c[0], c[1], c[2], n, round(x) - c[4], round(y - j) - n, c[2], n); }
    }
    // The way through, outlined so it can be read in time.
    const low = min(s.c, s.sh), from = max(0, s.b);
    g.globalAlpha = 0.5 + 0.3 * sin(t * 12);
    rect(g, '#fffbe8', x - 9, y - from - 1, 18, 1); rect(g, '#fffbe8', x - 9, y - low, 18, 1);
    g.globalAlpha = 1;
    return;
  }
  g.save();
  g.translate(round(x), round(y));
  g.scale(d, 1);
  put(g, s.art, floor(t * 10) % 4, 0, 0);
  g.restore();
}

/** What drags at you: lines running in (or out). */
function draught(g: Ink, s: Shot, x: number, t: number, w: number): void {
  const out = s.vx < 0;
  const c = s.art === 'undertow' ? '#58f0d8' : s.art === 'well' ? '#b9d4ff' : s.art === 'blackhole' ? '#ffc45c' : s.art === 'gale' ? '#a79a98' : '#d8ff7a';
  for (let i = 0; i < 26; i++) {
    const u = (t * (0.7 + (i % 4) * 0.13) + i * 0.137) % 1;
    const far = (out ? u : 1 - u) * w;
    const side = i % 2 ? 1 : -1;
    g.globalAlpha = 0.5 * sin(u * PI);
    // A bright head and the thread it draws after it.
    const Y = s.fl - 4 - ((i * 7) % 46), X = x + side * far, tail = (out ? -side : side) * (i % 3 ? 10 : 15);
    rect(g, c, min(X, X + tail), Y, abs(tail), 1);
    rect(g, '#ffffff', X, Y, 2, 1);
    if (i % 3 === 0) rect(g, c, X + tail * 0.2, Y + 1, tail * 0.4, 1);
  }
  g.globalAlpha = 1;
}

/** Where a thing on the ground will be: its width exactly, filling as the moment comes. */
function brand(g: Ink, color: string, x: number, y: number, w: number, k: number): void {
  rect(g, OUT, x - w / 2 - 1, y - 2, w + 2, 3);
  g.globalAlpha = 0.4 + 0.6 * k;
  rect(g, color, x - w / 2, y - 1, w, 1);
  const q = (w / 2) * k;
  rect(g, '#fffbe8', x - q, y - 1, q * 2, 1);
  rect(g, color, x - w / 2, y - 5, 1, 4);
  rect(g, color, x + w / 2 - 1, y - 5, 1, 4);
  g.globalAlpha = 1;
}

let silk: HTMLImageElement | undefined;
export function setSilkArt(sheet: HTMLImageElement): void {
  silk = sheet;
}

function drawSilk(g: Ink, s: Shot, camX: number, camY: number): void {
  if (!silk) return;
  const { cell, high, rows, spread, unfold, hold, shimmer, snap, tear } = SILK;
  const age = s.age - s.b;
  if (age >= 0) {
    const f = age < spread ? floor(age / spread * unfold)
      : age < spread + hold ? unfold + floor((age - spread) * 12) % shimmer
      : unfold + shimmer + min(snap - 1, floor((age - spread - hold) / tear * snap));
    g.drawImage(silk, f * cell, s.p * high, cell, high, round(s.vx - camX) - cell / 2, round(s.fl - camY) - high + 3, cell, high);
    return;
  }
  // Keep the first length attached to the jaws. The loose end peels away as the knot drops.
  const u = s.age / s.b;
  const [x, y] = place(s);
  const ax = s.x, ay = s.y;
  const loose = max(0, (u - SILK.detach) / (1 - SILK.detach));
  let px = ax, py = ay;
  for (let i = 0; i <= 12; i++) {
    const k = loose + (1 - loose) * i / 12;
    const nx = ax + (x - ax) * k;
    const ny = ay + (y - ay) * k + sin(k * PI) * (8 + sin(k * 12 - u * 17) * 2) * sin(u * PI);
    if (i) rod(g, i % 4 ? '#9ba6ba' : '#e7f8ff', px - camX, py - camY, nx - camX, ny - camY, 1);
    px = nx;
    py = ny;
  }
  g.drawImage(silk, floor(u * 16) * cell, rows * high, cell, high, round(x - camX) - cell / 2, round(y - camY) - high + 11, cell, high);
}

export function drawArts(g: Ink, arms: Arsenal, camX: number, camY: number, t: number, w: number): void {
  const color = arms.kit.color;
  for (const s of arms.shots) {
    // A boss's bane (T-165) draws itself, warning and all.
    if (s.m === 'bane') {
      drawBane(g, s, color, camX, camY, t, false);
      continue;
    }
    const a = s.age;
    const fl = s.fl - camY;
    if (a < 0) {
      if (a < -1.3) continue;
      const k = max(0, min(1, 1 + a / min(1.3, s.wait)));
      switch (s.m) {
        case 'pool': {
          if (s.art === 'smoke') continue;
          brand(g, color, s.x - camX, s.y - camY, s.sw, k);
          if (s.sh > 90) {
            g.globalAlpha = 0.06 + 0.16 * k;
            rect(g, color, s.x - s.sw / 2 - camX, s.y - camY - s.sh, s.sw, s.sh);
            g.globalAlpha = 1;
          }
          break;
        }
        case 'lob': brand(g, color, s.vx - camX, fl, max(8, s.w2), k * 0.4); break;
        case 'sweep': case 'link': case 'hook': {
          const [x0, y0, x1, y1] = line({ ...s, age: 0 }, s.m === 'hook' ? s.life / 2 : 0);
          g.globalAlpha = 0.25 + 0.55 * k;
          rod(g, color, x0 - camX, y0 - camY, x1 - camX, y1 - camY, 1, s.m === 'link' ? 2 : 4, floor(t * 14));
          if (s.m === 'link') for (const [x, y] of [[x0, y0], [x1, y1]] as const) { rect(g, '#ffffff', x - camX - 1, y - camY - 3, 2, 6); rect(g, '#ffffff', x - camX - 3, y - camY - 1, 6, 2); }
          g.globalAlpha = 1;
          break;
        }
        case 'wall': {
          const X = min(w - 14, max(6, s.x - camX));
          const d = s.vx < 0 ? -1 : 1;
          g.globalAlpha = 0.35 + 0.65 * k;
          for (let i = 0; i < 4; i++) rect(g, color, X + d * (i + floor(k * 6)), fl - 9 + i, 2, 8 - i * 2);
          if (s.art === 'soundwall') for (let j = 0; j < s.sh; j += 4) if (j < s.b || j > s.c) rect(g, color, X, fl - j - 3, 3, 2);
          g.globalAlpha = 1;
          break;
        }
        case 'gaze': {
          put(g, 'greateye', min(4, floor(k * 5)), s.x - camX, s.y - camY - 46);
          break;
        }
        case 'pend': g.globalAlpha = k; rod(g, '#7d563b', s.x - camX, s.y - camY, place(s, 0)[0] - camX, place(s, 0)[1] - camY, 1); stamp(g, s, place(s, 0)[0] - camX, place(s, 0)[1] - camY, 0, 0.35 + 0.45 * k); g.globalAlpha = 1; break;
        case 'field': break;
        default: {
          // It gathers where it will set out from; what comes in from the edge is announced there.
          const [x, y] = place(s, 0);
          const X = x - camX;
          if (X < 4 || X > w - 4) {
            const d = X < 4 ? 1 : -1;
            g.globalAlpha = 0.4 + 0.6 * k;
            for (let i = 0; i < 5; i++) rect(g, color, (d > 0 ? 5 : w - 6) + d * (4 - i) + d * floor((t * 9) % 4), y - camY - i, 2, i * 2 + 1);
            g.globalAlpha = 1;
          } else if (a > -0.45) stamp(g, s, X, y - camY, 0, 0.25 + 0.6 * min(1, 1 + a / 0.45));
        }
      }
      continue;
    }
    switch (s.m) {
      case 'pool': {
        if (s.art === 'smoke') continue;
        // Up in a moment, gone as fast; what is drawn never outlives what hurts by more than a blink.
        const k = min(1, a / 0.07) * min(1, (s.life - a) / 0.09 + 0.25);
        if (ARMS_FRAMES[`${s.art}.0`]) rise(g, s.art, round(s.x - camX), round(s.y - camY), s.sw, k, t);
        else brand(g, color, s.x - camX, s.y - camY, s.sw, 1);
        g.globalAlpha = 1;
        break;
      }
      case 'lob': {
        if (s.land === 'webnet') {
          if (a < s.b) brand(g, '#c2dce7', s.vx - camX, fl, s.w2, 0.4 + 0.6 * a / s.b);
          drawSilk(g, s, camX, camY);
          break;
        }
        if (a >= s.b) {
          rise(g, s.land, round(s.vx - camX), round(fl), s.w2, min(1, (a - s.b) / 0.09) * min(1, (s.life - a) / 0.2), t);
          g.globalAlpha = 1;
          break;
        }
        brand(g, color, s.vx - camX, fl, max(8, s.w2), 0.4 + (0.6 * a) / s.b);
        const [x, y] = place(s);
        stamp(g, s, x - camX, y - camY, a);
        break;
      }
      case 'sweep': case 'link': {
        const [x0, y0, x1, y1] = line(s);
        const c = s.art === 'stainedbeam' ? ['#120d1d', GLASS[s.b % 3]!, '#fff0ff'] : BEAMS[s.art] ?? ['#222222', color, '#ffffff'];
        const f = min(1, a / 0.1) * min(1, (s.life - a) / 0.12);
        // A beam ends at the floor.
        const u = y1 > s.fl ? (s.fl - y0) / (y1 - y0) : 1;
        const X = x0 + (x1 - x0) * u - camX, Y = y0 + (y1 - y0) * u - camY;
        if (s.art === 'briar') along(g, 'briar', 0, 32, x0 - camX, y0 - camY, X, Y);
        else drawBeam(g, x0 - camX, y0 - camY, X, Y, s.sw * f, 1, [c[0]!, c[1]!, c[2]!], t);
        if (u < 1) for (let i = 0; i < 4; i++) rect(g, c[2]!, X + sin(t * 40 + i * 2) * 8, fl - 3 - ((t * 60 + i * 5) % 12), 2, 2);
        break;
      }
      case 'hook': hook(g, s, camX, camY, t); break;
      case 'wall': front(g, s, place(s)[0] - camX, fl, t); break;
      case 'field': draught(g, { ...s, fl: fl }, s.x - camX, t, w * 0.55); break;
      case 'gaze': g.globalAlpha = 0.5; rect(g, '#fffbc1', 0, 0, w, 600); g.globalAlpha = 1; break;
      case 'pend': {
        const [x, y] = place(s);
        if (s.art === 'censer') along(g, 'chain', 0, 10, s.x - camX, s.y - camY, x - camX, y - camY - 18);
        else { rod(g, '#4f3322', s.x - camX, s.y - camY, x - camX, y - camY - 20, 3); rod(g, '#aa8155', s.x - camX, s.y - camY, x - camX, y - camY - 20, 1, 3); }
        stamp(g, s, x - camX, y - camY, a);
        break;
      }
      default: {
        const [x, y] = place(s);
        // What goes into the ground is gone.
        if (x - camX < -40 || x - camX > w + 40 || y > s.fl + 2) break;
        stamp(g, s, x - camX, y - camY, a, min(1, (s.life - a) / 0.15));
      }
    }
  }
}

/** Lights for a dark place: where the bright ones are. */
export function lightArts(arms: Arsenal, out: [number, number, number, number][]): void {
  let n = 0;
  for (const s of arms.shots) {
    if (s.m === 'bane') {
      if (n < 14) lightBane(s, out);
      n++;
      continue;
    }
    if (s.age < 0 || s.m === 'field' || s.m === 'gaze' || s.art === 'smoke' || ++n > 14) continue;
    const [x, y] = s.m === 'lob' && s.age >= s.b ? [s.vx, s.fl - 6] : place(s);
    out.push([x, y, 30, 0.6]);
  }
}

/** What has hold of the wanderer: drawn on them, with a small sign over the head that empties as it wears off. */
export function drawAils(g: Ink, list: readonly [Ail, number][], x: number, y: number, t: number, w: number, h: number): void {
  const X = round(x), Y = round(y);
  for (const [i, [a, left]] of list.entries()) {
    const c = AILS[a].color;
    const bx = X - list.length * 6 + i * 12 + 1, by = Y - 16;
    rect(g, OUT, bx - 1, by - 1, 12, 11);
    rect(g, '#241f30', bx, by, 10, 9);
    sign(g, a, bx + 5, by + 4, c);
    rect(g, c, bx, by + 8, 10 * left, 1);
    switch (a) {
      case 'web': case 'root':
        // Threads (or roots) wound round the body, each sagging its own way, knotted where they cross.
        for (let k = 0; k < 5; k++) {
          const y0 = Y + 3 + k * 4, y1 = Y + 2 + ((k * 7) % 5) * 4;
          rod(g, OUT, X - 8, y0 + 1, X + 8, y1 + 1, 1);
          rod(g, c, X - 8, y0, X, (y0 + y1) / 2 + 2, 1); rod(g, k % 2 ? c : '#ffffff', X, (y0 + y1) / 2 + 2, X + 8, y1, 1);
          rect(g, c, X - 9, y0 - 1, 2, 3); rect(g, c, X + 7, y1 - 1, 2, 3);
        }
        break;
      case 'stone': case 'chill': case 'slip': {
        // A crust creeping up from the feet in clumps, thinning as it wears off.
        const high = 8 + 13 * min(1, left * 1.6);
        for (let k = 0; k < high; k++) {
          const half = k > 15 ? 4 : k > 9 ? 6 : 7;
          for (let q = -half; q <= half; q += 2) {
            const v = sin(q * 1.9 + (k >> 1) * 2.7) * 0.5 + 0.5;
            if (v < 0.24 + (k / high) * 0.5) continue;
            g.globalAlpha = 0.72; rect(g, c, X + q, Y + 21 - k, 2, 1);
            if (v > 0.86 || k + 1 >= high) { g.globalAlpha = 0.95; rect(g, '#ffffff', X + q, Y + 21 - k, 1, 1); }
          }
        }
        g.globalAlpha = 1;
        if (a !== 'stone') for (const q of [-6, -2, 3, 6]) rect(g, '#ffffff', X + q, Y + 22, 1, 1 + (abs(q) % 3));
        break;
      }
      case 'burn':
        // Little tongues off the shoulders and the hem, out of step.
        for (let k = 0; k < 5; k++) {
          const u = (t * 1.7 + k * 0.23) % 1, x0 = X - 7 + ((k * 5) % 14), y0 = Y + 19 - ((k * 6) % 15), h1 = round((1 - u) * 6) + 1;
          rect(g, '#6d2412', x0 - 1, y0 - h1, 4, h1); rect(g, c, x0, y0 - h1 - 1, 2, h1 + 1); rect(g, '#ffe9a0', x0, y0 - max(1, h1 >> 1), 1, max(1, h1 >> 1));
        }
        break;
      case 'poison': case 'mire':
        // Bubbles working up through the cloak: rim, light and a burst at the top.
        for (let k = 0; k < 5; k++) {
          const u = (t * 1.1 + k * 0.2) % 1, x0 = X - 6 + ((k * 5) % 12), y0 = Y + 20 - u * 22;
          if (u > 0.86) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2]] as const) rect(g, c, x0 + dx, y0 + dy, 1, 1);
          else { rect(g, OUT, x0 - 1, y0 - 1, 4, 4); rect(g, c, x0, y0 - 1, 2, 4); rect(g, c, x0 - 1, y0, 4, 2); rect(g, '#ffffff', x0, y0, 1, 1); }
        }
        break;
      case 'mad':
        for (let k = 0; k < 8; k++) rect(g, c, X + cos(t * 6 + k * 0.8) * 10, Y - 2 + sin(t * 6 + k * 0.8) * 4, 2, 2);
        break;
      case 'hush': rect(g, OUT, X - 5, Y + 6, 10, 3); rect(g, c, X - 4, Y + 7, 8, 1); break;
      case 'dark': {
        // Only what is near can be seen. What lies on the ground still shows a little.
        const r = 62 + 90 * max(0, 1 - left * 3);
        g.globalAlpha = min(0.9, left * 4);
        g.fillStyle = '#06050a';
        for (let j = 0; j < h; j += 4) {
          const q = abs(j - Y - 10) < r ? Math.sqrt(r * r - (j - Y - 10) ** 2) : 0;
          g.fillRect(0, j, max(0, round(X - q)), 4);
          g.fillRect(round(X + q), j, max(0, w - round(X + q)), 4);
        }
        g.globalAlpha = 1;
      }
    }
  }
}
function sign(g: Ink, a: Ail, x: number, y: number, c: string): void {
  if (a === 'web') { rod(g, c, x - 3, y - 3, x + 3, y + 3, 1); rod(g, c, x + 3, y - 3, x - 3, y + 3, 1); rect(g, c, x - 2, y, 5, 1); rect(g, c, x, y - 2, 1, 5); }
  else if (a === 'poison' || a === 'mire') { rect(g, c, x, y - 4, 1, 2); rect(g, c, x - 1, y - 2, 3, 2); rect(g, c, x - 2, y, 5, 3); rect(g, '#ffffff', x - 1, y, 1, 1); }
  else if (a === 'burn') { rect(g, c, x, y - 4, 2, 3); rect(g, c, x - 2, y - 1, 5, 4); rect(g, '#ffe9a0', x - 1, y + 1, 2, 2); }
  else if (a === 'chill' || a === 'slip') { rect(g, c, x - 3, y, 7, 1); rect(g, c, x, y - 3, 1, 7); rect(g, c, x - 2, y - 2, 1, 1); rect(g, c, x + 2, y + 2, 1, 1); rect(g, c, x + 2, y - 2, 1, 1); rect(g, c, x - 2, y + 2, 1, 1); }
  else if (a === 'hush') { rect(g, c, x - 3, y, 7, 2); rod(g, '#ffffff', x - 3, y + 3, x + 3, y - 3, 1); }
  else if (a === 'dark') { rect(g, c, x - 3, y - 1, 7, 3); rect(g, '#ffffff', x, y, 1, 1); rod(g, '#ffffff', x - 3, y + 3, x + 3, y - 3, 1); }
  else if (a === 'mad') { for (let i = 0; i < 12; i++) rect(g, c, x + cos(i * 0.9) * i * 0.3, y + sin(i * 0.9) * i * 0.3, 1, 1); }
  else { rect(g, c, x - 2, y - 3, 5, 6); rect(g, OUT, x - 1, y - 1, 1, 1); rect(g, OUT, x + 1, y - 1, 1, 1); }
}
