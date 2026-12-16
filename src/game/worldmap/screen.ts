/**
 * The world map screen (T-091, D-068): the painted parchment (paint.ts) in a viewport that zooms and pans, with the
 * atlas's lettering, haze, markers, the wanderer's place and the next step laid over it in map coordinates.
 *
 * renderWorldMap() is pure (a string, no DOM), so the tests can read it; wireWorldMap() brings it to life in the
 * panel body and returns the cleanup the game calls when the panel closes. Places and names come only from atlas.ts.
 *
 * The view: the painting and the haze sit in a stage scaled by --z and moved by --ox/--oy (fractions of the view).
 * Lettering and markers are not scaled: each is placed at calc((--ox + --fx · --z) · 100%), so it keeps its size and
 * stays crisp and clickable at every zoom. Markers too close to show apart fold into the most important one (a
 * "+n" badge, and "Also here" in the card); zooming in unfolds them.
 */
import {
  INSETS,
  KIND_NAMES,
  MAP_H,
  MAP_W,
  MARKERS,
  REGIONS,
  found,
  objective,
  placeOf,
  regionAt,
  visibleMarkers,
  type Flags,
  type Marker,
  type MarkerKind,
  type Pt,
  type Region,
} from './atlas.ts';
import { esc } from '../systems/widgets.ts';
import css from './worldmap.css?inline';

export interface MapState {
  area: string;
  col: number;
  row: number;
  flags: Readonly<Record<string, boolean>>;
  areas: ReadonlySet<string>;
  spawnCols: Readonly<Record<string, Readonly<Record<string, number>>>>;
  touch: boolean;
  /** The other players of a shared world (T-144). */
  friends?: readonly Friend[];
}

/** Another player on the map: where they are, as MapState says it of you. */
export interface Friend {
  name: string;
  /** Their colour, as over their head. */
  color: string;
  area: string;
  col: number;
  row: number;
}

/** The zoom range: 1 shows the whole map. */
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;
/** The id the wanderer's own marker carries in data-marker. */
export const HERE = 'here';

// ── Glyphs: 9 × 9 pixel icons, one per kind ─────────────────────────────

const GLYPHS: Readonly<Record<MarkerKind, readonly string[]>> = {
  home: ['....#..#.', '...###.#.', '..#####..', '.#######.', '#########', '.##...##.', '.##.#.##.', '.##.#.##.', '.#######.'],
  town: ['#.#...#.#', '###...###', '###.#.###', '#########', '##.###.##', '#########', '###...###', '###...###', '#########'],
  service: ['.........', '#######..', '.########', '..######.', '...###...', '...###...', '..#####..', '.#######.', '.........'],
  shrine: ['....#....', '...##....', '...###...', '..####.#.', '..#####..', '.###.###.', '.##...##.', '.##...##.', '..#####..'],
  waystone: ['....#....', '...###...', '..##.##..', '..#.#.#..', '..##.##..', '..#.#.#..', '..##.##..', '.#######.', '#########'],
  boss: ['..#####..', '.#######.', '#########', '##..#..##', '##..#..##', '#########', '.###.###.', '..#####..', '..#.#.#..'],
  dungeon: ['..#####..', '.##...##.', '##.....##', '#.......#', '#.......#', '#.....###', '#...#####', '#.#######', '#########'],
  portal: ['...###...', '.##...##.', '.#.....#.', '#..###..#', '#..#.#..#', '#..###..#', '.#.....#.', '.##...##.', '...###...'],
  landmark: ['..#......', '..####...', '..######.', '..####...', '..#......', '..#......', '..#......', '.###.....', '#####....'],
};
const CROSS = ['#.......#', '##.....##', '.##...##.', '..##.##..', '...###...', '..##.##..', '.##...##.', '##.....##', '#.......#'];
const ZOOM_GLYPHS = {
  in: ['...#...', '...#...', '...#...', '#######', '...#...', '...#...', '...#...'],
  out: ['.......', '.......', '.......', '#######', '.......', '.......', '.......'],
  reset: ['##...##', '#.....#', '.......', '.......', '.......', '#.....#', '##...##'],
};

/** An SVG path of 1-px rects for a glyph's '#' cells, one rect per run. */
export function glyphPath(rows: readonly string[]): string {
  let d = '';
  rows.forEach((r, y) => {
    let x = 0;
    while (x < r.length) {
      if (r[x] !== '#') {
        x++;
        continue;
      }
      const s = x;
      while (r[x] === '#') x++;
      d += `M${s} ${y}h${x - s}v1h${s - x}z`;
    }
  });
  return d;
}

const svg = (rows: readonly string[], cls: string, extra = '') =>
  `<svg class="${cls}" viewBox="0 0 ${rows[0]!.length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><path d="${glyphPath(rows)}"/>${extra}</svg>`;

const icon = (kind: MarkerKind, beaten = false) =>
  svg(GLYPHS[kind], 'wm-ico', beaten ? `<path class="wm-ico-x" d="${glyphPath(CROSS)}"/>` : '');

// ── The model: what the map shows for a state ──────────────────────────

const REGION = new Map<string, Region>(REGIONS.map((r) => [r.id, r]));
const regionName = (id: string) => REGION.get(id)?.name ?? '';

/** Lower comes first when markers crowd: the one kept in view, the others fold into it. */
const KIND_RANK: Readonly<Record<MarkerKind, number>> = {
  boss: 0, portal: 1, town: 2, dungeon: 3, home: 4, shrine: 5, waystone: 6, service: 7, landmark: 8,
};

interface Placed {
  m: Marker;
  /** Map pixels. */
  x: number;
  y: number;
}

