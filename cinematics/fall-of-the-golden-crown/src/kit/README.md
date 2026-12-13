# The kit: how this film is drawn

Read first: `../../style/STYLE.md` (the look), `../../TREATMENT.md` (§1 lore guard rails, §5 cast, §6 tableaux,
§7 beat sheet). This file is the contract every drawing module and tableau follows.

## Files

| File | What | Owner |
|---|---|---|
| `../cel.js` | `path`, `cel` (fill + hard shadow + hard highlight + coloured line), `ribbon`, `flutter`, `airbrush`, `vgrad`, `rng`, `hash`, `mix`, `rgba`, `LWK` (line-weight multiplier) | library (do not edit) |
| `../pal.js` | colour models: `PAL.golden / noon / dusk / torch / moon / sil / backGold / backCrimson`, the protected `AMBER` and `CRIMSON`, `RIM`, `SKY` keys | director |
| `../story.js` | the timeline: `SHOTS`, `T` (moments), `VO`, `q12`/`q8`/`f12`/`f8` (stepping), `seg`, `ease…` | director |
| `../layer.js` | `celLayer(S, fn)`: draw cels on an offscreen layer and stamp their silhouette into the glow canvas | library |
| `../fx.js` | `flare`, `lamp`, `speedLines`, `particles` (petal, ember, ash, dust, leaf, spark), `godRays`, `fogBand`, `impactFrame` | library + director |
| `../hud.js` | `title(g, e, text, {mode:'gold'|'silver', k, out, star})`, `subtitleLine` | director |
| `../assets.js` | `asset(key, build)`: build a plate once, keep it | director |
| `props.js` | `lantern(g, e, P, x, y, {s, rot, lit, t, ember})`, `lanternFlame`, `sunDevice`, `banner(g, x, y, w, h, {P, t, wind, torn, moss, crimson, seed})` | director |
| `knight.js` | the Royal Order's knights and the captain | cast builder |
| `aldric.js`, `child.js` | King Aldric the Radiant; a child of Aurelheim (from behind) | cast builder |
| `aurelheim.js` | the kingdom's painted plates (panorama, palace, gate) and their fate | world builder |
| `court.js`, `street.js` | the open throne court (day, torch night, ruin); the street of shutters | world builder |
| `feilheim.js` | the Awakening Grounds by night, and the waking wanderer | world builder |
| `../shots/<name>.js` | one tableau each (`cards.js` lists them) | shot builders |
| `../tests/<name>.js` | model sheets: `index.html?test=<name>` | each builder, for their own module |

Write only the files you own. Never edit another builder's file: ask for what you need in your report instead.

## Conventions

- **Frame**: 1920×1080 (`W`, `H` from `cel.js`). The bottom ~150 px carry the captions: no faces, hands or key
  action there.
- **Determinism**: every frame is a pure function of `t`. No `Math.random`, no `Date`, no state kept between
  frames. Seeded randomness: `rng(seed)`, `hash(n)`.
- **Timing**: cycles (cloth, hair, banners, grass, flames) step at 12 fps: pass `q12(t)` (or a drawing index from
  `f12(t) % 4`). Performance (blinks, a hand closing, a sword drawn) steps at 8 fps (`q8`, `f8`). The camera,
  light sweeps, particles and fog move on ones (raw `t`).
- **Cels**: `cel(g, pts, {f, s, so, h, ho, l, lw, rim})` from a colour model: `const P = PAL.golden;
  cel(g, pts, {...P.plate, so: [6, 5], ho: [-4, -4], lw: 2.4})`. Flat fill, a hard shadow crescent (`so`, offset
  toward the light), a hard highlight (`ho`), a coloured line (`P.x.l`, never black), 2–3 px at 1080p
  (`LWK.k` scales lines down in extreme close-ups). No gradients inside a cel (only a painted harmony still may).
- **Lighting**: draw a character in the shot's colour model (`PAL.dusk`, `PAL.moon`…), add a rim (`rim: {c:
  RIM.dusk, d: [3, 2]}`) on the side of the key light. Silhouettes use `PAL.sil` / `PAL.backGold` /
  `PAL.backCrimson`. The lantern's flame (`AMBER`) and the corruption (`CRIMSON`) are protected: never multiply
  them by a lighting set.
- **Glow**: anything that emits light (sun, sky glow, windows, torches, flames, eye glints, title letters) is also
  painted on the emissive canvas `e`; the finish blooms it. Cels drawn through `celLayer` block glow behind them.
- **Plates**: paint backgrounds once at load into canvases via `asset('key', () => …)` and per frame only slide,
  scale or swap them (multiplane = several layers moving at different speeds). A plate is a pair: colour + emissive.
- **Coordinates**: build each tableau around one world → screen mapping (camera position, zoom); never hand-type
  screen positions for things that move with the camera.
- **Post overrides**: a tableau returns finish overrides for its age, e.g. golden `{ haloTint: [1, .6, .25] }`,
  fallen `{ haloTint: [.7, .25, .55], tint: [.96, .97, 1.04], sat: .95 }`; `fade` (0..1 to the game's black),
  `flash` (0..1 white) for transitions.
- **Speed**: a frame should render in well under 200 ms. Heavy painting belongs in plates.
- **Originality**: original designs only. No existing anime's, game's or film's characters, armour, crests,
  compositions or logos. No pixel art and nothing from the game's sprite sheets (the owner's direction).

## Checking your work

Render stills and look at them (open the JPG with the Read tool) after every meaningful change:

```sh
cd /c/Users/Danie/lemo-opuscar
node core/render/still.mjs "C:/Users/Danie/Desktop/Projects/Tale of Feiliheim/cinematics/fall-of-the-golden-crown" 20.5 22 --q 'lenient=1' --out <your scratch dir>
node core/render/still.mjs "<project>" 1 --q 'test=knights&lenient=1' --out <dir>          # a model sheet
node core/render/still.mjs "<project>" 20 21.7 --q 'shot=oath&lenient=1&nosub=1' --out <dir>  # one tableau, at absolute times inside its span
```

`raw=1` skips the finish; `nosub=1` hides captions. `--range a:b:step` renders a strip (check motion: compare
neighbouring frames 1/24 s apart for jitter). Check: does it read as a frame from a fantasy anime prologue (painted
plate, flat cels with hard shadows and coloured lines, backlit light), not vector clip-art, not a slideshow of
static pictures? Is the story beat legible at a glance? Is the caption zone clear?
