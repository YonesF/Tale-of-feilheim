/** DOM layer of Adventure Mode: HUD, dialogue box, panels, touch controls. */
import { bearing, compassRow, nearestMark, type Waymark } from './compass.ts';
import { hudSceneRow } from '../data/hud-scenes.ts';
import { touchButtons } from '../../scripts/desktop.ts';
import { sfx } from '../../scripts/sound.ts';
import type { Input } from '../engine/core.ts';
import { PAD, type PadFrame } from '../engine/gamepad.ts';
import { voiceMenus } from './feel.ts';
import { wireKeyEditor } from './key-editor.ts';
import { sprite } from './hud.ts';
import { signIcon, type SignKey } from './signs.ts';
import { focusables, hintLine, moveFocus, stepControl, stepTabs, wireWidgets, sign } from './widgets.ts';

/** What a title card says beyond its words. */
export type TitleTone = 'fall' | 'triumph';

/** The most road the compass strip shows at once (tile columns). */
const MM_SPAN = 2600;

/** ms a closed panel takes to fade: as in game.css. */
export const PANEL_OUT = 130;

export class GameUI {
  readonly root: HTMLElement;
  readonly viewport: HTMLElement;
  private areaName: HTMLElement;
  private title: HTMLElement;
  private fallen: HTMLElement;
  /** Seconds left of the death screen’s fade before it is hidden (T-152). */
  private fallenOut = 0;
  private hint: HTMLElement;
  private notice: HTMLElement;
  private noticeText: HTMLElement;
  private dialogue: HTMLElement;
  private speaker: HTMLElement;
  private line: HTMLElement;
  private panel: HTMLElement;
  private panelBody: HTMLElement;
  private panelFoot: HTMLElement;
  private minimap: HTMLElement;
  private mmPlayer: HTMLElement;
  private mmLabel: HTMLElement;
  private mmMarks: Waymark[] = [];
  private mmHover?: Waymark;
  private mmCols = 1;
  private mmSpan = 1;
  private mmCol = -1;
  readonly touch: HTMLElement;
  private actBtn: HTMLElement;
  private skillBtn: HTMLElement;
  /** Slot 2's button (T-077): the free top-left cell of the actions, hidden while slot 2 is empty. */
  private skill2Btn: HTMLElement;
  private skill2Label: string | null = null;
  private skill2Ready = true;
  private skillLabel = '';
  private skillReady = true;
  private lastFocus: HTMLElement | null = null;
  private dialogueState: { lines: string[]; index: number; shown: number; timer: number; done: () => void } | null = null;
  private panelClose: (() => void) | null = null;
  private hintText = '';

