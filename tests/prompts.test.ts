/**
 * Tests for the control names in prompts (T-010, D-035): the hint bar, the one-time tips, the controls
 * list, and the dialogue lines that name controls. The keyboard and touch wording must stay word for word.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { actName, controlRows, fillControls, skipName, TIPS, type PromptDevice } from '../src/game/systems/prompts.ts';
import { buildAurelheim } from '../src/game/aurelheim/world.ts';
import type { AreaDef } from '../src/game/world/types.ts';

/** Loads `buildWorld()` in Node by shimming `src/lib/url.ts`, which reads Vite's `import.meta.env` (TD-020). */
async function loadAllAreas(): Promise<AreaDef[]> {
  const hook = registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith('/src/lib/url.ts')) {
        return {
          format: 'module',
          shortCircuit: true,
          source: "export const BASE_PREFIX = ''; export const PORTFOLIO_URL = ''; export const withBase = (p) => p;",
        };
      }
      return nextLoad(url, context);
    },
  });
  try {
    const { buildWorld } = await import('../src/game/world/areas.ts');
    return [...Object.values(buildWorld()), buildAurelheim()];
  } finally {
    hook.deregister();
  }
}

function linesOf(areas: AreaDef[], name: string): string[] {
  const e = areas.flatMap((a) => a.entities).find((x) => x.name === name);
  assert.ok(e?.lines, `${name} has lines`);
  return e.lines;
}

test('the Old Wanderer and the Warning tablet read word for word as before T-010 on a keyboard and on touch', async () => {
  const areas = await loadAllAreas();
  const before = {
    walk: 'Walk with A and D or the arrow keys, jump with Space, and press E or ↑ to talk, read and open. M shows the map, and Esc pauses: settings, controls and the way back to the title screen.',
    fight: 'Strike with left click, J or X and dash with L, C or Shift — the straw post by the mausoleum will not mind.',
    tablet: 'Where the gap is too wide to leap, be swift: jump, then dash (L, C or Shift) mid-air.',
  };
  const wanderer = linesOf(areas, 'Old Wanderer');
  const tablet = linesOf(areas, 'Warning tablet');
  for (const d of ['keyboard', 'touch'] as PromptDevice[]) {
    const said = wanderer.map((l) => fillControls(l, d));
    assert.ok(said.includes(before.walk) && said.includes(before.fight), `${d}: the Wanderer's control lines`);
    assert.ok(tablet.map((l) => fillControls(l, d)).includes(before.tablet), `${d}: the tablet's dash hint`);
  }
  const onPad = wanderer.map((l) => fillControls(l, 'gamepad'));
  assert.ok(onPad.includes('Walk with the left stick or the d-pad, jump with A, and press Y to talk, read and open. View shows the map, and Menu pauses: settings, controls and the way back to the title screen.'));
  // RB casts slot 2 since T-077, so the dash lines name B and RT.
  assert.ok(onPad.includes('Strike with X and dash with B or RT — the straw post by the mausoleum will not mind.'));
  assert.ok(tablet.map((l) => fillControls(l, 'gamepad')).includes('Where the gap is too wide to leap, be swift: jump, then dash (B or RT) mid-air.'));
});

test('no line anywhere in the world is left with an unfilled control name', async () => {
  const areas = await loadAllAreas();
  let filled = 0;
  for (const e of areas.flatMap((a) => a.entities)) {
    for (const line of e.lines ?? []) {
      if (line.includes('{')) filled++;
      for (const d of ['keyboard', 'touch', 'gamepad'] as PromptDevice[]) assert.doesNotMatch(fillControls(line, d), /[{}]/, `${e.name ?? e.kind}: ${line}`);
    }
  }
  assert.equal(filled, 5, 'the Wanderer’s two control lines, the tablet’s dash hint, the Old Well’s scratched stone (T-055) and Stjernheim’s star well (T-111)');
});

test('the controls list keeps its keyboard and touch rows and gives a gamepad its Xbox names', () => {
  assert.deepEqual(controlRows('keyboard'), [
    ['A / D or ← / →', 'Walk'],
    ['Space, Z or K', 'Jump (W / ↑ also jumps when nothing is nearby)'],
    ['S or ↓ with Space', 'Drop through a ledge'],
    ['Left click, J or X', 'Strike with your blade'],
    ['L, C or Shift', 'Dash, also in mid-air — attacks pass through you while dashing'],
    ['R', 'The skill in slot 1: your class skill until you slot another'],
    ['Q', 'The skill in slot 2, once you learn a second skill or ability in the skill tree'],
    ['Hold the right mouse button, or F', 'Use the item in your hand where the cursor points: dig with a pick, place a block (F aims ahead; ↑ or ↓ aim up or down)'],
    ['1–9 or the mouse wheel', 'Choose a hotbar slot'],
    ['I', 'Bag and crafting'],
    ['P', 'Skill tree: spend skill points'],
    ['E, Enter or ↑', 'Talk, read, open, enter, rest'],
    ['M', 'Map and fast travel'],
    ['H', 'This help'],
    ['Esc', 'Close a panel, or pause: skills, settings, controls and the title screen'],
  ]);
  assert.deepEqual(controlRows('touch'), [
    ['◀ ▶', 'Walk'],
    ['Jump', 'Jump'],
    ['Strike', 'Swing your blade'],
    ['Dash', 'Dash, also in mid-air — attacks pass through you while dashing'],
    ['Skill', 'The skill in slot 1: your class skill until you slot another'],
    ['The button above Skill', 'The skill in slot 2, once you learn a second skill or ability in the skill tree'],
    ['Act', 'Talk, read, open, enter, rest'],
    ['Menu', 'Pause: skills, settings, controls and the title screen'],
  ]);
  assert.deepEqual(
    controlRows('gamepad').map(([k]) => k),
    ['Left stick or D-pad', 'A', 'Left stick down + A', 'X', 'B or RT', 'LB', 'RB', 'LT, aimed with the right stick', 'D-pad ↑ ↓', 'Press the right stick', 'Press the left stick', 'Y', 'View', 'Menu', 'In menus'],
  );
});

test('the hint bar and the tips name the device used last, and touch keeps its own words', () => {
  assert.deepEqual((['keyboard', 'touch', 'gamepad'] as PromptDevice[]).map(actName), ['E', 'Act', 'Y']);
  assert.deepEqual((['keyboard', 'touch', 'gamepad'] as PromptDevice[]).map(skipName), ['Space / E', 'Tap', 'A / Y']);
  assert.equal(TIPS.move.keyboard, '← → or A D — Walk · Space — Jump · E — Talk, read, enter');
  assert.equal(TIPS.fight.keyboard, 'Left click / J / X — Strike · Shift, L or C — Dash through attacks · R — Class skill');
  assert.equal(TIPS.move.gamepad, 'Left stick or D-pad — Walk · A — Jump · Y — Talk, read, enter');
  assert.equal(TIPS.fight.gamepad, 'X — Strike · B or RT — Dash through attacks · LB — Class skill');
});
