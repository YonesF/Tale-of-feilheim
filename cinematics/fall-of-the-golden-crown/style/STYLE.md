# Dark Fantasy Cel Anime — Style Prompt

Based on 80s Cel Anime (cel-anime-80s) from Lemo-Opuscar (github.com/lemomo-ai/lemo-opuscar), adapted under
CC BY-NC 4.0 (creativecommons.org/licenses/by-nc/4.0/) and the library's permission to adapt it for your own films;
the credit is in `../CREDITS`, the changes in `CHANGES.md`.
Default size: 1920×1080, 24 fps.

> A narrated fantasy prologue told the way a late-80s/early-90s fantasy OVA tells one: a **slideshow of painted
> tableaux** (an animatic in finished colour). Each tableau is a painted background with flat two-tone cels in
> front of it, held while one slow camera move and a few cycles (cloth, hair, banners, grass, flames, embers) keep it
> alive; violence arrives as impact frames, time as an overlap dissolve. Backlit gold in the golden age, candle, moon
> and crimson after the fall.
> References (grammar only): fantasy OVA prologues of the late 80s and early 90s in general (a narrator over held
> paintings, slow pans, painted castles, flat cels with hard shadows, freeze-frame paintings at the moments of fate);
> narrated tableau prologues of dark-fantasy games (one tableau per line, slow pushes, fades to black between
> chapters). Never a specific work's characters, designs, symbols, place names, title treatments or music.

## 1. Essence, and what it is not

Four layers, and the contrast between them is the look:
- **Background painting**: airbrushed gradients, painted light (sun, windows, torches, moon), atmospheric depth; built
  once per tableau as 3–5 **multiplane layers** (colour + emissive pair each), then only slid, scaled and relit.
- **Cel** (characters, banners, props): flat fills, **hard-edged** shadow and highlight shapes, **coloured** outlines,
  never pure black; stepped at 12 or 8 fps.
- **Light**: backlit cel (透過光): sun through clouds, stained glass, candle and lantern flames, eye glints, title
  letters glowing *through* the frame; halation, a few star glints.
- **Finish**: a cel print on a light table: halation bloom, a soft vignette, a faint deterministic grain. No tape, no
  CRT.

If a frame looks like modern digital anime, a layer is missing. Not moe anime (round eyes, giant irises), not vector
clip-art (uniform black lines, gradients inside cels), not grimdark photobash, not pixel art.

## 2. Materials & rendering

**Cel rendering** (inherited). Fill, then a **hard** shadow crescent, then a **hard** highlight crescent, then the
coloured outline. No gradients inside a cel shape (exception: one painted "harmony" still at the peak). Automatic
shading: clip to the shape and fill `shape − shape shifted toward the light` with the shadow colour; the same shifted
away for the highlight and for a rim light (2–4 px). Hand-placed cast shadows. Outlines ~2–3 px at 1080p, thinner in
extreme close-ups. **Colour models per lighting** (色指定): each character in golden daylight, then dusk, torch-lit
night, moonlight and a backlit silhouette set with a warm or crimson rim.

**Armour as cel.** Plate is the costume of this world: a 3-tone cel (fill, hard shadow, hard highlight) plus one
**specular streak** per plate that a light band can sweep across; trims as separate shapes; cloth (tabards, capes,
banners) as ribbons driven by a travelling sine. Front views of faces are the hardest drawing: helmets, visors,
backlight and three-quarter views hide them (the hero is never seen unhelmed).

**People the 80s way** (inherited, for unhelmed faces): long egg-shaped head, almond eyes near the vertical middle,
thick upper lash line, tall layered iris with two highlights, long thin brows, nose as a shadow plane plus one stroke;
hair and beards in overlapping locks with sharp uneven tips over a darker under-layer. Emotion lives in brows, lid
height, iris size and shoulders. Build a **model sheet** first and draw every shot from the same functions.

