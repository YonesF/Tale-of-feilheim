// Captions and titles (style/STYLE.md §4).
// Captions: Alegreya Sans 700 (the game's own reading face), parchment white, dark outline, soft shadow, centred low;
// drawn on their own layer and composited after the grade. The same spans write the .srt and .vtt (tools/cues.mjs).
// Titles: IM Fell English capitals in gold leaf or moon silver, revealed by a light sweep, glowing through the emissive canvas.
import { W, H, TAU, rgba, canvas } from './cel.js';
import { VO, SHOTS, T } from './story.js';

export const CAP = { font: '700 52px "Alegreya Sans"', y: H - 92, lh: 62, maxW: 1480, fill: '#f4ead2', line: '#1a1220' };

// One span per narration line (DIRECTOR.md §7): on screen from its line for at least max(speech + 0.6 s, 1.8 s), held
// on toward the reading time of on-picture text (letters / 15 + 1.5 s) where there is room, and never past the next
// line. It never hangs over a cut: the first cut, black or title after the line has been spoken ends it, even a few
// frames short of speech + 0.6 s (the cut is the stronger rule), and a span that would then run under 1.8 s starts up
// to 0.24 s before its line. One that starts within 0.25 s after a cut comes up on the cut (shot-change snapping).
// The subtitle bar is not reported in TEXTS (the page contract: readcheck.mjs times on-picture text only); the .srt and
// .vtt are written from these spans (tools/cues.mjs).
const BOUNDS = [...SHOTS.map(s => s[0]).filter(c => c > 0), T.black2, T.title2].sort((a, b) => a - b);
export function subSpans(lines, durs) {
  const byId = Object.fromEntries(lines.map(l => [l.id, l]));
  const S = VO.map(v => {
    const L = byId[v.id], text = L.caption ?? L.text, d = durs[v.id] ?? L.text.length * .065;
    const read = text.replace(/\s/g, '').length / 15 + 1.5;
    let a = v.t - .04, b = v.t + Math.max(d + .6, 1.8, read);
    const cut = BOUNDS.find(c => c > v.t + d - .1);   // the first boundary once the line has been spoken
    if (cut != null && cut - .04 < b) { b = cut - .04; if (b - a < 1.8) a = Math.min(a, Math.max(v.t - .24, b - 1.8)); }
    // a line that starts just after a cut puts its caption up with the new shot (shot-change snapping)
    const prev = BOUNDS.filter(c => c <= a && c >= a - .3 && c >= v.t - .25).pop();
    if (prev != null) a = prev;
    return { id: v.id, text, a, b, d, nocap: !!L.nocap };
  });
  S.forEach((s, i) => { if (S[i + 1]) s.b = Math.min(s.b, S[i + 1].a - .04); });
  return S;
}

let measureCtx = null;
export function wrapLines(text) {
  if (!measureCtx) measureCtx = canvas(8, 8)[1];
  measureCtx.font = CAP.font;
  if (measureCtx.measureText(text).width <= CAP.maxW) return [text];
  // split near the middle at a word boundary, preferring a comma
  const words = text.split(' '); let best = null;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
    const wa = measureCtx.measureText(a).width, wb = measureCtx.measureText(b).width;
    const score = Math.abs(wa - wb) - (a.endsWith(',') ? 260 : 0) + (Math.max(wa, wb) > CAP.maxW ? 1e5 : 0);
    if (!best || score < best.score) best = { lines: [a, b], score };
  }
  return best.lines;
}

// A line marked nocap in voice/lines.json is spoken over a title that already shows it (l02 under AURELHEIM): its span
// is kept, for the game's text mode (tools/cues.mjs writes it to the .vtt as a title cue), but it is never drawn.
export function captionAt(t, spans) { return spans.find(s => !s.nocap && t >= s.a && t < s.b) || null; }

export function captions(c, t, spans) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  const v = captionAt(t, spans); if (!v) return null;
  const k = Math.min(1, (t - v.a) / .12, (v.b - t) / .12);       // a 3-frame ease in and out, not a pop
  const L = wrapLines(v.text), y0 = CAP.y - (L.length - 1) * CAP.lh;
  c.save(); c.globalAlpha = Math.max(0, k); c.font = CAP.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  L.forEach((s, i) => {
    const y = y0 + i * CAP.lh;
    c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 12; c.shadowOffsetY = 3;
    c.strokeStyle = CAP.line; c.lineWidth = 7; c.strokeText(s, W / 2, y);
    c.shadowColor = 'transparent'; c.fillStyle = CAP.fill; c.fillText(s, W / 2, y);
  });
  c.restore();
  return { lines: L, y0 };
}

