/**
 * The first adventure's character creator (T-045, D-036), redrawn as a pixel altar and one panel (T-051, D-042).
 * Choices stay local until Begin; the game owns persistence. The preview uses the same layers and colours as the world.
 * The markup, icons and altar art live in creator-view.ts.
 */
import '../../styles/creator.css';
import { HERO_LOOK } from '../../generated/hero-look.ts';
import { CAPES, cleanLook, DEFAULT_LOOK, DYES, EYES, FACES, HAIR_COLOURS, HAIR_STYLES, SKIN_TONES, heroClass, type ClassId, type HeroLook } from '../data/looks.ts';
import { loadImage } from '../engine/core.ts';
import { PAD, usePads } from '../engine/gamepad.ts';
import { reducedMotion } from '../../scripts/settings.ts';
import { sfx } from '../../scripts/sound.ts';
import { drawLook, recolouredSheet } from './look.ts';
import { ALTAR, HERO_AT, altarPixels, classSkill, creatorNote, renderCreator } from './creator-view.ts';
import { voiceMenus } from './feel.ts';
import { focusables, moveFocus, stepControl, wireWidgets, type WidgetChange } from './widgets.ts';

export interface CreatorOptions {
  onBegin: (look: HeroLook, viaPad: boolean) => void;
  onBack: () => void;
  usingPad?: boolean;
  /** Capes bought at the Cloakwright's (T-046); the others are shown locked. */
  ownedCapes?: readonly string[];
}

