/**
 * Node tests for Aurelheim's knight barks (TD-036): they are drawn in the game's pixel font at its design size, and a
 * bark too long for the view wraps between words and stays inside it on its pill.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Renderer } from '../src/game/engine/core.ts';
import { ECHO_FONT } from '../src/game/systems/render.ts';
import {
  BARK_FONT,
  BARK_LINE,
  BARK_PILL_H,
  BARK_PILL_TOP,
  drawAurelheimCombatFx,
  wrapBark,
} from '../src/game/aurelheim/render.ts';

/** A stand-in for Pixel Operator at 14px: every character 6 px wide. */
const CHAR_W = 6;
const width = (s: string): number => s.length * CHAR_W;
const ALDRIC = 'You fight well. Now see what you were fighting.';

test('knight barks use the game\'s pixel font at its 16px design size, the same as the echo (TD-036)', () => {
  const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  const fonts = readFileSync(new URL('../src/styles/fonts.css', import.meta.url), 'utf8');
  const family = tokens.match(/--font-pixel:\s*'([^']+)'/)?.[1];
  assert.equal(family, 'Pixel Operator', '--font-pixel names Pixel Operator first');
  const m = BARK_FONT.match(/^(\d+)px "([^"]+)", /);
  assert.ok(m, 'BARK_FONT is "<size>px "<family>", <fallbacks>"');
  assert.equal(m[2], family, 'the barks use the pixel font');
  const face = fonts.split('@font-face').find((b) => b.includes(`'${family}'`) && b.includes('font-weight: 400;'));
  const adjust = Number(face?.match(/size-adjust:\s*(\d+)%/)?.[1]);
  assert.equal(Math.round((Number(m[1]) * adjust) / 100), 16, 'size × size-adjust lands on the 16px design size');
  assert.equal(BARK_FONT, ECHO_FONT, 'the barks and the echo use one font');
});

test('wrapBark breaks between words to fit the width, greedily', () => {
  assert.deepEqual(wrapBark(ALDRIC, 400, width), [ALDRIC], 'a bark that fits stays on one line');
  assert.deepEqual(wrapBark(ALDRIC, 179, width), ['You fight well. Now see what', 'you were fighting.']);
  assert.deepEqual(wrapBark(ALDRIC, 100, width), ['You fight well.', 'Now see what you', 'were fighting.']);
  assert.deepEqual(wrapBark('Doubt is corruption.', 60, width), ['Doubt is', 'corruption.'], 'a word wider than the line keeps a line of its own');
  for (const maxW of [60, 100, 140, 179, 220]) {
    const lines = wrapBark(ALDRIC, maxW, width);
    assert.equal(lines.join(' '), ALDRIC, `no word is lost or split at ${maxW}`);
    lines.forEach((line, i) => {
      if (line.includes(' ')) assert.ok(width(line) <= maxW, `line ${i} fits ${maxW}`);
      const next = lines[i + 1]?.split(' ')[0];
      if (next) assert.ok(width(`${line} ${next}`) > maxW, `line ${i} could not take the next word at ${maxW}`);
    });
  }
});

/** Draws one bark at `x` with the combat-fx pass on a fake renderer `w` art pixels wide, recording the calls. */
function drawBark(w: number, x: number, text: string): string[] {
  const events: string[] = [];
  const ctx = {
    save: () => events.push('save'),
    restore: () => events.push('restore'),
    measureText: (s: string) => ({ width: width(s) }),
    fillRect: (...a: number[]) => events.push(`fillRect ${a.join(' ')}`),
    fillText: (s: string, tx: number, ty: number) => events.push(`fillText ${tx} ${ty} ${s}`),
    set font(v: string) { events.push(`font ${v}`); },
    set textAlign(v: string) { events.push(`textAlign ${v}`); },
    set globalAlpha(_v: number) {},
    set fillStyle(_v: string) {},
  };
  const r = { ctx, w } as unknown as Renderer;
  drawAurelheimCombatFx(r, 0, 0, 0, [], [], [], [], [{ x, y: 100, text, t: 1, maxT: 2.6 }]);
  return events;
}

test('a long bark wraps in a narrow portrait view and stays inside it on its pill (TD-036)', () => {
  const w = 195;
  const events = drawBark(w, 20, ALDRIC);
  assert.ok(events.includes(`font ${BARK_FONT}`), 'the bark sets BARK_FONT');
  assert.ok(events.includes('textAlign center'));
  const texts = events.filter((e) => e.startsWith('fillText ')).map((e) => e.split(' '));
  assert.equal(texts.length, 2, 'two lines');
  assert.deepEqual(texts.map((t) => t.slice(3).join(' ')), ['You fight well. Now see what', 'you were fighting.']);
  const bx = Number(texts[0][1]);
  const by = Number(texts[0][2]);
  assert.deepEqual(texts.map((t) => [Number(t[1]), Number(t[2])]), [[bx, by], [bx, by + BARK_LINE]], 'lines share a centre, one BARK_LINE apart');
  const rects = events.filter((e) => e.startsWith('fillRect ')).map((e) => e.split(' ').slice(1).map(Number));
  assert.equal(rects.length, 1, 'one pill');
  const [px, py, pw, ph] = rects[0];
  assert.equal(py, by - BARK_PILL_TOP, 'the pill starts BARK_PILL_TOP above the first baseline');
  assert.equal(ph, BARK_PILL_H + BARK_LINE, 'the pill grows by one BARK_LINE for the second line');
  assert.ok(px >= 0 && px + pw <= w, `the pill (${px}..${px + pw}) stays inside the ${w} px view`);
  for (const t of texts) {
    const half = width(t.slice(3).join(' ')) / 2;
    assert.ok(bx - half >= px && bx + half <= px + pw, 'each line sits on the pill');
  }
});

test('a bark that fits stays one line on a pill of BARK_PILL_H in a wide view', () => {
  const events = drawBark(421, 200, ALDRIC);
  const texts = events.filter((e) => e.startsWith('fillText '));
  assert.equal(texts.length, 1);
  assert.ok(texts[0].endsWith(ALDRIC));
  const rect = events.find((e) => e.startsWith('fillRect '))!.split(' ').slice(1).map(Number);
  assert.equal(rect[3], BARK_PILL_H);
  assert.equal(rect[2], width(ALDRIC) + 8, 'the pill is the text plus 4 px each side');
});
