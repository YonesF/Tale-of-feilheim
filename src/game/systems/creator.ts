/**
 * The first adventure's character creator (T-045, D-036). Choices stay local until Begin;
 * the game owns persistence. The preview uses the same layers and colours as the world.
 */
import '../../styles/creator.css';
import { HERO_LOOK } from '../../generated/hero-look.ts';
import {
  CAPES, DEFAULT_LOOK, FACES, HAIR_COLOURS, HAIR_STYLES, HERO_CLASSES, SKIN_TONES, heroClass,
  type ClassId, type ColourOption, type HeroLook, type LookOption,
} from '../data/looks.ts';
import { CLASS_SKILL, SKILLS } from '../data/skills.ts';
import { loadImage } from '../engine/core.ts';
import { PAD, usePads } from '../engine/gamepad.ts';
import { reducedMotion } from '../../scripts/settings.ts';
import { sfx } from '../../scripts/sound.ts';
import { drawLookFrame, recolouredSheet } from './look.ts';
import { choice, esc, focusables, moveFocus, stepControl, toggle, wireWidgets, type WidgetChange } from './widgets.ts';

export interface CreatorOptions {
  onBegin: (look: HeroLook, viaPad: boolean) => void;
  onBack: () => void;
  usingPad?: boolean;
  /** Capes bought at the Cloakwright's (T-046); the others are shown locked. */
  ownedCapes?: readonly string[];
}

function options(name: string, label: string, value: string, values: readonly LookOption[]): string {
  return choice({ name, label, value, options: values.map((o) => ({ value: o.id, label: o.name })) });
}

function colours(name: string, label: string, value: string, values: readonly ColourOption[]): string {
  // Names accompany the swatches: a colour never has to be recognised by sight alone.
  const html = options(name, label, value, values);
  return values.reduce((out, o) => out.replace(`>${esc(o.name)}</button>`,
    `><span class="creator-swatch" style="--swatch:${esc(o.ramp[1])}" aria-hidden="true"></span>${esc(o.name)}</button>`), html);
}

/** Capes owned can be chosen; the others show their price and stay locked (T-046, D-038). */
function capes(value: string, owned: ReadonlySet<string>): string {
  return CAPES.reduce((out, c) => (owned.has(c.id) ? out : out.replace(
    `data-value="${esc(c.id)}">${esc(c.name)}</button>`,
    `data-value="${esc(c.id)}" aria-disabled="true" data-locked>${esc(c.name)}<span class="creator-price">${c.price} souls</span></button>`,
  )), options('cape', 'Cape', value, CAPES));
}

