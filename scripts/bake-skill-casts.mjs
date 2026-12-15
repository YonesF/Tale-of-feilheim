// Original choreography. Only the PixelFX core painter is used, never the effect catalogue.
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, clearFrame, composite, fit } from '../../pixelfx/src/core/index.js';
import { TRACK, CASTS } from '../src/game/data/casts.ts';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const ramps = [
  ['#703346', '#c86537', '#ffb84d', '#ffed9d', '#fffef3'],
  ['#263057', '#20767c', '#39ddbd', '#93ffe7', '#efffff'],
  ['#751441', '#eb391c', '#ff8d2a', '#ffe56b', '#ffffdc'],
  ['#252752', '#435ebb', '#65bbff', '#aff5ff', '#ffffff'],
];
const { width: w, height: h, feet, frames, fps, ids, release } = TRACK;
const duration = frames / fps;
const sheet = new Pixmap(w * frames, h * ids.length);
const preview = new Pixmap(w * 6, h * ids.length);
const samples = [2, 4, 6, 9, 11, 13];
const tau = 2 * Math.PI;
function paint(p, id, f, c) {
  const u = (f + 0.5) / frames,
    fade = Math.min(1, (1 - u) * 4);
  const y = -14;
  function star(x, y, r) {
    p.line(x - r, y, x + r, y, c[2], fade);
    p.line(x, y - 1.4 * r, x, y + 1.4 * r, c[3], fade);
    p.px(x, y, c[4]);
    p.glow(x, y, r * 2, c[2], 0.45 * fade);
  }
  function ribbon(path, thick, a = fade) {
    for (let i = 0; i <= 52; i++) {
      const k = i / 52,
        [x, y] = path(k),
        r = thick * Math.sin(k * Math.PI) ** 0.7;
      p.disc(x, y, r + 1, c[1], a * 0.5);
      p.disc(x, y, r, c[2], a);
      if (r > 0.45) p.disc(x, y - 0.5, r * 0.48, c[4], a);
    }
  }
  const burst = (x, y, r, count) => {
    for (let j = 0; j < count; j++) {
      const angle = j * 2.4 + 1.1,
        d = r * (0.55 + 0.45 * Math.sin(j * 14) ** 2);
      const dx = Math.cos(angle),
        dy = Math.sin(angle) * 0.69;
      p.line(x + dx * d, y + dy * d, x + dx * (d + 2), y + dy * (d + 2), c[2 + (j % 3)], fade);
    }
  };
  if (id === 'crownfall') {
    const tip = -15 + 15 * Math.min(1, (f / CASTS[id].first) ** 4);
    const impact = f - CASTS[id].first;
    p.glow(0, tip - 10, 9, c[2], 0.17 * fade);
    for (const d of [-1, 1]) {
      p.tri(0, tip, 0, tip - 26, d * 4, tip - 23, c[d + 2], fade);
      p.tri(0, tip - 24, d * 11, tip - 30, d * 7, tip - 23, c[2], fade);
      if (impact < 0) p.line(d * 14, 0, d * (9 + impact), 0, c[3]);
      else ribbon(k => [d * (2 + k * 14), -k * k * (9 + impact * 3)], 1.8);
    }
    p.line(0, Math.max(-47, tip - 34), 0, tip, c[4], fade);
    star(0, tip - 25, 2);
    if (impact >= 0) burst(0, -4, 5 + impact * 2, 16);
    return;
  }
  if (id === 'echo-wing') {
    const a = f * 0.47, size = Math.min(1, (f + 1) / 5) * (f > 13 ? 0.55 : 1);
    for (const d of [-1, 1]) {
      ribbon(k => {
        const t = a + k * 2.7, r = d * (4 + 8 * k) * size;
        return [r * Math.cos(t), -12 + r * Math.sin(t)];
      }, 2.8);
      for (let i = 0; i < 4; i++) {
        const t = a + 2.7 - i * 0.4;
        p.px(d * 11 * Math.cos(t), -12 + d * 11 * Math.sin(t), c[3], fade);
      }
    }
    star(0, -12, f === 9 ? 4 : 1);
    return;
  }
  if (id === 'pyre-heart') {
    const span = f < release ? 5 + f * 3 : f < 10 ? 42 - Math.max(0, f - 7) ** 2 * 3 : 16;
    for (const d of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        ribbon(k => [d * span * k * (1 - j * 0.13),
          -5 - (26 - j * 5) * k ** 2 - 5 * Math.sin(6 * k + f * 0.5) * k - Math.max(0, f - 10) * 2], 3 - j * 0.35);
      }
    }
    p.glow(0, -10, 9, c[1], 0.25 * fade);
    star(0, -10, f >= 10 ? 5 : 2);
    if (f >= 10) burst(0, -12, 10 + (f - 10) * 3, 18);
    return;
  }
  if (id === 'star-aegis') {
    const r = f < release ? 12 - f * 2 : 32 - Math.max(0, 8 - f);
    for (const d of [-1, 1]) {
      ribbon(k => [d * (r - 11 * (2 * k - 1) ** 2), -32 * k], 2.2);
      for (let j = -1; j <= 1; j++) {
        const h = -16 + j * 9;
        const x = d * (r - Math.abs(j) * 4);
        p.tri(x, h, x - 10 * d, h - 6, x - 7 * d, h + 5, c[1], fade * 0.8);
        star(x, h, j ? 2 : 5);
      }
    }
    if (f >= release) burst(0, -16, 2 * f, 14);
    return;
  }
  if (f < release && Object.hasOwn(CASTS, id)) {
    if (id === 'frostwake') {
      for (const d of [-1, 1])
        for (let i = 0; i <= f; i++) p.tri(d * i * 8, 0, d * (i * 8 + 4), -4 - f, d * (i * 8 + 8), 0, c[1 + (i % 3)]);
      p.glow(0, -2, 16, c[2], 0.35);
      return;
    }
    if (id === 'rift-cross') {
      for (const d of [-1, 1]) p.line(-12, -14 + d * 14, -12 + f * 4, -14 + d * (14 - f * 4), c[3]);
      star(-12 + 4 * f, y, 2 + f);
      return;
    }
    if (id === 'ash-comet') {
      p.disc(0, -9, 3 + f * 2, c[1]);
      star(0, -9, 2 + f);
      burst(0, -9, 13 - f * 3, 8);
      return;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4 + f * 0.35;
      p.arc(0, y, 16 - f * 3, 1.5, a, a + 0.87, c[1 + Math.floor(f / 2)]);
    }
    star(0, y, 1 + f);
    return;
  }
  const t = (f - release) / (frames - release);
  if (id === 'rift-cross') {
    for (const [start, sign] of [
      [release, -1],
      [CASTS[id].second, 1],
    ]) {
      if (f < start) continue;
      const age = f - start;
      const a = Math.max(0.08, 1 - age * 0.115) * fade;
      ribbon((k) => [34 * k - 17, y + sign * (k - 0.5) * 30 + Math.sin(k * Math.PI) * 2], 3 * a, a);
      if (sign < 0 && age >= 4 && age <= 7) p.beam(-15, y + 14, 15, y - 14, 1.6, c[3], 0.85);
      if (age < 4) {
        star(0, y, 6 - age);
        burst(0, y, age * 6 + 6, 13);
      }
    }
  } else if (id === 'gale-snare') {
    for (let j = 0; j < 3; j++) {
      const a = t * tau * 1.4 + (j * tau) / 3;
      ribbon((k) => {
        const r = (24 - 20 * k) * (1 - 0.24 * t) * Math.sqrt(fade);
        return [Math.cos(a + k * 4) * r, -18 + Math.sin(a + k * 4) * r * 0.8];
      }, 1.85);
    }
    p.glow(0, -18, 17, c[2], 0.54 * fade);
    star(0, -18, 3);
    burst(0, -18, 27 * (1 - t), 10);
  } else if (id === 'ash-comet') {
    const x = -Math.min(36, 5 + (f - release) * 6) * Math.sqrt(fade);
    for (let j = -1; j <= 1; j++) {
      ribbon((k) => [x * (1 - k) * (1 - j * 0.16), -9 + j * 4 + Math.sin(k * 6 + f + j) * 4 * (1 - k)], 1.65);
    }
    for (let i = 0; i < 4; i++) p.disc(1 + i, -9, (9 - i * 1.7) * Math.sqrt(fade), c[1 + i], fade);
    p.arc(0, -9, 11 * fade, 1.4, -1.1, 1, c[3], fade);
    p.glow(0, -9, 18, c[2], 0.65 * fade);
    for (let i = 0; i < 9; i++) p.dot(x * ((i * 0.33 + f * 0.15) % 1), -9 + Math.sin(i * 4) * 10, c[2 + (i % 3)], fade);
  } else if (id === 'frostwake') {
    for (const d of [-1, 1])
      for (let j = 0; j < 5; j++) {
        const x = d * (5 + j * 7),
          rise =
            (j % 2 ? 15 : 23) *
            Math.min(1, (f - 3) * 0.85) *
            Math.max(0, Math.min(fade, f < 12 ? 1 : (16 - f) * 0.25 - j * 0.04));
        const tip = x + d * 4,
          top = -rise + Math.sin(j) * 2;
        p.tri(x - 5, 0, tip, top, x + 5, 0, c[1], fade);
        p.tri(x - 4, 0, tip, top, x, 0, c[2], fade);
        p.line(x - 4, 0, tip, top, c[4], fade);
        if (j % 2 === 0 && f < 10) star(tip, top, 2);
        p.line(tip, top, x + 3, -5, c[3], fade);
        p.dot(x, top - t * 11, c[3], fade);
      }
    p.glowLine(-34, -4, 34, -4, 9, c[2], 0.43 * fade);
  } else {
    // Eight different casting signatures. Existing contact silhouettes remain underneath.
    const a = tau * u;
    if (id === 'rising-arc') {
      ribbon((k) => [Math.cos(k * 2.6 - 2.4 + a * 0.32) * 24, y + Math.sin(k * 2.6 - 2.4 + a * 0.32) * 21], 1.4);
    } else if (id === 'phantom-step') {
      for (let j = 0; j < 3; j++) ribbon((k) => [-(28 + j * 5) * k, y + 7 * j - 7 + Math.sin(k * 4 + a) * 3], 1.25);
    } else if (id === 'ember-bolt') {
      for (let j = 0; j < 3; j++)
        ribbon((k) => [9 + Math.cos(a + j * 2.1 + k * 2) * 12 * k, y + Math.sin(a + j * 2.1 + k * 2) * 12 * k], 1.3);
      star(9, y, 3);
    } else if (id === 'shield-bash') {
      for (let j = 0; j < 2; j++) {
        const x = 15 - j * 5 + Math.sin(a) * 3;
        ribbon((k) => [x - 9 * (2 * k - 1) ** 2, y + 22 * k - 10], 1.4);
      }
    } else if (id === 'iron-gyre') {
      for (const d of [1, -1])
        ribbon((k) => [d * Math.cos(2 * a + k * 2) * 28, y + d * Math.sin(2 * a + k * 2) * 8], 1.8);
    } else if (id === 'lingering-shade') {
      for (const d of [1, -1]) ribbon((k) => [d * (10 + Math.sin(a + 5 * k) * 4), -k * 32], 1.6);
      burst(0, y, 18 * u, 9);
    } else if (id === 'kindling-pillar') {
      for (let i = -2; i <= 2; i++)
        ribbon((k) => [i * 6 + Math.sin(a + k * 3) * 2, -k * (26 - 6 * Math.abs(i)) * u], 1.6);
    } else if (id === 'warding-bell') {
      for (let j = 0; j < 6; j++) {
        const x = Math.cos(a + (j * tau) / 6) * 18;
        star(x, -4 - Math.abs(Math.sin(a + (j * tau) / 6)) * 26, 1.8);
      }
    }
  }
}

for (const [row, id] of ids.entries()) {
  const c = fit(ramps[row % 4], 5);
  const mod = {
    meta: { name: id, duration, loop: false, size: [w, h], origin: [w / 2, feet], fps },
    draw(p, t) {
      if (t < duration - 1e-6) paint(p, id, Math.floor(t * fps + 1e-6), c);
    },
  };
  const fx = createFx(mod, { x: w / 2, y: feet, light: 0.4 });
  const frame = createFrame(w, h),
    tile = new Pixmap(w, h);
  for (let f = 0; f <= frames; f++) {
    if (f) fx.update(1 / fps);
    fx.draw(clearFrame(frame));
    composite(frame, tile.data);
    if (f === frames) {
      if (tile.data.some((v) => v)) throw new Error(id + ' has no clean ending');
      break;
    }
    const ink = frame.color;
    if (!ink.some((v) => v)) throw new Error(id + ' blank ' + f);
    sheet.blit(tile, w * f, row * h);
    if (samples.includes(f)) preview.blit(tile, w * samples.indexOf(f), row * h);
  }
}
writeFileSync(new URL('../src/game/world/skill-casts.png', import.meta.url), encodePNG(sheet));
if (process.argv[2]) writeFileSync(process.argv[2], encodePNG(preview));
