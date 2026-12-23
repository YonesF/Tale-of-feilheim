/**
 * The title's Guardian (T-167): the format of guardian.txt, the statue's material map as scripts/bake-title.ts bakes
 * it. Whole planes one after the other, each byte stored as its difference from the one before, then deflated and written as base64.
 */
import { makeSheet, type Sheet } from './land-sheet.ts';
import { hash } from './land-util.ts';

/** The planes in the file, in order; a normal takes two of them. */
const PLANES = 6;

export function packGuardian(s: Sheet): Uint8Array {
  const n = s.w * s.h;
  const out = new Uint8Array(8 + n * PLANES);
  new Int16Array(out.buffer, 0, 4).set([s.x0, s.y0, s.w, s.h]);
  const plane = (k: number, at: (i: number) => number) => {
    for (let i = 0, last = 0; i < n; i++) { const v = at(i) & 255; out[8 + k * n + i] = v - last; last = v; }
  };
  plane(0, (i) => s.mat[i]!);
  plane(1, (i) => s.nrm[i]! >> 7);
  plane(2, (i) => s.nrm[i]! & 127);
  plane(3, (i) => Math.round(s.tex[i]! / 3));
  plane(4, (i) => s.z[i]! >> 1);
  plane(5, (i) => s.emb[i]! >> 2);
  return out;
}

export function unpackGuardian(raw: Uint8Array): Sheet {
  const [x0, y0, w, h] = new Int16Array(raw.slice(0, 8).buffer) as unknown as [number, number, number, number];
  const n = w * h;
  if (raw.length !== 8 + n * PLANES) throw new Error('guardian.txt is not whole');
  const s = makeSheet('guardian', x0, y0, w, h, 0.3, { rim: 1, flat: 0.04, ztol: 9 });
  const plane = (k: number, put: (i: number, v: number) => void) => {
    for (let i = 0, v = 0; i < n; i++) { v = (v + raw[8 + k * n + i]!) & 255; put(i, v); }
  };
  plane(0, (i, v) => { s.mat[i] = v; });
  plane(1, (i, v) => { s.nrm[i] = v << 7; });
  plane(2, (i, v) => { s.nrm[i]! |= v; });
  plane(3, (i, v) => { s.tex[i] = Math.max(-128, Math.min(127, ((v << 24) >> 24) * 3)); });
  plane(4, (i, v) => { s.z[i] = v << 1; });
  plane(5, (i, v) => { s.emb[i] = v << 2; });
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) s.vr[i] = ((hash((x / 9) | 0, (y / 7) | 0, s.mat[i]) & 3) << 6) | (hash(x, y, 1) & 63);
  return s;
}
