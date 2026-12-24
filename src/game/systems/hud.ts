/**
 * The minimal combat HUD: hearts, souls and relics under the area name, and a
 * boss bar that only exists during the fight. It is DOM (crisp at any size,
 * readable by assistive tech) drawn with the game's own atlas sprites, and it
 * only touches the DOM when a value actually changes.
 *
 * T-075 (D-058) added the XP bar under it: the level, a slim pixel bar that fills in steps, a gold pip while skill
 * points wait, and on a level-up a flash and the line "Level N · a skill point" for 2.5 s (never a toast, TD-032).
 * It has its own rule: shown whenever any XP has been earned, in every area. Being DOM, it leaves the canvas that
 * `measure` records alone.
 *
 * T-077 added slot 2's chip beside slot 1's: the same icon, cooldown veil and key (Q / RB), hidden while slot 2 is empty.
 */
import { ATLAS_URL, FRAMES } from '../../generated/atlas.ts';
import { ALL_RELICS } from '../data/relics.ts';
import type { ActionId } from '../data/abilities.ts';
import { TREE_TEXT } from '../../content/strings.ts';
import { replay } from './feel.ts';
import { signEl, signIcon, signStyle } from './signs.ts';

const ATLAS_W = 512;

function paint(el: HTMLElement, key: string, scale: number): void {
  const f = FRAMES[key];
  if (!f) return;
  el.style.width = `${f[2] * scale}px`;
  el.style.height = `${f[3] * scale}px`;
  el.style.backgroundPosition = `${-f[0] * scale}px ${-f[1] * scale}px`;
  el.style.backgroundSize = `${ATLAS_W * scale}px auto`;
}

export function sprite(key: string, scale: number, cls = ''): HTMLElement {
  const el = document.createElement('i');
  el.className = `g-spr${cls ? ` ${cls}` : ''}`;
  el.setAttribute('aria-hidden', 'true');
  paint(el, key, scale);
  return el;
}

export interface HudState {
  visible: boolean;
  /** Hearts only matter where something can hurt you (the crypt). */
  hearts: boolean;
  hp: number;
  maxHp: number;
  /** Extra hearts granted by a blessing (shown pale gold, lost first). */
  ward: number;
  souls: number;
  relics: readonly string[];
  /** The class skill (T-048), where it can be used: its key on the device used last ('' on touch), and the share of its cooldown left. */
  skill?: SkillChipState | null;
  /** Slot 2 (T-077), the same way; null while it is empty. */
  skill2?: SkillChipState | null;
  /** Slot 2's key, shown while the slot is empty. */
  skill2Key?: string;
  /**
   * Experience (T-075), once any has been earned: the level, the bar's fill in whole pixels (0 to XP_BAR_W) and the
   * skill points waiting; null or left out hides the bar.
   */
  /** `key` names the skill tree's control for the device used last (T-076): P, LS, or '' on touch. */
  xp?: { level: number; fill: number; points: number; key?: string } | null;
}

/** Progress is quantized to 64 steps and stretches to the available HUD width. */
export const XP_BAR_W = 64;

export const RELIC_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(ALL_RELICS).map(([id, relic]) => [id, relic.name]),
);

/** One slot's chip on the HUD: what it holds, its key, and the share of its cooldown left. */
export interface SkillChipState {
  id: ActionId;
  name: string;
  key: string;
  left: number;
}

/** A slot's chip (T-048; two from T-077): the skill's icon, a veil that drains with the cooldown, and its key. */
class SkillChip {
  readonly el: HTMLElement;
  private icon: HTMLElement;
  private cd: HTMLElement;
  private keyEl: HTMLElement;

  constructor(slot: number) {
    this.el = document.createElement('span');
    this.el.className = 'g-skill';
    this.el.dataset.slot = String(slot);
    this.el.setAttribute('role', 'img');
    this.icon = signEl('skill.rising-arc', false, 'g-skill-icon');
    this.cd = document.createElement('i');
    this.cd.className = 'g-skill-cd';
    this.keyEl = document.createElement('b');
    this.keyEl.className = 'g-skill-key';
    this.el.append(this.icon, this.cd, this.keyEl);
  }