/** Mounts after the sheet loads, and returns a teardown that cancels all input and preview work. */
export async function createCharacter(host: HTMLElement, opts: CreatorOptions): Promise<() => void> {
  const sheet = await loadImage(HERO_LOOK.url);
  const abort = new AbortController();
  const { signal } = abort;
  const look: HeroLook = { ...DEFAULT_LOOK };
  const owned = new Set(['none', ...(opts.ownedCapes ?? [])]);
  let usingPad = Boolean(opts.usingPad);
  let finished = false;
  let coloured = recolouredSheet(sheet, look);
  let frame = 0;
  const root = document.createElement('section');
  root.className = 'creator';
  root.dataset.creator = '';
  root.setAttribute('aria-labelledby', 'creator-title');
  root.innerHTML = `
    <div class="creator-frame frame frame--gold">
      <header class="creator-header">
        <span class="kicker">A wanderer awakens</span>
        <h1 id="creator-title">Start your adventure</h1>
        <p>Choose the soul who will carry the flame.</p>
      </header>
      <div class="creator-body">
        <section class="creator-classes" aria-labelledby="creator-class-label">
          <h2 id="creator-class-label"><span>01</span> Choose your class</h2>
          <div class="creator-class-list" role="radiogroup" aria-labelledby="creator-class-label" data-setting="cls">
            ${HERO_CLASSES.map((c) => `<button type="button" class="creator-class" role="radio"
              aria-checked="${c.id === look.cls}" tabindex="${c.id === look.cls ? 0 : -1}" data-value="${esc(c.id)}">
              <span class="creator-class-name">${esc(c.name)}<span class="creator-class-mark" aria-hidden="true">◆</span></span>
              <span class="creator-class-blurb">${esc(c.blurb)}</span>
              <span class="creator-class-lean">${esc(c.lean)}</span>
              <span class="creator-class-skill">Skill · ${esc(SKILLS[CLASS_SKILL[c.id]].name)}</span>
            </button>`).join('')}
          </div>
        </section>
        <figure class="creator-portrait">
          <div class="creator-portrait-label">Your wanderer</div>
          <div class="creator-preview-stage">
            <canvas width="48" height="48" data-creator-preview role="img" aria-label="Blade wanderer preview"></canvas>
          </div>
          <figcaption>
            <strong data-creator-class-name>Blade</strong>
            <p data-creator-lean>${esc(heroClass(look.cls).lean)}</p>
            <span class="creator-portrait-note">The same wanderer you will see in the world.</span>
          </figcaption>
        </figure>
        <section class="creator-appearance" aria-labelledby="creator-look-label">
          <h2 id="creator-look-label"><span>02</span> Make it yours</h2>
          ${options('hair', 'Hair style', look.hair, HAIR_STYLES)}
          ${colours('hairColour', 'Hair colour', look.hairColour, HAIR_COLOURS)}
          ${colours('skin', 'Skin tone', look.skin, SKIN_TONES)}
          ${options('face', 'Face', look.face, FACES)}
          ${toggle({ name: 'helm', label: 'Wear class helm', on: look.helm })}
          <p class="creator-helm-note" data-creator-helm-note>The helm covers your hair and face. Choosing either reveals them.</p>
          ${capes(look.cape, owned)}
          <p class="creator-cape-note">Locked capes are sold for souls at the Cloakwright's stall in Feilheim, and stay yours.</p>
        </section>
        <p class="creator-future">Every class carries a blade. Your class sets your outfit and a small strength; skills come with the journey.</p>
      </div>
      <footer class="creator-footer">
        <button type="button" class="btn" data-creator-back>Back</button>
        <p class="creator-controls" data-creator-controls></p>
        <button type="button" class="btn btn--primary" data-creator-begin>Begin</button>
      </footer>
    </div>`;
  host.append(root);

  const body = root.querySelector<HTMLElement>('.creator-body')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-creator-preview]')!;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const helm = root.querySelector<HTMLElement>('[data-setting="helm"]')!;

  function device(pad: boolean): void {
    usingPad = pad;
    document.documentElement.toggleAttribute('data-pad', pad);
    root.querySelector<HTMLElement>('[data-creator-controls]')!.textContent = pad
      ? '↑ ↓ Move · ← → Change · A Choose · B Back'
      : 'Tab / ↑ ↓ Move · ← → Change · Enter Choose · Esc Back';
  }

  function draw(): void {
    g.clearRect(0, 0, canvas.width, canvas.height);
    drawLookFrame(g, coloured, look, `hero.idle.${reducedMotion() ? 0 : frame}`, 14, 12, 20, 24);
  }

  function refresh(): void {
    coloured = recolouredSheet(sheet, look);
    frame = 0;
    const cls = heroClass(look.cls);
    root.querySelector<HTMLElement>('[data-creator-class-name]')!.textContent = cls.name;
    root.querySelector<HTMLElement>('[data-creator-lean]')!.textContent = cls.lean;
    root.querySelector<HTMLElement>('[data-creator-helm-note]')!.textContent = look.helm
      ? 'The helm covers your hair and face. Choosing either reveals them.'
      : 'Your hair and face are visible. Your class helm is ready whenever you choose it.';
    helm.setAttribute('aria-checked', String(look.helm));
    helm.querySelector<HTMLElement>('.g-switch-text')!.textContent = look.helm ? 'On' : 'Off';
    canvas.setAttribute('aria-label', `${cls.name} wanderer preview, ${look.helm ? 'wearing a helm' : 'helm removed'}`);
    draw();
  }

  function finish(begin: boolean): void {
    if (finished) return;
    finished = true;
    if (begin) opts.onBegin({ ...look }, usingPad);
    else opts.onBack();
  }

  wireWidgets(root, signal, () => root);
  root.addEventListener('g-change', (event) => {
    const { name, value } = (event as CustomEvent<WidgetChange>).detail;
    if (name === 'cls') look.cls = value as ClassId;
    else if (name === 'helm') look.helm = Boolean(value);
    else if (name === 'hair' || name === 'hairColour' || name === 'skin' || name === 'face') {
      look[name] = String(value);
      look.helm = false;
    } else if (name === 'cape' && owned.has(String(value))) look.cape = String(value);
    else return;
    sfx('select');
    refresh();
  }, { signal });
  root.querySelector('[data-creator-back]')!.addEventListener('click', () => finish(false), { signal });
  root.querySelector('[data-creator-begin]')!.addEventListener('click', () => finish(true), { signal });
  root.addEventListener('pointerdown', () => device(false), { signal });
  root.addEventListener('keydown', (event) => {
    device(false);
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) finish(false);
    } else if (event.key === 'Tab') {
      const items = focusables(root);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }, { signal });
  usePads(signal, (f) => {
    if (f.used) device(true);
    if (finished) return;
    if (f.pressed.has('b')) { finish(false); return; }
    const active = document.activeElement;
    const at = active instanceof HTMLElement && root.contains(active) ? active : null;
    if (f.pressed.has('a')) at?.click();
    else if (f.nav) {
      const dir = f.nav === 'down' || f.nav === 'right' ? 1 : -1;
      if (at && (f.nav === 'left' || f.nav === 'right')) stepControl(at, dir);
      else moveFocus(root, dir);
    }
    if (f.state.ry) body.scrollTop += f.state.ry * PAD.scrollSpeed * f.dt;
  });
  device(usingPad);
  refresh();
  root.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]')!.focus({ preventScroll: true });
  // Recolour only on choice changes. The idle preview redraws a 48px canvas, never the atlas.
  const timer = window.setInterval(() => {
    if (document.hidden || finished) return;
    frame = (frame + 1) % 4;
    draw();
  }, 180);

  return () => {
    finished = true;
    abort.abort();
    window.clearInterval(timer);
    root.remove();
    document.documentElement.removeAttribute('data-pad');
  };
}
