/**
 * The title land (T-167): everything made ready for the scene: the baked Guardian unpacked, the rest painted, and he
 * put in his place among the layers. Runs in the worker, or on the main thread where workers fail.
 */
import { paintLand, type LandArt } from './land-paint.ts';
import { finish } from './land-sheet.ts';
import { fbm, smoothstep } from './land-util.ts';
import { unpackGuardian } from './guardian.ts';
import type { Sheet } from './land-sheet.ts';

/** The Guardian's sheet from the unpacked file: his edges and snow worked out, the valley's haze about his skirts. */
export function guardianSheet(raw: Uint8Array): Sheet {
  const s = unpackGuardian(raw);
  // In drifts: haze that thickened by height alone would lie across his arms in straight lines.
  finish(s, (x, y) => 0.05 + 0.42 * smoothstep(222, 330, y + (fbm(x * 0.021, y * 0.05, 201) - 0.5) * 64), () => 0, 200);
  return s;
}

export function withGuardian(art: LandArt, guardian: Sheet): LandArt {
  const i = art.sheets.findIndex((s) => s.name === 'vale');
  art.sheets.splice(i, 0, guardian);
  return art;
}

export async function loadLand(): Promise<LandArt> {
  const file = fetch(new URL('./guardian.txt', import.meta.url)).then(async (r) => {
    if (!r.ok) throw new Error(`guardian.txt: ${r.status}`);
    const packed = Uint8Array.from(atob(await r.text()), (c) => c.charCodeAt(0));
    return new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  });
  // Asked for first and painted meanwhile; a failure is only told once both are in.
  file.catch(() => {});
  const art = paintLand();
  return withGuardian(art, guardianSheet(await file));
}
