// The Fall of the Golden Crown — the timeline: every shot, line, title, fade and sound cue, in seconds.
// The single source of truth: main.js draws from it, window.EV hands its cues to the mixer, hud.js times captions from it.
// A 60 bpm grid with beats on x.6 s carries the cuts from 1.6 s to the fall; after it the film is in free time.

export const DUR = 94.6;

// Limited animation: cycles on twos (12 fps), performance on threes (8 fps); camera and light on ones.
export const q12 = t => Math.floor(t * 12 + 1e-6) / 12;
export const q8 = t => Math.floor(t * 8 + 1e-6) / 8;
export const f12 = t => Math.floor(t * 12 + 1e-6);
export const f8 = t => Math.floor(t * 8 + 1e-6);

// [start, end, tableau]
export const SHOTS = [
  [0.0, 1.6, 'black'],
  [1.6, 8.6, 'dawn'],        // T02 The Golden Dawn: multiplane crane down onto Aurelheim
  [8.6, 11.6, 'gate'],       // T03 Aurelheim: the gate under great banners; title
  [11.6, 17.6, 'order'],     // T04 The Royal Order: lateral track, a light band along the armour
  [17.6, 23.6, 'oath'],      // T05 The Oath: the captain kneels to a child
  [23.6, 28.6, 'king'],      // T06 The Radiant King: the open court, the throne far away
  [28.6, 33.6, 'shadow'],    // T07 The Shadow: Aldric's bust, the light dims; the eye
  [33.6, 38.6, 'shutters'],  // T08 Shutters at Dusk
  [38.6, 43.6, 'march'],     // T09 The March
  [43.6, 46.6, 'brothers'],  // T10 Brother Against Brother
  [46.6, 52.6, 'stood'],     // T11 The One Who Stood
  [52.6, 58.6, 'sword'],     // T12 The Raised Sword
  [58.6, 65.6, 'fall'],      // T13 The Fall, in fragments
  [65.6, 68.6, 'followed'],  // T14 The Kingdom Followed
  [68.6, 72.6, 'ruins'],     // T15 Match cuts: banner, throne
  [72.6, 81.6, 'ages'],      // T16 The Age Falls (signature)
  [81.6, 94.6, 'awaken'],    // T17 The Awakening
];

// Moments inside the tableaux (shots read these, the mixer reads the matching events)
export const T = {
  slit: 1.6,          // the gold line opens on the horizon
  title1: 9.0,        // AURELHEIM glows in
  title1Out: 11.35,
  bandSweep: 14.9,    // the light band starts at the far end of the rank and runs toward the camera, ending on the
                      // captain (his helm's kira about 16.5-16.6, on the horn's G4 and 'Royal Order')
  handOpen: 21.6,     // the captain's gauntlet opens for the blossom (3 drawings)
  eyeCut: 32.1,       // cut to the extreme close-up of Aldric's eye
  glint: 32.4,        // the crimson glint flares
  shutters: [34.4, 35.5, 36.6], // three shutters close
  candle: 37.4,       // a candle in a window goes out
  draw1: 44.4,        // brother draws on brother
  silence: 46.6,      // true near-silence begins (wind only)
  heart1: 48.6,       // one heartbeat: the first sound after the silence
  rise: 49.6,         // the kneeling knights rise and turn (2 drawings)
  draw2: 53.0,        // the captain draws the sword (3 drawings)
  clash1: 57.8, clash2: 58.25,
  fragB: 59.8,        // crimson visor glints
  fragC: 60.8,        // the sword breaks (impact frame)
  fragD: 61.6,        // the captain falls (freeze-frame painting)
  climax: 62.2,       // the score's climax, after line 12 ends
  fragE: 64.6,        // the lantern rolls away, still lit
  hardSilence: 65.6,  // true zero
  windowsOut: 66.6,   // the palace windows go out one by one
  black2: 68.3,
  banner0: 68.6, bannerTorn: 69.0, throne0: 70.6, throneBroken: 70.9,
  agesSun: 73.0,      // the sun starts down; colour model runs golden → dusk → night
  agesSink: 75.0,     // the earth closes over the city
  agesRise: 77.6,     // Feilheim's silhouette stands under the moon (O.L.)
  heart2: 86.6, heart3: 87.2,
  handMove: 87.2,     // the wanderer's gauntlet closes in the grass (3 drawings)
  ember: 88.2,        // the lantern's ember rises
  title2: 90.4,       // FEILHEIM / The Forgotten Oath
  title2Out: 93.0,
  fadeOut: 93.6,      // to the game's black, #050609 (eased in) ...
  black3: 94.2,       // ... reached here and held to the end (0.4 s), so the game fades in from its own black
};

// Narration: start times (s). The lines and their measured lengths are in voice/lines.json and out/voice/dur.json.
export const VO = [
  { id: 'l01', t: 2.4 }, { id: 'l02', t: 9.4 }, { id: 'l03', t: 12.4 }, { id: 'l04', t: 17.8 },
  { id: 'l05', t: 23.8 }, { id: 'l06', t: 28.8 }, { id: 'l07', t: 33.8 }, { id: 'l08', t: 38.8 },
  { id: 'l09', t: 43.8 }, { id: 'l10', t: 49.0 }, { id: 'l11', t: 52.8 }, { id: 'l12', t: 58.8 },
  { id: 'l13', t: 63.6 }, { id: 'l14', t: 66.4 }, { id: 'l15', t: 69.4 }, { id: 'l16', t: 74.0 },
  { id: 'l17', t: 79.6 }, { id: 'l18', t: 82.2 }, { id: 'l19', t: 88.0 },
];

// Score sections (the mixer and score.py read these as cues)
export const CUES = [
  { id: 'A_dawn', t: 1.6 }, { id: 'B_order', t: 11.6 }, { id: 'C_crown', t: 23.6 }, { id: 'C_bend', t: 31.6 },
  { id: 'D_waning', t: 33.6 }, { id: 'E_silence', t: 46.6 }, { id: 'F_rebellion', t: 49.0 },
  { id: 'G_fall', t: 58.6 }, { id: 'G_climax', t: 62.2 }, { id: 'G_cut', t: 65.6 }, { id: 'H_ages', t: 68.6 },
  { id: 'I_awaken', t: 81.6 }, { id: 'I_title', t: 90.4 }, { id: 'end', t: 94.6 },
];

export function shotAt(t) {
  for (const s of SHOTS) if (t >= s[0] && t < s[1]) return s;
  return SHOTS[SHOTS.length - 1];
}
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
export const easeOut = u => 1 - Math.pow(1 - u, 3);
export const easeIn = u => u * u * u;
export const smooth = u => u * u * (3 - 2 * u);
