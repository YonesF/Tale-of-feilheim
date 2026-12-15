import { TRACK, castFrame, castOffset, isCast } from '../data/casts.ts';
import { PlayerController, type PlayerSkill } from '../systems/player.ts';

/** Baked PixelFX frames. A fixed-origin spell shares its wall limits with resolveCast.
 * Existing casts carry a lighter, body-relative signature during their original animation. */
export function drawSkillCast(
  g: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  s: PlayerSkill,
  x: number,
  y: number,
  height: number,
  camX: number,
  camY: number,
) {
  const { width, height: h, feet, frames, ids } = TRACK;
  const row = ids.indexOf(s.id);
  if (row < 0) return;
  const frame = isCast(s.id)
    ? castFrame(s.t)
    : Math.min(frames - 1, Math.floor((s.t * frames) / (s.travel ?? PlayerController.skillDone(s.id))));
  g.save();
  if (isCast(s.id)) {
    x = s.x0 + castOffset(s.id, frame) * s.dir;
    y = s.y0;
    if (s.castBounds) {
      const { left, right } = s.castBounds;
      g.beginPath();
      g.rect(Math.round(left - camX), 0, right - left, g.canvas.height);
      g.clip();
    }
  } else g.globalAlpha *= 0.75;
  g.translate(Math.round(x - camX), Math.round(y + height - camY));
  g.scale(s.dir, 1);
  g.drawImage(sheet, frame * width, row * h, width, h, -width / 2, -feet, width, h);
  g.restore();
}
