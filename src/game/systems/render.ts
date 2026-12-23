/**
 * World renderer (T-028, D-032): owns the tile and back-wall caches (in chunks since T-054), the four
 * backdrops, entity drawing, crypt darkness, glows and screen overlays behind
 * a narrow, Node-safe interface.
 * No browser globals at import time; no runtime imports from Aurelheim or
 * world/areas.ts; offscreen canvases are created via host.createCanvas().
 */
import { drawKeeper } from '../world/keeper-art.ts';
import { hallDoor, makeHall } from '../world/champion-art.ts';
import { drawRoom, drawShop } from '../world/room-art.ts';
import { Firelight, flutter, footShadow } from '../world/firelight.ts';
import { drawHaven } from '../world/haven-art.ts';
import { isHaven } from '../world/havens.ts';
import { drawSkillCast } from '../world/cast-art.ts';
import { FRAMES } from '../../generated/atlas.ts';
import { DIG_ART } from '../../generated/dig.ts';
import { BLADE } from '../data/player.ts';
import { LEVELUP_FX } from '../data/xp.ts';
import type { Particles, Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import type { Feel } from '../engine/feel.ts';
import type { Lighting } from '../engine/light.ts';
import { Singer } from '../combat/vesper.ts';
import { isVigil } from '../data/vigils.ts';
import { drawSeal, drawVigil } from '../world/vigil-art.ts';
import { CryptFoe } from '../combat/crypt-foes.ts';
import type { CryptSheets } from '../world/crypt-art.ts';
import { drawCast, drawFen, drawRushes } from '../world/fen-art.ts';
import { drawStarFront, drawStarSky, drawStarStone, drawStarWorks, lightStars, type StarScene, type StarSheets } from '../world/star-art.ts';
import type { Skyworks } from './skyworks.ts';
import type { Foe } from '../combat/foes.ts';
import type { Light } from '../combat/types.ts';
import { backdropTint, drawRoadBackdrop } from '../world/road-backdrop.ts';
import { drawVerge } from '../world/verge-art.ts';
import { drawFarCap, drawFarProp } from '../world/far-art.ts';
import { drawDelve, drawDelveDoor, stain } from '../world/delve-art.ts';
import { isDelve } from '../data/delves.ts';
import { landOf } from '../data/waystones.ts';
import { drawWaystone } from '../world/waystone-art.ts';
import { drawFall } from '../world/falls.ts';
import { plateLights, ambience, beams, drawAir, drawCryptDeep, drawCryptWall, drawHouseWall, drawPlate, drawRuinWall, drawWicks, hasWall, layMass, lays, sheen, wicks, type ScenerySheets } from '../world/scenery.ts';
import { drawDrips, drawFalling, drawFloorMist, drawGrass, drawHung } from '../world/life.ts';
import { sheetOf, sunFixture, drawFixture, drawForeground, picture, fixture, takeTurns } from '../world/fixtures.ts';
import { drawEntrance } from '../world/entrances.ts';
import { drawGifts } from '../world/gifts.ts';
import { drawTomatoes, type Volley } from '../world/tomatoes.ts';
import type { Gallery } from '../world/gallery.ts';
import { drawColosseum, drawColosseumProp } from '../world/colosseum-art.ts';
import { Wretch } from '../combat/wretches.ts';
import type { AreaDef, EntityDef } from '../world/types.ts';
import { roadHorizonY } from './camera.ts';
import type { PlayerController } from './player.ts';
import type { PlayerCombat } from './combat.ts';
import type { Loot } from './pickups.ts';
import type { Traps } from './traps.ts';
import type { BossArena } from './arena.ts';
import type { AreaGrid } from './area.ts';
import type { ClassSkills } from './skills.ts';
import { STATIONS, edgeMask } from './dig.ts';
import { iconFrame } from './bag-ui.ts';
import { BAND_ROWS, CHUNK, CHUNK_AHEAD, CHUNK_KEEP, ChunkStore, chunkCols, chunkRows, chunkTiles, forEachChunkIn } from './chunks.ts';
import type {
  AuBark,
  AuBarricade,
  AuBeam,
  AuProjectile,
  AuRuneZone,
  AuSlashArc,
  AuTimedGate,
  AurelheimBundle,
  DefeatSequence,
  KingAldric,
} from '../aurelheim/index.ts';

/** The dig site's tiles and their art (T-055, T-059, T-063): a frame by the tile's variant (0–2). Every one reads only
 * its own tile and the four beside it (for edges), so a re-paint after an edit stays exact (TD-040). */
const DIG_TILE: Readonly<Record<string, (v: number) => string>> = {
  d: (v) => `soil-${v}`,
  r: (v) => `rock-${v}`,
  o: (v) => `roots-${v % 2}`,
  k: (v) => `bone-${v % 2}`,
  u: (v) => `copper-${v % 2}`,
  i: (v) => `iron-${v % 2}`,
  v: (v) => `silver-${v % 2}`,
  e: (v) => `ember-${v % 2}`,
  h: () => 'block-timber',
  s: () => 'bricks-stone',
  j: () => 'bricks-bone',
  c: () => 'bricks-copper',
  x: () => 'bricks-iron',
  y: () => 'bricks-silver',
  z: () => 'bricks-ember',
  n: () => '',
  f: () => '',
  a: () => '',
  q: (v) => `twig-${v % 2}`,
  b: (v) => `pebble-${v % 2}`,
};

/** The item a station tile shows. */
const STATION_ITEM: Readonly<Record<string, string>> = { n: 'timber-station', f: 'stone-station', a: 'copper-station' };

export interface Images {
  atlas: HTMLImageElement;
  vesper: HTMLImageElement;
  fenFx: HTMLImageElement;
  castFx: HTMLImageElement;
  riteFx: HTMLImageElement;
  /** Hollow Crypt's expanded foe & PixelFX sheets (world/crypt-art.ts). */
  crypt?: CryptSheets;
  /** The realms' ground, masonry and great walls (T-170). Left out in tests of the older tiles, which then draw. */
  scenery?: ScenerySheets;
  /** Stjernheim's own sheets (world/star-art.ts). */
  stars?: StarSheets;
  sky: HTMLImageElement;
  far: HTMLImageElement;
  lights: HTMLImageElement;
  mid: HTMLImageElement;
  fog: HTMLImageElement;
  /** The gamepad's Y button, shown over what is in reach when a gamepad was used last (T-010). */
  padPrompt: HTMLImageElement;
  /** The dig site's tiles, items and the town's well (T-055), a sheet of its own. */
  dig?: HTMLImageElement;
  /** Every item's icon (T-065), in catalogue order. */
  items?: HTMLImageElement;
}

/** Structural entity shape read by rendering (Game's Ent satisfies this directly). */
export interface RenderEntity extends EntityDef {
  w: number;
  h: number;
  phase: number;
  opened: boolean;
  read: boolean;
  openT: number;
  done: boolean;
  lit: boolean;
}

export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement;

/** The cached tile layers: the tiles in front of the back entities, and the crypt's back wall. */
export type ChunkLayer = 'fore' | 'back';

/** Shared engine and system instances owned by Game and read directly by WorldRenderer. */
export interface WorldRendererDeps {
  readonly r: Renderer;
  readonly lighting: Lighting;
  readonly fx: Particles;
  readonly feel: Feel;
  readonly body: Body;
  readonly pc: PlayerController;
  readonly combat: PlayerCombat;
  readonly loot: Loot;
  readonly traps: Traps;
  readonly bossArena: BossArena;
  readonly grid: AreaGrid;
  /** The class skill's effects (T-048). Left out, none are drawn. */
  readonly skills?: ClassSkills;
  /** Stjernheim's shards, wells, lenses and trials, which it draws itself. */
  readonly skyworks?: Skyworks;
  readonly img: Images;
  readonly tileSize: number;
}

/** Live read-only state getters and canvas factory provided by Game (stubbed in Node tests). */
export interface WorldRendererHost {
  readonly lamps?:number;
  readonly area: AreaDef | undefined;
  readonly ents: readonly RenderEntity[];
  readonly foes: readonly Foe[];
  readonly time: number;
  readonly reduced: boolean;
  readonly near: RenderEntity | null;
  /** Draws the hand's work over the world (T-055): dropped items, the cursor, a breaking tile's cracks. */
  drawDig?(camX: number, camY: number, t: number): void;
  /** The Colosseum (T-146): the ring being fought in, how wild the crowd is, and the bout on the sand (null: none). */
  ring?: number;
  gallery?: Gallery;
  volley?: Volley | null;
  bout?: number | null;
  /** The other players of the online test and the light each carries (T-143). */
  /** What a boss's art has left on the wanderer (T-151). */
  drawAils?(camX: number, camY: number): void;
  drawOthers?(camX: number, camY: number): void;
  /** What goes over the wanderer but under the light and fog: the parts of the bosses' banes drawn in front (T-165). */
  drawFront?(camX: number, camY: number): void;
  otherLights?(lights: Array<[number, number, number, number]>): void;
  readonly uiBusy: boolean;
  readonly isTouch: boolean;
  /** A gamepad was used last: the prompt shows its Y button (D-035). */
  readonly usingPad: boolean;
  readonly cam: { readonly x: number; readonly y: number };
  readonly prev: { readonly x: number; readonly y: number; readonly cam: number; readonly camY?: number };
  readonly camFollows: boolean;
  readonly portalAppearT: number;
  readonly au: AurelheimBundle | null;
  readonly auBarricades: readonly AuBarricade[];
  readonly auTimedGate: AuTimedGate | null;
  readonly auProjectiles: readonly AuProjectile[];
  readonly auBeams: readonly AuBeam[];
  readonly auRunes: readonly AuRuneZone[];
  readonly auSlashes: readonly AuSlashArc[];
  readonly auBarks: readonly AuBark[];
  readonly aldric: KingAldric | null;
  readonly defeatSeq: DefeatSequence | null;
  readonly overwhelmFlash: number;
  readonly fade: { readonly a: number };
  readonly fadeColor: string;
  readonly echoText: string;
  readonly echoAlpha: number;
  /** Seconds since the last level-up while its effect plays (T-075), else null; left out in tests that need none. */
  readonly levelUpT?: number | null;
  createCanvas: CanvasFactory;
}

const SKY_TOP = '#0a0b11';
/** Decor whose extra frames are an animation rather than variants. */
const ANIMATED = new Set(['prop.mushroom', 'prop.runestone', 'prop.candles', 'prop.tablet']);
/** Places with dark shapes nearest the eye along the foot of the view (T-170). */
const FOREGROUND = new Set(['kingdom']);
/** How much of the crypt's darkness lifts along the edges you can stand on. */
const RIM = 0.55;
/** Open land (T-072): rows under the ground's top that stay fully lit, then rows over which the sky's light fades. */
const SKY_LIT_ROWS = 2;
const SKY_FADE_ROWS = 6;
/**
 * The "Wake up." echo's font: the game's pixel font (`--font-pixel`, src/styles/tokens.css). Its 114% size-adjust
 * (src/styles/fonts.css) makes 14px its 16px design size, the size it draws sharpest at (T-018).
 */
export const ECHO_FONT = '14px "Pixel Operator", ui-monospace, monospace';

/** Cheap integer hash so tile variants do not repeat in visible stripes. */
export function tileHash(c: number, r: number): number {
  let h = Math.imul(c, 374761393) + Math.imul(r, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Resolves an entity's atlas frame key for a given animation frame index. */
export function frameKey(
  e: Pick<EntityDef, 'kind' | 'sprite'>,
  frame: number,
  hasFrame: (key: string) => boolean,
): string {
  switch (e.kind) {
    case 'bonfire':
      return `fire.${frame % 8}`;
    case 'torch':
      return `torch.${frame % 4}`;
    case 'lamp':
      return 'prop.lamppost.0';
    case 'chest':
      return e.sprite ? `${e.sprite}.${frame}` : `chest.${frame}`;
    case 'portal':
      return `prop.portal.${frame % 4}`;
    case 'facade':
      return e.sprite!;
    default: {
      if (!e.sprite) return '';
      const k = `${e.sprite}.${frame}`;
      return hasFrame(k) ? k : `${e.sprite}.0`;
    }
  }
}

export class WorldRenderer {
  readonly r: Renderer;
  readonly lighting: Lighting;
  readonly fx: Particles;
  readonly feel: Feel;
  readonly body: Body;
  readonly pc: PlayerController;
  readonly combat: PlayerCombat;
  readonly loot: Loot;
  readonly traps: Traps;
  readonly bossArena: BossArena;
  readonly grid: AreaGrid;
  readonly skills: ClassSkills | undefined;
  readonly skyworks: Skyworks | undefined;
  readonly img: Images;
  readonly tileSize: number;
  readonly host: WorldRendererHost;

  /** The tiles, painted in chunks of 32 × 32 tiles as they near the view (T-054). */
  readonly tileChunks = new ChunkStore<HTMLCanvasElement>();
  /** The crypt's back wall, in chunks like the tiles. */
  readonly backChunks = new ChunkStore<HTMLCanvasElement>();
  /** The area the chunks were readied for: nothing is drawn from them in any other. */
  private chunkArea: AreaDef | null = null;
  /**
   * The chunk being painted ahead of the view a band of rows at a time (T-071, TD-043): a chunk full of ground cost up
   * to 40 ms in one frame at 4× CPU; spread over frames it costs a few each. It joins its store only when whole.
   */
  private pending: { layer: ChunkLayer; cx: number; cy: number; canvas: HTMLCanvasElement; row: number } | null = null;
  /**
   * The camera the last frame was drawn with (whole px, without the shake), or null before the first: the mouse finds
   * its tile through what is on screen, not the camera the step moved on to (D-056).
   */
  drawnCam: { x: number; y: number } | null = null;
  private ceilGrad: CanvasGradient | null = null;
  private ceilGradY = Number.NaN;
  private vignette: HTMLCanvasElement | null = null;
  private hurtVignette: HTMLCanvasElement | null = null;
  private lights: Light[] = [];
  private readonly hasFrame = (k: string): boolean => this.r.has(k);

  constructor(deps: WorldRendererDeps, host: WorldRendererHost) {
    this.r = deps.r;
    this.lighting = deps.lighting;
    this.fx = deps.fx;
    this.feel = deps.feel;
    this.body = deps.body;
    this.pc = deps.pc;
    this.combat = deps.combat;
    this.loot = deps.loot;
    this.traps = deps.traps;
    this.bossArena = deps.bossArena;
    this.grid = deps.grid;
    this.skills = deps.skills;
    this.skyworks = deps.skyworks;
    this.img = deps.img;
    this.tileSize = deps.tileSize;
    this.host = host;
  }

  /** Releases cached area canvases on teardown. */
  dropCaches(): void {
    this.chunkArea = null;
    this.pending = null;
    this.tileChunks.reset(0, 0);
    this.backChunks.reset(0, 0);
  }

  /** Drops the cached interior ceiling gradient on area entry. */
  dropCeilingGradient(): void {
    this.ceilGrad = null;
  }

  /** Drops both cached vignettes on viewport resize so they rebuild at the new view size. */
  dropVignettes(): void {
    this.vignette = null;
    this.hurtVignette = null;
  }

  private readonly firelight = new Firelight();
  private hall?: ReturnType<typeof makeHall>;
  /** Which cut each prop of this area wears (T-170). */
  private turns: WeakMap<object, number> = new WeakMap();

  /** Readies the tile caches for the area just entered: its chunks are painted as they near the view (T-054). */
  buildCaches(): void {
    const a = this.host.area;
    if (!a) return;
    this.hall = a.id === 'champions' ? makeHall(this.grid.save.progress.flags, this.img.scenery) : undefined;
    this.turns = this.img.scenery ? takeTurns(this.host.ents) : new WeakMap();
    this.chunkArea = a;
    this.pending = null;
    this.tileChunks.reset(a.cols, a.rows);
    this.backChunks.reset(a.cols, a.rows);
  }

  /**
   * Marks stale, in both layers, every chunk holding a tile of columns [c0, c1) and rows [r0, r1): each is painted
   * again before it is next drawn. An edit's caller passes every tile whose look it may change (T-055).
   */
  invalidateTiles(c0: number, r0: number, c1: number, r1: number): void {
    // A half-painted chunk may hold the old tiles: start it again.
    this.pending = null;
    this.tileChunks.invalidate(c0, r0, c1, r1);
    this.backChunks.invalidate(c0, r0, c1, r1);
  }

  /**
   * Paints again, in place, the tiles of columns [c0, c1) and rows [r0, r1) in every chunk that is painted and up to
   * date, clipped to those tiles, in both layers (T-055, TD-040): an edit costs the few tiles it changed, not a whole
   * chunk. Chunks not painted yet, or already stale, are painted whole when next drawn, as before. The caller passes
   * every tile whose look the edit may change.
   */
  repaintTiles(c0: number, r0: number, c1: number, r1: number): void {
    const a = this.host.area;
    if (!a) return;
    const T = this.tileSize;
    this.pending = null;
    forEachChunkIn(c0 * T, r0 * T, (c1 - c0) * T, (r1 - r0) * T, a.cols, a.rows, T, (cx, cy) => {
      const ch = chunkTiles(cx, cy, a.cols, a.rows);
      const x0 = Math.max(c0, ch.c0);
      const y0 = Math.max(r0, ch.r0);
      const x1 = Math.min(c1, ch.c1);
      const y1 = Math.min(r1, ch.r1);
      for (const [layer, store] of [['fore', this.tileChunks], ['back', this.backChunks]] as const) {
        const canvas = store.fresh(cx, cy);
        if (!canvas) continue;
        const g = canvas.getContext('2d')!;
        g.save();
        g.imageSmoothingEnabled = false;
        // Absolute, not translate(): the chunk's context still holds the offset it was painted with.
        g.setTransform(1, 0, 0, 1, -ch.c0 * T, -ch.r0 * T);
        g.beginPath();
        g.rect(x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T);
        g.clip();
        g.clearRect(x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T);
        this.paintTiles(g, layer, x0, y0, x1, y1);
        g.restore();
      }
    });
  }

  /**
   * Paints a whole layer of the area into one canvas (for checks and tools; small areas only): in one pass, or
   * (`fromChunks`) chunk by chunk, each painted on its own and drawn into place, or (`'bands'`, T-071) chunk by chunk
   * a band of rows at a time, as chunks ahead of the view are painted. All give the same pixels.
   * The back wall exists only in the crypt; elsewhere there is nothing to paint.
   */
  paintWhole(layer: ChunkLayer, fromChunks: boolean | 'bands' = false): HTMLCanvasElement | null {
    const a = this.host.area;
    if (!a || (layer === 'back' && a.theme !== 'crypt')) return null;
    const T = this.tileSize;
    const c = this.host.createCanvas(a.cols * T, a.rows * T);
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    if (!fromChunks) {
      this.paintTiles(g, layer, 0, 0, a.cols, a.rows);
      return c;
    }
    for (let cy = 0; cy < chunkRows(a.rows); cy++) {
      for (let cx = 0; cx < chunkCols(a.cols); cx++) g.drawImage(this.paintChunk(layer, cx, cy, fromChunks === 'bands'), cx * CHUNK * T, cy * CHUNK * T);
    }
    return c;
  }

  /**
   * Paints chunk (cx, cy) of a layer into a canvas of its own, cut to the area: whole, or (`bands`, T-071) a band of
   * BAND_ROWS rows at a time, each clipped to its rows, which gives the same pixels (measure's joined-chunks check).
   */
  private paintChunk(layer: ChunkLayer, cx: number, cy: number, bands = false): HTMLCanvasElement {
    const a = this.host.area!;
    const T = this.tileSize;
    const { c0, r0, c1, r1 } = chunkTiles(cx, cy, a.cols, a.rows);
    const c = this.host.createCanvas((c1 - c0) * T, (r1 - r0) * T);
    if (bands) {
      for (let row = r0; row < r1; row += BAND_ROWS) this.paintBand(layer, cx, cy, c, row);
      return c;
    }
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    // Painted in the area's own coordinates; the canvas keeps only the chunk.
    g.translate(-c0 * T, -r0 * T);
    this.paintTiles(g, layer, c0, r0, c1, r1);
    return c;
  }

  /** Paints rows [row, row + BAND_ROWS) of chunk (cx, cy) into its canvas, clipped to those rows (T-071). */
  private paintBand(layer: ChunkLayer, cx: number, cy: number, canvas: HTMLCanvasElement, row: number): void {
    const a = this.host.area!;
    const T = this.tileSize;
    const { c0, r0, c1, r1 } = chunkTiles(cx, cy, a.cols, a.rows);
    const end = Math.min(r1, row + BAND_ROWS);
    const g = canvas.getContext('2d')!;
    g.save();
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, -c0 * T, -r0 * T);
    g.beginPath();
    g.rect(c0 * T, row * T, (c1 - c0) * T, (end - row) * T);
    g.clip();
    this.paintTiles(g, layer, c0, row, c1, end);
    g.restore();
  }

  /** The pending chunk (T-071) if it is (layer, cx, cy), painted to the end now: it is needed this frame. */
  private finishPending(layer: ChunkLayer, cx: number, cy: number): HTMLCanvasElement | null {
    const p = this.pending;
    if (!p || p.layer !== layer || p.cx !== cx || p.cy !== cy) return null;
    const { r1 } = chunkTiles(cx, cy, this.host.area!.cols, this.host.area!.rows);
    for (; p.row < r1; p.row += BAND_ROWS) this.paintBand(layer, cx, cy, p.canvas, p.row);
    this.pending = null;
    return p.canvas;
  }

  /**
   * Paints the tiles of columns [c0, c1) and rows [r0, r1) onto `g`, in area coordinates, with everything that
   * reaches into them from around: tufts from the row below, drips from the row above, Aurelheim's ledge posts and
   * depth shading, and the crypt's pillars and cobwebs. Each tile is drawn as if the whole area were painted at
   * once, in the same order, so the chunks of a layer fit together without a seam (T-054).
   */
  private paintTiles(g: CanvasRenderingContext2D, layer: ChunkLayer, c0: number, r0: number, c1: number, r1: number): void {
    const a = this.host.area!;
    const T = this.tileSize;
    const W = a.cols * T;
    const au = this.host.au;
    const isAu = a.theme === 'aurelheim' && Boolean(au);
    const atlas = isAu ? au!.images.atlas : this.img.atlas;
    const frameMap = isAu ? au!.frames : FRAMES;
    const put = (g: CanvasRenderingContext2D, key: string, x: number, y: number, alpha = 1) => {
      const f = frameMap[key];
      if (!f) return;
      if (alpha !== 1) g.globalAlpha = alpha;
      g.drawImage(atlas, f[0], f[1], f[2], f[3], Math.round(x), Math.round(y), f[2], f[3]);
      if (alpha !== 1) g.globalAlpha = 1;
    };
    const tiles = a.tiles;
    const at = (c: number, r: number) => tiles[r]?.[c] ?? (r < 0 ? '.' : 'B');
    const solid = (ch: string) => ch === '#' || ch === 'B' || ch === 'F' || ch === 'X' || ch === 'I' || ch === 'P' || ch === 'M' || ch === 'R';

    if (layer === 'back') {
      // The crypt's far wall: big worn stones, pillars, ossuary niches, cobwebs.
      const [sky0, sky1] = a.sky ?? [-1, -2];
      // In the cloister the wall has fallen: a ragged top edge per column.
      const brokenTop = (c: number) => (c < sky0 || c > sky1 ? 0 : 3 + ((c * 7) % 5 === 0 ? 2 : (c * 3) % 4 === 0 ? 1 : 0) + Math.round(Math.sin(c * 0.7) * 1.2));
      for (let c = c0; c < c1; c++)
        for (let r = Math.max(r0, brokenTop(c)); r < r1; r++) put(g, `tile.crypt-wall-0-${(r & 1) * 2 + (c & 1)}`, c * T, r * T);
      for (let c = Math.max(sky0, c0); c <= Math.min(sky1, c1 - 1); c++) {
        // Broken wall top: a lit lip catching the moon.
        const r = brokenTop(c);
        if (r < r0 || r >= r1) continue;
        g.fillStyle = '#2e2f3c';
        g.fillRect(c * T, r * T, T, 1);
        g.fillStyle = '#14151d';
        g.fillRect(c * T, r * T + 1, T, 1);
      }
      // Pillars every 9 columns where the wall stands to the vault: the cap and base reach 2 px left of the column,
      // the cobweb 28 px right of its edge.
      const shaft = FRAMES['prop.pillar-shaft.0'];
      for (let c = 4; c < a.cols - 2; c += 9) {
        if (c >= sky0 - 1 && c <= sky1 + 1) continue;
        const x = c * T;
        if (x - 2 >= c1 * T || x + 28 <= c0 * T) continue;
        let top = 0;
        while (top < a.rows && solid(at(c, top))) top++;
        let bottom = top;
        while (bottom < a.rows && !solid(at(c, bottom))) bottom++;
        if (bottom - top < 4 || !shaft) continue;
        if (top >= r1 || bottom <= r0) continue;
        for (let y = top * T; y < bottom * T; y += T) put(g, 'prop.pillar-shaft.0', x, y);
        put(g, 'prop.pillar-cap.0', x - 2, top * T);
        put(g, 'prop.pillar-base.0', x - 2, bottom * T - 8);
        put(g, 'prop.cobweb.0', x + 14, top * T);
      }
      // Ossuary niches in the corridors.
      for (let c = Math.max(2, c0); c < Math.min(a.cols - 2, c1); c++) {
        if (c >= sky0 - 1 && c <= sky1 + 1) continue;
        if ((c * 5) % 7 > 1 || (c + 4) % 9 < 2) continue;
        for (const r of [7, 9]) {
          if (r < r0 || r >= r1) continue;
          if (solid(at(c, r)) || solid(at(c, r + 1)) || solid(at(c, r - 1))) continue;
          if (r === 7 && (c * 3) % 5 === 0) continue;
          put(g, `prop.niche.${(c + r) % 2}`, c * T, r * T);
        }
      }
      // Shadow gathers under the vault.
      if (r0 < 8) {
        const shade = g.createLinearGradient(0, 0, 0, 8 * T);
        shade.addColorStop(0, 'rgba(5,6,9,0.7)');
        shade.addColorStop(1, 'rgba(5,6,9,0)');
        g.fillStyle = shade;
        g.fillRect(0, 0, W, 8 * T);
      }
      return;
    }

    const scenery = isAu ? undefined : this.img.scenery;
    // Vesperfen keeps its painted wharves and Aurelheim its bridges; the ground under them is laid here too.
    const part = isAu ? '#PMB=' : a.id === 'vesper' ? '#' : undefined;
    if (this.img.scenery) layMass(g, this.img.scenery.mass, a, c0, r0, c1, r1, part);
    if (this.img.scenery && a.id === 'vesper') return;
    // A tuft reaches 7 px into the row above its tile, and a drip hangs in the row below: paint one row more each way.
    for (let r = Math.max(0, r0 - 1); r < Math.min(a.rows, r1 + 1); r++)
      for (let c = c0; c < c1; c++) {
        const ch = tiles[r][c];
        if (scenery ? lays(ch) : this.img.scenery && part?.includes(ch)) continue;
        if (ch in DIG_TILE || ch === 'w' || ch === 'p') {
          // The dig site (T-055): a material tile, then an edge on each side open to air.
          const dig = this.img.dig;
          if (!dig) continue;
          const putDig = (key: string) => {
            const f = DIG_ART.frames[key as keyof typeof DIG_ART.frames];
            g.drawImage(dig, f[0], f[1], f[2], f[3], c * T, r * T, f[2], f[3]);
          };
          if (ch === 'p') {
            putDig('plank');
            continue;
          }
          // A station (T-063) stands drawn from its item's icon, with no edges: it is open ground.
          if (ch in STATIONS) {
            const f = iconFrame(STATION_ITEM[ch]);
            if (f && this.img.items) g.drawImage(this.img.items, f[0], f[1], f[2], f[3], c * T, r * T, f[2], f[3]);
            continue;
          }
          const v = tileHash(c, r) % 3;
          // Forage set into the ground (T-068) stands on open air: no edges.
          if (ch === 'q' || ch === 'b') {
            putDig(DIG_TILE[ch](v));
            continue;
          }
          putDig(ch === 'w' ? `ward-${(c + r) & 1}` : DIG_TILE[ch](v));
          const m = edgeMask(tiles, c, r);
          for (const side of [1, 2, 4, 8]) if (m & side) putDig(`edge-${side}`);
          continue;
        }
        // ':' is warded air (T-056): nothing to paint.
        if (ch === '.' || ch === ':' || ch === 'C' || ch === 'X' || ch === 'G' || ch === 't' || ch === 'I' || ch === 'W' || ch === 'K' || ch === 'T') continue;
        if (isAu && ch === 'F') continue;
        const x = c * T;
        const y = r * T;
        const v = tileHash(c, r) % 3;
        const q = (r & 1) * 2 + (c & 1);
        const above = at(c, r - 1);
        const open = !solid(above);
        if (isAu) {
          if (ch === '#') {
            const left = at(c - 1, r) === '.';
            const right = at(c + 1, r) === '.';
            const key = open ? (left ? 'au.grass-l' : right ? 'au.grass-r' : `au.grass-${v}`) : `au.earth-${v}`;
            put(g, key, x, y);
          } else if (ch === 'P') put(g, open ? `au.cobble-${v}` : `au.wall-${q}`, x, y);
          else if (ch === 'M') put(g, open ? `au.marble-${v}` : `au.wall-${q}`, x, y);
          else if (ch === 'B') put(g, `au.wall-${q}`, x, y);
          else if (ch === 'R' && this.img.scenery) {
            // A bridge is one piece of work from bank to bank; a tile shows its own part of it.
            let start = c, end = c;
            while (at(start - 1, r) === 'R') start--;
            while (at(end + 1, r) === 'R') end++;
            const p = picture(`au.bridge.${end - start + 1}`);
            if (p) g.drawImage(this.img.scenery.sun, p[0] + (c - start) * T, p[1], T, T, x, y, T, T); else put(g, 'au.bridge', x, y);
          } else if (ch === 'R') put(g, 'au.bridge', x, y);
          else if (ch === '=') put(g, 'au.ledge', x, y);
        } else if (a.theme === 'kingdom') {
          if (ch === '#') {
            const left = at(c - 1, r) === '.';
            const right = at(c + 1, r) === '.';
            let key: string;
            if (open) key = left ? 'tile.ground-top-l' : right ? 'tile.ground-top-r' : `tile.ground-top-${v}`;
            else if (left) key = 'tile.ground-side-l';
            else if (right) key = 'tile.ground-side-r';
            else {
              let depth = 0;
              while (depth < 3 && at(c, r - depth - 1) === '#') depth++;
              key = depth >= 2 ? `tile.ground-deep-${v}` : tileHash(r, c) % 17 === 0 ? 'tile.ground-bone' : `tile.ground-${v}`;
            }
            put(g, key, x, y);
            // Frostfell (T-069): snow lies on the ground top instead of the red grass.
            if (a.biomes?.[c] === 's') {
              const f = open && this.img.dig ? DIG_ART.frames[(key.endsWith('-l') ? 'snowcap-l' : key.endsWith('-r') ? 'snowcap-r' : `snowcap-${v}`) as keyof typeof DIG_ART.frames] : undefined;
              if (f) g.drawImage(this.img.dig!, f[0], f[1], f[2], f[3], x, y - 3, f[2], f[3]);
            } else if (!(open && drawFarCap(g, a.biomes?.[c], c, x, y)) && above === '.' && (c * 13 + r) % 4 !== 0) put(g, `tile.tuft-${(c * 5) % 3}`, x, y - 7);
          } else if (ch === 'B') put(g, open ? `tile.crypt-floor-${v}` : `tile.crypt-wall-2-${q}`, x, y);
          else if (ch === '=') put(g, 'tile.plank', x, y);
          // The road's ruins (T-142) keep their spikes.
          else if (ch === '^') put(g, 'tile.spikes-2', x, y + T - 12);
        } else if (a.theme === 'crypt') {
          if (ch === '#' || ch === 'B') {
            put(g, open ? `tile.crypt-floor-${v}` : ch === 'B' ? `tile.crypt-wall-2-${q}` : `tile.crypt-wall-1-${q}`, x, y);
            // Exposed faces get a hard edge; overhangs a shadow and drips.
            g.fillStyle = '#08090d';
            if (!solid(at(c - 1, r))) g.fillRect(x, y + (open ? 2 : 0), 1, T - (open ? 2 : 0));
            if (!solid(at(c + 1, r))) g.fillRect(x + T - 1, y + (open ? 2 : 0), 1, T - (open ? 2 : 0));
            if (r + 1 < a.rows && !solid(at(c, r + 1))) put(g, 'tile.crypt-under', x, y + T);
          } else if (ch === '=') put(g, 'tile.ledge', x, y);
          else if (ch === '^') put(g, 'tile.spikes-2', x, y + T - 12);
        } else {
          // Under a hall's floor: plain foundation, no buried bones or roots.
          if (ch === '#') put(g, open ? `tile.ground-top-${v}` : `tile.ground-deep-${v}`, x, y);
          else if (ch === 'F') put(g, at(c, r - 1) === 'F' ? `tile.ground-deep-${v}` : 'tile.floor', x, y);
          else if (ch === 'B') put(g, 'tile.block', x, y);
          else if (ch === '=') put(g, 'tile.plank', x, y);
          if (ch === '#' && above === '.' && (c * 13 + r) % 4 !== 0) put(g, `tile.tuft-${(c * 5) % 3}`, x, y - 7);
        }
      }
    if (isAu) {
      // Supports: every one-way ledge stands on slender ivory posts down to the ground below,
      // so pergolas, balconies and court platforms read as built, not as floating planks.
      const carved = this.img.scenery && picture('au.post.0');
      const post = (x: number, y0: number, y1: number) => {
        if (carved) {
          const [sx, sy, w, h] = carved, sheet = this.img.scenery!.sun;
          for (let y = y0 + 6; y < y1 - 5; y += 28) { const n = Math.min(28, y1 - 5 - y); g.drawImage(sheet, sx, sy + 6, w, n, x - w / 2, y, w, n); }
          g.drawImage(sheet, sx, sy, w, 6, x - w / 2, y0, w, 6);
          g.drawImage(sheet, sx, sy + h - 5, w, 5, x - w / 2, y1 - 5, w, 5);
          return;
        }
        g.fillStyle = '#C6BFA9';
        g.fillRect(x - 2, y0, 4, y1 - y0);
        g.fillStyle = '#F5F1E3';
        g.fillRect(x - 2, y0, 1, y1 - y0);
        g.fillStyle = '#A09884';
        g.fillRect(x + 1, y0, 1, y1 - y0);
        g.fillStyle = '#E8E3D1';
        g.fillRect(x - 3, y0, 6, 2);
        g.fillRect(x - 3, y1 - 2, 6, 2);
        g.fillStyle = '#7B7463';
        g.fillRect(x - 3, y0 + 2, 6, 1);
      };
      // A post stands at most 6 rows above its ground, within its ledge's columns: at an end, or under the middle of
      // a short ledge. Look at ledges from 6 rows above the rectangle, starting with one already under way at its
      // left edge.
      for (let r = Math.max(0, r0 - 6); r < r1; r++)
        for (let c = c0; c < c1; c++) {
          if (tiles[r][c] !== '=') continue;
          let start = c;
          if (tiles[r][c - 1] === '=') {
            if (c !== c0) continue;
            while (tiles[r][start - 1] === '=') start--;
          }
          let end = c;
          while (tiles[r][end + 1] === '=') end++;
          const xs = end - start >= 2 ? [start * T + 4, (end + 1) * T - 4] : [((start + end + 1) * T) / 2];
          for (const x of xs) {
            const col = Math.floor(x / T);
            let ground = r + 1;
            while (ground < a.rows && !solid(at(col, ground))) ground++;
            if (ground >= a.rows || ground - r > 6) continue; // over water or a drop: leave it bracketed
            if (x + 3 <= c0 * T || x - 3 >= c1 * T || ground <= r0 || r * T + 8 >= r1 * T) continue; // not here
            post(x, r * T + 8, ground * T);
          }
          c = end;
        }

      // Depth shading: masonry and earth darken one step per row below the walkable surface,
      // so the foundations read as mass instead of one flat, endlessly repeating sheet.
      if (this.img.scenery) return;
      g.save();
      g.globalCompositeOperation = 'source-atop';
      for (let c = c0; c < c1; c++) {
        let depth = -1;
        for (let r = 0; r < r1; r++) {
          const ch = tiles[r][c];
          if (ch === '#' || ch === 'B' || ch === 'M' || ch === 'P') {
            depth++;
            if (depth > 0 && r >= r0) {
              g.fillStyle = `rgba(52, 40, 46, ${Math.min(0.36, 0.07 * depth).toFixed(3)})`;
              g.fillRect(c * T, r * T, T, T);
            }
          } else depth = -1;
        }
      }
      g.restore();
    }
    if (isDelve(a.id) && !scenery) stain(g, a.id, c0 * T, r0 * T, (c1 - c0) * T, (r1 - r0) * T);
  }

  /** Draws the chunks of a layer that meet the view, painting first any that are missing or stale (T-054). */
  private drawChunks(layer: ChunkLayer, camX: number, camY: number): void {
    const a = this.host.area;
    if (!a || a !== this.chunkArea || (layer === 'back' && a.theme !== 'crypt')) return;
    const store = layer === 'fore' ? this.tileChunks : this.backChunks;
    const { ctx, w, h } = this.r;
    const T = this.tileSize;
    const span = CHUNK * T;
    forEachChunkIn(camX, camY, w, h, a.cols, a.rows, T, (cx, cy) => {
      const chunk = store.fresh(cx, cy) ?? store.put(cx, cy, this.finishPending(layer, cx, cy) ?? this.paintChunk(layer, cx, cy));
      const x0 = cx * span;
      const y0 = cy * span;
      const sx = Math.max(0, camX - x0);
      const sy = Math.max(0, camY - y0);
      const sw = Math.min(chunk.width, camX + w - x0) - sx;
      const sh = Math.min(chunk.height, camY + h - y0) - sy;
      if (sw <= 0 || sh <= 0) return;
      ctx.drawImage(chunk, sx, sy, sw, sh, x0 + sx - camX, y0 + sy - camY, sw, sh);
    });
  }

  /**
   * Once a frame, after drawing: paints one chunk that is about to come into view (CHUNK_AHEAD), and lets go of
   * chunks the view has left far behind (CHUNK_KEEP), so a large area holds only the chunks around the wanderer.
   */
  private tendChunks(camX: number, camY: number): void {
    const a = this.host.area;
    if (!a || a !== this.chunkArea) return;
    const { w, h } = this.r;
    const T = this.tileSize;
    // One band of the pending chunk a frame (T-071); a chunk is whole after CHUNK / BAND_ROWS frames, then joins.
    const p = this.pending;
    if (p) {
      const store = p.layer === 'fore' ? this.tileChunks : this.backChunks;
      if (store.fresh(p.cx, p.cy)) this.pending = null;
      else {
        this.paintBand(p.layer, p.cx, p.cy, p.canvas, p.row);
        p.row += BAND_ROWS;
        if (p.row >= chunkTiles(p.cx, p.cy, a.cols, a.rows).r1) {
          store.put(p.cx, p.cy, p.canvas);
          this.pending = null;
        }
      }
    } else {
      let started = false;
      const ahead = (layer: ChunkLayer, store: ChunkStore<HTMLCanvasElement>) =>
        forEachChunkIn(camX - CHUNK_AHEAD, camY - CHUNK_AHEAD, w + 2 * CHUNK_AHEAD, h + 2 * CHUNK_AHEAD, a.cols, a.rows, T, (cx, cy) => {
          if (started || store.fresh(cx, cy)) return;
          const { c0, r0, c1, r1 } = chunkTiles(cx, cy, a.cols, a.rows);
          const canvas = this.host.createCanvas((c1 - c0) * T, (r1 - r0) * T);
          // Its first band now, the rest on the frames after.
          this.paintBand(layer, cx, cy, canvas, r0);
          if (r0 + BAND_ROWS >= r1) store.put(cx, cy, canvas);
          else this.pending = { layer, cx, cy, canvas, row: r0 + BAND_ROWS };
          started = true;
        });
      ahead('fore', this.tileChunks);
      if (a.theme === 'crypt' && !isVigil(a.id) && !isDelve(a.id) && a.id !== 'colosseum' && !this.img.scenery) ahead('back', this.backChunks);
    }
    this.tileChunks.keepOnly(camX - CHUNK_KEEP, camY - CHUNK_KEEP, w + 2 * CHUNK_KEEP, h + 2 * CHUNK_KEEP, T);
    this.backChunks.keepOnly(camX - CHUNK_KEEP, camY - CHUNK_KEEP, w + 2 * CHUNK_KEEP, h + 2 * CHUNK_KEEP, T);
  }

  /** A sprite of the dig sheet stood on its feet (T-055); the rope hangs from the area's top to the floor. */
  private drawDigSprite(sprite: string, x: number, y: number, feetY: number): void {
    const { ctx } = this.r;
    if (sprite === 'dig.rope') {
      ctx.fillStyle = '#7d6446';
      ctx.fillRect(Math.round(x), Math.round(y - feetY), 1, Math.round(feetY));
      ctx.fillStyle = '#4b3a28';
      for (let k = Math.round(y) - 6; k > Math.round(y - feetY); k -= 6) ctx.fillRect(Math.round(x) - 1, k, 3, 1);
      return;
    }
    const dig = this.img.dig;
    const f = DIG_ART.frames[sprite.slice(4) as keyof typeof DIG_ART.frames];
    if (!dig || !f) return;
    ctx.drawImage(dig, f[0], f[1], f[2], f[3], Math.round(x - f[2] / 2), Math.round(y - f[3]), f[2], f[3]);
  }

  /** Hold the road skyline steady as the foreground climbs and falls. */
  groundScreenY(camY: number): number {
    const a = this.host.area;
    const T = this.tileSize;
    const h = a?.horizon;
    if (!h?.length) return (a?.skyRow ?? 12) * T - camY;
    return roadHorizonY(h, this.body.x + this.body.w / 2, camY, this.r.h, T);
  }

  /** How much of the view is Frostfell (T-069), 0 to 1, sampled across the screen so the change fades as one walks. */
  private snowInView(camX: number): number {
    const b = this.host.area?.biomes;
    if (!b) return 0;
    const T = this.tileSize;
    const c0 = Math.floor(camX / T);
    const n = Math.ceil(this.r.w / T);
    let s = 0;
    let k = 0;
    for (let c = c0 - 24; c <= c0 + n + 24; c += 4, k++) if (b[Math.max(0, Math.min(b.length - 1, c))] === 's') s++;
    return k ? s / k : 0;
  }

  /** The Wildlands' biome letter at a land column (T-099), for the painted backdrop. */
  private roadBiomeAt = (c: number): string => {
    const b = this.host.area?.biomes ?? '';
    return b[Math.max(0, Math.min(b.length - 1, Math.floor(c)))] ?? 'r';
  };

  drawOutdoorBackdrop(camX: number, camY: number): void {
    const { ctx, w, h } = this.r;
    ctx.fillStyle = SKY_TOP;
    ctx.fillRect(0, 0, w, h);
    this.drawSky(camX, camY, true);
  }

  /** Parallax night sky; aligned so the layers' horizon sits on the ground line. */
  private drawSky(camX: number, camY: number, withMid: boolean): void {
    const { ctx, w } = this.r;
    const top = this.groundScreenY(camY) - 228;
    const layer = (img: HTMLImageElement, factor: number, alpha = 1) => {
      const off = ((camX * factor) % img.width + img.width) % img.width;
      if (alpha !== 1) ctx.globalAlpha = alpha;
      for (let x = -off; x < w; x += img.width) ctx.drawImage(img, Math.round(x), top);
      ctx.globalAlpha = 1;
    };
    // The Wildlands (T-099, D-077): painted lands that never repeat, one look per biome, in place of the town's layers.
    const area = this.host.area;
    if (withMid && area?.id === 'wilds' && area.biomes) {
      const T = this.tileSize;
      drawRoadBackdrop(ctx, { camX, groundY: this.groundScreenY(camY), viewW: w, viewH: this.r.h, time: this.host.time, biomeAt: this.roadBiomeAt, tile: T, reduced: this.host.reduced });
      if (this.img.scenery) drawVerge(ctx, this.img.scenery.lands, { camX, groundY: this.groundScreenY(camY), viewW: w, viewH: this.r.h, time: this.host.time, tile: T, biomeAt: this.roadBiomeAt, reduced: this.host.reduced });
      const tint = backdropTint(this.roadBiomeAt((camX + w / 2) / T));
      if (tint) {
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, w, this.r.h);
      }
      return;
    }
    layer(this.img.sky, 0.04);
    layer(this.img.far, 0.12);
    const t = this.host.time;
    const flicker = 0.85 + (Math.sin(t * 2.1) > 0.97 ? -0.3 : 0) + Math.sin(t * 7) * 0.05;
    layer(this.img.lights, 0.12, flicker);
    // Frostfell (T-069): the town's red trees and graves fade from the middle distance, and the night turns colder.
    const snow = this.snowInView(camX);
    if (withMid && snow < 0.98) layer(this.img.mid, 0.32, 0.9 * (1 - snow * 0.9));
    if (snow > 0) {
      ctx.fillStyle = `rgba(150, 172, 214, ${(0.1 * snow).toFixed(3)})`;
      ctx.fillRect(0, 0, w, this.r.h);
    }
  }

  drawCryptBackdrop(camX: number, camY: number): void {
    const area = this.host.area;
    if (!area) return;
    const T = this.tileSize;
    const { ctx, w, h } = this.r;
    ctx.fillStyle = '#08090d';
    ctx.fillRect(0, 0, w, h);
    const scenery = this.img.scenery;
    if (scenery) drawCryptDeep(ctx, scenery.deep, w, camX, camY);
    const sky = area.sky;
    if (sky) {
      // The moon through the fallen vault.
      const x0 = sky[0] * T - camX;
      const x1 = (sky[1] + 1) * T - camX;
      if (x1 > 0 && x0 < w) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.max(0, x0), 0, Math.min(w, x1) - Math.max(0, x0), h);
        ctx.clip();
        ctx.fillStyle = SKY_TOP;
        ctx.fillRect(0, 0, w, h);
        this.drawSky(camX, camY, false);
        ctx.restore();
      }
    }
    if (scenery) {
      drawCryptWall(ctx, scenery.crypt, w, h, camX, camY);
      drawWicks(ctx, w, camX, camY, this.host.reduced ? 0 : this.host.time);
    } else this.drawChunks('back', camX, camY);
  }

  /** The dig site's far dark (T-055): packed earth behind the caves, with roots and stones slipping by slowly. */
  drawCaveBackdrop(camX: number, camY: number): void {
    const { ctx, w, h } = this.r;
    if (this.img.scenery) { this.drawFarPlate('cave', camX, camY, 0.5); return; }
    ctx.fillStyle = '#0f0c0b';
    ctx.fillRect(0, 0, w, h);
    // Specks of stone and root at half the camera's speed, from a fixed hash, so they hold still between frames.
    const ox = Math.floor(camX / 2);
    const oy = Math.floor(camY / 2);
    const cell = 24;
    for (let gy = Math.floor(oy / cell) - 1; gy <= Math.floor((oy + h) / cell) + 1; gy++)
      for (let gx = Math.floor(ox / cell) - 1; gx <= Math.floor((ox + w) / cell) + 1; gx++) {
        const k = tileHash(gx, gy);
        if (k % 4 !== 0) continue;
        ctx.fillStyle = k % 8 === 0 ? '#2a211c' : '#1d1815';
        ctx.fillRect(gx * cell + (k % 17) - ox, gy * cell + (k % 13) - oy, 2 + (k % 3), 1 + (k % 2));
      }
  }

  drawInteriorBackdrop(camX: number, camY: number): void {
    const area = this.host.area;
    if (!area) return;
    const T = this.tileSize;
    const { ctx, w, h } = this.r;
    ctx.fillStyle = '#0d0e14';
    ctx.fillRect(0, 0, w, h);
    if (this.img.scenery && hasWall(area.id)) { drawHouseWall(ctx, this.img.scenery.walls, area.id, camX, camY); return; }
    const c0 = Math.max(0, Math.floor(camX / T));
    const c1 = Math.min(area.cols - 1, Math.ceil((camX + w) / T));
    for (let r = 0; r < 12; r++)
      for (let c = c0; c <= c1; c++) this.r.draw(r < 4 ? 'tile.brick-dark' : 'tile.brick', c * T - camX, r * T - camY);
    // Stone pillars every 8 columns, carved like the crypt's: fluted shaft, capital and base.
    for (let c = c0 - (c0 % 8); c <= c1 + 1; c += 8) {
      const x = c * T - camX;
      for (let r = 2; r < 12; r++) this.r.draw('prop.pillar-shaft.0', x, r * T - camY);
      this.r.draw('prop.pillar-cap.0', x - 2, 2 * T - camY);
      this.r.draw('prop.pillar-base.0', x - 2, 12 * T - 8 - camY);
    }
    // Moonlight falling through the windows onto the floor.
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(70, 78, 110, 0.11)';
    for (const e of this.host.ents) {
      if (e.sprite !== 'prop.window' || e.x < camX - 120 || e.x > camX + w + 60) continue;
      const wx = e.x - camX;
      const wy = e.y - camY - 26;
      const floor = 12 * T - camY;
      ctx.beginPath();
      ctx.moveTo(wx - 5, wy);
      ctx.lineTo(wx + 5, wy);
      ctx.lineTo(wx + 30, floor);
      ctx.lineTo(wx + 6, floor);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // Darken towards the ceiling (gradient cached per view height).
    if (!this.ceilGrad || this.ceilGradY !== camY) {
      this.ceilGrad = ctx.createLinearGradient(0, 2 * T - camY, 0, 9 * T - camY);
      this.ceilGrad.addColorStop(0, 'rgba(5,6,9,0.75)');
      this.ceilGrad.addColorStop(1, 'rgba(5,6,9,0)');
      this.ceilGradY = camY;
    }
    ctx.fillStyle = this.ceilGrad;
    ctx.fillRect(0, 0, w, 9 * T - camY);
    void h;
  }

  /** The old masonry behind a ruin's rooms (T-142): the crypt's dark wall, in shadow, its top edge broken. */
  private drawRuinBack(e: RenderEntity, camX: number, camY: number): void {
    if (!e.box) return;
    const T = this.tileSize;
    const { ctx, w, h } = this.r;
    const [a, b, c, d] = e.box;
    const c0 = Math.max(a, Math.floor(camX / T));
    const c1 = Math.min(c, Math.floor((camX + w) / T));
    const r0 = Math.max(b, Math.floor(camY / T));
    const r1 = Math.min(d, Math.floor((camY + h) / T));
    if (c0 > c1 || r0 > r1) return;
    if (this.img.scenery) {
      // Its windows are open to the sky over the ground, and to nothing under it.
      const ground = this.host.area?.horizon?.[Math.max(0, a - 1)] ?? b;
      const y0 = Math.max(b, ground) * T;
      if (y0 < (d + 1) * T) { ctx.fillStyle = '#08090f'; ctx.fillRect(c0 * T - camX, y0 - camY, (c1 - c0 + 1) * T, (d + 1) * T - y0); }
      drawRuinWall(ctx, this.img.scenery.walls, a * T, b * T, (c + 1) * T, (d + 1) * T, w, h, camX, camY);
      return;
    }
    for (let col = c0; col <= c1; col++)
      for (let r = r0; r <= r1; r++) this.r.draw(`tile.crypt-wall-1-${(r & 1) * 2 + (col & 1)}`, col * T - camX, r * T - camY);
    ctx.fillStyle = 'rgba(8, 7, 14, 0.62)';
    ctx.fillRect(c0 * T - camX, r0 * T - camY, (c1 - c0 + 1) * T, (r1 - r0 + 1) * T);
  }

  /** The Colosseum's gong sinks into the sand while a run goes on (T-146). */
  private gongHidden(e: { id?: string }): boolean {
    return e.id === 'gong' && (this.host.bout ?? null) !== null;
  }

  drawEnt(e: RenderEntity, camX: number, camY: number, t: number): void {
    if (e.kind === 'trigger') return;
    if (e.sprite === 'ruin.back') {
      this.drawRuinBack(e, camX, camY);
      return;
    }
    const margin = 120;
    if (e.x < camX - margin || e.x > camX + this.r.w + margin) return;
    const T = this.tileSize;
    const x = e.x - camX;
    const y = e.y - camY;
    if (e.sprite?.startsWith('far.')) {
      drawFarProp(this.r.ctx, e.sprite, x, y + 2);
      return;
    }
    if (e.sprite?.startsWith('dig.')) {
      if (this.img.scenery && picture(`${e.sprite}.0`)) drawFixture(this.r.ctx, this.img.scenery.props, `${e.sprite}.0`, x, y + 1);
      else this.drawDigSprite(e.sprite, x, y, e.y);
      return;
    }
    if (e.sprite?.startsWith('honour.')) {
      if (e.id === 'hall-gate' && this.host.bout == null) hallDoor(this.r.ctx, x, y, this.host.reduced ? 0 : t, false, this.img.scenery?.props);
      return;
    }
    if (e.sprite?.startsWith('col.')) {
      if (!this.gongHidden(e)) drawColosseumProp(this.r.ctx, e.sprite, x, y, this.host.reduced ? 0 : t, this.img.scenery?.props);
      return;
    }
    const way = landOf(e.id);
    if (way) {
      drawWaystone(this.r.ctx, way, Boolean(e.lit), x, y, this.host.reduced ? 0 : t);
      return;
    }
    if (e.sprite?.startsWith('delve.') && e.to && isDelve(e.to.area)) {
      drawDelveDoor(this.r.ctx, e.sprite, e.to.area, x, y, this.host.reduced ? 0 : t, this.img.scenery?.props);
      return;
    }
    // The props as they are now carved (T-170); a thing without a new picture is drawn as before.
    const carved = this.img.scenery && (this.host.area?.theme !== 'aurelheim' || e.sprite?.startsWith('au.')) ? e.sprite?.startsWith('au.') ? sunFixture(e.sprite, this.host.reduced ? 0 : t, e.phase) : fixture(e, this.host.reduced ? 0 : t, this.host.area?.id ?? '', this.host.area?.biomes?.[Math.floor(e.x / this.tileSize)], this.turns.get(e)) : null;
    if (carved) {
      if (e.kind === 'urn' && e.done) return;
      drawFixture(this.r.ctx, sheetOf(this.img.scenery!, carved), carved, x, y + 1, Boolean(e.flip) && e.kind !== 'npc');
      return;
    }
    switch (e.kind) {
      case 'bonfire':
        this.r.drawFeet(`fire.${Math.floor(t * 9 + e.phase) % 8}`, x, y + 1);
        return;
      case 'torch':
        this.r.drawFeet(`torch.${Math.floor(t * 9 + e.phase) % 4}`, x, y);
        return;
      case 'lamp':
        this.r.drawFeet('prop.lamppost.0', x, y);
        this.r.drawFeet(`torch.${Math.floor(t * 9 + e.phase) % 4}`, x, y - 30);
        return;
      case 'chest': {
        const f = e.opened ? (e.openT < 0.5 ? 1 : 2) : 0;
        const prefix = e.sprite ?? 'chest';
        this.r.drawFeet(`${prefix}.${f}`, x, y);
        return;
      }
      case 'portal': {
        const frame = Math.floor(t * 7) % 4;
        const portalAppearT = this.host.portalAppearT;
        const alpha = Math.min(1, portalAppearT * 1.25);
        if (this.img.scenery) {
          this.r.ctx.globalAlpha = alpha;
          drawFixture(this.r.ctx, this.img.scenery.props, `way.${this.host.reduced ? 0 : Math.floor(t * 9) % 8}`, x, y + 1);
          this.r.ctx.globalAlpha = 1;
        } else this.r.drawFeet(`prop.portal.${frame}`, x, y + 1, false, alpha);
        if (this.img.scenery) return;
        // Distorted golden-ivory dimensional light shimmer around the opening
        const ctx = this.r.ctx;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22 * portalAppearT;
        ctx.fillStyle = '#F5DDA0';
        const shimmerW = Math.round(14 + Math.sin(t * 4.5) * 3);
        ctx.fillRect(Math.round(x - shimmerW / 2), Math.round(y - 38), shimmerW, 34);
        ctx.restore();
        return;
      }
      case 'plate':
        // Rendered inside drawAurelheimDynamicTiles for exact press-state sync
        return;
      case 'npc':
      case 'crow': {
        // People have four pictures of standing still (T-172), the crow two.
        const frame = e.kind === 'npc' ? Math.floor(t * 3.2 + e.phase) % 4 : Math.floor(t * 1.6 + e.phase) % 2;
        const faceLeft = e.kind === 'npc' ? this.body.x + this.body.w / 2 < e.x : Boolean(e.flip);
        if (e.kind === 'npc' && this.host.area?.counter) {
          drawKeeper(this.r.ctx,this.host.area.counter,x,y,this.host.reduced?0:t,faceLeft);
          return;
        }
        this.r.drawFeet(`${e.sprite}.${frame}`, x, y, e.kind === 'npc' ? faceLeft : false);
        return;
      }
      case 'wisp': {
        const frame = Math.floor(t * 6 + e.phase) % 3;
        this.r.drawFeet(`${e.sprite}.${frame}`, x, y + Math.sin(t * 2 + e.phase) * 3);
        return;
      }
      case 'lectern':
        this.r.drawFeet(`prop.lectern.${Math.floor(t * 2 + e.phase) % 2}`, x, y);
        return;
      case 'milestone':
        this.r.drawFeet(`prop.milestone.${e.read ? 1 : 0}`, x, y);
        return;
      case 'pedestal':
        this.r.drawFeet('prop.pedestal.0', x, y);
        this.r.drawFeet(`${e.sprite}.0`, x, y - 12 + Math.round(Math.sin(t * 2 + e.phase)));
        return;
      case 'door':
        if (e.sprite) this.r.drawFeet(`${e.sprite}.0`, x, y);
        return;
      case 'shrine': {
        const prefix = e.sprite ?? 'prop.shrine';
        this.r.drawFeet(`${prefix}.${e.lit ? 1 + (Math.floor(t * 8 + e.phase) % 2) : 0}`, x, y + 1);
        return;
      }
      case 'urn':
        if (!e.done) this.r.drawFeet('prop.urn.0', x, y + 1);
        return;
      case 'chain':
        for (let k = 0; k < (e.len ?? 32); k += 16) if (this.img.scenery) drawFixture(this.r.ctx, this.img.scenery.props, 'link.0', x, y + k + 16); else this.r.draw('prop.chain.0', x - 3, y + k);
        return;
      case 'blade': {
        const [hx, hy, ang] = this.traps.bladeHead(e);
        const ctx = this.r.ctx;
        // The chain: alternating links from the pivot to the head.
        const len = e.len ?? 80;
        for (let k = 0; k < len; k += 3) {
          const cx = Math.round(x + Math.sin(ang) * k);
          const cy = Math.round(y + Math.cos(ang) * k);
          ctx.fillStyle = (k / 3) % 2 ? '#3c3d4c' : '#6a6976';
          ctx.fillRect(cx - 1, cy - 1, 2, 2);
          // Every other link lies flat, and catches the light (T-170).
          if (this.img.scenery && !((k / 3) % 2)) { ctx.fillStyle = '#a9a7b4'; ctx.fillRect(cx - 1, cy - 1, 1, 1); ctx.fillStyle = '#23232f'; ctx.fillRect(cx + 1, cy, 1, 2); }
        }
        ctx.save();
        ctx.translate(Math.round(hx - camX), Math.round(hy - camY));
        ctx.rotate(-ang);
        const f = FRAMES['prop.blade.0'];
        const cut = this.img.scenery && picture('reaper.0');
        if (cut) ctx.drawImage(this.img.scenery!.props, cut[0], cut[1], cut[2], cut[3], -Math.floor(cut[2] / 2), -12, cut[2], cut[3]);
        else if (f) ctx.drawImage(this.img.atlas, f[0], f[1], f[2], f[3], -Math.floor(f[2] / 2), -12, f[2], f[3]);
        ctx.restore();
        return;
      }
      default: {
        const reduced = this.host.reduced;
        let key = frameKey(e, 0, this.hasFrame);
        if (e.sprite === 'au.fountain' || e.sprite === 'au.banner') {
          const speed = e.sprite === 'au.fountain' ? 6 : 2.6;
          key = frameKey(e, reduced ? 0 : Math.floor(t * speed + e.phase) % 3, this.hasFrame);
        } else if (this.img.scenery && (e.sprite === 'au.cherry' || e.sprite === 'au.oak')) {
          drawFixture(this.r.ctx, this.img.scenery.props, `sun.${e.sprite.slice(3)}.${!reduced && Math.sin(t * 1.4 + e.phase) > 0.35 ? 1 : 0}`, x, y + 1);
          return;
        } else if (e.sprite === 'au.cherry' || e.sprite === 'au.oak' || e.sprite === 'au.wheat') {
          key = frameKey(e, reduced ? 0 : Math.sin(t * 1.4 + e.phase) > 0.35 ? 1 : 0, this.hasFrame);
        } else if (e.sprite && ANIMATED.has(e.sprite)) {
          key = frameKey(e, Math.floor(t * 1.5 + e.phase) % 2, this.hasFrame);
        } else if (e.sprite === 'prop.grave' || e.sprite === 'prop.fern') {
          key = frameKey(e, Math.floor(e.x / T) % (e.sprite === 'prop.grave' ? 3 : 2), this.hasFrame);
        }
        if (key) this.r.drawFeet(key, x, y, Boolean(e.flip));
      }
    }
  }

  /**
   * The level-up (T-075): `fx.kindleup`'s 3 frames at the wanderer's feet, 0.15 s each, following him. Its ring sits
   * two rows above the frame's bottom, on the feet; reduced motion keeps it (R-V4).
   */
  drawLevelUp(camX: number, camY: number, px: number, py: number): void {
    const lu = this.host.levelUpT;
    if (lu == null || lu < 0) return;
    const i = Math.floor(lu / LEVELUP_FX.frame);
    if (i >= LEVELUP_FX.frames) return;
    const key = `fx.kindleup.${i}`;
    const f = this.r.size(key);
    const p = this.body;
    this.r.draw(key, Math.round(px + p.w / 2 - f[2] / 2 - camX), Math.round(py + p.h + 2 - f[3] - camY));
  }

  /** The crypt's darkness with every light cut out of it. */
  drawDarkness(camX: number, camY: number, px: number, py: number, flick: number): void {
    const area = this.host.area;
    if (!area) return;
    const T = this.tileSize;
    const { ctx, w, h } = this.r;
    const L = this.lighting;
    const p = this.body;
    const night = this.img.scenery ? ambience(area, (camX + w / 2) / T) : null;
    L.begin(w, h, (area.dark ?? 0.8) * (night?.keep ?? 1), night?.shade.join(', '));
    // Open land (T-072): the sky and the first rows under the ground's top stay lit; the caves below are dark.
    const top = area.horizon;
    if (top) {
      const c0 = Math.floor(camX / T);
      for (let c = c0; c <= c0 + Math.ceil(w / T); c++) {
        const r = top[Math.max(0, Math.min(top.length - 1, c))];
        L.skyColumn(c * T - camX, T, (r + SKY_LIT_ROWS) * T - camY, SKY_FADE_ROWS * T);
      }
    }
    if (area.sky) {
      const x0 = area.sky[0] * T - camX;
      const x1 = (area.sky[1] + 1) * T - camX;
      if (x1 > 0 && x0 < w) {
        L.shaft(x0 - 24, x1 + 24, 0.25);
        L.shaft(x0, x1, 0.6);
      }
    }
    L.light(px + p.w / 2 + this.pc.facing * 4 - camX, py + 10 - camY, 94 + flick * 30, 1);
    if (area.id === 'crypt' && this.img.scenery) {
      wicks(camX, w, (x, y, i) => { if (i % 3 === 0) L.light(x - camX, y - camY, 28, 0.5 + flick); });
      beams(camX, w, (x, y, k) => { L.light(x - camX, y - camY, 60, k ? 0.6 : 0.4); L.light(x + 34 - camX, y + 66 - camY, 48, 0.32); });
    }
    // What shines in the far wall thins the dark round it, for as much of it as is left.
    const plate = !this.img.scenery ? null : isDelve(area.id) ? area.id : area.id === 'well' ? 'cave' : null;
    if (plate) plateLights(plate, w, h, camX, camY, (x, y, r, _tone, k) => L.light(x, y, r, k * 0.62), plate === 'cave' ? 0.5 : 0.6);
    const portalAppearT = this.host.portalAppearT;
    // A carved torch reaches further, so it is let in from further off, the same on both sides.
    const reach = this.img.scenery ? 120 : 90;
    for (const e of this.host.ents) {
      if (e.x < camX - reach || e.x > camX + w + reach || this.gongHidden(e)) continue;
      if (e.kind === 'torch') L.light(e.x - camX, e.y - 14 - camY, (this.img.scenery ? 104 : 68) + flick * 40, 0.95);
      else if (e.kind === 'portal') L.light(e.x - camX, e.y - 24 - camY, 20 + 88 * portalAppearT + flick * 24, 1);
      else if (e.kind === 'shrine') L.light(e.x + 6 - camX, e.y - 24 - camY, e.lit ? 70 : 26, e.lit ? 1 : 0.5);
      else if (e.glow) L.light(e.x - camX, e.y - 6 - camY, e.glow[0], e.glow[1]);
      else if (e.kind === 'tablet' || (e.kind === 'chest' && !e.opened)) L.light(e.x - camX, e.y - 10 - camY, 18, 0.45);
    }
    const lights = this.lights;
    lights.length = 0;
    for (const f of this.host.foes) {
      const margin = area.id === 'colosseum' ? 900 : isVigil(area.id) || f instanceof Wretch || f instanceof CryptFoe || (area.id === 'wilds' && f.isBoss) ? 200 : 60;
      if ((f.x > camX - margin && f.x < camX + w + margin) || (area.id === 'crypt' && f.isBoss)) f.lights(lights);
    }
    this.host.otherLights?.(lights);
    for (const [x, y, r, s] of lights) L.light(x - camX, y - camY, r, s);
    this.loot.addLights(L, camX, camY);
    this.bossArena.addShockLights(L, camX, camY);
    const scene = this.starScene(area);
    if (scene) lightStars(L, scene, camX, camY, w);
    this.skills?.addLights(L, camX, camY);
    // A level-up (T-075): a small disc of light at the feet for its first 0.3 s.
    const lu = this.host.levelUpT;
    if (lu != null && lu < LEVELUP_FX.light) L.light(px + p.w / 2 - camX, py + p.h - 12 - camY, LEVELUP_FX.lightRadius, LEVELUP_FX.lightStrength);
    if (this.pc.atk && this.pc.atk.t >= BLADE.activeStart && this.pc.atk.t < BLADE.activeEnd)
      L.light(px + p.w / 2 + this.pc.atk.dir * 16 - camX, py + 10 - camY, 40, 0.6);
    this.grid.addWallLight(L, camX, camY);
    // Ledges, slabs and floors keep a faint lit lip, so the way stays readable beyond your lantern.
    this.grid.drawRims(L, camX, camY, w, RIM);
    this.traps.drawRims(L, camX, camY, w, RIM);
    L.end(ctx);
    void h;
  }

  /** The far wall of a delve or a cave, with what shines in its painting breathing on it (T-171). */
  private drawFarPlate(id: string, camX: number, camY: number, pace: number): void {
    const { ctx, w, h } = this.r;
    const t = this.host.reduced ? 0 : this.host.time;
    drawPlate(ctx, this.img.scenery!.walls, id, w, h, camX, camY, pace);
    this.firelight.begin(ctx);
    plateLights(id, w, h, camX, camY, (x, y, r, tone, k, i) => this.firelight.fall(ctx, tone, x, y, r, k * 0.72 + (tone === 'fire' || tone === 'ember' ? flutter(t, i + 1) * 1.3 : t ? Math.sin(t * 1.1 + i * 2) * 0.09 : 0)), pace);
    this.firelight.end(ctx);
  }

  /** What every flame, window and stone of power in the view does to the things it shines on (T-171). */
  private castLight(area: AreaDef, camX: number, camY: number, px: number, py: number, t: number): void {
    const { ctx, w } = this.r;
    const T = this.tileSize;
    const F = this.firelight;
    F.begin(ctx);
    // The lantern at his side.
    if (area.theme !== 'interior' && !area.outdoor) F.fall(ctx, 'fire', px + this.body.w / 2 + this.pc.facing * 6 - camX, py + 14 - camY, 72, 0.42 + flutter(t, 1) * 0.5);
    if (area.id === 'crypt') {
      wicks(camX, w, (x, y, i) => { if (i % 3 === 0) F.fall(ctx, 'fire', x - camX, y - 4 - camY, 32, 0.5 + flutter(t, i)); });
      beams(camX, w, (x, y, k) => {
        F.fall(ctx, k ? 'ember' : 'moon', x - camX, y - camY, 72, k ? 0.5 : 0.62);
        F.fall(ctx, k ? 'ember' : 'moon', x + 38 - camX, 12 * T - 6 - camY, 48, k ? 0.42 : 0.6);
      });
    }
    for (const e of this.host.ents) {
      if (e.x < camX - 110 || e.x > camX + w + 110 || this.gongHidden(e)) continue;
      const x = e.x - camX;
      const y = e.y - camY;
      const f = flutter(t, e.phase);
      if (e.kind === 'torch') F.fall(ctx, 'fire', x, y - 16, 104, 0.92 + f);
      else if (e.kind === 'lamp') F.fall(ctx, 'fire', x, y - 50, 88, 0.8 + f);
      else if (e.kind === 'bonfire') F.fall(ctx, 'fire', x, y - 18, 120, 0.95 + f);
      else if (e.kind === 'portal') F.fall(ctx, 'gold', x, y - 24, 104, 0.8 * this.host.portalAppearT);
      else if (e.kind === 'shrine') { if (e.lit) F.fall(ctx, 'fire', x, y - 26, 96, 0.85 + f); }
      else if (e.kind === 'facade') { if (e.sprite === 'facade.forge') F.fall(ctx, 'ember', x, y - 16, 104, 0.85 + f); }
      else if (e.sprite === 'prop.candles') F.fall(ctx, 'fire', x, y - 14, 44, 0.62 + f);
      else if (e.sprite === 'prop.mushroom' || e.sprite === 'prop.runestone') F.fall(ctx, 'soul', x, y - 12, 40, 0.5 + f * 0.6);
      else if (e.sprite === 'prop.window') F.fall(ctx, 'moon', x + 24, 12 * T - 4 - camY, 48, 0.5);
      else if (e.kind === 'wisp' || e.kind === 'lectern') F.fall(ctx, 'soul', x, y - (e.kind === 'wisp' ? 6 : 20), 48, 0.5 + f);
    }
    F.end(ctx);
  }

  /** The soft dark at the feet of whoever stands or leaps, on the floor below them (T-171). */
  private groundShadow(area: AreaDef, x: number, feet: number, half: number, camX: number, camY: number): void {
    const T = this.tileSize;
    const c = Math.floor(x / T);
    const from = Math.floor((feet + 1) / T);
    for (let r = from; r < Math.min(area.rows, from + 5); r++) {
      if (!lays(area.tiles[r]?.[c] ?? '.')) continue;
      footShadow(this.r.ctx, x - camX, r * T - camY, half, r * T - feet);
      return;
    }
  }

  drawDynamicTiles(camX: number, camY: number): void {
    const area = this.host.area;
    if (!area) return;
    const reduced = this.host.reduced;
    this.grid.drawDynamicTiles(this.r, area, camX, camY, this.host.time, reduced, this.img.scenery?.mass);
    this.traps.drawSlabs(this.r, camX, camY, reduced);
    this.bossArena.drawGates(this.r, area.arena, camX, camY);
  }

  /** What Stjernheim's own drawing needs, or null in every other place. */
  private starScene(area: AreaDef): StarScene | null {
    const sky = this.skyworks;
    if (area.id !== 'stjernheim' || !sky) return null;
    return { area, sky, time: this.host.time, reduced: this.host.reduced, crumbles: this.traps.crumbles, spikePhase: (c) => this.traps.spikePhase(c), gates: this.bossArena.gates, ents: this.host.ents };
  }

  /** Renders one interpolated frame of the world, entities, lights and overlays. */
  render(alpha = 1): void {
    const area = this.host.area;
    if (!area) return;
    const { ctx, w, h } = this.r;
    const a = Math.min(1, Math.max(0, alpha));
    const p = this.body;
    const prev = this.host.prev;
    const cam = this.host.cam;
    const t = this.host.time;
    const px = prev.x + (p.x - prev.x) * a;
    const py = prev.y + (p.y - prev.y) * a;
    const [sx, sy] = this.feel.offset(t);
    const camF = prev.cam + (cam.x - prev.cam) * a;
    // While following, the camera keeps a whole-pixel offset from the wanderer's rounded
    // position; rounded separately the two drift apart and the sprite shivers a pixel
    // every other frame. Against a bound it simply rounds.
    const camX = (this.host.camFollows ? Math.round(px) - Math.round(px - camF) : Math.round(camF)) + sx;
    // The vertical camera (T-053) moves between steps too; a `prev` without camY (as harnesses set it) holds still.
    const camYF = prev.camY === undefined ? cam.y : prev.camY + (cam.y - prev.camY) * a;
    const camY = Math.round(camYF) + sy;
    this.drawnCam = { x: camX - sx, y: camY - sy };
    const crypt = area.theme === 'crypt';
    const au = this.host.au;
    const isAu = area.theme === 'aurelheim' && Boolean(au);
    const reduced = this.host.reduced;

    const scene = this.starScene(area);
    if (area.id === 'champions' && this.hall) this.hall(ctx,camX,camY,w,reduced?0:t);
    else if (area.counter) { if (this.img.scenery) drawShop(ctx, this.img.scenery.shops, area.counter, this.firelight, camX, camY, reduced ? 0 : t, this.host.lamps ?? 0); else drawRoom(ctx,area.counter,camX,camY,reduced?0:t,this.host.lamps??0); }
    else if (isHaven(area.id)) drawHaven(ctx,area.id,camX,camY,reduced?0:t,this.host.lamps??0,this.img.scenery?.props);
    else if (scene) drawStarSky(this.r, camX, camY, reduced ? 0 : t);
    else if (area.id === 'vesper') drawFen(this.r, this.img.vesper, camX, camY, reduced ? 0 : t, this.img.scenery?.fen, this.firelight);
    else if (isAu) au!.drawBackdrop(this.r, au!.images, camX, camY, t, reduced);
    else if (area.outdoor) this.drawOutdoorBackdrop(camX, camY);
    else if (area.id === 'colosseum') drawColosseum(this.r, camX, camY, reduced ? 0 : t, this.host.ring ?? 0, this.host.gallery, reduced ? null : this.host.volley, this.img.scenery?.walls);
    else if (isVigil(area.id)) drawVigil(ctx,area.id,w,camX,camY,reduced?0:t,this.img.scenery);
    else if (isDelve(area.id)) { if (this.img.scenery && hasWall(area.id)) this.drawFarPlate(area.id, camX, camY, 0.6); else drawDelve(ctx, area.id, w, h, camX, camY, reduced ? 0 : t); }
    else if (crypt) this.drawCryptBackdrop(camX, camY);
    else if (area.theme === 'cave') this.drawCaveBackdrop(camX, camY);
    else this.drawInteriorBackdrop(camX, camY);

    const life = this.img.scenery;
    const clock = reduced ? 0 : t;
    if (life && !area.outdoor && !isAu) {
      drawHung(ctx, life.life, area, camX, camY, w, h, clock);
      if (area.id !== 'crypt') drawFloorMist(ctx, life.air, area, (ambience(area, (camX + w / 2) / this.tileSize)?.mist ?? 0) * 0.8, camX, camY, w, h, clock);
    }
    const ents = this.host.ents;
    // Back entities (facades, shelves, windows, Aurelheim houses/trees/pillars…)
    for (const e of ents) if (e.back) this.drawEnt(e, camX, camY, t);
    if (scene) {
      drawStarStone(this.r, area, camX, camY, this.img.scenery);
      drawStarWorks(this.r, scene, camX, camY);
    } else if (!area.counter && (area.id !== 'vesper' || this.img.scenery) && area.id !== 'colosseum' && area.id !== 'champions') this.drawChunks('fore', camX, camY);
    if (isAu) au!.drawDynamicTiles(this.r, area, camX, camY, t, reduced, this.host.auBarricades, this.host.auTimedGate, this.bossArena.gates);
    else if (!scene) this.drawDynamicTiles(camX, camY);
    for (const e of ents) if (!e.back) this.drawEnt(e, camX, camY, t);
    if (isVigil(area.id)) {
      const gate=ents.find(e=>e.kind==='door' && e.glow);
      if (gate && gate.x-camX < w+28) drawSeal(ctx,area.id,gate.x-camX,gate.y-camY,this.host.foes.filter(f=>!f.dead).length,reduced?0:t);
    }
    if (life && (area.id === 'wilds' || area.id === 'kingdom')) drawGrass(ctx, life.life, area, camX, camY, w, h, clock, px + p.w / 2, py + p.h);
    if (life && !area.outdoor && !isAu) drawDrips(ctx, area, camX, camY, w, h, clock);
    if (area.id === 'vesper') drawRushes(this.r.ctx,camX,camY,this.body.x,reduced?0:t);
    this.host.drawDig?.(camX, camY, t);
    if (isAu) au!.drawAmbientLife(this.r, camX, camY, t, reduced);
    this.loot.drawPickups(this.r, camX, camY, t);

    if (this.img.scenery) {
      for (const f of this.host.foes) if (!f.dead && f.x > camX - 60 && f.x < camX + w + 60) { const b = f.hurtbox(); if (b) this.groundShadow(area, f.x, f.y, Math.min(34, b.w * 0.6 + 2), camX, camY); }
      if (!this.combat.dying) this.groundShadow(area, px + p.w / 2, py + p.h, 9, camX, camY);
    }
    const audience = area.id === 'colosseum' && !reduced ? this.host.gallery : undefined;
    if (audience?.fall) drawFall(ctx, audience.fall, audience.age, camX, camY);
    for (const f of this.host.foes) {
      // The falling champion is drawn by its fall alone. Only when there is a fall: a foe without a kind must not match none.
      if (audience?.fall && audience.fall.kind === f.kind) continue;
      // A star's beams and rings, and the Hollow Crypt's ranged spells & boss rites, reach far past whoever casts them.
      const margin = area.id === 'colosseum' ? 900 : f instanceof Wretch ? 260 : area.id === 'wilds' && f.isBoss ? 320 : scene ? 230 : isVigil(area.id) || f instanceof CryptFoe ? 200 : f instanceof Singer ? 150 : 60;
      if ((f.x > camX - margin && f.x < camX + w + margin) || ((area.id === 'vesper' || area.id === 'crypt' || scene) && f.isBoss)) {
        if (audience?.entrance && audience.entrance.kind === f.kind) {
          drawEntrance(ctx, audience.entrance, audience.age, f.x-camX, f.y-camY, () => f.draw(this.r, camX, camY, t));
        } else f.draw(this.r, camX, camY, t);
        if (f instanceof Singer) drawCast(ctx, this.img.fenFx, f, camX, camY);
      }
    }
    if (area.id === 'colosseum' && this.host.gallery?.favour.gifts.length)
      drawGifts(ctx, this.host.gallery.favour, camX, camY, reduced);
    this.bossArena.drawShocks(this.r, camX, camY);
    if (isAu || (au && area.id === 'colosseum')) {
      au!.drawCombatFx(
        this.r,
        camX,
        camY,
        t,
        this.host.auProjectiles,
        this.host.auBeams,
        this.host.auRunes,
        this.host.auSlashes,
        this.host.auBarks,
      );
    }

    this.host.drawOthers?.(camX, camY);
    const defeatSeq = this.host.defeatSeq;
    // Player: afterimages, the wanderer (blinking while untouchable), the slash.
    const blink = this.combat.inv > 0 && !this.combat.dying && !defeatSeq && Math.floor(this.combat.inv * 14) % 2 === 0;
    this.skills?.drawBack(this.r, camX, camY, px, py);
    this.pc.draw(this.r, camX, camY, px, py, blink, this.combat.hurtT > 0.12);
    this.skills?.draw(this.r, camX, camY, px, py, this.host.foes, t);
    if (this.skills) for (const rite of this.skills.rites) rite.draw(ctx,this.img.riteFx,camX,camY);
    if (this.pc.skill) drawSkillCast(ctx, this.img.castFx, this.pc.skill, px + p.w / 2, py, p.h, camX, camY);
    this.host.drawFront?.(camX, camY);
    this.drawLevelUp(camX, camY, px, py);

    if (scene) drawStarFront(this.r, scene, camX, camY);

    this.fx.draw(ctx, camX, camY, t);
    if (life && (area.id === 'wilds' || area.id === 'kingdom')) drawFalling(ctx, area.id === 'wilds' ? area.biomes?.[Math.max(0, Math.min(area.cols - 1, Math.floor((camX + w / 2) / this.tileSize)))] ?? 'r' : 'k', camX, camY, w, h, clock);

    // Light
    const flick = Math.sin(t * 9) * 0.04 + Math.sin(t * 23) * 0.03;
    if (crypt || area.theme === 'cave' || area.horizon) this.drawDarkness(camX, camY, px, py, flick);
    if (this.img.scenery && !isAu) {
      this.castLight(area, camX, camY, px, py, reduced ? 0 : t);
      drawAir(ctx, this.img.scenery.air, area, ents, w, h, camX, camY, reduced ? 0 : t);
      if (!area.outdoor) for (const e of ents) if (e.kind === 'torch' && e.x > camX - 40 && e.x < camX + w + 40) sheen(ctx, area, e.x, e.y, camX, camY, 1 + flick * 3);
    }
    if (!isAu) this.r.glow('glow.lantern', px + p.w / 2 + this.pc.facing * 7 - camX, py + 16 - camY, 0.55 + flick);
    this.skills?.glows(this.r, camX, camY);
    const portalAppearT = this.host.portalAppearT;
    for (const e of ents) {
      if (e.x < camX - 80 || e.x > camX + w + 80) continue;
      if (e.kind === 'bonfire') this.r.glow('glow.fire', e.x - camX, e.y - 14 - camY, 0.85 + flick * 2);
      else if (e.kind === 'torch') this.r.glow('glow.torch', e.x - camX, e.y - 14 - camY, 0.7 + flick);
      else if (e.kind === 'lamp') this.r.glow('glow.torch', e.x - camX, e.y - (this.img.scenery ? 50 : 40) - camY, 0.6 + flick);
      else if (e.kind === 'portal') this.r.glow('glow.portal', e.x - camX, e.y - 24 - camY, (this.img.scenery ? 0.34 + Math.sin(t * 2.4) * 0.07 : 0.68 + Math.sin(t * 3.5) * 0.14) * portalAppearT);
      else if (e.kind === 'wisp' || e.kind === 'lectern') this.r.glow('glow.mystic', e.x - camX, e.y - (e.kind === 'wisp' ? 6 : 20) - camY, 0.55 + Math.sin(t * 2 + e.phase) * 0.12);
      else if (e.kind === 'milestone' && e.read) this.r.glow('glow.mystic', e.x - camX, e.y - 10 - camY, 0.35);
      else if (e.kind === 'facade' && e.sprite === 'facade.forge') this.r.glow('glow.fire', e.x - camX, e.y - 16 - camY, 0.4 + flick);
      else if (e.kind === 'shrine' && e.lit) this.r.glow(isAu ? 'glow.sun' : 'glow.fire', e.x + (isAu ? 0 : 6) - camX, e.y - 24 - camY, (isAu ? 0.42 : 0.55) + flick * 2);
      else if (!isAu && (e.glow || e.kind === 'tablet') && !this.gongHidden(e)) this.r.glow('glow.soul', e.x - camX, e.y - 6 - camY, 0.35 + Math.sin(t * 2 + e.phase) * 0.1);
    }
    this.loot.drawGlows(this.r, camX, camY, t);

    // Fog drifting along the ground outdoors (Feilheim only; Aurelheim is bright sunlit air)
    if (area.outdoor && !isAu) {
      const fog = this.img.fog;
      const fy = this.groundScreenY(camY) - 64;
      const off = ((camX * 1.2 + t * 6) % fog.width + fog.width) % fog.width;
      ctx.globalAlpha = 0.6;
      for (let x = -off; x < w; x += fog.width) ctx.drawImage(fog, Math.round(x), fy);
      ctx.globalAlpha = 1;
      // Nearest the eye, well under the ground's edge: grass and old stones in shadow (T-170). Not where the ground is dug.
      if (this.img.scenery && FOREGROUND.has(area.id)) drawForeground(ctx, this.img.scenery.props, w, camX, Math.max(h - 34, this.groundScreenY(camY) + 6));
    }

    // Prompt over the nearest interactable
    const near = this.host.near;
    if (near && !this.host.uiBusy) {
      const bob = Math.round(Math.sin(t * 5) * 1.5);
      const over = near.kind === 'door' ? near.y - 42 : area.counter ? near.y - 47 : near.y - near.h - 6;
      // Clear of the wanderer's helm, who stands on the same ground (T-172). What hangs or floats is above it already.
      const top = near.kind === 'crow' || near.kind === 'wisp' || near.kind === 'portrait' ? over : Math.min(over, near.y - 38);
      if (this.host.usingPad) ctx.drawImage(this.img.padPrompt, Math.round(near.x - 4 - camX), Math.round(top - 9 + bob - camY));
      else this.r.draw(this.host.isTouch ? 'prompt.0' : 'prompt.1', near.x - 4 - camX, top - 9 + bob - camY);
    }

    this.host.drawAils?.(camX, camY);

    // Vignette (Feilheim only; subtle sunlit softness in Aurelheim), wound sting, defeat dimming & fades.
    if (!isAu) {
      if (!this.vignette) this.vignette = this.makeVignette(w, h, 'rgba(5,6,9,0)', 'rgba(5,6,9,0.55)');
      ctx.drawImage(this.vignette, 0, 0);
    }
    const low = this.combat.hp === 1 && !this.combat.dying && !defeatSeq && (crypt || isAu) ? 0.18 + Math.sin(t * 4) * 0.08 : 0;
    // The defeat overlay already shades the edges. Leave the throwers visible through it.
    const heckling = !reduced && area.id === 'colosseum' && this.host.volley?.tomatoes;
    const sting = Math.max(low, this.combat.hurtFlash, this.combat.dying && !heckling ? Math.min(0.85, this.combat.dying.t * 0.6) : 0);
    if (sting > 0) {
      if (!this.hurtVignette) this.hurtVignette = this.makeVignette(w, h, 'rgba(98,36,39,0)', 'rgba(98,36,39,0.85)');
      ctx.globalAlpha = Math.min(1, sting);
      ctx.drawImage(this.hurtVignette, 0, 0);
      ctx.globalAlpha = 1;
    }

    if (heckling && this.host.volley) drawTomatoes(ctx, this.host.volley, camX, camY);

    // Cinematic Defeat Sequence atmospheric haze: courtyard loses clarity while King Aldric's crimson eyes stay dominant!
    if (defeatSeq && defeatSeq.stage !== 'overwhelm') {
      const veil = defeatSeq.stage === 'fall' ? Math.min(0.45, defeatSeq.t * 0.38) : 0.48;
      ctx.fillStyle = `rgba(14, 12, 18, ${veil.toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
      const aldric = this.host.aldric;
      if (aldric) {
        // Re-emphasize King Aldric's unmistakable crimson gaze above the dimming haze
        const ex = aldric.x + aldric.facing * 2 - camX;
        const ey = aldric.y - 42 - camY;
        this.r.glow('glow.crimson', ex, ey, 0.85);
        ctx.fillStyle = '#FF5C6E';
        ctx.fillRect(Math.round(ex - 2), Math.round(ey), 2, 1);
        ctx.fillRect(Math.round(ex + 1), Math.round(ey), 2, 1);
      }
    }

    const overwhelmFlash = this.host.overwhelmFlash;
    if (overwhelmFlash > 0) {
      ctx.globalAlpha = Math.min(0.92, overwhelmFlash);
      ctx.fillStyle = '#FFF5D4';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    const fade = this.host.fade;
    if (fade.a > 0) {
      ctx.globalAlpha = fade.a;
      ctx.fillStyle = this.host.fadeColor;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    // Distant echo ("Wake up.") over darkness before awakening in Feilheim
    const echoText = this.host.echoText;
    const echoAlpha = this.host.echoAlpha;
    if (echoText && echoAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, echoAlpha);
      ctx.font = ECHO_FONT;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#E8E3D1';
      ctx.fillText(echoText, Math.round(w / 2), Math.round(h / 2));
      ctx.restore();
    }
    this.tendChunks(camX, camY);
  }

  private makeVignette(w: number, h: number, inner: string, outer: string): HTMLCanvasElement {
    const c = this.host.createCanvas(w, h);
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.75);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    return c;
  }
}
