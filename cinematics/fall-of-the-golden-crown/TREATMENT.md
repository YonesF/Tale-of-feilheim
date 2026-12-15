# The Fall of the Golden Crown — Treatment

> Written for the cel version. The painted edition (2026-12-14) keeps the story, shots and timeline, but the captain stands
> up in the Order's cloak at the end, and a quiet cello and viola passage (46.03 to 49.00) crosses the silence before the
> rebellion.

The opening cinematic of *Tale of Feiliheim*'s Adventure Mode, made with the Lemo-Opuscar library (DIRECTOR.md §4)
in **Dark Fantasy Cel Anime**, a variation of the library's 80s Cel Anime (`cel-anime-80s`) written down in
[`style/STYLE.md`](style/STYLE.md) and [`style/CHANGES.md`](style/CHANGES.md).

- **Brief:** the owner's directive of 2026-12-13 (title, story, the 19 narration lines, eight story beats, sound,
  captions, integration, review loop), then the owner's redirection the same day: *"don't use the existing pixel art
  for it, create something animatic, anime slideshow type."* So: no game sprites or plates in the film; a slideshow
  of painted anime tableaux, each alive with one camera move, cycles and at most one small action.
- **Language:** English narration (TTS, an original blended voice), captions burned into the master and drawn as
  HTML in the game.
- **Length:** about 94 s. The brief asks for 70–90 s "adjusted to the actual narration… do not rush important
  dramatic moments"; the 19 lines are 66 s of speech at a storyteller's pace, plus two silences and a title.
- **Frame:** 1920×1080, 24 fps. The game's copies: 1920×1080 WebM (VP9, Opus) and MP4 (H.264, AAC). A 720p
  rendition was measured and not shipped: half the size, but visibly softer lines on a 1080p screen (QA.md).

## 1. Lore guard rails (from the game's own canon)

The film must not contradict or spoil what the game already says (`docs/design/STORY_AND_LORE.md`, the Realm II
code). The owner's script is kept; these are the refinements and the pictures' limits:

