// T06 The Radiant King (23.6–28.6): the open throne court of Aurelheim in its 'day' state, in one-point perspective down
// the sky-blue carpet, painted by court.js's own drawCourt() (the same court, throne and braziers T15 returns to: its
// banner and throne match cuts compare a place the audience has seen). The sun stands low behind the throne
// (court.js SUN_DIR), so everything is backlit: ivory colonnades in violet shade with gold rims, god rays, dust in
// the light. Courtiers kneel along the carpet, seen from behind (this file's figures): backlit cels in three
// silhouettes (kneeling upright; bowed low with the hands on the floor; an elder in a hooded mantle), the near rows in
// the violet shade with a warm rim on heads and shoulders and long hard shadows thrown toward us, the far rows in the
// court's pastel crowd colours. Far away on the high dais King Aldric sits on the golden throne, a dark gold
// silhouette with a bright rim, and raises his hand in blessing (the one action: 3 drawings on threes at BLESS, on
// "beloved by his people"): light carries the small gesture, a white-gold star at his palm and a brief pulse of the
// throne's aureole. Move: a slow push along the carpet (lerpCam(CAMS.king, CAMS.kingEnd, ease(u))).
// Cycles: brazier flames and banners on twos (court.js), hair and mantle on twos, dust and rays on ones.
import { W, H, TAU, canvas, path, rgba, mix, hash, cel, airbrush } from '../cel.js';
import { PAL, RIM } from '../pal.js';
import { ease, clamp, q12, seg } from '../story.js';
import { asset } from '../assets.js';
import { CAMS, lerpCam, courtCam, throneSeat, drawCourt, preloadCourt } from '../kit/court.js';
import { aldricThrone } from '../kit/aldric.js';

