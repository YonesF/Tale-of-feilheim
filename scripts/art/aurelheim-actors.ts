/**
 * Aurelheim's Royal Order and its king (T-049, D-040): the Royal Swordsman, Royal Sentinel, Dawn Archer, Gilded
 * Champion and King Aldric, plus their light-magic effects.
 *
 * Light fantasy, drawn clean: ivory and gold armour, sky-blue cloth, warm highlights and soft shadows, lit from the
 * upper right (the sun, and the way every sprite faces). Each part is shaded on its own ramp and outlined in the
 * darkest shade of that ramp (a coloured outline, `selout()`), never in black. Crimson is kept for the corruption only:
 * the knights' visor glints and Aldric's eyes, jewel and Phase II magic.
 *
 * Sizes, frame names, frame counts and the feet line are exactly those of T-043's sprites, so every hitbox, timing
 * and telegraph is unchanged; only the drawing is new.
 */
import { Pixmap, bayer, withAlpha, type Color } from '../lib/pixmap.ts';
import { RUN_FRAMES, gait, joint } from '../../src/game/world/gait.ts';
import { A } from './aurelheim-palette.ts';
import { CLOTH, CRIM, GOLD, HAIR, IVORY, LEATHER, SKIN, STEEL, clamp, cyl, dome, ellipse, limb, selout, tone, type Ramp } from './aurelheim-paint.ts';

/**
 * A sword held at (hx, hy) pointing at (tx, ty): a two-tone blade with a fuller and a lit edge, a gold crossguard
 * across the blade at the hand, a leather grip and a gold pommel behind the hand. `glint` puts a star on the tip.
 */
function sword(img: Pixmap, hx: number, hy: number, tx: number, ty: number, blade: Ramp, wide: number, glint = false): void {
  const len = Math.hypot(tx - hx, ty - hy) || 1;
  const ux = (tx - hx) / len;
  const uy = (ty - hy) / len;
  const px = -uy;
  const py = ux;
  const n = blade.length;
  // Blade: the dark back edge, the body, the fuller and the bright cutting edge on the sun's side.
  for (let i = 1; i <= len; i++) {
    const x = hx + ux * i;
    const y = hy + uy * i;
    const taper = i > len - 2 ? 0 : wide;
    for (let k = -taper; k <= taper; k += 0.5) img.set(Math.round(x + px * k), Math.round(y + py * k), blade[n - 3]);
    img.set(Math.round(x + px * -taper), Math.round(y + py * -taper), blade[n - 4]);
    img.set(Math.round(x), Math.round(y), blade[n - 2]);
    img.set(Math.round(x + px * taper * 0.9), Math.round(y + py * taper * 0.9), blade[n - 1]);
  }
  // Crossguard, grip, pommel.
  for (let k = -2.2; k <= 2.2; k += 0.5) img.set(Math.round(hx + ux + px * k), Math.round(hy + uy + py * k), k > 0 ? A.gold5 : A.gold3);
  img.set(Math.round(hx - ux), Math.round(hy - uy), LEATHER[2]);
  img.set(Math.round(hx - ux * 2), Math.round(hy - uy * 2), A.gold4);
  if (glint) {
    img.set(Math.round(tx), Math.round(ty), A.sun4);
    img.set(Math.round(tx) - 1, Math.round(ty), withAlpha(A.gold6, 200));
    img.set(Math.round(tx) + 1, Math.round(ty), withAlpha(A.gold6, 200));
    img.set(Math.round(tx), Math.round(ty) - 1, withAlpha(A.gold6, 200));
    img.set(Math.round(tx), Math.round(ty) + 1, withAlpha(A.gold6, 200));
  }
}

/** A gauntleted hand. */
function fist(img: Pixmap, x: number, y: number, r: Ramp, base: number): void {
  dome(img, x, y, 1.6, 1.4, r, base - 1, base + 1);
}

/** A flowing cape from the shoulders down to `bottom`, fanning out behind by `fan`, with soft vertical folds and a trim. */
function cape(img: Pixmap, cx: number, top: number, bottom: number, inner: number, fan: number, r: Ramp, trim: Color, wave = 0): void {
  for (let y = top; y < bottom; y++) {
    const t = (y - top) / Math.max(1, bottom - top);
    const left = Math.round(cx - inner - fan * t - Math.sin(y * 0.45) * wave);
    const right = cx - 1;
    for (let x = left; x <= right; x++) {
      const fold = Math.sin((x - left) * 1.15 + t * 2.2) * 0.9;
      const v = 1.6 + fold + (x - left) / Math.max(1, right - left) * 1.6 - t * 0.6;
      img.set(x, y, tone(r, v, x, y));
    }
    img.set(left, y, trim);
  }
}

// ── 1. Royal Swordsman (34x30, feet at bottom centre) ─────────────────────

interface SwordPose {
  bob?: number;
  lean?: number;
  legs: [number, number];
  arm: 'rest' | 'guard' | 'windup' | 'strike' | 'follow' | 'hurt' | 'kneel';
}

/** A knight's crested helm: a steel dome, a gold brow band, a visor slit with the crimson glint, a sky-blue plume. */
function knightHelm(img: Pixmap, cx: number, top: number, plume: boolean): void {
  if (plume) {
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const x = cx - t * 6.5;
      const y = top - 3 + Math.sin(t * Math.PI) * -1.2 + t * 2.4;
      img.disc(x, y, 1.6 - t * 0.5, CLOTH[3]);
    }
    for (let i = 0; i <= 6; i++) img.set(Math.round(cx - i * 0.9), Math.round(top - 4 + i * 0.3), CLOTH[5]);
  }
  dome(img, cx + 0.3, top + 2.4, 3.7, 3.9, STEEL, 1.2, 6.2);
  // Visor plate, slit and the crimson glint.
  img.hline(cx - 1, cx + 3, top + 2, A.steel0);
  img.set(cx + 2, top + 2, A.crim3);
  img.set(cx + 3, top + 2, A.crim4);
  img.hline(cx, cx + 3, top + 3, STEEL[5]);
  img.set(cx + 3, top + 5, STEEL[2]);
  img.set(cx + 2, top + 5, STEEL[2]);
  // Gold brow band and crest ridge.
  img.hline(cx - 3, cx + 3, top - 1, A.gold3);
  img.hline(cx, cx + 2, top - 1, A.gold5);
  img.set(cx, top - 2, A.gold4);
}