interface Model {
  marks: Placed[];
  here: { x: number; y: number; region: string; near: Marker | null } | null;
  goal: { marker: string; way: string; text: string } | null;
  /** The marker the objective's ring is on (the target, or the way to it while the target is hidden). */
  ring: string | null;
  total: number;
}

/** The column a marker stands at: its spawn's, as the game knows it, else its own. */
function markerCol(m: Marker, s: MapState): number {
  if (m.spawn === undefined) return m.col;
  return s.spawnCols[m.area]?.[m.spawn] ?? m.col;
}

/** Whether a marker's fast travel can be offered: the area exists, and the spawn too when the game lists its spawns. */
function canTravel(m: Marker, s: MapState): boolean {
  if (!m.travel) return false;
  const [area, spawn] = m.travel.split(':') as [string, string];
  if (!s.areas.has(area)) return false;
  const cols = s.spawnCols[area];
  return !cols || spawn in cols;
}

function model(s: MapState): Model {
  const marks: Placed[] = [];
  for (const m of visibleMarkers(s.flags, s.areas)) {
    const p = placeOf(m.area, markerCol(m, s), m.row ?? 0);
    if (p) marks.push({ m, x: p[0], y: p[1] });
  }
  // West to east (then north to south): the order focus walks them in.
  marks.sort((a, b) => a.x - b.x || a.y - b.y);

  let here: Model['here'] = null;
  const hp = placeOf(s.area, s.col, s.row);
  if (hp) {
    let near: Marker | null = null;
    let best = Infinity;
    for (const { m } of marks) {
      if (m.area !== s.area) continue;
      const d = Math.abs(markerCol(m, s) - s.col) + (s.area === 'well' || s.area === 'stjernheim' ? Math.abs((m.row ?? 0) - s.row) : 0);
      if (d < best) {
        best = d;
        near = m;
      }
    }
    const region = regionAt(s.area, s.col) ?? near?.region ?? '';
    here = { x: hp[0], y: hp[1], region, near };
  }

  const goal = objective(s.flags, s.areas);
  const has = (id: string) => marks.some((p) => p.m.id === id);
  const ring = goal ? (has(goal.marker) ? goal.marker : has(goal.way) ? goal.way : null) : null;
  const total = MARKERS.filter((m) => s.areas.has(m.area)).length;
  return { marks, here, goal, ring, total };
}

const fx = (x: number) => +(x / MAP_W).toFixed(5);
const fy = (y: number) => +(y / MAP_H).toFixed(5);
const at = (p: Pt) => `--fx:${fx(p[0])};--fy:${fy(p[1])}`;

// ── HTML ────────────────────────────────────────────────────────────────

function labelsHtml(s: MapState): string {
  const out: string[] = [];
  for (const r of REGIONS) {
    const tilt = r.tilt ? `;--tilt:${r.tilt}deg` : '';
    if (found(s.flags, r.id)) {
      const rumour = r.rumour ? ' wm-label--rumour' : '';
      const text = r.rumour ? `${r.name} ?` : r.name;
      out.push(`<span class="wm-label wm-label--${r.scale}${rumour}" data-region="${esc(r.id)}" style="${at(r.label)}${tilt}">${esc(text)}</span>`);
    } else if (r.fog) {
      // One "Unexplored" per haze: not for a land inside a larger haze that is still there.
      const parent = r.id.includes('.') ? r.id.slice(0, r.id.indexOf('.')) : null;
      if (parent && !found(s.flags, parent)) continue;
      out.push(`<span class="wm-label wm-label--fog" data-region="${esc(r.id)}" style="${at(r.fog.at)}">Unexplored</span>`);
    }
  }
  // The insets' headings, unless a region already carries the same name there.
  for (const inset of Object.values(INSETS)) {
    const text = REGIONS.some((r) => r.name === inset.title) ? inset.subtitle : inset.title;
    out.push(`<span class="wm-label wm-label--inset" style="${at([inset.x + inset.w / 2, inset.y + 7])}">${esc(text)}</span>`);
  }
  return out.join('');
}

function markerHtml(p: Placed, s: MapState, md: Model, selected: string): string {
  const { m } = p;
  const kind = KIND_NAMES[m.kind];
  const beaten = Boolean(m.beatenBy && s.flags[m.beatenBy]);
  const cls = [
    'wm-mark',
    `wm-mark--${m.kind}`,
    beaten ? 'is-beaten' : '',
    md.ring === m.id ? 'is-goal' : '',
    selected === m.id ? 'is-selected' : '',
  ].filter(Boolean).join(' ');
  const auto = selected === m.id && !md.here ? ' data-autofocus' : '';
  return `<button type="button" class="${cls}" data-marker="${esc(m.id)}" style="${at([p.x, p.y])}" aria-label="${esc(`${m.name}, ${kind}`)}"${auto}>${icon(m.kind, beaten)}<span class="wm-badge" hidden></span></button>`;
}

/** A marker's name beside it, unless the lettering of a found region already says it (the town, the Reach). */
function namesHtml(md: Model, flags: Flags): string {
  const said = new Set(REGIONS.filter((r) => found(flags, r.id)).map((r) => r.name));
  return md.marks
    .filter((p) => !said.has(p.m.name))
    .map((p) => `<span class="wm-name" data-name-of="${esc(p.m.id)}" style="${at([p.x, p.y])}" aria-hidden="true">${esc(p.m.name)}</span>`)
    .join('');
}

/** The status line of a marker: beaten, next, on the way, or where you are. */
function statusOf(m: Marker, s: MapState, md: Model): string {
  if (m.beatenBy && s.flags[m.beatenBy]) return 'Beaten';
  if (md.goal && md.ring === m.id) return m.id === md.goal.marker ? 'Next' : 'On the way to the next step';
  if (md.here?.near?.id === m.id) return 'You are near';
  return '';
}

