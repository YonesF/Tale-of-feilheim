/** Beats thirty times a second while the page is hidden and friends play on (Loop.unseen in core.ts). A worker, because a hidden page's own clocks beat once a second. */
const out = globalThis as unknown as { postMessage(message: unknown): void };
setInterval(() => out.postMessage(0), 1000 / 30);
export {};
