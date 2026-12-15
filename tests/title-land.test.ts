/**
 * Tests for the title scene's land (T-110): the painted material maps are deterministic and complete, the light rig
 * follows the time of day, and recolouring lays snow, drops leaves and stays stable from run to run. All pure: no DOM.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Env, SeasonId } from '../src/title-scene/types.ts';
import { M, decNx, decNy, encN, type Sheet } from '../src/title-scene/land-sheet.ts';
import { CAPE_AX, CAPE_AY, WID, X0, X1, paintCape, paintLand } from '../src/title-scene/land-paint.ts';
import { buildPalette, keyDir, lightAt, recolor, recolorMist, sunWeight } from '../src/title-scene/land-light.ts';
import { envAt } from '../src/title-scene/clock.ts';
import { lightDiff, mistColor } from '../src/title-scene/land.ts';
import { fbmP, h01, hash } from '../src/title-scene/land-util.ts';

const art = paintLand();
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

test('normals survive their nibble encoding', () => {
  for (const [nx, ny] of [[0, 0], [-1, 1], [0.6, -0.4], [1, -1]]) {
    const n = encN(nx, ny);
    assert.ok(Math.abs(decNx(n) - nx) < 0.07 && Math.abs(decNy(n) - ny) < 0.07);
  }
});

test('the land is painted the same way every time', () => {
  const again = paintLand();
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
  for (const s of art.sheets) {
    assert.ok(s.x0 >= X0 && s.x0 + s.w <= X1, s.name);
    assert.ok(s.y0 + s.h >= 200, s.name);
  }
  // The near layers reach the bottom across the whole width, so nothing of the sky shows under the land.
  const edge = sheet('edge');
  for (let x = 0; x < edge.w; x += 7) assert.ok(edge.mat[(edge.h - 1) * edge.w + x], `edge bottom at ${x + edge.x0}`);
  for (const m of art.mists) assert.equal(m.dens.length, WID * m.h);
});

test('the castle stands on the right with windows, a gate, banners and chimneys; the knight kneels on the cliff', () => {
  const castle = sheet('castle');
  let windows = 0, roofs = 0;
  for (let i = 0; i < castle.mat.length; i++) { if (castle.mat[i] === M.WINDOW) windows++; if (castle.mat[i] === M.ROOF) roofs++; }
  assert.ok(windows > 100 && roofs > 800, `${windows} window px, ${roofs} roof px`);
  assert.ok(art.windows.length > 40);
  for (const w of art.windows) assert.ok(w.x > 230 && w.x < X1, `window at ${w.x}`);
  assert.ok(art.gate.x > 320 && art.gate.x < 350);
  assert.ok(art.banners.length >= 3 && art.chimneys.length >= 2 && art.falls.length >= 1);
  const cliff = sheet('cliff');
  let steel = 0, minX = Infinity, maxX = -Infinity;
  for (let y = 0; y < cliff.h; y++)
    for (let x = 0; x < cliff.w; x++)
      if (cliff.mat[y * cliff.w + x] === M.STEEL) { steel++; minX = Math.min(minX, x + cliff.x0); maxX = Math.max(maxX, x + cliff.x0); }
  assert.ok(steel > 200, `${steel} px of armour`);
  assert.ok(minX >= 260 && maxX <= 310, `knight spans ${minX}..${maxX}`);
});

test('the cape hangs from its anchor and moves with its phase', () => {
  const a = paintCape(0, 0.5), b = paintCape(0.5, 0.5);
  let cape = 0;
  for (let i = 0; i < a.mat.length; i++) if (a.mat[i] === M.CAPE) cape++;
  assert.ok(cape > 150, `${cape} px of cape`);
  assert.ok(a.mat[(CAPE_AY + 2) * a.w + CAPE_AX - 4], 'cloth near the shoulders');
  assert.notEqual(digest(a.mat), digest(b.mat));
  assert.equal(digest(paintCape(0.25, 1).mat), digest(paintCape(0.25, 1).mat));
});

test('the light rig: dark blue nights, bright days, warm low suns', () => {
  const day = lightAt(env()), night = lightAt(env(NIGHT));
  const dusk = lightAt(env({ day: 0.74, light: 0.4, warmth: 1, sun: { x: 420, y: 160, alt: 0.03 } }));
  assert.ok(lum(day.amb) > lum(night.amb) * 2.5);
  assert.ok(night.amb[2] > night.amb[0], 'night ambient is blue');
  assert.ok(night.key[2] > night.key[0], 'moonlight is cold');
  assert.ok(dusk.key[0] > dusk.key[2] * 2, 'a low sun is red-gold');
  assert.ok(dusk.kx > 0, 'a setting sun behind the castle lights from the right');
  assert.ok(night.glow > 0.9 && day.glow < 0.1, 'windows light up at night');
  assert.equal(lightDiff(day, day), 0);
  assert.ok(lightDiff(day, night) > 0.2);
  const mc = mistColor(night, 0.3);
  assert.ok(mc.every((v) => v >= 0 && v <= 1));
});

test('recolouring is stable, leaves empty pixels clear and keeps lit pixels opaque', () => {
  const s = sheet('castle');
  const p = buildPalette(s, lightAt(env()));
  const a = new Uint32Array(s.w * s.h), b = new Uint32Array(s.w * s.h);
  recolor(s, p, a);
  // In bands, as the scene does it a few rows a frame.
  for (let y = 0; y < s.h; y += 13) recolor(s, p, b, y, Math.min(s.h, y + 13));
  assert.deepEqual(a, b);
  for (let i = 0; i < s.mat.length; i++) {
    if (!s.mat[i]) assert.equal(a[i], 0);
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
  const peaks = sheet('peaks');
  assert.ok(count(peaks, env({ weights: season('summer') }), bright) > 200, 'summer peaks still white');
});

test('broadleaf trees drop their leaves in winter and fill out in summer', () => {
  const wood = sheet('wood');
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
  assert.ok(alphas.size >= 3 && alphas.size <= 6, `alpha steps ${[...alphas]}`);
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

test('the sun hands the key light to the moon smoothly, and the side turns over smoothly at x = 330', () => {
  assert.equal(sunWeight(1, 0), 1);
  assert.equal(sunWeight(0, 0.5), 0);
  assert.equal(sunWeight(0, 0), 1);
  assert.ok(Math.abs(sunWeight(0.3, 0.3) - 0.5) < 1e-9);
  // Left of the castle the light comes from the left, right of it from the right, and never with a jump between.
  assert.ok(keyDir(200, 0.3)[0] < -0.3 && keyDir(460, 0.3)[0] > 0.3);
  for (let x = 300; x < 360; x += 0.25) assert.ok(Math.abs(keyDir(x + 0.25, 0.3)[0] - keyDir(x, 0.3)[0]) < 0.03, `kx jumps at x=${x}`);
});
