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

/** The one-time tips (R-X3). Touch players get none: their buttons are labelled. */
export const TIPS = {
  move: {
    keyboard: '← → or A D — Walk · Space — Jump · E — Talk, read, enter',
    gamepad: 'Left stick or D-pad — Walk · A — Jump · Y — Talk, read, enter',
  },
  fight: {
    keyboard: 'J or X — Strike · Shift, L or C — Dash through attacks · R — Class skill',
    gamepad: 'X — Strike · B, RB or RT — Dash through attacks · LB — Class skill',
  },
} as const;
export type TipId = keyof typeof TIPS;

/** The names that dialogue lines ask for as {walk}, {jump}, {strike}, {dash}, {interact}, {map}, {pause}, {bag} and {use}. */
const SPOKEN = {
  keyboard: { walk: 'A and D or the arrow keys', jump: 'Space', strike: 'J or X', dash: 'L, C or Shift', interact: 'E or ↑', map: 'M', pause: 'Esc', bag: 'I', use: 'the left mouse button or F' },
  gamepad: { walk: 'the left stick or the d-pad', jump: 'A', strike: 'X', dash: 'B, RB or RT', interact: 'Y', map: 'View', pause: 'Menu', bag: 'a press of the right stick', use: 'LT' },
} as const;
type Spoken = keyof (typeof SPOKEN)['keyboard'];

/** Fills in a line's control names. Touch players read the keyboard's, as they did before T-010. */
export function fillControls(line: string, d: PromptDevice): string {
  const names = SPOKEN[d === 'gamepad' ? 'gamepad' : 'keyboard'];
  return line.replace(/\{(walk|jump|strike|dash|interact|map|pause|bag|use)\}/g, (_, k: Spoken) => names[k]);
}

/** What the class skill's row says (T-048): each class has its own, named on the HUD and the creator. */
const SKILL_ROW = 'Your class skill; it recharges in five seconds';

/** The rows of the controls list (Help, and Controls in the pause menu). */
export function controlRows(d: PromptDevice): Array<[string, string]> {
  if (d === 'touch')
    return [
      ['◀ ▶', 'Walk'],
      ['Jump', 'Jump'],
      ['Strike', 'Swing your blade'],
      ['Dash', 'Dash, also in mid-air — attacks pass through you while dashing'],
      ['Skill', SKILL_ROW],
      ['Act', 'Talk, read, open, enter, rest'],
      ['Menu', 'Pause: settings, controls and the title screen'],
    ];
  if (d === 'gamepad')
    return [
      ['Left stick or D-pad', 'Walk'],
      ['A', 'Jump'],
      ['X', 'Strike with your blade'],
      ['B, RB or RT', 'Dash, also in mid-air — attacks pass through you while dashing'],
      ['LB', SKILL_ROW],
      ['LT, aimed with the right stick', 'Use the item in your hand: dig with a pick, place a block'],
      ['D-pad ↑ ↓', 'Choose a hotbar slot'],
      ['Press the right stick', 'Bag and crafting'],
      ['Y', 'Talk, read, open, enter, rest'],
      ['View', 'Map and fast travel'],
      ['Menu', 'Pause: settings, controls and the title screen'],
      ['In menus', 'D-pad or left stick to move, A to choose, B to go back, LB and RB for tabs, the right stick to scroll'],
    ];
  return [
    ['A / D or ← / →', 'Walk'],
    ['Space, Z or K', 'Jump (W / ↑ also jumps when nothing is nearby)'],
    ['J or X', 'Strike with your blade'],
    ['L, C or Shift', 'Dash, also in mid-air — attacks pass through you while dashing'],
    ['R', SKILL_ROW],
    ['Hold the left mouse button, or F', 'Use the item in your hand where the cursor points: dig with a pick, place a block (F aims ahead; ↑ or ↓ aim up or down)'],
    ['1–9 or the mouse wheel', 'Choose a hotbar slot'],
    ['I', 'Bag and crafting'],
    ['E, Enter or ↑', 'Talk, read, open, enter, rest'],
    ['M', 'Map and fast travel'],
    ['H', 'This help'],
    ['Esc', 'Close a panel, or pause: settings, controls and the title screen'],
  ];
}
