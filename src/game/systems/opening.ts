/**
 * The opening film, "The Fall of the Golden Crown" (T-082, D-060): a narrated prologue over the stage before a new
 * adventure's first frame, or over the title from its menu. The overlay letterboxes the film, draws its captions from the
 * WebVTT itself on the film's clock, and never blocks play: when the film cannot play, its words carry on over the
 * poster on the captions' own timings (the text mode). The pure half (the yf:opening key, volume, captions, the
 * letterbox) is opening-state.ts; the timings and sizes are data/opening.ts.
 *
 * Controls: Esc, pad B or Skip skip; Space, P or Enter on the overlay, and pad Menu, pause and resume; M mutes this
 * viewing; C turns the captions on or off (kept in yf:opening). Leaving the window or tab pauses, and only the player
 * resumes. With reduced motion, or when the browser will not start the film, a Watch or Skip choice comes first.
 */
import '../../styles/opening.css';
import webmUrl from '../../film/opening.webm?url';
import mp4Url from '../../film/opening.mp4?url';
import posterUrl from '../../film/opening-poster.jpg?url';
// The words travel with the code: the text mode needs no fetch, which could fail with the film.
import vttText from '../../film/opening.en.vtt?raw';
import { OPENING_TEXT } from '../../content/strings.ts';
import { FILM } from '../data/opening.ts';
import { usePads } from '../engine/gamepad.ts';
import { getSettings, onSettingsChange, reducedMotion } from '../../scripts/settings.ts';
import { soundEnabled, wantAmbient } from '../../scripts/sound.ts';
import { store } from '../../scripts/storage.ts';
import {
  captionAt,
  captionPx,
  captionsAtStart,
  contentBox,
  cuesEnd,
  filmMuted,
  filmVolume,
  loadOpening,
  parseVtt,
  PlayClock,
  rampLevel,
  saveOpening,
  windDue,
  type Cue,
} from './opening-state.ts';
import { filmPrompt, type PromptDevice } from './prompts.ts';
import { esc, moveFocus } from './widgets.ts';

export interface OpeningOptions {
  /** The player came by pad: the prompts start with its buttons. */
  usingPad?: boolean;
  /** A replay from the title's menu: it starts at once and leads nowhere (no Watch choice, no wind, no handover). */
  replay?: boolean;
}

/** Watched to its end (or its words read to the last), skipped, or nothing could be shown at all. */
export type OpeningOutcome = 'ended' | 'skipped' | 'failed';

export interface OpeningResult {
  outcome: OpeningOutcome;
  /** The film could not play, and its words carried on without it. */
  textMode: boolean;
  /** The pad was the device used last, for the game's prompts. */
  usingPad: boolean;
  /** Takes the overlay away. Until then it stays black (#050609) over the stage, so the game's first frame is the cut. */
  remove: () => void;
}

type Phase = 'prompt' | 'film' | 'text' | 'closing' | 'done';

const icon = (name: string) => `<svg class="px-icon" viewBox="0 0 16 16" aria-hidden="true"><use href="#px-${name}"></use></svg>`;