export const BLESS = 26.4;               // the hand rises (3 drawings on threes), on "beloved by his people"
const camAt = u => courtCam(lerpCam(CAMS.king, CAMS.kingEnd, ease(clamp(u))));
const P3 = (cam, X, Y, Z) => { const k = cam.F / Math.max(.05, Z - cam.z); return [W / 2 + (X - cam.x) * k, cam.hy - (Y - cam.y) * k, k]; };
function fill3(g, cam, pts, col) { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P3(cam, p[0], p[1], p[2]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fillStyle = col; g.fill(); }

// ———————————————— the courtiers: backlit cels kneeling side-on to the carpet, painted once per (body, colours, row) ————————————————
// Local metres: x forward (the way the figure faces), y up, the floor at y = 0, the hips over x = 0. Drawn for a
// left-hand courtier, who kneels side-on to the carpet and faces it (screen right); the right-hand ones are mirrored.
// The low sun stands ahead of them up the carpet, so we see them against the light: the side toward us in the violet
// shade, a warm rim on every edge that faces the throne (the profile of a face, a hand, the tops of heads and backs),
// long hard shadows thrown toward us. Three silhouettes that read at a glance: kneeling upright, a hand on the chest,
// the cape thrown back off the near shoulder (its opening and trim behind the arm, the wide sleeve hanging); bowed low,
// the back curved, the head down in front of the shoulders, the hands flat on the floor; an elder in a hooded mantle,
// stooped over a staff. The far rows keep the court's pastel crowd colours; the near ones sink into the violet shade.
const CD = 200;                                           // sprite px per metre
const BX = { x0: -.56, x1: .74, y0: -.03, y1: 1.36 };     // the metres a sprite covers
const VARIANTS = [   // robe, mantle, sash, hair, headwear
  { robe: '#f2b8c6', mantle: '#fbf0e2', sash: '#e8c070', hair: '#7a4a32', head: 'braid' },
  { robe: '#c3b4ec', mantle: '#f6f2fa', sash: '#eaa8c0', hair: '#f6f2fa', head: 'veil' },
  { robe: '#a9dcc4', mantle: '#f2e6c2', sash: '#d9a850', hair: '#3a3044', head: 'cap', cap: '#6aaee6' },
  { robe: '#b2d2f2', mantle: '#f6c2cc', sash: '#fff2d4', hair: '#e6c48a', head: 'bun' },
  { robe: '#f8cdae', mantle: '#d4c6f0', sash: '#a8c8e8', hair: '#5a3a2a', head: 'short' },
  { robe: '#efe5c8', mantle: '#8cbae4', sash: '#e9b949', hair: '#d6d2de', head: 'bun' },
  { robe: '#e8c4ee', mantle: '#fff4e0', sash: '#b8a0e0', hair: '#c88a4a', head: 'braid' },
];
const ELDER = ['#7d8fb8', '#a8927a', '#e3d7bd', '#8a7aa6'];   // the elders' hooded mantles
// colour model: near rows deep in the backlight's violet shade, far rows lighter (the pastel crowd)
const SHADE = '#5a4a7a', DEEP = '#382c5a', LINE = '#22163a', RIMC = '#fff1c4';
const back3 = (col, near, k = 0) => ({ f: mix(col, SHADE, (near ? .56 : .3) - k), s: mix(col, DEEP, near ? .74 : .52), l: mix(col, LINE, near ? .72 : .6) });
// the light: ahead of them and a little up (screen right and up for a left-hand courtier): the hard shadow crescent on
// the edges away from it, the rim on the edges toward it (sprite px; a finer rim on small shapes)
const SO = [3.5, -4], RIMD = [-3.4, 4], RIMS = [-2.2, 2.6], LW = 2;
const rot = (pts, cx, cy, a) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y, k]) => k ? [cx + x * c - y * s, cy + x * s + y * c, 1] : [cx + x * c - y * s, cy + x * s + y * c]); };
// the head in profile (the skull's centre at 0, 0, facing +x), its hair and headwear, the ear
const HEAD = [[-.088, -.02], [-.09, .035], [-.062, .085], [-.005, .106], [.052, .09], [.085, .055], [.095, .025], [.098, .008, 1], [.118, -.018, 1], [.1, -.03], [.104, -.048], [.094, -.068], [.078, -.083, 1], [.04, -.088], [.012, -.075], [-.04, -.07]];
const HAIR = [[.074, .074], [.03, .108], [-.03, .114], [-.082, .084], [-.102, .022], [-.094, -.042], [-.064, -.08, 1], [-.034, -.044], [-.014, -.004], [.018, .03], [.05, .05], [.086, .058, 1]];
const EAR = [[-.014, .016], [.006, .02], [.014, -.004], [.004, -.032], [-.014, -.026]];
const VEIL = [[.08, .07], [.035, .116], [-.035, .124], [-.098, .088], [-.118, .0], [-.13, -.12], [-.17, -.24, 1], [-.06, -.2], [-.02, -.13], [.0, -.04], [.03, .03], [.07, .05, 1]];
const CAP = [[.08, .066], [.06, .112], [-.005, .138], [-.07, .118], [-.098, .062, 1], [-.02, .078], [.04, .074, 1]];
// kneeling upright, sitting back on the heels: the robe (the seat, the back, the chest, the lap, the knee)
const UP_BODY = [[-.29, 0, 1], [-.305, .03], [-.27, .1], [-.225, .2], [-.195, .3], [-.17, .38], [-.155, .47], [-.14, .57], [-.11, .65], [-.06, .7], [.035, .705],
  [.085, .65], [.105, .58], [.1, .49], [.085, .42], [.12, .355], [.22, .3], [.31, .245], [.375, .19], [.405, .11], [.395, 0, 1]];
