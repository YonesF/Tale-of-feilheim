/**
 * Tests for the music (T-089, D-066): the step notation, every song's parts and ranges, and the rule
 * that picks a theme for a place.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compile, hzOf, midiOf, stepTime, tokens, trackFor, type Song } from '../src/scripts/music/score.ts';
import { tavern } from '../src/scripts/music/songs/tavern.ts';
import { feilheim, feilheimBelow } from '../src/scripts/music/songs/feilheim.ts';
import { vesperfen } from '../src/scripts/music/songs/vesperfen.ts';
import { stjernheim } from '../src/scripts/music/songs/stjernheim.ts';
import { inventory } from '../src/scripts/music/songs/inventory.ts';
import { cards } from '../src/scripts/music/songs/cards.ts';
import { tree } from '../src/scripts/music/songs/tree.ts';
import { pause } from '../src/scripts/music/songs/pause.ts';
import { DARK, MARCH, NAVE, ORCHARD, SHORE, dark, gallowmarch, nave, orchard, shore } from '../src/scripts/music/songs/far-road.ts';
import { bride, choir, gallows, god, marrow } from '../src/scripts/music/songs/horrors.ts';
import { games, pit } from '../src/scripts/music/songs/colosseum.ts';
import { bed, chordOf, play, roots, stretch } from '../src/scripts/music/kit.ts';
import { HORROR_SITES } from '../src/game/data/horrors.ts';

const LANDS: Song[] = [shore, gallowmarch, nave, orchard, dark];
const FIGHTS: Song[] = [bride, gallows, choir, marrow, god];
const SONGS: Song[] = [inventory, cards, tree, pause, tavern, feilheim, feilheimBelow, vesperfen, stjernheim, ...LANDS, ...FIGHTS, games, pit];

test('notes read as MIDI and Hz', () => {
  assert.equal(midiOf('A4'), 69);
  assert.equal(midiOf('C4'), 60);
  assert.equal(midiOf('F#3'), 54);
  assert.equal(midiOf('Bb2'), 46);
  assert.equal(hzOf(69), 440);
  assert.throws(() => midiOf('H4'));
  assert.throws(() => midiOf('A'));
});

test('a part of the wrong length is refused', () => {
  assert.throws(() => tokens('A4 - -', 4, 'x'), /3 steps, not 4/);
  assert.deepEqual(tokens('  A4  -\n . ', 3, 'x'), ['A4', '-', '.']);
});

test('holds lengthen a note, accents and chords are read', () => {
  const song: Song = {
    id: 'tavern', title: 't', bpm: 120, stepsPerBeat: 2, stepsPerBar: 4, gain: 0.3, reverb: 0,
    sections: { A: 1 }, order: ['A', 'A'],
    voices: [{ inst: 'lute', vol: 0.1, octave: 1, parts: { A: 'C4+E4! - . G4?' } }, { inst: 'drum', vol: 0.1, parts: { A: 'o . X .' } }],
  };
  const c = compile(song);
  assert.equal(c.loopSteps, 8);
  assert.equal(c.stepSeconds, 0.25);
  const lute = c.events.filter((e) => e.voice === 0);
  assert.deepEqual(lute.map((e) => [e.step, e.len, e.notes, e.vel]), [
    [0, 2, [72, 76], 1.3],
    [3, 1, [79], 0.6],
    [4, 2, [72, 76], 1.3],
    [7, 1, [79], 0.6],
  ]);
  assert.deepEqual(c.events.filter((e) => e.voice === 1).map((e) => [e.step, e.hit]), [[0, 'o'], [2, 'X'], [4, 'o'], [6, 'X']]);
});

test('swing delays every second step of a pair', () => {
  const c = compile({ ...feilheim, swing: 0.2 });
  assert.equal(stepTime(c, 2), 2 * c.stepSeconds);
  assert.equal(stepTime(c, 3), 3.2 * c.stepSeconds);
});

for (const song of SONGS) {
  test(`${song.id}: every part fits its section and every note is in a playable range`, () => {
    const c = compile(song);
    assert.ok(c.events.length > 50, 'enough notes to be a tune');
    const seconds = c.loopSteps * c.stepSeconds;
    assert.ok(seconds >= 30 && seconds <= 150, `a loop of ${seconds.toFixed(1)} s`);
    for (const e of c.events) for (const n of e.notes) assert.ok(n >= midiOf('A1') && n <= midiOf('D7'), `${song.id}: note ${n}`);
    // Every voice plays somewhere, and every section has a voice.
    song.voices.forEach((_, i) => assert.ok(c.events.some((e) => e.voice === i), `${song.id}: voice ${i} is silent`));
    for (const name of song.order) assert.ok(song.voices.some((v) => v.parts[name]), `${song.id}: section ${name} is empty`);
  });

  test(`${song.id}: stays quiet under the game`, () => {
    assert.ok(song.gain > 0 && song.gain <= 0.45);
    for (const v of song.voices) assert.ok(v.vol <= 0.25);
  });
}

test('the inventory has a slow, percussion-free loop with room for the final chord to decay', () => {
  const c = compile(inventory);
  assert.equal(c.loopSteps * c.stepSeconds, 80);
  assert.ok(c.events.every((e) => !e.hit));
  assert.ok(c.events.at(-1)!.step <= c.loopSteps - c.song.stepsPerBar);
});

test('chords become parts: patterns, beds and roots stay inside their harmony (T-139)', () => {
  assert.equal(play('Am F', 'A2', '0 2 3! .'), 'A2 E3 A3! . F3 C4 F4! .');
  assert.equal(play('Dm', 'D3', '0+2 - 1? .'), 'D3+A3 - F3? .');
  assert.equal(bed('Dm Bb', 2, 'A3'), 'A3+D4+F4 - Bb3+D4+F4 -');
  assert.equal(roots('Dm E', 2), 'D2 - E2 -');
  assert.equal(stretch('A4 - .', 2), 'A4 - - - . .');
  assert.deepEqual(chordOf('F#dim'), { root: 6, tones: [0, 3, 6] });
  assert.throws(() => chordOf('H'));
  assert.throws(() => chordOf('Cweird'));
});

test('the Far Road\'s five tunes rest on their chords', () => {
  const tunes: [string, string][] = [[SHORE.A, SHORE.chordsA], [SHORE.B, SHORE.chordsB], [MARCH.A, MARCH.chordsA], [MARCH.B, MARCH.chordsB], [NAVE.A, NAVE.chordsA], [NAVE.B, NAVE.chordsB], [ORCHARD.A, ORCHARD.chordsA], [ORCHARD.B, ORCHARD.chordsB], [DARK.A, DARK.chords]];
  let off = 0;
  let bars = 0;
  for (const [tune, progression] of tunes) {
    const chords = progression.split(' ');
    const steps = tune.split(' ');
    const bar = steps.length / chords.length;
    chords.forEach((name, b) => {
      const { root, tones } = chordOf(name);
      const first = steps[b * bar]!;
      bars++;
      if (!tones.some((i) => (root + i) % 12 === midiOf(first) % 12)) off++;
    });
  }
  assert.equal(bars, 72);
  assert.ok(off <= 1, `${off} bars start off their chord; one leaning note is allowed`);
});

test('every horror has a song: faster than its land, driven by drums, and with more to come when it rages', () => {
  assert.deepEqual(FIGHTS.map((s) => s.id), HORROR_SITES.map((s) => s.foe));
  FIGHTS.forEach((fight, i) => {
    const land = LANDS[i]!;
    const density = (s: Song) => { const c = compile(s); return c.events.length / (c.loopSteps * c.stepSeconds); };
    assert.ok(density(fight) > density(land) * 3, `${fight.id} is busier than ${land.id}`);
    assert.ok(fight.voices.some((v) => v.inst === 'taiko'));
    assert.ok(fight.voices.some((v) => (v.heat ?? 0) > 0), `${fight.id} grows with the fight`);
    assert.ok(fight.voices.filter((v) => !v.heat).length >= 6, 'and is whole before that');
    assert.ok(fight.voices.some((v) => v.inst === 'hum' || v.inst === 'chant'));
  });
  for (const s of SONGS.filter((x) => !FIGHTS.includes(x) && x !== games && x !== pit)) assert.ok(s.voices.every((v) => !v.heat), `${s.id} waits for nothing`);
});

test('voices only hum, and never higher than someone hums', () => {
  for (const s of SONGS) {
    const c = compile(s);
    for (const e of c.events) {
      const inst = s.voices[e.voice]!.inst;
      if (inst === 'hum') assert.ok(e.notes.every((n) => n >= midiOf('D3') && n <= midiOf('F5')), `${s.id}: ${e.notes}`);
      if (inst === 'chant') assert.ok(e.notes.every((n) => n <= midiOf('A4')), `${s.id}: ${e.notes}`);
    }
  }
});

test('the pause song is slow, has no drum, and remembers the town', () => {
  const c = compile(pause);
  assert.ok(pause.bpm <= 60);
  assert.ok(c.events.every((e) => !e.hit));
  const tuneOf = (s: Song, inst: string) => { const x = compile(s); return x.events.filter((e) => s.voices[e.voice]!.inst === inst).map((e) => e.notes[0]! % 12); };
  assert.deepEqual(tuneOf(pause, 'felt').slice(0, 11), tuneOf(feilheim, 'whistle').slice(0, 11));
});

test('the Far Road changes its song by land, and for the horror being fought', () => {
  const at = (land?: string, horror?: 'bride' | 'god') => trackFor('wilds', 'kingdom', false, { land, horror });
  assert.deepEqual(['r', 'h', 'd', 'g', 'n', 'a', 'e'].map((l) => at(l)), ['feilheim', 'feilheim', 'shore', 'gallowmarch', 'nave', 'orchard', 'dark']);
  assert.equal(at('d', 'bride'), 'bride');
  assert.equal(at('e', 'god'), 'god');
  assert.equal(trackFor('kingdom', 'kingdom', false, { land: 'd' }), 'feilheim', 'only on the road');
});

test('each place gets its realm theme', () => {
  assert.equal(trackFor('kingdom', 'kingdom', false), 'feilheim');
  assert.equal(trackFor('wilds', 'kingdom', false), 'feilheim');
  assert.equal(trackFor('hall', 'interior', false), 'feilheim');
  assert.equal(trackFor('crypt', 'crypt', false), 'feilheim-below');
  assert.equal(trackFor('well', 'cave', false), 'feilheim-below');
  assert.equal(trackFor('undercroft', 'cave', false), 'feilheim-below');
  assert.equal(trackFor('vesper', 'cave', false), 'vesperfen');
  assert.equal(trackFor('stjernheim', 'cave', false), 'stjernheim');
  // Aurelheim keeps its own score, and a boss fight has none.
  assert.equal(trackFor('aurelheim', 'aurelheim', false), null);
  assert.equal(trackFor('crypt', 'crypt', true), null);
  assert.equal(trackFor('vesper', 'cave', true), null);
});

test('the cards’ song is a waltz without a drum, apart from every other song (T-154)', () => {
  const c = compile(cards);
  assert.equal(cards.stepsPerBar / cards.stepsPerBeat, 3, 'three beats to the bar');
  assert.ok(c.events.every((e) => !e.hit), 'no drum under a choice');
  assert.ok(cards.voices.some((v) => v.inst === 'box'));
  assert.ok(SONGS.every((s) => s === cards || s.title !== cards.title));
});

test('the skill tree’s song is a fanfare: a trumpet leads in a major key, and its quiet section has no drum (T-156)', () => {
  const c = compile(tree);
  const lead = tree.voices.findIndex((v) => v.inst === 'trumpet');
  assert.equal(lead, 0, 'the trumpet leads');
  const notes = c.events.filter((e) => e.voice === lead).flatMap((e) => e.notes.map((n) => n % 12));
  // C major has no flat or sharp, and its third (E) is heard often.
  assert.ok(notes.every((n) => [0, 2, 4, 5, 7, 9, 11].includes(n)));
  assert.ok(notes.filter((n) => n === 4).length >= 8);
  const restFrom = (tree.sections.call! + tree.sections.answer! + tree.sections.crown!) * tree.stepsPerBar;
  assert.ok(c.events.some((e) => e.hit && e.step < restFrom) && c.events.every((e) => !e.hit || e.step < restFrom));
});