function royalSwordsman(p: SwordPose): Pixmap {
  const img = new Pixmap(34, 30);
  const bob = p.bob ?? 0;
  const cx = 16 + (p.lean ?? 0);
  const top = 7 + bob;
  const [bl, fl] = p.legs;
  const kneel = p.arm === 'kneel';

  // Sky-blue cape behind, edged in gold.
  cape(img, cx - 1, top + 6, 28, 5, 3, CLOTH, A.gold3);

  // Legs: the far leg in shade, the near leg lit, gold knee cops, steel sabatons.
  if (kneel) {
    limb(img, cx - 2, 23, cx - 5, 28, 1.5, STEEL, 2);
    limb(img, cx + 2, 23, cx + 4, 28, 1.6, STEEL, 4);
  } else {
    limb(img, cx - 2, top + 14, cx - 2 + bl, 27, 1.5, STEEL, 2);
    limb(img, cx + 2, top + 14, cx + 2 + fl, 27, 1.6, STEEL, 4);
    img.set(cx - 2 + bl * 0.5, top + 17, A.gold3);
    img.set(cx + 2 + fl * 0.5, top + 17, A.gold5);
    img.rect(cx - 3 + bl, 27, 4, 2, STEEL[1]);
    img.hline(cx - 2 + bl, cx + bl, 27, STEEL[3]);
    img.rect(cx + 1 + fl, 27, 4, 2, STEEL[3]);
    img.hline(cx + 2 + fl, cx + 4 + fl, 27, STEEL[5]);
  }

  // Tabard skirt in sky blue with a gold hem and stripe.
  cyl(img, cx - 3, top + 13, 7, 6, CLOTH, 1.5, 5);
  img.hline(cx - 3, cx + 3, top + 18, A.gold3);
  img.vline(cx, top + 14, top + 18, A.gold4);

  // Cuirass: steel, with a gold sun on the chest and a gold belt.
  cyl(img, cx - 4, top + 6, 9, 8, STEEL, 1.5, 6.2, 0.4);
  img.set(cx + 1, top + 8, A.gold4);
  img.set(cx, top + 9, A.gold3);
  img.set(cx + 2, top + 9, A.gold5);
  img.set(cx + 1, top + 9, A.gold6);
  img.set(cx + 1, top + 10, A.gold3);
  img.hline(cx - 4, cx + 4, top + 13, A.gold3);
  img.hline(cx, cx + 2, top + 13, A.gold5);

  // Pauldrons: the far one in shade, the near one lit with a gold rim.
  dome(img, cx - 5, top + 7, 2.5, 2.2, STEEL, 1, 4);
  dome(img, cx + 5, top + 7, 2.8, 2.3, STEEL, 2.5, 6.5);
  img.hline(cx + 3, cx + 7, top + 9, A.gold4);

  knightHelm(img, cx, top, true);

  // Sword arm.
  const arm = (ex: number, ey: number, hx: number, hy: number) => {
    limb(img, cx + 4, top + 8, ex, ey, 1.2, STEEL, 4);
    limb(img, ex, ey, hx, hy, 1.1, STEEL, 4);
    fist(img, hx, hy, GOLD, 4);
  };
  if (p.arm === 'rest' || kneel) {
    arm(cx + 5, top + 11, cx + 7, top + 13);
    sword(img, cx + 7, top + 13, cx + 12, top + 20, STEEL, 0.6);
  } else if (p.arm === 'guard') {
    arm(cx + 6, top + 10, cx + 8, top + 10);
    sword(img, cx + 8, top + 10, cx + 9, top - 2, STEEL, 0.6);
  } else if (p.arm === 'windup') {
    arm(cx + 4, top + 4, cx + 2, top + 1);
    sword(img, cx + 2, top + 1, cx - 5, top - 6, STEEL, 0.6, true);
  } else if (p.arm === 'strike') {
    arm(cx + 7, top + 9, cx + 9, top + 9);
    sword(img, cx + 9, top + 9, cx + 17, top + 10, STEEL, 0.6, true);
  } else if (p.arm === 'follow') {
    arm(cx + 6, top + 11, cx + 8, top + 13);
    sword(img, cx + 8, top + 13, cx + 13, top + 19, STEEL, 0.6);
  } else {
    arm(cx + 6, top + 7, cx + 7, top + 5);
  }

  selout(img);
  return img;
}

export function swordsmanFrames(): Record<string, Pixmap[]> {
  return {
    idle: [royalSwordsman({ legs: [-1, 1], arm: 'rest' }), royalSwordsman({ legs: [-1, 1], arm: 'rest', bob: 1 })],
    walk: [
      royalSwordsman({ legs: [-4, 3], arm: 'rest' }),
      royalSwordsman({ legs: [-1, 1], arm: 'rest', bob: 1 }),
      royalSwordsman({ legs: [3, -4], arm: 'rest' }),
      royalSwordsman({ legs: [0, 0], arm: 'rest', bob: 1 }),
    ],
    guard: [royalSwordsman({ legs: [-2, 2], arm: 'guard', lean: -1 })],
    windup: [royalSwordsman({ legs: [-2, 2], arm: 'windup', lean: -1 })],
    strike: [
      royalSwordsman({ legs: [-4, 4], arm: 'strike', lean: 2 }),
      royalSwordsman({ legs: [-3, 3], arm: 'follow', lean: 1, bob: 1 }),
    ],
    hurt: [royalSwordsman({ legs: [-1, 1], arm: 'hurt', lean: -2 })],
    death: [
      royalSwordsman({ legs: [-1, 1], arm: 'hurt', bob: 2 }),
      royalSwordsman({ legs: [-2, 2], arm: 'kneel', bob: 5 }),
      royalSwordsman({ legs: [-2, 2], arm: 'kneel', bob: 7 }),
    ],
  };
}

// ── 2. Royal Sentinel (38x34 — Heavy Tower Shield Knight) ─────────────────

interface SentPose {
  bob?: number;
  lean?: number;
  legs: [number, number];
  shield: 'front' | 'brace' | 'pull' | 'bash' | 'open' | 'down';
}

/** The Sentinel's tower shield: a sky-blue field in a gold rim, a gold sun boss and a lit right edge. */
function towerShield(img: Pixmap, sx: number, sy: number, h: number, ward = false): void {
  cyl(img, sx, sy, 7, h, CLOTH, 1.5, 5.2, 0.3);
  for (let y = sy; y < sy + h; y++) {
    img.set(sx, y, A.gold2);
    img.set(sx + 6, y, A.gold5);
  }
  img.hline(sx, sx + 6, sy, A.gold4);
  img.hline(sx + 1, sx + 5, sy + h, A.gold3);
  img.set(sx + 3, sy + h + 1, A.gold2);
  const by = sy + Math.floor(h / 2) - 1;
  dome(img, sx + 3, by, 1.8, 2.2, GOLD, 2, 6);
  img.vline(sx + 3, sy + 2, by - 3, A.gold4);
  img.vline(sx + 3, by + 3, sy + h - 2, A.gold3);
  if (ward) for (let y = sy + 1; y < sy + h; y++) img.set(sx + 7, y, withAlpha(A.sun3, 210));
}

