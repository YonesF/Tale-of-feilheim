import { BOUTS, COL_FLAGS } from '../data/colosseum.ts';
import type { Gift } from './favour.ts';

export interface Honours {
  wins: number;
  minimum: boolean;
  ruby: boolean;
  azure: boolean;
}

// Save v3 preserves named boolean flags. Keep one replaceable tally per stable
// champion kind, independent of XP (its ledger clears when the player levels).
const prefix = (bout: number) => 'honours.' + BOUTS[bout]!.kind + '.';
export function honours(flags: Readonly<Record<string, boolean>>, bout: number): Honours {
  const key = prefix(bout);
  const tally = Object.keys(flags).find(k => k.startsWith(key + 'wins.') && flags[k]);
  const count = tally ? Number(tally.slice((key + 'wins.').length)) : 0;
  const recorded = Number.isSafeInteger(count) && count > 0;
  const legacy = !!flags[COL_FLAGS.bout + bout] && !recorded;
  return {
    wins: recorded ? count : legacy ? 1 : 0,
    minimum: legacy || !!flags[key + 'minimum'],
    ruby: !!flags[key + 'flask'],
    azure: !!flags[key + 'hourglass'],
  };
}

/** The keeper sets the cleared flag before the win callback. Use the state at the gong. */
export function recordWin(flags: Record<string, boolean>, bout: number, first: boolean, gifts: readonly Gift[]) {
  const key = prefix(bout);
  const old = honours(flags, bout);
  const wins = first ? 0 : old.wins;
  if (wins) delete flags[key + 'wins.' + wins];
  if (!first && old.minimum) flags[key + 'minimum'] = true;
  flags[key + 'wins.' + (wins + 1)] = true;
  flags[COL_FLAGS.bout + bout] = true;
  for (const gift of gifts) if (gift.taken) flags[key + gift.kind] = true;
}

export const winLabel = (h: Honours) => h.wins + (h.minimum ? '+' : '') + (h.wins === 1 && !h.minimum ? ' victory' : ' victories');