/** Mounts the film in `host` (the stage's shell) and resolves when it has ended, been skipped or given up. Never rejects on media trouble. */
export function playOpening(host: HTMLElement, opts: OpeningOptions = {}): Promise<OpeningResult> {
  return new Promise((resolve) => {
    const abort = new AbortController();
    const { signal } = abort;
    const T = OPENING_TEXT;
    const root = document.createElement('div');
    root.className = 'op';
    root.dataset.opening = '';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', T.title);
    root.tabIndex = -1;
    // A skip's fade to black lasts as long as its sound's ramp (opening.css reads it).
    root.style.setProperty('--op-fade', `${FILM.skipRamp}s`);
    root.innerHTML = `
      <img class="op-poster" alt="" decoding="async" hidden>
      <div class="op-layer" data-op-paused hidden>
        <div class="op-card frame frame--gold" role="group" aria-label="${esc(T.paused)}">
          <p class="op-card-title">${esc(T.paused)}</p>
          <div class="op-actions">
            <button type="button" class="btn btn--primary" data-op="resume">${icon('play')}${esc(T.resume)}</button>
            <button type="button" class="btn" data-op="skip">${esc(T.skip)}</button>
          </div>
        </div>
      </div>
      <div class="op-layer" data-op-prompt hidden>
        <div class="op-card frame frame--gold" role="group" aria-label="${esc(T.title)}">
          <p class="kicker">${esc(T.kicker)}</p>
          <p class="op-card-title">${esc(T.title)}</p>
          <div class="op-actions">
            <button type="button" class="btn btn--primary" data-op="watch">${icon('play')}${esc(T.watch)}</button>
            <button type="button" class="btn" data-op="skip">${esc(T.skip)}</button>
          </div>
        </div>
      </div>
      <div class="op-frame" data-op-frame>
        <p class="op-note" data-op-note hidden>${esc(T.textMode)}</p>
        <p class="op-caption" data-op-caption hidden></p>
        <div class="op-bar is-hidden" data-op-bar inert>
          <span class="op-keys" data-op-keys></span>
          <button type="button" class="btn btn--sm btn--icon" data-op="pause"></button>
          <button type="button" class="btn btn--sm btn--icon" data-op="mute" title="${esc(T.mute)} (M)" aria-label="${esc(T.mute)}"></button>
          <button type="button" class="btn btn--sm btn--icon" data-op="captions" title="${esc(T.captions)} (C)" aria-label="${esc(T.captions)}">${icon('speech')}</button>
          <button type="button" class="btn btn--sm op-skip" data-op="skip">${esc(T.skip)}${icon('arrow')}</button>
        </div>
      </div>`;
    const q = <E extends HTMLElement>(sel: string) => root.querySelector<E>(sel)!;
    const poster = q<HTMLImageElement>('.op-poster');
    const pausedLayer = q('[data-op-paused]');
    const promptLayer = q('[data-op-prompt]');
    const frame = q('[data-op-frame]');
    const note = q('[data-op-note]');
    const caption = q('[data-op-caption]');
    const bar = q('[data-op-bar]');
    const keys = q('[data-op-keys]');
    const pauseBtn = q<HTMLButtonElement>('[data-op="pause"]');
    const muteBtn = q<HTMLButtonElement>('[data-op="mute"]');
    const capBtn = q<HTMLButtonElement>('[data-op="captions"]');

    const cues: Cue[] = parseVtt(vttText);
    if (!cues.length) console.warn('Opening film: its captions could not be read.');
    const prefs = loadOpening(store).prefs;
    const coarse = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    let device: PromptDevice | null = null;
    let phase: Phase = 'prompt';
    let video: HTMLVideoElement | null = null;
    let clock: PlayClock | null = null;
    let paused = false;
    let textMode = false;
    let shown = false;
    let removed = false;
    let userMuted = false;
    let autoplayMuted = false;
    let captionsOn = prefs.captions;
    let windAsked = false;
    let posterOk = false;
    let barReady = false;
    let cue: Cue | null = null;
    let frameH = 0;
    // The watchdog: film time last seen, when it last moved, and playing time (ms of wall clock while not paused).
    let lastT = -1;
    let lastMoveAt = 0;
    let lastWatch = 0;
    let playedFor = 0;
    let raf = 0;
    let barTimer = 0;
    let keysTimer = 0;
    const timers: number[] = [];

    // ── Sound and buttons ──────────────────────────────────────────────
    const muted = () => filmMuted({ soundOn: soundEnabled(), master: getSettings().volume.master, userMuted, autoplayMuted });

    function applySound(): void {
      if (!video) return;
      video.volume = filmVolume(getSettings().volume.master);
      video.muted = muted();
      syncButtons();
    }

    function setIcon(btn: HTMLButtonElement, name: string): void {
      const use = btn.querySelector('use');
      if (use) use.setAttribute('href', `#px-${name}`);
      else btn.insertAdjacentHTML('afterbegin', icon(name));
    }

    function syncButtons(): void {
      setIcon(pauseBtn, paused ? 'play' : 'pause');
      pauseBtn.setAttribute('aria-label', paused ? T.play : T.pause);
      pauseBtn.title = `${paused ? T.play : T.pause} (Space)`;
      const m = muted();
      setIcon(muteBtn, m ? 'sound-off' : 'sound-on');
      muteBtn.setAttribute('aria-pressed', String(m));
      capBtn.setAttribute('aria-pressed', String(captionsOn));
      // In the text mode the words are the film: there is nothing to mute, and the captions stay.
      muteBtn.hidden = textMode;
      capBtn.hidden = textMode;
    }

    function setDevice(d: PromptDevice): void {
      if (d === device) return;
      device = d;
      document.documentElement.toggleAttribute('data-pad', d === 'gamepad');
      window.clearTimeout(keysTimer);
      keys.textContent = filmPrompt(d);
    }

    // ── The control bar ────────────────────────────────────────────────
    function showBar(): void {
      if (!barReady || (phase !== 'film' && phase !== 'text')) return;
      bar.inert = false;
      bar.classList.remove('is-hidden');
      window.clearTimeout(barTimer);
      barTimer = window.setTimeout(idleBar, FILM.barHide * 1000);
    }

    function idleBar(): void {
      // It stays while paused, and while focus is on one of its buttons (hiding it would drop the focus).
      if (paused || bar.contains(document.activeElement)) {
        barTimer = window.setTimeout(idleBar, FILM.barHide * 1000);
        return;
      }
      hideBar();
    }

    function hideBar(): void {
      window.clearTimeout(barTimer);
      bar.classList.add('is-hidden');
      bar.inert = true;
    }

    // ── The letterbox and the captions ─────────────────────────────────
    function layout(): void {
      const w = video?.videoWidth || poster.naturalWidth;
      const h = video?.videoHeight || poster.naturalHeight;
      const b = contentBox(root.clientWidth, root.clientHeight, w, h);
      frame.style.left = `${b.x}px`;
      frame.style.top = `${b.y}px`;
      frame.style.width = `${b.w}px`;
      frame.style.height = `${b.h}px`;
      frameH = b.h;
      // A phone's narrow picture gives the words nearly its whole width, so they keep to two lines longer.
      caption.classList.toggle('is-narrow', b.w < FILM.captionNarrowBelow);
      fitCaption();
    }

    /** FILM.captionScale of the picture's height, at least FILM.captionMinPx, set smaller while it takes more than two lines. */
    function fitCaption(): void {
      if (caption.hidden) return;
      let px = captionPx(frameH);
      caption.style.fontSize = `${px}px`;
      const lineH = parseFloat(getComputedStyle(caption).lineHeight) / px || 1.25;
      const most = FILM.captionLines + FILM.captionLineSlack;
      while (px > FILM.captionMinPx && caption.offsetHeight > px * lineH * most) {
        px -= 1;
        caption.style.fontSize = `${px}px`;
      }
    }

    function showCue(next: Cue | null): void {
      if (next === cue) return;
      cue = next;
      caption.textContent = next?.text ?? '';
      caption.hidden = !next;
      fitCaption();
    }

    /** The film's time: the video's own clock, or the text mode's. */
    function filmTime(now: number): number {
      if (phase === 'text') return clock?.at(now) ?? 0;
      return video && Number.isFinite(video.currentTime) ? video.currentTime : 0;
    }

    function tick(): void {
      raf = requestAnimationFrame(tick);
      if (phase !== 'film' && phase !== 'text') return;
      const now = performance.now();
      const t = filmTime(now);
      // Over the film, its title lines are its own burned-in titles; the text mode reads them as words (captionAt()).
      showCue(captionAt(cues, t, { textMode, captionsOn }));
      const end = phase === 'text' ? cuesEnd(cues) : video?.duration ?? NaN;
      // On the way into play the game's wind rises under the film's last seconds; Game.start() then finds it running.
      if (!opts.replay && !windAsked && windDue(t, end) && soundEnabled()) {
        windAsked = true;
        wantAmbient(true);
      }
      if (phase === 'text' && !paused && t >= end) finish('ended');
    }

    // ── The film ───────────────────────────────────────────────────────
    function makeVideo(): HTMLVideoElement {
      const v = document.createElement('video');
      v.className = 'op-video';
      v.playsInline = true;
      v.preload = 'auto';
      v.muted = true;
      v.disablePictureInPicture = true;
      v.setAttribute('disableremoteplayback', '');
      // VP9 + Opus first, H.264 + AAC where WebM will not play.
      const sources: Array<[string, string]> = [
        [webmUrl, 'video/webm; codecs="vp9, opus"'],
        [mp4Url, 'video/mp4'],
      ];
      for (const [src, type] of sources) {
        const s = document.createElement('source');
        s.src = src;
        s.type = type;
        v.append(s);
      }
      v.lastElementChild!.addEventListener('error', () => failover('no source of it could be played'), { signal });
      v.addEventListener('error', () => failover(`a media error (${v.error?.code ?? '?'}: ${v.error?.message || 'no detail'})`), { signal });
      v.addEventListener('playing', () => {
        shown = true;
        lastMoveAt = performance.now();
      }, { signal });
      v.addEventListener('loadedmetadata', layout, { signal });
      v.addEventListener('ended', () => {
        if (phase === 'film') finish('ended');
      }, { signal });
      // A pause from outside the player (media keys, a headset, the browser's or the system's media controls) is the
      // player's pause too: the Paused layer shows, and the watchdog does not take it for a stall. The element pauses
      // itself just before `ended`, and the player's own pauses have set `paused` or left the film first.
      v.addEventListener('pause', () => {
        if (phase === 'film' && !paused && v.paused && !v.ended) setPaused(true);
      }, { signal });
      // A play from outside never starts it behind the Paused layer, the prompt or the text mode, nor after the film
      // until remove() lets it go, so this one listener outlives the signal.
      v.addEventListener('play', () => {
        if ((phase !== 'film' || paused) && !v.paused) v.pause();
      });
      poster.after(v);
      return v;
    }

    function startFilm(): void {
      phase = 'film';
      promptLayer.hidden = true;
      poster.hidden = true;
      video ??= makeVideo();
      applySound();
      captionsOn = captionsAtStart(prefs, muted());
      syncButtons();
      root.focus({ preventScroll: true });
      lastWatch = lastMoveAt = performance.now();
      attemptPlay(false);
      if (!barReady) {
        timers.push(window.setTimeout(() => {
          barReady = true;
          showBar();
        }, FILM.barAfter * 1000));
      }
      if (document.hidden) setPaused(true);
    }

    function attemptPlay(retried: boolean): void {
      const v = video;
      if (!v) return;
      let started: Promise<void>;
      try {
        started = v.play();
      } catch (err) {
        started = Promise.reject(err);
      }
      started.catch((err: unknown) => {
        if (v !== video || phase !== 'film' || paused) return;
        const name = err instanceof DOMException ? err.name : '';
        // A pause or a skip interrupted the start: nothing went wrong.
        if (name === 'AbortError') return;
        if (name === 'NotAllowedError') {
          // The browser would not start it with sound: once more without, captions on.
          if (!retried && !v.muted) {
            autoplayMuted = true;
            captionsOn = true;
            applySound();
            attemptPlay(true);
            return;
          }
          console.warn('Opening film: the browser would not start it, so it waits for a choice.');
          showPrompt();
          return;
        }
        failover(`it would not start (${name || String(err)})`);
      });
    }

    function showPrompt(): void {
      phase = 'prompt';
      paused = false;
      pausedLayer.hidden = true;
      hideBar();
      showCue(null);
      if (video) video.hidden = true;
      poster.hidden = !posterOk;
      promptLayer.hidden = false;
      shown = true;
      q<HTMLButtonElement>('[data-op="watch"]').focus({ preventScroll: true });
    }

    function watch(): void {
      if (phase !== 'prompt') return;
      if (video) video.hidden = false;
      // Watch is the player's own choice: after a refused start the film may now play with its sound.
      autoplayMuted = false;
      startFilm();
    }

    /** The film cannot go on: its words carry on from where it was, over the dimmed poster. */
    function failover(why: string): void {
      if (textMode || (phase !== 'film' && !(phase === 'prompt' && video))) return;
      textMode = true;
      const from = video && Number.isFinite(video.currentTime) ? video.currentTime : 0;
      console.warn(`Opening film: ${why}; its words carry on without it.`);
      if (video) {
        video.pause();
        video.hidden = true;
      }
      if (from >= cuesEnd(cues)) {
        finish(shown ? 'ended' : 'failed');
        return;
      }
      phase = 'text';
      shown = true;
      promptLayer.hidden = true;
      root.classList.add('is-text');
      poster.hidden = !posterOk;
      note.hidden = false;
      caption.setAttribute('aria-live', 'polite');
      clock = new PlayClock(from);
      if (!paused) clock.run(performance.now());
      syncButtons();
      layout();
      if (!barReady) {
        barReady = true;
        showBar();
      }
      root.focus({ preventScroll: true });
    }

    // ── Pause, mute, captions, skip ────────────────────────────────────
    function setPaused(on: boolean): void {
      if ((phase !== 'film' && phase !== 'text') || paused === on) return;
      paused = on;
      const now = performance.now();
      if (phase === 'text') {
        if (on) clock?.hold(now);
        else clock?.run(now);
      } else if (video) {
        if (on) video.pause();
        else attemptPlay(false);
      }
      lastWatch = lastMoveAt = now;
      pausedLayer.hidden = !on;
      syncButtons();
      if (on) {
        barReady = true;
        showBar();
        q<HTMLButtonElement>('[data-op="resume"]').focus({ preventScroll: true });
      } else {
        root.focus({ preventScroll: true });
        showBar();
      }
    }

    const togglePause = () => setPaused(!paused);

    /** Media keys, a headset's button and the media controls of the browser or the system pause and resume it too. */
    function mediaKeys(on: boolean): void {
      const actions: Array<[MediaSessionAction, () => void]> = [
        ['play', () => setPaused(false)],
        ['pause', () => setPaused(true)],
      ];
      for (const [action, fn] of actions) {
        try {
          navigator.mediaSession?.setActionHandler(action, on ? fn : null);
        } catch {
          // A browser without the action keeps its own; the element's pause and play listeners still follow it.
        }
      }
    }

    function toggleMute(): void {
      if (phase !== 'film' || !video) return;
      if (muted()) {
        userMuted = false;
        autoplayMuted = false;
      } else userMuted = true;
      applySound();
      // The game's own sound is off: the film stays silent, and the bar says why.
      if (!userMuted && muted()) {
        window.clearTimeout(keysTimer);
        keys.textContent = T.soundOff;
        keysTimer = window.setTimeout(() => {
          if (device) keys.textContent = filmPrompt(device);
        }, FILM.barHide * 1000);
      }
    }

    function toggleCaptions(): void {
      if (phase !== 'film') return;
      captionsOn = !captionsOn;
      saveOpening(store, { captions: captionsOn });
      syncButtons();
    }

    function skip(): void {
      if (phase === 'prompt') return finish('skipped');
      if (phase !== 'film' && phase !== 'text') return;
      phase = 'closing';
      hideBar();
      pausedLayer.hidden = true;
      note.hidden = true;
      showCue(null);
      const v = video;
      if (!v || textMode) return finish('skipped');
      // The sound ramps down and the picture fades to black, then the film stops.
      const from = v.volume;
      const t0 = performance.now();
      v.classList.add('is-out');
      const ramp = () => {
        if (phase !== 'closing') return;
        v.volume = rampLevel(from, (performance.now() - t0) / 1000);
        requestAnimationFrame(ramp);
      };
      requestAnimationFrame(ramp);
      timers.push(window.setTimeout(() => {
        v.pause();
        finish('skipped');
      }, FILM.skipRamp * 1000));
    }

    function finish(outcome: OpeningOutcome): void {
      if (phase === 'done') return;
      phase = 'done';
      abort.abort();
      cancelAnimationFrame(raf);
      window.clearTimeout(barTimer);
      window.clearTimeout(keysTimer);
      timers.forEach((id) => {
        window.clearTimeout(id);
        window.clearInterval(id);
      });
      mediaKeys(false);
      document.documentElement.removeAttribute('data-pad');
      if (video) {
        video.pause();
        video.hidden = true;
      }
      // Black until remove(): the film ends on the stage's own colour.
      poster.hidden = true;
      frame.hidden = true;
      pausedLayer.hidden = true;
      promptLayer.hidden = true;
      root.classList.add('is-done');
      resolve({ outcome, textMode, usingPad: device === 'gamepad', remove });
    }

    function remove(): void {
      if (removed) return;
      removed = true;
      if (phase !== 'done') finish('skipped');
      if (video) {
        // Let go of the media, so nothing keeps loading or decoding.
        video.pause();
        video.querySelectorAll('source').forEach((s) => s.remove());
        video.removeAttribute('src');
        video.load();
      }
      root.remove();
    }

    // Torn down with the listeners: finish() aborts the signal.
    const resizer = new ResizeObserver(() => layout());
    signal.addEventListener('abort', () => resizer.disconnect());
    signal.addEventListener('abort', onSettingsChange(() => applySound()));

    // Nothing below should throw. If anything does, the film is passed over at once rather than keep the keys and pads.
    try {
      // ── Input ──────────────────────────────────────────────────────────
      root.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLElement>('[data-op]');
        if (!b) return showBar();
        const op = b.dataset.op;
        if (op === 'skip') skip();
        else if (op === 'watch') watch();
        else if (op === 'resume') setPaused(false);
        else if (op === 'pause') togglePause();
        else if (op === 'mute') toggleMute();
        else if (op === 'captions') toggleCaptions();
      }, { signal });
      root.addEventListener('pointermove', () => showBar(), { signal });
      root.addEventListener('pointerdown', (e) => {
        setDevice(e.pointerType === 'touch' ? 'touch' : 'keyboard');
        showBar();
      }, { signal });

      window.addEventListener('keydown', (e) => {
        if (phase === 'done') return;
        // Everything stays with the film while it shows: the stage and the title below do not hear the keys.
        e.stopPropagation();
        if (phase === 'closing') return e.preventDefault();
        setDevice('keyboard');
        showBar();
        const k = e.key;
        // A held key does its work once: Enter on a focused button would otherwise press it again on every repeat.
        if (e.repeat && (k === 'Enter' || k === ' ')) return e.preventDefault();
        const mod = e.ctrlKey || e.metaKey || e.altKey;
        const own = (fn: () => void) => {
          e.preventDefault();
          if (!e.repeat) fn();
        };
        if (k === 'Escape') return own(skip);
        if (k === 'Tab') {
          return own(() => {
            if (!moveFocus(root, e.shiftKey ? -1 : 1)) root.focus({ preventScroll: true });
          });
        }
        const onButton = document.activeElement instanceof HTMLElement && document.activeElement !== root && root.contains(document.activeElement);
        if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
          return own(() => moveFocus(root, k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1));
        }
        if (phase === 'prompt' || mod) return;
        const lower = k.toLowerCase();
        if (lower === 'p') return own(togglePause);
        if (lower === 'm') return own(toggleMute);
        if (lower === 'c') return own(toggleCaptions);
        // Enter and Space press a focused button themselves; on the overlay they pause and resume.
        if ((k === ' ' || k === 'Enter') && !onButton) return own(togglePause);
      }, { capture: true, signal });

      // Away from the window or the tab, the film waits; only the player starts it again.
      window.addEventListener('blur', () => setPaused(true), { signal });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) setPaused(true);
      }, { signal });

      usePads(signal, (f) => {
        if (f.used) {
          setDevice('gamepad');
          showBar();
        }
        if (phase !== 'prompt' && phase !== 'film' && phase !== 'text') return;
        if (f.pressed.has('b')) return skip();
        if (f.pressed.has('menu')) return togglePause();
        const active = document.activeElement;
        const at = active instanceof HTMLElement && active !== root && root.contains(active) ? active : null;
        if (f.pressed.has('a')) {
          if (at) at.click();
          else togglePause();
          return;
        }
        if (f.nav) moveFocus(root, f.nav === 'down' || f.nav === 'right' ? 1 : -1);
      }, () => setPaused(true));

      mediaKeys(true);
      poster.addEventListener('load', () => {
        posterOk = true;
        if (phase === 'prompt' || phase === 'text') poster.hidden = false;
        layout();
      }, { signal });
      poster.addEventListener('error', () => console.warn('Opening film: its poster could not be loaded.'), { signal });

      // ── The watchdog: a stall, an error, or a film still running long past its end ──
      timers.push(window.setInterval(() => {
        const now = performance.now();
        // The game's sound went off with no settings change to say so (`yf:sound = 'off'`, CLAUDE.md rule 11).
        if (video && !video.muted && muted()) applySound();
        if (phase !== 'film' || paused || !video) {
          lastWatch = lastMoveAt = now;
          return;
        }
        playedFor += now - lastWatch;
        lastWatch = now;
        if (video.error) return failover(`a media error (${video.error.code})`);
        const t = video.currentTime;
        if (t !== lastT) {
          lastT = t;
          lastMoveAt = now;
        } else if (now - lastMoveAt >= FILM.stallAfter * 1000) return failover(`it stalled for ${FILM.stallAfter} s`);
        const d = video.duration;
        if (Number.isFinite(d) && playedFor > (d + FILM.safetyMargin) * 1000) failover('it ran on past its own end');
      }, FILM.watchEvery * 1000));

      host.append(root);
      poster.src = posterUrl;
      // The captions' face, before the first line needs it (it would otherwise swap in under the words).
      document.fonts?.load('700 1em "Alegreya Sans"').catch(() => undefined);
      setDevice(opts.usingPad ? 'gamepad' : coarse ? 'touch' : 'keyboard');
      resizer.observe(root);
      syncButtons();
      raf = requestAnimationFrame(tick);
      // Reduced motion: nothing moves until the player asks for it. A replay from the menu was already asked for.
      if (!opts.replay && reducedMotion()) showPrompt();
      else startFilm();
    } catch (err) {
      console.warn('Opening film: it could not be set up, so it is passed over.', err);
      finish('failed');
      remove();
    }
  });
}