function royalSentinel(p: SentPose): Pixmap {
  const img = new Pixmap(38, 34);
  const bob = p.bob ?? 0;
  const cx = 17 + (p.lean ?? 0);
  const top = 7 + bob;
  const [bl, fl] = p.legs;

  // Heavy ivory cape with a gold edge.
  cape(img, cx - 2, top + 6, 31, 7, 1, IVORY, A.gold3);

  // Gilded mace in the rear hand, behind the body.
  img.line(cx - 2, top + 11, cx - 6, top + 3, A.wood2);
  img.line(cx - 1, top + 11, cx - 5, top + 3, A.wood3);
  dome(img, cx - 6, top + 2, 2.2, 2.2, GOLD, 2, 6);
  img.set(cx - 8, top + 2, A.gold3);
  img.set(cx - 6, top, A.gold5);

  // Heavy legs of plate.
  limb(img, cx - 3, top + 16, cx - 3 + bl, 31, 1.9, STEEL, 2);
  limb(img, cx + 3, top + 16, cx + 3 + fl, 31, 2, STEEL, 4);
  img.set(cx - 3 + bl * 0.5, top + 19, A.gold3);
  img.set(cx + 3 + fl * 0.5, top + 19, A.gold5);
  img.rect(cx - 5 + bl, 31, 5, 2, STEEL[1]);
  img.hline(cx - 4 + bl, cx - 2 + bl, 31, STEEL[3]);
  img.rect(cx + 1 + fl, 31, 5, 2, STEEL[3]);
  img.hline(cx + 2 + fl, cx + 4 + fl, 31, STEEL[5]);

  // Tabard skirt.
  cyl(img, cx - 3, top + 15, 7, 6, CLOTH, 1.5, 5);
  img.hline(cx - 3, cx + 3, top + 20, A.gold3);

  // Broad ivory chest plate, gold trim, and a gold sun.
  cyl(img, cx - 6, top + 6, 12, 10, IVORY, 1.2, 5.5, 0.4);
  img.hline(cx - 6, cx + 5, top + 15, A.gold3);
  img.hline(cx - 2, cx + 3, top + 15, A.gold5);
  img.hline(cx - 6, cx + 5, top + 6, A.gold4);
  img.set(cx + 1, top + 9, A.gold6);
  img.set(cx, top + 10, A.gold4);
  img.set(cx + 2, top + 10, A.gold4);
  img.set(cx + 1, top + 10, A.gold5);
  img.set(cx + 1, top + 11, A.gold3);

  // Broad gold pauldrons.
  dome(img, cx - 6, top + 7, 3.2, 2.5, GOLD, 1.5, 4.5);
  dome(img, cx + 6, top + 7, 3.3, 2.6, GOLD, 2.5, 6.5);

  // Flat-topped greathelm with a gold crown band and the crimson glint.
  cyl(img, cx - 4, top - 1, 8, 8, STEEL, 1.5, 6.2, 0.3);
  img.hline(cx - 4, cx + 3, top - 1, A.gold4);
  img.hline(cx, cx + 2, top - 1, A.gold6);
  img.hline(cx - 1, cx + 3, top + 3, A.steel0);
  img.set(cx + 1, top + 3, A.crim3);
  img.set(cx + 2, top + 3, A.crim4);
  for (let i = 0; i < 3; i++) img.set(cx + 1 + i, top + 5, STEEL[1]);
  img.vline(cx - 1, top + 4, top + 6, STEEL[2]);

  if (p.shield === 'front') towerShield(img, cx + 4, top + 7, 17);
  else if (p.shield === 'brace') towerShield(img, cx + 5, top + 6, 19, true);
  else if (p.shield === 'pull') {
    towerShield(img, cx + 1, top + 6, 17);
    img.set(cx + 8, top + 8, A.sun4);
    img.set(cx + 9, top + 9, A.gold5);
  } else if (p.shield === 'bash') {
    towerShield(img, cx + 9, top + 7, 17);
    img.vline(cx + 17, top + 9, top + 21, withAlpha(A.gold5, 220));
  } else if (p.shield === 'open') towerShield(img, cx - 8, top + 12, 13);
  else towerShield(img, cx + 2, top + 13, 12);

  selout(img);
  return img;
}

export function sentinelFrames(): Record<string, Pixmap[]> {
  return {
    idle: [royalSentinel({ legs: [-1, 1], shield: 'front' }), royalSentinel({ legs: [-1, 1], shield: 'front', bob: 1 })],
    walk: [
      royalSentinel({ legs: [-3, 2], shield: 'front' }),
      royalSentinel({ legs: [0, 0], shield: 'front', bob: 1 }),
      royalSentinel({ legs: [2, -3], shield: 'front' }),
      royalSentinel({ legs: [0, 0], shield: 'front', bob: 1 }),
    ],
    block: [royalSentinel({ legs: [-2, 2], shield: 'brace', bob: 1 })],
    windup: [royalSentinel({ legs: [-2, 1], shield: 'pull', lean: -2 })],
    bash: [
      royalSentinel({ legs: [-4, 4], shield: 'bash', lean: 3 }),
      royalSentinel({ legs: [-3, 3], shield: 'bash', lean: 2, bob: 1 }),
    ],
    recover: [royalSentinel({ legs: [-1, 2], shield: 'open', lean: 1, bob: 1 })],
    hurt: [royalSentinel({ legs: [-1, 1], shield: 'open', lean: -2 })],
    death: [
      royalSentinel({ legs: [-1, 1], shield: 'down', bob: 2 }),
      royalSentinel({ legs: [-2, 2], shield: 'down', bob: 5 }),
      royalSentinel({ legs: [-2, 2], shield: 'down', bob: 7 }),
    ],
  };
}

// ── 3. Dawn Archer (30x30 — Ranged Light-Armored Scout) ───────────────────

interface ArcherPose {
  bob?: number;
  lean?: number;
  legs: [number, number];
  bow: 'rest' | 'draw1' | 'draw2' | 'fire' | 'hurt';
}