  constructor(stage: HTMLElement, input: Input, signal: AbortSignal, handlers: { menu: () => void; map: () => void; help: () => void; ready?: () => void }) {
    const root = document.createElement('div');
    root.className = 'g-root';
    root.innerHTML = `
      <div class="g-viewport"></div>
      <div class="g-vignette" aria-hidden="true"></div>
      <header class="g-hud">
        <div class="g-area"><div class="g-place">
          <span class="g-area-kicker">Realm I · Feilheim</span><span class="g-area-name"></span>
        </div></div>
        <div class="g-minimap" role="group" aria-label="West to east. Distances in tiles.">
          <div class="g-mm-rail">
            <b aria-hidden="true">W</b>
            <div class="g-mm-track"><i class="g-mm-player" aria-hidden="true"></i></div>
            <b aria-hidden="true">E</b>
          </div>
          <span class="g-mm-label"></span>
        </div>
        <div class="g-buttons">
          <button type="button" class="btn btn--sm btn--icon" data-g="map" aria-label="Map and fast travel (M)" title="Map (M)">${sign('map')}</button>
          <button type="button" class="btn btn--sm btn--icon" data-g="help" aria-label="Controls (H)" title="Controls (H)">${sign('ask')}</button>
          <button type="button" class="btn btn--sm btn--icon btn--primary" data-g="menu" aria-label="Pause menu (Esc)" title="Menu (Esc)">${sign('rest')}</button>
        </div>
      </header>
      <div class="g-fallen" role="alert" hidden>
        <p class="g-fallen-head">You died</p>
        <p class="g-fallen-line"></p>
        <p class="g-fallen-where"></p>
        <p class="g-fallen-after"></p>
      </div>
      <div class="g-title" aria-live="polite"></div>
      <p class="g-hint" aria-live="polite"></p>
      <button type="button" class="btn btn--primary g-ready" data-g="ready" hidden>Ready</button>
      <div class="g-notice" data-g-notice role="status" aria-live="polite" hidden>
        <span class="g-notice-text"></span>
        <button type="button" class="btn btn--sm btn--icon g-notice-close" data-g="notice-close" aria-label="Dismiss notice">${sign('close')}</button>
      </div>
      <section class="g-dialogue frame" hidden aria-live="polite">
        <p class="g-speaker"></p>
        <span class="g-face" aria-hidden="true" hidden></span>
        <p class="g-line"></p>
        <span class="g-next" aria-hidden="true">▼</span>
      </section>
      <div class="g-panel" hidden>
        <div class="g-panel-frame frame frame--gold" role="dialog" aria-modal="true" aria-labelledby="g-panel-h">
          <button type="button" class="btn btn--icon btn--sm g-panel-close" data-g="close" aria-label="Close panel (Esc)">${sign('close')}</button>
          <div class="g-panel-body kit-scroll" tabindex="0"></div>
          <div class="g-panel-foot" hidden></div>
        </div>
      </div>
      <div class="g-touch" hidden>
        <div class="g-pad">
          <button type="button" class="g-tbtn" data-t="left" aria-label="Walk left">◀</button>
          <button type="button" class="g-tbtn" data-t="right" aria-label="Walk right">▶</button>
        </div>
        <div class="g-pad g-pad--actions">
          <button type="button" class="g-tbtn g-tbtn--act" data-t="interact" aria-label="Interact">Act</button>
          <button type="button" class="g-tbtn g-tbtn--dash" data-t="dash" aria-label="Dash">Dash</button>
          <button type="button" class="g-tbtn g-tbtn--skill" data-t="skill" aria-label="Class skill">Skill</button>
          <button type="button" class="g-tbtn g-tbtn--skill g-tbtn--skill2" data-t="skill2" aria-label="Slot 2" hidden>Skill</button>
          <button type="button" class="g-tbtn g-tbtn--strike" data-t="attack" aria-label="Strike">Strike</button>
          <button type="button" class="g-tbtn g-tbtn--jump" data-t="jump" aria-label="Jump">Jump</button>
        </div>
      </div>`;
    stage.append(root);
    this.root = root;
    const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
    this.viewport = q('.g-viewport');
    this.areaName = q('.g-area-name');
    this.title = q('.g-title');
    this.fallen = q('.g-fallen');
    this.hint = q('.g-hint');
    this.notice = q('.g-notice');
    this.noticeText = q('.g-notice-text');
    this.dialogue = q('.g-dialogue');
    this.speaker = q('.g-speaker');
    this.line = q('.g-line');
    this.panel = q('.g-panel');
    this.panelBody = q('.g-panel-body');
    this.panelFoot = q('.g-panel-foot');
    this.minimap = q('.g-minimap');
    this.mmPlayer = q('.g-mm-player');
    this.mmLabel = q('.g-mm-label');
    this.mmLabel.setAttribute('aria-hidden', 'true');
    this.mmPlayer.style.setProperty('--glyph', String(compassRow('Player')));
    this.touch = q('.g-touch');
    // A touch that starts on a pad must not become a click on a panel that opened under the finger.
    this.touch.addEventListener('touchend', (e) => e.preventDefault(), { passive: false, signal });
    this.actBtn = q('[data-t="interact"]');
    this.skillBtn = q('[data-t="skill"]');
    this.skill2Btn = q('[data-t="skill2"]');

    // HUD buttons
    root.addEventListener(
      'click',
      (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>('[data-g]');
        if (!b) return;
        const what = b.dataset.g;
        if (what === 'menu') handlers.menu();
        else if (what === 'map') handlers.map();
        else if (what === 'help') handlers.help();
        else if (what === 'ready') handlers.ready?.();
        else if (what === 'close') this.closePanel();
        else if (what === 'notice-close') this.hideNotice();
      },
      { signal },
    );

    // Menu controls (widgets.ts). The arrows walk the controls only in menu views (data-nav="menu");
    // in text panels they keep scrolling. The close button and the scroll area are left to Tab.
    voiceMenus(this.panel, signal);
    wireKeyEditor(this.panel, signal);
    wireWidgets(
      this.panel,
      signal,
      () => (this.panelBody.querySelector(':scope > [data-nav="menu"]') ? this.panel.querySelector<HTMLElement>('.g-panel-frame') : null),
      '.g-panel-close, .g-panel-body',
    );

    // Clicking the panel backdrop closes it.
    this.panel.addEventListener('click', (e) => {
      if (e.target === this.panel) this.closePanel();
    }, { signal });
    // Tapping the dialogue advances it.
    this.dialogue.addEventListener('click', () => this.advance(), { signal });

    // Touch controls for coarse pointers.
    if (touchButtons()) {
      this.touch.hidden = false;
      root.classList.add('has-touch');
    }
    this.touch.querySelectorAll<HTMLElement>('[data-t]').forEach((b) => input.bindButton(b, b.dataset.t as 'left', signal));
  }

