/** What the spark looks like, and the small pictures it holds up (T-177): keys, a mouse, a finger, and what the fire would like. */
import { drawItem, type HearthArt } from './art.ts';
import type { Lesson } from '../guide.ts';
import type { Want } from '../rules/fire.ts';

type Ink = CanvasRenderingContext2D;
/** Letters and figures three wide and five high. */
const GLYPH: Readonly<Record<string, string>> = {
  A: '.#.#.#####.##.#', B: '##.#.###.#.###.', C: '.###..#..#...##', D: '##.#.##.##.###.', E: '####..##.#..###', F: '####..##.#..#..', G: '.###..#.##.#.##', H: '#.##.#####.##.#', I: '###.#..#..#.###', J: '..#..#..##.#.#.', K: '#.##.###.#.##.#', L: '#..#..#..#..###', M: '#.########.##.#', N: '##.#.##.##.##.#', O: '.#.#.##.##.#.#.', P: '##.#.###.#..#..', Q: '.#.#.##.#.#..##', R: '##.#.###.#.##.#', S: '.###...#...###.', T: '###.#..#..#..#.', U: '#.##.##.##.####', V: '#.##.##.##.#.#.', W: '#.##.########.#', X: '#.##.#.#.#.##.#', Y: '#.##.#.#..#..#.', Z: '###..#.#.#..###',
  0: '####.##.##.####', 1: '.#.##..#..#.###', 2: '###..#####..###', 3: '###..#.##..####', 4: '#.##.####..#..#', 5: '####..###..####', 6: '####..####.####', 7: '###..#.#..#..#.', 8: '####.#####.####', 9: '####.####..####', '/': '..#..#.#.#..#..', '+': '....#.###.#....',
  '←': '..#.#####.##..#', '→': '#..##.#####.#..', '↑': '....#.######...', '↓': '...######.#....',
};
const fix = (s: string): string => s.padEnd(15, '.').slice(0, 15);
export function word(o: Ink, text: string, x: number, y: number, ink: string): void { o.fillStyle = ink; for (const ch of text) { const d = fix(GLYPH[ch.toUpperCase()] ?? ''); for (let i = 0; i < 15; i++) if (d[i] === '#') o.fillRect(x + (i % 3), y + Math.floor(i / 3), 1, 1); x += 4; } }
export const wide = (text: string): number => text.length * 4 - 1;
const DARK = '#1a1018'; const PAPER = '#efe2c4'; const EDGE = '#c8b48a'; const HIGH = '#fff6dc'; const INK = '#3a2430'; const FLAME = '#ff9a3c';
/** A sheet of paper with a corner pointing down at what it speaks of. */
function paper(o: Ink, x: number, y: number, w: number, h: number, tail: number): void {
  o.fillStyle = DARK; o.fillRect(x - 1, y, w + 2, h); o.fillRect(x, y - 1, w, h + 2); if (tail) { o.fillRect(tail - 3, y + h + 1, 7, 1); o.fillRect(tail - 2, y + h + 2, 5, 1); o.fillRect(tail - 1, y + h + 3, 3, 1); }
  o.fillStyle = PAPER; o.fillRect(x, y, w, h); o.fillStyle = HIGH; o.fillRect(x, y, w, 1); o.fillStyle = EDGE; o.fillRect(x, y + h - 1, w, 1);
  if (tail) { o.fillStyle = PAPER; o.fillRect(tail - 2, y + h, 5, 1); o.fillRect(tail - 1, y + h + 1, 3, 1); o.fillRect(tail, y + h + 2, 1, 1); }
}
function key(o: Ink, label: string, x: number, y: number, down: boolean): number {
  const w = Math.max(11, wide(label) + 8);
  const d = down ? 1 : 0;
  o.fillStyle = DARK; o.fillRect(x, y + d, w, 12 - d); o.fillStyle = EDGE; o.fillRect(x + 1, y + 8, w - 2, 3); o.fillStyle = down ? FLAME : HIGH; o.fillRect(x + 1, y + 1 + d, w - 2, 8);
  word(o, label, x + Math.round((w - wide(label)) / 2), y + 2 + d, INK);
  return w;
}
function mouse(o: Ink, x: number, y: number, down: boolean): void {
  o.fillStyle = DARK; o.fillRect(x + 1, y, 9, 14); o.fillRect(x, y + 1, 11, 12); o.fillStyle = HIGH; o.fillRect(x + 1, y + 1, 9, 12); o.fillStyle = down ? FLAME : '#ffcf8a'; o.fillRect(x + 1, y + 1, 4, 5); o.fillStyle = DARK; o.fillRect(x + 5, y + 1, 1, 5); o.fillRect(x + 1, y + 6, 9, 1); o.fillStyle = EDGE; o.fillRect(x + 1, y + 12, 9, 1);
}
function finger(o: Ink, x: number, y: number, down: boolean): void {
  const d = down ? 2 : 0;
  o.fillStyle = DARK; o.fillRect(x + 3, y + d, 5, 8); o.fillRect(x + 1, y + 6 + d, 11, 8 - d); o.fillStyle = HIGH; o.fillRect(x + 4, y + 1 + d, 3, 8); o.fillRect(x + 2, y + 8 + d, 9, 5 - d); o.fillStyle = EDGE; o.fillRect(x + 8, y + 9 + d, 1, 3 - d); if (down) { o.fillStyle = FLAME; o.fillRect(x + 1, y, 2, 1); o.fillRect(x + 8, y, 2, 1); }
}
export interface Hold { readonly kind: 'keys' | 'pad' | 'touch'; readonly left: string; readonly right: string; readonly jump: string; readonly use: string; readonly make: string }
/** The picture of how, over a place. */
export function drawLesson(o: Ink, what: Exclude<Lesson, null>, k: Hold, x: number, y: number, t: number): void {
  const beat = t % 1.1 < 0.5;
  x = Math.round(x);
  y = Math.round(y) - 26;
  if (what === 'walk') {
    if (k.kind === 'pad') { paper(o, x - 14, y - 4, 28, 18, 0); o.fillStyle = DARK; o.fillRect(x - 6, y - 1, 12, 12); o.fillStyle = HIGH; o.fillRect(x - 5 + Math.round(Math.sin(t * 4) * 3), y + 1, 10, 8); return; }
    const a = Math.max(11, wide(k.left) + 8); const b = Math.max(11, wide(k.right) + 8);
    const X = x - ((a + b + 3) >> 1);
    paper(o, X - 4, y - 3, a + b + 11, 18, 0);
    key(o, k.left, X, y, !beat); key(o, k.right, X + a + 3, y, beat);
    return;
  }
  if (what === 'click' && k.kind !== 'pad') { paper(o, x - 9, y - 4, 18, 20, x); if (k.kind === 'touch') finger(o, x - 6, y - 1, beat); else mouse(o, x - 5, y - 1, beat); return; }
  const label = what === 'jump' ? k.jump : what === 'make' ? k.make : what === 'click' ? 'LT' : k.use;
  if (k.kind === 'touch') { paper(o, x - 9, y - 4, 18, 20, x); finger(o, x - 6, y - 1, beat); return; }
  const w = Math.max(11, wide(label) + 8);
  // What E does, a click does too: the picture shows both.
  if (what === 'use' && k.kind === 'keys') { const all = w + 17; const X = x - (all >> 1); paper(o, X - 3, y - 4, all + 6, 20, x); key(o, label, X, y, beat); mouse(o, X + w + 6, y - 1, beat); return; }
  paper(o, x - (w >> 1) - 4, y - 4, w + 8, 20, x);
  key(o, label, x - (w >> 1), y, beat);
}
/** The spark itself: a little flame with a tail, never still. */
export function drawSpark(o: Ink, x: number, y: number, t: number, a: number, still: boolean): void {
  const by = still ? 0 : Math.sin(t * 3.2) * 2.5;
  x = Math.round(x + (still ? 0 : Math.sin(t * 1.9) * 1.5));
  y = Math.round(y + by);
  o.globalCompositeOperation = 'lighter';
  for (const [r, k] of [[13, 0.07], [9, 0.11], [6, 0.18]] as const) { o.globalAlpha = a * k; o.fillStyle = '#ffb45e'; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); o.fillRect(x - w, y + j, w * 2 + 1, 1); } }
  o.globalCompositeOperation = 'source-over';
  o.globalAlpha = a;
  const f = still ? 0 : Math.floor(t * 9) % 3;
  o.fillStyle = '#d8541e'; o.fillRect(x - 2, y - 1, 5, 4); o.fillRect(x - 1, y - 3 - (f & 1), 3, 3);
  o.fillStyle = '#ff9a3c'; o.fillRect(x - 1, y - 2, 3, 4); o.fillRect(x + (f === 2 ? 1 : 0), y - 4 - (f & 1), 1, 2);
  o.fillStyle = '#ffe9a8'; o.fillRect(x, y - 1, 1, 3); o.fillRect(x - 1, y, 3, 2); o.fillStyle = '#ffffff'; o.fillRect(x, y + 1, 1, 1);
  o.globalAlpha = 1;
}
/** At the edge of the picture: the spark, what it is about, and which way. */
export function drawPointer(o: Ink, art: HearthArt, icon: string, x: number, y: number, a: number, t: number): void {
  x = Math.round(x); y = Math.round(y);
  const k = Math.sin(t * 4) > 0 ? 1 : 0;
  o.fillStyle = DARK; o.fillRect(x - 11, y - 9, 22, 18); o.fillRect(x - 9, y - 11, 18, 22); o.fillStyle = '#ffce7a'; o.fillRect(x - 10, y - 8, 20, 16); o.fillRect(x - 8, y - 10, 16, 20); o.fillStyle = PAPER; o.fillRect(x - 9, y - 8, 18, 16); o.fillRect(x - 8, y - 9, 16, 18);
  drawItem(o, art, icon, x - 8, y - 8);
  // A point that shows which way, whatever way that is.
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  for (let j = -24; j <= 24; j++) for (let i = -24; i <= 24; i++) {
    const u = i * cos + j * sin - 13 - k;
    const v = Math.abs(j * cos - i * sin);
    if (u < -1 || v > 8.4 - u) continue;
    o.fillStyle = u < 0 || v > 6.6 - u ? DARK : u + v > 5 ? '#ff9a3c' : '#ffce7a';
    if (u < 8.4) o.fillRect(x + i, y + j, 1, 1);
  }
}
/** What the fire would like: a picture of each thing, how much it has had, and how much it wants. */
export function drawWants(o: Ink, art: HearthArt, list: readonly Want[], x: number, y: number, t: number, nudge: number): void {
  const each = 22;
  const w = list.length * each + 4;
  x = Math.round(x + (nudge > 0 ? Math.sin(t * 50) * 2 : 0));
  y = Math.round(y);
  const X = x - (w >> 1);
  paper(o, X, y - 30, w, 28, x);
  list.forEach((q, i) => {
    const at = X + 2 + i * each;
    drawItem(o, art, q.id, at + 3, y - 29);
    const s = `${q.want - q.given}`;
    // How many more, and a bar of how many already.
    o.fillStyle = DARK; o.fillRect(at + 2, y - 7, each - 4, 3); o.fillStyle = FLAME; o.fillRect(at + 2, y - 7, Math.round(((each - 4) * q.given) / q.want), 3);
    const sx = at + 21 - wide(s);
    o.fillStyle = PAPER; o.fillRect(sx - 1, y - 14, wide(s) + 1, 6);
    word(o, s, sx, y - 13, INK);
  });
}