function dawnArcher(p: ArcherPose): Pixmap {
  const img = new Pixmap(30, 30);
  const bob = p.bob ?? 0;
  const cx = 14 + (p.lean ?? 0);
  const top = 7 + bob;
  const [bl, fl] = p.legs;

  // Ranger's cloak behind, and the quiver with ivory-and-gold fletchings.
  cape(img, cx - 1, top + 5, 25, 4, 2, CLOTH, CLOTH[4]);
  cyl(img, cx - 6, top + 5, 3, 9, LEATHER, 1, 4);
  img.hline(cx - 6, cx - 4, top + 8, A.gold3);
  img.set(cx - 6, top + 4, A.ivory5);
  img.set(cx - 5, top + 3, A.gold5);
  img.set(cx - 4, top + 4, A.ivory4);

  // Light legs in leather leggings, steel-capped boots.
  limb(img, cx - 2, top + 14, cx - 2 + bl, 27, 1.2, LEATHER, 1);
  limb(img, cx + 2, top + 14, cx + 2 + fl, 27, 1.2, LEATHER, 3);
  img.rect(cx - 3 + bl, 27, 4, 2, STEEL[1]);
  img.rect(cx + 1 + fl, 27, 4, 2, STEEL[3]);
  img.hline(cx + 2 + fl, cx + 4 + fl, 27, STEEL[5]);

  // Ivory tunic, a light steel breastplate, a gold belt with a pouch.
  cyl(img, cx - 3, top + 6, 7, 9, IVORY, 1.5, 5.4);
  cyl(img, cx - 2, top + 6, 6, 6, STEEL, 2, 6.2, 0.3);
  img.hline(cx - 3, cx + 3, top + 12, A.gold3);
  img.set(cx + 1, top + 12, A.gold5);
  img.rect(cx - 3, top + 13, 2, 2, LEATHER[2]);
  img.hline(cx - 3, cx + 3, top + 14, IVORY[2]);

  // Sky-blue hood, the face in its shadow, the crimson glint.
  dome(img, cx + 0.3, top + 2.4, 3.5, 3.7, CLOTH, 1.2, 5.6);
  img.set(cx - 4, top + 5, CLOTH[2]);
  img.set(cx - 3, top + 6, CLOTH[2]);
  ellipse(img, cx + 1.6, top + 2.8, 1.8, 2, CLOTH[0]);
  img.set(cx + 2, top + 2, A.crim4);
  img.set(cx + 1, top + 2, A.crim2);
  img.set(cx + 2, top + 4, SKIN[0]);
  img.hline(cx - 2, cx + 2, top - 1, CLOTH[5]);

  // Gilded recurve bow and its string.
  const bowX = p.bow === 'rest' ? cx + 6 : cx + 8;
  const bowY = p.bow === 'rest' ? top + 11 : top + 8;
  // The drawing arm reaches the bow's grip.
  limb(img, cx + 2, top + 7, bowX - 1, bowY, 1, IVORY, 3);
  if (p.bow !== 'hurt') {
    const limbPts: Array<[number, number]> = [];
    for (let i = -6; i <= 6; i++) limbPts.push([bowX + 1 - Math.abs(i) * 0.5 + (Math.abs(i) > 4 ? -0.5 : 0), bowY + i]);
    for (const [x, y] of limbPts) {
      img.set(Math.round(x), Math.round(y), A.gold3);
      img.set(Math.round(x) + 1, Math.round(y), A.gold5);
    }
    img.set(bowX + 1, bowY - 6, A.gold6);
    img.set(bowX + 1, bowY + 6, A.gold6);
    fist(img, bowX + 1, bowY, LEATHER, 3);
    if (p.bow === 'draw1' || p.bow === 'draw2') {
      const pull = p.bow === 'draw2' ? 4 : 2;
      img.line(bowX - 2, bowY - 5, bowX - 2 - pull, bowY, A.ivory5);
      img.line(bowX - 2 - pull, bowY, bowX - 2, bowY + 5, A.ivory5);
      img.hline(bowX - 2 - pull, bowX + 3, bowY, A.ivory4);
      img.set(bowX + 4, bowY, A.steel6);
      img.set(bowX - 3 - pull, bowY - 1, CLOTH[4]);
      img.set(bowX - 3 - pull, bowY + 1, CLOTH[4]);
      if (p.bow === 'draw2') {
        img.disc(bowX + 5, bowY, 1.6, A.gold5);
        img.set(bowX + 5, bowY, A.sun4);
      }
    } else img.vline(bowX - 2, bowY - 5, bowY + 5, A.ivory4);
  }

  selout(img);
  return img;
}

export function archerFrames(): Record<string, Pixmap[]> {
  return {
    idle: [dawnArcher({ legs: [-1, 1], bow: 'rest' }), dawnArcher({ legs: [-1, 1], bow: 'rest', bob: 1 })],
    walk: [
      dawnArcher({ legs: [-3, 3], bow: 'rest' }),
      dawnArcher({ legs: [0, 0], bow: 'rest', bob: 1 }),
      dawnArcher({ legs: [3, -3], bow: 'rest' }),
      dawnArcher({ legs: [0, 0], bow: 'rest', bob: 1 }),
    ],
    draw: [
      dawnArcher({ legs: [-2, 2], bow: 'draw1', lean: -1 }),
      dawnArcher({ legs: [-2, 2], bow: 'draw2', lean: -1 }),
    ],
    fire: [dawnArcher({ legs: [-2, 2], bow: 'fire', lean: 1 })],
    step: [dawnArcher({ legs: [3, -4], bow: 'rest', lean: -2, bob: -1 })],
    hurt: [dawnArcher({ legs: [-1, 1], bow: 'hurt', lean: -2 })],
    death: [
      dawnArcher({ legs: [-1, 1], bow: 'hurt', bob: 2 }),
      dawnArcher({ legs: [-2, 2], bow: 'hurt', bob: 5 }),
      dawnArcher({ legs: [-2, 2], bow: 'hurt', bob: 7 }),
    ],
  };
}

// ── 4. Gilded Champion (46x38 — Elite Ivory & Gold Royal Knight) ──────────

interface ChampPose {
  bob?: number;
  lean?: number;
  legs: [number, number];
  arm: 'rest' | 'guard' | 'windup' | 'slash1' | 'slash2' | 'recover' | 'hurt' | 'kneel';
}

