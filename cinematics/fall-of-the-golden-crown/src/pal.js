// Colour models (色指定) for The Fall of the Golden Crown. Each cel colour is specified once in golden daylight
// (f fill, s hard shadow, h hard highlight, l coloured line); every other lighting set multiplies lit / shade / line
// separately, the way a colour-model sheet is derived per time of day. Two colours are protected: no set touches them.
import { hex } from './cel.js';

// The protected accents (STYLE.md §3): the captain's lantern, and the corruption.
export const AMBER = { core: '#fff3c8', f: '#ffc04a', glow: '#ff9a2a', deep: '#c8641a' };
export const CRIMSON = { core: '#ff8a8a', f: '#e8203c', glow: '#ff2e48', deep: '#8a0f22' };

export const BASE = {
  // the Royal Order: ivory plate, gold trim, sky-blue cloth (the game's Aurelheim livery)
  plate: { f: '#eceef1', s: '#a3adc2', h: '#ffffff', l: '#3e4a68' },
  steel: { f: '#b4bccb', s: '#717d96', h: '#eef2fa', l: '#29334c' },
  visor: { f: '#2a2f45', s: '#171a2a', h: '#4c5472', l: '#0d0f1a' },
  gold: { f: '#e9b949', s: '#a5732a', h: '#fff1b5', l: '#5a3a10' },
  sky: { f: '#5aa6e4', s: '#3a70b6', h: '#a9dbff', l: '#1c3a66' },
  skyDeep: { f: '#3b78bd', s: '#284f8c', h: '#7fb4ea', l: '#13274c' },
  cloth: { f: '#f6f3ea', s: '#c6c2d0', h: '#ffffff', l: '#545070' },   // plumes, smocks, banners' white
  leather: { f: '#7a5236', s: '#4f321f', h: '#a8764f', l: '#2a180c' },
  brass: { f: '#c99b3e', s: '#87601f', h: '#f5d78c', l: '#3e2a0a' },     // the lantern's frame
  // King Aldric the Radiant: white hair and beard, ivory robes over gold plate, a tall gold crown
  skinOld: { f: '#f0d0ba', s: '#c4977f', h: '#fff1e5', l: '#6a3a30' },
  hairWhite: { f: '#f3f0ea', s: '#bdb5c9', h: '#ffffff', l: '#665d7e' },
  robe: { f: '#f5eedb', s: '#cdbe9c', h: '#fffaf0', l: '#6a5a3a' },
  eyeOld: { f: '#6a7a9a', s: '#3a4560', h: '#c8d4ea', l: '#1a1f30' },   // grey-blue; tinted crimson by the shot
  // a child of Aurelheim (seen from behind)
  smock: { f: '#e9d8b2', s: '#b99d74', h: '#fbf1d8', l: '#5a4630' },
  hairChild: { f: '#c47f3c', s: '#8c5126', h: '#efb36e', l: '#4a2410' },
  skinChild: { f: '#ffd9c2', s: '#e0a48f', h: '#fff1e6', l: '#6a3a2e' },
  // the wanderer, waking (a dark cloak that fits any look the player chose)
  cloak: { f: '#2c2f44', s: '#191b2a', h: '#4b5070', l: '#0b0c15' },
  // stone and wood for props drawn as cels
  stone: { f: '#e8e2d4', s: '#b3a993', h: '#fffaf0', l: '#5c5442' },
  wood: { f: '#8a5a34', s: '#5c3a20', h: '#b8865a', l: '#2c1a0c' },
};

const mul = (c, m) => { const v = hex(c); return '#' + v.map((x, i) => Math.max(0, Math.min(255, Math.round(x * m[i])))
  .toString(16).padStart(2, '0')).join(''); };

// Lighting sets: f and h × lit, s × shade, l × line.
export const LIGHTS = {
  noon: { lit: [1, 1, 1], shade: [1, 1, 1], line: [1, 1, 1] },
  golden: { lit: [1.04, .96, .84], shade: [.92, .76, .84], line: [1, .84, .8] },      // dawn and morning
  dusk: { lit: [1.0, .76, .62], shade: [.6, .45, .68], line: [.78, .52, .68] },       // the waning
  torch: { lit: [.98, .66, .5], shade: [.34, .24, .44], line: [.5, .28, .48] },        // night by torches
  moon: { lit: [.6, .68, .92], shade: [.28, .3, .54], line: [.5, .5, .82] },          // Feilheim's moonlight
  sil: { lit: [.16, .13, .24], shade: [.1, .08, .18], line: [.25, .18, .4] },          // silhouettes
  backGold: { lit: [.5, .4, .44], shade: [.3, .23, .33], line: [.4, .28, .38] },      // backlit by the sun
  backCrimson: { lit: [.32, .18, .28], shade: [.18, .09, .18], line: [.34, .14, .3] }, // backlit by the crimson sky
};
export function palette(name) {
  const L = LIGHTS[name], out = {};
  for (const [k, v] of Object.entries(BASE)) {
    out[k] = {};
    for (const [kk, c] of Object.entries(v)) out[k][kk] = mul(c, kk === 's' ? L.shade : kk === 'l' ? L.line : L.lit);
  }
  out.name = name;
  return out;
}
export const PAL = Object.fromEntries(Object.keys(LIGHTS).map(n => [n, palette(n)]));
// Skin keeps its own colour in every set (multiplying turns faces pink or grey): specified by hand.
Object.assign(PAL.dusk.skinOld, { f: '#e8b9a0', s: '#9c7286', h: '#f8dcc8' });
Object.assign(PAL.torch.skinOld, { f: '#e6ad8e', s: '#7a5470', h: '#f6d0b0' });
Object.assign(PAL.moon.skinOld, { f: '#b9b3c8', s: '#6c6890', h: '#dcd8ea' });

// Rim lights per set (2–4 px offsets in 1080p units)
export const RIM = {
  golden: '#fff0b8', noon: '#ffffff', dusk: '#ffb07a', torch: '#ff9a5a', moon: '#c8d8ff',
  backGold: '#ffe7a0', backCrimson: CRIMSON.glow, sil: '#8a7ab0',
};

// Painted-plate colour keys (skies, fog, ground) per age and hour, for backgrounds
export const SKY = {
  dawn: ['#2a3f7a', '#6d6fb0', '#e48f8f', '#f6c47c', '#fff0c0'],          // zenith → horizon
  morning: ['#3c78c8', '#6fa8e4', '#a9d4f2', '#e8f2f4'],
  dusk: ['#2a2350', '#5a3a6e', '#b2506a', '#e8875a', '#f8c070'],
  crimsonDusk: ['#1a0c22', '#43122e', '#8a1830', '#d0342c', '#f08a3c'],
  torchNight: ['#0e0a1c', '#22132e', '#3a1832', '#5a1e30'],
  moon: ['#070a18', '#101a36', '#243058', '#3e4a74', '#6a6e96'],
};
