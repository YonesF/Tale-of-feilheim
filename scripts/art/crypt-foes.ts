/**
 * The expanded Hollow Crypt bestiary (Realm I), painted in Feilheim's controlled palette (`P` in palette.ts)
 * into its own sheet (`public/art/crypt-foes.png`), keeping every existing atlas frame stationary.
 *
 * Three rows of CRYPT_FOE_FRAMES (10) cells each, facing right, feet at y = CRYPT_FOE_FEET:
 *   row 0: Ashen Acolyte     (Ember Order censer-caster)
 *   row 1: Crypt Wraith      (mystic-violet spectral scythe stalker)
 *   row 2: Oathbound Sentinel (shielded Ember Order halberd elite)
 *
 * Frame layout per row:
 *   0..1 idle, 2..3 move, 4..5 move-1 windup/strike, 6..7 move-2 windup/strike, 8 recover/hurt, 9 death.
 */
import { Pixmap, bayer, type Color } from '../lib/pixmap.ts';
import { P } from './palette.ts';

export const CRYPT_FOE_W = 52;
export const CRYPT_FOE_H = 44;
export const CRYPT_FOE_FEET = 42;
export const CRYPT_FOE_FRAMES = 10;
export const CRYPT_FOE_ROWS = ['ashen-acolyte', 'crypt-wraith', 'oathbound'] as const;

function limb(img: Pixmap, x0: number, y0: number, x1: number, y1: number, r: number, c: Color): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    img.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, c);
  }
}

function ellipse(img: Pixmap, cx: number, cy: number, rx: number, ry: number, c: Color): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) img.set(x, y, c);
    }
  }
}

function tri(img: Pixmap, a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], col: Color): void {
  const x0 = Math.floor(Math.min(a[0], b[0], c[0]));
  const x1 = Math.ceil(Math.max(a[0], b[0], c[0]));
  const y0 = Math.floor(Math.min(a[1], b[1], c[1]));
  const y1 = Math.ceil(Math.max(a[1], b[1], c[1]));
  const edge = (p: readonly [number, number], q: readonly [number, number], x: number, y: number) =>
    (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  const area = edge(a, b, c[0], c[1]);
  if (area === 0) return;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const w0 = edge(b, c, x, y) / area;
      const w1 = edge(c, a, x, y) / area;
      const w2 = edge(a, b, x, y) / area;
      if (w0 >= -0.02 && w1 >= -0.02 && w2 >= -0.02) img.set(x, y, col);
    }
  }
}

