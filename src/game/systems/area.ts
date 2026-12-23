/**
 * Current area physics grid, tile legend/scan, crypt rims, random entity groups,
 * ground queries, hollow wall and illusory wall (T-027, D-031): owns area-grid
 * state and dynamic tiles behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim or world/areas.ts.
 */
import { Cell, type Body, type TileMap } from '../engine/physics.ts';
import type { Renderer } from '../engine/core.ts';
import type { Feel } from '../engine/feel.ts';
import type { Lighting } from '../engine/light.ts';
import { BLADE } from '../data/player.ts';
import { overlap, type Box } from '../combat/types.ts';
import type { AreaDef, EntityDef } from '../world/types.ts';
import { layStone } from '../world/scenery.ts';
import type { PlayerAttack } from './player.ts';
import type { Save } from './save.ts';
import type { Sfx } from '../../scripts/sound.ts';
import type { Rng } from '../engine/rng.ts';

export interface DynamicTile {
  c: number;
  r: number;
  ch: string;
}

export interface CrackedWall {
  hits: number;
  broken: boolean;
  shake: number;
}

/** Side-effect and live game-state host provided by Game (stubbed in Node tests). */
export interface AreaHost {
  sfx(name: Sfx): void;
  /** Hollow wall stone bursts (Game supplies STONE and applies reduced-motion count halving). */
  stoneBurst(x: number, y: number, n: number, speed: number, kind: 4, life: number): void;
  emitParticle(x: number, y: number, vx: number, vy: number, life: number, color: string, size: number, kind: 1): void;
  writeSave(): void;
  unlockOssuary(): void;
  unlockIllusory(): void;
  addCrumble(c: number, r: number): void;
  addSpike(c: number, r: number, timed: boolean): void;
  spikePhase(c: number): 0 | 1 | 2;
  isGateClosed(col: number): boolean;
  /** Gameplay randomness (T-011): which members of each random group appear. */
  readonly rng: Rng;
}

/**
 * Pure tile-to-cell legend shared across every area theme (TD-006).
 * Unknown characters default to Cell.Air.
 */
/** Solid tiles of the dig site beyond soil, rock and ward stone: ground the pick breaks, and what is built there. */
const DUG_SOLID = 'okuivehsjcxyz';

export function cellOfTile(
  ch: string,
  theme: AreaDef['theme'],
  opts?: { crackedBroken?: boolean; gateClosed?: boolean },
): Cell {
  if (ch === '#' || ch === 'B' || ch === 'F' || ch === 'P' || ch === 'M' || ch === 'R') {
    return theme === 'aurelheim' && ch === 'F' ? Cell.Air : Cell.Solid;
  }
  if (ch === '=' || ch === 'C' || ch === 'p') return Cell.OneWay;
  // The dig site's soil, rock and ward stone (T-055).
  if (ch === 'd' || ch === 'r' || ch === 'w') return Cell.Solid;
  // The Undercroft's roots, bone and ore veins, and the blocks and bricks built there (T-059, T-063); the stations
  // (n, f, a) stand open.
  if (DUG_SOLID.includes(ch)) return Cell.Solid;
  if (ch === 'K' || ch === 'T') return Cell.Solid;
  if (ch === 'X') return opts?.crackedBroken ? Cell.Air : Cell.Solid;
  if (ch === 'G') return opts?.gateClosed ? Cell.Solid : Cell.Air;
  return Cell.Air;
}

export class AreaGrid {
  readonly body: Body;
  readonly feel: Feel;
  readonly save: Save;
  readonly tileSize: number;
  readonly host: AreaHost;

  cells = new Uint8Array(0);
  map: TileMap;
  /** Dynamic tiles drawn every frame: illusory wall, cracked wall, timed spikes. */
  dyn: DynamicTile[] = [];
  cracked: CrackedWall = { hits: 0, broken: false, shake: 0 };
  rims: Array<[number, number, number]> = [];
  illusoryFound = false;
  /** Outside the kingdom: the wanderer is in, or has just been in, the false stone nearby (T-142). */
  seenThrough = false;

