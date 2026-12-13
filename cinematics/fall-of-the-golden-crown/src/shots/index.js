// The tableau registry. Each tableau lives in src/shots/<name>.js and exports default fn(S) → post overrides,
// with S = { t, lt (time in the shot), u (0..1 through it), t0, t1, g (picture), e (glow), name }.
// Every tableau file exists from the start as a placeholder card (placeholder.js) until its builder replaces it.
// A tableau that fails to load is reported in window.LOAD_ERRORS; the page then refuses to render unless ?lenient=1.
import { placeholder } from './placeholder.js';
import { W, H } from '../cel.js';

import { CARDS } from './cards.js';
export { CARDS };

const black = S => { S.g.fillStyle = '#050609'; S.g.fillRect(0, 0, W, H); return {}; };
export const SHOT_FNS = { black };
export const LOAD_ERRORS = [];
await Promise.all(Object.keys(CARDS).map(async name => {
  try { SHOT_FNS[name] = (await import(`./${name}.js`)).default; }
  catch (err) { LOAD_ERRORS.push(`${name}: ${err && err.message}`); console.warn(`[shots] ${name} failed to load:`, err); SHOT_FNS[name] = placeholder(...CARDS[name]); }
}));
