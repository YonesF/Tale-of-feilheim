/**
 * The opening film's pure half (T-082, D-060): the `yf:opening` key, when the film plays, its volume and mute, its
 * captions (a WebVTT parser, the cue at a time, and which line shows over the film or in the text mode), the letterbox,
 * the wind's cue and the text mode's clock. No browser globals, so tests/opening.test.ts drives it in Node. The player
 * itself is opening.ts.
 */
import { FILM } from '../data/opening.ts';
import type { KeyValueStore } from '../../scripts/settings.ts';

// ── The yf:opening key ──────────────────────────────────────────────────
/** Stored through `store` (src/scripts/storage.ts), which adds the `yf:` prefix. Apart from the save: New game keeps it. */
export const OPENING_KEY = 'opening';
export const OPENING_VERSION = 1;

export interface OpeningPrefs {
  version: 1;
  /** The film has been shown once (watched, skipped, or its words read): a new adventure starts without it. */
  seen: boolean;
  /** The player's captions choice (C, or the Captions button). */
  captions: boolean;
}

export function defaultOpening(): OpeningPrefs {
  return { version: 1, seen: false, captions: true };
}

/**
 * Reads the stored value. Anything missing, broken or unknown reads as not seen, with captions on. `writable` is false
 * only for a value written by a newer build, which this build leaves alone (as settings do).
 */
export function parseOpening(raw: string | null): { prefs: OpeningPrefs; writable: boolean } {
  const d = defaultOpening();
  if (raw === null) return { prefs: d, writable: true };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { prefs: d, writable: true };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { prefs: d, writable: true };
  const r = parsed as Record<string, unknown>;
  if (typeof r.version === 'number' && r.version > OPENING_VERSION) return { prefs: d, writable: false };
  if (r.version !== OPENING_VERSION) return { prefs: d, writable: true };
  return {
    prefs: { version: 1, seen: r.seen === true, captions: typeof r.captions === 'boolean' ? r.captions : d.captions },
    writable: true,
  };
}

export function formatOpening(p: OpeningPrefs): string {
  return JSON.stringify({ version: OPENING_VERSION, seen: p.seen, captions: p.captions });
}

export function loadOpening(kv: Pick<KeyValueStore, 'get'>): { prefs: OpeningPrefs; writable: boolean } {
  return parseOpening(kv.get(OPENING_KEY));
}

/** Changes `seen` or `captions`, keeping the other as stored; never overwrites a newer build's value. */
export function saveOpening(kv: Pick<KeyValueStore, 'get' | 'set'>, change: { seen?: boolean; captions?: boolean }): OpeningPrefs {
  const { prefs, writable } = loadOpening(kv);
  const next: OpeningPrefs = { version: 1, seen: change.seen ?? prefs.seen, captions: change.captions ?? prefs.captions };
  if (writable) kv.set(OPENING_KEY, formatOpening(next));
  return next;
}

// ── When it plays ───────────────────────────────────────────────────────
/**
 * The film plays before the first frame of a new adventure (the creator's Begin, on both of its paths), once: not
 * after it was seen, nor again this visit when storage cannot keep the key. `forced` is the dev switch
 * `?opening=force`, which plays it on every start, Continue too.
 */
export function shouldPlayOpening(o: { isNew: boolean; seen: boolean; seenThisVisit: boolean; forced: boolean }): boolean {
  return o.forced || (o.isNew && !o.seen && !o.seenThisVisit);
}

// ── Sound ───────────────────────────────────────────────────────────────
/** The video's volume (0–1) for a master slider at `master` %: the square law of `volumeGain()`, times FILM.gain. */
export function filmVolume(master: number): number {
  const p = Number.isFinite(master) ? Math.min(100, Math.max(0, master)) : 0;
  return Math.min(1, (p / 100) ** 2 * FILM.gain);
}

/**
 * The film is muted while the game's sound is off (master 0, or `yf:sound = 'off'`), while the player muted it
 * (M, this viewing only), and while the browser allowed it to start only without sound.
 */
export function filmMuted(o: { soundOn: boolean; master: number; userMuted: boolean; autoplayMuted: boolean }): boolean {
  return !o.soundOn || !(o.master > 0) || o.userMuted || o.autoplayMuted;
}

/** Captions follow the player's choice (on by default), and are on whenever the film starts without sound. */
export function captionsAtStart(prefs: Pick<OpeningPrefs, 'captions'>, muted: boolean): boolean {
  return prefs.captions || muted;
}

/** The volume a skip's ramp has reached after `elapsed` s, from `from` down to silence over FILM.skipRamp. */
export function rampLevel(from: number, elapsed: number): number {
  return from * Math.min(1, Math.max(0, 1 - elapsed / FILM.skipRamp));
}

/** On the way into play the wind is due once the film is within FILM.windLead s of its end (a known end only). */
export function windDue(t: number, end: number): boolean {
  return Number.isFinite(end) && end > 0 && end - t <= FILM.windLead;
}

// ── Captions ────────────────────────────────────────────────────────────
export interface Cue {
  /** Seconds from the film's start. */
  start: number;
  end: number;
  /** The words, the cue's own line breaks kept, tags dropped and entities read. */
  text: string;
  /** The cue's identifier: the film names each by its line of narration ("l01" … "l19"); '' for a cue without one. */
  id: string;
  /**
   * A line the film shows as a burned-in title instead of a caption: its identifier ends in TITLE_CUE ("l02:title",
   * "Aurelheim."). Never drawn over the playing film; the text mode shows it, as the film's titles are not on screen.
   */
  title: boolean;
}

/** The end of a title line's identifier (cinematics/fall-of-the-golden-crown/tools/cues.mjs writes `<id>:title`). */
export const TITLE_CUE = ':title';

