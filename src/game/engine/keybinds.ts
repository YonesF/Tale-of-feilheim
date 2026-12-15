import { store } from '../../scripts/storage.ts';
import type { Action } from './core.ts';

/** Each row is an action label, its primary key and any alternate keys. */
export const KEY_ROWS = {
  left: ['Move left', 'KeyA', 'ArrowLeft'],
  right: ['Move right', 'KeyD', 'ArrowRight'],
  up: ['Up · jump / interact', 'KeyW', 'ArrowUp'],
  down: ['Aim down', 'KeyS', 'ArrowDown'],
  jump: ['Jump', 'Space', 'KeyZ', 'KeyK'],
  dash: ['Dash', 'ShiftLeft', 'ShiftRight', 'KeyL', 'KeyC'],
  attack: ['Strike', 'KeyJ', 'KeyX'],
  interact: ['Interact', 'KeyE', 'Enter'],
  skill: ['Skill 1', 'KeyR'],
  skill2: ['Skill 2', 'KeyQ'],
  use: ['Use item', 'KeyF'],
  bag: ['Bag', 'KeyI'],
  tree: ['Skill tree', 'KeyP'],
  map: ['Map', 'KeyM'],
  help: ['Help', 'KeyH'],
  hotbar: ['Hotbar', ...Array.from({ length: 9 }, (_, i) => 'Digit' + (i + 1))],
} satisfies Partial<Record<Action | 'hotbar', string[]>>;

export type Row = keyof typeof KEY_ROWS;
export const rows = Object.keys(KEY_ROWS) as Row[];
export const slots = rows.flatMap(row => KEY_ROWS[row].slice(1).map((code, index) => ({ row, index, code })));
const defaults = slots.map(s => s.code);
const names: Record<string, string> = {
  ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓',
  ShiftLeft: 'L Shift', ShiftRight: 'R Shift', Space: 'Space', Enter: 'Enter',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
  Backspace: 'Backspace', Delete: 'Del', Home: 'Home', End: 'End', Insert: 'Ins',
  PageUp: 'PgUp', PageDown: 'PgDn', NumpadEnter: 'Num ↵', NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -', NumpadMultiply: 'Num ×', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};
export function allowedKey(code: string): boolean {
  return Object.hasOwn(names, code) || /^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code);
}
export function keyLabel(code: string): string {
  return names[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}

export function parseKeys(raw: unknown): string[] {
  if (Array.isArray(raw) && raw.length === slots.length && new Set(raw).size === raw.length &&
      raw.every(code => typeof code === 'string' && allowedKey(code))) return [...raw];
  return [...defaults];
}

const storageKey = 'keyboard-v1';
let keys = parseKeys(store.json<unknown>(storageKey, null));
const lookup = new Map<string, typeof slots[number]>();
const labels = {} as Record<Row, string[]>;
function indexKeys() {
  lookup.clear();
  for (const row of rows) labels[row] = [];
  slots.forEach((slot, i) => {
    lookup.set(keys[i], slot);
    labels[slot.row].push(keyLabel(keys[i]));
  });
}
indexKeys();

export function keyAction(code: string): Action | undefined {
  if (code === 'Escape') return 'back';
  const row = lookup.get(code)?.row;
  return row === 'hotbar' ? undefined : row;
}
export function hotbarIndex(code: string): number {
  const slot = lookup.get(code);
  return slot?.row === 'hotbar' ? slot.index : -1;
}
export const keyNames = (row: Row): readonly string[] => labels[row];
export const primaryKey = (row: Row) => labels[row][0];
export const keyOwner = (code: string) => keys.indexOf(code);
export const changedKey = (i: number) => defaults[i] !== keys[i];
export const customKeys = () => keys.some((_, i) => changedKey(i));

/** A confirmed swap preserves one unique key for every slot. No gameplay save is touched. */
export function setKey(i: number, code: string, swap = false): boolean {
  if (!slots[i] || !allowedKey(code)) return false;
  const other = keyOwner(code);
  if (other >= 0 && other !== i) {
    if (!swap) return false;
    keys[other] = keys[i];
  }
  keys[i] = code;
  indexKeys();
  store.set(storageKey, JSON.stringify(keys));
  return true;
}
export function resetKeys() {
  keys = [...defaults];
  indexKeys();
  store.remove(storageKey);
}
