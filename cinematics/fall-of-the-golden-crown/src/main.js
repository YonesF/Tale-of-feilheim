// The Fall of the Golden Crown — the page: the Lemo-Opuscar contract (window.DUR, render(t), READY, EV, TEXTS).
// Every frame is a pure function of t: the tableau draws its painted plates and cels into the picture (g) and the
// emissive glow (e); the finish (post.js) blooms the glow, grades, vignettes, adds grain, composites the captions.
import { canvas, W, H } from './cel.js';
import { makePost } from './post.js';
import { DUR, SHOTS, shotAt, T, VO, CUES, seg, easeIn } from './story.js';
import { SHOT_FNS, LOAD_ERRORS } from './shots/index.js';
import { captions, subSpans, captionAt, wrapLines, CAP, title, subtitleLine } from './hud.js';
import { sfxEvents } from './sound-events.js';

const qs = new URLSearchParams(location.search);
const [sc, g] = canvas(W, H), [gc, e] = canvas(W, H), [ovc, ov] = canvas(W, H);
const post = makePost(document.getElementById('gl'));
for (const f of ['400 60px "IM Fell English"', 'italic 400 60px "IM Fell English"', '700 52px "Alegreya Sans"', 'italic 400 40px "Alegreya Sans"'])
  await document.fonts.load(f, 'AURELHEIM Feilheim The Forgotten Oath');
const LINES = await (await fetch('voice/lines.json')).json();
let DURS = {}; try { const r = await fetch('out/voice/dur.json'); if (r.ok) DURS = await r.json(); } catch (x) { /* timed from text length */ }
const SPANS = subSpans(LINES, DURS);
const TEST = qs.get('test');
const testFn = TEST ? (await (await import('./tests/index.js')).loadTest(TEST)) : null;
const RAW = { bloom: 0, halo: 0, sat: 1, lift: 0, contrast: 0, expo: 1, vig: 0, grainA: 0, tint: [1, 1, 1] };
let lastTexts = [];

function render(t) {
  for (const x of [g, e]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; }
  g.fillStyle = '#050609'; g.fillRect(0, 0, W, H); e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const frame = Math.round(t * 24);
  let over = {}; lastTexts = [];
  if (testFn) testFn(g, e, t);
  else {
    // ?shot=<name> draws that tableau at absolute time t, timed by its own span in SHOTS
    const forced = qs.get('shot'), sp = forced ? SHOTS.find(s => s[2] === forced) : null;
    const [t0, t1, name] = sp || shotAt(t);
    const fn = SHOT_FNS[name];
    const S = { t, lt: t - t0, u: (t - t0) / (t1 - t0), t0, t1, g, e, name, texts: lastTexts };
    over = (fn && fn(S)) || {};
    // the ending: fade to the game's own black (#050609) so the game can fade in from it
    const end = easeIn(seg(t, T.fadeOut, T.black3));
    if (end > 0) over = { ...over, fade: Math.max(over.fade || 0, end) };
  }
  let cap = null;
  if (qs.get('nosub') || qs.get('poster') || testFn) ov.clearRect(0, 0, W, H); else cap = captions(ov, t, SPANS);
  // ?poster=1: the film's own title over the frame (the poster and the game's still); ?py= its height (0..1), ?px= its
  // centre (0..1). The letters go on the overlay, after the grade, as the captions do, so no bloom can wash them out;
  // only their glow goes through the emissive canvas.
  if (qs.get('poster') && !testFn) {
    const py = parseFloat(qs.get('py') ?? '.17') * H, px = parseFloat(qs.get('px') ?? '.5') * W;
    lastTexts.push(subtitleLine(ov, e, 'The Fall of the', { x: px, y: py, size: 58, col: '#f6e7c0', line: '#2a1606' }));
    lastTexts.push(title(ov, e, 'GOLDEN CROWN', { mode: 'gold', size: 128, x: px, y: py + 108 }));
  }
  // the subtitle bar is not reported in TEXTS: its hold is set by the .srt (core/render/readcheck.mjs, the page contract)
  post.render(sc, gc, frame, ovc, qs.get('raw') ? { ...over, ...RAW } : over);
}

function events() {
  const ev = [];
  for (const v of VO) ev.push({ type: 'vo', id: v.id, t: v.t });
  for (const c of CUES) ev.push({ type: 'cue', id: c.id, t: c.t });
  ev.push(...sfxEvents());
  return ev.sort((a, b) => a.t - b.t);
}

window.EV = events();
window.SPANS = SPANS;
window.DUR = DUR;
window.render = render;
window.TEXTS = t => { render(t); return lastTexts; };
window.LOAD_ERRORS = LOAD_ERRORS;
if (LOAD_ERRORS.length && !qs.get('lenient')) throw new Error('tableaux failed to load: ' + LOAD_ERRORS.join(' | '));
render(parseFloat(qs.get('t') ?? '10'));
window.READY = true;
