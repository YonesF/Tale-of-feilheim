import { store } from '../../scripts/storage.ts';
import type { Action } from './core.ts';

/**
 * Each row is an action label, its primary key and any alternate keys. The story and the Hearthwild share one layout:
 * `use` and `hotbar` do something only in the Hearthwild (D-148), and `bag` opens the equipment screen in the story.
 */
export const KEY_ROWS = {
  left: ['Move left', 'KeyA', 'ArrowLeft'],
  right: ['Move right', 'KeyD', 'ArrowRight'],
  up: ['Up · jump / interact', 'KeyW', 'ArrowUp'],
  down: ['Down', 'KeyS', 'ArrowDown'],
  jump: ['Jump', 'Space', 'KeyZ', 'KeyK'],
  dash: ['Dash', 'ShiftLeft', 'ShiftRight', 'KeyL', 'KeyC'],
  attack: ['Strike', 'KeyJ', 'KeyX'],
  interact: ['Interact', 'KeyE', 'Enter'],
  skill: ['Skill 1', 'KeyR'],
  skill2: ['Skill 2', 'KeyQ'],
  use: ['Use item · Hearthwild', 'KeyF'],
  bag: ['Equipment · bag', 'KeyI'],
  tree: ['Skill tree', 'KeyP'],
  map: ['Map', 'KeyM'],
  help: ['Help', 'KeyH'],
  hotbar: ['Hotbar · Hearthwild', ...Array.from({ length: 9 }, (_, i) => 'Digit' + (i + 1))],
} satisfies Partial<Record<Action | 'hotbar', string[]>>;

export type Row = keyof typeof KEY_ROWS;
export const rows = Object.keys(KEY_ROWS) as Row[];
export const slots = rows.flatMap(row => KEY_ROWS[row].slice(1).map((code, index) => ({ row, index, code })));
const defaults = slots.map(s => s.code);
/** A slot's lasting name in storage: its row and its place among that row's keys. New keys go at the end of a row. */
const slotId = (slot: typeof slots[number]) => `${slot.row}:${slot.index}`;
const slotIndex = new Map(slots.map((slot, i) => [slotId(slot), i]));
/**
 * The slots as `yf:keyboard-v1` stored them, one code per slot in this order (T-096). Frozen: it is how an old layout
 * is read once KEY_ROWS grows (SAVE-7).
 */
const V1_SLOTS = ('left:0 left:1 right:0 right:1 up:0 up:1 down:0 down:1 jump:0 jump:1 jump:2 dash:0 dash:1 dash:2 dash:3 ' +
  'attack:0 attack:1 interact:0 interact:1 skill:0 skill2:0 use:0 bag:0 tree:0 map:0 help:0 ' +
  Array.from({ length: 9 }, (_, i) => `hotbar:${i}`).join(' ')).split(' ');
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

/**
 * The keys for every slot, from a stored layout laid over the defaults (SAVE-7). `yf:keyboard-v2` keeps only the changed
 * slots, by slot id, so a key added to KEY_ROWS later keeps every custom layout: unknown slots and unsafe codes are left
 * out, and each entry is placed the way a confirmed swap is, so every slot keeps one key of its own. An old
 * `yf:keyboard-v1` array is read by the slots it was written for; a malformed, partial or duplicate one gives the defaults.
 */
export function parseKeys(raw: unknown): string[] {
  const out = [...defaults];
  let entries: Array<[string, unknown]> = [];
  if (Array.isArray(raw)) {
    if (raw.length !== V1_SLOTS.length || new Set(raw).size !== raw.length ||
        !raw.every(code => typeof code === 'string' && allowedKey(code))) return out;
    entries = raw.map((code, i) => [V1_SLOTS[i], code]);
  } else if (raw && typeof raw === 'object') entries = Object.entries(raw);
  for (const [id, code] of entries) {
    const i = slotIndex.get(id);
    if (i === undefined || typeof code !== 'string' || !allowedKey(code)) continue;
    const other = out.indexOf(code);
    if (other >= 0) out[other] = out[i];
    out[i] = code;
  }
  return out;
}

const storageKey = 'keyboard-v2';
const v1Key = 'keyboard-v1';
let keys = parseKeys(store.json<unknown>(storageKey, null) ?? store.json<unknown>(v1Key, null));
/** The changed slots by id, as `yf:keyboard-v2` keeps them. */
const changedSlots = () => Object.fromEntries(slots.flatMap((slot, i) => (keys[i] !== defaults[i] ? [[slotId(slot), keys[i]]] : [])));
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
  store.set(storageKey, JSON.stringify(changedSlots()));
  store.remove(v1Key);
  return true;
}
export function resetKeys() {
  keys = [...defaults];
  indexKeys();
  store.remove(storageKey);
  store.remove(v1Key);
}
