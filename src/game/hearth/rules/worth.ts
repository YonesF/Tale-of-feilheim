/**
 * What is worth making (T-177). Hundreds of things can be made here, and a list of hundreds tells nobody anything. This
 * picks the few that would change something today: what the next step needs, a better tool, a place to work that is still
 * missing, a bed, a better arm, a light. The long list is always one touch behind it.
 */
import { ITEMS, itemOf, type Item } from '../data/items.ts';
import { objOf, type StationId } from '../data/objects.ts';
import { RECIPES, type Recipe } from '../data/recipes.ts';
import type { Realm } from '../state.ts';
import { known } from './craft.ts';
import { wants } from './fire.ts';
import { power, type Eyes, type Step } from './next.ts';

export const WORTH = 8;
const PLACES: readonly string[] = ['workbench', 'cookfire', 'furnace', 'kiln', 'anvil', 'loom', 'alembic', 'tinker', 'jeweller', 'scriptorium', 'deepforge'];
export function worth(s: Realm, e: Eyes, near: ReadonlySet<StationId>, step: Step | null): Recipe[] {
  const out: Recipe[] = [];
  const can = (r: Recipe): boolean => known(s, r) && (near.has(r.at) || r.at === 'hand' || e.stands(r.at));
  const ready = (r: Recipe): boolean => r.needs.every(([id, n]) => e.have(id) >= n);
  const all = RECIPES.filter(can);
  const put = (id: string | undefined): void => {
    if (!id || out.some((r) => r.out === id)) return;
    const list = all.filter((r) => r.out === id);
    const r = list.find(ready) ?? list[0];
    if (r) out.push(r);
  };
  const best = (ok: (it: Item) => boolean, by: (it: Item) => number): string | undefined => {
    let id: string | undefined;
    let most = -Infinity;
    for (const r of all) { const it = itemOf(r.out); if (!ok(it)) continue; const n = by(it) + (ready(r) ? 0.5 : 0); if (n > most) { most = n; id = it.id; } }
    return id;
  };
  for (const id of s.wish) put(id);
  if (step?.do === 'make' || step?.do === 'take' || step?.do === 'wait') { put(step.id); if (step.why) put(step.why); }
  for (const q of wants(s)) if (e.have(q.id) < q.want - q.given) put(q.id);
  for (const k of ['pick', 'axe'] as const) { const now = power(e, k); put(best((it) => !it.tool?.does && (it.tool?.[k] ?? -1) > now, (it) => it.tool![k]!)); }
  // Two places at a time: the next one shows itself when one of them stands.
  let n = 0;
  for (const id of PLACES) if (n < 2 && !e.stands(id) && all.some((r) => r.out === id)) { put(id); n++; }
  if (!s.done.includes('room')) put('cottage');
  if (!e.stands('bed')) put('timber-bed');
  if (s.hearth.level >= 3 && !e.stands('counter')) put('market');
  if (!e.stands('store')) put('timber-chest');
  const arm = s.me.worn.weapon ? itemOf(s.me.worn.weapon) : null;
  put(best((it) => !!it.arms && it.tier > (arm?.tier ?? -1), (it) => it.tier + (it.arms!.kind === (arm?.arms?.kind ?? 'sword') ? 0.4 : 0)));
  for (const k of ['cuirass', 'helm', 'greaves'] as const) { const was = s.me.worn[k] ? itemOf(s.me.worn[k]!).guard ?? 0 : 0; put(best((it) => it.slot === k && (it.guard ?? 0) > was, (it) => (it.guard ?? 0) * 100)); }
  if (e.have('timber-torch') < 5) put('timber-torch');
  put(best((it) => it.kind === 'food' && e.have(it.id) < 2 && all.some((r) => r.out === it.id && ready(r)), (it) => it.tier));
  for (const id of s.favourites) put(id);
  return out.slice(0, WORTH);
}
/** One thing at a time that one sets down: made and put into the hand in one go. */
export const setDown = (id: string): boolean => { const it = ITEMS.get(id); return !!it && (!!it.kit || (!!it.object && objOf(it.object).cat !== 'wild')); };