function gildedChampion(p: ChampPose): Pixmap {
  const img = new Pixmap(46, 38);
  const bob = p.bob ?? 0;
  const cx = 21 + (p.lean ?? 0);
  const top = 8 + bob;
  const [bl, fl] = p.legs;

  // Sweeping ivory mantle with a sky-blue lining showing at its edge, gold at the hem.
  cape(img, cx - 1, top + 7, 35, 6, 6, IVORY, A.gold4);
  for (let y = top + 9; y < 35; y++) {
    const t = (y - top - 7) / 28;
    const left = Math.round(cx - 7 - 6 * t - Math.sin(y * 0.45) * 0) + 1;
    img.set(left, y, CLOTH[3]);
    img.set(left + 1, y, CLOTH[2]);
  }

  // Tall ivory greaves with gold sabatons.
  limb(img, cx - 3, top + 18, cx - 3 + bl, 35, 1.9, IVORY, 1);
  limb(img, cx + 3, top + 18, cx + 3 + fl, 35, 2, IVORY, 3);
  dome(img, cx - 3 + bl * 0.5, top + 22, 1.6, 1.3, GOLD, 1, 4);
  dome(img, cx + 3 + fl * 0.5, top + 22, 1.7, 1.4, GOLD, 3, 6);
  img.rect(cx - 5 + bl, 35, 5, 2, A.gold2);
  img.hline(cx - 4 + bl, cx - 2 + bl, 35, A.gold4);
  img.rect(cx + 1 + fl, 35, 5, 2, A.gold3);
  img.hline(cx + 2 + fl, cx + 4 + fl, 35, A.gold6);

  // Tabard: a sky-blue panel with a gold stripe.
  cyl(img, cx - 2, top + 17, 5, 7, CLOTH, 1.5, 5.2);
  img.vline(cx, top + 17, top + 23, A.gold4);
  img.hline(cx - 2, cx + 2, top + 23, A.gold3);

  // Ornate ivory plate with gold filigree bands and a sun.
  cyl(img, cx - 5, top + 7, 11, 11, IVORY, 1.2, 5.6, 0.35);
  img.hline(cx - 5, cx + 5, top + 11, A.gold3);
  img.hline(cx - 1, cx + 4, top + 11, A.gold5);
  img.hline(cx - 5, cx + 5, top + 17, A.gold3);
  img.hline(cx - 1, cx + 4, top + 17, A.gold4);
  for (const [dx, dy, c] of [[1, 13, A.gold6], [0, 14, A.gold4], [2, 14, A.gold5], [1, 14, A.gold6], [1, 15, A.gold3], [-1, 14, A.gold3], [3, 14, A.gold4]] as const)
    img.set(cx + dx, top + dy, c);

  // Winged gold pauldrons.
  dome(img, cx - 6, top + 8, 3.3, 2.6, GOLD, 1.5, 4.5);
  dome(img, cx + 6, top + 8, 3.4, 2.7, GOLD, 2.5, 6.5);
  img.line(cx - 7, top + 6, cx - 10, top + 4, A.gold4);
  img.line(cx + 6, top + 6, cx + 9, top + 3, A.gold6);
  img.set(cx + 8, top + 5, A.gold4);

  // Plumed ivory helm with gold, and the crimson glint.
  for (let i = 0; i <= 9; i++) {
    const t = i / 9;
    img.disc(cx - 1 - t * 7, top - 2 - Math.sin(t * Math.PI) * 2.2 + t * 1.6, 1.5 - t * 0.6, IVORY[5]);
  }
  for (let i = 0; i <= 6; i++) img.set(Math.round(cx - 2 - i), Math.round(top - 1 + i * 0.2), A.gold4);
  dome(img, cx + 0.3, top + 2.8, 3.8, 4.3, IVORY, 1.2, 5.5);
  img.hline(cx - 3, cx + 3, top - 1, A.gold3);
  img.hline(cx, cx + 2, top - 1, A.gold5);
  img.hline(cx - 1, cx + 3, top + 3, A.ivory0);
  img.set(cx + 1, top + 3, A.crim3);
  img.set(cx + 2, top + 3, A.crim4);
  img.vline(cx + 1, top + 4, top + 6, A.gold3);

  // Radiant golden greatsword.
  const arm = (ex: number, ey: number, hx: number, hy: number) => {
    limb(img, cx + 5, top + 9, ex, ey, 1.3, IVORY, 3);
    limb(img, ex, ey, hx, hy, 1.2, IVORY, 4);
    fist(img, hx, hy, GOLD, 4);
  };
  if (p.arm === 'rest' || p.arm === 'kneel') {
    arm(cx + 7, top + 12, cx + 8, top + 15);
    sword(img, cx + 8, top + 15, cx + 14, top + 26, GOLD, 1);
  } else if (p.arm === 'guard') {
    arm(cx + 7, top + 11, cx + 9, top + 12);
    sword(img, cx + 9, top + 12, cx + 10, top - 4, GOLD, 1, true);
  } else if (p.arm === 'windup') {
    arm(cx + 4, top + 4, cx + 2, top + 1);
    sword(img, cx + 2, top + 1, cx - 9, top - 7, GOLD, 1, true);
  } else if (p.arm === 'slash1') {
    arm(cx + 8, top + 10, cx + 10, top + 10);
    sword(img, cx + 10, top + 10, cx + 23, top + 12, GOLD, 1, true);
  } else if (p.arm === 'slash2') {
    arm(cx + 8, top + 9, cx + 10, top + 8);
    sword(img, cx + 10, top + 8, cx + 23, top + 4, GOLD, 1, true);
  } else if (p.arm === 'recover') {
    arm(cx + 7, top + 15, cx + 9, top + 18);
    sword(img, cx + 9, top + 18, cx + 16, top + 28, GOLD, 1);
  } else {
    arm(cx + 7, top + 8, cx + 8, top + 6);
  }

  selout(img);
  return img;
}

export function championFrames(): Record<string, Pixmap[]> {
  return {
    idle: [gildedChampion({ legs: [-1, 1], arm: 'rest' }), gildedChampion({ legs: [-1, 1], arm: 'rest', bob: 1 })],
    walk: [
      gildedChampion({ legs: [-4, 3], arm: 'rest' }),
      gildedChampion({ legs: [0, 0], arm: 'rest', bob: 1 }),
      gildedChampion({ legs: [3, -4], arm: 'rest' }),
      gildedChampion({ legs: [0, 0], arm: 'rest', bob: 1 }),
    ],
    guard: [gildedChampion({ legs: [-2, 2], arm: 'guard', lean: -1 })],
    windup: [gildedChampion({ legs: [-3, 2], arm: 'windup', lean: -2 })],
    slash1: [gildedChampion({ legs: [-4, 5], arm: 'slash1', lean: 3 })],
    slash2: [gildedChampion({ legs: [-3, 5], arm: 'slash2', lean: 3, bob: -1 })],
    recover: [gildedChampion({ legs: [-2, 3], arm: 'recover', lean: 1, bob: 2 })],
    hurt: [gildedChampion({ legs: [-1, 1], arm: 'hurt', lean: -2 })],
    death: [
      gildedChampion({ legs: [-1, 1], arm: 'hurt', bob: 2 }),
      gildedChampion({ legs: [-2, 2], arm: 'kneel', bob: 5 }),
      gildedChampion({ legs: [-2, 2], arm: 'kneel', bob: 8 }),
    ],
  };
}

// ── 5. FINAL BOSS: KING ALDRIC, THE RADIANT SOVEREIGN (68x56) ─────────────
// An old king: long white hair and beard, a tall gold crown, ivory robes over gold plate, a white-and-gold cloak lined
// in sky blue, a sky-blue stole, a golden sovereign blade — and crimson eyes that blaze brighter as the fight turns.

interface AldricPose {
  bob?: number;
  lean?: number;
  /** The moment of the stride, 0 to 1, when he runs (T-150). */
  u?: number;
  action: 'idle' | 'walk0' | 'walk1' | 'run' | 'slashWind' | 'slash' | 'slashFollow' | 'castWind' | 'cast' | 'ward' | 'phase2' | 'finalCast' | 'standOver';
  crimsonGlow?: 1 | 2 | 3; // 1 = Phase I unmistakable crimson eyes; 2 = Phase II intensified; 3 = Final / Overwhelming
}

