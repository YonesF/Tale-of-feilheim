/**
 * Draws the expanded Hollow Crypt (Realm I) bestiary sprites and scratch-built PixelFX effects:
 *   - `public/art/crypt-foes.png`: 3 rows × 22 frames (88×64, feet at y=62; T-172, T-173) for Ashen Acolyte, Crypt Wraith, Oathbound Sentinel
 *   - `src/game/world/crypt-fx.png`: 19 bespoke PixelFX animations baked by `scripts/bake-crypt-fx.mjs`
 *
 * Pure canvas rendering with cached white hit-flash sheets; safe to import in Node tests (no-op when `art` is null).
 */
import type { Renderer } from '../engine/core.ts';
import type { Box } from '../combat/types.ts';
import type { AshenAcolyte, CryptFoe, CryptWraith, OathboundSentinel } from '../combat/crypt-foes.ts';
import type { Guardian } from '../combat/foes.ts';
import { CRYPT_FX, CRYPT_FX_ROWS, type CryptFxId } from '../data/crypt-fx.ts';
import { ASHEN_ACOLYTE, CRYPT_WRAITH, GUARDIAN, OATHBOUND } from '../data/feilheim.ts';
import { dangerBox, dangerRing } from './warning.ts';

type Ink = CanvasRenderingContext2D;

export interface CryptSheets {
  foes: HTMLImageElement;
  fx: HTMLImageElement;
}

const CELL_W = 88;
const CELL_H = 64;
const CELL_FEET = 62;

const EMBER_WARN = '#f6b462';
const CRIMSON_WARN = '#c45a47';
const MYSTIC_WARN = '#b49ed4';

let art: CryptSheets | null = null;
const whites = new Map<HTMLImageElement, HTMLCanvasElement>();

/** Hands over the decoded Realm I sheets once when the game loads; nothing draws before that. */
export function setCryptArt(sheets: CryptSheets): void {
  art = sheets;
  whites.clear();
}