function alsoHtml(also: readonly Marker[]): string {
  if (!also.length) return '';
  // More than three: icons only (the name on hover and to screen readers), so the card stays short.
  const many = also.length > 3 ? ' wm-also-btn--icon' : '';
  return `<span class="wm-also-h">Also here</span>${also
    .map((m) => `<button type="button" class="wm-also-btn${many}" data-wm-goto="${esc(m.id)}" aria-label="${esc(m.name)}, ${esc(KIND_NAMES[m.kind])}" title="${esc(m.name)}">${icon(m.kind)}<span>${esc(m.name)}</span></button>`)
    .join('')}`;
}

/** The detail card's inside for the selection: the wanderer's place (HERE) or a marker. */
function cardInner(sel: string, s: MapState, md: Model, also: readonly Marker[] = []): string {
  if (sel === HERE && md.here) {
    const h = md.here;
    const where = regionName(h.region) || 'Feilheim';
    return `<div class="wm-card-kicker"><span class="wm-here-dot" aria-hidden="true"></span>You are here</div>
    <h3 class="wm-card-name">${esc(where)}</h3>
    ${h.near ? `<div class="wm-card-about">Near ${esc(h.near.name)}. ${esc(h.near.about)}</div>` : ''}
    <div class="wm-also" data-wm-also>${alsoHtml(also)}</div>`;
  }
  const p = md.marks.find((x) => x.m.id === sel);
  if (!p) return '';
  const m = p.m;
  const status = statusOf(m, s, md);
  const beaten = status === 'Beaten';
  const travel = canTravel(m, s)
    ? `<div class="wm-card-actions"><button type="button" class="btn btn--sm btn--primary" data-travel="${esc(m.travel!)}">Travel here</button></div>`
    : '';
  return `<div class="wm-card-kicker">${icon(m.kind, beaten)}<span>${esc(KIND_NAMES[m.kind])} · ${esc(regionName(m.region))}</span></div>
    <h3 class="wm-card-name">${esc(m.name)}</h3>
    ${status ? `<div class="wm-card-status${beaten ? ' is-beaten' : status === 'Next' ? ' is-next' : ''}">${esc(status)}</div>` : ''}
    <div class="wm-card-about">${esc(m.about)}</div>
    <div class="wm-also" data-wm-also>${alsoHtml(also)}</div>
    ${travel}`;
}

function goalHtml(md: Model): string {
  if (!md.goal) return `<div class="wm-goal"><span class="wm-goal-h">Next</span><span class="wm-goal-text">The tale so far is told. Roam where you will.</span></div>`;
  return `<div class="wm-goal"><span class="wm-goal-h">Next</span><span class="wm-goal-text">${esc(md.goal.text)}</span>${
    md.ring ? `<button type="button" class="btn btn--sm btn--ghost wm-goal-btn" data-wm-goto="${esc(md.ring)}">Show on the map</button>` : ''
  }</div>`;
}

function legendHtml(md: Model): string {
  const kinds: MarkerKind[] = ['home', 'town', 'service', 'shrine', 'waystone', 'dungeon', 'portal', 'boss', 'landmark'];
  return `<div class="wm-legend"><ul class="wm-legend-list" role="list" aria-label="Legend">
    <li><span class="wm-key wm-key--here" aria-hidden="true"></span>You are here</li>
    <li><span class="wm-key wm-key--goal" aria-hidden="true"></span>Next step</li>
    ${kinds.map((k) => `<li><span class="wm-key wm-mark--${k}" aria-hidden="true">${icon(k)}</span>${esc(KIND_NAMES[k])}</li>`).join('')}
  </ul><div class="wm-count">Places found: ${md.marks.length} of ${md.total}</div></div>`;
}

/** The other players, each a tag under their place on the map; those close together stand one under another. */
function friendsHtml(friends: readonly Friend[] = []): string {
  const set: Pt[] = [];
  return friends
    .flatMap((f) => {
      const p = placeOf(f.area, f.col, f.row);
      if (!p) return [];
      const row = set.filter((q) => Math.abs(q[0] - p[0]) < 46 && Math.abs(q[1] - p[1]) < 14).length;
      set.push(p);
      return [`<span class="wm-friend" style="${at(p)};--row:${row};--who:${esc(f.color)}"><i></i><b>${esc(f.name)}</b></span>`];
    })
    .join('');
}

/** Moves the other players on an open map. */
export function moveFriends(body: ParentNode, friends: readonly Friend[]): void {
  const box = body.querySelector<HTMLElement>('[data-wm-friends]');
  if (box) box.innerHTML = friendsHtml(friends);
}

/** The selection the map opens with: where you are, else the next step, else the first place. */
function initialSelection(md: Model): string {
  if (md.here) return HERE;
  return md.ring ?? md.marks[0]?.m.id ?? '';
}

