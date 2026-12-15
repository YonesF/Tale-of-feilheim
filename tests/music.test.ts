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

const SONGS: Song[] = [inventory, tavern, feilheim, feilheimBelow, vesperfen, stjernheim];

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
