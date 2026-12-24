# Art direction

Single source of truth for the visual rules: style, palettes, proportions, animation, effects and the art pipeline.
UI styling: [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md). Files and licences: [ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md).

## Style `[IMPLEMENTED]`

- **Pixel art painted by code.** Every sprite, tile and backdrop comes from TypeScript painters in `scripts/art/`:
  sculpted figures for characters ([T-172](../features/T-172-the-living.md): limbs, plates and cloth lit from the upper
  left, with faces stamped by hand), hand-placed pixel grids for small things (`sprites.ts`, where each character in a
  string is one pixel) and procedural painters for terrain, skies and props. The same code always produces the same PNG bytes.
- **Low resolution, integer scaled.** The logical view is about 216 px tall and at most 560 px wide; the canvas is
  scaled by whole numbers only (R-V1). `[LIMITATION]` A fixed Resolution in Settings (D-061) adds a fractional
  nearest-neighbour scale on top when the window is not a whole multiple of it; Auto keeps whole numbers (accepted by the owner, Q-019, 2026-12-14).
- **The East Road.** [High Watch](../features/T-099-long-road.md) uses lit windows and arches
  to draw the eye east. One crescent stays fixed horizontally while four layers scroll beneath it.
  The eight sky palettes blend at biome boundaries. Birds and meteors respect reduced motion.
- **Vesperfen.** [T-085](../features/T-085-vesperfen.md) uses violet haze, cool jade stone rims, oxidised
  bronze and warm votives. The build painter fixes the scenery to the map. The runtime painter animates
  the water, cloth, hand bells and attack cues in whole pixels.
- **The carved world.** [T-170](../features/T-170-carved-world.md), D-139: ground, walls, buildings and props are
  carved as relief and lit from the upper left, so stone everywhere shares one light and one pixel. Each place has its
  own stone, its own night colour and its own landmarks; ornament gathers at doors, tops and landmarks and leaves the
  ground between them calm.
- **Shared palette rules.** The dark, moonlit Feilheim and its crypt, against sunlit Aurelheim. Both
  use the same proportions, outline logic and animation rhythm, so they read as one game.

## Palettes `[IMPLEMENTED]` (R-V2)

### Feilheim and the crypt: `P` in `scripts/art/palette.ts`

Nine base colours, with ramps derived from them "so all art shares one light":

| Name | Hex | Use |
| --- | --- | --- |
| abyss | `#08090D` | The deepest shadow, the page background |
| obsidian | `#101116` | Near-black surfaces |
| stone | `#1B1C24` | Walls, UI panels |
| ash | `#82818C` | Weathered stone, bone shadows |
| gold | `#C5A46D` | Accents, UI frames, relics |
| blood | `#873838` | Danger, wounds |
| mystic | `#665080` | Magic, souls, afterimages |
| ember | `#E88B42` | Fire, warmth, the player's light |
| parchment | `#E7DFCE` | Text, highlights, bone |

There are ramps for the night sky (8 steps), moonlit clouds and the moon. The same base colours are CSS tokens in
`src/styles/tokens.css`.

### Aurelheim: `A` in `scripts/art/aurelheim-palette.ts`

Ivory stone `#E8E3D1` · royal gold `#D4AF58` · sunlight `#F5DDA0` · sky blue `#83B8D5` · emerald grass `#547B43` ·
deep forest `#294C35` · water blue `#659DB6` · silver steel `#A7B3BD` · the Order's sky-blue cloth `#3C74A6` to
`#E2F0FA` (`CLOTH` in `aurelheim-paint.ts`, T-049) · **corrupted crimson `#A51F32`, used selectively**. Royal
burgundy `#733841` stays in the palette, but no sprite uses it since T-049 and no backdrop since T-050. The
characters, effects and props have coloured outlines: each part is edged in the darkest shade of its own ramp (`selout()`), not in the
charcoal-indigo ink `#1C1A24` they used before.

### Colour language

| Colour | Means | Where |
| --- | --- | --- |
| Red tint or glint (`#C45A47`) | "Danger, an attack is coming" | Skeleton and crow wind-ups, the hurt flash |
| Gold and ivory light | Royal or radiant magic | Aldric's pillars, orbs, the slash crescent |
| Crimson (`#A51F32` to `#FF5C6E`) | Corruption, the false light | Knights' visors, Aldric's eyes, Phase II |
| Ember orange | The player's side: shrines, flasks, warmth | Shrines, bonfire, flask, heal particles |
| Mystic violet | Souls, memory, afterimages | Soul pickups, dash ghosts |

