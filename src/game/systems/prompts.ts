/**
 * The names of the controls in prompts (T-010, D-035). The hint bar, the one-time tips, the controls
 * list and the dialogue lines that teach the controls follow the device used last. Gamepad buttons
 * use Xbox names on every controller; per-controller glyphs come with Steam Input in M8.
 */
export type PromptDevice = 'keyboard' | 'touch' | 'gamepad';

/** The button that talks, reads, opens and enters, in the hint bar. */
export function actName(d: PromptDevice): string {
  return d === 'gamepad' ? 'Y' : d === 'touch' ? 'Act' : 'E';
}

/** What skips the memory sequence, in the hint bar. */
export function skipName(d: PromptDevice): string {
  return d === 'gamepad' ? 'A / Y' : d === 'touch' ? 'Tap' : 'Space / E';
}

/** The opening film's keys, in its control bar (T-082). Touch players read the bar's labelled buttons instead. */
export function filmPrompt(d: PromptDevice): string {
  return d === 'gamepad' ? 'B — Skip · Menu — Pause' : d === 'touch' ? '' : 'Esc — Skip · Space — Pause';
}

/** The one-time tips (R-X3). Touch players get none: their buttons are labelled. */
export const TIPS = {
  move: {
    keyboard: '← → or A D — Walk · Space — Jump · E — Talk, read, enter',
    gamepad: 'Left stick or D-pad — Walk · A — Jump · Y — Talk, read, enter',
  },
  fight: {
    keyboard: 'J or X — Strike · Shift, L or C — Dash through attacks · R — Class skill',
    gamepad: 'X — Strike · B or RT — Dash through attacks · LB — Class skill',
  },
} as const;
export type TipId = keyof typeof TIPS;

/** The names that dialogue lines ask for as {walk}, {jump}, {strike}, {dash}, {interact}, {map}, {pause}, {bag} and {use}. */
const SPOKEN = {
  keyboard: { walk: 'A and D or the arrow keys', jump: 'Space', strike: 'J or X', dash: 'L, C or Shift', interact: 'E or ↑', map: 'M', pause: 'Esc', bag: 'I', use: 'the left mouse button or F' },
  gamepad: { walk: 'the left stick or the d-pad', jump: 'A', strike: 'X', dash: 'B or RT', interact: 'Y', map: 'View', pause: 'Menu', bag: 'a press of the right stick', use: 'LT' },
} as const;
type Spoken = keyof (typeof SPOKEN)['keyboard'];

/** Fills in a line's control names. Touch players read the keyboard's, as they did before T-010. */
export function fillControls(line: string, d: PromptDevice): string {
  const names = SPOKEN[d === 'gamepad' ? 'gamepad' : 'keyboard'];
  return line.replace(/\{(walk|jump|strike|dash|interact|map|pause|bag|use)\}/g, (_, k: Spoken) => names[k]);
}

/** What the skill rows say (T-048, T-076, T-077): slot 1 holds the class's own skill until the tree puts another there; slot 2 is empty until the tree fills it. */
const SKILL_ROW = 'The skill in slot 1: your class skill until you slot another';
const SKILL2_ROW = 'The skill in slot 2, once you learn a second skill or ability in the skill tree';

/** The rows of the controls list (Help, and Controls in the pause menu). */
export function controlRows(d: PromptDevice): Array<[string, string]> {
  if (d === 'touch')
    return [
      ['◀ ▶', 'Walk'],
      ['Jump', 'Jump'],
      ['Strike', 'Swing your blade'],
      ['Dash', 'Dash, also in mid-air — attacks pass through you while dashing'],
      ['Skill', SKILL_ROW],
      ['The button above Skill', SKILL2_ROW],
      ['Act', 'Talk, read, open, enter, rest'],
      ['Menu', 'Pause: skills, settings, controls and the title screen'],
    ];
  if (d === 'gamepad')
    return [
      ['Left stick or D-pad', 'Walk'],
      ['A', 'Jump'],
      ['X', 'Strike with your blade'],
      ['B or RT', 'Dash, also in mid-air — attacks pass through you while dashing'],
      ['LB', SKILL_ROW],
      ['RB', SKILL2_ROW],
      ['LT, aimed with the right stick', 'Use the item in your hand: dig with a pick, place a block'],
      ['D-pad ↑ ↓', 'Choose a hotbar slot'],
      ['Press the right stick', 'Bag and crafting'],
      ['Press the left stick', 'Skill tree: spend skill points'],
      ['Y', 'Talk, read, open, enter, rest'],
      ['View', 'Map and fast travel'],
      ['Menu', 'Pause: skills, settings, controls and the title screen'],
      ['In menus', 'D-pad or left stick to move, A to choose, B to go back, LB and RB for tabs, the right stick to scroll'],
    ];
  return [
    ['A / D or ← / →', 'Walk'],
    ['Space, Z or K', 'Jump (W / ↑ also jumps when nothing is nearby)'],
    ['J or X', 'Strike with your blade'],
    ['L, C or Shift', 'Dash, also in mid-air — attacks pass through you while dashing'],
    ['R', SKILL_ROW],
    ['Q', SKILL2_ROW],
    ['Hold the left mouse button, or F', 'Use the item in your hand where the cursor points: dig with a pick, place a block (F aims ahead; ↑ or ↓ aim up or down)'],
    ['1–9 or the mouse wheel', 'Choose a hotbar slot'],
    ['I', 'Bag and crafting'],
    ['P', 'Skill tree: spend skill points'],
    ['E, Enter or ↑', 'Talk, read, open, enter, rest'],
    ['M', 'Map and fast travel'],
    ['H', 'This help'],
    ['Esc', 'Close a panel, or pause: skills, settings, controls and the title screen'],
  ];
}