// Titles. mode 'gold' (golden age) or 'silver' (after the fall). k: 0..1 reveal (a light sweep left → right),
// out: 0..1 fade out. Returns the text box for TEXTS().
const [TC, TG] = canvas(W, 400);
export function title(g, e, text, o = {}) {
  const mode = o.mode || 'gold', size = o.size || 132, cx = o.x ?? W / 2, cy = o.y ?? H * .42, k = o.k ?? 1, out = o.out ?? 0;
  const spacing = o.spacing ?? size * .22;
  TG.setTransform(1, 0, 0, 1, 0, 0); TG.clearRect(0, 0, W, 400);
  TG.font = `400 ${size}px "IM Fell English"`; TG.letterSpacing = `${spacing}px`; TG.textAlign = 'center'; TG.textBaseline = 'middle';
  const tw = TG.measureText(text).width, ty = 200, tx = W / 2 + spacing / 2;
  // fill: gold leaf or moon silver, row by row
  const gr = TG.createLinearGradient(0, ty - size * .5, 0, ty + size * .45);
  const stops = mode === 'gold'
    ? [[0, '#7a4a12'], [.28, '#e8b94a'], [.5, '#fff6d0'], [.54, '#fffdf2'], [.62, '#f0c25a'], [1, '#a8661c']]
    : [[0, '#3a4670'], [.3, '#aab6d8'], [.5, '#f2f6ff'], [.55, '#ffffff'], [.65, '#b8c2e0'], [1, '#4a5680']];
  for (const [s, c] of stops) gr.addColorStop(s, c);
  TG.fillStyle = gr; TG.fillText(text, tx, ty);
  const x0 = W / 2 - tw / 2 - 40, x1 = W / 2 + tw / 2 + 40, sx = x0 + (x1 - x0) * k;
  // the sweep's gleam: a soft diagonal band of light on the letters at the reveal edge, clipped to the fill, so it never
  // reads as a glyph of its own; the emissive copy below carries it into the bloom
  if (k > 0 && k < 1) {
    const hx = sx - 75, bw = size * .5, ca = Math.cos(-.35), sa = Math.sin(-.35), hc = mode === 'gold' ? '#fffbe6' : '#ffffff';
    const gl = TG.createLinearGradient(hx - bw * ca, ty - bw * sa, hx + bw * ca, ty + bw * sa);
    gl.addColorStop(0, rgba(hc, 0)); gl.addColorStop(.5, rgba(hc, .8 * Math.sin(Math.PI * k))); gl.addColorStop(1, rgba(hc, 0));
    TG.globalCompositeOperation = 'source-atop'; TG.fillStyle = gl; TG.fillRect(0, 0, W, 400);
  }
  // the outline, behind the fill (as if stroked first)
  TG.globalCompositeOperation = 'destination-over';
  TG.lineJoin = 'round'; TG.strokeStyle = mode === 'gold' ? '#2a1606' : '#0c1024'; TG.lineWidth = size * .07; TG.strokeText(text, tx, ty);
  // the reveal: a soft-edged sweep mask
  TG.globalCompositeOperation = 'destination-in';
  const m = TG.createLinearGradient(sx - 160, 0, sx + 10, 0); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  TG.fillStyle = k >= 1 ? '#000' : m; TG.fillRect(0, 0, W, 400);
  TG.globalCompositeOperation = 'source-over';
  const a = 1 - out;
  g.save(); g.globalAlpha = a; g.drawImage(TC, cx - W / 2, cy - 200); g.restore();
  // backlit glow through the emissive canvas: the letters, softened, plus the sweep's bright head and a star glint
  e.save(); e.globalAlpha = a * (mode === 'gold' ? .55 : .45); e.filter = 'blur(6px)'; e.drawImage(TC, cx - W / 2, cy - 200); e.restore();
  if (o.star != null && o.star > 0) {
    const sxp = cx + tw * .38, syp = cy - size * .34, s = o.star * size * .9;
    e.save(); e.globalAlpha = a; e.strokeStyle = '#ffffff'; e.lineCap = 'round';
    for (const [len, w, rot] of [[s, 3, 0], [s * .55, 2, Math.PI / 4]]) for (let i = 0; i < 4; i++) {
      const an = rot + i * Math.PI / 2; e.lineWidth = w; e.beginPath(); e.moveTo(sxp, syp); e.lineTo(sxp + Math.cos(an) * len, syp + Math.sin(an) * len); e.stroke();
    }
    e.restore();
  }
  return { text, x0: cx - tw / 2, y0: cy - size * .55, x1: cx + tw / 2, y1: cy + size * .5 };
}

// Small italic line under a title
export function subtitleLine(g, e, text, o = {}) {
  const size = o.size || 54, cx = o.x ?? W / 2, cy = o.y ?? H * .55, a = o.a ?? 1;
  g.save(); g.globalAlpha = a; g.font = `italic 400 ${size}px "IM Fell English"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.letterSpacing = `${size * .06}px`;
  g.lineJoin = 'round'; g.strokeStyle = o.line || '#0c1024'; g.lineWidth = size * .09; g.strokeText(text, cx, cy);
  g.fillStyle = o.col || '#dfe6f8'; g.fillText(text, cx, cy);
  const tw = g.measureText(text).width; g.restore();
  e.save(); e.globalAlpha = a * .25; e.font = g.font; e.textAlign = 'center'; e.textBaseline = 'middle'; e.fillStyle = o.col || '#dfe6f8'; e.fillText(text, cx, cy); e.restore();
  return { text, x0: cx - tw / 2, y0: cy - size * .6, x1: cx + tw / 2, y1: cy + size * .6 };
}