New realms add a palette of their own, but keep these meanings.

## Proportions and sizes `[IMPLEMENTED]`

| Thing | Size |
| --- | --- |
| Tile | 16×16 px; a view is at most 15 tiles tall, and areas may be taller (T-053) |
| Hero | 40×36 px frame, the figure about 28 px to the top of the helm; 10×22 px collision body |
| Bonfire | 32×36 px |
| Items and icons | Inventory items 16×16; journey landmarks 24×24 |
| Scene layers | 960×270 px parallax strips (sky, far, far lights, mid, fog; Aurelheim: sky, far, mid, palace) |
| Atlases | Shelf-packed, 512 px wide (main 512×1200, Aurelheim 512×1341) |

Enemies are sized by role: crows smaller than the hero, skeletons and knights about hero height, the Guardian and
King Aldric much taller. A new enemy fits this scale.

## Animation `[IMPLEMENTED]`

- **The hero has 32 frames** (T-172): idle 6, walk 8, jump 2, fall 2, attack 4, dash 2, hurt 1, death 5, sit 2. More
  frames share the old time, so no animation lasts longer than it did.
- **Weight first:** the body goes down on contact and up on passing; cloth, hair and tails follow a step behind.
- **Few frames, strong poses.** Wind-ups hold a readable key pose, because the telegraph is the animation (R-C1). Short
  drawings lead into it and out of it (T-173, `src/game/combat/keys.ts`); they share the state's time.
