/**
 * The realms' scenery painted side by side (T-170): every large picture is a task of its own, handed out over a few
 * worker threads so the art build does not wait for one wall after another. Each task depends on nothing but its name, so
 * the pictures are the same however many hands there are.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Pixmap } from '../../lib/pixmap.ts';
import { hillAt, SCENE_H, SCENE_W } from '../scenes.ts';
import { airSheet } from './air.ts';
import { cryptDeep, cryptMural } from './crypt.ts';
import { foreground, graveyard } from './grove.ts';
import { houses } from './houses.ts';
import { massPart } from './mass.ts';
import { mouths } from './mouths.ts';
import { smallProps, type Prop } from './props.ts';
import { town, TOWNS } from './towns.ts';
import { ARCADES } from './vigils.ts';
import { hallDoor, RELIQUARY } from './reliquary.ts';
import { DELVE_WALLS } from './delves.ts';
import { sunProps } from './sun.ts';
import { CITIES } from './cities.ts';
import { lifeProps } from './life.ts';
import { starWorks } from './orrery.ts';
import { paintShop, SHOPS } from './shops.ts';
import { fenOuter } from './fen.ts';
import { landProps, LANDS, verge } from './lands.ts';
import { HOUSE_WALLS, PLATES } from './walls.ts';

type Painted = Array<Prop & { extra?: unknown }>;
const MASS_PARTS = 6;
const one = (name: string, img: Pixmap): Painted => [{ name, img }];
/** Name, rough cost, and how it is painted. The cost only decides who paints what. */
const TASKS: ReadonlyArray<readonly [string, number, () => Painted]> = [
  ['crypt', 26, () => { const { img, ...extra } = cryptMural(); return [{ name: 'crypt', img, extra }]; }],
  ['deep', 7, () => one('deep', cryptDeep())],
  ['air', 2, () => one('air', airSheet())],
  ['hill', 9, () => one('hill', graveyard(SCENE_W, SCENE_H, hillAt()))],
  ['houses', 7, houses],
  ...TOWNS.map((id) => [`town.${id}`, 3, () => town(id)] as const),
  ...SHOPS.map((id) => [`shop.${id}`, 2, () => { const { img, flames } = paintShop(id); return [{ name: id, img, extra: flames }]; }] as const),
  ['sun', 6, sunProps],
  ['star', 2, starWorks],
  ['life', 2, lifeProps],
  ['cities', 4, () => Object.entries(CITIES).map(([name, paint]) => ({ name, img: paint() }))],
  ['fen', 2, () => one('fen', fenOuter())],
  ...[...LANDS].map((id) => [`land.${id}`, 1, () => [{ name: `verge.${id}`, img: verge(id) }, ...landProps(id)]] as const),
  ['props', 9, () => [...smallProps(), ...mouths(), hallDoor(), { name: 'fore.yard', img: foreground() }]],
  ...Array.from({ length: MASS_PARTS }, (_, i) => [`mass.${i}`, 8, () => one(`mass.${i}`, massPart(i, MASS_PARTS))] as const),
  ...Object.entries({ ...DELVE_WALLS, ...PLATES }).map(([id, paint]) => [`plate.${id}`, id === 'cave' ? 12 : 5, () => one(id, paint())] as const),
  ...Object.entries({ ...HOUSE_WALLS, ...RELIQUARY, ...ARCADES }).map(([id, paint]) => [`house.${id}`, 2, () => one(id, paint())] as const),
];
interface Sent { task: string; name: string; w: number; h: number; data: Uint8Array; ax?: number; ay?: number; extra?: unknown }

if (!isMainThread && Array.isArray(workerData?.scenery)) {
  const out: Sent[] = [];
  for (const id of workerData.scenery as string[]) for (const p of TASKS.find(([n]) => n === id)![2]()) out.push({ task: id, name: p.name, w: p.img.w, h: p.img.h, data: p.img.data, ax: p.ax, ay: p.ay, extra: p.extra });
  parentPort!.postMessage(out);
}

/** Starts the painting; the pictures come by task. */
export async function paintScenery(hands = Math.max(1, Math.min(6, availableParallelism() - 1))): Promise<(task: string) => Painted> {
  const shares = Array.from({ length: hands }, () => ({ cost: 0, ids: [] as string[] }));
  for (const [id, cost] of [...TASKS].sort((a, b) => b[1] - a[1])) { const s = shares.reduce((a, b) => (b.cost < a.cost ? b : a)); s.cost += cost; s.ids.push(id); }
  const parts = await Promise.all(shares.filter((s) => s.ids.length).map((s) => new Promise<Sent[]>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { scenery: s.ids } });
    w.once('message', done);
    w.once('error', fail);
  })));
  const by = new Map<string, Painted>();
  for (const s of parts.flat()) {
    const img = new Pixmap(s.w, s.h);
    img.data = s.data;
    const list = by.get(s.task) ?? [];
    list.push({ name: s.name, img, ax: s.ax, ay: s.ay, extra: s.extra });
    by.set(s.task, list);
  }
  return (task) => { const p = by.get(task); if (!p) throw new Error(`no scenery painted for ${task}`); return p; };
}
export const scenerySheets = { masses: Array.from({ length: MASS_PARTS }, (_, i) => `mass.${i}`), walls: TASKS.filter(([n]) => /^(plate|house)\./.test(n)).map(([n]) => n) } as const;
