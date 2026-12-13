// ?test=aldric — model sheet for King Aldric the Radiant and the child of Aurelheim (kit/aldric.js, kit/child.js).
// &view=sheet (default) | bustG (golden, benevolent) | bustD (dusk, cold, shadowBand .6, crimson .4) | busts |
//        face (golden, close-up at s 1.7) | faceD (dusk close-up; &sb= shadowBand, &cr= crimson) |
//        eye0 | eye1 (the eye in golden, glint 0 / 1) | throne | child
import { W, H, TAU, vgrad, airbrush, rgba, mix } from '../cel.js';
import { PAL, RIM, SKY } from '../pal.js';
import { aldricBust, aldricEye, aldricThrone } from '../kit/aldric.js';
import { child } from '../kit/child.js';
import { q12 } from '../story.js';

const VIEW = new URLSearchParams(location.search).get('view') || 'sheet';

// painted stand-ins for a plate: a sky gradient with the sun's glow on the emissive canvas
function goldenSky(g, e, x, y, w, h, sun) {
  vgrad(g, x, y, w, h, [[0, '#4a86c8'], [.45, '#9cc4e4'], [.8, '#f4dca8'], [1, '#f6c47c']]);
  if (sun) { airbrush(g, sun[0], sun[1], 360, 300, '#fff0c0', .75); airbrush(e, sun[0], sun[1], 300, 260, '#ffe0a0', .7); }
}
function duskSky(g, e, x, y, w, h, sun) {
  vgrad(g, x, y, w, h, [[0, SKY.dusk[0]], [.35, SKY.dusk[1]], [.65, SKY.dusk[2]], [.88, SKY.dusk[3]], [1, SKY.dusk[4]]]);
  if (sun) { airbrush(g, sun[0], sun[1], 300, 200, '#ffb070', .5); airbrush(e, sun[0], sun[1], 240, 160, '#ff9a50', .5); }
}
function label(g, text, x, y) {
  g.save(); g.font = '600 26px "Alegreya Sans"'; g.fillStyle = 'rgba(20,14,30,.7)'; g.textAlign = 'left';
  const w = g.measureText(text).width; g.fillRect(x - 8, y - 24, w + 16, 34); g.fillStyle = '#f4ead2'; g.fillText(text, x, y); g.restore();
}
function clip(g, e, x, y, w, h, fn) {
  for (const c of [g, e]) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); }
  fn(); g.restore(); e.restore();
}

