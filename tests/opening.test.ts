/**
 * Tests for the opening film's pure half (T-082, D-060): the yf:opening key, when the film plays, its volume, mute and
 * captions, the WebVTT parser and the cue at a time, the title lines kept off the film and read in the text mode, the
 * letterbox, the skip's ramp, the wind's cue, the text mode's clock and the control bar's words. The last tests prove
 * the game's wind can start before any Game exists, with a stand-in AudioContext, since every browser run keeps the
 * sound off (CLAUDE.md rule 11).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FILM, OPENING } from '../src/game/data/opening.ts';
import {
  OPENING_KEY,
  PlayClock,
  TITLE_CUE,
  captionAt,
  captionPx,
  captionsAtStart,
  contentBox,
  cueAt,
  cuesEnd,
  defaultOpening,
  filmMuted,
  filmVolume,
  formatOpening,
  loadOpening,
  parseOpening,
  parseVtt,
  rampLevel,
  saveOpening,
  shouldPlayOpening,
  vttTime,
  windDue,
} from '../src/game/systems/opening-state.ts';
import { filmPrompt } from '../src/game/systems/prompts.ts';
import { wantAmbient } from '../src/scripts/sound.ts';

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    writes: 0,
    get: (k: string) => data.get(k) ?? null,
    set(k: string, v: string) {
      this.writes++;
      data.set(k, v);
    },
  };
}

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

// ── yf:opening ──────────────────────────────────────────────────────────
test('the key is yf:opening, and its value reads {"version":1,"seen":true,"captions":true}', () => {
  assert.equal(OPENING_KEY, 'opening');
  assert.equal(formatOpening({ version: 1, seen: true, captions: true }), '{"version":1,"seen":true,"captions":true}');
  assert.deepEqual(defaultOpening(), { version: 1, seen: false, captions: true });
});

test('parseOpening(): nothing, broken or unknown values read as not seen, captions on', () => {
  const d = { prefs: { version: 1, seen: false, captions: true }, writable: true };
  for (const raw of [null, '', 'nope', '{', '[]', '42', 'null', '"seen"', '{}', '{"seen":true}', '{"version":0,"seen":true}', '{"version":"1","seen":true}']) {
    assert.deepEqual(parseOpening(raw), d, String(raw));
  }
});

test('parseOpening(): version 1 keeps a true seen and a boolean captions; anything else falls back field by field', () => {
  assert.deepEqual(parseOpening('{"version":1,"seen":true,"captions":false}').prefs, { version: 1, seen: true, captions: false });
  assert.deepEqual(parseOpening('{"version":1,"seen":"true","captions":"no"}').prefs, { version: 1, seen: false, captions: true });
  assert.deepEqual(parseOpening('{"version":1,"seen":1}').prefs, { version: 1, seen: false, captions: true });
  const round = { version: 1 as const, seen: true, captions: false };
  assert.deepEqual(parseOpening(formatOpening(round)).prefs, round);
});

test("parseOpening(): a newer build's value reads as the defaults and is never written over", () => {
  assert.deepEqual(parseOpening('{"version":2,"seen":true,"captions":false}'), { prefs: defaultOpening(), writable: false });
  const kv = memory({ opening: '{"version":2,"seen":true}' });
  saveOpening(kv, { seen: true });
  assert.equal(kv.writes, 0);
  assert.equal(kv.data.get('opening'), '{"version":2,"seen":true}');
});

test('saveOpening(): changes one field and keeps the other as stored', () => {
  const kv = memory();
  assert.deepEqual(loadOpening(kv).prefs, defaultOpening());
  saveOpening(kv, { captions: false });
  assert.equal(kv.data.get('opening'), '{"version":1,"seen":false,"captions":false}');
  saveOpening(kv, { seen: true });
  assert.equal(kv.data.get('opening'), '{"version":1,"seen":true,"captions":false}');
  saveOpening(kv, { captions: true });
  assert.deepEqual(loadOpening(kv).prefs, { version: 1, seen: true, captions: true });
  const broken = memory({ opening: '{oops' });
  saveOpening(broken, { seen: true });
  assert.equal(broken.data.get('opening'), '{"version":1,"seen":true,"captions":true}');
});

// ── When it plays ───────────────────────────────────────────────────────
test('shouldPlayOpening(): a new adventure only, until it is seen; the dev switch plays it always', () => {
  const at = (isNew: boolean, seen: boolean, seenThisVisit: boolean, forced: boolean) => shouldPlayOpening({ isNew, seen, seenThisVisit, forced });
  assert.equal(at(true, false, false, false), true, 'Begin, never seen');
  assert.equal(at(true, true, false, false), false, 'Begin, seen before');
  assert.equal(at(true, false, true, false), false, 'Begin again this visit, storage could not keep it');
  assert.equal(at(false, false, false, false), false, 'Continue');
  assert.equal(at(false, true, true, true), true, 'Continue with ?opening=force');
  assert.equal(at(true, true, false, true), true, 'Begin after seen, forced');
});

// ── Sound ───────────────────────────────────────────────────────────────
test('filmVolume(): the slider squared, times FILM.gain, clamped', () => {
  assert.equal(FILM.gain, 0.85);
  near(filmVolume(100), 0.85);
  near(filmVolume(50), 0.25 * 0.85);
  near(filmVolume(10), 0.01 * 0.85);
  assert.equal(filmVolume(0), 0);
  near(filmVolume(250), 0.85);
  assert.equal(filmVolume(-5), 0);
  assert.equal(filmVolume(Number.NaN), 0);
  for (let m = 0; m < 100; m += 7) assert.ok(filmVolume(m) <= filmVolume(m + 7), 'rises with the slider');
});

test('filmMuted(): silent while the sound is off, master is 0, M was pressed, or the browser started it muted', () => {
  const base = { soundOn: true, master: 80, userMuted: false, autoplayMuted: false };
  assert.equal(filmMuted(base), false);
  assert.equal(filmMuted({ ...base, soundOn: false }), true, "yf:sound = 'off' (rule 11)");
  assert.equal(filmMuted({ ...base, master: 0 }), true);
  assert.equal(filmMuted({ ...base, master: Number.NaN }), true);
  assert.equal(filmMuted({ ...base, userMuted: true }), true);
  assert.equal(filmMuted({ ...base, autoplayMuted: true }), true);
});

test('captionsAtStart(): the stored choice, on by default, and always on for a silent start', () => {
  assert.equal(captionsAtStart(defaultOpening(), false), true);
  assert.equal(captionsAtStart({ captions: false }, false), false);
  assert.equal(captionsAtStart({ captions: false }, true), true);
});

test('rampLevel(): a skip takes the volume to silence over FILM.skipRamp', () => {
  assert.equal(FILM.skipRamp, 0.25);
  assert.equal(rampLevel(0.8, 0), 0.8);
  near(rampLevel(0.8, FILM.skipRamp / 2), 0.4);
  assert.equal(rampLevel(0.8, FILM.skipRamp), 0);
  assert.equal(rampLevel(0.8, 9), 0);
  assert.equal(rampLevel(0.8, -1), 0.8);
});

test('windDue(): the wind starts FILM.windLead before a known end, never for an unknown one', () => {
  assert.equal(FILM.windLead, 2);
  assert.equal(windDue(92.5, 94.6), false);
  assert.equal(windDue(92.7, 94.6), true);
  assert.equal(windDue(94.6, 94.6), true);
  assert.equal(windDue(10, Number.NaN), false);
  assert.equal(windDue(10, Number.POSITIVE_INFINITY), false);
  assert.equal(windDue(0, 0), false);
});

// ── Captions ────────────────────────────────────────────────────────────
test('vttTime(): hh:mm:ss.ttt and mm:ss.ttt, else NaN', () => {
  assert.equal(vttTime('00:01.500'), 1.5);
  near(vttTime('01:02:03.004'), 3723.004);
  near(vttTime(' 00:00:09.200 '), 9.2);
  for (const bad of ['1:2.3', '00:60.000', '00:00:01', 'abc', '', '00:01.5']) assert.ok(Number.isNaN(vttTime(bad)), bad);
});

test('parseVtt(): cues in order, with identifiers, settings, NOTE and STYLE blocks, tags and entities handled', () => {
  const raw = [
    '﻿WEBVTT - The Fall of the Golden Crown',
    'Kind: captions',
    '',
    'NOTE a note',
    'that runs over two lines --> and has an arrow',
    '',
    'STYLE',
    '::cue { color: gold }',
    '',
    '2',
    '00:00:05.000 --> 00:00:07.500 align:center line:90%',
    '<v Narrator>The crown <i>fell</i></v> &amp; the realm',
    'fell with it.',
    '',
    'intro',
    '00:01.000 --> 00:03.000',
    'Long ago, in Feilheim&hellip; &ldquo;Rise&rdquo; &notareference;',
    '',
    '00:00:08.000 --> 00:00:07.000',
    'Ends before it starts: dropped.',
    '',
    '00:00:09.000 --> 00:00:10.000',
    '',
    '00:00:11.000 --> 00:00:12.250',
    'Colour, honour &lt;and&gt; armour &#8212; &#x2014;',
  ].join('\r\n');
  const cues = parseVtt(raw);
  assert.deepEqual(cues, [
    { start: 1, end: 3, text: 'Long ago, in Feilheim… “Rise” &notareference;', id: 'intro', title: false },
    { start: 5, end: 7.5, text: 'The crown fell & the realm\nfell with it.', id: '2', title: false },
    { start: 11, end: 12.25, text: 'Colour, honour <and> armour — —', id: '', title: false },
  ]);
});

test('parseVtt(): keeps each identifier, and one ending in ":title" marks a line the film shows as a title', () => {
  // As cinematics/fall-of-the-golden-crown/tools/cues.mjs writes it: every cue named by its line, l02 a title.
  const raw = [
    'WEBVTT',
    '',
    'l01',
    '00:00:02.360 --> 00:00:09.013',
    'Long ago, a kingdom stood in golden light.',
    '',
    'l02:title',
    '00:00:09.360 --> 00:00:11.339',
    'Aurelheim.',
    '',
    '00:00:12.360 --> 00:00:17.693',
    'A cue without an identifier is a caption.',
    '',
    'title',
    '00:00:18.000 --> 00:00:19.000',
    'So is one named "title" with no colon,',
    '',
    'l05:title-card',
    '00:00:19.500 --> 00:00:20.000',
    'and one where ":title" is not the end.',
    '',
    '  l06:title  ',
    '00:00:20.500 --> 00:00:21.000',
    'Spaces around the identifier are trimmed.',
  ].join('\n');
  const cues = parseVtt(raw);
  assert.equal(TITLE_CUE, ':title');
  assert.deepEqual(
    cues.map((c) => [c.id, c.title]),
    [
      ['l01', false],
      ['l02:title', true],
      ['', false],
      ['title', false],
      ['l05:title-card', false],
      ['l06:title', true],
    ],
  );
  assert.equal(cues[1].text, 'Aurelheim.');
  assert.equal(cuesEnd(cues), 21, 'title lines count toward the end');
});

test('captionAt(): a title line never shows over the film, captions on or forced on; the text mode shows it', () => {
  const cues = parseVtt(
    [
      'WEBVTT',
      '',
      'l01',
      '00:01.000 --> 00:03.000',
      'One',
      '',
      'l02:title',
      '00:03.500 --> 00:05.000',
      'Aurelheim.',
      '',
      'l03',
      '00:05.000 --> 00:07.000',
      'Three',
    ].join('\n'),
  );
  const on = { textMode: false, captionsOn: true };
  const forced = { textMode: false, captionsOn: captionsAtStart({ captions: false }, true) };
  for (const film of [on, forced]) {
    assert.equal(captionAt(cues, 2, film)?.text, 'One');
    assert.equal(captionAt(cues, 3.5, film), null, 'the film shows its title itself');
    assert.equal(captionAt(cues, 4.9, film), null);
    assert.equal(captionAt(cues, 5, film)?.text, 'Three');
  }
  assert.equal(captionAt(cues, 2, { textMode: false, captionsOn: false }), null, 'captions off: no words');
  // The text mode reads every line, the title too, whatever C chose.
  for (const captionsOn of [true, false]) {
    const text = { textMode: true, captionsOn };
    assert.equal(captionAt(cues, 2, text)?.text, 'One');
    assert.equal(captionAt(cues, 3.5, text)?.text, 'Aurelheim.');
    assert.equal(captionAt(cues, 6, text)?.text, 'Three');
    assert.equal(captionAt(cues, 3.2, text), null, 'the gaps stay empty');
  }
  // A title over a caption: the film keeps the caption, the text mode the later title.
  const over = parseVtt('WEBVTT\n\nl01\n00:01.000 --> 00:05.000\nUnder\n\nl02:title\n00:02.000 --> 00:03.000\nTitle');
  assert.equal(captionAt(over, 2.5, on)?.text, 'Under');
  assert.equal(captionAt(over, 2.5, { textMode: true, captionsOn: true })?.text, 'Title');
  // cueAt() itself still finds every cue unless told to pass the titles over.
  assert.equal(cueAt(cues, 4)?.text, 'Aurelheim.');
  assert.equal(cueAt(cues, 4, false), null);
});

test('parseVtt(): text that is not WebVTT gives no cues', () => {
  assert.deepEqual(parseVtt(''), []);
  assert.deepEqual(parseVtt('1\n00:00:01,000 --> 00:00:02,000\nAn SRT file.'), []);
  assert.deepEqual(parseVtt('WEBVTTX\n\n00:01.000 --> 00:02.000\nNo.'), []);
  assert.equal(parseVtt('WEBVTT\n\n00:01.000 --> 00:02.000\nYes.').length, 1);
});

test('the shipped captions (src/film/opening.en.vtt) parse into ordered cues that do not overlap', () => {
  const cues = parseVtt(readFileSync(new URL('../src/film/opening.en.vtt', import.meta.url), 'utf8'));
  assert.ok(cues.length >= 1, 'at least one cue');
  for (const [i, c] of cues.entries()) {
    assert.ok(c.end > c.start && c.text.length > 0, `cue ${i + 1}`);
    assert.ok(!/[<>]/.test(c.text), `cue ${i + 1} has no tags left`);
    if (i > 0) assert.ok(c.start >= cues[i - 1].end, `cue ${i + 1} starts after cue ${i} ends`);
  }
});

test('cueAt(): the cue showing at a time, none in the gaps, the end exclusive; cuesEnd() is the last end', () => {
  const cues = parseVtt('WEBVTT\n\n00:01.000 --> 00:03.000\nOne\n\n00:04.000 --> 00:06.000\nTwo\n\n00:05.000 --> 00:05.500\nOver');
  assert.equal(cueAt(cues, 0.5), null);
  assert.equal(cueAt(cues, 1)?.text, 'One');
  assert.equal(cueAt(cues, 2.999)?.text, 'One');
  assert.equal(cueAt(cues, 3), null);
  assert.equal(cueAt(cues, 4.5)?.text, 'Two');
  assert.equal(cueAt(cues, 5.2)?.text, 'Over', 'the later start wins');
  assert.equal(cueAt(cues, 5.7)?.text, 'Two');
  assert.equal(cueAt(cues, 6), null);
  assert.equal(cueAt([], 1), null);
  assert.equal(cuesEnd(cues), 6);
  assert.equal(cuesEnd([]), 0);
});

test('captionPx(): 4.8 % of the shown height, never under 14 px', () => {
  assert.equal(FILM.captionScale, 0.048);
  assert.equal(FILM.captionMinPx, 14);
  assert.equal(captionPx(1080), 52);
  assert.equal(captionPx(720), 35);
  assert.equal(captionPx(211), 14);
  assert.equal(captionPx(0), 14);
  assert.equal(captionPx(-10), 14);
});

// ── The letterbox ───────────────────────────────────────────────────────
test('contentBox(): object-fit contain, centred, at any window shape', () => {
  assert.deepEqual(contentBox(1920, 1080, 1920, 1080), { x: 0, y: 0, w: 1920, h: 1080 });
  const tall = contentBox(375, 812, 1920, 1080);
  near(tall.w, 375);
  near(tall.h, 210.9375);
  near(tall.y, (812 - 210.9375) / 2);
  const wide = contentBox(2560, 1080, 1920, 1080);
  near(wide.h, 1080);
  near(wide.w, 1920);
  near(wide.x, 320);
  const unknown = contentBox(1600, 900, 0, 0);
  near(unknown.w, 1600);
  near(unknown.h, 900);
  near(unknown.x, 0);
  near(unknown.y, 0);
  assert.deepEqual(contentBox(0, 900, 1920, 1080), { x: 0, y: 0, w: 0, h: 0 });
});

// ── The text mode's clock ───────────────────────────────────────────────
test('PlayClock: film time from where the film stopped, held while paused', () => {
  const c = new PlayClock(12.5);
  assert.equal(c.at(1000), 12.5);
  assert.equal(c.running, false);
  c.run(1000);
  near(c.at(1500), 13);
  c.hold(2000);
  near(c.at(9000), 13.5);
  c.run(10_000);
  c.run(10_500);
  near(c.at(11_000), 14.5, 1e-9);
  assert.equal(new PlayClock(-3).at(0), 0);
});

// ── The data and the words ──────────────────────────────────────────────
test('the film table is frozen, and the kneel after it matches the memory’s end', () => {
  assert.ok(Object.isFrozen(FILM) && Object.isFrozen(OPENING));
  assert.equal(OPENING.kneel, 1.25);
  assert.ok(FILM.barAfter > 0 && FILM.barHide > FILM.barAfter);
  assert.ok(FILM.stallAfter > FILM.watchEvery);
  assert.ok(FILM.captionLineSlack > 0 && FILM.captionLineSlack < 1, 'the slack tells two lines from three');
  assert.ok(OPENING.hudFadeSlack >= 0 && OPENING.hudFadeSlack < OPENING.kneel);
});

test('filmPrompt(): the bar names the keys for the device used last', () => {
  assert.equal(filmPrompt('keyboard'), 'Esc — Skip · Space — Pause');
  assert.equal(filmPrompt('gamepad'), 'B — Skip · Menu — Pause');
  assert.equal(filmPrompt('touch'), '');
});

// ── The wind before any Game exists ─────────────────────────────────────
/** Just enough of the Web Audio API for sound.ts to build its graph and its wind. */
function fakeAudio() {
  const param = () => ({ value: 0, setTargetAtTime() {}, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
  const node = <T extends object>(extra: T) => ({ connect: (n: unknown) => n, ...extra });
  const winds: Array<{ loop: boolean; started: number; stopped: number }> = [];
  class FakeContext {
    state = 'running';
    currentTime = 0;
    sampleRate = 8000;
    destination = node({});
    createGain = () => node({ gain: param() });
    createBuffer = (_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
    createBiquadFilter = () => node({ type: '', frequency: param() });
    createOscillator = () => node({ type: '', frequency: param(), start() {}, stop() {} });
    createBufferSource = () => {
      const s = node({ buffer: null, loop: false, playbackRate: param(), started: 0, stopped: 0, start() { this.started++; }, stop() { this.stopped++; } });
      winds.push(s);
      return s;
    };
    resume = () => Promise.resolve();
    suspend = () => Promise.resolve();
  }
  return { FakeContext, winds };
}

test('the film can start the game’s wind before any Game exists, and Game.start() then adds no second wind', () => {
  const data = new Map<string, string>();
  const { FakeContext, winds } = fakeAudio();
  const g = globalThis as unknown as Record<string, unknown>;
  Object.defineProperty(g, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) },
  });
  g.window = { AudioContext: FakeContext };
  try {
    // The film's last two seconds: the wind starts with no Game anywhere.
    wantAmbient(true);
    const loops = () => winds.filter((w) => w.loop);
    assert.equal(loops().length, 1);
    assert.equal(loops()[0].started, 1);
    // Game.start() asks again: still one wind.
    wantAmbient(true);
    assert.equal(loops().length, 1);
    // Game.destroy(), or a load that failed after the film: the wind stops.
    wantAmbient(false);
    assert.equal(loops()[0].stopped, 1);
    // Rule 11: with yf:sound = 'off' the film still asks, and nothing starts.
    data.set('yf:sound', 'off');
    wantAmbient(true);
    assert.equal(loops().length, 1);
    wantAmbient(false);
  } finally {
    delete g.window;
    delete g.localStorage;
  }
});