// the cape thrown back off the near shoulder: the collar, down the back, its opening running down behind the arm
const UP_CAPE = [[.05, .712], [.0, .742], [-.075, .735], [-.135, .69], [-.185, .6], [-.225, .49], [-.25, .38, 1], [-.17, .36], [-.1, .375, 1], [-.075, .47], [-.05, .58], [-.01, .66]];
const UP_CAPE_EDGE = [[-.01, .66], [-.05, .58], [-.075, .47], [-.1, .375], [-.17, .36], [-.25, .38]];
const UP_ARM = [[-.05, .675], [.035, .675], [.04, .6], [.022, .5], [.002, .45, 1], [-.068, .455], [-.074, .53], [-.064, .61]];   // the upper arm, a full sleeve
const UP_SLEEVE = [[-.074, .5], [-.02, .505], [.03, .54], [.078, .578, 1], [.088, .545], [.072, .515, 1], [.036, .472], [.014, .41], [-.024, .365, 1], [-.058, .405], [-.08, .45]];
const UP_HAND = [[.072, .555], [.086, .588], [.101, .612, 1], [.114, .6], [.111, .568], [.095, .54]];
const UP_SOLE = [[-.335, .004, 1], [-.215, .004, 1], [-.205, .03], [-.24, .052], [-.32, .036]];   // the near foot, the sole up, behind the seat
// bowed low: the seat over the heels, the back curving over to the shoulders, the chest down over the thighs, the knees
const BOW_BODY = [[-.31, 0, 1], [-.33, .035], [-.3, .12], [-.25, .23], [-.205, .31], [-.12, .39], [-.01, .435], [.1, .442], [.19, .418], [.26, .378], [.305, .33],
  [.296, .27], [.25, .21], [.18, .175], [.285, .13], [.335, .07], [.32, 0, 1]];
const BOW_CAPE = [[.27, .375], [.2, .44], [.08, .47], [-.04, .462], [-.15, .418], [-.245, .33], [-.31, .21, 1], [-.2, .21], [-.07, .265], [.07, .3], [.19, .325, 1]];
const BOW_CAPE_EDGE = [[.19, .325], [.07, .3], [-.07, .265], [-.2, .21], [-.31, .21]];
const BOW_ARM = [[.17, .395], [.255, .39], [.31, .31], [.355, .18], [.392, .085], [.46, .052], [.535, .042, 1], [.54, .002, 1], [.32, .002, 1], [.284, .06], [.238, .19], [.18, .3]];
const BOW_HAND = [[.515, .004, 1], [.612, .004, 1], [.618, .02], [.575, .038], [.515, .036]];
const BOW_SOLE = [[-.35, .004, 1], [-.235, .004, 1], [-.225, .03], [-.26, .05], [-.335, .034]];
// the elder: a long hooded mantle to the floor over a stooped back; the hood falling back to a peak, its opening dark
const ELD_BODY = [[-.36, 0, 1], [-.385, .05], [-.33, .18], [-.28, .33], [-.235, .47], [-.18, .59], [-.11, .68], [-.05, .73], [.06, .71], [.11, .66], [.12, .56], [.13, .44],
  [.18, .33], [.3, .24], [.4, .17], [.445, .09], [.43, 0, 1]];
const ELD_HOOD = [[-.1, .655], [-.118, .745], [-.088, .835], [-.035, .9], [.0, .93, 1], [.05, .905], [.106, .862], [.146, .8], [.158, .748, 1], [.122, .7], [.07, .675], [.0, .66]];
const ELD_FACE = [[.082, .848], [.134, .792], [.142, .748], [.112, .708], [.072, .722], [.06, .792]];
const ELD_ARM = [[-.03, .665], [.06, .668], [.15, .628], [.262, .604, 1], [.272, .552, 1], [.19, .505], [.122, .425], [.062, .378, 1], [.0, .44], [-.042, .552]];
const ELD_HAND = [[.255, .556], [.256, .61], [.29, .622, 1], [.31, .6], [.304, .55, 1], [.275, .54]];
// an elder without a staff: the near hand folded to the chest inside the wide sleeve
const ELD_ARM2 = [[-.03, .665], [.06, .668], [.11, .63], [.15, .6, 1], [.152, .55, 1], [.11, .5], [.07, .41], [.03, .372, 1], [-.02, .44], [-.045, .552]];
const ELD_HAND2 = [[.142, .556], [.146, .604], [.17, .618, 1], [.184, .598], [.178, .552, 1], [.158, .54]];

