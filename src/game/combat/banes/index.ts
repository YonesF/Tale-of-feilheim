/**
 * Every boss's bane (T-165), one module each, and the shapes they hurt in told to the arts engine. kits.ts gives each kit
 * its bane as its last art, so the arts before it keep their numbers online.
 */
import { useBane } from '../arts.ts';
import type { Bane } from '../bane.ts';
import { bane as ghoulWarden } from './ghoul-warden.ts';
import { bane as hart } from './hart.ts';
import { bane as stalkerWarden } from './stalker-warden.ts';
import { bane as lanternWarden } from './lantern-warden.ts';
import { bane as moorking } from './moorking.ts';
import { bane as flayerWarden } from './flayer-warden.ts';
import { bane as rime } from './rime.ts';
import { bane as guardian } from './guardian.ts';
import { bane as colossus } from './colossus.ts';
import { bane as maw } from './maw.ts';
import { bane as wyrm } from './wyrm.ts';
import { bane as maera } from './maera.ts';
import { bane as seraph } from './seraph.ts';
import { bane as bride } from './bride.ts';
import { bane as gallows } from './gallows.ts';
import { bane as sorenna } from './sorenna.ts';
import { bane as choir } from './choir.ts';
import { bane as marrow } from './marrow.ts';
import { bane as god } from './god.ts';
import { bane as cricket } from './cricket.ts';
import { bane as spider } from './spider.ts';
import { bane as maggot } from './maggot.ts';
import { bane as fly } from './fly.ts';
import { bane as centipede } from './centipede.ts';
import { bane as aldric } from './aldric.ts';

/** In the Colosseum's order, the first bout to the last. */
export const BANE_LIST: readonly Bane[] = Object.freeze([
  ghoulWarden, hart, stalkerWarden, lanternWarden, moorking, flayerWarden,
  rime, guardian, colossus, maw, wyrm, maera,
  seraph, bride, gallows, sorenna, choir, marrow,
  god, cricket, spider, maggot, fly, centipede,
  aldric,
]);

/** By boss. */
export const BANES: Readonly<Record<string, Bane>> = Object.freeze(Object.fromEntries(BANE_LIST.map((b) => [b.kind, b])));
/** By the name their shots carry. */
export const BANE_BY_ID: Readonly<Record<string, Bane>> = Object.freeze(Object.fromEntries(BANE_LIST.map((b) => [b.id, b])));

for (const b of BANE_LIST) useBane(b.id, { hurt: (s, a) => b.hurt(s, a), spent: b.spent, until: b.until ? (s) => b.until!(s) : undefined });
