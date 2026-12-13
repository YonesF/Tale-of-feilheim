// Derived from Lemo-Opuscar styles/cel-anime-80s/demo/fx.js (MIT; its copyright notice and licence are in LICENSE-lemo-opuscar.txt):
// rain, splashes, speedLines, flare, lamp and trail are the demo's, unchanged; everything after "Film additions" is new.
// Effects: rain (3-drawing cycle), splashes, speed lines (ryūsen, 流線), lens flare, light streaks, tail-light trails
import { rng, rgba, mix, TAU, hash, W, H } from './cel.js';

// Rain streaks: drawing = which drawing (3-drawing cycle, swapped at 12fps); ang = slant (radians, 0 = vertical)
export function rain(g, e, drawing, o = {}) {
  const R = rng(1000 + (drawing % 3) * 77 + (o.seed || 0));
  const n = o.n ?? 220, ang = o.ang ?? .25, len = o.len ?? [40, 110], a = o.a ?? .35, col = o.col || '#cfe3ff';
  const sx = Math.sin(ang), cy = Math.cos(ang);
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = R() * (W + 400) - 200, y = R() * (H + 200) - 100, L = len[0] + R() * (len[1] - len[0]), near = R();
    g.strokeStyle = rgba(col, a * (.35 + near * .65)); g.lineWidth = .8 + near * (o.w ?? 1.6);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x - sx * L, y + cy * L * -1); g.stroke();
    if (e && near > .85) { e.strokeStyle = rgba(col, .18); e.lineWidth = 2; e.beginPath(); e.moveTo(x, y); e.lineTo(x - sx * L, y - cy * L); e.stroke(); }
  }
  g.restore();
}
// Ground splashes: small crown + ripple (between y0..y1, scaled for perspective)
export function splashes(g, drawing, y0, y1, n = 40, col = '#cfe3ff', seed = 0) {
  const R = rng(500 + drawing * 13 + seed);
  g.save(); g.strokeStyle = rgba(col, .45); g.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    const y = y0 + R() * (y1 - y0), s = .4 + (y - y0) / (y1 - y0) * 1.2, x = R() * W;
    g.beginPath(); g.ellipse(x, y, 10 * s, 3 * s, 0, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(x - 5 * s, y); g.lineTo(x - 8 * s, y - 9 * s); g.moveTo(x, y - 1); g.lineTo(x, y - 12 * s); g.moveTo(x + 5 * s, y); g.lineTo(x + 8 * s, y - 9 * s); g.stroke();
  }
  g.restore();
}

// Speed-line background: radial (radiating from centre cx,cy) or horizontal
export function speedLines(g, drawing, o) {
  const R = rng(3000 + drawing * 31 + (o.seed || 0));
  const col = o.col || '#ffffff';
  g.save();
  if (o.type === 'radial') {
    const n = o.n || 90;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, w = (.004 + R() * .018) * (o.wmul || 1), r0 = (o.r0 || 160) + R() * 260, r1 = 2400;
      g.fillStyle = rgba(col, (o.a || .8) * (.4 + R() * .6));
      g.beginPath(); g.moveTo(o.cx + Math.cos(a) * r0, o.cy + Math.sin(a) * r0);
      g.lineTo(o.cx + Math.cos(a - w) * r1, o.cy + Math.sin(a - w) * r1); g.lineTo(o.cx + Math.cos(a + w) * r1, o.cy + Math.sin(a + w) * r1); g.fill();
    }
  } else {
    const n = o.n || 70;
    for (let i = 0; i < n; i++) {
      const y = R() * H, L = 300 + R() * 1400, x = R() * (W + L) - L, h = 1 + R() * (o.hmax || 7);
      const gr = g.createLinearGradient(x, 0, x + L, 0);
      gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(.3, rgba(col, (o.a || .7) * (.4 + R() * .6))); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(x, y, L, h);
    }
  }
  g.restore();
}