/** The map panel's body. Pure: it reads the state and the atlas only, never the DOM. */
export function renderWorldMap(s: MapState): string {
  const md = model(s);
  const sel = initialSelection(md);
  const here = md.here
    ? `<span class="wm-ring wm-ring--here" style="${at([md.here.x, md.here.y])}" aria-hidden="true"></span>
       <button type="button" class="wm-here${sel === HERE ? ' is-selected' : ''}" data-marker="${HERE}" style="${at([md.here.x, md.here.y])}" aria-label="${esc(`You are here, ${regionName(md.here.region) || 'Feilheim'}`)}" data-autofocus><span>You</span></button>`
    : '';
  // The wanderer's marker takes its place in the west-to-east order.
  const items: Array<{ x: number; html: string }> = md.marks.map((p) => ({ x: p.x, html: markerHtml(p, s, md, sel) }));
  if (md.here) items.push({ x: md.here.x - 0.001, html: here });
  items.sort((a, b) => a.x - b.x);
  const loading = artUrl ? '' : ' is-loading';
  return `<div class="wm${s.touch ? ' wm--touch' : ''}" data-wm>
  <header class="wm-head"><div class="wm-cartouche"><h2 class="wm-title" id="g-panel-h">Map of Feilheim</h2></div></header>
  <div class="wm-mapbox">
    <div class="wm-view${loading}" data-wm-view style="--z:1;--ox:0;--oy:0">
      <div class="wm-stage">
        <img class="wm-art" alt="" draggable="false"${artUrl ? ` src="${artUrl}"` : ''} />
        <canvas class="wm-fog" width="${MAP_W}" height="${MAP_H}" aria-hidden="true"></canvas>
      </div>
      <div class="wm-over">
        <div class="wm-labels" aria-hidden="true">${labelsHtml(s)}</div>
        <div class="wm-names" aria-hidden="true">${namesHtml(md, s.flags)}</div>
        <div class="wm-marks">${items.map((i) => i.html).join('')}</div>
        <div class="wm-friends" data-wm-friends>${friendsHtml(s.friends)}</div>
        <div class="wm-tip" role="tooltip" hidden></div>
      </div>
      <div class="wm-loading" aria-hidden="true">Unfolding the map…</div>
    </div>
  </div>
  <div class="wm-side">
    <div class="wm-card" data-wm-card aria-live="polite">${cardInner(sel, s, md)}</div>
    ${goalHtml(md)}
    ${legendHtml(md)}
  </div>
  <div class="wm-zoom" role="group" aria-label="Zoom">
    <button type="button" class="wm-zbtn" data-wm-zoom="in" aria-label="Zoom in (+)">${svg(ZOOM_GLYPHS.in, 'wm-zico')}</button>
    <button type="button" class="wm-zbtn" data-wm-zoom="out" aria-label="Zoom out (-)">${svg(ZOOM_GLYPHS.out, 'wm-zico')}</button>
    <button type="button" class="wm-zbtn" data-wm-zoom="reset" aria-label="Show the whole map (0)">${svg(ZOOM_GLYPHS.reset, 'wm-zico')}</button>
  </div>
  <div class="wm-foot"><button type="button" class="btn btn--sm btn--ghost" data-exit>Return to the title screen</button></div>
</div>`;
}

// ── The haze ────────────────────────────────────────────────────────────

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => (BAYER4[(y & 3) * 4 + (x & 3)]! + 0.5) / 16;
const hash = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};
function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const tx = x - ix;
  const ty = y - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * sx;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * sx;
  return a + (b - a) * sy;
}

const FOG_BASE = [220, 202, 160];
const FOG_LIGHT = [232, 216, 178];
const FOG_DEEP = [206, 186, 142];
const FOG_CURL = [196, 175, 130];
const FOG_RIM = [176, 152, 108];

/**
 * The haze over the regions not yet found, as RGBA at map size: a stippled parchment cloud over each haze's
 * ellipse, dithered at its edge, with faint cloud curls and a darker rim. Pure, so it is the same every time.
 */
export function fogPixels(flags: Flags): Uint8ClampedArray {
  const px = new Uint8ClampedArray(MAP_W * MAP_H * 4);
  for (const r of REGIONS) {
    if (!r.fog || found(flags, r.id)) continue;
    const { at: [cx, cy], rx, ry, clip } = r.fog;
    // A haze clipped to its inset covers the whole inset and nothing beyond its frame.
    const x0 = Math.max(0, Math.floor(cx - rx * 1.25), clip ? clip.x : 0);
    const x1 = Math.min(MAP_W - 1, Math.ceil(cx + rx * 1.25), clip ? clip.x + clip.w - 1 : MAP_W);
    const y0 = Math.max(0, Math.floor(cy - ry * 1.25), clip ? clip.y : 0);
    const y1 = Math.min(MAP_H - 1, Math.ceil(cy + ry * 1.25), clip ? clip.y + clip.h - 1 : MAP_H);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        const n = noise(x / 22, y / 22) * 0.65 + noise(x / 9 + 50, y / 9) * 0.35;
        const e = d + (n - 0.5) * 0.5;
        const density = e < 0.72 ? 1 : e > 1.06 ? 0 : (1.06 - e) / 0.34;
        const t = bayer(x, y);
        if (density <= t) continue;
        const i = (y * MAP_W + x) * 4;
        let c = n > 0.6 ? FOG_LIGHT : n < 0.4 ? FOG_DEEP : FOG_BASE;
        if (Math.abs(((n * 7) % 1) - 0.5) < 0.035) c = FOG_CURL;
        if (density < 1 && density - t < 0.1) c = FOG_RIM;
        // A rim drawn by one haze is covered by the body of another.
        if (px[i + 3] && c === FOG_RIM) continue;
        px[i] = c[0]!;
        px[i + 1] = c[1]!;
        px[i + 2] = c[2]!;
        px[i + 3] = 255;
      }
    }
  }
  return px;
}

// ── The painting, made once a session ──────────────────────────────────

let artUrl: string | null = null;
let fogCache: { key: string; px: Uint8ClampedArray } | null = null;
let artJob: Promise<string> | null = null;