function kingAldric(p: AldricPose): Pixmap {
  const img = new Pixmap(68, 56);
  const bob = p.bob ?? 0;
  const cx = 32 + (p.lean ?? 0);
  const top = 12 + bob;
  const glow = p.crimsonGlow ?? 1;
  const running = p.action === 'run';
  const billowing = running || p.action === 'phase2' || p.action === 'finalCast' || p.action === 'cast';

  // The cloak: ivory with soft folds, a gold edge, the sky-blue lining turning out at the hem.
  for (let y = top + 8; y < 53; y++) {
    const t = (y - top) / 44;
    const billow = billowing ? Math.round(Math.sin(y * 0.22) * 3 + t * 7) : Math.round(t * 4);
    const lx = cx - 10 - billow;
    const rx = cx + 6;
    for (let x = lx; x <= rx; x++) {
      const fold = Math.sin((x - lx) * 0.8 + t * 3) * 0.8;
      img.set(x, y, tone(IVORY, 2.4 + fold + ((x - lx) / (rx - lx)) * 1.8 - t * 0.5, x, y));
    }
    img.set(lx, y, A.gold3);
    img.set(lx + 1, y, A.gold5);
    if (y > 41) for (let x = lx + 2; x < lx + 2 + Math.min(6, y - 41); x++) img.set(x, y, tone(CLOTH, 2 + (x - lx) * 0.4, x, y));
  }

  // Robes over gold greaves; the boots peek out at the hem.
  const walkOff = p.action === 'walk0' ? 2 : p.action === 'walk1' ? -2 : 0;
  if (running)
    for (const far of [true, false]) {
      // The old king hitches his robe up and comes: gold greaves at full stride.
      const [gx, gy] = gait((p.u ?? 0) + (far ? 0.5 : 0), 11, 8, 0.4);
      const x = cx + (far ? -2 : 2);
      const fx = cx - 2 + gx;
      const fy = 52 + gy;
      const [kx, ky] = joint(x, top + 28, fx, fy, 8.5, 8.5, 1);
      limb(img, x, top + 28, kx, ky, 2.2, GOLD, far ? 1 : 3);
      limb(img, kx, ky, fx, fy, 1.8, GOLD, far ? 1 : 4);
      dome(img, Math.round(fx) + 1, Math.round(fy) + 1, 3, 1.8, GOLD, far ? 1 : 3, far ? 3 : 6);
    }
  const hem = running ? 10 : 0;
  cyl(img, cx - 7, top + 24, 15, 19 - hem, IVORY, 1.5, 5.6, 0.3);
  // Long robe folds: a shaded crease with a lit edge beside it.
  for (const fx of [cx - 5, cx + 4]) {
    img.vline(fx, top + 26, top + 41 - hem, IVORY[2]);
    img.vline(fx + 1, top + 28, top + 41 - hem, IVORY[5]);
  }
  img.hline(cx - 7, cx + 7, top + 42 - hem, A.gold3);
  if (!running) {
    dome(img, cx - 4 - walkOff, 53, 2.6, 1.6, GOLD, 1, 4);
    dome(img, cx + 4 + walkOff, 53, 2.6, 1.6, GOLD, 3, 6);
  }

  // The sky-blue stole down the front, bordered in gold, with gold suns.
  cyl(img, cx - 2, top + 14, 5, 29 - hem, CLOTH, 1.8, 5.2, 0.2);
  img.vline(cx - 2, top + 14, top + 42 - hem, A.gold3);
  img.vline(cx + 2, top + 14, top + 42 - hem, A.gold5);
  for (const sy of running ? [top + 27] : [top + 27, top + 35]) {
    img.set(cx, sy, A.gold6);
    img.set(cx - 1, sy, A.gold4);
    img.set(cx + 1, sy, A.gold4);
    img.set(cx, sy - 1, A.gold4);
    img.set(cx, sy + 1, A.gold4);
  }

  // The gold breastplate under the ivory surcoat's lapels, a gold sash below it.
  cyl(img, cx - 7, top + 9, 15, 15, GOLD, 1.5, 6.3, 0.4);
  cyl(img, cx - 7, top + 9, 4, 15, IVORY, 1.5, 4);
  cyl(img, cx + 4, top + 9, 4, 15, IVORY, 3, 5.6);
  img.hline(cx - 7, cx + 7, top + 23, A.gold5);
  img.hline(cx - 7, cx + 7, top + 24, A.gold2);
  // Grand pauldrons with a gold-white rim.
  dome(img, cx - 8, top + 10, 4.3, 3.1, GOLD, 1.5, 4.5);
  dome(img, cx + 8, top + 10, 4.4, 3.2, GOLD, 2.5, 6.5);
  img.hline(cx + 5, cx + 11, top + 8, A.gold6);

  // The head: long white hair, an old face, the beard, the crown.
  const hx = cx;
  const hy = top + 2;
  // Long hair falling past the shoulders in locks, lit on the sun's side.
  for (let y = hy - 3; y < hy + 12; y++) {
    const w = y < hy + 2 ? 6 : 7;
    for (let x = hx - w; x <= hx + w; x++) img.set(x, y, HAIR[clamp(Math.round(1 + ((x - hx + w) / (2 * w)) * 2.6 - (y > hy + 8 ? 0.6 : 0)), 0, 4)]);
  }
  for (const lx of [hx - 6, hx - 3, hx + 5]) img.vline(lx, hy + 2, hy + 11, HAIR[1]);
  img.vline(hx + 6, hy + 1, hy + 10, HAIR[4]);
  const lookDown = p.action === 'standOver' ? 1 : 0;
  // Face with a lit cheek and a shadowed brow.
  for (let y = hy - 2; y <= hy + 5; y++)
    for (let x = hx - 4; x <= hx + 4; x++) img.set(x, y, tone(SKIN, 1.4 + (x - hx + 4) / 8 * 1.6 - (y - hy + 2) / 7 * 0.4, x, y));
  img.hline(hx - 3, hx + 4, hy - 1 + lookDown, HAIR[3]);
  img.hline(hx - 2, hx + 3, hy + lookDown, A.skin0);
  img.set(hx + 1, hy + 2 + lookDown, A.skin1);
  img.set(hx + 1, hy + 3 + lookDown, A.skin3);
  // Crimson eyes: always readable, blazing in Phase II and the end.
  const eyeCore = glow >= 2 ? A.crim5 : A.crim4;
  const eyeRing = glow >= 2 ? A.crim3 : A.crim2;
  img.put(hx - 1, hy + 1 + lookDown, eyeRing);
  img.put(hx, hy + 1 + lookDown, eyeCore);
  img.put(hx + 2, hy + 1 + lookDown, eyeRing);
  img.put(hx + 3, hy + 1 + lookDown, eyeCore);
  if (glow >= 2) {
    img.set(hx - 2, hy + 1 + lookDown, withAlpha(A.crim3, 190));
    img.set(hx + 4, hy + 1 + lookDown, withAlpha(A.crim3, 190));
  }
  if (glow === 3) {
    img.set(hx, hy + lookDown, A.crim4);
    img.set(hx + 3, hy + lookDown, A.crim4);
  }
  // The long white beard, in locks.
  const beard: Array<[number, number, number]> = [[hy + 4, -4, 4], [hy + 5, -4, 4], [hy + 6, -4, 4], [hy + 7, -4, 4], [hy + 8, -3, 3], [hy + 9, -3, 3], [hy + 10, -3, 3], [hy + 11, -3, 3], [hy + 12, -3, 3], [hy + 13, -2, 2], [hy + 14, -2, 2], [hy + 15, -2, 2], [hy + 16, -2, 2], [hy + 17, -1, 1], [hy + 18, -1, 1]];
  for (const [y, l, r] of beard)
    for (let x = hx + l; x <= hx + r; x++) img.set(x, y, tone(HAIR, 1.6 + (x - hx - l) / Math.max(1, r - l) * 2.2 - ((x + y) % 3 === 0 ? 0.8 : 0), x, y));
  img.hline(hx - 1, hx + 2, hy + 4, HAIR[1]);
  img.set(hx + 1, hy + 5, A.skin0);
  // The crown: a gold band with tall spires, sky-blue gems and the crimson jewel at its heart.
  cyl(img, hx - 5, hy - 6, 11, 4, GOLD, 2, 6.4, 0);
  img.hline(hx - 5, hx + 5, hy - 3, A.gold5);
  img.hline(hx - 5, hx + 5, hy - 2, A.gold2);
  for (const [sx, h] of [[-5, 3], [-1, 5], [4, 3]] as const) {
    cyl(img, hx + sx, hy - 6 - h, sx === -1 ? 3 : 2, h, GOLD, 3, 6.4, 0);
  }
  img.set(hx, hy - 12, A.gold6);
  img.set(hx - 4, hy - 10, A.gold6);
  img.set(hx + 5, hy - 10, A.gold6);
  img.set(hx - 3, hy - 5, CLOTH[4]);
  img.set(hx + 3, hy - 5, CLOTH[5]);
  img.set(hx, hy - 5, glow >= 2 ? A.crim4 : A.crim2);
  img.set(hx + 1, hy - 5, glow >= 2 ? A.crim5 : A.crim3);

  // The sovereign blade.
  const blade = (x0: number, y0: number, x1: number, y1: number, radiant = false) => {
    sword(img, x0, y0, x1, y1, GOLD, 1.2, radiant);
    if (radiant && glow >= 2) {
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      for (let i = 3; i < len - 2; i += 1) img.set(Math.round(x0 + ((x1 - x0) * i) / len), Math.round(y0 + ((y1 - y0) * i) / len), i % 3 ? A.crim3 : A.crim4);
    }
  };
  const arm = (sx: number, sy: number, hx2: number, hy2: number, near = true) => {
    limb(img, sx, sy, hx2, hy2, 1.5, IVORY, near ? 4 : 2);
    fist(img, hx2, hy2, GOLD, near ? 4 : 3);
  };

  switch (p.action) {
    case 'idle':
    case 'walk0':
    case 'walk1':
    case 'run':
    case 'standOver':
      arm(cx + 8, top + 11, cx + 11, top + 19);
      blade(cx + 11, top + 19, cx + 13, 53, false);
      break;
    case 'slashWind':
      arm(cx + 6, top + 10, cx + 3, top + 1);
      blade(cx + 3, top + 1, cx - 10, top - 10, true);
      break;
    case 'slash':
      arm(cx + 7, top + 10, cx + 14, top + 12);
      blade(cx + 14, top + 12, cx + 33, top + 13, true);
      break;
    case 'slashFollow':
      arm(cx + 7, top + 12, cx + 12, top + 20);
      blade(cx + 12, top + 20, cx + 26, 49, false);
      break;
    case 'castWind':
    case 'phase2':
    case 'finalCast':
      arm(cx - 7, top + 10, cx - 12, top + 2, false);
      arm(cx + 8, top + 10, cx + 13, top + 1);
      blade(cx + 13, top + 1, cx + 13, 1, true);
      if (p.action === 'finalCast' || p.action === 'phase2') {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          img.line(cx + Math.cos(ang) * 10, hy - 2 + Math.sin(ang) * 10, cx + Math.cos(ang) * 18, hy - 2 + Math.sin(ang) * 16, a % 3 === 0 ? A.crim3 : A.gold5);
          img.set(Math.round(cx + Math.cos(ang) * 18), Math.round(hy - 2 + Math.sin(ang) * 16), a % 3 === 0 ? A.crim5 : A.sun4);
        }
      }
      break;
    case 'cast':
      arm(cx + 7, top + 10, cx + 15, top + 9);
      dome(img, cx + 19, top + 9, 3.4, 3.4, glow >= 2 ? CRIM : GOLD, 2, glow >= 2 ? 5 : 6);
      img.disc(cx + 19, top + 9, 1.4, A.sun4);
      blade(cx - 8, top + 18, cx - 12, 52, false);
      break;
    case 'ward':
      arm(cx + 6, top + 10, cx + 11, top + 13);
      blade(cx + 11, top + 13, cx + 11, 52, true);
      for (let a = -Math.PI * 0.45; a <= Math.PI * 0.45; a += 0.08) {
        const wx = Math.round(cx + Math.cos(a) * 19);
        const wy = Math.round(top + 18 + Math.sin(a) * 20);
        img.set(wx, wy, A.gold5);
        img.set(wx + 1, wy, A.sun4);
        img.set(wx - 1, wy, withAlpha(A.gold4, 150));
      }
      break;
  }

  selout(img);
  return img;
}