// Lens flare: star burst + horizontal streak (anamorphic) + ghosts along the centre line
export function flare(e, x, y, s = 1, col = '#bfe6ff', o = {}) {
  e.save(); e.globalCompositeOperation = 'lighter';
  const core = e.createRadialGradient(x, y, 0, x, y, 180 * s);
  core.addColorStop(0, rgba('#ffffff', .95)); core.addColorStop(.12, rgba(col, .6)); core.addColorStop(1, rgba(col, 0));
  e.fillStyle = core; e.beginPath(); e.arc(x, y, 180 * s, 0, TAU); e.fill();
  // horizontal streak
  const L = (o.streak ?? 900) * s, hh = 5 * s;
  const gr = e.createLinearGradient(x - L, 0, x + L, 0);
  gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(.5, rgba(mix(col, '#ffffff', .6), .9)); gr.addColorStop(1, rgba(col, 0));
  e.fillStyle = gr; e.fillRect(x - L, y - hh, L * 2, hh * 2);
  e.fillStyle = rgba('#ffffff', .8); e.fillRect(x - L * .3, y - 1.2 * s, L * .6, 2.4 * s);
  // star burst (4 + 2 rays)
  const spikes = o.spikes ?? 6, rot = o.rot ?? .3;
  for (let k = 0; k < spikes; k++) {
    const a = rot + k * TAU / spikes, len = (k % 2 ? 160 : 300) * s;
    e.save(); e.translate(x, y); e.rotate(a);
    const sg = e.createLinearGradient(0, 0, len, 0); sg.addColorStop(0, rgba('#ffffff', .8)); sg.addColorStop(1, rgba(col, 0));
    e.fillStyle = sg; e.beginPath(); e.moveTo(0, -3 * s); e.lineTo(len, 0); e.lineTo(0, 3 * s); e.fill(); e.restore();
  }
  // ghosts
  if (o.ghosts !== false) {
    const cx = W / 2, cy = H / 2, dx = cx - x, dy = cy - y;
    const G = [[.35, 40, '#7fffd4', .16], [.62, 22, '#ff9fe0', .22], [1.15, 70, '#8fb0ff', .1], [1.4, 30, '#ffe08a', .18], [1.75, 110, '#b08aff', .07]];
    for (const [k, r, c, a] of G) {
      const gx = x + dx * k * 2, gy = y + dy * k * 2;
      e.fillStyle = rgba(c, a * (o.ghostA ?? 1)); e.beginPath();
      for (let j = 0; j < 6; j++) { const aa = j * TAU / 6 + .3; e[j ? 'lineTo' : 'moveTo'](gx + Math.cos(aa) * r * s, gy + Math.sin(aa) * r * s); }
      e.fill();
    }
  }
  e.restore();
}

// Glow point (small backlit light source, tōka-kō 透过光): solid bright core on scene, coloured light on glow
export function lamp(g, e, x, y, r, col, a = 1) {
  if (g) { g.fillStyle = mix(col, '#ffffff', .7); g.beginPath(); g.arc(x, y, r * .45, 0, TAU); g.fill(); }
  if (e) { const gr = e.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(.3, rgba(col, a * .5)); gr.addColorStop(1, rgba(col, 0)); e.fillStyle = gr; e.beginPath(); e.arc(x, y, r * 3, 0, TAU); e.fill(); }
}

// Light trail: glowing strip along a polyline (tail-light smear)
export function trail(g, e, pts, col, w = 6) {
  for (const [ctx, ww, a] of [[e, w * 3, .7], [e, w, 1], [g, w * .5, .9]]) {
    if (!ctx) continue;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < pts.length; i++) {
      const f = 1 - i / pts.length;
      ctx.strokeStyle = rgba(ctx === g ? mix(col, '#ffffff', .6) : col, a * f); ctx.lineWidth = ww * (.4 + .6 * f);
      ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
    }
    ctx.restore();
  }
}

// ———————————————— Film additions (The Fall of the Golden Crown) ————————————————
// Every particle is a pure function of time: position = seeded origin + velocity·t, wrapped into the frame. No state.

const wrap = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));

// Drifting particles. kind: 'petal' | 'ember' | 'ash' | 'dust' | 'leaf' | 'spark'.
// o: { n, seed, t, vx, vy, box:[x0,y0,x1,y1], size:[a,b], col, col2, a, glow (also draw on e), sway, spin, depth }
export function particles(g, e, kind, o) {
  const n = o.n ?? 40, R = rng(o.seed ?? 1), [x0, y0, x1, y1] = o.box ?? [-60, -60, W + 60, H + 60];
  const t = o.t ?? 0;
  for (let i = 0; i < n; i++) {
    const px = R(), py = R(), sp = .6 + R() * .8, sz = (o.size?.[0] ?? 4) + R() * ((o.size?.[1] ?? 10) - (o.size?.[0] ?? 4));
    const ph = R() * TAU, depth = .55 + R() * .9;
    const vx = (o.vx ?? 30) * sp * depth, vy = (o.vy ?? 20) * sp * depth;
    const sway = (o.sway ?? 18) * Math.sin(t * (1.1 + R()) + ph);
    const x = wrap(x0 + px * (x1 - x0) + vx * t + sway, x0, x1), y = wrap(y0 + py * (y1 - y0) + vy * t, y0, y1);
    const s = sz * depth, rot = ph + t * (o.spin ?? 1.5) * (R() - .5) * 2;
    const a = (o.a ?? .9) * Math.min(1, depth);
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = a;
    if (kind === 'petal') {           // a cel petal: fill + a hard darker half
      const flip = Math.abs(Math.sin(t * 3 + ph));              // tumbling: width breathes
      g.scale(1, .35 + .65 * flip);
      g.fillStyle = o.col ?? '#ffc8d8'; g.beginPath(); g.ellipse(0, 0, s, s * .62, 0, 0, TAU); g.fill();
      g.fillStyle = o.col2 ?? '#f08cae'; g.beginPath(); g.ellipse(s * .25, s * .1, s * .7, s * .4, 0, 0, Math.PI); g.fill();
    } else if (kind === 'leaf') {
      g.scale(1, .3 + .7 * Math.abs(Math.sin(t * 2.4 + ph)));
      g.fillStyle = o.col ?? '#c8203a'; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .7, s, 0); g.quadraticCurveTo(0, s * .7, -s, 0); g.fill();
      g.fillStyle = o.col2 ?? '#7a1024'; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, s * .7, s, 0); g.lineTo(-s, 0); g.fill();
    } else if (kind === 'ember' || kind === 'spark') {
      const fl = .6 + .4 * Math.sin(t * 14 + ph * 3);
      g.fillStyle = o.col ?? '#ffd27a'; g.beginPath(); g.arc(0, 0, s * .35, 0, TAU); g.fill();
      if (kind === 'spark') { g.strokeStyle = o.col ?? '#fff0c0'; g.lineWidth = Math.max(1, s * .25); g.beginPath(); g.moveTo(-vx * .03, -vy * .03); g.lineTo(0, 0); g.stroke(); }
      if (e && o.glow !== false) { e.save(); e.globalAlpha = a * fl; e.fillStyle = o.col2 ?? '#ff8a2a'; e.beginPath(); e.arc(x, y, s * 1.4, 0, TAU); e.fill(); e.restore(); }
    } else if (kind === 'ash') {
      g.fillStyle = o.col ?? '#b8b0c0'; g.fillRect(-s * .5, -s * .3, s, s * .6);
    } else {                          // dust motes in light
      g.fillStyle = o.col ?? '#fff4d0'; g.beginPath(); g.arc(0, 0, s * .3, 0, TAU); g.fill();
      if (e && o.glow) { e.save(); e.globalAlpha = a * .5; e.fillStyle = o.col ?? '#fff4d0'; e.beginPath(); e.arc(x, y, s * .8, 0, TAU); e.fill(); e.restore(); }
    }
    g.restore();
  }
}