  get isTouch(): boolean {
    return !this.touch.hidden;
  }

  setArea(name: string): void {
    if (this.areaName.textContent === name) return;
    this.areaName.textContent = name;
    this.areaName.parentElement!.style.setProperty('--scene-row', String(hudSceneRow(name)));
  }

  /** `tone`: a fall in crimson under the skull, a triumph in gold under the crest (T-174). */
  showTitle(title: string, subtitle: string, kicker?: string, accolade?: string, tone?: TitleTone, sign?: SignKey): void {
    this.title.innerHTML = sign ? signIcon(sign) : '';
    this.title.classList.toggle('is-fall', tone === 'fall');
    this.title.classList.toggle('is-triumph', tone === 'triumph');
    this.title.classList.toggle('is-realm', Boolean(kicker));
    if (kicker || accolade) {
      const k = document.createElement('p');
      k.className = 'g-title-kicker';
      k.textContent = kicker ?? accolade ?? '';
      this.title.append(k);
    }
    const h = document.createElement('p');
    h.className = 'g-title-main';
    h.textContent = title;
    const s = document.createElement('p');
    s.className = 'g-title-sub';
    s.textContent = subtitle;
    this.title.append(h, s);
    this.title.classList.remove('is-on');
    void this.title.offsetWidth;
    this.title.classList.add('is-on');
  }

  /**
   * The Colosseum's death screen (T-152): over the picture and the HUD, under the hint bar, the panels and the touch
   * buttons. `waiting` while the rest of your company still fights: a lighter veil, and the sand stays in view. Showing
   * it again only changes its words.
   */
  showFallen(words: { line: string; where: string; after: string }, waiting: boolean): void {
    const f = this.fallen;
    for (const [part, text] of [['line', words.line], ['where', words.where], ['after', words.after]] as const) {
      const el = f.querySelector<HTMLElement>(`.g-fallen-${part}`)!;
      // Only what changed, so a screen reader hears it once.
      if (el.textContent !== text) el.textContent = text;
      el.hidden = !text;
    }
    f.classList.toggle('is-waiting', waiting);
    if (!f.hidden && !f.classList.contains('is-leaving')) return;
    this.fallenOut = 0;
    f.classList.remove('is-on', 'is-leaving');
    f.hidden = false;
    void f.offsetWidth;
    f.classList.add('is-on');
    // A title card still fading would only say it again, under it.
    this.title.classList.remove('is-on');
  }

  /** Fades the death screen out as you rise, or takes it away at once (`now`). */
  hideFallen(now = false): void {
    const f = this.fallen;
    if (f.hidden) return;
    if (!now) {
      if (!f.classList.contains('is-leaving')) this.fallenOut = 0.32;
      f.classList.add('is-leaving');
      return;
    }
    this.fallenOut = 0;
    f.hidden = true;
    f.classList.remove('is-on', 'is-leaving', 'is-waiting');
  }

  setRealmTheme(realm: 'feilheim' | 'aurelheim' | 'vesper' | 'stjernheim'): void {
    this.root.classList.toggle('is-aurelheim', realm === 'aurelheim');
    const kicker = this.root.querySelector<HTMLElement>('.g-area-kicker');
    if (kicker) kicker.textContent = realm === 'aurelheim' ? 'Realm IV · Aurelheim' : realm === 'stjernheim' ? 'Realm III · Stjernheim' : realm === 'vesper' ? 'Realm II · Vesperfen' : 'Realm I · Feilheim';
  }