export function courtierSprite(body, vi, near, bow) {
  return asset(`king:ct:${body}:${vi}:${near ? 1 : 0}:${bow ? 1 : 0}`, () => {
    const V = VARIANTS[vi], ax = -BX.x0 * CD, ay = BX.y1 * CD, w = Math.ceil((BX.x1 - BX.x0) * CD), h = Math.ceil((BX.y1 - BX.y0) * CD), [c, g] = canvas(w, h);
    const p = pts => pts.map(([x, y, s]) => s ? [ax + x * CD, ay - y * CD, 1] : [ax + x * CD, ay - y * CD]);
    const R = back3(V.robe, near), M = back3(body === 'elder' ? ELDER[vi % ELDER.length] : V.mantle, near), Hr = back3(V.hair, near);
    const Sk = back3('#e2b092', near, .08), Ft = back3('#d0aa90', near, .1), Tr = back3('#f4d690', near, .14), Sh = back3(V.sash, near);
    const st = (M_, x = {}) => ({ f: M_.f, s: M_.s, so: SO, l: M_.l, lw: LW, rim: { c: RIMC, d: RIMD }, ...x });
    const small = M_ => st(M_, { so: [2, -2.4], lw: 1.5, rim: { c: RIMC, d: RIMS } });
    const fold = (M_, pts) => { g.fillStyle = M_.s; g.fill(path(p(pts))); };
    const trim = pts => { g.strokeStyle = Tr.f; g.lineWidth = 3.2; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(path(p(pts), false)); };
    const headAt = (cx, cy, a) => {   // the head in profile, its hair or veil, the ear; returns the head's outline (metres)
      const hp = rot(HEAD, cx, cy, a);
      cel(g, p(hp), small(Sk));
      if (V.head === 'veil') { cel(g, p(rot(VEIL, cx, cy, a)), st(M)); return hp; }
      cel(g, p(rot(HAIR, cx, cy, a)), st(Hr, { lw: 1.7 }));
      cel(g, p(rot(EAR, cx, cy, a)), { f: Sk.f, s: Sk.s, so: [1.4, -1.4], l: Sk.l, lw: 1.2 });
      if (V.head === 'bun') { const [bx, by] = rot([[-.104, .07]], cx, cy, a)[0], P = new Path2D(); P.arc(ax + bx * CD, ay - by * CD, .042 * CD, 0, TAU); cel(g, P, st(Hr, { lw: 1.6 })); }
      if (V.head === 'cap') cel(g, p(rot(CAP, cx, cy, a)), st(back3(V.cap, near), { lw: 1.7 }));
      return hp;
    };
    if (body === 'upright') {
      const B = cel(g, p(UP_BODY), st(R));
      g.save(); g.clip(B);
      fold(R, [[.33, .2], [.352, .02, 1], [.378, .02, 1], [.372, .15]]);                   // a fold falling from the knee
      fold(R, [[-.19, .3], [-.28, .06], [-.21, .02, 1], [-.12, .2]]);                      // the seat
      fold(R, [[.11, .35], [.3, .25], [.19, .27], [.07, .33]]);                            // the crease of the lap
      g.fillStyle = Sh.f; g.fill(path(p([[-.175, .405, 1], [.09, .43, 1], [.088, .392, 1], [-.17, .36, 1]])));   // the sash round the waist
      g.restore();
      cel(g, p(UP_SOLE), small(Ft));
      if (bow) {   // a small sash bow at the back of the waist (one in four)
        cel(g, p([[-.17, .385], [-.235, .425], [-.245, .37], [-.17, .372], [-.22, .32], [-.17, .335]]), small(Sh));
      }
      const hp = headAt(.02, .8, -.2);
      const cp = cel(g, p(UP_CAPE), st(M));
      g.save(); g.clip(cp); fold(M, [[-.12, .67], [-.205, .39, 1], [-.16, .375, 1], [-.1, .6]]); fold(M, [[-.04, .7], [-.085, .42, 1], [-.06, .4, 1]]); g.restore();
      trim(UP_CAPE_EDGE);
      if (V.head === 'braid') cel(g, p([[-.07, .74], [-.04, .735], [-.06, .62], [-.085, .52], [-.1, .47, 1], [-.115, .52], [-.1, .62]]), st(Hr, { lw: 1.6 }));
      if (V.head === 'veil') cel(g, p(rot(VEIL, .02, .8, -.2)), st(M));   // the veil falls over the cape's collar
      cel(g, p(UP_ARM), st(R));
      const sl = cel(g, p(UP_SLEEVE), st(R));
      g.save(); g.clip(sl); fold(R, [[.03, .54], [-.02, .37, 1], [.016, .41], [.05, .5]]); g.restore();
      cel(g, p(UP_HAND), small(Sk));
      void hp;
    } else if (body === 'bowed') {
      const B = cel(g, p(BOW_BODY), st(R));
      g.save(); g.clip(B);
      fold(R, [[-.2, .31], [-.31, .07], [-.24, .02, 1], [-.13, .22]]);
      fold(R, [[.25, .16], [.27, .02, 1], [.295, .02, 1], [.29, .12]]);
      g.restore();
      cel(g, p(BOW_SOLE), small(Ft));
      headAt(.4, .232, -1.82);   // the head down in front of the shoulders, the face toward the floor
      const cp = cel(g, p(BOW_CAPE), st(M));
      g.save(); g.clip(cp); fold(M, [[.05, .46], [-.02, .27, 1], [.06, .29, 1]]); fold(M, [[-.14, .41], [-.26, .22, 1], [-.2, .215, 1]]); g.restore();
      trim(BOW_CAPE_EDGE);
      const am = cel(g, p(BOW_ARM), st(R));
      g.save(); g.clip(am); fold(R, [[.26, .37], [.3, .05, 1], [.33, .05, 1], [.3, .3]]); g.restore();
      cel(g, p(BOW_HAND), small(Sk));
    } else {
      // the elder: half of them lean on a staff (drawn first: the near hand closes on it in front of the mantle)
      const staff = vi % 2 === 0;
      if (staff) {
        cel(g, p([[.305, .0, 1], [.33, .0, 1], [.29, 1.0, 1], [.27, 1.0, 1]]), st(back3('#8a6a4a', near), { lw: 1.5, rim: { c: RIMC, d: RIMS } }));
        const P = new Path2D(); P.arc(ax + .28 * CD, ay - 1.024 * CD, .032 * CD, 0, TAU); cel(g, P, st(back3('#e8c060', near, .16), { lw: 1.5, rim: { c: RIMC, d: RIMS } }));
      }
      const B = cel(g, p(ELD_BODY), st(M));
      g.save(); g.clip(B);
      fold(M, [[-.1, .66], [-.25, .04, 1], [-.17, .03, 1], [-.04, .5]]); fold(M, [[.11, .5], [.16, .34], [.3, .24], [.4, .02, 1], [.33, .02, 1], [.2, .3]]); fold(M, [[-.24, .45], [-.37, .05, 1], [-.31, .04, 1]]);
      g.fillStyle = back3(V.robe, near).f; g.fill(path(p([[.4, .17], [.445, .09], [.43, 0, 1], [.36, 0, 1], [.4, .1]])));   // the robe's hem showing at the knee
      g.restore();
      cel(g, p([[-.385, .004, 1], [-.27, .004, 1], [-.26, .03], [-.295, .05], [-.37, .034]]), small(Ft));
      const hd = cel(g, p(ELD_HOOD), st(M));
      g.save(); g.clip(hd); fold(M, [[-.09, .66], [-.1, .82], [-.04, .89], [-.05, .78], [-.03, .67]]); g.restore();
      cel(g, p(ELD_FACE), { f: mix(M.s, LINE, .55), l: M.l, lw: 1.4 });   // the face lost in the hood's shadow
      g.fillStyle = rgba(RIMC, .85); g.fill(path(p([[.134, .792], [.142, .748], [.128, .728], [.126, .77]])));   // the light catching the tip of the nose and the beard
      trim([[.0, .66], [.07, .675], [.122, .7], [.158, .748]]);
      const am = cel(g, p(staff ? ELD_ARM : ELD_ARM2), st(M));
      g.save(); g.clip(am); fold(M, staff ? [[.1, .6], [.06, .38, 1], [.11, .43], [.16, .56]] : [[.06, .62], [.03, .38, 1], [.075, .42], [.11, .56]]); g.restore();
      cel(g, p(staff ? ELD_HAND : ELD_HAND2), small(Sk));
    }
    // mips for the far rows, a black silhouette that blocks the glow behind (as court.js's sprites), a haze silhouette
    const lv = [c]; for (let i = 0; i < 2; i++) { const p0 = lv[i], [m, mg] = canvas(Math.ceil(p0.width / 2), Math.ceil(p0.height / 2)); mg.imageSmoothingQuality = 'high'; mg.drawImage(p0, 0, 0, m.width, m.height); lv.push(m); }
    return { lv, occ: tint(lv[2], '#000'), hz: lv.map(m => tint(m, HAZE)), ax, ay, w, h, D: CD };
  });
}
const HAZE = ['#f4dfb8', '#cfdcef'];   // court.js's day haze (bottom, top), its hazeL 150 m
function tint(src, col) {
  const [c, g] = canvas(src.width, src.height); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in';
  if (Array.isArray(col)) { const gr = g.createLinearGradient(0, c.height, 0, 0); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]); g.fillStyle = gr; } else g.fillStyle = col;
  g.fillRect(0, 0, c.width, c.height); return c;
}
// the courtiers' places: two rows a side along the carpet, from Z = 6.6 up to the stairs, so the nearest stay clear of
// the captions' band at the end of the push: [X, Z, body, variant, size, bow]
const PATTERN = ['upright', 'bowed', 'elder', 'upright', 'bowed', 'upright', 'elder', 'bowed', 'upright'];
const PLACES = (() => {
  const out = [];
  const add = (X, Z, body, seed) => out.push([X, Z, body, Math.floor(hash(seed * 5.3 + 11) * VARIANTS.length), .92 + .16 * hash(seed * 2.9 + 7), body === 'upright' && hash(seed * 8.1 + 2) < .3]);
  for (const side of [-1, 1]) {
    const o = side > 0 ? 4 : 0;
    for (let i = 0; i < 8; i++) add(side * (2.25 + (hash(i * 3.1 + side) - .5) * .16), 6.8 + i * 2.35 + (hash(i * 7.7 + side * 3) - .5) * .3, PATTERN[(i + o) % PATTERN.length], i * 3 + side * 17);
    for (let i = 0; i < 8; i++) add(side * (3.55 + (hash(i * 2.3 - side) - .5) * .16), 8.0 + i * 2.35 + (hash(i * 4.1 - side * 5) - .5) * .3, PATTERN[(i + o + 6) % PATTERN.length], i * 5 - side * 29 + 100);
  }
  return out;
})();
const NEARZ = 13;   // rows nearer than this are drawn in the deep backlight model
// each body's footprint across the floor (metres, forward of the hips) and the length of the shadow it throws toward us
const FOOT = { upright: [-.3, .46, 3.2, .06], bowed: [-.34, .6, 1.8, .4], elder: [-.37, .45, 3.4, .1] };