  /** Null is an empty slot: it keeps its place and its key, so the player knows the button is there. */
  update(sk: SkillChipState | null | undefined, emptyKey = ''): void {
    this.el.classList.toggle('is-empty', !sk);
    if (!sk) {
      this.el.classList.remove('is-ready');
      delete this.el.dataset.skill;
      this.cd.style.height = '0%';
      this.keyEl.textContent = emptyKey;
      this.keyEl.hidden = !emptyKey;
      this.el.setAttribute('aria-label', `Ability slot ${this.el.dataset.slot} empty${emptyKey ? ` (${emptyKey})` : ''}`);
      return;
    }
    const ready = sk.left <= 0;
    if (this.el.dataset.skill !== sk.id) {
      this.el.dataset.skill = sk.id;
      this.icon.style.cssText = signStyle(`skill.${sk.id}`);
    }
    this.el.classList.toggle('is-ready', ready);
    this.cd.style.height = `${Math.ceil(sk.left * 20) * 5}%`;
    this.keyEl.textContent = sk.key;
    this.keyEl.hidden = !sk.key;
    this.el.setAttribute('aria-label', ready ? `${sk.name} ready${sk.key ? ` (${sk.key})` : ''}` : `${sk.name} recharging`);
  }
}

/** A chip's part of the HUD's change key: it redraws in twentieths, so the DOM changes four times a second at most. */
function chipKey(sk: SkillChipState | null | undefined): string {
  return sk ? `${sk.id},${sk.key},${Math.ceil(sk.left * 20)}` : '';
}

export class Hud {
  /** The bar along the bottom (T-141): the abilities, always, and the hotbar where the hand can work. */
  readonly dock: HTMLElement;
  private stats: HTMLElement;
  private hearts: HTMLElement;
  private souls: HTMLElement;
  private soulCount: HTMLElement;
  private relics: HTMLElement;
  private soulsHad = -1;
  private skill: SkillChip;
  private skill2: SkillChip;
  private boss: HTMLElement;
  private bossName: HTMLElement;
  private bossFill: HTMLElement;
  private bossChip: HTMLElement;
  private bossMarks: HTMLElement;
  private favour: HTMLElement;
  private favourText: HTMLElement;
  private favourBar: HTMLElement;
  private favourValue = -1;
  private xp: HTMLElement;
  private xpLevel: HTMLElement;
  private xpBar: HTMLElement;
  private xpFill: HTMLElement;
  private xpPip: HTMLElement;
  /** "+1 · P" beside the pip while points wait (T-076). */
  private xpKey: HTMLElement;
  private xpNote: HTMLElement;
  private noteTimer: ReturnType<typeof setTimeout> | null = null;
  private key = '';

  constructor(root: HTMLElement) {
    root.style.setProperty('--g-atlas', `url("${ATLAS_URL}")`);
    this.stats = document.createElement('div');
    this.stats.className = 'g-stats';
    this.stats.hidden = true;
    this.hearts = document.createElement('span');
    this.hearts.className = 'g-hearts';
    this.souls = document.createElement('span');
    this.souls.className = 'g-souls';
    this.soulCount = document.createElement('b');
    this.souls.append(signEl('rite.soul', true), this.soulCount);
    this.relics = document.createElement('span');
    this.relics.className = 'g-relics';
    this.skill = new SkillChip(1);
    this.skill2 = new SkillChip(2);
    this.dock = document.createElement('div');
    this.dock.className = 'g-dock';
    const abilities = document.createElement('div');
    abilities.className = 'g-abilities';
    abilities.setAttribute('role', 'group');
    abilities.setAttribute('aria-label', 'Abilities');
    abilities.append(this.skill.el, this.skill2.el);
    this.dock.append(abilities);
    root.append(this.dock);
    this.stats.append(this.hearts, this.souls, this.relics);
    root.querySelector('.g-area')?.append(this.stats);

    // The XP bar (T-075): its own row in the place plate, under the hearts. The bar alone carries role="img" and the
    // label: on the row it would make the level-up note, a role="status" child, presentational and never read out.
    this.xp = document.createElement('div');
    this.xp.className = 'g-xp';
    this.xp.hidden = true;
    this.xp.innerHTML =
      '<b class="g-xp-level" aria-hidden="true"></b><span class="g-xp-bar" role="progressbar" aria-label="Experience"><i class="g-xp-fill"></i><i class="g-xp-trim"></i></span><i class="g-xp-pip" hidden></i><span class="g-xp-key" aria-hidden="true" hidden></span><span class="g-xp-note" role="status" hidden></span>';
    this.xpLevel = this.xp.querySelector('.g-xp-level')!;
    this.xpBar = this.xp.querySelector('.g-xp-bar')!;
    this.xpFill = this.xp.querySelector('.g-xp-fill')!;
    this.xpPip = this.xp.querySelector('.g-xp-pip')!;
    this.xpKey = this.xp.querySelector('.g-xp-key')!;
    this.xpNote = this.xp.querySelector('.g-xp-note')!;
    root.querySelector('.g-area')?.append(this.xp);

    this.boss = document.createElement('div');
    this.boss.className = 'g-boss';
    this.boss.hidden = true;
    this.boss.innerHTML = '<p class="g-boss-name"></p><div class="g-boss-bar"><div class="g-boss-well"><i class="g-boss-chip"></i><i class="g-boss-fill"></i><span class="g-boss-marks" aria-hidden="true"></span></div></div>';
    this.bossName = this.boss.querySelector('.g-boss-name')!;
    this.bossChip = this.boss.querySelector('.g-boss-chip')!;
    this.bossFill = this.boss.querySelector('.g-boss-fill')!;
    this.bossMarks = this.boss.querySelector('.g-boss-marks')!;
    this.favour = document.createElement('div');
    this.favour.className = 'g-favour';
    this.favour.hidden = true;
    this.favour.innerHTML = `
      ${signIcon('rite.favour', true)}
      <span>Favour</span><div role="meter" aria-label="Crowd favour"><i></i></div><b></b>`;
    this.favourBar = this.favour.querySelector('[role=meter]')!;
    this.favourText = this.favour.querySelector('b')!;
    this.boss.append(this.favour);
    root.append(this.boss);
  }