// ── Row 0: Ashen Acolyte ──────────────────────────────────────────────────
function paintAcolyte(f: number): Pixmap {
  const img = new Pixmap(CRYPT_FOE_W, CRYPT_FOE_H);
  const cx = 24;
  const g = CRYPT_FOE_FEET;

  if (f === 9) {
    // Collapsed robe heap, bone mask resting beside fallen censer staff
    ellipse(img, cx - 1, g - 3, 9, 3.2, P.mys1);
    ellipse(img, cx, g - 4, 6.5, 2.2, P.mys2);
    img.hline(cx - 7, cx + 6, g - 1, P.red2);
    ellipse(img, cx + 5, g - 4, 2.6, 2.2, P.par2);
    img.set(cx + 6, g - 4, P.abyss);
    img.line(cx - 10, g - 2, cx + 12, g - 3, P.st5);
    img.disc(cx + 12, g - 3, 1.8, P.gold2);
    img.outline(P.abyss);
    img.set(cx + 12, g - 3, P.fire2);
    return img;
  }

  const bob = f === 1 || f === 3 ? 1 : f === 8 ? 3 : 0;
  const lean = f === 4 || f === 6 ? -1 : f === 5 || f === 7 ? 2 : f === 8 ? -2 : 0;
  const step = f === 2 ? 2 : f === 3 ? -2 : 0;
  const bx = cx + lean;
  const top = g - 27 + bob;

  // Boots peeking beneath tattered robe hem
  img.rect(cx - 3 - step, g - 2, 3, 2, P.st2);
  img.rect(cx + 1 + step, g - 2, 3, 2, P.st3);

  // Robe body: deep slate-mystic pleats with a crimson Order hem
  for (let y = top + 9; y <= g - 2; y++) {
    const t = (y - (top + 9)) / Math.max(1, g - 2 - (top + 9));
    const hw = 4 + t * 4.2;
    const xShift = lean * (1 - t * 0.65);
    for (let x = Math.round(cx + xShift - hw); x <= Math.round(cx + xShift + hw); x++) {
      if (y === g - 2 && bayer(x, y) < 0.35) continue;
      const lit = x > cx + xShift + hw * 0.25;
      const fold = (x + Math.floor(t * 2)) % 3 === 0;
      const col = y >= g - 5 ? (lit ? P.red3 : P.red2) : lit ? P.mys3 : fold ? P.mys1 : P.mys2;
      img.set(x, y, col);
    }
  }

  // Tarnished gold Order stole hanging down the chest
  img.vline(bx + 1, top + 10, g - 6, P.gold2);
  img.vline(bx + 2, top + 10, g - 7, P.gold3);
  img.hline(bx - 4, bx + 4, top + 10, P.gold2);
  img.hline(bx - 3, bx + 3, top + 9, P.gold3);

  // Pointed cowl & bone funerary mask
  tri(img, [bx - 5, top + 9], [bx + 5, top + 9], [bx - 2, top - 1], P.mys2);
  tri(img, [bx - 1, top + 9], [bx + 5, top + 9], [bx - 1, top], P.mys3);
  ellipse(img, bx + 1, top + 6, 3.2, 3.2, P.st0);
  // Bone mask facing right
  ellipse(img, bx + 2, top + 6, 2.3, 2.5, P.par3);
  img.vline(bx, top + 4, top + 8, P.par1);

  // Censer staff poses
  let sx0 = bx + 6;
  let sy0 = g - 1;
  let sx1 = bx + 8;
  let sy1 = top + 2;
  let handX = bx + 6;
  let handY = top + 14;
  if (f === 4) {
    // Bolt windup: staff angled back & high
    sx0 = bx + 3;
    sy0 = g - 6;
    sx1 = bx + 12;
    sy1 = top - 2;
    handX = bx + 7;
    handY = top + 10;
  } else if (f === 5) {
    // Bolt strike: thrust forward horizontally
    sx0 = bx - 2;
    sy0 = top + 13;
    sx1 = bx + 17;
    sy1 = top + 11;
    handX = bx + 9;
    handY = top + 12;
  } else if (f === 6) {
    // Pillar windup: raised straight overhead
    sx0 = bx + 5;
    sy0 = g - 9;
    sx1 = bx + 6;
    sy1 = top - 7;
    handX = bx + 5;
    handY = top + 6;
  } else if (f === 7) {
    // Pillar strike: slammed hard into the floor ahead
    sx0 = bx + 10;
    sy0 = g - 1;
    sx1 = bx + 11;
    sy1 = top + 5;
    handX = bx + 10;
    handY = top + 15;
  } else if (f === 8) {
    // Hurt/recover: drooped forward
    sx0 = bx + 6;
    sy0 = g - 1;
    sx1 = bx + 11;
    sy1 = top + 11;
    handX = bx + 7;
    handY = top + 16;
  }

  // Sleeve arm holding staff
  limb(img, bx + 3, top + 11, handX, handY, 1.3, P.mys2);
  img.disc(handX, handY, 1.2, P.par2);

  // Iron staff + hanging bronze censer cage
  limb(img, sx0, sy0, sx1, sy1, 0.7, P.st5);
  img.line(sx0, sy0, sx1, sy1, P.steel5);
  const cxC = sx1 + (f === 5 ? 2 : 1);
  const cyC = sy1 + (f === 5 ? 3 : 4);
  img.line(sx1, sy1, cxC, cyC - 2, P.gold2);
  img.rect(cxC - 2, cyC - 2, 5, 5, P.gold2);
  img.hline(cxC - 2, cxC + 2, cyC - 2, P.gold4);
  img.rect(cxC - 1, cyC - 1, 3, 3, f === 4 || f === 6 ? P.fire5 : P.fire3);

  img.outline(P.abyss);

  // Glowing ember eyes & censer flare on top of outline so they read in darkness
  img.set(bx + 2, top + 5, f === 8 ? P.fire2 : P.fire5);
  img.set(bx + 3, top + 5, f === 4 || f === 6 ? P.fire6 : P.fire4);
  const hot = f === 4 || f === 5 || f === 6 || f === 7;
  img.set(cxC, cyC, hot ? P.fire6 : P.fire4);
  if (hot) {
    img.set(cxC, cyC - 1, P.fire5);
    img.set(cxC + 1, cyC, P.fire4);
  }
  return img;
}