export function aldricFrames(): Record<string, Pixmap[]> {
  return {
    idle: [kingAldric({ action: 'idle', crimsonGlow: 1 }), kingAldric({ action: 'idle', bob: 1, crimsonGlow: 1 })],
    walk: [kingAldric({ action: 'walk0', crimsonGlow: 1 }), kingAldric({ action: 'walk1', bob: 1, crimsonGlow: 1 })],
    run: Array.from({ length: RUN_FRAMES }, (_, f) => kingAldric({ action: 'run', lean: 2, bob: [0, 1, 1, 0][f % 4], crimsonGlow: 1, u: f / RUN_FRAMES })),
    slashWind: [kingAldric({ action: 'slashWind', lean: -2, crimsonGlow: 1 })],
    slash: [kingAldric({ action: 'slash', lean: 3, crimsonGlow: 1 }), kingAldric({ action: 'slashFollow', lean: 1, bob: 1, crimsonGlow: 1 })],
    castWind: [kingAldric({ action: 'castWind', bob: -1, crimsonGlow: 2 })],
    cast: [kingAldric({ action: 'cast', lean: 2, crimsonGlow: 2 })],
    ward: [kingAldric({ action: 'ward', crimsonGlow: 1 })],
    phase2: [kingAldric({ action: 'phase2', bob: -1, crimsonGlow: 3 })],
    finalCast: [kingAldric({ action: 'finalCast', bob: -2, crimsonGlow: 3 })],
    standOver: [kingAldric({ action: 'standOver', crimsonGlow: 3 })],
  };
}