// God rays: soft painted bands from a source point, drawn on the colour canvas (screen) and on the glow canvas.
// o: { n, spread (rad), dir (rad), len, w0, w1, col, a, ea (glow alpha), t (slow breathing), seed }
export function godRays(g, e, x, y, o = {}) {
  const n = o.n ?? 7, R = rng(o.seed ?? 3), dir = o.dir ?? Math.PI / 2, spread = o.spread ?? .7, len = o.len ?? 1400;
  const t = o.t ?? 0;
  for (let i = 0; i < n; i++) {
    const a0 = dir + (R() - .5) * spread, w = (o.w0 ?? 30) + R() * ((o.w1 ?? 120) - (o.w0 ?? 30));
    const br = (o.a ?? .16) * (.55 + .45 * Math.sin(t * .7 + i * 1.7));
    const ex = x + Math.cos(a0) * len, ey = y + Math.sin(a0) * len, nx = -Math.sin(a0), ny = Math.cos(a0);
    const gr = g.createLinearGradient(x, y, ex, ey);
    gr.addColorStop(0, rgba(o.col ?? '#fff1c0', br)); gr.addColorStop(1, rgba(o.col ?? '#fff1c0', 0));
    const shape = c => { c.beginPath(); c.moveTo(x + nx * w * .08, y + ny * w * .08); c.lineTo(ex + nx * w, ey + ny * w); c.lineTo(ex - nx * w, ey - ny * w); c.lineTo(x - nx * w * .08, y - ny * w * .08); c.closePath(); };
    g.save(); g.globalCompositeOperation = 'screen'; g.fillStyle = gr; shape(g); g.fill(); g.restore();
    if (e && (o.ea ?? .35) > 0) { const ge = e.createLinearGradient(x, y, ex, ey); ge.addColorStop(0, rgba(o.col ?? '#fff1c0', br * (o.ea ?? .35))); ge.addColorStop(1, rgba(o.col ?? '#fff1c0', 0)); e.save(); e.fillStyle = ge; shape(e); e.fill(); e.restore(); }
  }
}

// A fog band: airbrushed horizontal bank that drifts (painted plates stay crisp; fog is its own soft layer).
export function fogBand(g, y, h, col, a, t = 0, speed = 12, seed = 5) {
  const R = rng(seed);
  for (let i = 0; i < 9; i++) {
    const rx = 260 + R() * 420, cx = wrap(R() * (W + 800) - 400 + t * speed * (.6 + R() * .8), -500, W + 500), cy = y + (R() - .5) * h * .5;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    g.save(); g.translate(0, cy); g.scale(1, h / rx / 1.6); g.translate(0, -cy); g.fillStyle = gr; g.fillRect(cx - rx, cy - rx, rx * 2, rx * 2); g.restore();
  }
}

// Impact frame (STYLE.md §5): the picture as an inverted / monochrome silhouette over radial lines, for 2 frames.
export function impactFrame(g, cx, cy, drawing, o = {}) {
  g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.restore();
  speedLines(g, drawing, { type: 'radial', cx, cy, n: o.n ?? 70, col: o.col ?? '#ffffff', a: o.a ?? .85, r0: o.r0 ?? 180 });
}
