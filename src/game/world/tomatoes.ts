/** The gallery's last word. Everything is sampled from the defeat clock, never from combat. */
import { COLOSSEUM as C } from '../data/colosseum.ts';
import { banks, visibleSeats, seatRandom, STANDS } from './gallery.ts';

const floor = C.floor * 16;
const { round, min, max, floor: int } = Math;
export interface Tomato {
  seat: number; bank: number; x: number; target: number; side: number;
  release: number; flight: number; seed: number;
}
export interface Volley { t: number; over: number | null; tomatoes?: Tomato[] }

export function hecklers(camX: number, width: number, player: number, seed: number): Tomato[] {
  const sx = round(camX * STANDS);
  const seats = visibleSeats(camX, width, seed);
  const left = max(camX + 14, (C.ring[0] + 1) * 16 + 9);
  const right = min(camX + width - 14, C.ring[1] * 16 - 9);
  return seats.slice(0, 17).map(({ seat, bank, x }, i) => {
    const r = (k: number) => seatRandom(i * 8 + k, seed + 113);
    // Scatter across the visible sand, with a few aimed at the fallen fighter.
    const lane = (i * 7 + seed) % 17;
    const aim = i % 5 === 0 ? player + (r(1) - .5) * 94 : left + (right - left) * (lane + r(1)) / 17;
    const target = max(left, min(right, aim));
    const side = target - camX > x - sx ? 1 : -1;
    const release = .31 + i * .168 + int(i / 6) * .26 + r(2) * .105;
    return { seat, bank, x, target, side, release, flight: .48 + bank * .052 + r(3) * .12, seed: int(r(4) * 65536) };
  });
}

// The song takes the foreground. Cue two distant waves and two individual
// cries at release, with silence between them and before the automatic rise.
const calls = [
  [0, 'boo', .021], [4, 'yell', .011], [8, 'boo', .017], [13, 'yell', .009],
] as const;

export function jeer(fall: Volley, dt: number, camX: number, width: number,
  play: (voice: 'boo' | 'yell', volume: number, pan: number) => void) {
  if (!fall.tomatoes || fall.over === null) return;
  const now = fall.t - fall.over;
  for (const [i, voice, volume] of calls) {
    const shot = fall.tomatoes[i];
    if (shot && now - dt < shot.release && now >= shot.release) {
      const side = (shot.x - round(camX * STANDS)) / width - .5;
      play(voice, volume, side * (voice === 'boo' ? .48 : 1.1));
    }
  }
}

const fruit = [
  '.....g..l..',
  '..l.gGlg...',
  '...gglgggl.',
  '..ohrrrroo.',
  '.ohwhrraaro',
  'ohwhrrraado',
  'ohhrrrraado',
  'orrrrraaddo',
  '.oraaaaddo.',
  '..odddddo..',
  '...ooooo...',
];
const colours: Record<string, string> = {
  o:'#440e22', d:'#90132b', a:'#d32123', r:'#ff4023', h:'#ff853d', w:'#fff7bc',
  g:'#579122', G:'#204823', l:'#c5e657',
};
type Ink = CanvasRenderingContext2D;

// Inverse sample on the pixel grid so turning never leaves seams between texels.
const turns = Array.from({ length: 16 }, (_, frame) => {
  const a = frame * Math.PI / 8;
  const c = Math.cos(a), s = Math.sin(a);
  const pixels = [];
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) {
    const ink = fruit[5 + round(y * c - x * s)]?.[5 + round(x * c + y * s)];
    if (ink && ink !== '.') pixels.push({ x, y, colour: colours[ink]! });
  }
  return pixels;
});

function tumble(g: Ink, x: number, y: number, spin: number) {
  for (const p of turns[round(spin * 16) & 15]!) {
    g.fillStyle = p.colour;
    g.fillRect(round(x) + p.x, round(y) + p.y, 1, 1);
  }
}

function burst(g: Ink, x: number, y: number, age: number, seed: number) {
  const spread = min(1, age * 10);
  const wide = round(4 + spread * (3 + seed % 4));
  const dot = (ink: string, dx: number, dy: number, w = 1, h = 1) => {
    g.fillStyle = colours[ink]!;
    g.fillRect(x + round(dx), y + round(dy), w, h);
  };
  // Broken skin, ragged pulp and a torn calyx. A different silhouette at each impact.
  for (let j = -wide; j <= wide; j++) {
    const bulge = 1 - Math.abs(j / wide);
    const top = round(bulge * 3 + seatRandom(j, seed) * 2);
    const bottom = round(bulge + seatRandom(j + 17, seed) * 2);
    dot('o', j, bottom, 1, 1);
    dot('d', j, -top, 1, top + bottom);
    if (top > 1) dot('a', j, -top, 1, top);
    if (top > 2) dot(j % 4 ? 'r' : 'h', j, 1 - top, 1, 1);
  }
  const leaf = (seed % 2 ? -1 : 1) * wide * .55;
  dot('g', leaf, -4, 3, 2);
  dot('l', leaf + 2, -5, 2);
  dot('G', leaf - 1, -3, 3);
  dot('w', -2, -1, 2);
  dot('h', 2, 0, 2);
  for (let i = 0; i < 18; i++) {
    const k = min(1, age / (.21 + seatRandom(i, seed) * .32));
    const dx = (i % 2 ? 1 : -1) * (4 + seatRandom(i + 21, seed) * 20);
    const dy = seatRandom(i + 43, seed) * 6 - 2;
    const h = 4 + seatRandom(i + 64, seed) * 19;
    const a = dx * k, b = dy * k - 4 * h * k * (1 - k);
    if (k === 1 && i > 7) continue;
    if (i % 4 === 0) dot('w', a, b, 2);
    else {
      dot('d', a, b, 3, k < 1 ? 3 : 2);
      dot(i % 3 ? 'r' : 'h', a, b, 2);
    }
  }
}

export function drawTomatoes(g: Ink, fall: Volley, camX: number, camY: number) {
  if (!fall.tomatoes || fall.over === null) return;
  const time = fall.t - fall.over;
  g.save();
  for (const shot of fall.tomatoes) {
    const age = time - shot.release;
    if (age < -.24) continue;
    const u = max(0, age / shot.flight);
    const x = shot.x - round(camX * STANDS) + shot.side * 7;
    const y = banks[shot.bank]! - camY - 26;
    const toX = round(shot.target - camX), toY = floor - camY + shot.seed % 9;
    if (u >= 1) {
      burst(g, toX, toY, age - shot.flight, shot.seed);
      continue;
    }
    const px = x + (toX - x) * u;
    const py = y + (toY - y) * u - 4 * (32 + shot.seed % 18) * u * (1 - u);
    if (u > .65) {
      const w = round(6 * (u - .65) / .35);
      g.fillStyle = '#260f1e99';
      g.fillRect(round(px) - w, toY + 1, w * 2, 2);
    }
    tumble(g, px, py, shot.side * u * 1.25);
  }
  g.restore();
}