export default function (g, e, t) {
  const wind = q12(t);
  const Q = new URLSearchParams(location.search), num = (k, d) => Q.get(k) != null ? +Q.get(k) : d;
  if (VIEW === 'face') {
    goldenSky(g, e, 0, 0, W, H, [300, 140]);
    aldricBust(g, e, PAL.golden, { x: 880, y: 760, s: 1.7, expr: 'benevolent', wind, rim: { c: RIM.golden, d: [3, 2] } });
    return;
  }
  if (VIEW === 'faceD') {
    duskSky(g, e, 0, 0, W, H, [300, 300]);
    aldricBust(g, e, PAL.dusk, { x: 880, y: 760, s: 1.7, expr: 'cold', shadowBand: num('sb', .6), crimson: num('cr', .4), wind, rim: { c: RIM.dusk, d: [3, 1] } });
    return;
  }
  if (VIEW === 'bustG') {
    goldenSky(g, e, 0, 0, W, H, [560, 300]);
    aldricBust(g, e, PAL.golden, { x: 900, y: 660, s: .8, expr: 'benevolent', wind, rim: { c: RIM.golden, d: [3, 2] } });
    return;
  }
  if (VIEW === 'bustD') {
    duskSky(g, e, 0, 0, W, H, [520, 520]);
    aldricBust(g, e, PAL.dusk, { x: 900, y: 660, s: .8, expr: 'cold', shadowBand: .6, crimson: .4, wind, rim: { c: RIM.dusk, d: [3, 1] } });
    return;
  }
  if (VIEW === 'busts') {
    clip(g, e, 0, 0, W / 2, H, () => { goldenSky(g, e, 0, 0, W / 2, H, [300, 300]); aldricBust(g, e, PAL.golden, { x: 450, y: 600, s: .56, expr: 'benevolent', wind, rim: { c: RIM.golden, d: [3, 2] } }); });
    clip(g, e, W / 2, 0, W / 2, H, () => { duskSky(g, e, W / 2, 0, W / 2, H, [W / 2 + 260, 520]); aldricBust(g, e, PAL.dusk, { x: W / 2 + 450, y: 600, s: .56, expr: 'cold', shadowBand: .6, crimson: .4, wind, rim: { c: RIM.dusk, d: [3, 1] } }); });
    return;
  }
  if (VIEW === 'eye0' || VIEW === 'eye1') {
    aldricEye(g, e, PAL.golden, { glint: VIEW === 'eye1' ? 1 : 0, crimson: VIEW === 'eye1' ? .55 : .15, wind });
    return;
  }
  if (VIEW === 'throne') {
    goldenSky(g, e, 0, 0, W, H, [960, 200]);
    g.fillStyle = '#c8b894'; g.fillRect(0, 760, W, H - 760);
    for (const [x, s] of [[420, 1], [1300, 2.2]]) {
      const fy = 740, y = fy - 105 * s;   // the seat at 105 units above the floor
      g.fillStyle = 'rgba(120,80,30,.6)'; g.fillRect(x - 75 * s, y, 150 * s, 105 * s); g.fillRect(x - 85 * s, y - 230 * s, 170 * s, 230 * s);
      aldricThrone(g, e, PAL.backGold, { x, y, s, hand: s > 1.5 ? num('hand', 1) : 0, wind, rim: { c: RIM.backGold, d: [0, 2] } });
    }
    return;
  }
  if (VIEW === 'child') {
    goldenSky(g, e, 0, 0, W, H, [1500, 260]);
    g.fillStyle = '#9ab86a'; g.fillRect(0, 900, W, H - 900);
    child(g, e, PAL.golden, { x: 520, y: 900, s: 1, wind, reach: 0, rim: { c: RIM.golden, d: [-3, 2] } });
    child(g, e, PAL.golden, { x: 1200, y: 1060, s: 2.2, wind, reach: 1, rim: { c: RIM.golden, d: [-3, 2] } });
    return;
  }
  // the sheet
  clip(g, e, 0, 0, 640, 620, () => { goldenSky(g, e, 0, 0, 640, 620, [200, 200]); aldricBust(g, e, PAL.golden, { x: 330, y: 380, s: .42, expr: 'benevolent', wind, rim: { c: RIM.golden, d: [3, 2] } }); });
  clip(g, e, 640, 0, 640, 620, () => { duskSky(g, e, 640, 0, 640, 620, [800, 420]); aldricBust(g, e, PAL.dusk, { x: 970, y: 380, s: .42, expr: 'cold', shadowBand: .6, crimson: .4, wind, rim: { c: RIM.dusk, d: [3, 1] } }); });
  clip(g, e, 1280, 0, 640, 310, () => aldricEye(g, e, PAL.golden, { x: 1600, y: 150, s: .3, glint: 0, wind }));
  clip(g, e, 1280, 310, 640, 310, () => aldricEye(g, e, PAL.golden, { x: 1600, y: 460, s: .3, glint: 1, crimson: .55, wind }));
  clip(g, e, 0, 620, 960, 460, () => { goldenSky(g, e, 0, 620, 960, 460, [480, 700]); g.fillStyle = '#c8b894'; g.fillRect(0, 1000, 960, 80);
    aldricThrone(g, e, PAL.backGold, { x: 480, y: 1000 - 105, s: 1, hand: 1, wind, rim: { c: RIM.backGold, d: [0, 2] } }); });
  clip(g, e, 960, 620, 960, 460, () => { goldenSky(g, e, 960, 620, 960, 460, [1700, 700]); g.fillStyle = '#9ab86a'; g.fillRect(960, 1040, 960, 40);
    child(g, e, PAL.golden, { x: 1440, y: 1050, s: 1.15, wind, reach: 1, rim: { c: RIM.golden, d: [-3, 2] } }); });
  label(g, 'Aldric · golden · benevolent', 20, 40); label(g, 'dusk · cold · shadowBand .6 · crimson .4', 660, 40);
  label(g, 'eye · glint 0', 1300, 40); label(g, 'eye · glint 1', 1300, 350); label(g, 'on the throne · hand 1', 20, 660); label(g, 'a child of Aurelheim', 980, 660);
}