  constructor(body: Body, feel: Feel, save: Save, tileSize: number, host: AreaHost) {
    this.body = body;
    this.feel = feel;
    this.save = save;
    this.tileSize = tileSize;
    this.host = host;
    this.map = { cols: 0, rows: 0, size: tileSize, cell: () => Cell.Air };
  }

  /**
   * Resets cells/dyn/cracked, scans tiles in row-major order, builds the live TileMap,
   * computes crypt lit rims, shuffles random groups and returns the kept entity defs.
   */
  build(area: AreaDef): EntityDef[] {
    const T = this.tileSize;
    const cols = area.cols;
    this.cells = new Uint8Array(cols * area.rows);
    this.dyn = [];
    this.seenThrough = false;
    this.cracked = { hits: 0, broken: this.save.progress.flags.ossuary, shake: 0 };

    for (let r = 0; r < area.rows; r++) {
      for (let c = 0; c < cols; c++) {
        const ch = area.tiles[r][c];
        const cell = cellOfTile(ch, area.theme, {
          crackedBroken: this.cracked.broken,
          gateClosed: ch === 'G' ? this.host.isGateClosed(c) : false,
        });
        if (ch === 'C') {
          this.host.addCrumble(c, r);
        } else if (ch === 'X') {
          if (!this.cracked.broken) this.dyn.push({ c, r, ch });
        } else if (ch === '^') {
          this.host.addSpike(c, r, false);
        } else if (ch === 't') {
          this.host.addSpike(c, r, true);
          this.dyn.push({ c, r, ch });
        } else if (ch === 'I') {
          this.dyn.push({ c, r, ch });
        }
        this.cells[r * cols + c] = cell;
      }
    }
    this.map = { cols, rows: area.rows, size: T, cell: (c, r) => this.cells[r * cols + c] as Cell };

    // In the crypt's dark, the top edge of every surface you can stand on catches a little light.
    this.rims = [];
    if (area.theme === 'crypt') {
      const open = (ch: string | undefined) => ch === '.' || ch === '^' || ch === 't';
      for (let r = 1; r < area.rows; r++) {
        let start = -1;
        for (let c = 0; c <= cols; c++) {
          const ch = area.tiles[r][c];
          const stand = c < cols && (ch === '#' || ch === 'B' || ch === '=') && open(area.tiles[r - 1][c]);
          if (stand && start < 0) start = c;
          else if (!stand && start >= 0) {
            this.rims.push([start * T, r * T, (c - start) * T]);
            start = -1;
          }
        }
      }
    }

    // Entities; random groups keep only some of their members on each visit.
    const keep = new Set<EntityDef>();
    for (const [group, n] of Object.entries(area.groups ?? {})) {
      const members = area.entities.filter((e) => e.group === group);
      for (let i = members.length - 1; i > 0; i--) {
        const j = Math.floor(this.host.rng.next() * (i + 1));
        [members[i], members[j]] = [members[j], members[i]];
      }
      members.slice(0, n).forEach((e) => keep.add(e));
    }
    return area.entities.filter((e) => !e.group || keep.has(e));
  }

