/**
 * Tests for gamepad input (T-010, D-035): reading and merging pads, press edges, menu moves with
 * auto-repeat, the buttons' actions in play, and the shared poller. Runs in Node: the poller gets a
 * stand-in window, navigator and animation frame.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAD, PAD_BUTTONS, PadReader, padActions, readPads, usePads, type PadButton, type PadFrame, type PadLike, type PadState } from '../src/game/engine/gamepad.ts';

type Btn = { pressed: boolean; value: number };

/** A connected standard pad with `held` down; `extra` overrides single buttons by index. */
function pad(held: PadButton[] = [], axes: number[] = [0, 0, 0, 0], over: Partial<PadLike> = {}, extra: Record<number, Btn> = {}): PadLike {
  const buttons: Btn[] = Array.from({ length: 17 }, (_, i) => {
    const on = i < PAD_BUTTONS.length && held.includes(PAD_BUTTONS[i]);
    return extra[i] ?? { pressed: on, value: on ? 1 : 0 };
  });
  return { connected: true, mapping: 'standard', buttons, axes, ...over };
}

function state(held: PadButton[] = [], axes: Partial<Pick<PadState, 'lx' | 'ly' | 'rx' | 'ry'>> = {}): PadState {
  return { held: new Set(held), lx: 0, ly: 0, rx: 0, ry: 0, ...axes };
}

