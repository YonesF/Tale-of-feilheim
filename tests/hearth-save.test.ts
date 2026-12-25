import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';
import test from 'node:test';
import { GEN_VERSION, makeNow } from '../src/game/hearth/gen/land.ts';
import { pack, squeeze, toPack, unpack, unsqueeze } from '../src/game/hearth/save.ts';
import { asGuest, freshGuest, freshRealm, seat } from '../src/game/hearth/state.ts';
import { memoryStore } from '../src/game/hearth/store.ts';

const world = makeNow(7);
const fresh = () => freshRealm('w-test-1', 'Halden', 7, '7', 'steady', 1000, GEN_VERSION);

test('ground packs small and comes back the same', () => {
  const a = Uint8Array.from({ length: 5000 }, (_, i) => (i % 97 < 60 ? 3 : i % 7));
  assert.deepEqual(unsqueeze(squeeze(a), a.length), a);
  assert.throws(() => unsqueeze(squeeze(a).slice(0, 40), a.length));
});
test('a world goes into a save and comes out as it was', () => {
  const s = fresh();
  s.glints = 321; s.day = 9; s.bells.push('rootway'); s.me.bag[5] = { id: 'iron-bar', n: 44 }; s.folk.halla = { back: 2, sold: 1, home: true, bed: 4, met: true, talk: 3 };
  world.set(40, 30, 65);
  const chest = world.put('timber-chest', 50, 30, { bag: [{ id: 'stone', n: 12 }, null], d: { only: 'stone' } });
  const bytes = pack(world, s);
  const back = unpack(bytes);
  for (const k of ['tile', 'wall', 'water', 'seen', 'land'] as const) assert.deepEqual(back.w[k], world[k], k);
  assert.deepEqual([...back.w.top], [...world.top]);
  assert.equal(back.w.things.size, world.things.size);
  assert.deepEqual(back.w.things.get(chest.id)!.bag!.slice(0, 2), [{ id: 'stone', n: 12 }, null]);
  assert.equal(back.w.things.get(chest.id)!.d!.only, 'stone');
  assert.deepEqual(back.s.folk.halla, s.folk.halla);
  assert.equal(back.s.glints, 321);
  assert.deepEqual(back.s.me.bag[5], { id: 'iron-bar', n: 44 });
  assert.equal(back.w.landings.length, world.landings.length);
  // Saved again, it is the same to the byte: loading changes nothing.
  const again = pack(back.w, back.s);
  assert.deepEqual(pack(unpack(again).w, unpack(again).s), again);
  assert.ok(bytes.length < 1_200_000, `${bytes.length} bytes`);
  world.take(chest);
});
test('a damaged, foreign or newer save is refused and says why', () => {
  const bytes = pack(world, fresh());
  assert.throws(() => unpack(new Uint8Array(3)), /not a world/);
  assert.throws(() => unpack(new TextEncoder().encode('hello there, this is a text file')), /not a world/);
  const bent = bytes.slice(); bent[bent.length - 900]! ^= 0x55;
  assert.throws(() => unpack(bent), /damaged/);
  assert.throws(() => unpack(bytes.slice(0, bytes.length - 100)), /damaged/);
  const text = new TextDecoder().decode(bytes.subarray(4, 80));
  assert.ok(text.includes('"v":2'));
  const newer = bytes.slice(); newer[4 + text.indexOf('"v":2') + 4] = '9'.charCodeAt(0);
  assert.throws(() => unpack(newer), /newer version/);
});
test('an older save without the newer fields still opens, and nonsense is straightened', () => {
  const s = fresh() as unknown as Record<string, unknown>;
  delete s.star; delete s.blueprints; delete s.tally;
  s.glints = -40; (s.me as { bag: unknown[] }).bag[0] = { id: 'no-such-thing', n: 5 }; (s.me as { bag: unknown[] }).bag[1] = { id: 'wood', n: 1e9 };
  const back = unpack(pack(world, s as never)).s;
  assert.equal(back.glints, 0);
  assert.equal(back.me.bag[0], null);
  assert.equal(back.me.bag[1]!.n, 999);
  assert.deepEqual(back.blueprints, []);
});
test('a world from before friends could come opens as it was', () => {
  const s = fresh() as unknown as Record<string, unknown>;
  s.glints = 55;
  delete s.guests;
  const old = pack(world, s as never);
  old[4 + new TextDecoder().decode(old.subarray(4, 80)).indexOf('"v":2') + 4] = '1'.charCodeAt(0);
  const back = unpack(old);
  assert.equal(back.s.glints, 55);
  assert.deepEqual(back.s.guests, {});
  assert.deepEqual(back.w.tile, world.tile);
});
test('what friends carry is written down in the world, and nonsense about them is not', () => {
  const s = fresh();
  const ann = freshGuest('Ann', 4, 0);
  ann.me.bag[7] = { id: 'iron-bar', n: 12 };
  ann.me.worn.helm = 'iron-helm';
  ann.me.x = 700; ann.me.y = 480;
  ann.tally.slots = 6;
  s.guests = { annsownkey1234: ann, 'NOT A KEY': ann, brokenkey99999: { name: 5, me: { bag: [{ id: 'no-such-thing', n: 3 }, { id: 'wood', n: 1e9 }], hp: 'x', worn: { helm: 'no-such-helm' } } } as never };
  const back = unpack(pack(world, s)).s;
  assert.deepEqual(Object.keys(back.guests).sort(), ['annsownkey1234', 'brokenkey99999']);
  assert.deepEqual(back.guests.annsownkey1234, ann);
  const bent = back.guests.brokenkey99999!.me;
  assert.equal(bent.bag[0], null);
  assert.equal(bent.bag[1]!.n, 999);
  assert.ok(bent.hp > 0);
  assert.equal(bent.worn.helm, null);
  // Whoever comes sits down in a copy of it: their own bag, the host's world, and nobody else's things.
  const copy = unpack(pack(world, { ...s, guests: {} })).s;
  seat(copy, back.guests.annsownkey1234!);
  assert.deepEqual(copy.me.bag[7], { id: 'iron-bar', n: 12 });
  assert.equal(copy.name, 'Halden');
  assert.deepEqual(asGuest(copy, 'Ann'), { ...ann, day: copy.day });
});
test('several worlds stand side by side, and the dawn copy is kept', async () => {
  const st = memoryStore();
  const a = fresh(); const b = { ...fresh(), id: 'w-test-2', name: 'Other' };
  await st.write(toPack(world, a, 10), true);
  await st.write(toPack(world, b, 20), true);
  a.glints = 77;
  await st.write(toPack(world, a, 30), false);
  assert.deepEqual((await st.list()).map((c) => c.name), ['Halden', 'Other']);
  assert.equal(unpack((await st.read('w-test-1'))!).s.glints, 77);
  assert.equal(unpack((await st.read('w-test-1', 'dawn'))!).s.glints, 0);
  await st.drop('w-test-2');
  assert.equal((await st.list()).length, 1);
});
test('the sandbox never reaches for a journey of the story', () => {
  const files: string[] = [];
  const walk = (dir: string) => { for (const f of readdirSync(dir, { withFileTypes: true })) if (f.isDirectory()) walk(`${dir}/${f.name}`); else files.push(`${dir}/${f.name}`); };
  walk('src/game/hearth');
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    assert.ok(!text.includes('yf:adventure'), f);
    for (const [, from] of text.matchAll(/(?:from|import\()\s*'(\.[^']+)'/g)) {
      const to = posix.normalize(posix.join(posix.dirname(f), from!));
      assert.ok(!/^src\/game\/(game|world\/(save|quests))\.ts$/.test(to) && !/^src\/game\/systems\/(save|quests|progress|inventory|colosseum)[\w-]*\.ts$/.test(to), `${f} imports the story (${to})`);
    }
    assert.ok(!/localStorage/.test(text), `${f} uses localStorage`);
  }
});