  /**
   * Top of the first floor beneath open air (skips ceilings), looking down from `fromRow` (T-053: tall areas).
   * Given a body's height `h`, the floor must also leave that body room to stand, and a spawn buried under
   * blocks the wanderer set down stands on top of them rather than inside or beneath them (BUG-006).
   */
  groundBelow(x: number, fromRow = 1, h = 0): number {
    const T = this.tileSize;
    const col = Math.floor(x / T);
    const solid = (r: number): boolean => r >= 0 && this.map.cell(col, r) === Cell.Solid;
    const room = Math.max(1, Math.ceil(h / T));
    let from = Math.max(1, fromRow);
    if (h > 0 && solid(from)) while (from > 1 && solid(from - 1)) from--;
    const fits = (r: number): boolean => {
      for (let k = 1; k <= room; k++) if (solid(r - k)) return false;
      return true;
    };
    for (let r = from; r < this.map.rows; r++) {
      if (!solid(r)) continue;
      if (fits(r)) return r * T;
      // No room under what was built over it: stand on the nearest floor above that has room, rather than
      // through the ground into a cave or the ward stone (BUG-006).
      if (h > 0) for (let u = r - 1; u >= 1; u--) if (solid(u) && fits(u)) return u * T;
    }
    return this.map.rows * T;
  }

  solidAt(x: number, y: number): boolean {
    const T = this.tileSize;
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (c < 0 || c >= this.map.cols) return true;
    if (r < 0) return false;
    if (r >= this.map.rows) return true;
    return this.cells[r * this.map.cols + c] === Cell.Solid;
  }

  groundAt(x: number, y: number): boolean {
    const T = this.tileSize;
    const c = Math.floor(x / T);
    const r = Math.floor(y / T);
    if (c < 0 || c >= this.map.cols || r >= this.map.rows) return true;
    if (r < 0) return false;
    return this.cells[r * this.map.cols + c] !== Cell.Air;
  }

  /** Strikes the hollow wall once per swing when unbroken and overlapping any 'X' tile. */
  strikeHollowWall(box: Box, a: PlayerAttack): void {
    const T = this.tileSize;
    if (!this.cracked.broken && !a.hit.has(this.cracked)) {
      for (const d of this.dyn) {
        if (d.ch !== 'X' || !overlap(box, { x: d.c * T, y: d.r * T, w: T, h: T })) continue;
        a.hit.add(this.cracked);
        this.hitWall();
        break;
      }
    }
  }

  /** Applies one blade hit to the hollow wall and shatters it on BLADE.crackedWallHits. */
  hitWall(): void {
    const T = this.tileSize;
    const c = this.cracked;
    c.hits++;
    c.shake = 0.2;
    this.host.sfx('hit');
    this.feel.stop(0.05);
    this.feel.shake(0.15);
    const wall = this.dyn.find((d) => d.ch === 'X');
    if (wall) this.host.stoneBurst(wall.c * T + 8, wall.r * T + 24, 8, 90, 4, 0.7);
    if (c.hits < BLADE.crackedWallHits) return;
    c.broken = true;
    for (const d of this.dyn) {
      if (d.ch === 'X') {
        this.cells[d.r * this.map.cols + d.c] = Cell.Air;
        this.host.stoneBurst(d.c * T + 8, d.r * T + 8, 12, 120, 4, 1);
      }
    }
    this.dyn = this.dyn.filter((d) => d.ch !== 'X');
    this.save.progress.flags.ossuary = true;
    this.host.writeSave();
    this.host.sfx('crumble');
    this.feel.shake(0.4);
    this.host.unlockOssuary();
  }

  /** Ticks the hollow wall hit-shake timer on scaled dt. */
  tickWallShake(sdt: number): void {
    if (this.cracked.shake > 0) this.cracked.shake -= sdt;
  }

  /** Dust sifting from the hollow wall (draws once per frame while unbroken, in every area). */
  emitHollowWallDust(dt: number, rate: number): void {
    const T = this.tileSize;
    if (!this.cracked.broken && Math.random() < dt * 1.2 * rate) {
      for (const d of this.dyn) {
        if (d.ch === 'X' && d.r === 5 && Math.abs(d.c * T - this.body.x) < 200) {
          this.host.emitParticle(d.c * T + 4 + Math.random() * 8, d.r * T + 15, 0, 10, 1.4, '#6a6976', 1, 1);
        }
      }
    }
  }