// ── 6. Aurelheim Combat & Boss Light-Magic VFX ────────────────────────────
// Same sizes and frames as before; drawn with a white-hot core, gold body and soft dithered edges.

export function aurelheimFx(): Record<string, Pixmap[]> {
  const out: Record<string, Pixmap[]> = {};

  // Dawn arrow: an ivory shaft, a bright steel head, sky-blue fletching.
  out['fx.arrow'] = [0, 1].map((f) => {
    const img = new Pixmap(18, 7);
    // A thin ash shaft with a gold-lit top edge.
    img.hline(3, 12, 3, A.wood3);
    img.hline(5, 11, 3, A.wood4);
    img.set(8, 3, A.gold5);
    // A bright steel broadhead pointing forward.
    img.set(13, 2, A.steel4);
    img.hline(13, 15, 3, A.steel5);
    img.set(16, 3, A.steel6);
    img.set(13, 4, A.steel2);
    img.set(14, 3, A.steel6);
    // Sky-blue fletching.
    img.hline(1, 3, 2, CLOTH[4]);
    img.hline(1, 3, 4, CLOTH[2]);
    img.set(0, 1, CLOTH[5]);
    img.set(0, 5, CLOTH[3]);
    img.set(2, 3, A.ivory5);
    selout(img);
    // A gold glint trailing on the second frame.
    if (f === 1) {
      img.put(16, 3, A.sun4);
      img.put(17, 3, withAlpha(A.gold6, 200));
    }
    return img;
  });

  // The sovereign blade's crescent: gold with a white-hot leading edge, crimson-veined in Phase II.
  const makeSlash = (crimson: boolean) =>
    [0, 1, 2].map((f) => {
      const img = new Pixmap(38, 36);
      const r0 = [11, 14, 15][f];
      const r1 = [17, 18, 17][f];
      for (let y = 0; y < 36; y++) {
        for (let x = 0; x < 38; x++) {
          const dx = x - 8;
          const dy = (y - 18) * 1.05;
          const d = Math.hypot(dx, dy);
          if (dx < 0 || d < r0 || d > r1) continue;
          const t = (d - r0) / Math.max(1, r1 - r0);
          const ends = Math.abs(dy) / r1;
          if (f === 2 && bayer(x, y) < 0.45) continue;
          if (ends > 0.8 && bayer(x, y) < (ends - 0.8) * 4) continue;
          const c = t > 0.78 ? A.sun4 : t > 0.55 ? A.gold6 : t > 0.3 ? (crimson && y % 3 === 0 ? A.crim3 : A.gold5) : crimson ? A.crim2 : A.gold3;
          img.put(x, y, c);
        }
      }
      return img;
    });
  out['fx.gslash'] = makeSlash(false);
  out['fx.cslash'] = makeSlash(true);

  // Royal Judgment: a tileable column of light with a white core; crimson veins in Phase II.
  const makeBeam = (crimson: boolean) =>
    [0, 1, 2].map((f) => {
      const img = new Pixmap(24, 32);
      const half = [8, 10, 7][f];
      for (let y = 0; y < 32; y++) {
        for (let x = 12 - half; x < 12 + half; x++) {
          const u = Math.abs(x - 11.5) / half;
          const vein = Math.sin(y * 0.35 + f * 2.1) * 1.4;
          const onVein = crimson && (Math.abs(x - (11.5 - half * 0.55 + vein)) < 1.1 || Math.abs(x - (11.5 + half * 0.55 - vein)) < 1.1);
          let c: Color;
          if (u < 0.22) c = A.sun4;
          else if (u < 0.36) c = A.gold6;
          else if (onVein) c = A.crim3;
          else if (u < 0.7) c = A.gold5;
          else c = crimson ? A.crim2 : A.gold3;
          if (u > 0.78 && bayer(x, y + f) < (u - 0.7) * 2.6) continue;
          img.put(x, y, c);
        }
      }
      return img;
    });
  out['fx.beam'] = makeBeam(false);
  out['fx.cbeam'] = makeBeam(true);

  // Crown of Radiance orbs: a coloured rim, a gold body and a white-hot core.
  const makeOrb = (crimson: boolean) =>
    [0, 1, 2].map((f) => {
      const img = new Pixmap(12, 12);
      const r = [4.2, 4.8, 4.4][f];
      for (let y = 0; y < 12; y++) {
        for (let x = 0; x < 12; x++) {
          const d = Math.hypot(x - 5.5, y - 5.5);
          const hd = Math.hypot(x - 6.5, y - 4.5);
          if (d > r + 0.8) continue;
          if (d > r) img.put(x, y, crimson ? A.crim1 : A.gold1);
          else if (d > r * 0.62) img.put(x, y, crimson ? A.crim3 : A.gold3);
          else if (d > r * 0.32) img.put(x, y, crimson ? A.gold4 : A.gold5);
          else img.put(x, y, A.sun4);
          if (hd < 1) img.put(x, y, A.ivory5);
        }
      }
      return img;
    });
  out['fx.orb'] = makeOrb(false);
  out['fx.corb'] = makeOrb(true);

  // Sacred Dominion floor rune (28x10): a ring of light with a bright inner ring and marks.
  out['fx.rune'] = [0, 1, 2].map((f) => {
    const img = new Pixmap(28, 10);
    const cMain = f === 2 ? A.crim3 : f === 1 ? A.gold5 : A.gold3;
    const cCore = f === 2 ? A.sun4 : A.gold6;
    ellipse(img, 14, 6, 13, 3.5, withAlpha(cMain, 150));
    ellipse(img, 14, 6, 10, 2.6, withAlpha(cMain, 90));
    ellipse(img, 14, 6, 8, 2, cCore);
    ellipse(img, 14, 6, 6, 1.3, withAlpha(cMain, 200));
    img.hline(2, 25, 6, cMain);
    img.vline(14, 2, 9, cCore);
    for (const x of [5, 9, 19, 23]) img.set(x, 4, cCore);
    return img;
  });

  // Warm radial glows (sunlight, and the corruption's crimson).
  const makeGlow = (r: number, color: Color) => {
    const img = new Pixmap(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++)
      for (let x = 0; x < r * 2; x++) {
        const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
        if (d >= 1) continue;
        const k = (1 - d) ** 2.2;
        if (bayer(x, y) < k * 1.1) img.put(x, y, withAlpha(color, Math.round(k * 130)));
      }
    return img;
  };
  out['glow.sun'] = [makeGlow(40, A.sun2)];
  out['glow.crimson'] = [makeGlow(22, A.crim3)];

  return out;
}