test('readPads merges connected pads with the standard mapping and ignores the rest', () => {
  assert.equal(readPads([]), null);
  assert.equal(readPads([null, undefined]), null);
  assert.equal(readPads([pad(['a'], undefined, { mapping: '' })]), null, 'no agreed button order');
  assert.equal(readPads([pad(['a'], undefined, { connected: false })]), null);
  const s = readPads([null, pad(['a']), pad(['menu', 'right'])]);
  assert.deepEqual([...(s?.held ?? [])].sort(), ['a', 'menu', 'right']);
  // Index 16 (the guide button) and anything past it has no name and no job.
  const guide = readPads([pad([], undefined, {}, { 16: { pressed: true, value: 1 } })]);
  assert.equal(guide?.held.size, 0);
  // Every standard index has its Xbox name.
  assert.deepEqual(PAD_BUTTONS, ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right']);
});

test('a trigger counts from PAD.press, and a button that reports no value counts by pressed', () => {
  const rt = (pressed: boolean, value: number) => readPads([pad([], undefined, {}, { 7: { pressed, value } })])!.held.has('rt');
  assert.equal(rt(true, PAD.press - 0.01), false, 'a light squeeze is not a press, whatever the browser says');
  assert.equal(rt(false, PAD.press), true);
  assert.equal(rt(true, 1), true);
  assert.equal(rt(false, 0), false);
  assert.equal(readPads([pad([], undefined, {}, { 0: { pressed: true, value: 0 } })])!.held.has('a'), true);
});

test('sticks get a dead zone on each axis, clamp at 1, and the strongest deflection wins across pads', () => {
  const s = readPads([pad([], [PAD.deadZone - 0.01, -(PAD.deadZone - 0.01), PAD.deadZone, 1.4])])!;
  assert.deepEqual([s.lx, s.ly, s.rx, s.ry], [0, 0, PAD.deadZone, 1]);
  const two = readPads([pad([], [0.4, 0.5, 0, 0]), pad([], [-0.8, 0.2, 0, -0.6])])!;
  assert.deepEqual([two.lx, two.ly, two.rx, two.ry], [-0.8, 0.5, 0, -0.6]);
  const none = readPads([pad([], [])])!;
  assert.deepEqual([none.lx, none.ly, none.rx, none.ry], [0, 0, 0, 0], 'missing axes count as centred');
  const nan = readPads([pad([], [Number.NaN, 0, 0, 0])])!;
  assert.equal(nan.lx, 0);
});

test('PadReader reports each press once, a release is no press, and the press that wakes a pad counts', () => {
  const r = new PadReader();
  const f1 = r.next(state(['a']), 0);
  assert.deepEqual([...f1.pressed], ['a']);
  assert.equal(f1.used, true);
  assert.equal(f1.dt, 0);
  const f2 = r.next(state(['a']), 0.016);
  assert.equal(f2.pressed.size, 0, 'held is not pressed again');
  assert.equal(f2.used, false);
  assert.ok(Math.abs(f2.dt - 0.016) < 1e-9);
  const f3 = r.next(state([]), 0.032);
  assert.equal(f3.pressed.size, 0);
  assert.equal(f3.used, false, 'letting go is not a use');
  const f4 = r.next(state(['a', 'x']), 0.048);
  assert.deepEqual([...f4.pressed].sort(), ['a', 'x']);
  assert.equal(r.next(state([]), 5).dt, 0.1, 'dt is capped after a long gap');
});

test('menu moves come from the d-pad first, then the left stick past PAD.navStick, with auto-repeat', () => {
  const r = new PadReader();
  const d = PAD.repeatDelay;
  const e = PAD.repeatEvery;
  assert.equal(r.next(state(['down']), 0).nav, 'down');
  assert.equal(r.next(state(['down']), d - 0.01).nav, null);
  assert.equal(r.next(state(['down']), d + 0.001).nav, 'down', 'first repeat after the delay');
  assert.equal(r.next(state(['down']), d + e - 0.01).nav, null);
  assert.equal(r.next(state(['down']), d + e + 0.002).nav, 'down', 'then one every repeatEvery');
  assert.equal(r.next(state(['up']), d + e + 0.01).nav, 'up', 'a new direction moves at once');
  assert.equal(r.next(state([]), d + e + 0.02).nav, null);
  assert.equal(r.next(state(['up']), d + e + 0.03).nav, 'up', 'pressing again moves at once');

  const first = (s: PadState) => new PadReader().next(s, 0).nav;
  assert.equal(first(state(['left'], { ly: 0.9 })), 'left', 'the d-pad wins over the stick');
  assert.equal(first(state(['up', 'down'], { lx: 0.8 })), 'right', 'opposite d-pad buttons cancel');
  assert.equal(first(state([], { lx: 0.6, ly: -0.8 })), 'up', 'the stick moves along its main axis');
  assert.equal(first(state([], { lx: 0.9, ly: 0.55 })), 'right');
  assert.equal(first(state([], { lx: PAD.navStick - 0.05 })), null, 'enough to walk is not enough to move a menu');
  assert.equal(first(state([], { lx: -PAD.navStick })), 'left');
});

test('use is a press or a stick leaving the centre; a held or drifting stick is not used again', () => {
  const r = new PadReader();
  assert.equal(r.next(state([], { lx: 0.5 }), 0).used, true);
  assert.equal(r.next(state([], { lx: 0.7 }), 0.1).used, false);
  assert.equal(r.next(state([]), 0.2).used, false);
  assert.equal(r.next(state([], { ry: -0.4 }), 0.3).used, true, 'the right stick counts too');
});

test('reset() forgets held buttons, the menu direction, the stick and the clock', () => {
  const r = new PadReader();
  r.next(state(['b'], { lx: 0.9 }), 0);
  assert.equal(r.next(state(['b'], { lx: 0.9 }), 0.1).pressed.size, 0);
  r.reset();
  const f = r.next(state(['b'], { lx: 0.9 }), 7);
  assert.deepEqual([...f.pressed], ['b']);
  assert.equal(f.used, true);
  assert.equal(f.nav, 'right');
  assert.equal(f.dt, 0);
});

test('in play X strikes, A jumps, B and RT dash, LB casts slot 1 and RB slot 2, LT uses the item, Y interacts, View opens the map, LS the skill tree, and Menu does nothing in play (D-035, T-048, T-076, T-077)', () => {
  const act = (b: PadButton) => padActions({ state: state([b]), pressed: new Set([b]) });
  const mapped: Array<[PadButton, string]> = [
    ['a', 'jump'],
    ['b', 'dash'],
    ['x', 'attack'],
    ['y', 'interact'],
    ['rb', 'skill2'],
    ['rt', 'dash'],
    ['view', 'map'],
    ['lb', 'skill'],
    ['lt', 'use'],
    ['up', 'slotPrev'],
    ['down', 'slotNext'],
    ['rs', 'bag'],
    ['ls', 'tree'],
    ['left', 'left'],
    ['right', 'right'],
  ];
  for (const [b, a] of mapped) {
    const out = act(b);
    assert.deepEqual([...out.held], [a], `${b} holds ${a}`);
    assert.deepEqual(out.pressed, [a], `${b} presses ${a}`);
  }
  // Menu is the game's own (pause); the D-pad's ↑ and ↓ step through the hotbar (T-055), so ↑ never jumps by accident.
  for (const b of ['menu'] as PadButton[]) {
    const out = act(b);
    assert.equal(out.held.size + out.pressed.length, 0, `${b} does nothing in play`);
  }
  const walk = (lx: number) => [...padActions({ state: state([], { lx }), pressed: new Set() }).held];
  assert.deepEqual(walk(-0.5), ['left']);
  assert.deepEqual(walk(0.4), ['right']);
  assert.deepEqual(walk(0), []);
  const both = padActions({ state: state(['b', 'rt']), pressed: new Set<PadButton>(['b', 'rt']) });
  assert.deepEqual(both.pressed, ['dash'], 'one dash for both dash buttons');
  const held = padActions({ state: state(['b']), pressed: new Set() });
  assert.deepEqual([[...held.held], held.pressed], [['dash'], []], 'held, not pressed: no new dash');
});

test('usePads: frames go to the newest listener only, a held press never reaches the one below, and the last pad going away is lost', () => {
  const frames: Array<FrameRequestCallback> = [];
  let pads: PadLike[] = [];
  let connect: (() => void) | null = null;
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { addEventListener: (type: string, fn: () => void) => type === 'gamepadconnected' && (connect = fn) },
  });
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    configurable: true,
    value: (cb: FrameRequestCallback) => frames.push(cb),
  });
  let now = 0;
  const flush = () => {
    const due = frames.splice(0);
    now += 16;
    for (const cb of due) cb(now);
  };
  try {
    const got = { title: [] as PadFrame[], game: [] as PadFrame[] };
    let lost = 0;
    const title = new AbortController();
    usePads(title.signal, (f) => got.title.push(f), () => lost++);
    flush();
    assert.equal(frames.length, 0, 'no pad: no polling');
    assert.equal(got.title.length, 0);

    // A pad wakes with A down: the title hears that press.
    pads = [pad(['a'])];
    connect!();
    flush();
    assert.deepEqual([...got.title[0].pressed], ['a']);

    // The game starts while A is still down: it hears frames, but no press, and the title hears nothing.
    const game = new AbortController();
    usePads(game.signal, (f) => got.game.push(f));
    flush();
    assert.equal(got.title.length, 1);
    assert.equal(got.game.at(-1)?.pressed.size, 0);
    pads = [pad([])];
    flush();
    pads = [pad(['a'])];
    flush();
    assert.deepEqual([...got.game.at(-1)!.pressed], ['a']);
    assert.equal(got.title.length, 1, 'the title stays deaf under the game');

    // A browser tab that stood still hears the first press on the way back. Only the desktop game waits a moment (T-130).
    pads = [pad([])];
    flush();
    now += 5000;
    pads = [pad(['a'])];
    flush();
    assert.deepEqual([...got.game.at(-1)!.pressed], ['a']);

    // The game ends with A still down (Return to title by A): the title hears frames but no new press.
    game.abort();
    flush();
    assert.equal(got.title.length, 2);
    assert.equal(got.title[1].pressed.size, 0);

    // A listener that throws does not stop the polling.
    const bad = new AbortController();
    usePads(bad.signal, () => {
      throw new Error('boom');
    });
    assert.throws(() => flush(), /boom/);
    assert.equal(frames.length, 1, 'still polling');
    bad.abort();

    // The last pad goes away: lost once, and polling stops until the next one connects.
    pads = [];
    flush();
    flush();
    assert.equal(lost, 1);
    assert.equal(frames.length, 0);
    pads = [pad(['menu'])];
    connect!();
    flush();
    assert.deepEqual([...got.title.at(-1)!.pressed], ['menu'], 'the press that brings a pad back counts');
    title.abort();
    flush();
    assert.equal(frames.length, 0, 'no listener: no polling');
  } finally {
    if (saved) Object.defineProperty(globalThis, 'navigator', saved);
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'requestAnimationFrame');
  }
});