**Backgrounds.** Painted once at load per layer: sky gradients, airbrushed clouds with lit undersides, architecture
with painted windows, landscapes with aerial perspective (far layers lighter and bluer, or darker and bluer at night),
and always the **emissive pair** (sun, windows, flames, stained glass, moon, eyes). Masonry and foliage as painted
masses with a few crisp highlight strokes, not textures. Generic heraldry only.

**Light and lens.** Bloom strongly from the emissive canvas, weakly from colour above ~0.9; halation tinted warm in the
golden age, crimson-violet after the fall. God rays as soft painted bands on their own layer. Stamp every cel's
silhouette onto the emissive canvas so glow never bleeds through characters.

**Finish.** Halation, a soft vignette, a faint grain (deterministic, from the frame number), and a very slight
chromatic softness at the frame edges. Nothing that moirés when the film is scaled down to a phone.

## 3. Colour logic

- Painted plates carry gradients and atmosphere; cels are flat, few-colour, saturated.
- **One land, two ages.** Each place has a *Golden* colour model (ivory, gold leaf, cobalt sky, rose blossom, meadow
  green, warm brown lines) and a *Fallen* one (midnight indigo, moon silver, violet shadow, crimson foliage, ember
  orange, indigo lines); the transitions between them (dusk, torch night) are colour models too, never a filter.
- **Two protected accents.** The hero's **lantern amber** pops in every set, the light that never goes out. The
  **corruption crimson** starts as a single glint in one eye and ends as the colour of a whole land.
- Skin keeps its own colour in every set; white beards and ivory stone bloom pink unless bloom comes from the emissive
  canvas.

## 4. Type & subtitles

