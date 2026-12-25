/**
 * The way into the Hearthwild (T-176). src/main.ts loads this only when somebody chooses it from the title, so the rest of
 * the game never carries it. The wanderer's look is handed in and only read; nothing here knows where the journey is kept.
 */
import hearthCss from './hearth.css?inline';
import { loadImage } from '../engine/core.ts';
import { injectGameStyles } from '../index.ts';
import { HERO_LOOK } from '../../generated/hero-look.ts';
import type { HeroLook } from '../data/looks.ts';
import { wantMusic } from '../../scripts/music/player.ts';
import { wantAmbient } from '../../scripts/sound.ts';
import { SIZE } from './data/lands.ts';
import { setCurios } from './game.ts';
import { ITEMS } from './data/items.ts';
import { GEN_VERSION, makeLand } from './gen/land.ts';
import { seedOf } from './gen/noise.ts';
import { HearthGame } from './game.ts';
import { loadArt } from './render/art.ts';
import { freshGuest, freshRealm, seat, type Realm } from './state.ts';
import { mendGuest, obj, unpack } from './save.ts';
import { toBytes } from './net/company.ts';
import type { Mode, PlayerInfo, Room, Welcome } from '../net/room.ts';
import { DB, memoryStore, openStore, type Store } from './store.ts';
import { paintSigns } from './ui/signs.ts';
import { Worlds, type NewWorld } from './ui/worlds.ts';
import type { World } from './world.ts';
import { esc } from '../systems/widgets.ts';