function courtiers(S, cam) {
  const g = S.g;
  const list = PLACES.filter(([, Z]) => Z - cam.z >= 1.5).sort((a, b) => b[1] - a[1]);
  // the long hard shadows thrown toward us by the low sun ahead of them (drawn first, under every figure): as wide as
  // the kneeling figure at its base, narrowing to the head's shadow
  for (const [X, Z, body, , sz] of list) {
    const d = X > 0 ? -1 : 1, [b0, b1, L, hx] = FOOT[body], near = Z < NEARZ;
    fill3(g, cam, [[X + d * b0 * sz, 0, Z + .06], [X + d * b1 * sz, 0, Z + .06], [X + d * (hx + .08) * sz, 0, Z - L * sz], [X + d * (hx - .08) * sz, 0, Z - L * sz]], rgba('#3a2a5a', near ? .32 : .2));
  }
  for (const [X, Z, body, vi, sz, bow] of list) {
    const [x, y, k] = P3(cam, X, 0, Z), sp = courtierSprite(body, vi, Z < NEARZ, bow), flip = X > 0;
    const s = k * sz / sp.D, dw = sp.w * s, dh = sp.h * s, x0 = flip ? x - (sp.w - sp.ax) * s : x - sp.ax * s, y0 = y - sp.ay * s;
    if (x0 > W || x0 + dw < 0 || y0 > H) continue;
    const lv = s < .3 ? 2 : s < .6 ? 1 : 0, hz = clamp((Z - cam.z) / 150 * .95, 0, .6);
    const put = (c, img, a) => { c.save(); c.globalAlpha = a; if (flip) { c.translate(x0 + dw, y0); c.scale(-1, 1); c.drawImage(img, 0, 0, dw, dh); } else c.drawImage(img, x0, y0, dw, dh); c.restore(); };
    put(g, sp.lv[lv], 1); if (hz > .01) put(g, sp.hz[lv], hz); put(S.e, sp.occ, 1);
  }
}

