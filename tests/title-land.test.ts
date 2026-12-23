/**
 * Tests for the title scene's land (T-110): the painted material maps are deterministic and complete, the light rig
 * follows the time of day, and recolouring lays snow, drops leaves and stays stable from run to run. All pure: no DOM.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Env, SeasonId } from '../src/title-scene/types.ts';
import { M, decNx, decNy, encN, type Sheet } from '../src/title-scene/land-sheet.ts';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { CLIFF, EMBER, WID, X0, X1, paintLand } from '../src/title-scene/land-paint.ts';
import { guardianSheet, withGuardian } from '../src/title-scene/land-load.ts';
import { fitFor, stageFor } from '../src/title-scene/fit.ts';
import { buildPalette, keyDir, lightAt, recolor, recolorMist, sunWeight } from '../src/title-scene/land-light.ts';
import { envAt } from '../src/title-scene/clock.ts';
import { hem } from '../src/title-scene/wanderer.ts';
import { lightDiff, mistColor, pulse } from '../src/title-scene/land.ts';
import { fbmP, h01, hash } from '../src/title-scene/land-util.ts';

const raw = () => inflateSync(Buffer.from(readFileSync(new URL('../src/title-scene/guardian.txt', import.meta.url), 'utf8'), 'base64'));
const art = withGuardian(paintLand(), guardianSheet(raw()));
const sheet = (name: string): Sheet => art.sheets.find((s) => s.name === name)!;

function season(id: SeasonId): Record<SeasonId, number> {
  return { autumn: 0, winter: 0, spring: 0, summer: 0, [id]: 1 };
}
function env(over: Partial<Env> = {}): Env {
  return {
    t: 0, day: 0.5, season: 0, weights: season('autumn'),
    sun: { x: 300, y: 30, alt: 0.9 }, moon: { x: 0, y: 320, alt: -0.8, phase: 0.5 },
    light: 1, warmth: 0, snow: 0, precip: { kind: 'none', amount: 0 }, aurora: 0, fog: 0.4, wind: 0.3, cloud: 0.2,
    ...over,
  };
}
const NIGHT: Partial<Env> = { day: 0, light: 0, sun: { x: 300, y: 330, alt: -1 }, moon: { x: 380, y: 60, alt: 0.7, phase: 0.5 } };
const lum = (c: readonly number[]) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

function digest(a: ArrayLike<number>): number {
  let h = 0;
  for (let i = 0; i < a.length; i++) h = hash(h, a[i], i & 1023);
  return h;
}

test('hashes are stable and spread over [0, 1)', () => {
  assert.equal(hash(3, 4, 5), hash(3, 4, 5));
  assert.notEqual(hash(3, 4, 5), hash(4, 3, 5));
  let lo = 1, hi = 0;
  for (let i = 0; i < 1000; i++) { const v = h01(i, 7); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  assert.ok(lo >= 0 && lo < 0.01 && hi < 1 && hi > 0.99);
});

test('periodic noise repeats across the width it tiles', () => {
  for (const y of [0, 3.3, 11]) assert.ok(Math.abs(fbmP(0, y, 8, 5) - fbmP(8, y, 8, 5)) < 1e-9);
});

test('normals survive their encoding', () => {
  for (const [nx, ny] of [[0, 0], [-1, 1], [0.6, -0.4], [1, -1]]) {
    const n = encN(nx, ny);
    assert.ok(Math.abs(decNx(n) - nx) < 0.01 && Math.abs(decNy(n) - ny) < 0.01);
  }
});

test('the land is painted the same way every time', () => {
  const again = withGuardian(paintLand(), guardianSheet(raw()));
  assert.equal(again.sheets.length, art.sheets.length);
  for (let i = 0; i < art.sheets.length; i++) {
    const a = art.sheets[i], b = again.sheets[i];
    assert.equal(digest(a.mat), digest(b.mat), a.name);
    assert.equal(digest(a.nrm), digest(b.nrm), a.name);
    assert.equal(digest(a.sk), digest(b.sk), a.name);
  }
  assert.equal(digest(art.mists[0].dens), digest(again.mists[0].dens));
});

test('layers go back to front and cover the world from the far west to past the view', () => {
  const depths = art.sheets.map((s) => s.depth);
  assert.deepEqual([...depths].sort((a, b) => a - b), depths);
  assert.ok(art.sheets.length >= 6);
  assert.deepEqual(art.sheets.map((s) => s.name), ['range', 'woods', 'guardian', 'vale', 'cliff', 'edge']);
  // The far layers and the valley run the whole width (the cliff and the firs are placed by the screen instead).
  for (const n of ['range', 'woods', 'vale']) assert.ok(sheet(n).x0 === X0 && sheet(n).x0 + sheet(n).w === X1, n);
  // The near layers reach the bottom across the whole width, so nothing of the sky shows under the land.
  const edge = sheet('edge');
  for (let x = 0; x < edge.w - 1; x += 7) assert.ok(edge.mat[(edge.h - 1) * edge.w + x], `edge bottom at ${x + edge.x0}`);
  for (const m of art.mists) assert.equal(m.dens.length, WID * m.h);
});

test('the Guardian fills the valley with his ember alight, a town has grown at his feet, and the cliff has turf to stand on', () => {
  const guardian = sheet('guardian');
  let solid = 0, ember = 0, fired = 0;
  for (let i = 0; i < guardian.mat.length; i++) { if (guardian.mat[i]) solid++; if (guardian.mat[i] === M.EMBER) ember++; if (guardian.emb[i]) fired++; }
  assert.ok(solid > 40000 && ember > 200 && fired > 10000, `${solid} px, ${ember} of ember, ${fired} lit by it`);
  assert.equal(guardian.mat[(EMBER.y - guardian.y0) * guardian.w + EMBER.x - guardian.x0], M.EMBER, 'the ember is where the scene puts its glow');
  assert.ok(art.windows.length > 60);
  assert.ok(art.chimneys.length >= 4 && art.water.length >= 4);
  const cliff = sheet('cliff');
  assert.equal(art.cliffTop.length, CLIFF.x1 - CLIFF.x0);
  for (let x = -330; x < -14; x++) assert.ok(cliff.mat[(art.cliffTop[x - CLIFF.x0]! + 2 - cliff.y0) * cliff.w + x - cliff.x0], `turf at ${x}`);
});

test('the native pixel is a whole number of device pixels, and the menu fits at every size', () => {
  // The stone with every item and a two-line save line, and the logo over it (native px, scripts/art/title-menu.ts).
  const stone = 15 + 32 + 27 + 6 * 24 + 16;
  for (const [w, h, dpr] of [[1280, 720, 1], [1920, 1080, 1], [2560, 1440, 1], [3440, 1440, 1], [3840, 2160, 2], [1366, 768, 1], [1024, 768, 1], [800, 600, 1], [2880, 1800, 2]]) {
    const f = fitFor(w!, h!, dpr), logo = f.shape === 'short' ? 61 : 94, foot = f.shape === 'short' ? 14 : 24;
    assert.ok(Number.isInteger(f.n) && f.n >= 1 && f.vw >= w! / f.n && f.vh >= h! / f.n);
    assert.ok(logo + stone + foot + 4 - (f.shape === 'short' ? 13 : 0) <= f.vh, `${w}x${h}: ${f.shape} ${f.vh}`);
    const s = stageFor(f, f.shape === 'short' ? 204 : 251, 100, logo);
    assert.ok(s.tip < s.gx && s.gx < f.vw && s.tip + s.heroX > 204, `${w}x${h}: the wanderer stands clear of the menu`);
  }
  assert.equal(fitFor(1920, 1080).n, 3);
  assert.equal(fitFor(1280, 720).n, 2);
  assert.equal(fitFor(1170, 2532, 3).shape, 'tall');
  assert.equal(fitFor(2532, 1170, 3).shape, 'side');
  assert.ok(fitFor(720, 1280, 2).vw >= 188, 'the stone fits across a small phone');
});

test('the ember beats gently, and holds still for reduced motion', () => {
  let lo = 1, hi = 0;
  for (let t = 0; t < 20; t += 0.02) { const v = pulse(t, false); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  assert.ok(lo > 0.6 && hi <= 1.02 && hi - lo > 0.15, `${lo}..${hi}`);
  assert.equal(pulse(1, true), pulse(7, true));
});

test('the cape stays pinned at the neck as the hem moves with time and wind', () => {
  for (const length of [17, 28, 29, 31]) {
    for (const t of [0, 1, 2]) assert.equal(hem(0, length, t, 1), 0);
    assert.notEqual(hem(length, length, 0, .5), hem(length, length, 1, .5));
    assert.ok(hem(length, length, 0, 1) > hem(length, length, 0, 0));
  }
});

test('the light rig: dark blue nights, bright days, warm low suns', () => {
  const day = lightAt(env()), night = lightAt(env(NIGHT));
  const dusk = lightAt(env({ day: 0.74, light: 0.4, warmth: 1, sun: { x: 40, y: 160, alt: 0.03 } }));
  assert.ok(lum(day.amb) > lum(night.amb) * 2.5);
  assert.ok(night.amb[2] > night.amb[0], 'night ambient is blue');
  assert.ok(night.key[2] > night.key[0], 'moonlight is cold');
  assert.ok(dusk.key[0] > dusk.key[2] * 2, 'a low sun is red-gold');
  assert.ok(dusk.kx > 0, 'a setting sun behind the Guardian lights from the right');
  assert.ok(night.glow > 0.9 && day.glow < 0.1, 'windows light up at night');
  assert.equal(lightDiff(day, day), 0);
  assert.ok(lightDiff(day, night) > 0.2);
  const mc = mistColor(night, 0.3);
  assert.ok(mc.every((v) => v >= 0 && v <= 1));
});

test('recolouring is stable, leaves empty pixels clear and keeps lit pixels opaque', () => {
  const s = sheet('vale');
  const p = buildPalette(s, lightAt(env()));
  const a = new Uint32Array(s.w * s.h), b = new Uint32Array(s.w * s.h);
  recolor(s, p, a);
  // In bands, as the scene does it a few rows a frame.
  for (let y = 0; y < s.h; y += 13) recolor(s, p, b, y, Math.min(s.h, y + 13));
  assert.deepEqual(a, b);
  for (let i = 0; i < s.mat.length; i++) {
    // Clear where nothing is painted, and where a leaf has fallen with nothing behind it; opaque everywhere else.
    const fallen = s.mat[i] === M.LEAF && !s.under[i] && a[i] === 0;
    if (!s.mat[i] || fallen) assert.equal(a[i], 0);
    else assert.equal(a[i] >>> 24, 255);
  }
});

function count(s: Sheet, e: Env, pred: (px: number, i: number) => boolean): number {
  const out = new Uint32Array(s.w * s.h);
  recolor(s, buildPalette(s, lightAt(e)), out);
  let n = 0;
  for (let i = 0; i < out.length; i++) if (pred(out[i], i)) n++;
  return n;
}
const bright = (px: number) => (px & 255) + ((px >> 8) & 255) + ((px >> 16) & 255) > 560;

test('winter lays snow on the cliff and the far peaks keep theirs all year', () => {
  const cliff = sheet('cliff');
  const bare = count(cliff, env(), bright);
  const snowy = count(cliff, env({ weights: season('winter'), snow: 1 }), bright);
  assert.ok(snowy > bare + 800, `${bare} → ${snowy} bright px`);
  const peaks = sheet('range');
  assert.ok(count(peaks, env({ weights: season('summer') }), bright) > 200, 'summer peaks still white');
});

test('broadleaf trees drop their leaves in winter and fill out in summer', () => {
  const wood = sheet('cliff');
  const clear = (px: number, i: number) => px === 0 && wood.mat[i] === M.LEAF;
  const summer = count(wood, env({ weights: season('summer') }), clear);
  const winter = count(wood, env({ weights: season('winter') }), clear);
  const autumn = count(wood, env({ weights: season('autumn') }), clear);
  assert.ok(summer < autumn && autumn < winter, `${summer} < ${autumn} < ${winter}`);
});

test('mist recolours to its colour with stepped alpha', () => {
  const m = art.mists[0];
  const out = new Uint32Array(WID * m.h);
  recolorMist(m.dens, WID, m.h, [0.5, 0.5, 0.6], 1, out);
  const alphas = new Set<number>();
  for (let i = 0; i < out.length; i++) { alphas.add(out[i] >>> 24); if (!m.dens[i]) assert.equal(out[i], 0); }
  assert.ok(alphas.size >= 7 && alphas.size <= 13, `alpha steps ${[...alphas]}`);
});

test('the key light never flips: over two days its direction, colour and rim move only a little each 0.1 s', () => {
  let prev = lightAt(envAt(0));
  for (let t = 0.1; t < 2 * 160; t += 0.1) {
    const L = lightAt(envAt(t));
    const d = Math.max(Math.abs(L.kx - prev.kx), Math.abs(L.ky - prev.ky), Math.abs(L.kz - prev.kz),
      ...L.key.map((v, i) => Math.abs(v - prev.key[i]!)), ...L.rim.map((v, i) => Math.abs(v - prev.rim[i]!)), Math.abs(L.rimK - prev.rimK));
    assert.ok(d < 0.12, `the key light jumps by ${d.toFixed(3)} at t=${t.toFixed(1)}`);
    prev = L;
  }
});

test('the sun hands the key light to the moon smoothly, and the side turns over smoothly by his axis', () => {
  assert.equal(sunWeight(1, 0), 1);
  assert.equal(sunWeight(0, 0.5), 0);
  assert.equal(sunWeight(0, 0), 1);
  assert.ok(Math.abs(sunWeight(0.3, 0.3) - 0.5) < 1e-9);
  // Left of the Guardian the light comes from the left, right of it from the right, and never with a jump between.
  assert.ok(keyDir(-160, 0.3)[0] < -0.3 && keyDir(120, 0.3)[0] > 0.3);
  for (let x = -60; x < 20; x += 0.25) assert.ok(Math.abs(keyDir(x + 0.25, 0.3)[0] - keyDir(x, 0.3)[0]) < 0.03, `kx jumps at x=${x}`);
});
