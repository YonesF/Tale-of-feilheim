/**
 * A guest in someone else's journey (T-180, D-149): the save they play on there, and what of it comes home.
 *
 * The road is the host's: which bosses have fallen, which doors stand open, which stones are awake. What a wanderer is
 * and has found is their own, wherever they walk: souls, experience, skills, armour, the chests they have opened and the
 * lore they have read, and their bouts in the Colosseum. So a guest's own journey is never moved along its road by
 * another's, and nothing they earned beside a friend is lost.
 *
 * Node-safe; tests/guest.test.ts.
 */
import { remaining, vigilIds } from '../data/vigils.ts';
import { ROAD_POINT } from '../systems/growth.ts';
import { loadSave, parseSave, type Save, type SaveStore } from '../systems/save.ts';
import type { Welcome } from './room.ts';

/**
 * Flags that belong to the wanderer and not to the road: bouts, honours and titles, what the smiths have done to their
 * outfit, the contracts they have taken and been paid for, and the false wall they have seen through.
 */
const personal = (flag: string): boolean => /^(colosseum|honours|glory|forge|quest|paid)\.|^illusory$/.test(flag);
/** Flags of the road itself, which everyone in the journey is told of: bosses, seals, wardens, stones, stars and the map. */
export const isRoad = (flag: string): boolean =>
  flag.length < 60 && (/^(guardian|maera|sorenna|ossuary|aurelheimCompleted)$/.test(flag) || /^(delve|seal|way|stjern|far\.rest|road\.ordeal|map)\.[\w.-]+$/.test(flag));
const only = (flags: Readonly<Record<string, boolean>>, mine: boolean) => Object.fromEntries(Object.entries(flags).filter(([k]) => personal(k) === mine));
const both = (a: readonly string[], b: readonly string[]): string[] => [...new Set([...a, ...b])];

/** Host: what a guest needs to know of this journey. Nothing of who the host is or has. */
export const welcomeTo = (save: Save): Welcome => ({ progress: { flags: only(save.progress.flags, false) }, world: null });

/**
 * The save a guest plays on: themself, on the host's road. It goes through the same reading as any stored save, so nothing
 * the host sends can be of the wrong shape.
 */
export function visit(own: Save, world: Welcome): string {
  const sent = world.progress && typeof world.progress === 'object' ? (world.progress as { flags?: unknown }).flags : null;
  const road = sent && typeof sent === 'object' && !Array.isArray(sent) ? (sent as Record<string, boolean>) : {};
  // The points of the roads they have walked at home are theirs, though the host may not have walked them.
  const walked = vigilIds.filter((id) => !remaining(id, own.progress.flags).length).map((id) => ROAD_POINT + id);
  const { tree } = own.character;
  const merged = {
    ...own,
    character: { ...own.character, tree: { ...tree, bonusPoints: both(tree.bonusPoints, walked) } },
    progress: { ...own.progress, flags: { ...only(own.progress.flags, true), ...only(road, false) } },
  };
  return JSON.stringify(parseSave(JSON.stringify(merged)).save);
}

/** What a guest brings home from `played`: their own road as it was, and themself as they now are. */
export function bringHome(own: Save, played: Save): Save {
  return {
    ...own,
    updatedAt: played.updatedAt,
    character: played.character,
    progress: {
      ...own.progress,
      xp: played.progress.xp,
      chests: both(own.progress.chests, played.progress.chests),
      read: both(own.progress.read, played.progress.read),
      // Theirs are taken as they are, not added up: a tally of wins replaces the one before it.
      flags: { ...only(own.progress.flags, false), ...only(played.progress.flags, true) } as Save['progress']['flags'],
    },
  };
}

/**
 * Where a guest's game keeps itself. It opens on `raw` (from `visit`), and each write brings the wanderer home into the
 * stored journey, which is copied once, untouched, before the first. A stored journey that cannot be read is left alone.
 */
export function guestStore(home: SaveStore, raw: string): SaveStore {
  let copied = false;
  return {
    load: () => raw,
    backup: () => true,
    save(text) {
      const before = home.load();
      const { status } = parseSave(before);
      if (status === 'corrupted' || status === 'newer-version') return false;
      const played = parseSave(text);
      if (played.status !== 'ok') return false;
      if (!copied && before && !home.backup('joined', before)) return false;
      copied = true;
      const own = loadSave(home);
      if (own.pendingBackup) return false;
      return home.save(JSON.stringify(bringHome(own.save, played.save)));
    },
  };
}