  /** The Ready button between two bouts of the Colosseum (T-159): there while you look about, gone when you press it. */
  setReady(on: boolean): void {
    const b = this.root.querySelector<HTMLElement>('.g-ready')!;
    if (b.hidden === on) b.hidden = !on;
  }

  setHint(text: string | null): void {
    const t = text ?? '';
    if (t === this.hintText) return;
    this.hintText = t;
    this.hint.innerHTML = hintLine(t);
    this.hint.classList.toggle('is-on', Boolean(t));
    this.actBtn.classList.toggle('is-ready', Boolean(t));
  }

  /** Names the touch Skill button for the class's skill, and dims it while the skill recharges (T-048). */
  setSkill(label: string, ready: boolean): void {
    if (label !== this.skillLabel) {
      this.skillLabel = label;
      this.skillBtn.textContent = label;
      this.skillBtn.setAttribute('aria-label', `Class skill: ${label}`);
    }
    if (ready !== this.skillReady) {
      this.skillReady = ready;
      this.skillBtn.classList.toggle('is-cooling', !ready);
    }
  }

  /** Names the touch button for slot 2 and dims it while it recharges; null hides it (T-077). */
  setSkill2(label: string | null, ready: boolean): void {
    if (label !== this.skill2Label) {
      this.skill2Label = label;
      this.skill2Btn.hidden = !label;
      if (label) {
        this.skill2Btn.textContent = label;
        this.skill2Btn.setAttribute('aria-label', `Slot 2: ${label}`);
      }
    }
    if (ready !== this.skill2Ready) {
      this.skill2Ready = ready;
      this.skill2Btn.classList.toggle('is-cooling', !ready);
    }
  }

  /** Shows a non-blocking notice over the canvas (does not steal focus or pause play). */
  showNotice(text: string): void {
    this.noticeText.textContent = text;
    this.notice.hidden = false;
  }

  hideNotice(): void {
    this.notice.hidden = true;
    this.noticeText.textContent = '';
  }

  setMinimap(visible: boolean, landmarks: Array<{ label: string; x: number }> = [], cols = 1, tile = 1): void {
    this.minimap.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    this.mmCols = cols;
    // A road too long for the strip shows the stretch round the wanderer, and slides as they walk (T-138).
    this.mmSpan = Math.min(cols, MM_SPAN);
    this.mmHover = undefined;
    this.mmCol = -1;
    this.mmMarks = landmarks.map(({ label, x }) => ({ label, col: x / tile }));
    const track = this.minimap.querySelector('.g-mm-track')!;
    track.querySelectorAll('.g-mm-mark').forEach((m) => m.remove());
    for (const mark of this.mmMarks) {
      const m = document.createElement('span');
      m.className = 'g-mm-mark';
      m.style.left = this.mmSpan === cols ? `${mark.col / cols * 100}%` : `calc(${(mark.col / this.mmSpan * 100).toFixed(3)}% - var(--mm-from, 0%))`;
      m.style.setProperty('--glyph', String(compassRow(mark.label)));
      m.setAttribute('aria-hidden', 'true');
      m.onmouseenter = () => { this.mmHover = mark; this.updateBearing(); };
      m.onmouseleave = () => { this.mmHover = undefined; this.updateBearing(); };
      track.append(m);
    }
  }

  private updateBearing(): void {
    const mark = this.mmHover ?? nearestMark(this.mmMarks, this.mmCol);
    const label = mark ? bearing(mark, this.mmCol) : '';
    if (this.mmLabel.textContent === label) return;
    this.mmLabel.textContent = label;
    if (mark) {
      const distance = Math.round(Math.abs(mark.col - this.mmCol));
      const direction = mark.col < this.mmCol ? 'west' : 'east';
      this.minimap.setAttribute('aria-label', distance
        ? `${mark.label}, ${distance} ${distance === 1 ? 'tile' : 'tiles'} to the ${direction}`
        : `At ${mark.label}`);
    }
  }

