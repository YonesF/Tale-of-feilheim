/**
 * The title land (T-110, T-167): makes the land's material maps ready off the main thread (about a second of work),
 * so the title and its menu appear at once. The maps come back by transfer, not copy; without `art` the main thread
 * is asked to try itself.
 */
import { loadLand } from './land-load.ts';
import type { LandArt } from './land-paint.ts';

export interface LandMessage { art: LandArt | null }

const ARRAYS = ['mat', 'nrm', 'tex', 'sk', 'vr', 'under', 'hz', 'edge', 'z', 'rnd', 'emb'] as const;
const post = (m: LandMessage, transfer: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, transfer);

loadLand().then((art) => {
  const transfer: Transferable[] = [];
  for (const s of art.sheets) for (const k of ARRAYS) transfer.push(s[k].buffer as ArrayBuffer);
  for (const m of art.mists) transfer.push(m.dens.buffer as ArrayBuffer);
  post({ art }, transfer);
}, () => post({ art: null }));