// ── Row 1: Crypt Wraith ───────────────────────────────────────────────────
function paintWraith(f: number): Pixmap {
  const img = new Pixmap(CRYPT_FOE_W, CRYPT_FOE_H);
  const cx = 24;
  const g = CRYPT_FOE_FEET;

  if (f === 9) {
    // Dissolving violet tatters & fallen spectral scythe
    for (let i = -3; i <= 3; i++) {
      img.vline(cx + i * 3, g - 6 - (Math.abs(i) % 2) * 3, g - 1, i % 2 ? P.mys3 : P.mys1);
    }
    img.line(cx - 10, g - 3, cx + 10, g - 2, P.st4);
    img.line(cx + 8, g - 2, cx + 13, g - 7, P.mys4);
    img.outline(P.abyss);
    img.set(cx, g - 8, P.mys5);
    img.set(cx + 4, g - 10, P.par4);
    return img;
  }

  const hover = 4 + (f === 1 || f === 3 ? 2 : 0) + (f === 6 ? 2 : f === 8 ? -2 : 0);
  const lean = f === 2 || f === 3 ? 2 : f === 4 ? -3 : f === 5 ? 4 : f === 8 ? -3 : 0;
  const bx = cx + lean;
  const top = g - 27 - hover;

  // Spectral trailing wisps (no legs!)
  for (let i = 0; i < 4; i++) {
    const wx = cx - 5 + i * 3.5;
    const len = 7 + ((i + f) % 3) * 2;
    for (let k = 0; k < len; k++) {
      const sway = Math.round(Math.sin(k * 0.6 + i * 1.4 + f) * 1.3) - (f === 5 ? Math.floor(k * 0.4) : 0);
      img.set(wx + sway, g - hover - 4 + k, k < len - 2 ? P.mys2 : P.mys4);
    }
  }

  // Swirling mystic-violet burial shroud
  const spread = f === 7 ? 3.2 : f === 6 ? -1.5 : 0;
  for (let y = top + 7; y <= g - hover - 3; y++) {
    const t = (y - (top + 7)) / Math.max(1, g - hover - 3 - (top + 7));
    const hw = 4.2 + t * (4.0 + spread);
    const shift = lean * (1 - t * 0.7);
    for (let x = Math.round(cx + shift - hw); x <= Math.round(cx + shift + hw); x++) {
      const lit = x > cx + shift + hw * 0.25;
      img.set(x, y, lit ? P.mys4 : x < cx + shift - hw * 0.35 ? P.mys0 : P.mys2);
    }
  }
  // Bone rib clasp at chest
  img.hline(bx - 2, bx + 3, top + 11, P.par2);
  img.hline(bx - 1, bx + 2, top + 13, P.par1);

  // Hollow hood with deep darkness inside
  tri(img, [bx - 5, top + 8], [bx + 5, top + 8], [bx - 3, top - 1], P.mys2);
  tri(img, [bx, top + 8], [bx + 5, top + 8], [bx - 1, top], P.mys4);
  ellipse(img, bx + 1.5, top + 5.5, 2.8, 2.8, P.abyss);

  // Spectral crescent scythe
  if (f !== 6) {
    let x0 = bx - 5;
    let y0 = top + 18;
    let x1 = bx + 10;
    let y1 = top + 4;
    let tipX = bx + 16;
    let tipY = top + 11;
    let hx = bx + 5;
    let hy = top + 12;
    if (f === 4) {
      // Reap windup: raised high behind hood
      x0 = bx + 2;
      y0 = top + 16;
      x1 = bx - 8;
      y1 = top - 5;
      tipX = bx - 15;
      tipY = top + 3;
      hx = bx - 2;
      hy = top + 7;
    } else if (f === 5) {
      // Reap strike: sweeping forward horizontally
      x0 = bx - 6;
      y0 = top + 12;
      x1 = bx + 16;
      y1 = top + 11;
      tipX = bx + 20;
      tipY = top + 18;
      hx = bx + 8;
      hy = top + 12;
    } else if (f === 8) {
      // Recover: scythe dipped low
      x0 = bx - 4;
      y0 = top + 12;
      x1 = bx + 11;
      y1 = top + 20;
      tipX = bx + 15;
      tipY = top + 14;
      hx = bx + 4;
      hy = top + 15;
    }
    limb(img, bx + 2, top + 10, hx, hy, 1.0, P.par2);
    limb(img, x0, y0, x1, y1, 0.7, P.st4);
    // Curved pale spectral scythe blade
    tri(img, [x1, y1], [tipX, tipY], [(x1 + tipX) / 2 + (f === 4 ? -3 : 3), (y1 + tipY) / 2 - 2], P.mys4);
    img.line(x1, y1, tipX, tipY, P.par4);
  }

  img.outline(P.abyss);

  // Glowing pale violet-bone eyes on top of outline
  const eyeCol = f === 4 || f === 6 ? P.par4 : P.mys5;
  img.set(bx + 1, top + 5, eyeCol);
  img.set(bx + 3, top + 5, f === 8 ? P.mys3 : P.par4);
  return img;
}

