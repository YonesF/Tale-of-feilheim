/** How the other players look in this game (T-143): the wanderer's own drawing, from an atlas in their look, and a name. */
import type { Renderer } from '../engine/core.ts';
import type { Images } from '../systems/render.ts';
import { FRAMES } from '../../generated/atlas.ts';
import { cleanArmor } from '../data/armor.ts';
import { cleanLook, DEFAULT_LOOK } from '../data/looks.ts';
import { paintHeroAtlas } from '../systems/look.ts';
import { PlayerController, type PlayerSkill } from '../systems/player.ts';
import { drawSkillCast } from '../world/cast-art.ts';
import type { PlayerInfo } from './room.ts';
import type { Other } from './together.ts';
import type { Named } from './company.ts';

const atlases = new WeakMap<PlayerInfo, HTMLImageElement | HTMLCanvasElement>();
function atlasOf(img: Images & { heroLook?: HTMLImageElement }, info: PlayerInfo): HTMLImageElement | HTMLCanvasElement {
  let a = atlases.get(info);
  if (!a) {
    const look = cleanLook(info.look) ?? DEFAULT_LOOK;
    a = paintHeroAtlas(img.atlas, img.heroLook, look, FRAMES, cleanArmor(info.armor, look.cls));
    atlases.set(info, a);
  }
  return a;
}

/** Draws one of them, and says where their name belongs. */
export function drawOther(r: Renderer, img: Images & { heroLook?: HTMLImageElement }, o: Other, camX: number, camY: number, names: Named[]): void {
  const s = o.shot;
  if (!s) return;
  const { body } = o;
  if (body.x < camX - 60 || body.x > camX + r.w + 60) return;
  const key = `hero.${s.anim}.${s.frame}`;
  const stub = {
    body,
    ghosts: [],
    anim: { name: s.anim, frame: r.has(key) ? s.frame : 0, t: 0 },
    facing: s.facing,
    atk: s.atk ? { ...s.atk, hit: { size: 0 } } : null,
  };
  r.withAtlas(atlasOf(img, o.info), () => {
    PlayerController.prototype.draw.call(stub as unknown as PlayerController, r, camX, camY, body.x, body.y, s.blink, false);
  });
  if (s.skill && img.castFx) {
    // A fixed-origin cast is drawn where it began; a game that does not say where is drawn at the body (NET-3).
    const skill = { ...s.skill, x0: s.skill.x0 ?? body.x + body.w / 2, y0: s.skill.y0 ?? body.y };
    drawSkillCast(r.ctx, img.castFx, skill as unknown as PlayerSkill, body.x + body.w / 2, body.y, body.h, camX, camY);
  }
  // Over the helm's horns (T-172).
  names.push({ slot: o.slot, name: o.info.name, health: s.hp / s.max, x: Math.round(body.x + body.w / 2 - camX), y: Math.round(body.y - camY - 14) });
}
