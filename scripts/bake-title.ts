/**
 * Bakes the title screen's Guardian (T-167): the statue in scripts/title/colossus.ts, marched into a material map
 * and packed into src/title-scene/guardian.txt, which the title's worker unpacks. Far too slow to do at the title. The file is
 * base64 text because the desktop updater of games already installed takes only the file types it knows (update.cjs).
 * Run it after changing the statue:  node scripts/bake-title.ts   (about ten seconds, on every core but two)
 */
import { availableParallelism } from 'node:os';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { deflateSync } from 'node:zlib';
import { SPAN, paintColossus } from './title/colossus.ts';
import { packGuardian } from '../src/title-scene/guardian.ts';
import type { Sheet } from '../src/title-scene/land-sheet.ts';

const KEEP = ['mat', 'nrm', 'tex', 'z', 'emb'] as const;

if (!isMainThread) {
  const { from, every } = workerData as { from: number; every: number };
  parentPort!.postMessage(paintColossus(from, SPAN.h, every));
} else {
  const t0 = Date.now();
  const n = Math.max(1, Math.min(12, availableParallelism() - 2));
  // Every core takes each n-th row, so all have as much to do.
  const parts = await Promise.all(Array.from({ length: n }, (_, from) => new Promise<Sheet>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { from, every: n } });
    w.once('message', done);
    w.once('error', fail);
  })));
  const s = parts[0]!;
  for (let y = 0; y < s.h; y++) {
    const p = parts[y % n]!;
    for (const k of KEEP) s[k].set(p[k].subarray(y * s.w, (y + 1) * s.w) as never, y * s.w);
  }
  const out = deflateSync(packGuardian(s), { level: 9 });
  writeFileSync(new URL('../src/title-scene/guardian.txt', import.meta.url), out.toString('base64').replace(/.{1,120}/g, '$&\n'));
  console.log(`guardian.txt: ${s.w} × ${s.h}, ${(out.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s on ${n} threads`);
}