// the blessing: the hand rises in 3 drawings on threes; a white-gold star at the palm (up over 3 frames, down over ~.5 s)
// and a brief pulse of the throne's aureole on the glow
const handAt = t => t < BLESS ? 0 : Math.min(1, (Math.floor((t - BLESS) * 8 + 1e-6) + 1) / 3);
const T_UP = BLESS + 2 / 8;                       // the hand fully raised (the third drawing)
const GLARE = .55;                                // the court's glare (as T15)
const starAt = t => { const u = t - T_UP; return u < 0 ? 0 : u < 3 / 24 ? Math.min(1, (Math.floor(u * 24 + 1e-6) + 1) / 3) : Math.max(0, 1 - (u - 3 / 24) / .5); };
// the star: a crisp white-gold four-point sparkle at the palm, ringed in a thin dark band so it holds against the blaze,
// and its glow on e
function star(g, e, x, y, r, a) {
  const w = Math.max(2, r * .09), arm = (gg, rr, ww, col) => {
    gg.beginPath(); gg.moveTo(x - rr, y); gg.lineTo(x - ww, y - ww); gg.lineTo(x, y - rr * 1.12); gg.lineTo(x + ww, y - ww); gg.lineTo(x + rr, y);
    gg.lineTo(x + ww, y + ww); gg.lineTo(x, y + rr * 1.12); gg.lineTo(x - ww, y + ww); gg.closePath(); gg.fillStyle = col; gg.fill();
  };
  g.save(); g.globalAlpha = a;
  g.beginPath(); g.arc(x, y, r * .42, 0, TAU); g.lineWidth = Math.max(2.2, r * .1); g.strokeStyle = rgba('#5a2e3e', .75); g.stroke();   // the dark ring
  arm(g, r * 1.08, w * 1.5, rgba('#7a4630', .7));                                                                              // a dark keyline under the arms
  arm(g, r, w, '#ffe9a8'); arm(g, r * .62, w * .7, '#fffaf0');
  g.beginPath(); g.arc(x, y, w * 1.4, 0, TAU); g.fillStyle = '#ffffff'; g.fill(); g.restore();
  e.save(); e.globalCompositeOperation = 'lighter'; e.globalAlpha = a; arm(e, r * .9, w * .6, '#fff4d8'); e.restore();
  airbrush(e, x, y, r * .3, r * .3, '#fff2cc', .3 * a);
}
// the value dip: as the hand rises the blaze behind the raised arm and hand sinks to a warm dusk, so the gesture
// silhouettes against it (light carries the gesture, STYLE §5): a darker local halo on the picture and the glow cut
function dip(g, e, x, y, r, a) {
  if (a <= 0) return;
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba('#4e2a40', .82 * a)); gr.addColorStop(.5, rgba('#7a4448', .5 * a)); gr.addColorStop(1, rgba('#c08850', 0));
  g.save(); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  const ge = e.createRadialGradient(x, y, 0, x, y, r * 1.15);
  ge.addColorStop(0, rgba('#000', .9 * a)); ge.addColorStop(.6, rgba('#000', .55 * a)); ge.addColorStop(1, rgba('#000', 0));
  e.save(); e.globalCompositeOperation = 'destination-out'; e.fillStyle = ge; e.fillRect(x - r * 1.2, y - r * 1.2, 2.4 * r, 2.4 * r); e.restore();
}
const dipAt = t => clamp((t - BLESS + .06) / .3) * (1 - .35 * clamp((t - T_UP - .6) / .8));   // in with the hand, easing to 65 % after the star