  /**
   * The other players on the compass (T-144). One beyond the stretch it shows waits at that end, so you can always tell
   * which way to go to them.
   */
  setMinimapFriends(friends: readonly { name: string; color: string; col: number }[]): void {
    const track = this.mmPlayer.parentElement!;
    const tags = [...track.querySelectorAll<HTMLElement>('.g-mm-friend')];
    for (const extra of tags.splice(friends.length)) extra.remove();
    const from = Math.max(0, Math.min(this.mmCols - this.mmSpan, this.mmCol - this.mmSpan / 2));
    friends.forEach((f, i) => {
      const el = tags[i] ?? track.appendChild(document.createElement('i'));
      const at = (f.col - from) / this.mmSpan;
      el.className = `g-mm-friend${at < 0 ? ' is-west' : at > 1 ? ' is-east' : ''}`;
      el.style.left = `${Math.max(0, Math.min(1, at)) * 100}%`;
      el.style.setProperty('--who', f.color);
      el.title = f.name;
    });
  }

  setMinimapPlayer(col: number): void {
    // Half-column precision retains the centre of a tile, even on the long East Road.
    const next = Math.max(0, Math.min(this.mmCols, Math.round(col * 2) / 2));
    if (next === this.mmCol) return;
    this.mmCol = next;
    const from = Math.max(0, Math.min(this.mmCols - this.mmSpan, next - this.mmSpan / 2));
    this.mmPlayer.style.left = `${(next - from) / this.mmSpan * 100}%`;
    this.mmPlayer.parentElement!.style.setProperty('--mm-from', `${(from / this.mmSpan * 100).toFixed(3)}%`);
    this.mmPlayer.parentElement!.classList.toggle('is-long', this.mmSpan < this.mmCols);
    this.updateBearing();
  }

  // ── Dialogue (typewriter) ────────────────────────────────────────────
  get busy(): boolean {
    return Boolean(this.dialogueState) || !this.panel.hidden;
  }

  /** `face`: the atlas frame of whoever speaks, shown from the chest up. */
  say(speaker: string, lines: string[], done: () => void, face?: string): void {
    // A fading title card would sit right behind the box; let the words have the stage.
    this.title.classList.remove('is-on');
    this.dialogue.hidden = false;
    this.speaker.textContent = speaker;
    const niche = this.dialogue.querySelector<HTMLElement>('.g-face')!;
    niche.hidden = !face;
    niche.replaceChildren(...(face ? [sprite(face, 4)] : []));
    this.dialogueState = { lines, index: 0, shown: 0, timer: 0, done };
    this.line.textContent = '';
    this.setHint(null);
  }

  /** Called every frame by the game; reveals characters over time. */
  tick(dt: number, reduced: boolean): void {
    if (this.fallenOut > 0 && (this.fallenOut -= dt) <= 0) this.hideFallen(true);
    const d = this.dialogueState;
    if (!d) return;
    const text = d.lines[d.index];
    if (d.shown >= text.length) return;
    d.timer += dt;
    const cps = reduced ? 10_000 : 52;
    const before = d.shown;
    d.shown = Math.min(text.length, Math.floor(d.timer * cps));
    if (d.shown !== before) {
      this.line.textContent = text.slice(0, d.shown);
      if (Math.floor(d.shown / 3) !== Math.floor(before / 3) && text[d.shown - 1] !== ' ') sfx('talk');
    }
    this.dialogue.classList.toggle('is-complete', d.shown >= text.length);
  }

  advance(): void {
    const d = this.dialogueState;
    if (!d) return;
    const text = d.lines[d.index];
    if (d.shown < text.length) {
      d.shown = text.length;
      d.timer = text.length;
      this.line.textContent = text;
      this.dialogue.classList.add('is-complete');
      return;
    }
    if (d.index < d.lines.length - 1) {
      d.index++;
      d.shown = 0;
      d.timer = 0;
      this.line.textContent = '';
      this.dialogue.classList.remove('is-complete');
      sfx('blip');
      return;
    }
    this.endDialogue();
  }

  endDialogue(): void {
    const d = this.dialogueState;
    this.dialogueState = null;
    this.dialogue.hidden = true;
    this.dialogue.classList.remove('is-complete');
    d?.done();
  }

