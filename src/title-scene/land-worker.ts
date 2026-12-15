/**
 * The title land (T-110): paints the land's material maps off the main thread (a few hundred milliseconds of work),
 * so the title and its menu appear at once while the land is made ready. The maps come back by transfer, not copy.
 */
import { paintCapes, paintLand, type LandArt } from './land-paint.ts';
import type { Sheet } from './land-sheet.ts';

export interface LandMessage { art: LandArt; capes: Sheet[] }

const ARRAYS = ['mat', 'nrm', 'tex', 'sk', 'vr', 'under', 'hz', 'edge', 'z', 'rnd'] as const;

const art = paintLand();
const capes = paintCapes();
const transfer: Transferable[] = [];
for (const s of [...art.sheets, ...capes]) for (const k of ARRAYS) transfer.push(s[k].buffer as ArrayBuffer);
for (const m of art.mists) transfer.push(m.dens.buffer as ArrayBuffer);
(self as unknown as Worker).postMessage({ art, capes } satisfies LandMessage, transfer);