const TIMESTAMP = /^(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})$/;

/** A WebVTT timestamp, `hh:mm:ss.ttt` or `mm:ss.ttt`, in seconds; NaN when it is not one. */
export function vttTime(s: string): number {
  const m = TIMESTAMP.exec(s.trim());
  if (!m) return NaN;
  const [, h, mm, ss, ms] = m;
  if (Number(mm) > 59 || Number(ss) > 59) return NaN;
  return Number(h ?? 0) * 3600 + Number(mm) * 60 + Number(ss) + Number(ms) / 1000;
}

const ENTITIES: Readonly<Record<string, string>> = Object.freeze({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  lrm: '‎',
  rlm: '‏',
  // The typographer's marks, which a script may carry as references rather than as characters.
  hellip: '…',
  mdash: '—',
  ndash: '–',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
});

function cueText(lines: readonly string[]): string {
  return lines
    .join('\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
      if (e[0] === '#') {
        const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
      }
      return ENTITIES[e.toLowerCase()] ?? all;
    })
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Parses WebVTT captions into cues sorted by their start. A cue keeps its identifier (optional; one ending in
 * TITLE_CUE marks a title line); cue settings and NOTE, STYLE and REGION blocks are passed over, and tags such as
 * `<v Narrator>` or `<i>` dropped. Numeric character references and the named ones in ENTITIES are read; any other
 * stays as typed. Text that is not WebVTT gives no cues, and so does a cue whose times do not read, that ends before it
 * starts, or that has no words.
 */
export function parseVtt(raw: string): Cue[] {
  const lines = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
  if (!/^WEBVTT(?:[ \t].*)?$/.test(lines[0] ?? '')) return [];
  const cues: Cue[] = [];
  let i = 1;
  while (i < lines.length) {
    while (i < lines.length && !lines[i].trim()) i++;
    const block: string[] = [];
    while (i < lines.length && lines[i].trim()) block.push(lines[i++]);
    // The timing line comes first, or after an identifier; a block without one is a header, NOTE, STYLE or REGION.
    if (!block.length || /^(?:NOTE|STYLE|REGION)(?:[ \t]|$)/.test(block[0])) continue;
    const at = block.findIndex((l) => l.includes('-->'));
    if (at < 0 || at > 1) continue;
    const [from, rest = ''] = block[at].split('-->');
    const start = vttTime(from);
    const end = vttTime(rest.trim().split(/[ \t]+/)[0] ?? '');
    const text = cueText(block.slice(at + 1));
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || !text) continue;
    const id = at === 1 ? block[0].trim() : '';
    cues.push({ start, end, text, id, title: id.endsWith(TITLE_CUE) });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/**
 * The cue showing at `t` s: of those that have started and not ended, the one that started last; else null. With
 * `titles` false, title lines are passed over as if absent.
 */
export function cueAt(cues: readonly Cue[], t: number, titles = true): Cue | null {
  let found: Cue | null = null;
  for (const c of cues) {
    if (c.start > t) break;
    if (t < c.end && (titles || !c.title)) found = c;
  }
  return found;
}

/**
 * The words to show at `t` s. Over the playing film: its captions while they are on (the player's choice, or forced
 * on by a silent start), never a title line, which the film shows as its own title. In the text mode, where the film's
 * titles are not on screen: every line, titles too, whatever the captions choice.
 */
export function captionAt(cues: readonly Cue[], t: number, o: { textMode: boolean; captionsOn: boolean }): Cue | null {
  if (o.textMode) return cueAt(cues, t);
  return o.captionsOn ? cueAt(cues, t, false) : null;
}

/** When the last cue ends (s); 0 without cues. */
export function cuesEnd(cues: readonly Cue[]): number {
  return cues.reduce((end, c) => Math.max(end, c.end), 0);
}

/** A caption's font size (CSS px) for a video shown `videoHeight` CSS px tall: FILM.captionScale of it, at least the floor. */
export function captionPx(videoHeight: number): number {
  return Math.max(FILM.captionMinPx, Math.round(Math.max(0, videoHeight) * FILM.captionScale));
}

// ── The letterbox ───────────────────────────────────────────────────────
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where a `mediaW` × `mediaH` picture shows inside a `boxW` × `boxH` box under `object-fit: contain`: as large as fits,
 * centred, never cropped. An unknown media size counts as FILM.aspect.
 */
export function contentBox(boxW: number, boxH: number, mediaW: number, mediaH: number): Box {
  if (!(boxW > 0 && boxH > 0)) return { x: 0, y: 0, w: 0, h: 0 };
  const aspect = mediaW > 0 && mediaH > 0 ? mediaW / mediaH : FILM.aspect;
  const w = Math.min(boxW, boxH * aspect);
  const h = w / aspect;
  return { x: (boxW - w) / 2, y: (boxH - h) / 2, w, h };
}

// ── The text mode's clock ───────────────────────────────────────────────
/** Film seconds that advance with the wall clock only while it runs: the text mode's captions keep the VTT's timings. */
export class PlayClock {
  private base: number;
  private since: number | null = null;

  /** Starts held at `from` s of the film. */
  constructor(from: number) {
    this.base = Math.max(0, from);
  }

  /** Runs from wall time `now` (ms). */
  run(now: number): void {
    if (this.since === null) this.since = now;
  }

  /** Holds at wall time `now` (ms). */
  hold(now: number): void {
    if (this.since === null) return;
    this.base += Math.max(0, now - this.since) / 1000;
    this.since = null;
  }

  /** The film time (s) at wall time `now` (ms). */
  at(now: number): number {
    return this.since === null ? this.base : this.base + Math.max(0, now - this.since) / 1000;
  }

  get running(): boolean {
    return this.since !== null;
  }
}
