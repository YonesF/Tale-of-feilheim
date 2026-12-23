/** Light along a line, laid in whole pixels (T-173): a white core in a body that gutters along its length, drawn to a point at both ends. */
type Ink = CanvasRenderingContext2D;
/** How it is built up, outside in: which colour, how much of the thickness, how solid, how ragged. */
const LAYERS = [[0, 1.9, 0.2, 0.3], [0, 1.25, 0.75, 0.4], [1, 0.8, 1, 0.28], [2, 0.34, 1, 0]] as const;

/** `w` is the thickness of what it hits with; `colors` run from the edge to the heart. */
export function drawBeam(g: Ink, x0: number, y0: number, x1: number, y1: number, w: number, a: number, colors: readonly [string, string, string], t = 0): void {
  const dx = x1 - x0,
    dy = y1 - y0,
    steep = Math.abs(dy) > Math.abs(dx),
    n = Math.round(Math.max(Math.abs(dx), Math.abs(dy)));
  if (n < 1 || w <= 0) return;
  const fat = (w * Math.hypot(dx, dy)) / n;
  for (const [c, k, al, rag] of LAYERS) {
    g.globalAlpha = al * a;
    g.fillStyle = colors[c];
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const tip = Math.min(1, (Math.min(i, n - i) + 1) / fat),
        h = Math.max(1, Math.round(fat * k * tip * (1 + rag * Math.sin(i * 0.61 - t * 47) * Math.sin(i * 0.23 + t * 29)))),
        x = Math.round(x0 + (dx * i) / n),
        y = Math.round(y0 + (dy * i) / n);
      if (steep) g.rect(x - (h >> 1), y, h, 1);
      else g.rect(x, y - (h >> 1), 1, h);
    }
    g.fill();
  }
  g.globalAlpha = 1;
}