/** Paints the parchment (paint.ts, loaded on demand) and keeps it as an image URL for the session. */
export function loadWorldArt(): Promise<string> {
  artJob ??= (async () => {
    // Let the panel show before the painter runs.
    await new Promise((r) => setTimeout(r, 0));
    const { paintWorldMap } = await import('./paint.ts');
    const p = paintWorldMap();
    const canvas = document.createElement('canvas');
    canvas.width = p.w;
    canvas.height = p.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('worldmap: no 2D context');
    ctx.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r));
    artUrl = blob ? URL.createObjectURL(blob) : canvas.toDataURL();
    return artUrl;
  })().catch((e: unknown) => {
    artJob = null;
    throw e;
  });
  return artJob;
}

function injectCss(): void {
  if (document.getElementById('worldmap-css')) return;
  const style = document.createElement('style');
  style.id = 'worldmap-css';
  style.textContent = css;
  document.head.append(style);
}

// ── Wiring ──────────────────────────────────────────────────────────────

interface View {
  z: number;
  ox: number;
  oy: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** Brings the map to life in the panel body; returns the cleanup for when the panel closes. */
export function wireWorldMap(body: HTMLElement, s: MapState): () => void {
  injectCss();
  const root = body.querySelector<HTMLElement>('[data-wm]');
  const viewEl = body.querySelector<HTMLElement>('[data-wm-view]');
  if (!root || !viewEl) return () => {};
  const view: HTMLElement = viewEl;
  const panel = body.closest<HTMLElement>('.g-panel');
  const frame = body.closest<HTMLElement>('.g-panel-frame');
  panel?.classList.add('g-panel--map');
  frame?.classList.add('g-panel-frame--map');

  const ac = new AbortController();
  const signal = ac.signal;
  let disposed = false;
  const md = model(s);
  const byId = new Map(md.marks.map((p) => [p.m.id, p]));
  const card = root.querySelector<HTMLElement>('[data-wm-card]')!;
  const tip = root.querySelector<HTMLElement>('.wm-tip')!;
  const img = root.querySelector<HTMLImageElement>('.wm-art')!;
  const btnOf = (id: string) => root.querySelector<HTMLElement>(`[data-marker="${CSS.escape(id)}"]`);
  const nameOf = (id: string) => root.querySelector<HTMLElement>(`[data-name-of="${CSS.escape(id)}"]`);
  let selected = root.querySelector<HTMLElement>('.is-selected')?.dataset.marker ?? initialSelection(md);
  const v: View = { z: 1, ox: 0, oy: 0 };
  /** Folded marker id → the marker it folded into; host id → the ids folded into it. */
  let foldedInto = new Map<string, string>();
  let folds = new Map<string, string[]>();
  let laidZ = -1;
  let openingFocus = true;

  // The painting and the haze.
  if (!artUrl) {
    loadWorldArt().then(
      (url) => {
        if (disposed) return;
        img.src = url;
        view.classList.remove('is-loading');
      },
      (e: unknown) => {
        console.warn('worldmap: the painting could not be made', e);
        if (disposed) return;
        view.classList.remove('is-loading');
        view.classList.add('is-failed');
        const note = view.querySelector('.wm-loading');
        if (note) note.textContent = 'The map could not be drawn.';
      },
    );
  }
  const fog = root.querySelector<HTMLCanvasElement>('.wm-fog');
  const fctx = fog?.getContext('2d');
  if (fog && fctx) {
    const data = fctx.createImageData(MAP_W, MAP_H);
    // The haze only changes when a region is found: keep the last one painted.
    const key = REGIONS.filter((r) => r.fog && !found(s.flags, r.id)).map((r) => r.id).join();
    if (fogCache?.key !== key) fogCache = { key, px: fogPixels(s.flags) };
    data.data.set(fogCache.px);
    fctx.putImageData(data, 0, 0);
  }

  // ── The view ──
  const size = () => ({ w: view.clientWidth || 1, h: view.clientHeight || 1 });
  function apply(next: View): void {
    v.z = clamp(next.z, ZOOM_MIN, ZOOM_MAX);
    v.ox = clamp(next.ox, 1 - v.z, 0);
    v.oy = clamp(next.oy, 1 - v.z, 0);
    view.style.setProperty('--z', String(+v.z.toFixed(4)));
    view.style.setProperty('--ox', String(+v.ox.toFixed(5)));
    view.style.setProperty('--oy', String(+v.oy.toFixed(5)));
    view.classList.toggle('is-zoomed', v.z > 1.001);
    view.classList.toggle('is-near', v.z >= 2);
    root!.querySelector('[data-wm-zoom="in"]')?.setAttribute('aria-disabled', String(v.z >= ZOOM_MAX - 0.001));
    root!.querySelector('[data-wm-zoom="out"]')?.setAttribute('aria-disabled', String(v.z <= ZOOM_MIN + 0.001));
    if (Math.abs(laidZ - v.z) > 0.001) layout();
    hideTip();
  }
  /** Zooms to `z` keeping the map point under (px, py) (fractions of the view) where it is. */
  function zoomAt(z: number, px: number, py: number): void {
    const nz = clamp(z, ZOOM_MIN, ZOOM_MAX);
    apply({ z: nz, ox: px - ((px - v.ox) * nz) / v.z, oy: py - ((py - v.oy) * nz) / v.z });
  }
  /** Centres the view on a map point (fractions of the map). */
  const centre = (mx: number, my: number, z = v.z) => apply({ z, ox: 0.5 - mx * z, oy: 0.5 - my * z });
  /** Where a map point is in the view, in CSS pixels. */
  function onScreen(mx: number, my: number): [number, number] {
    const { w, h } = size();
    return [(v.ox + (mx / MAP_W) * v.z) * w, (v.oy + (my / MAP_H) * v.z) * h];
  }

  // ── Crowding: fold close markers, place the names that fit ──
  interface Box { x0: number; y0: number; x1: number; y1: number }
  const hit = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
  const measured = new Map<Element, [number, number]>();
  const measure = (el: HTMLElement): [number, number] => {
    let m = measured.get(el);
    if (!m) {
      m = [el.offsetWidth, el.offsetHeight];
      if (m[0]) measured.set(el, m);
    }
    return m;
  };
  function layout(): void {
    laidZ = v.z;
    const { w, h } = size();
    const sample = root!.querySelector<HTMLElement>('.wm-mark');
    const S = sample ? measure(sample)[0] || 26 : 26;
    const pos = (p: Placed): [number, number] => [(p.x / MAP_W) * v.z * w, (p.y / MAP_H) * v.z * h];
    const rank = (p: Placed) => (promote && p.m.id === selected ? -2 : p.m.id === md.ring ? -1 : KIND_RANK[p.m.kind]);
    const order = [...md.marks].sort((a, b) => rank(a) - rank(b) || a.x - b.x);
    const kept: Placed[] = [];
    foldedInto = new Map();
    folds = new Map();
    for (const p of order) {
      const [x, y] = pos(p);
      const host = kept.find((k) => {
        const [kx, ky] = pos(k);
        return Math.hypot(kx - x, ky - y) < S * 0.82;
      });
      if (host) {
        foldedInto.set(p.m.id, host.m.id);
        folds.set(host.m.id, [...(folds.get(host.m.id) ?? []), p.m.id]);
      } else kept.push(p);
    }
    for (const p of md.marks) {
      const b = btnOf(p.m.id);
      if (!b) continue;
      const hidden = foldedInto.has(p.m.id);
      if (hidden && b === document.activeElement) btnOf(foldedInto.get(p.m.id)!)?.focus({ preventScroll: true });
      b.hidden = hidden;
      const n = folds.get(p.m.id)?.length ?? 0;
      const badge = b.querySelector<HTMLElement>('.wm-badge');
      if (badge) {
        badge.hidden = n === 0;
        badge.textContent = n ? `+${n}` : '';
      }
    }
    // Boxes the names keep clear of: the markers kept, the wanderer's tag and the lettering.
    const boxes: Box[] = kept.map((p) => {
      const [x, y] = pos(p);
      return { x0: x - S / 2 - 2, y0: y - S / 2 - 2, x1: x + S / 2 + 2, y1: y + S / 2 + 2 };
    });
    if (md.here) {
      const [x, y] = [(md.here.x / MAP_W) * v.z * w, (md.here.y / MAP_H) * v.z * h];
      boxes.push({ x0: x - 24, y0: y - S - 18, x1: x + 24, y1: y });
    }
    // A level name a marker sits on moves up or down a little, as a map maker would letter around a town.
    const markBoxes = boxes.slice();
    for (const el of root!.querySelectorAll<HTMLElement>('.wm-label')) {
      if (getComputedStyle(el).display === 'none') continue;
      const [lw, lh] = measure(el);
      const t = ((Number.parseFloat(el.style.getPropertyValue('--tilt')) || 0) * Math.PI) / 180;
      const bw = Math.abs(lw * Math.cos(t)) + Math.abs(lh * Math.sin(t));
      const bh = Math.abs(lw * Math.sin(t)) + Math.abs(lh * Math.cos(t));
      const x = Number.parseFloat(el.style.getPropertyValue('--fx')) * v.z * w;
      const y = Number.parseFloat(el.style.getPropertyValue('--fy')) * v.z * h;
      const box = (d: number): Box => ({ x0: x - bw / 2, y0: y - bh / 2 + d, x1: x + bw / 2, y1: y + bh / 2 + d });
      let dy = 0;
      if (Math.abs(t) < 0.2 && markBoxes.some((o) => hit(o, box(0)))) {
        for (let d = 4; d <= 48; d += 4) {
          if (!markBoxes.some((o) => hit(o, box(-d)))) {
            dy = -d;
            break;
          }
          if (!markBoxes.some((o) => hit(o, box(d)))) {
            dy = d;
            break;
          }
        }
      }
      el.style.setProperty('--ly', `${dy}px`);
      boxes.push(box(dy));
    }
    const shown = new Set<string>();
    for (const p of kept) {
      const el = nameOf(p.m.id);
      if (!el) continue;
      const [nw, nh] = measure(el);
      const [x, y] = pos(p);
      const g = S / 2 + 3;
      const sides: Array<[string, Box]> = [
        ['e', { x0: x + g, y0: y - nh / 2, x1: x + g + nw, y1: y + nh / 2 }],
        ['s', { x0: x - nw / 2, y0: y + g, x1: x + nw / 2, y1: y + g + nh }],
        ['w', { x0: x - g - nw, y0: y - nh / 2, x1: x - g, y1: y + nh / 2 }],
        ['n', { x0: x - nw / 2, y0: y - g - nh, x1: x + nw / 2, y1: y - g }],
      ];
      const onMap = (b: Box) => b.x0 >= 2 && b.y0 >= 2 && b.x1 <= v.z * w - 2 && b.y1 <= v.z * h - 2;
      const fit = nw > 0 ? sides.find(([, b]) => onMap(b) && !boxes.some((o) => hit(o, b))) : undefined;
      if (fit) {
        el.dataset.side = fit[0];
        boxes.push(fit[1]);
        shown.add(p.m.id);
      }
    }
    for (const el of root!.querySelectorAll<HTMLElement>('.wm-name')) el.classList.toggle('is-shown', shown.has(el.dataset.nameOf ?? ''));
    refreshAlso();
  }

  // ── Selection and the card ──
  const alsoFor = (id: string): Marker[] =>
    id === HERE ? [] : (folds.get(id) ?? []).map((f) => byId.get(f)?.m).filter((m): m is Marker => Boolean(m));
  let alsoKey = '';
  function refreshAlso(): void {
    const also = alsoFor(selected);
    const key = also.map((m) => m.id).join();
    if (key === alsoKey) return;
    alsoKey = key;
    const box = card.querySelector<HTMLElement>('[data-wm-also]');
    if (box) box.innerHTML = alsoHtml(also);
    fitSide();
  }
  /**
   * Nothing scrolls (D-053): when the card grows past the side column, the legend gives way, then the next step
   * (whose ring stays on the map), then the card's line about the place and the chips' names, so no button is ever
   * clipped out of sight yet still focusable.
   */
  const side = root.querySelector<HTMLElement>('.wm-side');
  function fitSide(): void {
    if (!side) return;
    side.classList.remove('is-tight', 'is-tighter', 'is-tightest');
    for (const step of ['is-tight', 'is-tighter', 'is-tightest']) {
      if (side.scrollHeight <= side.clientHeight + 1) break;
      side.classList.add(step);
    }
    side.scrollTop = 0;
  }
  /** Whether the selection is kept unfolded (false: it stays inside its host, which keeps its place on the map). */
  let promote = true;
  function select(id: string, focusCard: boolean, unfold = true): void {
    promote = unfold;
    if (id !== HERE && !byId.has(id)) return;
    if (id === HERE && !md.here) return;
    btnOf(selected)?.classList.remove('is-selected');
    selected = id;
    btnOf(id)?.classList.add('is-selected');
    layout(); // the selection is kept unfolded
    alsoKey = alsoFor(id).map((m) => m.id).join();
    card.innerHTML = cardInner(id, s, md, alsoFor(id));
    fitSide();
    if (focusCard) {
      const go = card.querySelector<HTMLElement>('[data-travel]');
      if (go) go.focus({ preventScroll: true });
    }
  }
  /** Brings a marker into view (zooming in until it unfolds, if need be), selects it and focuses it. */
  function goTo(id: string): void {
    const p = byId.get(id);
    if (!p) return;
    // Zoom first, while the marker is still folded under the one selected: selecting it would unfold it at once
    // and fold the old host into it instead.
    let z = v.z;
    while (foldedInto.has(id) && z < ZOOM_MAX) {
      z = Math.min(ZOOM_MAX, z * 1.6);
      apply({ ...v, z });
    }
    // Still too close at the deepest zoom (the rooms in the town): the card shows it, the host keeps its place.
    select(id, false, !foldedInto.has(id));
    centre(p.x / MAP_W, p.y / MAP_H, z);
    const go = card.querySelector<HTMLElement>('[data-travel]') ?? btnOf(id);
    go?.focus({ preventScroll: true });
  }

  // ── Tooltip ──
  function showTip(el: HTMLElement): void {
    const id = el.dataset.marker ?? '';
    let name: string;
    let kind: string;
    let mx: number;
    let my: number;
    if (id === HERE && md.here) {
      name = 'You are here';
      kind = regionName(md.here.region) || 'Feilheim';
      [mx, my] = [md.here.x, md.here.y];
    } else {
      const p = byId.get(id);
      if (!p) return;
      name = p.m.name;
      kind = KIND_NAMES[p.m.kind] + (p.m.beatenBy && s.flags[p.m.beatenBy] ? ' · Beaten' : '');
      [mx, my] = [p.x, p.y];
    }
    const n = folds.get(id)?.length ?? 0;
    tip.innerHTML = `<strong>${esc(name)}</strong><span>${esc(kind)}</span>${n ? `<span class="wm-tip-more">+${n} more here: zoom in</span>` : ''}`;
    tip.hidden = false;
    const [x, y] = onScreen(mx, my);
    const { w } = size();
    tip.classList.toggle('is-below', y < 70);
    tip.style.left = `${clamp(x, 70, w - 70)}px`;
    tip.style.top = `${y}px`;
  }
  function hideTip(): void {
    tip.hidden = true;
  }

  /** Keeps a focused marker in sight: pans (never zooms) when it is near or past the edge. */
  function reveal(el: HTMLElement): void {
    const id = el.dataset.marker ?? '';
    const p = id === HERE ? md.here : byId.get(id);
    if (!p) return;
    const [x, y] = onScreen(p.x, p.y);
    const { w, h } = size();
    const m = 36;
    if (x < m || y < m || x > w - m || y > h - m) centre(p.x / MAP_W, p.y / MAP_H);
  }

  /** The arrow keys walk the markers by direction: the nearest one that way, favouring the straight line. */
  function stepFrom(el: HTMLElement, dx: number, dy: number): void {
    const cands = [...root!.querySelectorAll<HTMLElement>('[data-marker]')].filter((b) => !b.hidden && b !== el);
    const ptOf = (b: HTMLElement): [number, number] | null => {
      const id = b.dataset.marker ?? '';
      const p = id === HERE ? md.here : byId.get(id);
      return p ? onScreen(p.x, p.y) : null;
    };
    const from = ptOf(el);
    if (!from) return;
    let best: HTMLElement | null = null;
    let score = Infinity;
    for (const b of cands) {
      const q = ptOf(b);
      if (!q) continue;
      const vx = q[0] - from[0];
      const vy = q[1] - from[1];
      const along = vx * dx + vy * dy;
      if (along <= 0.5) continue;
      const across = Math.abs(vx * dy - vy * dx);
      const sc = along + across * 2.5;
      if (sc < score) {
        score = sc;
        best = b;
      }
    }
    best?.focus({ preventScroll: true });
  }

  // ── Events ──
  root.addEventListener(
    'click',
    (e) => {
      const t = e.target as HTMLElement;
      const mark = t.closest<HTMLElement>('[data-marker]');
      if (mark) {
        select(mark.dataset.marker ?? '', true);
        return;
      }
      const goto = t.closest<HTMLElement>('[data-wm-goto]');
      if (goto) {
        goTo(goto.dataset.wmGoto ?? '');
        return;
      }
      const z = t.closest<HTMLElement>('[data-wm-zoom]');
      if (z) {
        const what = z.dataset.wmZoom;
        if (what === 'reset') apply({ z: 1, ox: 0, oy: 0 });
        else zoomAt(what === 'in' ? v.z * 1.5 : v.z / 1.5, 0.5, 0.5);
      }
    },
    { signal },
  );
  root.addEventListener(
    'focusin',
    (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-marker]');
      if (!el) return;
      reveal(el);
      // The focus the panel opens with needs no tooltip: the card already says where you are.
      if (openingFocus && el.hasAttribute('data-autofocus')) {
        openingFocus = false;
        return;
      }
      openingFocus = false;
      showTip(el);
    },
    { signal },
  );
  root.addEventListener(
    'focusout',
    (e) => {
      if ((e.target as HTMLElement).closest('[data-marker]')) hideTip();
    },
    { signal },
  );
  view.addEventListener(
    'pointerover',
    (e) => {
      if (e.pointerType !== 'mouse') return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-marker]');
      if (el) showTip(el);
    },
    { signal },
  );
  view.addEventListener(
    'pointerout',
    (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-marker]');
      if (el && !el.contains(e.relatedTarget as Node | null) && el !== document.activeElement) hideTip();
    },
    { signal },
  );
  // Focus must never scroll the view (it is clipped; this is the fallback where clip is not supported).
  view.addEventListener('scroll', () => view.scrollTo(0, 0), { signal });

  (frame ?? root).addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key;
      if (k === '+' || k === '=' || e.code === 'NumpadAdd') zoomAt(v.z * 1.5, 0.5, 0.5);
      else if (k === '-' || k === '_' || e.code === 'NumpadSubtract') zoomAt(v.z / 1.5, 0.5, 0.5);
      else if (k === '0' || e.code === 'Numpad0') apply({ z: 1, ox: 0, oy: 0 });
      else if (k.startsWith('Arrow')) {
        const el = (e.target as HTMLElement).closest?.<HTMLElement>('[data-marker]');
        if (!el) return;
        stepFrom(el, k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0);
      } else return;
      e.preventDefault();
      // The panel's own arrow keys (wireWidgets on the game root) would walk the focus a second time.
      e.stopPropagation();
    },
    { signal },
  );

  view.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const r = view.getBoundingClientRect();
      const step = e.deltaMode === 1 ? e.deltaY * 0.06 : e.deltaY * 0.0018;
      zoomAt(v.z * Math.exp(-step), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    },
    { signal, passive: false },
  );

  // Drag to pan; two fingers pinch.
  const pts = new Map<number, { x: number; y: number }>();
  let drag: { x: number; y: number; ox: number; oy: number } | null = null;
  let pinch: { d: number; mx: number; my: number; z: number; ox: number; oy: number } | null = null;
  let moved = false;
  let swallowClick = false;
  const rect = () => view.getBoundingClientRect();
  const startPinch = () => {
    const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
    const r = rect();
    pinch = {
      d: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mx: ((a.x + b.x) / 2 - r.left) / r.width,
      my: ((a.y + b.y) / 2 - r.top) / r.height,
      z: v.z,
      ox: v.ox,
      oy: v.oy,
    };
  };
  view.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      swallowClick = false;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        moved = false;
        drag = { x: e.clientX, y: e.clientY, ox: v.ox, oy: v.oy };
      } else if (pts.size === 2) {
        drag = null;
        moved = true;
        startPinch();
      }
    },
    { signal },
  );
  view.addEventListener(
    'pointermove',
    (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const r = rect();
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const nz = clamp(pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d), ZOOM_MIN, ZOOM_MAX);
        const mx = ((a.x + b.x) / 2 - r.left) / r.width;
        const my = ((a.y + b.y) / 2 - r.top) / r.height;
        const ux = (pinch.mx - pinch.ox) / pinch.z;
        const uy = (pinch.my - pinch.oy) / pinch.z;
        apply({ z: nz, ox: mx - ux * nz, oy: my - uy * nz });
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      if (!moved) {
        moved = true;
        view.classList.add('is-dragging');
        try {
          view.setPointerCapture(e.pointerId);
        } catch {
          /* the pointer is gone */
        }
      }
      apply({ z: v.z, ox: drag.ox + dx / r.width, oy: drag.oy + dy / r.height });
    },
    { signal },
  );
  const end = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) {
      const [p] = [...pts.values()] as [{ x: number; y: number }];
      drag = { x: p.x, y: p.y, ox: v.ox, oy: v.oy };
    }
    if (pts.size === 0) {
      drag = null;
      view.classList.remove('is-dragging');
      if (moved) swallowClick = true;
      moved = false;
    }
  };
  view.addEventListener('pointerup', end, { signal });
  view.addEventListener('pointercancel', end, { signal });
  // A drag that ends on a marker is not a click on it.
  view.addEventListener(
    'click',
    (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    },
    { signal, capture: true },
  );

  // Lay out now, again when the view changes size and when the fonts arrive (the names' widths change).
  apply(v);
  const ro = new ResizeObserver(() => {
    measured.clear();
    layout();
    fitSide();
  });
  ro.observe(view);
  document.fonts?.ready.then(() => {
    if (disposed) return;
    measured.clear();
    layout();
  });

  return () => {
    disposed = true;
    ac.abort();
    ro.disconnect();
    panel?.classList.remove('g-panel--map');
    frame?.classList.remove('g-panel-frame--map');
  };
}