export default function king(S) {
  const { g, e, t, u } = S, cam = camAt(u);
  const hand = handAt(t), st = starAt(t), dp = dipAt(t);
  let R = null, pk = 1;
  drawCourt(S, cam, { state: 'day', t, glare: GLARE, aisleBraz: { z: [15, 21], s: .8 }, figures: (S2, c) => {
    const seat = throneSeat(c), sc = seat.ppm / 150;   // a little over life size, so he reads (his feet stay behind the platform edge)
    pk = sc / .35;   // 1 at the blessing (the push brings him to sc ≈ .35)
    if (st > 0) {   // the aureole's pulse: +20 % of the court's own aureole glow at the star's peak, behind him
      e.save(); e.globalCompositeOperation = 'lighter'; airbrush(e, seat.x, seat.burstY, 3.4 * seat.ppm, 3.8 * seat.ppm, '#ffc870', .2 * .28 * GLARE * st); e.restore();
    }
    // the dip sits behind him, centred between the raised elbow and the palm (THRONE.blessPalm, aldric.js)
    if (dp > 0) dip(S2.g, S2.e, seat.x - 82 * sc, seat.y - 228 * sc, 150 * sc, dp);
    R = aldricThrone(S2.g, S2.e, PAL.backGold, { x: seat.x, y: seat.y, s: sc, hand, handK: 1 + .9 * hand, wind: q12(t), windAmp: .6, rim: { c: RIM.backGold, d: [0, 2] } });
    courtiers(S2, c);
  } });
  // over the court's rays and dust: the glow cut again at the hand, then the star
  if (R && R.palm && dp > 0) { const ge = e.createRadialGradient(R.palm[0], R.palm[1], 0, R.palm[0], R.palm[1], 34 * pk); ge.addColorStop(0, rgba('#000', .7 * dp)); ge.addColorStop(1, rgba('#000', 0));
    e.save(); e.globalCompositeOperation = 'destination-out'; e.fillStyle = ge; e.fillRect(R.palm[0] - 34 * pk, R.palm[1] - 34 * pk, 68 * pk, 68 * pk); e.restore(); }
  if (st > 0 && R && R.palm) star(g, e, R.palm[0], R.palm[1], (14 + 22 * st) * pk, Math.min(1, 1.25 * st));
  // the finish as T15's look at the same court (ruins.js: glare .55, bloom .45), a touch warmer for the blessing
  return { haloTint: [1, .62, .27], bloom: .5, halo: .2 };
}

// paint the court's day kit and every courtier sprite when the module loads (as awaken.js does), not on the first frame
preloadCourt('day');
for (const [, Z, body, vi, , bow] of PLACES) courtierSprite(body, vi, Z < NEARZ, bow);
// The kit and the sprites alone left the shot's first frame at ~200 ms: the rest is the first use of every plate and
// sprite in a draw (the canvases' first upload and scaling) and of the court's per-frame paint (gradients, rays, dust).
// So the tableau is drawn once at load, off screen, at its first frame and at the blessing.
{ const [, wg] = canvas(W, H), [, we] = canvas(W, H);
  for (const t of [23.6, T_UP + .1]) king({ t, lt: t - 23.6, u: (t - 23.6) / 5, t0: 23.6, t1: 28.6, g: wg, e: we, name: 'king', texts: [] }); }