- **Subtitles**: Alegreya Sans 700, ~52 px at 1080p, parchment white (#f4ead2) with a 6 px dark outline (#1a1220) and
  a soft shadow, centred ~90 px above the bottom; hold ≥ max(1.8 s, speech + 0.6 s); a line yields to the next. The
  same cue table writes an `.srt` and a WebVTT file, so a player or game can draw them as scalable HTML instead.
- **Titles**: IM Fell English capitals, wide letterspacing, a **gold-leaf gradient** (deep gold → pale gold → white
  line → amber) in the golden age and **moon silver** (indigo → silver → white) after the fall, a dark outline and a
  backlit glow through the emissive canvas; revealed by a light sweep with one star glint; a small italic line in IM
  Fell English Italic beneath.

## 5. Motion quality

- **The tableau** is the unit: a held painting, one camera move on ones (24 fps), cycles on twos (hair, capes,
  banners, grass, flames: 4-drawing cycles, 6 when calm), and at most one limited-animation action in 2–4 drawings on
  threes (a head turning, a sword drawn, a hand closing, a fall).
- **Move light, not drawings**: light bands sweeping across held armour (`source-atop`), shadows sliding over a face,
  a sun setting by colour model.
- **Impact frames**: 2 frames of an inverted or monochrome silhouette over radial lines, then the result.
- **Hold the peak**: a painted still with a slow pan, only cycles moving.
- Particles on ones: petals, dust in light, embers, ash, leaves, rain of sparks.

## 6. Camera grammar

A vocabulary, not a route.

| Move | What it expresses | Can serve |
|---|---|---|
| Multiplane crane over a tall plate | a world revealed layer by layer | an opening; a descent onto a figure |
| Slow push into a held tableau | attention narrowing; dread | a throne; a face; a decision |
| Lateral multiplane track | a line of people; steady time | a rank of knights; a street |
| Tilt up a tall subject | awe, power | a tower; a king; a raised blade |
| Extreme close-up on eyes | recognition, corruption, resolve | a glint; a choice |
| Held bust with light bands | tension without animation | a vow; a betrayal |
| Radial speed lines + impact frame | the instant of violence | a clash; a break |
| Pull-back reveal | isolation | one figure against many |
| An earlier composition repainted | what changed | ruins; years later |
| Time-lapse on a locked painting | an age passing | clouds racing; sun to moon |

Cut on bars. Keep the lower ~150 px clear of key action for subtitles. **Transitions**: cuts; white flashes and impact
frames for violence; **O.L.** (overlap dissolve) only for time passing; **F.O./F.I.** to and from black between
chapters. No wipes or digital transitions.

## 7. Sound palette

- **A dark-fantasy chamber orchestra** from sampled CC0 instruments: strings (pads, tremolo, pizzicato), harp, tubular
  and hand bells, glockenspiel, timpani, horns and low brass, pipe organ, flute, a frame drum. A motif per character,
  bent rather than repeated (major → minor, a semitone bend, a broken last note).
- **Foley** (synthesized and sampled): wind, birds, bells, banners, armour, boots, doors, candles, sword draws and
  clashes, a blade breaking, thunder, debris, fire, a heartbeat, breath.
- **Silence**: at least two true silences at the turns of fate.
- **Voice**: a storyteller narrator, slow (speed ~.78–.86), deep and restrained, never on screen; verify every line
  with speech-to-text.
- **Mix**: compress the narration, music ducked ~8 dB under it, beds ducked ~3 dB, two-pass loudnorm to −14 LUFS,
  dynamics kept (the fall should be the loudest moment, the awakening the quietest).

## 8. Native moves

A menu: use the ones your story needs.

- **The tableau slideshow**: one painting per line of narration, each alive with one move and its cycles.
- **One place, two colour models**: the same composition in two ages, cut or dissolved.
- **A light that never goes out**: one protected warm colour carried from first shot to last.
- **The corrupting glint**: a protected colour born as one highlight and spread until it owns the frame.
- **Freeze-frame painting at the moment of fate**: the action stops on a painted still (harmony) while sound
  continues.
- **Light-band sweep on held armour**: sunlight or torchlight running along a rank or a blade.
- **Impact frames**: the clash shown as two inverted frames.

## 9. Pitfalls of the medium

- White cels and ivory stone bloom pink → bloom from the emissive canvas; weak, high-threshold bloom on colour.
- Light bleeds through characters → silhouettes stamped into the emissive canvas.
- A night scene reads as blue mud → lift the moon-silver rim lights and keep the protected accents bright.
- Armour reads as grey plastic → a specular streak per plate and coloured lines (blue-grey, not black).
- Capes like tentacles, faces like paper masks, moe eyes, uniform black lines → the drawing rules in §2.
- A slideshow that only zooms → one *kind* of move per tableau, varied across the film, plus cycles and one action.
- Canvas silently falls back to a serif → `document.fonts.load` every weight before painting.
- Grain inflates files → keep it faint, CRF ≈ 20–23; loudnorm in two passes with `linear=true`.

## 10. Engine

In the film's `src/`: inherited from the base demo (`cel.js`, `pal.js`, `head80.js`, `bg.js`, `fx.js`, the bloom part
of `post.js`) and the film's own `kit.js` (armour, capes, knights, the king, castles, halls, ruins), `shots/*.js` (one
file per tableau) and `main.js` (the page contract, the timeline, transitions, captions, sound events). Base techniques:
`$LIB/styles/cel-anime-80s/DEMO.md`.

## 11. Variation space

You decide which part of the world's history the film tells, the tableaux, the characters, the colour models, the
opening and the ending. All far from our first film:

- Structures: **a relic passed down** (one object through many hands and ages); **a boss's memory** (the enemy's own
  story told before the fight); **a map of losses** (a painted map where each region dims as the chapter closes).
- Openings: **a single sound in the dark**; **the ruin first**, then the age it came from; **a page of a chronicle**
  lifting into a painting.
- Endings: **the hand-over to play** at the game's own framing; **the title over the ruin**; **a door left open**.

---

How the first film was made: [the film's TREATMENT.md](../TREATMENT.md).