  /** Reveals the kingdom's illusory wall once the player's centre enters an 'I' tile. */
  checkIllusoryWall(area: AreaDef): void {
    if (area.id !== 'kingdom') {
      const T = this.tileSize;
      const c = Math.floor((this.body.x + this.body.w / 2) / T);
      const r = Math.floor((this.body.y + this.body.h / 2) / T);
      const inside = area.tiles[r]?.[c] === 'I';
      if (inside && !this.seenThrough) this.host.sfx('door');
      this.seenThrough = inside || (this.seenThrough && this.dyn.some((d) => d.ch === 'I' && Math.abs(d.c - c) < 22 && Math.abs(d.r - r) < 10));
      return;
    }
    if (!this.illusoryFound) {
      const T = this.tileSize;
      const p = this.body;
      const col = Math.floor((p.x + p.w / 2) / T);
      const row = Math.floor((p.y + p.h / 2) / T);
      if (area.tiles[row]?.[col] === 'I') {
        this.illusoryFound = true;
        this.host.unlockIllusory();
        this.host.sfx('door');
      }
    }
  }

  /** Draws visible dynamic tiles ('I', 'X', 't') in dyn order. */
  drawDynamicTiles(r: Renderer, area: AreaDef, camX: number, camY: number, time: number, reduced: boolean, stone?: HTMLImageElement): void {
    const T = this.tileSize;
    const w = r.w;
    for (const d of this.dyn) {
      if (!(d.c * T > camX - T && d.c * T < camX + w + T)) continue;
      const x = d.c * T - camX;
      const y = d.r * T - camY;
      const q = (d.r & 1) * 2 + (d.c & 1);
      if (d.ch === 'I') {
        if (stone) {
          // The wall that is not there is laid in the same stone as the walls that are (T-170).
          const seen = area.id === 'kingdom' ? this.illusoryFound : this.seenThrough;
          r.ctx.globalAlpha = seen ? 0.45 : 1;
          layStone(r.ctx, stone, area, d.c, d.r, x, y);
          r.ctx.globalAlpha = 1;
          continue;
        }
        r.draw(
          this.tileArtAbove(area, d.c, d.r) ? `tile.crypt-floor-${(d.c * 7 + d.r * 3) % 3}` : `tile.crypt-wall-2-${q}`,
          x,
          y,
          false,
          (area.id === 'kingdom' ? this.illusoryFound : this.seenThrough) ? 0.45 : 1,
        );
      } else if (d.ch === 'X') {
        const jitter = this.cracked.shake > 0 && !reduced ? Math.round(Math.sin(time * 80)) : 0;
        r.draw(`tile.crypt-cracked-${this.cracked.hits > 0 ? 1 : 0}`, x + jitter, y);
      } else if (d.ch === 't') {
        const phase = this.host.spikePhase(d.c);
        const rattle = phase === 1 && !reduced ? Math.round(Math.sin(time * 70)) : 0;
        r.draw(`tile.spikes-${phase}`, x + rattle, y + T - 12);
      }
    }
  }

  /** Adds the hollow wall's row-4 glint light to the crypt darkness pass when unbroken. */
  addWallLight(L: Lighting, camX: number, camY: number): void {
    const T = this.tileSize;
    if (!this.cracked.broken) {
      for (const d of this.dyn) {
        if (d.ch === 'X' && d.r === 4) L.light(d.c * T + 8 - camX, d.r * T + 8 - camY, 14, 0.35);
      }
    }
  }

  /** Adds visible crypt surface rims to the darkness pass before Traps.drawRims(). */
  drawRims(L: Lighting, camX: number, camY: number, w: number, rimStrength: number): void {
    for (const [x, y, len] of this.rims) {
      if (x + len > camX && x < camX + w) L.edge(x - camX, y - camY, len, rimStrength);
    }
  }

  private tileArtAbove(area: AreaDef, c: number, r: number): boolean {
    const above = area.tiles[r - 1]?.[c] ?? '.';
    return above === '.' || above === '=';
  }
}
