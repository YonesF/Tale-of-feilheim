/** T-168: the title's planes glide by fractions of a device pixel, and rest on whole ones. */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { Planes, type PlaneName } from '../src/title-scene/planes.ts';

interface FakeCanvas { width: number; height: number; hidden: boolean; className: string; style: Record<string, string>; fine: boolean }

/** A stack over stand-in canvases, at n device pixels to a native one. */
function stack(t: TestContext, n: number) {
  const made: FakeCanvas[] = [];
  const g = new Proxy({}, { get: () => () => undefined, set: () => true });
  const before = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => { if (before) Object.defineProperty(globalThis, 'document', before); else delete (globalThis as { document?: unknown }).document; });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => {
    const c = { width: 0, height: 0, hidden: false, className: '', style: {}, fine: false, setAttribute() {}, remove() {}, getContext: () => g,
      classList: { toggle(_: string, on: boolean) { c.fine = on; } } } as FakeCanvas & Record<string, unknown>;
    made.push(c);
    return c;
  } } });
  const p = new Planes({ append() {} } as unknown as Element);
  p.layout({ vw: 640, vh: 360, n, css: n, gx: 400, oy: 0 });
  const x = (name: PlaneName, dx: number) => {
    p.open(name, -100, 0, 100, 100);
    const c = made.find((m) => !m.hidden)!;
    p.move(name, dx, 0);
    const at = Number(/translate3d\(([-\d.]+)px/.exec(c.style.transform!)![1]);
    return { at, c };
  };
  return { p, x };
}

test('a drifting cloud moves every frame, by a fraction of a device pixel', (t) => {
  const { x } = stack(t, 3);
  let last = x('cloud0', 0).at;
  for (let f = 1; f < 60; f++) {
    const { at, c } = x('cloud0', f * (0.9 / 60));
    assert.ok(at > last && at - last < 0.1, `${last} → ${at}`);
    assert.ok(c.fine && c.width === 200 * 3, 'painted at the resolution of the screen');
    last = at;
  }
});

test('a leaning layer glides while the pointer moves it, and rests on whole device pixels', (t) => {
  const { p, x } = stack(t, 3);
  p.loose = 1;
  assert.ok(Math.abs(x('guardian', 0.41).at - (300 + 0.41) * 3) < 0.01);
  p.loose = 0;
  assert.ok(Number.isInteger(x('guardian', 0.41).at));
});

test('where a native pixel is very large the land is painted small and slid by whole device pixels', (t) => {
  const { p, x } = stack(t, 6);
  p.loose = 1;
  const { at, c } = x('guardian', 0.41);
  assert.ok(!c.fine && c.width === 200 && Number.isInteger(at));
});