  update(s: HudState): void {
    // The cooldowns redraw in twentieths, so the DOM changes four times a second while they drain.
    const xp = s.xp ?? null;
    const key = `${s.visible}|${s.hearts}|${s.hp}|${s.maxHp}|${s.ward}|${s.souls}|${s.relics.join(',')}|${chipKey(s.skill)}|${chipKey(s.skill2)}|${s.skill2Key ?? ''}|${xp ? `${xp.level},${xp.fill},${xp.points},${xp.key ?? ''}` : ''}`;
    if (key === this.key) return;
    this.key = key;
    this.updateXp(xp);
    this.skill.update(s.skill);
    this.skill2.update(s.skill2, s.skill2Key);
    this.stats.hidden = !s.visible;
    if (!s.visible) return;
    this.hearts.hidden = !s.hearts;
    const total = s.maxHp + s.ward;
    while (this.hearts.children.length < total) {
      const heart = document.createElement('i');
      heart.className = 'g-heart';
      this.hearts.append(heart);
    }
    while (this.hearts.children.length > total) this.hearts.lastElementChild?.remove();
    [...this.hearts.children].forEach((el, i) => {
      const h = el as HTMLElement;
      const ward = i >= s.maxHp;
      const full = ward ? i - s.maxHp < s.ward : i < s.hp;
      h.classList.toggle('is-empty', !full);
      h.classList.toggle('is-ward', ward);
    });
    this.hearts.setAttribute('aria-label', `Health ${s.hp} of ${s.maxHp}${s.ward ? `, plus ${s.ward} warding heart` : ''}`);
    this.hearts.setAttribute('role', 'img');
    if (s.souls !== this.soulsHad && this.soulsHad >= 0) {
      const gain = s.souls > this.soulsHad;
      this.souls.classList.remove(gain ? 'is-spent' : 'is-gain');
      replay(this.souls, gain ? 'is-gain' : 'is-spent');
    }
    this.soulsHad = s.souls;
    this.soulCount.textContent = String(s.souls);
    this.hearts.classList.toggle('is-low', s.hp <= 1 && s.maxHp > 1);
    this.souls.setAttribute('aria-label', `${s.souls} souls`);
    this.souls.setAttribute('role', 'img');
    this.souls.hidden = s.souls <= 0;
    const have = this.relics.dataset.have ?? '';
    if (have !== s.relics.join(',')) {
      this.relics.dataset.have = s.relics.join(',');
      this.relics.replaceChildren(
        ...s.relics.map((id) => {
          const el = signEl(`relic.${id}`, true, 'g-relic');
          el.title = RELIC_NAMES[id] ?? id;
          return el;
        }),
      );
      this.relics.setAttribute('aria-label', s.relics.length ? `Relics: ${s.relics.map((r) => RELIC_NAMES[r] ?? r).join(', ')}` : '');
    }
  }