- **Effects carry the motion**, all with [one brush](../features/T-173-the-living-second-pass.md#5-effects) in flat steps,
  never a soft circle:
  - the slash is a 3-frame crescent;
  - the dash leaves violet afterimages;
  - hits flash white (`#F6F1E6`) with sparks;
  - deaths burst into bone, feathers or embers.
- **Reduced motion:** effects stay, screen shake and wind-up shudder go (R-V4); Screen shake can also be turned off on its own in Settings (T-009).

## Light and atmosphere `[IMPLEMENTED]`

- **Crypt and delves:** a darkness overlay (`engine/light.ts`) with point lights (torches, lantern, pickups, foes),
  fourteen close bands of light, and a faint lit lip on every ledge, so the way stays readable (`RIM = 0.55`). The
  dark is never plain black: `ambience()` in `world/scenery.ts` gives each place its own (blue under the moon, red by
  the cinders), with its own dust, embers and mist, and fades from one stretch of the crypt to the next.
- **Light falls on things:** shafts through the windows, warm sheen on wet floors under a flame, contact shadows under
  ceilings and beside walls. Glow stays small round its flame; the carving must be seen through it.
- **Feilheim:** a moonlit sky, drifting ground fog, a vignette and lamps.
- **Aurelheim:** bright air with no fog, cherry blossoms and ambient life, a soft sunlit vignette.

## Rules for new art

1. Use the realm's palette. A new colour goes into the palette file with a comment, never inline.
2. Match the hero's scale and outline treatment. A new character is a `Figure` (`scripts/lib/figure.ts`) on the shared
   rig, at one art pixel to a world pixel, and follows the [seven rules of T-172](../features/T-172-the-living.md#3-rules-that-came-of-it).
3. Make silhouettes readable first. An attack's wind-up pose must read in silhouette alone.
4. Hit boxes follow the drawn art (R-C3), and tests measure them from the atlas. A warning is `dangerBox()` or
   `dangerRing()` (`src/game/world/warning.ts`), and a material is one of the kinds in [T-173](../features/T-173-the-living-second-pass.md#2-materials).
5. One realm, one look: tiles, backdrop and ambient life change together.
6. Canvas text uses the game's fonts. The "Wake up." echo uses the pixel font, Pixel Operator, at 14px: with its
   114% size-adjust that is its 16px design size, the size it draws sharpest at (`ECHO_FONT` in
   `src/game/systems/render.ts`, T-018). Aurelheim's knight barks use the same font and wrap between words to fit
   a narrow view (`BARK_FONT` and `wrapBark()` in `src/game/aurelheim/render.ts`, T-029).
7. Large areas stay calm. A gradient holds each colour as a solid band and dithers into the next only at the band's
   edge; light and haze are even translucent washes, not dot screens; and a tile's texture has no high-contrast mark
   that repeats in a visible grid. Aurelheim's sky, mountains, soil, road and walls follow this (T-043).
8. A parallax layer that repeats as the camera scrolls is painted on a canvas that wraps, so nothing is cut where one
   copy meets the next (`Wrap` in `scripts/art/aurelheim-scenes.ts`, T-050).
9. The interface is made of [its kit](../features/T-174-the-reliquary.md#2-the-kit), lit from the same side as the stonework.
10. An icon is a drawing in `scripts/art/icons/` (T-175), lit from the upper left and cut at 16, 24 or 48 cells. Show it at
    its own size or a whole multiple. Its rank shows in the work, never in a glow or a coloured ground, and it must read
    in a socket at 24 cells before anything is added to it.

## Scenery `[IMPLEMENTED]` (T-170)

1. New stone, wood, cloth or bone is relief in a `Carving`, lit by `lit()`. Do not paint light by hand beside it.
2. A material is a ramp of 7 or 8 colours from `scenery/ramps.ts` or the place's own painter, hue shifted from cold
   shadow to warm light. Noise only shades within a ramp (`rough`), never adds a colour.
3. A thing that stands in many places has several cuts; a natural ground has three paintings and none lies beside
   itself (`tests/scenery.test.ts`).
4. Far things lose contrast before they lose detail: what the player can stand on is always the strongest edge.
5. Scenery never changes what is solid. The picture follows the tile, not the other way round.
6. No two places share a wall, a skyline or a growth in other colours: a new place gets architecture and a landmark of
   its own (T-171).
7. Light on things comes from a source one can see, in its colour (`Firelight`). It is laid in flat steps over the
   finished picture and only ever adds.
8. What moves in still scenery moves a pixel or two, slowly, each out of step with its neighbour, and stands still with
   reduced motion. Nothing hangs where a thing of the game stands under it.

## Pipeline `[IMPLEMENTED]`

1. Edit or add a painter in `scripts/art/`, for example an entry in the sprite sheets of `adventure.ts` or
   `aurelheim-actors.ts`.
2. Run `npm run art`. It writes `public/art/*.png` and `src/generated/*.ts` (frame rectangles by key).
3. Reference frames by key in code (`'skel.walk.3'`, `'au.shrine.0'`).
4. Review with `node scripts/preview-art.ts`, which writes enlarged sheets.

The wanderer's look (D-036, T-044) is painted as layers in `scripts/art/hero-look.ts`: a cape, a body and a helm per
class, a bare head, faces and hair, each across all 32 hero frames, in `public/art/hero-look.png`. Hair and skin are
painted with the first ramp of `HAIR_COLOURS` and `SKIN_TONES` and recoloured in the game, so a new colour is a new
ramp, not new art. A new hair style, face, cape or class is a new layer; the build checks that the default layers
still rebuild the atlas's hero exactly.

The Cloakwright's stall (T-046) is painted in `scripts/art/cloakwright.ts` from the shared palette: a plum awning
with a gold trim, a sign with three gold studs, three capes on a rail and a wooden counter, 44 × 42. It gets its own
row at the bottom of the atlas, below every packed frame, so adding it moved no other frame.

The class skills' effects (T-048) are painted in `scripts/art/skill-fx.ts` and follow pixelfx's principles, as ideas
rather than code: colour from short palette ramps with a white-hot core, soft edges in 4 × 4 Bayer dither, every
directional effect painted facing right (the game mirrors it), ground effects standing on y = 0, and each act read as
wind-up, release, a freeze on hit and recovery. Light is added in the light pass, not painted in. Each class keeps to
its own colours: steel and gold for the Blade, teal for Wind, flame for Ember and ward blue for the Bulwark. The 26
frames (the crescent, a glint, the gale, the bolt, its burst and kindling, the ward, stun stars and four 12 × 12
icons) sit in rows below the stall, so no frame moved. The crescent's hit box is its painted bounds, checked by a test.

The skill tree's four new abilities (T-077, D-058) are painted the same way in `scripts/art/ability-fx.ts`, on a
sheet of their own with its own count pin (24 frames, packed after the tree's, none moved): Iron Gyre's ring of
steel and gold (`fx.gyre`, 4 frames, the half in front of the body with a white-hot head, and `fx.gyreback`, 3, the
far half dimmed to gold3 and gold1 through the dither and drawn before the wanderer, so a ring round a body passes
behind the head), Lingering Shade's teal tear and wisps (`fx.shade`, 3, the wisps on the body's flanks where they
show), Kindling Pillar's flame column standing on the floor (`fx.pillar`, 4, each side wavering on its own phase with a
fire3 rim on every row, the white-hot core kept low and out of the tip, small smoke puffs as it collapses), Warding
Bell's ward-blue dome (`fx.bell`, 3, symmetric and never flipped; its pane dithered across the full width after
mirroring, so the dither has no seam) and its knell along the ground (`fx.knell`, 2; also Ward
Riposte's pulse), four 12 × 12 icons on the class skills' plate and the tree's painted "2" slot tab. The shade's body and slash reuse the hero's and the blade's frames in the phantom tint. Each hit
box is the painted frames' opaque bounds (the gyre's full ring, the pillar's column, the knell), checked by tests.
Light comes from the light pass (the ring and the pillar), and no ability bursts more than 8 particles.

Aurelheim's characters, effects and props (T-049, D-040) are painted with `scripts/art/aurelheim-paint.ts`: short
ramps lit from the upper right (`dome` for helms, pauldrons and heads, `cyl` for plate, robes and stone, `limb` for
arms and legs), shades that band cleanly and dither only in a narrow seam (`tone`), and `selout()` for the outline.
Armour is steel, ivory and gold; cloth is sky blue; blades are two-tone with a lit edge and a gold guard. Since T-172
the Order and King Aldric are sculpted figures (`aurelheim-court.ts`) lit from the upper left, with the same names, colours and hitboxes. Crimson is the corruption's
alone: the knights' visor glints, Aldric's eyes, jewel and Phase II magic, and the king's clues among the props.
`tests/aurelheim-art.test.ts` checks these rules.

Aurelheim's backdrops (T-050, D-041) share that light. The six snow peaks are planes fanning down from each summit, lit
on the right and shaded on the left, under a snow cap with a smooth lower edge that runs further down the sunlit side
and along the ridges; a paler range stands behind them, and the valley air hazes every base in flat steps. The far
cliff at x = 676 is upright limestone with ledges and ferns; it carries the Sun Cathedral (a gilded dome between two
bell towers), so it never reads as a second palace beside the close-up one. The sun stands at x 340 of the sky, in
view from the first screen. `tests/aurelheim-scenes.test.ts` checks the sizes, the summits, the seam, the snow line,
the landmark, the sun and the palette.

### Icons `[IMPLEMENTED]` (T-065, D-050; remade in T-175, D-144)

Every item in the catalogue, and every skill, relic, blessing, currency, class, medal and trade, is sculpted in code with
`scripts/art/icons/sculpt.ts`. The first icons (T-065) were masks of 16 × 16 characters lit from the right; none are left.

- **A square of 24 units**, x to the right and y down. Solids go into it (`poly`, `blob`, `tube`, `ball`, `lathe`, `blade`,
  `gem` and others), each in a material: `of('iron', 'metal')`. No shape has a colour until `finish()` lights them all.
- **Light from the upper left**, like the scenery and the kit. Metal takes it in hard bands, wood along its grain, stone in
  chips, crystal in facets. `glint` is for the one point that catches it, `flame` and soul fire give their own.
- **Three sizes of one drawing:** 24 × 24 in a slot, 48 × 48 with the finer work it has room for, and 16 × 16 in the world.
  Never scale an icon by a fraction.
- **The outermost pixel stays clear** all round; the dark outline fills it, and nothing else does.
- **Ramps (`RAMPS` in `core.ts`):** one for each material tier (timber to gatesteel) and one for each supporting stuff. An
  icon has only these colours and the glint, so each item sheet stays one indexed palette of at most 256 colours.
- **Three grades by tier:** basic, fine and ornate. A higher grade is better made: a guard, an inlay, runes, a stone. It
  never glows and never has a ground of its own.
- **No two alike:** two items that would look the same differ in outline, not in hue alone.
- **Templates** are grouped in `scripts/art/icons/{gear,wear,build,home,rare,misc}.ts`, signs in `signs.ts` and `crafts.ts`.
  Look at them with `node scripts/art/icons/preview.ts <out.png> [scale] [1|2] [columns] [names]`.

`tests/item-icons.test.ts` checks the colours, the palette size, that each icon fills its cell, that painting is
deterministic and that the generated sheet matches the catalogue.

`[OPEN]` (Q-012) Painting every sprite in code is slow for large volumes of content. The proposal is to also accept
hand-made PNG sprite sheets (the repository already has a PNG decoder, `scripts/lib/png-decode.ts`), as long as they
are checked against the palette and the scale rules above.
