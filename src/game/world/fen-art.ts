import type { Renderer } from '../engine/core.ts';
import type { Singer } from '../combat/vesper.ts';
import { FEN } from '../data/vesper.ts';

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

export function drawFen(r: Renderer, sheet: HTMLImageElement, cx: number, cy: number, t: number) {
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

// Masks are hand-pixelled facing right. Lower-case strokes shade the lit metal.
const mitre = [
  '...g......p......g...',
  '...bg....pgp....gb...',
  '...bg...pgbgp...gb...',
  '...gbg..gbdbg..gbg...',
  '....pgggbgogbgggp....',
  '....bpbgbpjpbgbpb....',
  '.....gbppgjgppbg.....',
  '....dbggbbgbbggbd....',
  '....dgbdiiiiidbgd....',
  '....dbdiiijjijjid....',
  '....dbdsiibpibgid....',
  '....dbdsiibpgpbid....',
  '...dsbgsiidgpgdid....',
  '...dsbdsiidbgdid.....',
  '..dsdbdssiididss.....',
  '..dsdbggssiiissg.....',
  '.dsddbbpgbbbbgpb.....',
];
const hood = [
  '....ggg....',
  '...gbbbg...',
  '..gbdbdbg..',
  '..gddiddbg.',
  '.bgiiiiiig.',
  '.gdiiijiji.',
  '.bdiiddpdi.',
  'bgsiidbgdi.',
  'bddsiidgi..',
  'sdbggiidss.',
];
const ferryman = [
  '.....bbg.....',
  '....bbgbg....',
  '..bbbgbbbgg..',
  'gggggpppggggg',
  '.ddiiiiiiiid.',
  '..diiiiijjj..',
  '..dsiipbpgd..',
  '..dbsibbgi...',
  '..dgdbddi....',
];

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
    for (let j = -2; j <= 2; j++) {
      const h = 4 + (j % 2 ? 2 : 0) + (warn ? (6 * f.t) / f.warning : 0);
      p(plum, x + j * 5 - 2, y - h, 4, h);
      p(warn ? gold : jade, x + j * 5 - 1, y - h, 2, 3);
    }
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
  if (silenced) {
    for (let i = -1; i <= 1; i++) p(jade, 12 * i, -61 + Math.sin(5 * t + i) * 3, 3, 3);
    g.translate(0, 6);
  }
  const bowed = f.state === 'rest',
    skiff = f.kind === 'skiff',
    robe = f.second ? '#9b344f' : teal;
  const h = (boss ? 47 : 26) + (bowed ? -5 : warn ? 3 : Math.round(Math.sin(t * 4)));
  if (boss && f.state === 'dirge') {
    for (let j = 0; j < 14; j++) {
      const angle = (j * Math.PI) / 7;
      p(jade, Math.cos(angle) * 26, Math.sin(angle) * 25 - 27, 2, 2);
    }
  }
  const light = f.flash > 0 ? pearl : warn ? gold : jade;
  const glint = f.flash > 0 ? pearl : gold;
  const palette: Record<string, string> = {
    g: glint,
    p: pearl,
    b: bronze,
    d: plum,
    i: ink,
    j: light,
    s: slate,
    o: robe,
  };
  const top = -h + (boss ? -6 : 0);
  // Rippling pleats spread as the cantor gathers breath. Leave narrow, dark seams.
  const length = h - 9;
  for (let i = 0; i < length; i++) {
    const k = i / length,
      w = Math.floor((boss ? 7 : 4) + (boss ? 14 : 6) * k * k);
    const left = Math.round(Math.sin(t * 4 - i * 0.19) * k * 2 - (active ? 5 * k : 0));
    const y = 9 - h + i;
    p(ink, left - w - 1, y, 2 * w + 3);
    for (const d of [-1, 1]) {
      p(slate, left + d * (w - 2) - 2, y, 4);
      p(robe, left + d * (w - 1), y, 1);
      p(boss ? plum : blue, left + d * Math.floor(w * 0.62) - 1, y, 3);
      if (i % 7 !== 0) p(boss ? bronze : teal, left + d * Math.floor(w * 0.61), y);
      if (k > 0.82 && i % 3 === 0) p(glint, left + d * (w - 2), y, 2);
    }
    if (k > 0.9) p(ink, left - w + 2, y, Math.floor(k * 4));
  }
  for (const d of [-1, 1]) {
    const lift = f.move === 'sweep' && warn ? d * 5 : warn ? -6 : active ? 2 : 0;
    const hand = boss
      ? warn
        ? f.move === 'lanterns'
          ? -h + 22
          : -h + 1
        : -h + 19 + Math.round(3 * Math.sin(t * 4))
      : -h + 15 + lift;
    const reach = boss ? 19 : 8;
    for (let j = 0; j < reach; j++) {
      const yy = Math.round(10 - h + ((hand + h - 10) * j) / reach);
      p(ink, d * j - 1, yy - 3, 3, 9);
      p(robe, d * j, yy - 2, 1, 5);
      p(bronze, d * j, yy - 3);
      p(glint, d * j, yy + 2);
    }
    p(pearl, d * reach - 1, hand, 3, 3);
    if (boss) {
      p(gold, d * reach, hand + 2, 1, 4);
      bell(g, d * reach, hand + 6, 1);
      for (let j = 0; j < 15; j++) {
        const u = d * (9 + Math.floor(j * 0.62)),
          v = top + 17 - j;
        p(ink, u - 1, v, 3, 3);
        p(bronze, u, v, 2);
        p(glint, u, v);
        if (j % 4 === 1) p(glint, u, v - 3, 1, 3);
      }
    }
  }
  if (boss) {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 21; j++) {
        const k = side * (6 + Math.floor(j * 0.52));
        p(plum, k - 2, top + 16 + j, 5, 2);
        p(j % 5 === 0 ? glint : bronze, k, top + 16 + j);
        p(robe, k - side * 2, top + 16 + j);
      }
    }
  }
  if (boss && f.second && !silenced)
    for (let i = 0; i < 5; i++) bell(g, 34 * Math.cos(t + i * 1.257), -61 + 10 * Math.sin(t + i * 1.257), 1);
  for (let j = 0; j < (boss ? 21 : 9); j++) {
    const yy = 13 - h + j;
    p(ink, -3, yy, 7);
    p(j % 4 === 0 ? glint : bronze, -3, yy);
    p(bronze, 3, yy);
    if (j % 6 < 4) p(j % 3 ? robe : light, 0, yy);
  }
  const mask = boss ? mitre : skiff ? ferryman : hood;
  for (let row = 0; row < mask.length; row++) {
    const line = mask[row];
    for (let i = 0; i < line.length; i++) {
      const color = palette[line[i]];
      if (color) p(color, i - Math.floor(line.length / 2), row + top);
    }
  }
  if (skiff) {
    for (let i = 0; i < 28; i++) {
      const u = 9 + Math.round((i - 15) * (f.move === 'sweep' && warn ? -1.15 : active ? 1.4 : warn ? -0.18 : 0.16)),
        v = -i;
      p(ink, u - 1, v, 4);
      p(i % 6 === 0 ? gold : bronze, u, v, 2);
      if (i > 22) p(pearl, u, v);
    }
  }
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
