/**
 * Where the worlds are kept (T-176): a database of the browser's own, apart from the story's journeys. Every world has a
 * card for the list, its state and its ground; and beside them the same as it was at the last dawn, so that a write cut
 * short by a power cut costs a morning and never a world.
 */
export interface Card { readonly id: string; readonly name: string; readonly seedText: string; readonly mode: string; readonly day: number; readonly level: number; readonly folk: number; readonly played: number; readonly made: number; readonly saved: number; readonly bytes: number; readonly land: string; readonly v: number }
export interface Pack { readonly card: Card; readonly body: Uint8Array }
export interface Store {
  list(): Promise<Card[]>;
  read(id: string, copy?: 'now' | 'dawn'): Promise<Uint8Array | null>;
  write(pack: Pack, dawn: boolean): Promise<void>;
  drop(id: string): Promise<void>;
}
export const DB = 'feiliheim-hearthwild';
/** Keeps everything in memory: for tests, and when the browser allows no database (then the player is told). */
export function memoryStore(): Store {
  const cards = new Map<string, Card>();
  const now = new Map<string, Uint8Array>();
  const dawn = new Map<string, Uint8Array>();
  return {
    list: async () => [...cards.values()].sort((a, b) => b.saved - a.saved),
    read: async (id, copy = 'now') => (copy === 'now' ? now : dawn).get(id)?.slice() ?? null,
    write: async (p, isDawn) => { cards.set(p.card.id, p.card); now.set(p.card.id, p.body.slice()); if (isDawn || !dawn.has(p.card.id)) dawn.set(p.card.id, p.body.slice()); },
    drop: async (id) => { cards.delete(id); now.delete(id); dawn.delete(id); },
  };
}
export async function openStore(): Promise<Store> {
  const db = await new Promise<IDBDatabase>((ok, no) => {
    const q = indexedDB.open(DB, 1);
    q.onupgradeneeded = () => { for (const n of ['cards', 'now', 'dawn']) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n); };
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error ?? new Error('No database'));
    q.onblocked = () => no(new Error('The database is held by another window.'));
  });
  // Another window may bring a newer version: let go rather than stand in its way.
  db.onversionchange = () => db.close();
  const ask = <T>(names: string[], mode: IDBTransactionMode, work: (t: IDBTransaction) => IDBRequest<T> | null): Promise<T | undefined> => new Promise((ok, no) => {
    const t = db.transaction(names, mode);
    const r = work(t);
    t.oncomplete = () => ok(r?.result);
    t.onabort = t.onerror = () => no(t.error ?? new Error('Could not be written.'));
  });
  return {
    list: async () => ((await ask<Card[]>(['cards'], 'readonly', (t) => t.objectStore('cards').getAll() as IDBRequest<Card[]>)) ?? []).sort((a, b) => b.saved - a.saved),
    read: async (id, copy = 'now') => (await ask<Uint8Array>([copy], 'readonly', (t) => t.objectStore(copy).get(id) as IDBRequest<Uint8Array>)) ?? null,
    // One transaction: either all of it is written or none of it.
    write: async (p, dawn) => { await ask(['cards', 'now', 'dawn'], 'readwrite', (t) => { t.objectStore('cards').put(p.card, p.card.id); t.objectStore('now').put(p.body, p.card.id); if (dawn) t.objectStore('dawn').put(p.body, p.card.id); return null; }); },
    drop: async (id) => { await ask(['cards', 'now', 'dawn'], 'readwrite', (t) => { for (const n of ['cards', 'now', 'dawn']) t.objectStore(n).delete(id); return null; }); },
  };
}