/** Mounts after the sheet loads, and returns a teardown that cancels all input and preview work. */
export async function createCharacter(host: HTMLElement, opts: CreatorOptions): Promise<() => void> {
  const sheet = await loadImage(HERO_LOOK.url);
  const abort = new AbortController();
  const { signal } = abort;
  const look: HeroLook = { ...DEFAULT_LOOK, helm: false, eyes: 'dark', dye: 'class' };
  const owned = new Set(['none', ...(opts.ownedCapes ?? [])]);
  let usingPad = Boolean(opts.usingPad);
  let finished = false;
  let coloured = recolouredSheet(sheet, look);
  let frame = 0;
  const root = document.createElement('section');
  root.className = 'creator';
  root.dataset.creator = '';
  root.setAttribute('aria-labelledby', 'creator-title');
  root.innerHTML = renderCreator(look, owned);
  host.append(root);

  const body = root.querySelector<HTMLElement>('.creator-body')!;
  const canvas = root.querySelector<HTMLCanvasElement>('[data-creator-preview]')!;
  const mini = root.querySelector<HTMLCanvasElement>('[data-creator-mini]')!.getContext('2d')!;
  const g = canvas.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  // The altar never changes: paint it once, then copy it under every frame.
  const altar = document.createElement('canvas');
  altar.width = ALTAR.w;
  altar.height = ALTAR.h;
  const a = altar.getContext('2d')!;
  for (const [x, y, colour] of altarPixels()) {
    a.globalAlpha = y < 33 ? 0.12 : 1;
    a.fillStyle = colour;
    a.fillRect(x, y, 1, 1);
  }
  const text = (sel: string, value: string) => { root.querySelector<HTMLElement>(sel)!.textContent = value; };
  const NAMES: Record<string, readonly { id: string; name: string }[]> = {
    eyes: EYES, dye: DYES, hair: HAIR_STYLES, hairColour: HAIR_COLOURS, skin: SKIN_TONES, face: FACES, cape: CAPES,
  };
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
    g.drawImage(altar, 0, 0);
    drawLook(g, coloured, look, `hero.idle.${reducedMotion() ? 0 : frame}`, HERO_AT.x, HERO_AT.y);
    // The small picture beside the choices is the head and shoulders.
    mini.clearRect(0, 0, 20, 24);
    mini.drawImage(canvas, HERO_AT.x - 10, HERO_AT.y - 33, 20, 24, 0, 0, 20, 24);
  }

  function refresh(): void {
    coloured = recolouredSheet(sheet, look);
    frame = 0;
    const cls = heroClass(look.cls);
    text('[data-creator-class-name]', cls.name);
    text('[data-creator-blurb]', cls.blurb);
    text('[data-creator-lean]', cls.lean);
    text('[data-creator-skill]', classSkill(cls.id));
    for (const [name, values] of Object.entries(NAMES)) {
      text(`[data-creator-value="${name}"]`, values.find((o) => o.id === look[name as keyof HeroLook])?.name ?? '');
    }
    text('[data-creator-note]', creatorNote(look, owned));
    helm.setAttribute('aria-checked', String(look.helm));
    helm.querySelector<HTMLElement>('.g-switch-text')!.textContent = look.helm ? 'On' : 'Off';
    canvas.setAttribute('aria-label', `${cls.name} wanderer preview, ${look.helm ? 'wearing a helm' : 'helm removed'}`);
    draw();
  }

  function finish(begin: boolean): void {
    if (finished) return;
    finished = true;
    if (begin) opts.onBegin(cleanLook(look)!, usingPad);
    else opts.onBack();
  }

  const nameField = root.querySelector<HTMLInputElement>('[data-creator-name]')!;
  nameField.addEventListener('input', () => { look.name = nameField.value; }, { signal });
  const undo = root.querySelector<HTMLButtonElement>('[data-undo]')!;
  const shuffle = root.querySelector<HTMLButtonElement>('[data-shuffle]')!;
  const traits = ['hair', 'hairColour', 'skin', 'eyes', 'dye', 'face'] as const;
  let previous: HeroLook | undefined;
  function applyAppearance(next: HeroLook) {
    for (const trait of traits) {
      const id = next[trait]!;
      look[trait] = id;
      root.querySelectorAll<HTMLElement>(`[data-setting="${trait}"] [role="radio"]`).forEach(button => {
        const on = button.dataset.value === id;
        button.setAttribute('aria-checked', String(on));
        button.tabIndex = on ? 0 : -1;
      });
    }
    look.helm = next.helm;
    undo.disabled = !previous;
    sfx('select');
    refresh();
  }
  shuffle.addEventListener('click', () => {
    previous = { ...look };
    const next = { ...look, helm: false };
    for (const trait of traits) {
      const options = NAMES[trait];
      next[trait] = options[crypto.getRandomValues(new Uint32Array(1))[0] % options.length].id;
    }
    applyAppearance(next);
  }, { signal });
  undo.addEventListener('click', () => {
    if (!previous) return;
    const restore = previous;
    previous = undefined;
    shuffle.focus();
    applyAppearance(restore);
  }, { signal });

  voiceMenus(root, signal);
  wireWidgets(root, signal, from => from === nameField ? null : root);
  root.addEventListener('g-change', (event) => {
    const { name, value } = (event as CustomEvent<WidgetChange>).detail;
    if (name === 'cls') look.cls = value as ClassId;
    else if (name === 'helm') look.helm = Boolean(value);
    else if (name === 'dye') look.dye = String(value);
    else if (name === 'eyes' || name === 'hair' || name === 'hairColour' || name === 'skin' || name === 'face') {
      look[name] = String(value);
      look.helm = false;
    } else if (name === 'cape' && owned.has(String(value))) look.cape = String(value);
    else return;
    refresh();
  }, { signal });
  root.querySelector('[data-creator-back]')!.addEventListener('click', () => finish(false), { signal });
  root.querySelector('[data-creator-begin]')!.addEventListener('click', () => finish(true), { signal });
  root.addEventListener('pointerdown', () => device(false), { signal });
  root.addEventListener('keydown', (event) => {
    device(false);
    if (event.isComposing) return;
    if (event.target === nameField && ['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) {
      event.preventDefault();
      moveFocus(root, event.key === 'ArrowUp' ? -1 : 1);
    } else if (event.key === 'Escape') {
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
  // Recolour only on choice changes. The idle preview redraws the 56×48 altar canvas, never the atlas.
  const timer = window.setInterval(() => {
    if (document.hidden || finished) return;
    frame = (frame + 1) % 6;
    draw();
  }, 280);

  return () => {
    finished = true;
    abort.abort();
    window.clearInterval(timer);
    root.remove();
    document.documentElement.removeAttribute('data-pad');
  };
}