export interface OpenOptions {
  readonly look: HeroLook;
  onExit(): void;
  readonly onQuit?: () => void;
  /** Where friends can be invited (T-180): who one is to them, and what opens a room. `share`: at once, with whichever world is chosen. */
  readonly company?: { readonly me: PlayerInfo; readonly share: boolean; open(mode: Mode, me: PlayerInfo): Promise<Room> };
  /** A friend's world, and the way into it. */
  readonly join?: { readonly room: Room; readonly world: Welcome };
}
const breath = (): Promise<void> => new Promise((ok) => { let done = false; const go = () => { if (!done) { done = true; ok(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 60); });

export async function openHearth(stage: HTMLElement, o: OpenOptions): Promise<() => void> {
  injectGameStyles();
  if (!document.getElementById('hearth-css')) { const el = document.createElement('style'); el.id = 'hearth-css'; el.textContent = hearthCss; document.head.append(el); }
  paintSigns();
  setCurios([...ITEMS.values()].filter((it) => it.kind === 'curio').map((it) => it.id));
  let keeps = true;
  const [art, heroSheet, store] = await Promise.all([
    loadArt(() => undefined), loadImage(HERO_LOOK.url),
    openStore().catch((err: unknown): Store => { console.warn('The Hearthwild keeps its worlds in memory only.', err); keeps = false; return memoryStore(); }),
  ]);
  let worlds: Worlds | null = null;
  let game: HearthGame | null = null;
  let gone = false;
  const list = (say?: string): void => {
    wantMusic('menu');
    wantAmbient(false);
    worlds = new Worlds(stage, { store, keeps, art, ...(say ? { say } : {}), open: (w, s) => void play(w, s, false), make: (q) => void make(q), back: () => { stop(); o.onExit(); } });
  };
  /** One window at a time keeps a world: two would write over each other. Where locks are unknown it simply opens. */
  let release: (() => void) | null = null;
  const hold = (id: string): Promise<boolean> => new Promise((yes) => {
    if (!navigator.locks) { yes(true); return; }
    void navigator.locks.request(`${DB}:${id}`, { ifAvailable: true }, (lock) => {
      if (!lock) { yes(false); return undefined; }
      yes(true);
      return new Promise<void>((done) => { release = done; });
    }).catch(() => yes(true));
  });
  const play = async (w: World, s: Realm, fresh: boolean): Promise<void> => {
    if (!(await hold(s.id))) { worlds?.destroy(); worlds = null; list(`${s.name} is open in another window. Close it there first.`); return; }
    if (gone) { release?.(); return; }
    worlds?.destroy();
    worlds = null;
    game = new HearthGame(stage, { store, w, s, art, heroSheet, look: o.look, fresh, onExit: (why) => { game = null; release?.(); release = null; list(why); }, ...(o.onQuit ? { onQuit: o.onQuit } : {}), ...(o.company ? { invite: () => o.company!.open('hearth', o.company!.me) } : {}) });
    game.start();
    if (import.meta.env.DEV) (window as unknown as { __hearth?: HearthGame }).__hearth = game;
    if (sharing) { sharing = false; void game.invite(); }
  };
  let sharing = o.company?.share === true;
  /** Into a friend's world: a copy of it to look at and work in, while the truth of it stays with them (net/company.ts). */
  const visit = ({ room, world }: NonNullable<OpenOptions['join']>): void => {
    try {
      const { w, s } = unpack(toBytes(String(obj(world.world).pack ?? '')));
      const kept = obj(world.world).me;
      seat(s, kept ? mendGuest(kept, w, s) : freshGuest(room.players.get(room.slot)?.name ?? '', s.day, s.path));
      const whose = room.players.get(0)?.name ?? 'your friend';
      const q = new HearthGame(stage, { store, w, s, art, heroSheet, look: o.look, fresh: false, onExit: (why) => { game = null; list(why ?? `You have left the world of ${whose}. What you carried waits for you there.`); }, ...(o.onQuit ? { onQuit: o.onQuit } : {}) });
      game = q;
      // By the fire, and nobody inside anybody else.
      if (!s.me.x && !s.me.y) { q.goHome(true); q.jump(Math.floor(q.me.cx / 16) + [0, 2, -2, 4][room.slot]!, Math.floor((q.me.foot - 2) / 16), true); }
      if (room.over) { q.parted(); return; }
      q.share(room);
      q.unstick();
      q.start();
      if (import.meta.env.DEV) (window as unknown as { __hearth?: HearthGame }).__hearth = q;
    } catch (err) {
      console.error(err);
      room.close();
      game?.destroy();
      game = null;
      list('That world could not be opened here. You may have different versions of the game.');
    }
  };
  const make = async (q: NewWorld): Promise<void> => {
    worlds?.destroy();
    worlds = null;
    const wait = document.createElement('div');
    wait.className = 'hw-making';
    wait.innerHTML = `<div><p class="kicker">Remembering</p><h2>${esc(q.name)}</h2><span class="hw-making-bar"><i></i></span><p class="hw-making-say" aria-live="polite"></p></div>`;
    stage.append(wait);
    try {
      const seed = seedOf(q.seedText);
      const maker = makeLand(seed, SIZE.cols, SIZE.rows);
      let w: World | null = null;
      while (!w) {
        const step = maker.next();
        if (step.done) { w = step.value; break; }
        wait.querySelector<HTMLElement>('.hw-making-say')!.textContent = `${step.value.says}…`;
        wait.querySelector<HTMLElement>('.hw-making-bar i')!.style.width = `${Math.round(step.value.share * 100)}%`;
        await breath();
        if (gone) return;
      }
      const s = freshRealm(`w${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, q.name, seed, q.seedText, q.mode, Date.now(), GEN_VERSION);
      await play(w, s, true);
      await (game as HearthGame | null)?.save();
    } catch (err) {
      console.error(err);
      if (!gone && !game) list('That land would not come back. Try another seed.');
    } finally { wait.remove(); }
  };
  const stop = (): void => { gone = true; worlds?.destroy(); worlds = null; game?.destroy(); game = null; release?.(); release = null; };
  if (o.join) visit(o.join); else list(sharing ? 'Choose the world your friends shall come to.' : undefined);
  return stop;
}
