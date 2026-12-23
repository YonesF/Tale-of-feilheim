import type { Renderer } from '../engine/core.ts';
import type { Singer } from '../combat/vesper.ts';
import { FEN } from '../data/vesper.ts';
import { SCENERY } from '../../generated/scenery.ts';
import { flutter, type Firelight } from './firelight.ts';
import { SINGER_ART, singerCell, type SingerRow } from './singer-sheet.ts';

type Ink = CanvasRenderingContext2D;
const ink = '#100f23',
  plum = '#472840',
  bronze = '#ac5b46',
  gold = '#ffbd69',
  pearl = '#fff2bd',
  jade = '#53ddbe',
  teal = '#2e8081',
  slate = '#244257',
  blue = '#172239';
function brush(g: Ink) {
  return (c: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
}

// Hammered bronze, split lip, bright clapper. All coordinates in native pixels.
function bell(g: Ink, x: number, y: number, s: number) {
  const p = brush(g);
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.scale(s, s);
  p(ink, -2, -2, 4, 4);
  p(bronze, -1, -1, 2, 3);
  for (let i = 0; i < 10; i++) {
    const w = [3, 4, 5, 5, 5, 5, 6, 6, 7, 8][i];
    p(ink, -w - 1, i, 2 * w + 2);
    p(plum, -w, i, w * 2);
    p(bronze, -w, i, w + 2);
    p(i < 3 ? pearl : gold, 1 - w, i, 2);
  }
  p(ink, -9, 10, 18, 3);
  p(gold, -8, 9, 16);
  p(bronze, -8, 10, 16);
  p(jade, -1, 11, 3, 3);
  p(pearl, 0, 11);
  p(ink, 2, 6, 1, 3);
  p(ink, 3, 8, 1, 3);
  g.restore();
}

// Full-density bronze work for the chapel bell.
function greatBell(g: Ink, x: number) {
  const p = brush(g);
  p(ink, x - 8, 50, 16, 16);
  p(gold, x - 6, 52, 12, 12);
  p(plum, x - 4, 54, 8, 8);
  for (let j = 0; j < 55; j++) {
    const w = Math.round(12 + Math.min(9, Math.sqrt(8 * j)) + 19 * (j / 55) ** 3);
    p(ink, x - w - 2, 61 + j, 2 * w + 4, 1);
    p(plum, x - w, 61 + j, 2 * w, 1);
    p('#794042', x - w + 2, 61 + j, w + 5, 1);
    p(bronze, x - w + 4, 61 + j, Math.floor(w * 0.47));
    p('#e98b4f', x - w + 7, 61 + j, 3);
    p('#d27949', x + w - 3, 61 + j);
    if ([2, 6, 10, 34, 36, 46, 48, 52].includes(j)) {
      p(bronze, x - w, 61 + j, 2 * w);
      p(gold, x - w + 3, 61 + j, w + 6);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const w = 5 - Math.abs(i);
    p(gold, x - w, 83 + i, 2 * w + 1);
    if (w > 1) p(plum, x - w + 1, 83 + i, 2 * w - 1);
  }
  for (let i = 0; i < 17; i++) {
    const k = i * 5 - 40;
    p(ink, x + k, 116, 4, 3 + (i % 2) * 2);
    p(gold, x + k, 112, 2, 2);
    if (i % 2) p(bronze, x + k, 101, 2, 4);
  }
  for (let i = 0; i < 38; i++) p(ink, x + 15 + Math.floor(i * 0.24) + Math.round(Math.sin(i * 0.6) * 2), 78 + i, 2);
  p(ink, x - 4, 116, 9, 10);
  p(jade, x - 3, 116, 7, 8);
  p(pearl, x - 2, 117, 2, 5);
}

/** Where the tribunal's bells hang: the offset from its middle, the top, and the picture's own `[x, y, w, h, to its middle]`. */
const PEAL = [
  [-155, 88, 152, 240, 56, 56, 28], [-72, 58, 96, 240, 56, 60, 28], [0, 42, 0, 240, 96, 98, 47], [72, 58, 96, 240, 56, 60, 28], [155, 88, 152, 240, 56, 56, 28],
] as const;
/** The nave as it is carved (T-171): sky, water, the outer ruin, mist, then the near plane with everything alight in it. */
function drawNave(r: Renderer, sheet: HTMLImageElement, cx: number, cy: number, t: number, fen: HTMLImageElement, F: Firelight) {
  const g = r.ctx,
    p = brush(g);
  g.save();
  g.translate(0, -cy);
  const far = Math.round(cx * 0.33);
  g.drawImage(sheet, far, 0, r.w, 240, 0, 0, r.w, 240);
  for (let y = 157; y < 192; y += 2) {
    const drift = Math.round(Math.sin(t * 2 + y * 3) * 2 + Math.sin(y * 0.4 + t));
    g.drawImage(sheet, Math.max(0, far + drift), y, r.w, 1, 0, y, r.w, 1);
  }
  // The moon's road over the water, broken by it.
  const moon = 268 - far;
  if (moon > -60 && moon < r.w + 60)
    for (let i = 0; i < 26; i++) {
      const y = 158 + i * 1.32,
        w = 4 + i * 0.7 + Math.sin(t * 1.7 + i * 2.4) * (3 + i * 0.3);
      g.globalAlpha = 0.5 - i * 0.012;
      if (w > 1) p(i % 3 ? '#a8e4cc' : '#e4f8dc', moon - w + Math.sin(t * 0.9 + i * 1.7) * 3, y, w * 2, 1);
    }
  g.globalAlpha = 1;
  const mid = Math.round(cx * 0.62);
  g.drawImage(fen, mid, 0, Math.min(r.w, 1480 - mid), 240, 0, 0, Math.min(r.w, 1480 - mid), 240);
  // Mist lying on the lake in long slow bands, and rings where the arches drip.
  for (let i = 0; i < 7; i++) {
    const w = 150 + ((i * 53) % 90),
      x = ((((i * 211 - cx * 0.74 + t * (3 + (i % 3))) % (r.w + 260)) + r.w + 260) % (r.w + 260)) - 250;
    g.globalAlpha = 0.09;
    for (let k = 0; k < 4; k++) p('#a9dccb', x + k * 13, 163 + ((i * 7) % 20) + k, w - k * 26, 1);
  }
  for (let i = 0; i < 9; i++) {
    const life = (t * 0.45 + i * 0.37) % 1,
      x = ((i * 173 + Math.floor(t * 0.45 + i * 0.37) * 61) % 1920) - cx,
      y = 180 + ((i * 5) % 9);
    if (x < -20 || x > r.w + 20 || !t) continue;
    if (life < 0.3) { g.globalAlpha = 0.6; p('#bfe9da', x, y - (0.3 - life) * 240, 1, 3); continue; }
    g.globalAlpha = 0.5 * (1 - life);
    const q = 2 + (life - 0.3) * 12;
    p('#c6f0e0', x - q, y, 3, 1); p('#c6f0e0', x + q - 2, y, 3, 1); p('#c6f0e0', x - q * 0.5, y - 1, q, 1); p('#7fc0b4', x - q * 0.5, y + 1, q, 1);
  }
  g.globalAlpha = 1;
  g.drawImage(sheet, cx, 240, r.w, 240, 0, 0, r.w, 240);
  // The roses let the moon through in their own colours; it leans down across the nave.
  F.begin(g);
  SCENERY.fen.roses.forEach(([x, y, R], i) => {
    const X = x - cx;
    if (X < -180 || X > r.w + 120) return;
    const breath = t ? Math.sin(t * 0.7 + i) * 0.07 : 0;
    F.fall(g, 'frost', X, y, R * 2 + 24, 0.62 + breath);
    F.fall(g, 'soul', X + 62, 172, 72, 0.44 + breath);
  });
  SCENERY.fen.lamps.forEach(([x, y], i) => F.fall(g, 'fire', x - cx, y, 48, 0.62 + flutter(t, i * 3 + 1) * 1.2));
  F.end(g);
  g.globalCompositeOperation = 'lighter';
  for (const [x, y, R] of SCENERY.fen.roses) {
    const X = x - cx;
    if (X < -180 || X > r.w + 120) continue;
    for (let k = 0; k < 5; k++) {
      const u = (k - 2) / 2.6;
      g.fillStyle = k % 2 ? 'rgba(150, 110, 190, 0.05)' : 'rgba(110, 200, 200, 0.055)';
      g.beginPath();
      g.moveTo(Math.round(X + (u - 0.16) * R), y + R * 0.5);
      g.lineTo(Math.round(X + (u + 0.16) * R), y + R * 0.5);
      g.lineTo(Math.round(X + 62 + (u + 0.2) * R * 2.1), 192);
      g.lineTo(Math.round(X + 62 + (u - 0.2) * R * 2.1), 192);
      g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
  const altar = 104 * 16 - cx;
  if (altar < r.w + 190) {
    PEAL.forEach(([dx, y, sx, sy, w, h, half], i) => {
      const x = altar + dx;
      for (let k = Math.abs(dx) > 100 ? 70 : 26; k < y + 6; k += 5) { p(ink, x - 2, k, 5, 4); p(k % 10 < 5 ? '#5a5866' : '#403f4e', x - 1, k, k % 10 < 5 ? 1 : 3, 4); }
      // They have not stopped moving since she cut the rope.
      g.drawImage(fen, sx, sy, w, h, x - half + (t ? Math.round(Math.sin(t * 0.8 + i * 1.9) * (i === 2 ? 0.6 : 1.1)) : 0), y - (i === 2 ? 8 : 6), w, h);
    });
  }
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 1.4 + i * 2.1);
    p(i % 4 ? '#8fe8cc' : '#ffe2a0', ((((i * 79 + t * (4 + (i % 3) * 3) - cx * 0.9) % (r.w + 8)) + r.w + 8) % (r.w + 8)) - 4, 118 + 54 * Math.sin(i * 31 + t * 0.4), 1, 1);
  }
  g.restore();
}

export function drawFen(r: Renderer, sheet: HTMLImageElement, cx: number, cy: number, t: number, fen?: HTMLImageElement, F?: Firelight) {
  if (fen && F) { drawNave(r, sheet, cx, cy, t, fen, F); return; }
  const g = r.ctx,
    p = brush(g);
  g.save();
  g.translate(0, -cy);
  const far = Math.round(cx * 0.33);
  g.drawImage(sheet, far, 0, r.w, 240, 0, 0, r.w, 240);
  for (let y = 157; y < 192; y += 2) {
    const drift = Math.round(Math.sin(t * 2 + y * 3) * 2 + Math.sin(y * 0.4 + t));
    g.drawImage(sheet, Math.max(0, far + drift), y, r.w, 1, 0, y, r.w, 1);
  }
  g.drawImage(sheet, cx, 240, r.w, 240, 0, 0, r.w, 240);
  const altar = 104 * 16 - cx;
  if (altar < r.w + 168) {
    for (let j = -2; j <= 2; j++) {
      const y = 64 + Math.abs(j) * 16;
      const chainX = altar + j * 72;
      for (let i = 0; i < y; i += 6) {
        p(ink, chainX - 2, i, 5, 5);
        p(blue, chainX - 1, i + 1, 3, 3);
        p(bronze, chainX - 2, i + 1, 1, 3);
        p(ink, chainX, i + 3, 1, 5);
      }
      if (j === 0) greatBell(g, altar);
      else {
        bell(g, chainX, y, 2);
        for (let k = -3; k <= 3; k++) {
          const u = chainX + 4 * k;
          p(bronze, u, y + 16, 3);
          p(gold, u + 1, y + 15);
          p(k % 2 === 0 ? plum : ink, u, y + 21, 2, 3);
        }
        p(pearl, chainX - 5, y + 4, 1, 7);
      }
    }
    for (let i = 0; i < 96; i++) {
      const angle = (i * Math.PI) / 48 + t * 0.09;
      p(i % 4 ? bronze : gold, altar + 88 * Math.sin(angle), 122 + 68 * Math.cos(angle), 2, i % 4 ? 2 : 5);
    }
  }
  for (let i = 0; i < 40; i++)
    p(i % 3 ? jade : pearl, ((i * 79 + t * 9) % (r.w + 8)) - 4, 113 + 56 * Math.sin(i * 31 + t * 0.64), 1, 2);
  g.restore();
}

export function drawRushes(g: Ink, cx: number, cy: number, player: number, t: number) {
  if (cx > 832 || cx + g.canvas.width < 704) return;
  const p = brush(g);
  g.save();
  g.globalAlpha = Math.min(1, Math.max(0.12, (player - 800) / 32));
  for (let i = 0; i < 128; i++) {
    const x = 704 + i - cx;
    p(blue, x, 160 - cy, 1, 32);
    const h = 17 + ((i * 41) % 16);
    p(i % 3 ? slate : teal, x, 192 - cy - h, 1, h);
    if (i % 9 === 0) p(i % 4 ? teal : jade, x, 189 - cy - h, 2, 5);
  }
  p(gold, 744 - cx, 175 - cy + Math.sin(t * 3) * 2, 2, 2);
  g.restore();
}

// Maera, her choir and the ferrymen are sculpted in scripts/art/singers.ts and cut from one sheet (T-172).
let singers: HTMLImageElement | null = null;
export function setSingerSheet(image: HTMLImageElement): void {
  singers = image;
}
const whites = new Map<string, HTMLCanvasElement>();
function drawVoice(g: Ink, row: SingerRow, pose: string, n: number, flash: boolean): void {
  if (!singers) return;
  const at = SINGER_ART[row],
    [first, count] = at.poses[pose],
    i = first + Math.max(0, Math.min(count - 1, Math.floor(n))),
    [sx, sy] = singerCell(at, i);
  g.drawImage(singers, sx, sy, at.w, at.h, -at.ox, -at.oy, at.w, at.h);
  if (!flash) return;
  // Its white silhouette, made the first time this picture is struck.
  const key = row + i;
  let c = whites.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = at.w;
    c.height = at.h;
    const k = c.getContext('2d')!;
    k.drawImage(singers, sx, sy, at.w, at.h, 0, 0, at.w, at.h);
    k.globalCompositeOperation = 'source-in';
    k.fillStyle = pearl;
    k.fillRect(0, 0, at.w, at.h);
    whites.set(key, c);
  }
  g.save();
  g.globalAlpha *= 0.75;
  g.drawImage(c, -at.ox, -at.oy);
  g.restore();
}
/** Which picture of a body this moment is. */
function voiceOf(f: Singer, t: number): readonly [row: SingerRow, pose: string, n: number] {
  const k = f.state === 'warn' ? f.t / f.warning : f.state === 'strike' ? f.t / f.duration : 0;
  if (f.isBoss) {
    const row = f.second ? 'cracked' : 'maera';
    if (f.dead) return [row, 'fall', (f.t / FEN.fade) * 4];
    switch (f.state) {
      case 'sealed':
        return [row, 'dirge', (t * 1.2) % 2];
      case 'wake':
        return [row, 'raise', (f.t / FEN.wake) * 3];
      case 'dirge':
        return [row, 'dirge', (t * 5) % 2];
      case 'warn':
        return f.move === 'lanterns' || f.move === 'return' || f.move === 'tide' ? [row, 'spread', k * 2] : [row, 'raise', k * 3.4];
      case 'strike':
        return f.move === 'lanterns' || f.move === 'return' ? [row, 'spread', 1] : [row, 'strike', k * 2];
      case 'rest':
        return [row, 'rest', (t * 1.6) % 2];
    }
    return [row, 'idle', (t * 6) % 6];
  }
  if (f.kind === 'skiff') {
    if (f.dead) return ['skiff', 'fall', (f.t / FEN.fade) * 3];
    if (f.state === 'warn') return ['skiff', f.move === 'sweep' ? 'wind' : 'aim', k * 2];
    if (f.state === 'strike') return f.move === 'sweep' ? ['skiff', 'sweep', k * 3] : ['skiff', 'rush', (t * 12) % 2];
    if (f.state === 'rest') return ['skiff', 'rest', (t * 1.6) % 2];
    // Ten pixels to a step, whatever carries him.
    const last = strides.get(f),
      moved = last ? Math.abs(f.x - last.x) : 0;
    const now = { x: f.x, way: (last?.way ?? 0) + (moved < 8 ? moved : 0), still: moved > 0.01 ? 0 : (last?.still ?? 9) + 1 };
    strides.set(f, now);
    return now.still < 4 ? ['skiff', 'move', (now.way / 2.5) % 8] : ['skiff', 'idle', (t * 4) % 4];
  }
  if (f.dead) return ['cantor', 'fall', (f.t / FEN.fade) * 3];
  if (f.state === 'warn') return ['cantor', 'raise', k * 3.4];
  if (f.state === 'strike') return ['cantor', 'strike', k * 2];
  if (f.state === 'rest') return ['cantor', 'rest', (t * 1.6) % 2];
  return ['cantor', 'idle', (t * 4) % 4];
}
const strides = new WeakMap<Singer, { x: number; way: number; still: number }>();

export function drawSinger(g: Ink, f: Singer, cx: number, cy: number, t: number) {
  const p = brush(g),
    warn = f.state === 'warn',
    active = f.state === 'strike',
    boss = f.isBoss;
  const x = Math.round(f.x - cx),
    y = Math.round(f.y - cy);
  g.save();
  if (warn || active) {
    if (f.move === 'answer' && warn) {
      for (let i = -1; i <= 1; i++) p(jade, f.target - cx + i * FEN.step - 7, y - 3, 14, 3);
    }
    for (const b of f.zones()) {
      const left = b.x - cx,
        top = b.y - cy;
      if (f.move === 'orb' || f.move === 'lanterns' || f.move === 'return' || f.move === 'sweep') continue;
      if (f.move === 'tide') {
        const dir = left + b.w / 2 < f.target - cx ? 1 : -1;
        const edge = dir > 0 ? left : left + b.w - 1;
        if (warn) {
          const span = FEN.tide.distance;
          for (let i = 1; i < 5; i++) {
            const u = edge + (dir * i * span) / 5;
            for (let j = -3; j <= 3; j++) p(jade, u - dir * Math.abs(j), y - 7 + j, 2);
          }
          p(gold, f.target - cx - 2, y - 6, 4, 6);
        }
        for (let i = 0; i < b.w; i++) {
          const u = edge + dir * i;
          const rise = Math.floor(b.h * (0.22 + 0.78 * Math.sin((i / b.w) * Math.PI * 0.78)));
          p(active ? teal : slate, u, y - rise, 1, rise);
          p(active ? pearl : jade, u, y - rise, 1, 2);
          p(active ? jade : gold, u, y - 3, 1, 3);
        }
        continue;
      }
      if (warn && f.kind !== 'vent') {
        const k = f.t / f.warning;
        if (f.move === 'rush') {
          const reach = b.w - 12;
          for (let i = 1; i <= 4; i++) {
            for (let dy = -2; dy <= 2; dy++)
              p(i <= k * 4 ? pearl : gold, x + f.facing * ((reach * i) / 4 - Math.abs(dy)), y - 6 + dy, 2);
          }
        } else {
          // Rising sparks trace the footprint without drawing the collision volume.
          const count = f.move === 'toll' ? Math.ceil(b.w / 18) : 2;
          for (let i = 0; i < count; i++) {
            const u = left + 2 + (i * (b.w - 4)) / (count - 1);
            const v = y - 3 - Math.floor(k * 5);
            p(gold, u, v + 2, 1, 2);
            p(pearl, u, v);
            p(gold, u - 1, v + 1);
            p(gold, u + 1, v + 1);
          }
        }
      }
      if (f.move === 'bellfall') {
        const u = left + b.w / 2;
        if (warn) {
          const k = f.t / f.warning;
          for (let i = 0; i < y - 88; i += 5) p(bronze, u - 1, i, 3, 4);
          bell(g, u, y - 92 + Math.floor(k * 9), 2);
          for (let i = -5; i <= 5; i++) p(pearl, u + i, y - 28 - Math.abs(i), 1, 2);
        } else {
          bell(g, u, top + 5, 2);
        }
      }
    }
  }
  if (warn && f.move === 'sweep') {
    for (const d of [-1, 1])
      for (let dy = -3; dy <= 3; dy++) p(gold, x + d * (FEN.sweep.radius - Math.abs(dy)), y - 7 + dy, 2);
  }
  if (f.kind === 'vent') {
    g.translate(x, y);
    if (warn) drawVoice(g, 'vent', 'raise', (3 * f.t) / f.warning, false);
    else if (active) drawVoice(g, 'vent', 'strike', 0, false);
    else drawVoice(g, 'vent', 'idle', (t * 2) % 2, false);
    g.restore();
    return;
  }
  g.translate(x, y);
  g.scale(f.facing, 1);
  if (f.dead) {
    const k = Math.min(1, f.t / FEN.fade);
    g.globalAlpha = 1 - k;
    g.translate(0, Math.round(18 * k));
    for (let i = -4; i <= 4; i++) p(gold, i * 4, -20 - 42 * k * (1 + (i % 3) * 0.2), 2, 4);
  }
  if (f.warded) {
    // The gold rim vanishes on the first frame the player can hit again.
    for (let i = 0; i < 112; i++) {
      const angle = (i * Math.PI) / 56;
      p(i % 7 ? gold : pearl, Math.cos(angle) * 25, Math.sin(angle) * 32 - 32, 1, i % 7 ? 1 : 3);
    }
    for (let j = -18; j <= 18; j += 6) p('#ffca7028', j, -52, 2, 40);
  }
  const silenced = f.echoed && f.state === 'rest';
  if (silenced) for (let i = -1; i <= 1; i++) p(jade, 12 * i, (boss ? -74 : -44) + Math.sin(5 * t + i) * 3, 3, 3);
  if (boss && f.state === 'dirge') {
    for (let j = 0; j < 18; j++) {
      const angle = (j * Math.PI) / 9 + t * 0.6;
      p(j % 3 ? jade : pearl, Math.cos(angle) * 30, Math.sin(angle) * 9 - 6, 2, 1);
    }
  }
  // Five bells circle behind her once hers has cracked.
  if (boss && f.second && !silenced && !f.dead)
    for (let i = 0; i < 5; i++) bell(g, 50 * Math.cos(t + i * 1.257), -54 + 12 * Math.sin(t + i * 1.257), 1);
  drawVoice(g, ...voiceOf(f, t), f.flash > 0);
  g.restore();
}

// Pre-rendered pixelfx clips. The animation samples combat time, including hitstop and slow motion.
export function drawCast(g: Ink, sheet: HTMLImageElement, f: Singer, cx: number, cy: number) {
  const warn = f.state === 'warn',
    strike = f.state === 'strike',
    tail = f.state === 'rest' && f.t < 0.32;
  if (!warn && !strike && !tail) return;
  const p = brush(g),
    x = Math.round(f.x - cx),
    y = Math.round(f.y - cy);
  const k = warn ? f.t / f.warning : strike ? f.t / f.duration : f.t / 0.32;
  function frame(
    row: number,
    n: number,
    w: number,
    h: number,
    u: number,
    v: number,
    width = w,
    height = h,
    flip = false,
  ) {
    g.save();
    g.translate(Math.round(u), Math.round(v));
    if (flip) g.scale(-1, 1);
    g.drawImage(
      sheet,
      Math.min(15, Math.max(0, Math.floor(n))) * 96,
      row * 112,
      w,
      h,
      -Math.round(width / 2),
      0,
      width,
      height,
    );
    g.restore();
  }
  g.save();
  g.imageSmoothingEnabled = false;
  g.globalAlpha = (f.reduced ? 0.72 : 1) * (tail ? 1 - k : 1);
  if (f.move === 'orb' || f.move === 'lanterns' || f.move === 'return') {
    const back = f.move === 'return';
    for (const lane of f.paths) {
      const dir = Math.sign(lane) * (back ? -1 : 1),
        start = x + (back ? lane : 0);
      const v = y - (back ? FEN.lantern.high : FEN.lantern.low);
      // The turn is harmless. Let the lanterns float up to their return lanes.
      const rise = back && warn ? (FEN.lantern.high - FEN.lantern.low) * (1 - Math.min(1, k * 2)) ** 2 : 0;
      if (warn) {
        for (let j = 12; j < Math.abs(lane); j += 16) {
          for (let dy = -3; dy <= 3; dy++)
            p(j < k * Math.abs(lane) ? pearl : jade, start + dir * (j - Math.abs(dy)), v + dy);
        }
      }
      const u = start + dir * Math.abs(lane) * (strike ? k : tail ? 1 : 0);
      if (strike && !f.reduced) {
        for (let j = 1; j < 5; j++) {
          p(j % 2 ? teal : jade, u - dir * (j * 4 + 4), v + Math.sin(j * 2 + k * 11) * 3, 5 - j, 2);
        }
      }
      const s = warn && !back ? Math.round(12 + 14 * k) : 26;
      frame(0, f.reduced ? 0 : k * 16, 32, 32, u, v + rise - s / 2, s, s, dir < 0);
    }
  } else if (f.move === 'sweep' || f.move === 'rush') {
    const sweep = f.move === 'sweep';
    const n = warn ? k * 2 : strike ? 4 + k * 4 : 8 + k * 8;
    if (sweep && strike) {
      for (const d of [-1, 1]) p(pearl, x + d * (FEN.sweep.radius - 1), y - 11, 2, 4);
    }
    frame(1, n, 72, 36, x, y - 24, sweep ? 86 : 44, 32, f.facing < 0);
  } else if (f.move === 'tide') {
    if (tail) frame(3, 1 + k * 14, 80, 50, f.target - cx, y - 29, 56, 37);
    else
      for (const b of f.zones()) {
        const u = b.x + b.w / 2;
        frame(4, warn ? k * 4 : 4 + k * 6, 96, 52, u - cx, y - 18, 40, 22, u > f.target);
      }
  } else if (f.move === 'bellfall' || f.kind === 'vent' || f.move === 'toll') {
    const start = f.move === 'bellfall' ? FEN.bellfall.fall : 0;
    if (!warn && (tail || f.t >= start)) {
      const n = tail ? 6 + k * 9 : 1 + (5 * (f.t - start)) / (f.duration - start);
      if (f.move === 'toll') {
        for (let u = (FEN.gate + 1) * 16 + 20; u < FEN.exit * 16; u += 40) frame(3, n, 80, 50, u - cx, y - 15, 44, 20);
      } else frame(3, n, 80, 50, f.target - cx, y - 24, 56, 31);
    }
  } else {
    for (const b of f.zones()) {
      frame(2, warn ? k * 3 : strike ? 3 + k * 7 : 10 + k * 5, 72, 112, b.x + b.w / 2 - cx, y - 154, 36, 169);
    }
  }
  g.restore();
}