| Canon | In the film |
|---|---|
| The game gives no number of years ("long ago", "ages later") | line 15 becomes *"Ages passed. Its name was forgotten."* (the brief's "Centuries passed") |
| Feilheim did not *become* Aurelheim; it stands upon its ruin, and the Sun Cathedral is buried, not rebuilt | the golden kingdom darkens and the earth closes over it; Feilheim stands above, on the same hill, a different silhouette; no morph from one building into another |
| How Aurelheim fell and where Aldric's light came from are open mysteries | no cause, no gate, no source of the crimson shown; the gold simply dims |
| Aldric: old, white hair and beard, a tall gold crown with a crimson jewel, ivory robes over gold plate, a golden blade; his eyes are faintly crimson whenever he is seen | drawn so; beloved through the people's banners and petals, seen distant and backlit; one crimson glint in one eye |
| The knights: ivory and sky-blue livery with gold, a crimson glint in the visors once corrupted | drawn so |
| Realm II's ending is the captain's scripted defeat by Aldric: the stand-over, his two lines, "Wake up." | the fall is told in fragments: no duel, no stand-over, none of his lines, no "Wake up." card |
| The player chooses their look; the game never shows what the captain wore in Aurelheim | the captain is always helmed and faceless (never unhelmed), in the Order's livery in Aurelheim; the waking figure is a dark cloak, a gauntlet and a lantern, half hidden in grass and fog, so it fits any look |
| "a lantern that never went out" (the Blade class); ember orange is the player's side; crimson means corruption and nothing else | the captain's lantern amber is protected in every shot and never lit crimson |
| The throne stands in an open-air court (the Sunlit Court); the game has no throne-room interior | the throne tableaux are an open court of ivory pillars under the sky, not a hall, and not the game's exact court |
| The spawn: the Awakening Grounds, night, the wanderer at x = 184 px facing east, the moonlit cathedral behind | the last tableau is composed on the game's first frame, then eases to the game's own black (#050609) and holds it, so play opens from black on the same layout |

What the owner's script itself still settles ahead of the game, to report: that Aurelheim exists (Realm II is hidden
content), that the wanderer was its captain (a late Realm II reveal), and "his wisdom turned to fear" (canon gives
obedience and faith as Aldric's creed, not fear).

## 2. Benchmark

| Work | Learn | Don't take |
|---|---|---|
| Fantasy OVA prologues of 1988–1991 (e.g. the narrated prologue of *Record of Lodoss War*, 1990) | a narrator over held paintings; one slow move per painting; painted castles behind flat cels; a solemn orchestral bed; chapters closed by fades | characters, the island, designs, music, title treatment |
| The 1997 *Berserk* TV series | the freeze-frame painting at the moment of fate; sparse limited animation; a dark medieval palette | every character, symbol, armour design, the eclipse imagery, music |
| Narrated tableau prologues of dark-fantasy games (*Dark Souls*, 2011; *Elden Ring*, 2022) | one tableau per line; slow pushes into stillness; fades to black between chapters; a last line that lands on silence | any lord, tree, ring, text, place or composition |

## 3. Three structures, and the choice

1. **The chronicle book.** A painted manuscript whose miniatures come alive. Rejected: it keeps the story at arm's
   length and cannot end on the game's own frame.
2. **Wake first, remember after.** Open on the waking in the crimson grass, tell the legend as a memory, return.
   Rejected: it spends the last line's weight in the first seconds and breaks the brief's order.
3. **One land, two ages (chosen).** A tableau slideshow built on places the film shows twice: the dawn panorama of
   Aurelheim, its banner, its throne, and the hill where Feilheim will stand. The golden age visits them in order;
   the fall breaks them; the ages return to the same framings, ruined, through match cuts and one locked painting
   whose colour model ages while the earth closes over the gold; the last tableau is the game's first frame. Chosen
   because the loss is *shown* (same place, same framing, changed), and because its ending is the start of play.

**Opening image:** black; a line of gold light opens on the horizon, the first thing the film will take away.
**Ending:** a moonlit meadow of crimson grass, a lantern's ember that never went out, a gauntlet that moves; the
title; play. **Score shape:** an arch that breaks: Aurelheim's own peaceful harmony → its anthem → the tension
harmony → a driving rebellion → a climax cut to silence → one bell across the ages → a fragile coda that lands in C,
the key of every chime the player hears next, and falls into the game's wind.

## 4. Logline and arc

*A captain of a golden kingdom refuses the king who poisoned it, falls with it, and wakes, ages later, upon its ruin.*

- **Setup** (0–33 s): Aurelheim at dawn; the Royal Order; the captain and the oath; a beloved king.
- **Turn** (33–57 s): the crown's shadow; shutters, decrees, brother against brother; one knight will not kneel and
  raises a sword.
- **Ending** (57–94 s): the fall in fragments; silence; the age falls in one locked painting; Feilheim; the captain
  awakens.

Emotional line: wonder → honour → unease → betrayal → resistance → defeat → darkness → awakening.

## 5. The cast (model sheet before any shot)

- **The captain** — Royal Order plate (ivory with gold trim), a sky-blue tabard, a **long sky-blue cape with a gold
  border** (the silhouette mark), a closed helm with a T-shaped visor and a short white crest, a small **lantern at
  the belt** (protected amber). Never unhelmed, never named on screen.
- **The knights of the Royal Order** — the same plate without the long cape: short shoulder capes, sky-blue
  tabards with a gold sun device, white plumes; in the corrupted colour models a crimson glint in the visor slit.
- **King Aldric the Radiant** — old, long white hair and a long beard in sharp locks, a tall gold crown with a
  crimson jewel, ivory robes over gold plate, a golden sword at his side; almond eyes under heavy brows, faintly
  crimson.
- **A child of Aurelheim** — seen from behind only: a small figure in a plain smock with a blossom held up.
- **The wanderer, waking** — a dark cloak in crimson grass, a gauntlet, the lantern.

## 6. Shot list (tableaux)

Framing: W wide, F full, M medium, C close, I insert. Each tableau: one move, its cycles, at most one action.

| # | Time | Tableau | Framing / move | Cycles · action | Why |
|---|---|---|---|---|---|
| T01 | 0.0–1.6 | Black | — | wind rises, a far bell | sound first |
| T02 | 1.6–8.6 | **The Golden Dawn** — the sun breaks behind far mountains; clouds with lit undersides; the white city of Aurelheim on its hill (ivory walls, gold domes, spires with pennants); a river; meadows; blossom branches framing the top corners | W, multiplane crane down from the clouds to the city | clouds drift, a flock crosses, petals, river glints, pennants | the kingdom's scale and peace before any person; the composition T16 returns to |
| T03 | 8.6–11.6 | **Aurelheim** — the palace gate under great banners (sky blue, gold sun device), the spires behind, a sun flare | F, slow push | banners, petals; title AURELHEIM glows in | the name, in gold; the banner T15 returns to |
| T04 | 11.6–17.6 | **The Royal Order** — a rank of knights in a courtyard, 3/4 view receding, lances with pennants; second from the camera, the captain: no lance, the long gold-bordered cape, the lantern at his belt | M-F, lateral multiplane track | pennants, plumes; a **light band** runs along the armour from the far end of the rank toward the camera and ends on the captain: his helm's glint, the last and brightest (16.56) | order and brotherhood as one line, and the captain among them |
| T05 | 17.6–23.6 | **The Oath** — the captain kneels on one knee before a child who holds up a blossom; sun behind; the lantern at the belt | M, slow push | cape, the child's hair, petals · the captain's gauntlet opens to receive the blossom (3 drawings) | "to protect the innocent", shown once |
| T06 | 23.6–28.6 | **The Radiant King** — a symmetric court open to the sky: ivory pillars, god rays between them, a sky-blue carpet, courtiers kneeling; Aldric on a golden throne on a high dais far away, backlit by the sun, hand raised in blessing | W, slow push along the carpet | dust in light, braziers, banners | the beloved king, distant and radiant |
| T07 | 28.6–33.6 | **The Shadow** — Aldric's bust in 3/4: beard, crown, crimson jewel; the sunlight behind him dims and a shadow slides over his face; at 32.1 an extreme close-up of one eye; at 32.4 a crimson glint flares in the iris | M → I, push; cut to the eye | a shadow band moving across a held cel | the corruption born as one highlight |
| T08 | 33.6–38.6 | **Shutters at Dusk** — a street of ivory half-timbered houses under new crimson-trimmed banners; a decree on a door; shutters close one by one; a candle in a window goes out | W, lateral drift | banners · shutters (2 drawings each), the candle | life under the Crown, told by its windows |
| T09 | 38.6–43.6 | **The March** — knights in lockstep as silhouettes against a red dusk, crimson glints in their visors; in the foreground arch, the captain in shadow, rim-lit, the lantern glowing | W → M, locked, then push to the captain | the march (4-drawing walk on twos), banners | the defenders become the threat; the captain sees it |
| T10 | 43.6–46.6 | **Brother Against Brother** — profile two-shot at dusk: one knight draws on another who stands with open hands | M, locked | capes · the draw (3 drawings), a glint along the blade | the betrayal in one gesture |
| T11 | 46.6–52.6 | **The One Who Stood** — the court again in the torch-night colour model, under a crimson-violet sky, crimson banners, two crimson points at the throne; high wide from behind: rows of knights kneel; one figure stands, the lantern the only warm light; the knights rise and turn | W, crane up / pull back | torches · the knights rise and turn (2 drawings) | silence, then the refusal |
| T12 | 52.6–58.6 | **The Raised Sword** — low angle beside the captain: the sword drawn and raised, lit from below by the lantern; two corrupted brothers at the lower corners; two clashes, each a brother's blade swung in from beyond the frame (upper right, then upper left) | C, push; a shake on each impact | cape · the draw (3 drawings), 2 impact frames, sparks | courage as one held pose, then violence |
| T13 | 58.6–65.6 | **The Fall** (fragments) — (a) a golden blade raised into a white-gold blaze; (b) a ring of crimson visor glints in the dark, then the king's eyes in the dark, their crimson flaring with one glint (60.46); (c) the captain's sword breaking (impact frame, shards); (d) the captain falling back, a backlit silhouette against a crimson sky, the cape trailing, held as a painted freeze-frame; (e) the lantern rolling away, still lit | I, cuts on the beat; tilt up on (a) | sparks, shards, embers | the defeat in pieces, without the duel |
| T14 | 65.6–68.6 | **The Kingdom Followed** — the palace on its hill at night; its windows go out one by one; black | W, locked | windows (emissive off) | silence, then the last light |
| T15 | 68.6–72.6 | **Match cuts** — the banner of T03 → the same banner torn and faded at night; the throne of T06 → the same throne broken among fallen pillars, moonlight, crimson vines | I, locked, hard cuts | torn cloth, falling dust | the same places, ruined |
| T16 | 72.6–81.6 | **The Age Falls** (signature) — the panorama of T02, locked: clouds race, the sun sets, the moon rises; the colour model runs Golden → dusk → night; the city darkens, crumbles and the earth closes over it; crimson trees grow; on the same hill a different, gothic silhouette rises under the moon: Feilheim | W, locked time-lapse, O.L. between ages | clouds, shadows, ash, leaves | the native move at the peak |
| T17 | 81.6–94.6 | **The Awakening** — the Awakening Grounds by night, composed on the game's first frame: the moonlit cathedral, graves, a cross, a lamp, crimson trees, fog; the wanderer lying in crimson grass, cloak spread, the lantern by the hand, its ember low; a heartbeat; an insert (86.83–89.58): the helm in profile in the grass, the gauntlet closes, the ember rises and its amber reaches him; back on the wide, the wanderer kneels by the lit lantern, the Old Wanderer dim in the fog to the east, facing west, as the game places him; FEILHEIM / *The Forgotten Oath*. Ages have passed: the waking figure wears no crest and none of the Order's colours (dark iron, a dark cloak), so the player's own look can follow in the game | W → F, multiplane crane down from the moon, settling on the game's framing; a push to the insert and the cut back | grass, leaves, fog, ember · the hand closes (3 drawings on threes) | the bookend of T02, and the first frame of play |

Camera moves: crane down, push, lateral track, lateral drift, push to an insert, tilt up, crane up / pull back,
locked time-lapse, locked holds (eight kinds). Signature tableau: T16. Native moves used: the tableau slideshow, one
place in two colour models, the light that never goes out, the corrupting glint, a freeze-frame painting, a light
band on held armour, impact frames.

## 7. Beat sheet (seconds)

The timeline in `src/story.js` (SHOTS, T, VO, CUES) is the source of truth; this table follows it.

| t | Picture | Narration | Sound |
|---|---|---|---|
| 0.0 | black | — | wind fades in |
| 1.2 | black | — | a far bell |
| 1.6 | T02: a line of gold light opens into the picture | — | A: harp swell, string pad |
| 2.4 | the crane down | l01 *Long ago… golden light.* (6.0 s) | harp arpeggios, bells, birds |
| 8.6 | cut T03 | — | horn swell |
| 9.0 | AURELHEIM glows in (out at 11.35) | l02 *Aurelheim.* at 9.4 (1.3 s) | a bell, banners |
| 11.6 | cut T04 | — | B; the bells ring on (L-cut) |
| 12.4 | the lateral track along the rank | l03 *Its people… Royal Order.* at 12.4 (4.7 s) | pennants; the Oath motif (horn) |
| 14.9 | the light band runs from the far end of the rank toward the camera, knight by knight, and ends on the captain: his helm's glint, the last and brightest, about 16.5 | *…the swords of the Royal Order.* | armour on the band's glints; the horn's G4 |
| 17.6 | cut T05, the push | l04 *And among its knights… the innocent.* at 17.8 (5.1 s) | a child's footsteps, the lantern's creak |
| 21.6 | the gauntlet opens | — | harp |
| 22.6 | — | — | footsteps on stone (J-cut) |
| 23.6 | cut T06, push along the carpet | l05 *For many years… his people.* at 23.8 (3.9 s) | C: the anthem (organ, brass) |
| 28.6 | cut T07, the light dims | l06 *But even the brightest crown… darkest shadow.* at 28.8 (3.8 s) | — |
| 31.6 | the shadow band | — | the anthem bends a semitone |
| 32.1 / 32.4 | ECU of the eye / the crimson glint | — | a low string swell, a glass shimmer |
| 33.6 | cut T08 | l07 *His wisdom turned to fear. His mercy, to judgment.* at 33.8 (4.4 s) | D: the tension harmony |
| 34.4 / 35.5 / 36.6 | shutters close | — | shutters ×3 |
| 37.4 | the candle goes out | — | a candle snuffed |
| 38.6 | cut T09 | l08 *And those sworn… his will.* at 38.8 (4.4 s) | boots in lockstep, low string ostinato |
| 43.6 | cut T10 | l09 *Brother turned against brother.* at 43.8 (2.2 s) | — |
| 44.4 | the sword drawn | — | a sword drawn |
| 46.6 | cut T11 | — | **E: silence** (wind only, near zero) |
| 48.6 | the standing figure | — | one heartbeat |
| 49.0 | — | l10 *Yet one knight refused to kneel.* (2.7 s) | F: timpani |
| 49.6 | the knights rise and turn | — | armour turning |
| 52.6 | cut T12 | l11 *The captain raised a sword… sworn to serve.* at 52.8 (4.9 s) | — |
| 53.0 | the draw | — | the draw rings; timpani ostinato |
| 57.8 / 58.25 | clashes | — | two clashes, sparks, brass |
| 58.6 | T13 a: the golden blade | l12 *But courage alone… what had begun.* at 58.8 (3.4 s) | G: the rebellion at full density |
| 59.8 / 60.46 / 60.8 | T13 b / the king's eyes / c | — | a dark resonance / the glint's shimmer / a blade snapping + shake |
| 61.6 | T13 d: the freeze-frame | — | a body falling |
| 62.2 | — | — | the climax chord |
| 63.6 | — | l13 *The captain fell.* (1.8 s) | the music decays |
| 64.6 | T13 e: the lantern | — | a lantern rolling on stone |
| 65.6 | cut T14 | — | **true silence** to 66.4 |
| 66.4 | — | l14 *The kingdom followed.* (1.9 s) | — |
| 66.6–68.3 | the windows go out; black | — | — |
| 68.6 | T15: the golden banner | — | H: one bell (G), cold wind (J-cut) |
| 69.0 | the banner, torn | l15 *Ages passed. Its name was forgotten.* at 69.4 (3.3 s) | cloth tearing; a drone on C |
| 70.6 / 70.9 | the throne / the throne broken | — | dust falling |
| 72.6 | cut T16: the age falls | — | time rushing, stone settling on each step |
| 74.0 | — | l16 *Where golden towers once stood, only ruins remain.* (4.1 s) | low organ |
| 77.6 | Feilheim rises | — | the last bell |
| 79.6 | Feilheim stands | l17 *Feilheim.* (1.2 s) | — (the bell has faded, so the name sits alone) |
| 81.6 | cut T17: the crane down from the moon | — | I: night wind in grass, harp harmonics |
| 82.2 | the meadow | l18 *And now, beneath the ashes of a forgotten age…* (4.0 s) | — |
| 86.6 / 86.83 / 87.2 | a heartbeat; the insert; the gauntlet closes on the second | — | heartbeat ×2, a breath |
| 88.0 | — | l19 *The captain awakens.* (2.1 s) | the Oath motif alone, broken on its fourth note |
| 88.2 / 89.58 | the ember rises; the cut back to the wide, the wanderer kneeling | — | the ember's crackle |
| 90.4 | FEILHEIM / *The Forgotten Oath* | — | a soft C chord |
| 92.6 | — | — | the game's own wind starts under the film |
| 93.0 | the titles fade; the game's framing | — | — |
| 93.6–94.2 | the ease to the game's black (#050609) | — | — |
| 94.2–94.6 | the black held; the game opens from it, the wanderer kneeling, then rising | — | — |

## 8. Cue map

- **Grid:** 60 bpm, 4/4 from 1.6 s: every cut falls on a beat (all cuts are at x.6 s) and each line starts a fifth
  of a second after its cut; free time after 65.6 s.
- **Sections:** A *Dawn* (1.6–11.6; the game's own peaceful harmony F–G–Am–C, harp arpeggios, string pad,
  tubular bells) · B *Order* (11.6–23.6; the Oath motif on horn over the same harmony, a soft timpani roll) · C
  *Crown* (23.6–33.6; the game's royal anthem harmony D–A–Bm–G on organ and brass, bent a semitone at 31.6) ·
  D *Waning* (33.6–46.6; the game's tension harmony Dm–B♭–Gm–A; low string ostinato, muted horns, a detuned bell) ·
  E *Silence* (46.6–48.6) · F *Rebellion* (49.0–58.6; D minor, timpani eighths → sixteenths, low brass, rising
  strings) · G *Fall* (58.6–65.6; the climax at 62.2, then decay; cut to silence at 65.6) · H *Ages* (68.6–81.6;
  one bell on G, a drone on C, organ) · I *Awakening* (81.6–94.6; harp harmonics, the Oath motif on solo flute
  broken on its fourth note, a C chord, then the game's wind).
- **Motifs:** *the Oath* (the captain): a rising fourth, three steps up and a turn; *the Crown* (Aldric): the
  anthem's top line, slow and descending, later bent.

## 9. Sound design table

| Section | Ambience | Foley | Music |
|---|---|---|---|
| T01–T03 Dawn | warm wind, sparse birdsong, a river | far bells, wings, banners | A |
| T04–T05 Order | parade-ground air | armour on the band's glints, pennants, a child's last step, the lantern, a gauntlet opening and closing | B |
| T06–T07 Crown | open court air, braziers | footsteps on stone (J-cut), courtiers' rustle, a glass shimmer | C |
| T08–T10 Waning | empty-street wind | shutters ×3 (far → near, each from its window), a candle snuffed, boots in lockstep, a sword drawn | D |
| T11–T12 Rebellion | silence, then the court | a heartbeat, armour turning, a sword drawn, two blades swung in, two clashes | E → F |
| T13–T14 Fall | — | a blade ring, a dark resonance, the crimson glint's shimmer (the king's eyes), a blade snapping, a body falling, far thunder, a lantern rolling | G, then silence |
| T15–T16 Ages | cold wind, a crow | cloth tearing, dust, stone settling | H |
| T17 Awakening | night wind in grass, leaves | heartbeats, a breath, armour shifting, the ember's crackle | I, then the game's wind |

Silences: 46.6–48.6 (before the refusal; the first sound after it is the heartbeat), 65.6–66.4 (after the fall;
true zero). J-cuts: footsteps on stone under T05; Feilheim's cold wind under T15. L-cut: the dawn bells over T04.

## 10. Captions and titles

- **Captions:** Alegreya Sans 700 (the game's own), parchment white with a dark outline, centred low; one cue per
  narration line, held ≥ max(1.8 s, speech + 0.6 s), longer where there is room, never over a cut: a caption ends at
  the first cut, black or title after its line is spoken, and comes up on a cut just before its line. *Aurelheim.*
  (l02) is not captioned: the title says it. Exported as `.srt` (the captions the picture shows) and `.vtt` (every
  line; l02 marked as a title cue) from the same spans; the game draws them as HTML (scalable, optional) over a
  caption-free copy of the film, and shows the title cue only in its text mode, where the film's titles are not on
  screen.
- **Titles:** AURELHEIM in IM Fell English capitals, gold leaf, revealed by a light sweep and a star glint;
  FEILHEIM in moon silver with *The Forgotten Oath* in IM Fell English Italic beneath. The film's own title, *The
  Fall of the Golden Crown*, is on the poster and in the game's menu, not over the picture.

## 11. Not the demo again (DIRECTOR §11)

Compared with the base style's demo, *City Lights, 1987* (`styles/cel-anime-80s/DEMO.md`):

| Aspect | The demo | This film | Differs? |
|---|---|---|---|
| Structure | one hero racing a deadline: cold open, montage, obstacle, peak, release, end card | a narrated chronicle in tableaux: one land in two ages, rise, corruption, refusal, fall, ages, awakening | yes |
| Opening | a multiplane crane down over a night city in the rain, radio chatter | black and a far bell, then a line of gold light opening into a dawn panorama; the crane down follows | partly (both crane down over a plate) |
| Signature shot | the jump: freeze, white flash, impact frames, a painted still with a pan | the age falling: one locked panorama in time-lapse, the city sinking and another rising | yes |
| Camera path | tracking at speed, first person, low front, speed lines | slow pushes, locked holds, a lateral drift, one crane up, a tilt; no speed grammar outside the clashes | yes |
| Score shape | city-pop at 116 BPM in E♭, song form, one beat of silence | a chamber orchestra at 60 bpm in modal sections, two silences (one of them digital zero), a solo flute at the end | yes |
| Ending | the rocket lifts off; a warm close-up answers the first line; end card | a figure wakes in the dark; an ember rises; the place's name; a fade into play | yes |

Five of six differ; the opening shares only the crane, and its first image (the slit of gold light) is new.