  /** The XP bar (T-075): shown whenever any XP has been earned, in any area. */
  private updateXp(xp: HudState['xp']): void {
    this.xp.hidden = !xp;
    if (!xp) return;
    const level = String(xp.level);
    if (this.xpLevel.textContent !== level) this.xpLevel.textContent = level;
    const percent = 100 * Math.max(0, Math.min(XP_BAR_W, Math.round(xp.fill))) / XP_BAR_W;
    const w = `${percent}%`;
    if (this.xpFill.style.width !== w) this.xpFill.style.width = w;
    this.xpPip.hidden = xp.points <= 0;
    const pts = xp.points === 1 ? 'a skill point' : `${xp.points} skill points`;
    this.xpBar.setAttribute('aria-valuenow', String(Math.round(percent)));
    this.xpBar.setAttribute(
      'aria-valuetext',
      `Level ${xp.level}, ${Math.round(percent)}% to the next${xp.points > 0 ? `, ${pts} waiting for the skill tree` : ''}`,
    );
    const key = xp.key ?? 'P';
    this.xpPip.title = xp.points > 0 ? `${pts} waiting: ${key ? `${key} opens` : 'Menu, then Skills, opens'} the skill tree` : '';
    this.xpKey.hidden = xp.points <= 0;
    const label = xp.points > 0 ? TREE_TEXT.pipKey(xp.points, key) : '';
    if (this.xpKey.textContent !== label) this.xpKey.textContent = label;
  }

  /**
   * A level gained (T-075): the bar flashes in three steps, the level stamps, the pip blinks for 6 s, and the plate
   * reads "Level N · a skill point" for 2.5 s. Reduced motion keeps the line and drops the flash and blink (CSS).
   */
  levelUp(level: number, gained = 1, noteMs = 2500, hint = ''): void {
    for (const el of [this.xp, this.xpPip]) replay(el, 'is-up');
    // The first level ever says where the point is spent (T-076): "Skill point! Press P".
    this.xpNote.textContent = hint || `Level ${level} · ${gained === 1 ? 'a skill point' : `${gained} skill points`}`;
    this.xpNote.hidden = false;
    if (this.noteTimer !== null) clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => {
      this.noteTimer = null;
      this.xpNote.hidden = true;
    }, noteMs);
  }

  /** Shakes the hearts when the player is hurt. */
  flinch(): void {
    replay(this.hearts, 'is-hurt');
  }

  /** `marks`: the shares of its health at which it changes, notched into the bar (T-174). */
  showBoss(name: string, frac: number, style: 'guardian' | 'aldric1' | 'aldric2' = 'guardian', high = false, marks: readonly number[] = []): void {
    this.boss.classList.toggle('is-high', high);
    if (this.boss.hidden) this.boss.hidden = false;
    if (this.bossName.textContent !== name) {
      // "King Aldric · The Radiant Sovereign": the name large, what they are called after it.
      const [who, ...rest] = name.split(' · ');
      this.bossName.textContent = who!;
      if (rest.length) {
        const title = document.createElement('span');
        title.textContent = ` · ${rest.join(' · ')}`;
        this.bossName.append(title);
      }
    }
    const notches = marks.join();
    if (this.bossMarks.dataset.at !== notches) {
      this.bossMarks.dataset.at = notches;
      this.bossMarks.replaceChildren(...marks.map((m) => {
        const el = document.createElement('i');
        el.style.left = `${m * 100}%`;
        return el;
      }));
    }
    this.boss.classList.toggle('is-aldric', style === 'aldric1' || style === 'aldric2');
    this.boss.classList.toggle('is-crimson', style === 'aldric2');
    const pct = `${Math.max(0, Math.min(1, frac)) * 100}%`;
    if (this.bossFill.style.width !== pct) {
      this.bossFill.style.width = pct;
      this.bossChip.style.width = pct;
    }
  }

  showFavour(points: number, notice: string): void {
    if (this.favour.hidden) this.favour.hidden = false;
    if (points !== this.favourValue) {
      this.favourValue = points;
      this.favourBar.setAttribute('aria-valuenow', String(points));
      this.favourBar.style.setProperty('--filled', points + '%');
      this.favour.classList.toggle('is-full', points === 100);
    }
    const label = notice || (points === 100 ? 'Honoured' : points + ' / 100');
    if (label !== this.favourText.textContent) this.favourText.textContent = label;
  }

  hideFavour(): void {
    this.favour.hidden = true;
  }

  hideBoss(): void {
    this.hideFavour();
    this.boss.hidden = true;
    this.boss.classList.remove('is-aldric', 'is-crimson');
  }
}