  // ── Panels ───────────────────────────────────────────────────────────
  openPanel(html: string, onClose: () => void, wire?: (body: HTMLElement) => void): void {
    this.lastFocus = document.activeElement as HTMLElement | null;
    for (const b of this.touch.querySelectorAll('.g-tbtn.is-down')) {
      b.dispatchEvent(new PointerEvent('pointercancel'));
    }
    window.clearTimeout(this.sweep);
    this.fillPanel(html);
    this.panel.inert = false;
    this.panel.hidden = false;
    this.panelClose = onClose;
    wire?.(this.panelBody);
    sfx('open');
    this.focusPanelSoon();
  }

  /** Swaps what an open panel shows (a menu moving between its views), keeping its close callback. */
  replacePanel(html: string): void {
    if (this.panel.hidden) return;
    this.fillPanel(html);
    sfx('select');
    this.focusPanelSoon();
  }

  private fillPanel(html: string): void {
    this.panelBody.innerHTML = html;
    const foot = this.panelBody.querySelector<HTMLElement>(':scope > .g-actions:last-child');
    if (foot) {
      this.panelFoot.replaceChildren(foot);
      this.panelFoot.hidden = false;
    } else {
      this.panelFoot.innerHTML = '';
      this.panelFoot.hidden = true;
    }
    this.panelBody.scrollTop = 0;
  }

  /** Focus goes to the panel's [data-autofocus] control, else to its close button. */
  private focusPanelSoon(): void {
    requestAnimationFrame(() =>
      (this.panel.querySelector<HTMLElement>('[data-autofocus]') ?? this.panel.querySelector<HTMLElement>('.g-panel-close'))?.focus({ preventScroll: true }),
    );
  }

  get panelOpen(): boolean {
    return !this.panel.hidden;
  }

  /** While true the open panel asks for an answer and cannot be closed (the Colosseum's cards, T-148). */
  locked = false;

  /** What the closed panel held, cleared once it has faded (T-175). */
  private sweep = 0;

  closePanel(): void {
    if (this.panel.hidden || this.locked) return;
    // Closed at once for hands and readers; the picture alone takes a few frames to go (game.css).
    this.panel.hidden = true;
    this.panel.inert = true;
    this.sweep = window.setTimeout(() => {
      this.panelBody.innerHTML = '';
      this.panelFoot.innerHTML = '';
      this.panelFoot.hidden = true;
    }, PANEL_OUT);
    const cb = this.panelClose;
    this.panelClose = null;
    sfx('close');
    cb?.();
    this.lastFocus?.focus?.({ preventScroll: true });
  }

  /**
   * Gamepad control of the open panel (T-010, D-035). The d-pad or left stick moves focus; in menu
   * views ◀ ▶ change the focused control instead, as the arrow keys do. A presses the focused
   * control, LB and RB switch tabs, and the right stick scrolls. B, View and Menu are the game's.
   */
  padNav(f: PadFrame): void {
    const frame = this.panel.querySelector<HTMLElement>('.g-panel-frame');
    if (this.panel.hidden || !frame) return;
    const menu = Boolean(this.panelBody.querySelector(':scope > [data-nav="menu"]'));
    const active = document.activeElement;
    const at = active instanceof HTMLElement && frame.contains(active) && active !== this.panelBody ? active : null;
    if (f.pressed.has('a')) at?.click();
    else if (f.pressed.has('lb') || f.pressed.has('rb')) stepTabs(frame, f.pressed.has('rb') ? 1 : -1);
    else if (f.nav) {
      const dir = f.nav === 'down' || f.nav === 'right' ? 1 : -1;
      if (menu && (f.nav === 'left' || f.nav === 'right')) {
        if (at) stepControl(at, dir);
      } else moveFocus(frame, dir, menu ? '.g-panel-close, .g-panel-body' : '.g-panel-body');
    }
    if (f.state.ry) {
      const scroll = this.panelBody.querySelector<HTMLElement>('[data-pad-scroll]') ?? this.panelBody;
      scroll.scrollTop += f.state.ry * PAD.scrollSpeed * f.dt;
    }
  }

  /** Keeps Tab inside the open panel. */
  trapFocus(e: KeyboardEvent): void {
    if (e.key !== 'Tab' || this.panel.hidden) return;
    const items = focusables(this.panel);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}