// ── Row 2: Oathbound Sentinel ─────────────────────────────────────────────
function paintOathbound(f: number): Pixmap {
  const img = new Pixmap(CRYPT_FOE_W, CRYPT_FOE_H);
  const cx = 24;
  const g = CRYPT_FOE_FEET;

  if (f === 9) {
    // Fallen dark plate & horned helm beside grounded halberd
    ellipse(img, cx - 2, g - 3, 10, 3.2, P.st3);
    ellipse(img, cx + 2, g - 4, 6, 2.4, P.st4);
    img.rect(cx - 8, g - 2, 16, 2, P.red2);
    // Helm & horn
    img.rect(cx + 5, g - 8, 5, 5, P.st4);
    img.line(cx + 9, g - 8, cx + 12, g - 11, P.par2);
    // Broken halberd shaft
    img.line(cx - 12, g - 1, cx + 14, g - 3, P.wood3);
    img.outline(P.abyss);
    img.hline(cx + 6, cx + 9, g - 6, P.fire1);
    return img;
  }

  const bob = f === 1 || f === 3 ? 1 : f === 6 ? 2 : f === 8 ? 4 : 0;
  const lean = f === 4 ? -2 : f === 5 || f === 7 ? 3 : f === 8 ? 2 : 0;
  const step = f === 2 ? 3 : f === 3 ? -3 : f === 5 || f === 7 ? 4 : 0;
  const bx = cx + lean;
  const top = g - 34 + bob;
  const hipY = top + 20;

  // Tattered blood-red cape behind shoulders
  for (let y = top + 7; y < g - 3; y++) {
    const w = 4 + Math.floor((y - top) * 0.16);
    for (let x = bx - 7 - Math.floor(w / 3); x < bx - 2; x++) {
      if (y > g - 6 && bayer(x, y) < 0.45) continue;
      img.set(x, y, x < bx - 6 ? P.red1 : P.red2);
    }
  }

  // Heavy armoured legs
  limb(img, cx - 3, hipY, cx - 4 - step, g - 2, 1.8, P.st3);
  img.rect(cx - 6 - step, g - 2, 5, 2, P.st3);
  limb(img, cx + 3, hipY, cx + 3 + step, g - 2, 1.9, P.st5);
  img.rect(cx + 1 + step, g - 2, 6, 2, P.st5);
  img.hline(cx + 1 + step, cx + 6 + step, g - 2, P.st7);

  // Broad breastplate & Ember Order red tabard
  for (let y = top + 7; y <= hipY + 1; y++) {
    const half = 6 - Math.max(0, y - (top + 16)) * 0.45;
    for (let x = Math.round(bx - half); x <= Math.round(bx + half); x++) {
      const lit = x > bx + 1;
      img.set(x, y, lit ? P.st6 : x < bx - 3 ? P.st3 : P.st4);
    }
  }
  // Tabard strip + gold belt trim
  img.rect(bx - 2, top + 14, 5, 9, P.red2);
  img.vline(bx, top + 14, top + 22, P.red3);
  img.hline(bx - 5, bx + 5, top + 14, P.gold2);
  img.hline(bx - 4, bx + 4, top + 13, P.gold3);
  // Small glowing core stud on chestplate
  img.disc(bx + 1, top + 11, 1.3, P.fire3);

  // Spiked pauldrons
  ellipse(img, bx - 6, top + 8, 3.4, 2.5, P.st4);
  ellipse(img, bx + 6, top + 8, 3.6, 2.6, P.st6);
  img.set(bx - 6, top + 5, P.gold3);
  img.set(bx + 6, top + 5, P.gold4);

  // Horned iron helm
  const hx = bx + 1;
  const hy = top + 2;
  img.rect(hx - 3, hy - 4, 7, 7, P.st4);
  img.rect(hx - 2, hy - 5, 5, 2, P.st5);
  img.vline(hx + 3, hy - 4, hy + 2, P.st6);
  limb(img, hx - 3, hy - 3, hx - 6, hy - 7, 0.5, P.par2);
  limb(img, hx + 4, hy - 3, hx + 7, hy - 7, 0.5, P.par3);

  // Cinder halberd poses
  let ax0 = bx - 6;
  let ay0 = g - 2;
  let ax1 = bx - 9;
  let ay1 = top - 4;
  let bladeDir = -1;
  if (f === 4) {
    // Cleave windup: halberd raised high behind head
    ax0 = bx + 2;
    ay0 = top + 14;
    ax1 = bx - 10;
    ay1 = top - 6;
    bladeDir = -1;
  } else if (f === 5) {
    // Cleave strike: heavy axe slammed ahead onto the floor
    ax0 = bx + 4;
    ay0 = top + 13;
    ax1 = bx + 18;
    ay1 = g - 7;
    bladeDir = 1;
  } else if (f === 6) {
    // Fissure windup: held vertical high ahead, glowing butt ready to slam
    ax0 = bx + 9;
    ay0 = g - 11;
    ax1 = bx + 9;
    ay1 = top - 6;
    bladeDir = 1;
  } else if (f === 7) {
    // Fissure strike: halberd butt driven straight into the stone!
    ax0 = bx + 11;
    ay0 = g - 1;
    ax1 = bx + 11;
    ay1 = top + 1;
    bladeDir = 1;
  } else if (f === 8) {
    // Recover: halberd planted low and angled forward
    ax0 = bx + 4;
    ay0 = top + 15;
    ax1 = bx + 15;
    ay1 = g - 6;
    bladeDir = 1;
  }

  // Halberd shaft & burning axe head
  limb(img, ax0, ay0, ax1, ay1, 0.85, P.wood3);
  const axeHot = f === 4 || f === 5 || f === 6 || f === 7;
  // Axe head blade
  tri(img, [ax1, ay1 - 2], [ax1 + bladeDir * 6, ay1 + 2], [ax1, ay1 + 5], P.steel5);
  img.line(ax1 + bladeDir * 5, ay1, ax1 + bladeDir * 6, ay1 + 4, axeHot ? P.fire5 : P.steel6);
  // Top spear spike
  img.line(ax1, ay1 - 2, ax1 + (f === 5 ? 3 : 0), ay1 - 6, P.steel6);

  // Heavy cracked heater shield — held firmly in front during idle/march (visual cue for frontal guard!)
  const guarding = f <= 3;
  if (guarding) {
    const shX = bx + 7;
    const shY = top + 10;
    img.rect(shX, shY, 6, 13, P.st4);
    img.vline(shX + 5, shY, shY + 11, P.st6);
    img.vline(shX, shY, shY + 11, P.st2);
    img.hline(shX, shX + 5, shY, P.gold3);
    img.hline(shX + 1, shX + 4, shY + 13, P.st3);
    // Gold cross emblem on shield face
    img.vline(shX + 3, shY + 2, shY + 10, P.gold2);
    img.hline(shX + 1, shX + 4, shY + 5, P.gold3);
  } else {
    // Shield swung back/down during attack & recovery (opening clearly visible!)
    const shX = bx - 9;
    const shY = top + 14;
    img.rect(shX, shY, 5, 10, P.st3);
    img.hline(shX, shX + 4, shY, P.gold2);
  }

  img.outline(P.abyss);

  // Glowing ember visor & molten axe edge drawn on top of outline
  const vCol = axeHot ? P.fire6 : f === 8 ? P.fire1 : P.fire4;
  img.hline(hx - 1, hx + 3, hy - 1, vCol);
  img.set(hx + 2, hy - 1, axeHot ? P.fire6 : P.fire5);
  if (axeHot) {
    img.set(ax1 + bladeDir * 6, ay1 + 2, P.fire6);
    if (f === 6 || f === 7) img.set(ax0, ay0 - 1, P.fire5);
  }
  return img;
}

export function paintCryptFoes(): Pixmap {
  const sheet = new Pixmap(CRYPT_FOE_W * CRYPT_FOE_FRAMES, CRYPT_FOE_H * CRYPT_FOE_ROWS.length);
  const painters = [paintAcolyte, paintWraith, paintOathbound];
  painters.forEach((paint, row) => {
    for (let f = 0; f < CRYPT_FOE_FRAMES; f++) {
      sheet.blit(paint(f), f * CRYPT_FOE_W, row * CRYPT_FOE_H);
    }
  });
  return sheet;
}
