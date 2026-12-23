/**
 * The mark a blow makes before it lands (T-173). One hand for every realm: the ground it will take is lit along its whole
 * width, heat stands up out of it as high as the blow will reach, and a white light closes on the middle as the time runs
 * out. The edges are the edges the game tests, to the pixel; only what is inside them is drawn.
 */
type Ink = CanvasRenderingContext2D;

const WHITE = '#fffaf0';
const bit = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A box, by its screen edges. `k` runs 0..1 to the moment it lands. */
export function dangerBox(g: Ink, X: number, Y: number, W: number, H: number, c: string, k: number): void {
  const x = Math.round(X), y = Math.round(Y), w = Math.round(W), h = Math.round(H), u = Math.max(0, Math.min(1, k)), base = y + h;
  if (w < 1 || h < 1) return;
  const put = (col: string, a: number, px: number, py: number, pw: number, ph: number): void => {
    g.globalAlpha = a;
    g.fillStyle = col;
    g.fillRect(px, py, pw, ph);
  };
  put(c, 0.05 + 0.07 * u, x, y, w, h);
  // The heat: strands of uneven height, thick at the foot, each climbing as the blow comes.
  if (h > 9) {
    const step = Math.max(3, Math.ceil(w / 34)), room = h - 3;
    for (let i = 0, px = x + 1; px < x + w - 1; px += step, i++) {
      const tall = Math.max(2, Math.round(room * (0.16 + 0.84 * u) * (0.35 + 0.65 * bit(i + w)) * (0.84 + 0.16 * Math.sin(u * 34 + i * 2.3)))), low = Math.round(tall * 0.45);
      put(c, 0.16 + 0.16 * u, px, base - 3 - tall, 1, tall - low);
      put(c, 0.34 + 0.26 * u, px, base - 3 - low, step > 3 ? 2 : 1, low);
      if (i % 3 === 0) put(WHITE, 0.3 + 0.5 * u, px, base - 3 - tall, 1, 1);
    }
    // How high it reaches: a broken line, cut by the strands.
    for (let px = x + 6; px < x + w - 7; px += 8) put(c, 0.3 + 0.35 * u, px, y, 3, 1);
  }
  // The floor it takes, and the light closing on the middle of it.
  const shut = Math.round((w / 2) * u);
  put(c, 0.5 + 0.4 * u, x, base - 3, w, 3);
  put(WHITE, 0.45 + 0.5 * u, x, base - 2, shut, 1);
  put(WHITE, 0.45 + 0.5 * u, x + w - shut, base - 2, shut, 1);
  // Thorned corners.
  const n = Math.min(6, Math.floor(w / 3), Math.floor(h / 2)), a = 0.55 + 0.45 * u;
  if (n >= 2) for (const s of [1, -1]) {
    const ex = s > 0 ? x : x + w - 1, run = s > 0 ? ex : ex - n + 1;
    put(WHITE, a, run, y, n, 1);
    put(WHITE, a, ex, y, 1, n);
    put(WHITE, a, ex, base - n, 1, n);
    if (n > 3) {
      put(c, a, ex + s, y + 1, 1, n - 2);
      put(c, a, ex + s * 2, y + 1, 1, 1);
      put(WHITE, a, ex + s * 2, base - 5, 1, 2);
    }
  }
  g.globalAlpha = 1;
}

/** A round one: its true edge, set with thorns that point in, and a broken ring drawing shut inside it. */
export function dangerRing(g: Ink, x: number, y: number, r: number, c: string, k: number): void {
  const u = Math.max(0, Math.min(1, k)), arms = Math.max(8, Math.min(20, Math.round(r / 5))), n = Math.max(24, Math.round(r * 1.25)), each = n / arms;
  const put = (col: string, a: number, px: number, py: number, s: number): void => {
    g.globalAlpha = a;
    g.fillStyle = col;
    g.fillRect(Math.round(px), Math.round(py), s, s);
  };
  for (let i = 0; i < n; i++) {
    const t = i % each, g0 = (i / n) * Math.PI * 2, ca = Math.cos(g0), sa = Math.sin(g0);
    if (t >= each - 1) continue; // the gap the next thorn stands in
    put(t < 1 ? WHITE : c, 0.55 + 0.45 * u, x + ca * r, y + sa * r, 2);
    if (t < 1) for (let q = 1; q < 4; q++) put(q > 2 ? c : WHITE, 0.45 + 0.5 * u, x + ca * (r - q * 2), y + sa * (r - q * 2), q > 1 ? 1 : 2);
    const inner = r * (1 - u * 0.86);
    if (inner > 5 && t < each * 0.55) put(c, 0.75, x + ca * inner, y + sa * inner, 1);
  }
  g.globalAlpha = 0.05 + 0.1 * u;
  g.fillStyle = c;
  g.beginPath();
  g.arc(Math.round(x), Math.round(y), r, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}