function whiteOf(sheet: HTMLImageElement): HTMLCanvasElement {
  let c = whites.get(sheet);
  if (!c) {
    c = document.createElement('canvas');
    c.width = sheet.width;
    c.height = sheet.height;
    const g = c.getContext('2d')!;
    g.drawImage(sheet, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#f6f1e6';
    g.fillRect(0, 0, c.width, c.height);
    whites.set(sheet, c);
  }
  return c;
}

/** Draws one frame of a baked Realm I PixelFX effect anchored at screen pixel (x, y). */
export function drawCryptFx(g: Ink, id: CryptFxId, x: number, y: number, t: number, flip = false, alpha = 1): void {
  if (!art || alpha <= 0) return;
  const f = CRYPT_FX[id];
  let n = Math.floor(Math.max(0, t) * f.fps);
  if (f.loop) n %= f.frames;
  else if (n >= f.frames) return;
  g.globalAlpha = Math.min(1, alpha);
  if (flip) {
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.scale(-1, 1);
    g.drawImage(art.fx, n * f.w, CRYPT_FX_ROWS[id], f.w, f.h, -f.ox, -f.oy, f.w, f.h);
    g.restore();
  } else {
    g.drawImage(art.fx, n * f.w, CRYPT_FX_ROWS[id], f.w, f.h, Math.round(x) - f.ox, Math.round(y) - f.oy, f.w, f.h);
  }
  g.globalAlpha = 1;
}

function bar(g: Ink, color: string, x: number, y: number, w: number, h: number, a = 1): void {
  g.globalAlpha = a;
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  g.globalAlpha = 1;
}

/** The ground a blow will take, at its exact edges. */
function warnBracket(g: Ink, box: Box, camX: number, camY: number, color: string, k: number): void {
  dangerBox(g, box.x - camX, box.y - camY, box.w, box.h, color, k);
}

function drawSpriteCell(
  g: Ink,
  row: number,
  col: number,
  x: number,
  y: number,
  flip: boolean,
  alpha: number,
  flash: number,
): void {
  if (!art || alpha <= 0) return;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  if (flip) g.scale(-1, 1);
  g.globalAlpha = alpha;
  g.drawImage(art.foes, col * CELL_W, row * CELL_H, CELL_W, CELL_H, -CELL_W / 2, -CELL_FEET, CELL_W, CELL_H);
  if (flash > 0) {
    g.globalAlpha = Math.min(1, flash * 9) * alpha;
    g.drawImage(whiteOf(art.foes), col * CELL_W, row * CELL_H, CELL_W, CELL_H, -CELL_W / 2, -CELL_FEET, CELL_W, CELL_H);
  }
  g.restore();
}

/** Draws an expanded Hollow Crypt foe, its exact warning telegraph, and its scratch-built PixelFX. */
export function drawCryptFoe(r: Renderer, foe: CryptFoe, camX: number, camY: number, time: number): void {
  if (!art) return;
  const g = r.ctx;
  const sx = foe.x - camX;
  const sy = foe.y - camY + 1;
  const flip = foe.facing < 0;

  // 1. Pre-body ground telegraphs & mist origins
  if (foe.kind === 'ashen-acolyte') {
    const a = foe as AshenAcolyte;
    if (a.state === 'pillarWarn') {
      const k = a.t / ASHEN_ACOLYTE.pillar.warn;
      for (const z of a.zones()) if (z.h > 20) warnBracket(g, z, camX, camY, EMBER_WARN, k);
      drawCryptFx(g, 'ashRune', a.pillarX - camX, a.pillarY - camY + 1, a.t, false, 0.95);
    }
  } else if (foe.kind === 'crypt-wraith') {
    const w = foe as CryptWraith;
    if (w.state === 'blinkFade') {
      drawCryptFx(g, 'wraithMist', w.fadeX - camX, w.fadeY - camY - 6, w.t, flip, 1);
      drawCryptFx(g, 'wraithOmen', w.blinkX - camX, w.blinkY - camY - 6, w.t, false, 0.95);
      // Floor shimmer under omen so player immediately tracks destination
      const k = Math.min(1, w.t / CRYPT_WRAITH.blink.fadeDuration);
      bar(g, MYSTIC_WARN, w.blinkX - camX - 10, w.blinkY - camY - 1, 20, 2, 0.45 + 0.45 * k);
    } else if (w.state === 'reapWarn') {
      const k = w.t / CRYPT_WRAITH.reap.warn;
      for (const z of w.zones()) warnBracket(g, z, camX, camY, MYSTIC_WARN, k);
    }
  } else if (foe.kind === 'oathbound') {
    const o = foe as OathboundSentinel;
    if (o.state === 'cleaveWarn') {
      const k = o.t / OATHBOUND.cleave.warn;
      for (const z of o.zones()) warnBracket(g, z, camX, camY, CRIMSON_WARN, k);
    } else if (o.state === 'fissureWarn') {
      const k = o.t / OATHBOUND.fissure.warn;
      for (const z of o.zones()) warnBracket(g, z, camX, camY, EMBER_WARN, k);
      for (const pt of o.fissurePts) {
        drawCryptFx(g, 'ashRune', pt[0] - camX, pt[1] - camY + 1, o.t, false, 0.9);
      }
    }
  }

  // 2. Body sprite cell
  let bodyAlpha = 1;
  let bobY = 0;
  let shudder = 0;
  if (foe.dead) {
    const dur =
      foe.kind === 'ashen-acolyte'
        ? ASHEN_ACOLYTE.hit.dyingDuration
        : foe.kind === 'crypt-wraith'
          ? CRYPT_WRAITH.hit.dyingDuration
          : OATHBOUND.hit.dyingDuration;
    bodyAlpha = Math.max(0, 1 - Math.max(0, foe.t - dur * 0.45) / (dur * 0.55));
  } else if (foe.kind === 'crypt-wraith') {
    const w = foe as CryptWraith;
    if (w.state === 'blinkFade') bodyAlpha = Math.max(0, 1 - w.t / 0.18);
    else if (w.state === 'blinkAppear') bodyAlpha = Math.min(1, w.t / CRYPT_WRAITH.blink.appearDuration);
    if (!foe.reduced && w.state !== 'blinkFade') bobY = Math.round(Math.sin(time * 3.2 + w.clock * 0.2) * 1.5);
  }
  if (!foe.reduced && !foe.dead && foe.state.endsWith('Warn') && foe.t > 0.28) {
    shudder = Math.round(Math.sin(time * 55));
  }

  drawSpriteCell(g, foe.sheetRow, foe.frameIndex(), sx + shudder, sy + bobY, flip, bodyAlpha, foe.flash);

  // 3. Foreground PixelFX (projectiles, slashes, pillars, spikes, mist bursts)
  if (foe.kind === 'ashen-acolyte') {
    const a = foe as AshenAcolyte;
    if (a.state === 'boltWarn') {
      drawCryptFx(g, 'cinderGather', sx + a.facing * 13, sy - 25, a.t, flip, 1);
    }
    if (a.orb) {
      drawCryptFx(g, 'cinderOrb', a.orb.x - camX, a.orb.y - camY, a.orb.t, a.orb.dir < 0, 1);
    }
    // What a blow leaves behind burns out over the rest that follows it.
    if (a.state === 'pillarStrike' || (a.state === 'recover' && !a.threwBolt)) drawCryptFx(g, 'emberPillar', a.pillarX - camX, a.pillarY - camY + 1, a.state === 'recover' ? ASHEN_ACOLYTE.pillar.strike + a.t : a.t, false, 1);
  } else if (foe.kind === 'crypt-wraith') {
    const w = foe as CryptWraith;
    if (w.state === 'blinkAppear') {
      drawCryptFx(g, 'wraithMist', sx, sy - 6, w.t, flip, 1);
    } else if (w.state === 'reapStrike' || w.state === 'recover') {
      drawCryptFx(g, 'soulScythe', sx + w.facing * 18, sy - 16, w.state === 'recover' ? CRYPT_WRAITH.reap.strike + w.t : w.t, flip, 1);
    }
  } else if (foe.kind === 'oathbound') {
    const o = foe as OathboundSentinel;
    const rests = o.state === 'recover';
    if (o.state === 'cleaveStrike' || (rests && !o.spentPts.length)) {
      drawCryptFx(g, 'cinderCleave', sx + o.facing * 20, sy - 1, rests ? OATHBOUND.cleave.strike + o.t : o.t, flip, 1);
    } else if (o.state === 'fissureStrike' || rests) {
      const { every, live } = OATHBOUND.fissure;
      const pts = rests ? o.spentPts : o.fissurePts;
      const since = rests ? every * (pts.length - 1) + live + o.t : o.t;
      pts.forEach((pt, i) => {
        const localT = since - i * every;
        if (localT >= 0) drawCryptFx(g, 'emberSpike', pt[0] - camX, pt[1] - camY + 1, localT, false, 1);
      });
    }
  }
}

/** Draws all baked PixelFX and ground warning telegraphs for the Forgotten Guardian boss. */
export function drawGuardianFx(r: Renderer, boss: Guardian, camX: number, camY: number, _time: number): void {
  if (!art || boss.state === 'dormant' || boss.state === 'defeated') return;
  const g = r.ctx;
  const tempo = boss.phase2 ? GUARDIAN.phase2.tempoMultiplier : 1;

  // 1. Active wind-up telegraphs (drawn cleanly before impact)
  if (boss.state === 'leapWind' || boss.state === 'leap') {
    const k =
      boss.state === 'leapWind'
        ? boss.t / (GUARDIAN.leap.windupDuration * tempo)
        : 0.65 + 0.35 * Math.min(1, boss.t / GUARDIAN.leap.flightDuration);
    const { blastHalfWidth, blastHeight } = GUARDIAN.leap;
    warnBracket(
      g,
      { x: boss.leapTargetX - blastHalfWidth, y: boss.floorY - blastHeight, w: blastHalfWidth * 2, h: blastHeight },
      camX,
      camY,
      CRIMSON_WARN,
      k,
    );
    drawCryptFx(g, 'craterMark', boss.leapTargetX - camX, boss.floorY - camY + 1, boss.clock, false, 1);
  }

  if (boss.state === 'pillarWind') {
    const dur = boss.pillarBeat > 0 ? GUARDIAN.pillar.beatGap : GUARDIAN.pillar.windupDuration * tempo;
    const k = boss.t / dur;
    const { width, height } = GUARDIAN.pillar;
    for (const px of boss.pillarXs) {
      warnBracket(g, { x: px - width / 2, y: boss.floorY - height, w: width, h: height }, camX, camY, EMBER_WARN, k);
      drawCryptFx(g, 'ashRune', px - camX, boss.floorY - camY + 1, boss.t, false, 1);
    }
  }

  if (boss.state === 'novaWind') {
    const k = boss.t / (GUARDIAN.nova.windupDuration * tempo);
    const nx = boss.x - camX;
    const ny = boss.y - camY - 24;
    dangerRing(g, nx, ny, GUARDIAN.nova.radius, EMBER_WARN, k);
    drawCryptFx(g, 'cruciblePull', nx, ny, boss.t, false, 1);
  }

  // 2. Looping state FX (charge wake & roar shockwave)
  if (boss.state === 'charge') {
    drawCryptFx(g, 'guardCharge', boss.x - boss.facing * 10 - camX, boss.y - camY + 1, boss.t, boss.facing < 0, 1);
  }
  if (boss.state === 'roar') {
    drawCryptFx(g, 'guardRoar', boss.x - camX, boss.y - camY - 26, boss.t, false, 1);
  }

  // 3. One-shot impact FX (continues playing its fade tail smoothly into recovery)
  if (boss.fxKind) {
    if (boss.fxKind === 'pyrePillar') {
      for (const px of boss.fxPillars) {
        drawCryptFx(g, 'pyrePillar', px - camX, boss.floorY - camY + 1, boss.fxT, false, 1);
      }
    } else {
      drawCryptFx(g, boss.fxKind, boss.fxX - camX, boss.fxY - camY + 1, boss.fxT, boss.fxFlip, 1);
    }
  }

  // 4. Phase II Crucible Nova ember shards
  for (const s of boss.shards) {
    drawCryptFx(g, 'emberShard', s.x - camX, s.y - camY, s.t, s.vx < 0, 1);
  }
}
