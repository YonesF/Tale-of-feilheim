/** Brings a painting to at most `n` colours (median cut), so it is stored as an indexed picture at a third the size. */
import { Pixmap } from '../../lib/pixmap.ts';

export function fit(img: Pixmap, n = 255): Pixmap {
  const count = new Map<number, number>();
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3];
    if (!a) continue;
    const k = ((img.data[i] << 24) | (img.data[i + 1] << 16) | (img.data[i + 2] << 8) | a) >>> 0;
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  if (count.size <= n) return img;
  type C = { c: number[]; k: number; n: number };
  const all: C[] = [...count].map(([k, q]) => ({ c: [k >>> 24, (k >>> 16) & 255, (k >>> 8) & 255, k & 255], k, n: Math.sqrt(q) }));
  const range = (b: C[], i: number) => { let lo = 255; let hi = 0; for (const q of b) { lo = Math.min(lo, q.c[i]); hi = Math.max(hi, q.c[i]); } return hi - lo; };
  const boxes: C[][] = [all];
  while (boxes.length < n) {
    // Split the box that is spread widest for its weight.
    let best = -1;
    let score = 0;
    let axis = 0;
    boxes.forEach((b, i) => { if (b.length < 2) return; for (let a = 0; a < 4; a++) { const s = range(b, a) * Math.pow(b.reduce((q, e) => q + e.n, 0), 0.35); if (s > score) { score = s; best = i; axis = a; } } });
    if (best < 0) break;
    const b = boxes[best].sort((p, q) => p.c[axis] - q.c[axis]);
    const half = b.reduce((q, e) => q + e.n, 0) / 2;
    let sum = 0;
    let at = 1;
    for (let i = 0; i < b.length - 1; i++) { sum += b[i].n; at = i + 1; if (sum >= half) break; }
    boxes.splice(best, 1, b.slice(0, at), b.slice(at));
  }
  const to = new Map<number, number>();
  for (const b of boxes) {
    const w = b.reduce((q, e) => q + e.n, 0);
    const m = [0, 1, 2, 3].map((i) => Math.round(b.reduce((q, e) => q + e.c[i] * e.n, 0) / w));
    const c = ((m[0] << 24) | (m[1] << 16) | (m[2] << 8) | m[3]) >>> 0;
    for (const e of b) to.set(e.k, c);
  }
  const out = new Pixmap(img.w, img.h);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const c = img.get(x, y); if (c & 255) out.put(x, y, to.get(c)!); }
  return out;
}
