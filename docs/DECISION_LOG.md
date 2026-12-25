# Decision log

Single source of truth for decisions (`D-###`) and open questions (`Q-###`). A decision records what was chosen, why,
its consequences, and who approved it. Proposals that need the owner (CLAUDE.md rule 2) stay **Proposed** until the
owner answers; the linked `Q-###` asks the question.

**Statuses:**

- **Implemented**: in the code.
- **Approved**: the owner said yes, not built yet.
- **Proposed**: waiting for the owner.
- **Rejected** and **Superseded**: kept for the record.

## Decisions

| ID | Date | Decision | Status |
| --- | --- | --- | --- |
| D-001 | 2026-12-07 | Make the game a standalone project, extracted from the portfolio | Implemented |
| D-002 | 2026-12-07 | Vite replaces Astro as the build tool | Implemented |
| D-003 | 2026-12-07 | A title screen replaces the website | Implemented |
| D-004 | 2026-12-07 | "Open in portfolio" buttons open the live site in a new tab | Implemented |
| D-005 | 2026-12-07 | The art build paints only the game's art | Implemented |
| D-006 | 2026-12-07 | The owner's directive is the project's direction | Approved |
| D-007 | 2026-12-07 | Keep TypeScript, Canvas 2D and Vite; no engine switch | Proposed |
| D-008 | 2026-12-07 | Genre position: an action-platformer RPG with roguelite descents | Superseded by D-043 |
| D-009 | 2026-12-07 | Death model: the persistent world stays forgiving; descents put run rewards at risk | Proposed (Q-004) |
| D-010 | 2026-12-07 | Combat numbers ×10, hearts kept in the UI | Proposed (Q-005) |
| D-011 | 2026-12-07 | Three currencies: souls, realm materials, memory shards | Proposed |
| D-012 | 2026-12-07 | Feilheim's buildings become game services | Superseded by D-045 |
| D-013 | 2026-12-07 | Desktop wrapper: Electron with steamworks.js as the candidate, tested by a spike in M3 | Proposed |
| D-014 | 2026-12-07 | Seeded randomness for gameplay | Implemented |
| D-015 | 2026-12-07 | A realm module interface | Proposed |
| D-016 | 2026-12-07 | Save v1: versioning, migrations, adapter, backups, debounced writes | Implemented |
| D-017 | 2026-12-07 | The documentation system and its conventions | Implemented |
| D-018 | 2026-12-07 | Roadmap adaptation: v1 RPG systems in M2, depth in M3, the desktop spike in M3 | Superseded by D-043 |
| D-019 | 2026-12-07 | The vertical slice is Realm I: Feilheim and the Hollow Crypt | Superseded by D-043 |
| D-020 | 2026-12-07 | Ember is the ability resource (ember arts) | Proposed |
| D-021 | 2026-12-07 | Equipment slots, and relics in limited slots | Proposed |
| D-022 | 2026-12-07 | Souls double as experience (Kindling) with four attributes | Superseded by D-058 |
| D-023 | 2026-12-07 | Version control: local git repo on `main`, English imperative commits, one logical change per commit, no remote | Implemented |
| D-024 | 2026-12-07 | Proprietary licence (`LICENSE`, Yones Feili, all rights reserved); CV and portrait stay committed until Q-002 | Implemented |
| D-025 | 2026-12-08 | Foe registry: stateless `{ def: { kind }, create(x, y, ctx) }` entries per realm, open `FoeKind`, boss wiring kept in `Game` until D-015 | Implemented |
| D-026 | 2026-12-08 | Player controller extraction: move movement, jump, dash, swing, afterimages, animation and drawing into Node-safe `PlayerController` (`src/game/systems/player.ts`) behind `PlayerHost`, with `g.pc` harness alias | Implemented |
| D-027 | 2026-12-08 | Combat resolution extraction: move player health, damage, shove, die, `resolveBlade()` (foes) and `impact()` into Node-safe `PlayerCombat` (`src/game/systems/combat.ts`) behind `CombatHost`, with `g.combat` harness alias | Implemented |
| D-028 | 2026-12-08 | Pickups, drops and urns extraction: move pickups, soul magnet, flask/relic collection, drops, relic grants, pickup rendering/lights and breakable urns into Node-safe `Loot` (`src/game/systems/pickups.ts`) behind `LootHost`, with `g.loot` harness alias | Implemented |
| D-029 | 2026-12-08 | Traps extraction: move crumbling slabs, spike pits, timed spikes, pendulum helpers, pit return, safe-footing capture and slab/rim drawing into Node-safe `Traps` (`src/game/systems/traps.ts`) behind `TrapsHost`, with `g.traps` harness alias | Implemented |
| D-030 | 2026-12-08 | Arena and boss flow extraction: move shared arena phase/gates and Forgotten Guardian boss flow (lock-in, boss bar, `blockByBoss()`, shockwaves, `winBoss()`, portcullis/shock drawing and lights) into Node-safe `BossArena` (`src/game/systems/arena.ts`) behind `ArenaHost`, with `g.bossArena` harness alias | Implemented |
| D-031 | 2026-12-08 | Area grid and dynamic tiles extraction: move `cells`, `map`, `dyn`, `cracked`, `rims`, `illusoryFound`, pure `cellOfTile()` legend, tile scan, crypt rims, random groups, ground queries, hollow wall, illusory wall and dynamic-tile/rim drawing into Node-safe `AreaGrid` (`src/game/systems/area.ts`) behind `AreaHost`, with `g.grid` harness alias | Implemented |
| D-032 | 2026-12-08 | World renderer extraction: move tile/back-wall caches, backdrops, ceiling gradient, entity drawing, `frameKey()`, `tileHash()`, crypt darkness/glows, dynamic-tile dispatch, vignettes and ending overlays into Node-safe `WorldRenderer` (`src/game/systems/render.ts`) behind `WorldRendererHost` + `WorldRendererDeps`, with `g.view` harness alias | Implemented |
| D-033 | 2026-12-09 | Panel layout convention: `.g-panel-body` scrolls inside `.g-panel-frame` (`minmax(0, 1fr) auto`, keyboard-scrollable via `tabindex="0"`), the last top-level `.g-actions` row moves into a fixed `.g-panel-foot`, `.g-viewport` clips the canvas, and touch pads hide (cancelling held pads and suppressing `touchend` tap-through clicks) while a panel is open | Implemented |
| D-034 | 2026-12-09 | Pause menu, settings and menu components: HUD Menu button replaces Return to title and sound toggle; four volume sliders (`music`/`effects`/`ambience` buses into `master`, quadratic gain) + screen shake + reduced motion override stored in `yf:settings` (`yf:sound = 'off'` kept as mute request); reusable `widgets.ts` components and `pause.ts` three-view menu | Implemented |
| D-035 | 2026-12-09 | Gamepad support: standard-mapping Gamepad API reader with shared newest-listener poller, Xbox-named layout in play and menus (`GameUI.padNav()`), live device-used-last prompts (`prompts.ts`, `pad-prompt.png`), `<html data-pad>` focus rings, Begin by pad, and auto-pause on disconnect | Implemented |
| D-036 | 2026-12-11 | Classes and looks: four classes named for the skill branches (Blade, Wind, Ember, Bulwark) chosen at the start, each with an outfit, a helm and a small stat lean; hair, face, skin and capes as layers stacked over the atlas's hero frames | Implemented (T-044) |
| D-037 | 2026-12-11 | The main menu: Continue · New game · Settings · Credits replace the single Begin button; New game asks first and copies the old journey to a backup before writing the new one; save slots stay in M2 | Implemented (T-047) |
| D-038 | 2026-12-11 | The Cloakwright's stall: a stand at the end of the Smith's row sells the five capes for souls; one press buys and wears, owned capes are free to swap, and bought capes live in `yf:capes`, outside the journey, so a New game keeps them for the creator | Implemented (T-046) |
| D-039 | 2026-12-11 | A signature skill for each class on `R`, `LB` or `LT` and a touch pad, on a 5 s cooldown and ready from the start: Rising Arc (Blade), Phantom Step (Wind), Ember Bolt (Ember) and Shield Bash (Bulwark); full damage on bosses, who are never staggered or stunned | Implemented (T-048) |
| D-040 | 2026-12-11 | Aurelheim's five foes, their effects and its props repainted in the same sizes and frames: bright ivory, gold and sky-blue cloth in place of burgundy, coloured outlines in place of black, crimson kept for the corruption; the backdrops stay | Implemented (T-049) |
| D-041 | 2026-12-12 | Aurelheim's backdrops repainted in the same positions and sizes: layers that wrap without a seam, faceted peaks under a smooth snow line with a hazed range behind, the Sun Cathedral on the far cliff instead of a second palace, the sun in view, sky-blue cloth on the palace | Implemented (T-050) |
| D-042 | 2026-12-12 | "Start your adventure" redrawn in pixels: no boxed panel, the wanderer on a lit altar beside one panel of pixel tiles, every field naming its choice, trimmed text, fitting 1280 × 720 | Implemented (T-051) |
| D-043 | 2026-12-12 | The open-world direction: one handcrafted, interconnected Feilheim opened by abilities and knowledge, with seeded descents kept for later behind the Gate Below; the roadmap re-planned | Approved |
| D-044 | 2026-12-12 | Feilheim, far larger, to dig into and build on: the surface grown, strata below, terrain that can be dug and built on except the story's warded places; a vertical camera, a chunked world and Save v2 | Approved; digging and building in the story ended by D-148 |
| D-045 | 2026-12-12 | The town's buildings become services: the Guild's tasks, the Smithy, the Archive, Memories, a store; the portfolio panels go | Approved |
| D-046 | 2026-12-12 | The vertical camera: areas one view tall keep the fixed height; taller ones frame the floor underfoot 68% down the view, hold through jumps, follow falls with a look-ahead and keep the wanderer clear of the edges (`systems/camera.ts`, T-053) | Implemented |
| D-047 | 2026-12-12 | The chunked tile world: the tiles and the crypt's back wall are painted in chunks of 32 × 32 tiles as they near the view; the cells stay one array per area, a departure from the proposed per-chunk storage (`systems/chunks.ts`, T-054) | Implemented; the flat cells accepted by the owner |
| D-048 | 2026-12-12 | Crafting and the hand: tools and building blocks are made from gathered materials, rare weapons are found; the held item is used at a cursor within reach from a hotbar; the first dig site is the Old Well under Feilheim (`systems/craft.ts`, `dig.ts`, `hand.ts`, `world/well.ts`, T-055) | Implemented; ended in the story by D-148 |
| D-049 | 2026-12-12 | Save v2: the bag and hotbar, the forage picked up (by place), the items left lying and the player's terrain edits per area and chunk, encoded against the area as built with a hash of the chunk; a v1 save backed up under `backup:v1`; timestamped backups pruned to 3; warded air in the Old Well (`systems/save.ts`, `edits.ts`, T-056) | Implemented; four details are Claude's calls for the owner to confirm |
| D-050 | 2026-12-12 | The item catalogue and its art: about 12 material tiers × families of items, common weapons crafted and rare ones found, 16 × 16 icons painted by code; built as data and art: 530 items, 5 live and 525 planned, 530 icons (`data/catalogue.ts`, `scripts/art/icons/`, T-065) | Implemented as data and art; seven details are Claude's calls for the owner to confirm |
| D-051 | 2026-12-12 | The Undercroft: about 512 × 192 tiles, grown from the Old Well by the world painter (T-059) after Save v2 (T-056) | Implemented (T-059); removed by D-148 |
| D-052 | 2026-12-12 | Crafting v2 and the Undercroft as built: three stations set down as tiles (workbench, stone furnace, copper anvil), ores by depth gated by pick power, bricks of six materials, and a 512 × 192 Undercroft painted from a fixed seed around handmade pieces under the kingdom (`systems/craft.ts`, `dig.ts`, `world/paint.ts`, `world/undercroft.ts`, T-063, T-059) | Implemented; Claude's calls for the owner to confirm; removed by D-148 |
| D-053 | 2026-12-12 | Polish toward the genre's look and feel: a pixel game UI with no scrolling, forage set into the ground, a surface open world like Feilheim's with biomes, and a smoothness pass (T-067–T-071) | Approved by the owner; T-067, T-068 and T-069 implemented |
| D-057 | 2026-12-12 | The hotbar shows only where the hand can work: beneath the well and in the Wildlands (T-074) | The owner's call; the story has no hotbar since D-148 |
| D-056 | 2026-12-12 | The dig cursor stays on the mouse's tile within reach, aims toward the mouse past it, and shows only where it means something, as pixel corners (T-073) | Claude's call, on the owner's report; the story has no dig cursor since D-148 |
| D-055 | 2026-12-12 | Every word in the pixel type, and the world behind the title screen (T-070) | Claude's call under D-053 |
| D-054 | 2026-12-12 | The Wildlands: the surface world joined east of the town by the East Road, 1280 × 112 tiles in the kingdom's art, three biomes (the Reach, the Ashwood, Frostfell) (T-069) | Claude's call under D-053 |
| D-139 | 2026-12-23 | T-170, the owner's request: "the exact same game, but with dramatically better graphics", worked on without asking. Chosen on the way, each reversible: scenery is carved as relief and lit from the upper left, by painters in `scripts/art/scenery/`, onto six sheets of its own; the old painters and their atlas frames stay as they were, and still draw when the sheets are absent; each place has its own stone and its own colour of dark; Aurelheim stays bright; characters, foes and effects are not repainted. One light and one way of making stone lets every place differ and still belong. The game loads 1.6 MB more art, and a new tile letter or prop needs a painting on the sheets (`tests/scenery.test.ts` says which is missing). | Implemented ([T-170](features/T-170-carved-world.md)) |
| D-140 | 2026-12-23 | T-171, the owner's request for a second, harsher pass over the same scenery, worked on without asking. Chosen on the way, each reversible: Vesperfen, Aurelheim and the shops are carved like the rest, and Aurelheim stays bright; light is laid on the finished picture in the colour of its source, in flat steps, and never darkens a room; small movements are a function of the clock, found from the tiles, and are never read by the game; nothing hangs over a thing of the game; the East Road's far tiles are painted a slice to a frame. The game loads 1.1 MB more art. | Implemented ([T-171](features/T-170-carved-world.md#5-the-second-pass-t-171-d-140)) |
| D-141 | 2026-12-23 | T-172, the owner's request to redraw every living sprite, "a visual remaster, not a gameplay redesign", worked on without asking. Chosen on the way, each reversible: one art pixel stays one world pixel, so nobody grew in resolution, only in drawing; bodies are sculpted from limbs, plates and cloth and lit by one light (`scripts/lib/figure.ts`), with faces stamped by hand; extra frames share the old time; a blade is drawn as long as its attack box; the horrors, vermin, wretches and banes keep their art, which already met the bar; the hair colour Ash became warm, for grey hair read as a helmet. The game loads 1.4 MB more art. | Implemented ([T-172](features/T-172-the-living.md)) |
| D-143 | 2026-12-23 | T-174, the owner's brief for a complete visual remaster of the interface, "not a gameplay redesign", worked on without asking. Chosen on the way, each reversible: every frame, button, slot and bar is one of a set of drawn parts painted by `npm run art`, not CSS boxes; titles and buttons are set in a pixel typeface made in this project (Oathstone), so nothing was downloaded; on large screens a window grows as one piece, text and all, in steps of a whole pixel; speech stands at the top of the picture, a champion's bar at the bottom, and the key tips move out of its way; the bar marks where the fight turns; destructive buttons and the leading button share crimson, and the first are always asked again; Jersey 10 stays with the game and its credits. | Implemented ([T-174](features/T-174-the-reliquary.md)) |
| D-144 | 2026-12-23 | T-175, the owner's four briefs for a second and stricter pass over the interface, worked on without asking. Chosen on the way, each reversible: a control's role is told by its shape first and its colour second; icons are sculpted once and cut at 16, 24 and 48 cells, so no icon is ever scaled by a fraction; rank shows in an icon's workmanship, with no glow or coloured ground; one press has one sound, the most telling one, and moving with the mouse is silent; a window closes for the hand at once and fades for the eye in 130 ms; capes are drawn over the coat instead of behind it; the Colosseum's cards are filmed from the game, not drawn apart. | Implemented ([T-175](features/T-175-the-reliquary-second-pass.md)) |
| D-145 | 2026-12-24 | T-176, the owner's brief for a large sandbox expansion with full creative freedom, worked on without asking, with the story, the Colosseum and the starting city protected. Chosen on the way, each reversible: the sandbox is **the Hearthwild**, worlds of their own behind one new line in the main menu, not a change to the East Road or the Old Well; its one idea is the *Remembering* (light brings a forgotten land back, the lost buy back what you dig up, and whoever you help stays); it runs in a class of its own, loaded only when a world is opened; its worlds are kept in IndexedDB, never beside the journey's save; terrain is saved whole, so a later generator cannot harm a world; its items, coin and progress are tables of its own that borrow pictures from the catalogue; dying costs what you carried, which waits where you fell; hunger is not a meter, food is a help; the ember is the one thing to mind. Added in the four passes of the same day, also reversible: seasons change picture, crops and guests but never lock anything away for good; rarity is derived, not typed; a piece of furniture may be changed for another of its sort where it stands; the soundscape is made in the browser, without files, and only while sound is on. | Implemented ([T-176](features/T-176-the-hearthwild.md)) |
| D-146 | 2026-12-24 | T-177, the owner's brief to re-evaluate the sandbox from a first-time player's side ("too confusing", "there is too much happening"), with full creative freedom and the story, the Colosseum and the starting city protected; worked on without asking. Chosen on the way, each reversible: one aim at a time on one line of 19, shown by a plaque and a flame in the world instead of a list; no tutorial, the key to press is drawn at the place until it has been used once; parts of the interface, events and dangers appear when they first have a use and never go away again, and looking for one early opens it; the Hearth takes what it needs bit by bit, and its light answers at once; ready-made houses beside free building; the first day without happenings and the first two fires without Tides; nothing taken out of the game, only put off; worlds made before keep everything open and their land as it was. | Implemented ([T-177](features/T-177-the-first-hour.md)) |
| D-147 | 2026-12-24 | T-178, the owner's two briefs to judge the sandbox again as if somebody else had made it, to simplify it without new features or explaining text, and to score it honestly; worked on without asking. Chosen on the way, each reversible: the flame leads down the Well step by step; down alone drops through a walkway; the first pair of keepsakes is certain (the chests change contents, none is made or lost) and their owner takes both in one night; the first neighbour accepts any bed; by day a bed lets one rest until evening; after a fall the way back to what was dropped comes before every other aim, for a day; every station in the light counts as at hand; anvil, copper pick and the Hearth's fourth size cost less; windows lose what has no use yet; what is needed but lies in a chest out of reach is fetched, so the storehouse keeps its worth; a full bag is named before the next chore; what the house asks for is only set down in the light; the first Tide of a new world is half as large, and falling in it burns away what stands near, once; nothing is out of favour at the stall before a new world's eighth sale; a house needs its light from end to end. Numbers of worlds from before follow the same tables; what they had reached stays reached. | Implemented ([T-178](features/T-178-the-hearthwild-looked-at-again.md)) |
| D-149 | 2026-12-25 | T-180, the owner's request after trying the online test: "make it so you can play story mode and Hearthwild together, but everything has too work smoothly". Up to four play the whole story or one Hearthwild together, in the desktop game; this answers the question D-121 left open. Chosen on the way, each reversible: the road is the host's and a guest's own journey is never moved, but guests keep everything they earn (in the test nobody kept anything); in a Hearthwild the world, the purse and the days are the host's, and friends' bags wait in it; every game runs its own player, and in the Hearthwild its own surroundings, so nobody waits for the line; one can invite from the pause menu without going back to the title; bosses, keepers and the Tide grow with the company; friends' names are lettered over the picture and not in it; `net/places.ts` is removed, since no place is closed any more; `PROTOCOL` 3 and Hearthwild saves version 2 | Implemented ([T-180](features/T-180-playing-together.md)); not yet tried from two homes |
| D-148 | 2026-12-25 | T-179, the owner's request: "the building etc should only be available in the Hearthwild … Nothing with building should be in" the story. Nothing is dug, set down, gathered or crafted in Feilheim, on the East Road or anywhere else in the story, and nobody goes down the Well. This ends D-048, D-051, D-052, D-056 and D-057 in the story, the digging and building of D-043 and D-044, and D-054's forage; the East Road itself, the exploration and the gates of D-043 stay. Chosen on the way, each reversible: the Well stays as scenery; the bag screen becomes an equipment screen on the same key, because armour, capes, relics and skills live there; the gate towns sell relics and works only; what an old save holds of all this is kept and no longer shown, with no souls paid for it; experience from digging is gone; the online test needs both games on this side of the change (`PROTOCOL` 2). The modules and tests that served only this were removed, not left unused; they can be brought back from `5f033a3`. | Implemented ([T-179](features/T-179-the-story-builds-nothing.md)) |
| D-142 | 2026-12-23 | T-173, the owner's five briefs for a second, harsher pass over the living: materials, monsters, movement, effects, art direction. Worked on without asking. Chosen on the way, each reversible: the horrors, vermin and wretches, which D-141 had kept, are drawn anew; everything that burns, drips or sweeps is painted with one brush in flat steps (`scripts/lib/heat.ts`), without soft circles; every blow is warned of by one mark; what the bosses throw comes off a sheet instead of being drawn with rectangles each frame; drawings between the key poses are chosen by the clock and lengthen nothing; the banes keep their art. The game loads 0.5 MB more art. | Implemented ([T-173](features/T-173-the-living-second-pass.md)) |
| D-138 | 2026-12-23 | T-167, the owner's request: the main menu redesigned, same components, extremely beautiful, unique and detailed. Made without asking, each reversible: the title now shows the Forgotten Guardian grown to a mountain in place of the castle; the menu is a carved stone at the left with its words left-aligned; the logo's middle I is his sword; everything shares one pixel, a whole number of device pixels; the golden hours last longer than noon and midnight; the Guardian ships as a baked 169 KB light map | Implemented ([T-167](features/T-167-the-vigil.md)) |
| D-137 | 2026-12-22 | T-165, the owner's request: a brand-new, unique attack for every boss, made from scratch with PixelFX, readable, honest and fair, and seen in the Colosseum. Made without asking, each reversible: each bane is one more art, the last of its boss's kit so that online art numbers hold, with a motion of its own (`bane`) whose shape lives in its own module; its pictures are PixelFX animations baked by hand into one sheet, as the other bake scripts do, so PixelFX is no runtime dependency; a boss shows its bane among its first two arts of a fight (`ART_RULES.baneBy`; opening with it every time slowed the rings' pace); no two banes share a pattern and none is one of the fifteen motions the arts had; the fairness search is shared in `tests/lib/survive.ts` and also takes a room's walls. | Implemented |
| D-136 | 2026-12-20 | T-164, the owner’s wish to make the source private without cutting players off from updates. Releases go to a public repository that holds no source, and the game asks that one. For the move each release is published in both repositories, so installations made before it find one more update at the old address, and that update carries the new one. The source repository must stay public for some weeks after the first such release: a player who does not start the game in that time stays on their version. A private repository also has a monthly limit of build minutes, and Windows builds count double. |
| D-135 | 2026-12-20 | T-162. Give the host one seeded movement plan per arena champion. Each family applies it in its own movement states. | Keep world encounters intact. Released arts already hold world coordinates, so vermin can move after release while the marks stay put. Existing fighter snapshots carry the visible motion. |
| D-134 | 2026-12-20 | T-161. Stage the 25 entrances inside the existing 1.9-second introduction and hold the fighters until the bell. | The owner requested individual entrances and crowd reactions. Keep visual movement separate from collision positions and use the existing bout announcement online. |
| D-133 | 2026-12-20 | T-160. Drive the crowd beat from champion health and cast one or two spectators per run with local cosmetic randomness. | The owner wanted the finish to build audibly and the jokes to vary each game. Short sounds avoid a persistent loop. |
| D-132 | 2026-12-19 | T-157. Give the Colosseum audience its own spectator poses. Observe bout events and health changes locally. | The owner wanted the skeletons to react to the fight. Keeping the reactions cosmetic preserves combat timing and avoids network traffic. |
| D-131 | 2026-12-18 | Show only the current class on nine cards using the Colosseum painter. Retain all saved ranks and slots until explicitly changed. | The owner requested a simpler, image-led screen with the same cards as the Colosseum. |
| D-130 | 2026-12-18 | T-153, the owner's request: platforms in the Colosseum, a few bosses that jump them, and a ladder that scales boss by boss with abilities that can be dodged. Made without asking, each reversible: four one-way ledges in two tiers and Down + Jump to drop, which works on every one-way ledge in the game; five bosses change level; staying power, pressure, the pit and what a touch costs now move bout by bout and never two at once; a graze costs one heart until bout 21; the pit waits for the champion's art; five arts are slowed, two of which (the stalker's needles, the Devoured God's mouths) also meet you outside the Colosseum; no warning under 0.5 s anywhere. The numbers come from the code and bots, not from play. |
| D-129 | 2026-12-18 | T-152, the owner's request: a death screen in the Colosseum with a message for each boss. Made without asking, each reversible: the words YOU DIED; the 25 lines; it holds 5 s (the respawn was 2.3 s) and a key ends it after 1.2 s; a lighter screen for whoever waits on their company online; the Colosseum only. |
| D-128 | 2026-12-17 | T-151, the owner's request: abilities no two bosses share, far harder fights that a good dodger can survive, and King Aldric unbelievably strong. Made without asking, each reversible: the old marked volleys are retired everywhere, not only in the Colosseum; bosses in the world press less than those in the rings; Aldric moves from bout 19 to the last, with 900 damage to take; his duel in Aurelheim is left alone; webs, poison and the like can hold you, but never twice in a row, and poison never kills. |
| D-127 | 2026-12-17 | T-150, the owner's request: the bosses sprint at whoever they fight, on legs that move. Made without asking, each reversible: the run itself harms nobody and the marks keep their time, so it adds pressure and not unfair blows; those without legs glide faster instead; the Guardian and King Aldric run as well, against the king's calm in the story, which he keeps for the end. |
| D-126 | 2026-12-16 | T-148, the owner's request: a beginner's kit in the Colosseum, and one of four random cards with a skill point after each boss, lost when the run is. Made without asking, each reversible: one card of each suit in every deal; the class and look are kept; every run starts at the first bout, so the second gong of D-124 is gone; champions need 18–640 damage instead of 18–340; the limit of 3 damage a hit on bosses does not hold there; the slowest player is waited for 75 s. |
| D-125 | 2026-12-16 | T-147, the owner's request: a camera zoom setting. Whole-number scales only, so pixels stay even. Places painted one view tall gain width, with their sky and soil carried on into the dark rather than black bars. Normal stays the default. |
| D-124 | 2026-12-16 | T-146, the owner’s request: a Colosseum with every boss, easiest first, and the most disgusting last. Made without asking, each reversible: the order and the numbers; a fall ends the run but the deepest ring reached stays open; XP only for a bout’s first win and 35 % of the souls after it, so T-142’s hard economy holds; the story’s bosses open nothing here; King Aldric can be beaten here, which he cannot in the story; the gate took a dead tree’s place. |
| D-123 | 2026-12-16 | T-144, the owner's request: a permanent waystone in each land of the East Road. Made without asking, reversible: a stone must be touched once, heals nothing and is no checkpoint, so T-142's few rests keep their weight; travelling to a stone or a friend no longer refills hearts. |
| D-122 | 2026-12-16 | The owner's choice: the online test (T-143) goes into the released desktop game for every player, not into a program of its own. So the window may now reach two MQTT brokers, Cloudflare's STUN server and the other players; every other address stays shut, and nothing is asked before a player opens or joins a world. Capes bought in a shared world are not kept. The test's own program was dropped. |
| D-121 | 2026-12-16 | T-143, the owner's request: a four-player online test, against the vision's "no multiplayer" until the owner decides on co-op. Made without asking, each reversible: it is kept out of the released game and saves nothing; public MQTT brokers introduce the players and WebRTC links them, with no relay; the first player in a place keeps its foes; only the town, Hartgate, the Undercroft, the East Road and the delves are open. No runtime dependency was added. |
| D-120 | 2026-12-16 | T-142, the owner's request: relics leave chests and bosses and are bought (650 souls or more); far fewer rests; blows of 1–3 hearts; rarer flasks and armour; more, dearer smiths' works. Made without asking, each reversible: what gave a relic pays 110 souls; armour in the bag costs 180 and 480 (was 35 and 95); delve doors do not heal; the road's fires went from five on its far third to four along all of it; a cleared keeper road's skill point comes from its seals, not its relic. |
| D-119 | 2026-12-16 | T-139 gives the Far Road's bosses music during the fight, which D-066 had ruled out for arena bosses so telegraphs stay clear. Arena bosses keep their silence. Voices may hum, never sing words. The pause menu has its own song and a warm blur. | The owner asked for an intense song per boss, a calm and nostalgic pause menu, and humming at most. The effects bus is untouched, so attack sounds keep their level; the balance is for the owner's ear. |
| D-118 | 2026-12-16 | T-138 takes the Wildlands from 5120 to 8320 columns with five lands, one fixed boss each, all harder than the last. A rising health floor from column 2800 keeps every boss at least as tough as the one before it. Watchfires use the existing boolean flags, so the save version stays. Claude's calls, all reversible: names and lore, the numbers, the watchfires, the 2600-column compass window, the lowered camera in these fights. | The owner asked for more bosses, a longer road, harder the further out, scary designs and original PixelFX attacks. The watchfires were added because the last boss is over twenty minutes' walk from town. |
| D-117 | 2026-12-16 | T-137 inserts four keeper roads between towns and realms. Store individual seal flags and derive four bonus points from permanent relics. Cleared and looted roads become direct crossings. | The owner requested longer, harder realms and original PixelFX enemies. Separate approaches preserve existing terrain, boss arenas and saved coordinates while reducing repeat travel. |
| D-116 | 2026-12-15 | T-136 expands Realm I's Hollow Crypt to 288 columns (preserving cols 0–108, existing shrines/relics and `atlas.png`), adds three Ember Order foes (Ashen Acolyte, Crypt Wraith, Oathbound Sentinel) on a dedicated `crypt-foes.png` sheet, upgrades the Forgotten Guardian to 40 HP with six attacks (Ember Leap Slam, Ashfall Pillars, Crucible Nova alongside Slam, Sweep and Charge), and bakes 19 scratch-authored PixelFX animations into `src/game/world/crypt-fx.png`. | Owner requested expanding the First Realm with harder exploration, new foes with unique PixelFX effects, and a harder boss with new scratch-authored PixelFX attacks. |
| D-115 | 2026-12-15 | T-135 uses signed side-by-side installations and a verified relaunch to preserve the original shortcut and offline fallback. | Owner requested automatic Electron upgrades for players. |
| D-114 | 2026-12-15 | T-134 automates tested releases on main using a branch-restricted signing environment and a draft for upload verification. | Owner requested hands-free publishing on push. |
| D-113 | 2026-12-15 | T-133 distributes signed game content through the public game repository. Only the launcher checks GitHub. Keep the bundled game for offline recovery. | Owner requested updates at launch from the same repository. |
| D-112 | 2026-12-15 | T-132 shares game source across web and Windows. The desktop build retains its storage and privacy boundary. Mouse aim is independent of travel and committed actions keep their direction. | Owner requested automatic local Windows updates and facing the cursor. |
| D-096 | 2026-12-15 | T-119 keeps the title music on the shared WebAudio bus with a shorter entrance and adds paired cittern strings and a bowed viol. | The owner requested a new dark tavern instrumental. |
| D-095 | 2026-12-15 | [Facing the castle](features/T-110-living-title.md#facing-the-castle-t-118-d-095) paints a rear view over the saved sprite and places the cape across the back. Terrain uses nearest-neighbor sampling again. | Owner wants the character watching the castle and prefers sharp mountains (T-118). |
| D-094 | 2026-12-15 | [The saved wanderer](features/T-110-living-title.md#the-saved-wanderer-t-117-d-094) shares the game sprite layers and uses the cliff as an anchor. The title reads the same parsed save as Continue. | Reflect the player’s actual appearance and equipment without maintaining a second armor atlas (T-117). |
| D-093 | 2026-12-15 | [The night watch](features/T-110-living-title.md#the-night-watch-t-116-d-093) uses the existing scene clock and parallax layers. Generated pixel plates sit behind native button labels. | Preserve the seasons, motion preferences and menu controls while refreshing the artwork (T-116). |
| D-092 | 2026-12-15 | [Keepers at work](features/T-113-gate-towns.md#keepers-at-work-t-115-d-092) use a distinct look per room and a work cycle per trade. Service remains available throughout. | Owner requested unique, animated indoor NPCs (T-115). |
| D-091 | 2026-12-15 | [Gate town interiors](features/T-113-gate-towns.md#enterable-buildings-t-114-d-091) put the keeper in immediate reach. Street life is decorative. | Owner requested enterable buildings and a direct service experience (T-114). |
| D-090 | 2026-12-15 | [Gate towns](features/T-113-gate-towns.md) before each realm with a shared Guild ledger. The final services sit outside Aurelheim. | Owner requested local quest and smith buildings. Implemented in T-113. |
| D-089 | 2026-12-15 | Stjernheim is Realm III, between Vesperfen and Aurelheim (now Realm IV). Sorenna's fall opens Aurelheim on every save. Secrets, trials and elites keep it engaging, with no deceptive design (T-111) | The owner's request and answers; implemented (T-111) |
| D-088 | 2026-12-15 | The title screen is a living scene painted in code, with slow days and four seasons behind the menu (T-110) | The owner's request; implemented (T-110) |
| D-087 | 2026-12-15 | Derive bonuses from four matching worn pieces. Legendary powers accompany either skill slot and share its cooldown. | [T-109](features/T-107-armor.md) keeps class mixing and existing controls. |
| D-086 | 2026-12-15 | Give each class one suit per rarity. Prioritize missing class pieces for Rare and higher rolls. | [T-108](features/T-107-armor.md) keeps the original drop rates and free mixing across classes. |
| D-085 | 2026-12-15 | Wear one piece per slot on any class. Affinity improves skill recovery. Keep capes cosmetic and reserve three grades for drops. | [T-107](features/T-107-armor.md) keeps equipped gear outside the material bag. |
| D-084 | 2026-12-15 | Show the outdoor route as a west–east compass with a teal player marker and original pixel landmarks. Default to the nearest place and allow hover to inspect another. | T-106 uses existing area positions and horizontal tile distances. |
| D-083 | 2026-12-15 | Select a scene from a single pixel-art strip when the HUD's place name changes. Keep a consistent teal XP gauge below it. | T-105 keeps the HUD aligned with named regions and avoids loading images on each crossing. |
| D-082 | 2026-12-15 | Keep the East Road skyline level. Let the player cross short steps without moving the camera, with room for jumps and falls. | T-104 reduces motion on rolling terrain. |
| D-081 | 2026-12-15 | Give the East Road one steady crescent across eight dusk palettes. Place High Watch and its bridge on the scrolling hills at the entrance. | T-103 makes the distant east inviting without changing the playable terrain. |
| D-080 | 2026-12-15 | The bag owns its theme for the lifetime of the panel. The world stays stopped while the shared audio clock plays, so crafting never restarts the song. | T-102 |
| D-079 | 2026-12-15 | Use original wood and bronze panels for crafting, gear, stats and storage. The two gauges show health and XP. Equipment uses existing slots and relic ownership. | T-101 adapts the supplied inventory reference to the game’s progression and controls. |
| D-078 | 2026-12-15 | Send left click through the existing strike buffer and reserve the right mouse button for the hand. | T-100 allows attacks even when a pick or block is selected. |
| D-077 | 2026-12-15 | The East Road goes four times as far through five new lands, with six new foes that grow denser eastward, three rare bosses that appear at their sites on some visits only, and a painted backdrop per land that never repeats (T-099) | The owner's request; implemented (T-099) |
| D-076 | 2026-12-15 | Start new character creation bareheaded and preserve the helmeted legacy fallback. Store optional name, eyes and dye on the existing look. Recolour individual layers on selection and play startup. | T-098 adds personal expression while keeping old saves and class balance intact. |
| D-075 | 2026-12-15 | Bake the realm plaque as four small pixel assets. Use a nine-slice frame and reserve a separate combat row. Keep the existing 64 XP steps across a flexible bar. | T-097 replaces the plain location panel and protects the combat readout on compact screens. |
| D-074 | 2026-12-14 | Store per-browser keyboard bindings separately from the adventure. Confirm occupied keys by pressing again to swap. Keep Escape and menu navigation fixed. | T-096 lets players remap gameplay from title and pause without losing access to settings. |
| D-073 | 2026-12-14 | Tune direction changes and reward a grounded dash into a jump and a connected swing. Preserve base travel speeds, vertical jump arc, attack timing and cooldowns. | T-095 improves responsiveness while preserving existing routes and combat windows. |
| D-072 | 2026-12-14 | Pair each keystone with an independent slottable ability at the same price and gate. Keep the two slots, XP budget and earlier choices. | T-094 adds more ways to specialize without increasing the number of simultaneous actions. |
| D-071 | 2026-12-14 | Offer a second tier-four ability in each branch. Author skill effects from scratch with PixelFX core drawing functions. Keep existing combat timing for earlier abilities. | Owner requested more skills and original PixelFX artwork, T-093 |
| D-070 | 2026-12-14 | Give each skill a unique pixel icon and each branch an illustrated shrine. Show growth with candlelight alongside readable counts. Preserve the T-092 layout and gameplay. | Owner requested a dark fantasy redesign, T-078 |
| D-069 | 2026-12-14 | Give the skill tree more space and permanent labels. On smaller screens scroll the board and details separately. Touch previews before spending. Keep prices, gates and save format. | Owner requested a larger and easier to read tree, T-092 |
| D-068 | 2026-12-14 | The map is an illustrated parchment world map painted in code, with the places on it as markers (towns, services, rest points, bosses, portals, ways down), names lettered on the map, haze over regions not yet reached, where you are, the next step, a card with fast travel, and zoom and pan; it replaces the travel list (T-091) | The owner's request; implemented (T-091) |
| D-067 | 2026-12-14 | Give the title its own dusk scene and gilded lettering to draw attention to the leading action. Keep the T-047 menu flow and replace T-070 scrolling on the title only. | Owner requested a dark fantasy pixel RPG menu, T-090 |
| D-066 | 2026-12-14 | Music: an original theme for each realm (Realm I above ground and the same theme from below in the crypt and caves, Realm II Vesperfen; Aurelheim keeps its own score) and a catchy tavern theme for the title, synthesised live like every sound, low under the game and silent in boss fights (T-089) | The owner's request; implemented (T-089) |
| D-065 | 2026-12-14 | Increase Vesperfen pressure through speed, shorter rests and a one-hit ward on every Maera cast. Keep checkpoint safety, HP, rewards and damage unchanged. | Owner requested higher difficulty, T-088 |
| D-064 | 2026-12-14 | Bake five PixelFX effects offline for Vesperfen. Use existing foe states to time the sweep, low orb and high recall. | Owner's PixelFX request, T-087 |
| D-063 | 2026-12-14 | Maera rewards baiting and timed movement. One hit during a long cast raises a visible ward until recovery. Preserve health, damage and rewards. | Owner requested new moves. The first scripted comparison favoured repeated attacks over dodging. T-086 |
| D-062 | 2026-12-14 | The Guardian opens Vesperfen. Maera opens Aurelheim. Both flags required even on returning saves. | Owner's realm expansion, T-085 |
| D-061 | 2026-12-14 | Display settings in the browser: a Fullscreen switch (live, never stored) and a Resolution choice (Auto · 1280 × 720 · 1600 × 900 · 1920 × 1080, stored in `yf:settings`) that lays the whole game out in one frame at that size and scales it to fit, centred on black; Auto is the old behaviour, and touch screens always use Auto (T-083) | The owner's request; implemented (T-083) |
| D-060 | 2026-12-13 | An opening film before the first adventure: *The Fall of the Golden Crown*, about 95 s, narrated, drawn in code as painted anime tableaux (not the game's pixel art), played once after the creator's Begin, with skip, pause, captions, a text fallback and a replay from the title (answers Q-012 for the film) | The owner's call; implemented (T-082) |
| D-059 | 2026-12-13 | The Warding Bell turns hazards' blows too, for Tolls and its ward heart (answers Q-018) | The owner's call; implemented (T-077's code, pinned by a test in T-081) |
| D-058 | 2026-12-12 | Growth by XP and levels, and the skill tree: XP from foes, digging, ore and discoveries; a skill point per level and per boss; the four class skills are the tree's roots; respec costs souls; Save v3 (supersedes D-022, answers Q-016) | The owner's call; step A implemented (T-075), steps B and C approved (T-076, T-077) |

### D-001: A standalone game project

- **Approval:** the owner asked for it, in their words: "add the game in this website into another folder … only
  the game".
- **What:** the portfolio's Adventure Mode (repository `YonesF/Portfolio`, branch `redesign-dark-fantasy`, commit
  `e6b192b`) was copied into `Tale of Feiliheim`.
- **Consequences:** two copies that do not sync. Fixes in one do not reach the other.

### D-002 to D-005: Extraction choices

- **Approval:** made by Claude during the extraction, reported to the owner, not reviewed separately.
- **D-002:** the game needs no site framework, and Vite was already Astro's bundler. The cost: base-URL handling
  moved to `import.meta.env` (TD-020).
- **D-003:** a title screen with Begin. "Return to title" and Esc lead back to it *(updated in D-034: Esc now opens the
  pause menu, and Return to title lives inside the pause menu and the map)*.
- **D-004:** panel buttons link to `https://yonesf.github.io/Portfolio/` in a new tab, instead of scrolling a page
  that no longer exists. Revisit with Q-002 (TD-008).
- **D-005:** no `sharp`, no website art. The game's PNGs are byte-identical to the portfolio's.

### D-006: The owner's directive

- **Approval:** the owner pasted the directive on 2026-12-07.
- **What it sets:** the goal (a commercial roguelite RPG for Steam), the 11 design pillars, the documentation
  structure, Phases 0–9, priorities P0–P4, the Definition of Done, and the rule that major changes need approval.

### D-007: Keep the stack

- **Why:** the code works, the feel is tuned and tested, iteration is fast, and there are no runtime dependencies.
  The directive forbids unnecessary rewrites.
- **Rejected alternatives:** moving to a commercial engine (a full rewrite, losing the procedural art pipeline and
  the tests). Adding a 2D framework such as Phaser or PixiJS (a new dependency with little gain over the existing
  engine).
- **Consequences:** a desktop wrapper is needed for Steam (D-013). Performance on the Steam Deck must be measured
  (T-012, the M3 spike).

### D-008: Genre position (Q-003)

The persistent, handcrafted world keeps today's rules. Each realm's dungeon becomes replayable descents assembled from
handcrafted chambers. Details: [PROJECT_VISION.md](PROJECT_VISION.md) and [design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md).

**Superseded** on 2026-12-12 by [D-043](#d-043-the-open-world-direction-t-052): the open world is the game, and the
descents become its optional layer behind the Gate Below.

### D-009: Death model (Q-004)

- **Persistent world:** respawn at the last shrine, nothing lost. This is today's behaviour.
- **Descents:** death ends the run. Blessings, curses, run relics, and unsecured items and souls are lost. Resting
  at a shrine secures them.
- **Two options for souls:** A, an Ember Remnant you can recover (recommended), or B, a fixed share is lost.
- [design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md#death-in-a-descent-d-009-waiting-for-q-004).
- **Since D-043** the open world is most of the game, so Q-004 now asks about death there: the Ember Remnant for the
  souls the wanderer carries ([design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md#death-in-the-open-world-proposed-q-004)).
  The descent rules above wait for M5.

### D-010: Number scale (Q-005)

- **What:** multiply all internal health and damage by 10. Hearts stay in the UI (1 heart = 10).
- **Why:** today's 1–2 damage and 1–44 HP leave no room for modifiers, critical hits or upgrades.
- **Consequences:** a one-time rescale in the balance data (after T-004) and tests that pin the new values. Saves are
  not affected, since they hold no health.

### D-011: Currencies

Souls are the primary currency and, with D-022, experience too. One material per realm. A rare currency, "memory
shards" (a placeholder name). [design/ECONOMY_AND_MERCHANTS.md](design/ECONOMY_AND_MERCHANTS.md).

### D-012: Hub services (needs Q-002)

| Building | Service |
| --- | --- |
| Blacksmith | Upgrades |
| Guild | Quests and bounties |
| Library | Respec and lore |
| Hall of Memories | Memories and the journal |
| Bonfire | Kindling |
| Old Wanderer | Travelling merchant |
| — (new) | General store |

The places stay; the portfolio panels go.

**Superseded** on 2026-12-12 by [D-045](#d-045-the-towns-buildings-become-services-t-052), which the owner approved.

### D-013: Desktop wrapper

- **Electron** runs the same Chromium the game is developed in, so the canvas and audio behave as they do in testing,
  and `steamworks.js` offers achievements and Steam Cloud.
- **Tauri** gives much smaller builds but uses the system webview: WebView2 on Windows, WebKitGTK on Linux and the
  Steam Deck. Canvas and WebAudio may differ there `[VALIDATE]`.
- The M3 spike decides. Nothing is integrated before M9.

### D-014 to D-016: Foundations

- **D-014:** seeded randomness for gameplay — see [D-014: Seeded randomness for gameplay (T-011)](#d-014-seeded-randomness-for-gameplay-t-011) (implemented 2026-12-10; TD-018 paid).
- **D-015:** a realm module interface (TD-005).
- **D-016:** save v1 ([TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#save-v1-implemented-d-016-t-003)).
  Approved by the owner and implemented in T-003 on 2026-12-07 (`src/game/systems/save.ts`). Old v0 saves migrate
  losslessly with a one-time backup under `yf:adventure:backup:v0` (retried before any write if it initially fails).
  Unreadable saves are copied to a timestamped `yf:adventure:backup:corrupted:<ISO>` key, after which a fresh v1 save
  is written right away so saving resumes normally (staying read-only only if backup fails) — this recovery behaviour
  was explicitly approved by the owner during T-003 review. Newer versions stay untouched and read-only. Writes
  debounce to at most once a second with immediate flushes on area change, exit, `visibilitychange` and `pagehide`.

### D-017: Documentation system

- **What:** `CLAUDE.md` and `docs/`, the status tags, the ID scheme, and one owning document per topic
  ([INDEX.md](INDEX.md)).
- **Adaptations to the directive's structure:**
  - the dated audit (PROJECT_AUDIT) is kept apart from the live status (DEVELOPMENT_STATUS);
  - known bugs live in DEVELOPMENT_STATUS;
  - open questions live here.

### D-018 and D-019: Roadmap shape

- **D-018:** a vertical slice needs version 1 of the RPG systems to prove the loop. The desktop spike comes early to
  retire risk.
- **D-019:** Realm I has the hub, the dungeon and the boss. Aurelheim is a memory realm without a settlement, so it
  cannot carry the slice.
- **Both superseded** on 2026-12-12 by [D-043](#d-043-the-open-world-direction-t-052): M2 builds the world engine
  first and then the slice in Feilheim above and below; the desktop spike stays in M3.

### D-020 to D-022: Progression

- **D-020:** ember as the ability resource, after the game's core motif.
- **D-021:** the slots are weapon, armour, 2 trinkets, 2–3 relics and a 3-slot belt.
  - Relics move from "always on" to slotted. **This changes how existing relics behave,** and existing saves migrate
    with all four equipped ([design/INVENTORY_SYSTEM.md](design/INVENTORY_SYSTEM.md)).
- **D-022:** Kindling spends souls at shrines on Vigor, Might, Grace and Ember.
  - The alternative is separate experience that levels you automatically.
  - [design/PLAYER_PROGRESSION.md](design/PLAYER_PROGRESSION.md).
  - **Since D-043:** the open-world design proposes growth from what is found and mastered instead, with souls spent
    on goods and services; Q-016 asks the owner.
  - **Superseded by [D-058](#d-058-growth-by-xp-and-levels-and-the-skill-tree-owner-2026-12-12) (2026-12-12):** the
    owner chose separate XP and levels that give skill points; souls are not spent on levels.

### D-023: Version control and commit conventions (answers Q-006)

- **Approval:** the owner answered Q-006 on 2026-12-07.
- **What:**
  - Local git repository initialised in the project folder on default branch `main`, with repository-local identity
    `YonesF <Strutsensau@hotmail.com>` (matching `C:/Users/Danie/.git/config`).
  - Commit messages in English: a short subject in the imperative, followed by the *why* if not obvious; one logical
    change per commit; no `Co-Authored-By` trailer.
  - No remote and no pushes for now; the repository stays local on this PC.
  - `.gitattributes` enforces LF in the index (`* text=auto eol=lf`, overriding system `core.autocrlf=true`) and
    explicitly marks binary formats (`png`, `jpg`, `webp`, `pdf`, `woff`, `woff2`, `ico`). The 57 portfolio-copied
    text files that had CRLF on disk were left untouched in the working tree (`i/lf`, `w/crlf`).
  - `.editorconfig` codifies UTF-8, LF, 2-space indent, final newline and trailing-whitespace trimming (off for `*.md`).
  - `public/assets/Yones-Feili-CV.pdf` and `public/assets/yones.webp` stay committed as-is while Q-002 remains open.
- **Consequences:** T-001, T-015 and TD-011 are closed; TD-012 is partially addressed. Commits and pushes still happen
  only when the owner asks (CLAUDE.md rule 10), and commits are not amended or rewritten unprompted.

### D-024: Project licence (answers Q-014)

- **Approval:** the owner answered Q-014 on 2026-12-07.
- **What:** add a root `LICENSE` file stating `Copyright (c) 2026 Yones Feili. All rights reserved.`
- **Consequences:** the standalone project now carries an explicit proprietary copyright notice. Whether the earlier
  `YonesF/Portfolio` repository is public and what its Apache-2.0 `LICENSE` covers remains `[VALIDATE]` before release.

### D-025: Foe registry (T-005)

- **Approval:** approved by the owner on 2026-12-08 through the T-005 prompt.
- **What:**
  - `FoeRegistry` in `src/game/combat/registry.ts` (no browser globals) maps open string `FoeKind` ids to stateless
    `{ def: { kind }, create(x, y, ctx) }` entries. `def` holds only `kind` (stats stay in `src/game/data/`). `ctx` is a
    read-only `FoeSpawnContext` (`{ tileSize, flags }`).
  - Each realm owns its entry list with no closures over `Game`: `FEILHEIM_FOES` in `src/game/combat/foes.ts`, and
    `AURELHEIM_FOES` in `src/game/aurelheim/foes.ts` exposed as `foes` on `AurelheimBundle` (dropping the now-unused
    foe classes from the bundle so Aurelheim stays lazy-loaded).
  - `Game` owns a `FoeRegistry` seeded with `FEILHEIM_FOES` and registers `bundle.foes` idempotently via
    `attachAurelheim()` wherever `this.au` is set. Re-registering the same entry is a no-op; a conflicting entry for
    an existing kind throws; an unregistered kind spawns nothing.
  - `FoeKind` in `src/game/world/types.ts` becomes an open `string`, with `tests/foe-registry.test.ts` verifying every
    foe placed in any Feilheim or Aurelheim area has an entry.
  - Guardian (`winBoss`, `this.boss`) and King Aldric (`onPhase2`, `onFinalOverwhelm`, `this.aldric`) wiring remains in
    one kind-keyed step (`Game.wireBoss()`) until realm modules arrive (D-015, TD-005).
- **Consequences:** adding a new foe no longer touches `Game` or `world/types.ts` (TD-004 partially paid; entity-kind
  handlers, area registration, `AreaId` and boss wiring remain open). D-014 and D-015 stay Proposed.

### D-026: Player controller extraction (T-006)

- **Approval:** approved by the owner on 2026-12-08 through the T-006 prompt.
- **What moved:** into `src/game/systems/player.ts` (`PlayerController`, 326 lines):
  - State: `facing`, `coyote`, `buffer`, `atkBuffer`, `atk`, `dash`, `dashBuffer`, `dashCd`, `dashShield`, `airDash`,
    `anim`, `ghosts`, `ghostT`.
  - Logic: jump/attack/dash buffering (after `Game` handles interaction), `startAttack()`, `startDash()`, run/dash/stun
    velocity step, coyote/jump/jump-cut/apex gravity, `moveBody()` with dash wall bounce and landing dust, swing timing
    and `bladeBox()`, afterimage ageing, animation state machine with step sound, and player drawing (afterimages, hero
    with blink alpha, hurt tint, slash).
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; no per-frame hot-path allocations.
  - Shares the exact same `Body` object exposed as `g.player` (never reassigned), so the `World` API and playtest
    harness stay unchanged.
  - Side effects and relic/blessing checks pass through `PlayerHost` (`sfx`, `landingDust`, `dashBurst`,
    `onTriedStrike`, `onTriedDash`, `hasRelic`, `hasWindBlessing`), and read-only input through `PlayerInput` (`isDown`,
    `wasPressed`), so `tests/player.test.ts` drives the controller in Node on a flat `TileMap`.
  - Narrow per-event clears (`clearGhosts`, `clearActionsOnEnter`, `clearActionsOnHurt`, `clearAttack`,
    `clearActionsOnDeath`) preserve the exact reset semantics of `buildArea()`, `enter()`, `hurtPlayer()`, `shove()`,
    `die()` and `startAldricDefeat()` — no blanket `reset()`.
- **What stays in `Game` (for later tasks):** health and damage (`hp`, `ward`, `inv`, `hurtT`, `shoveT`, `hurtFlash`,
  `hurtPlayer()`, `shove()`, `die()`, `vulnerable`, `hurtBox()`), combat resolution (`resolveBlade()`, `impact()` —
  T-023), pickups (`drop()`, `relicFrom()`, `updatePickups()` — T-024), traps and pit safe-footing (`spikes`,
  `crumbles`, `updateTraps()`, `bladeHead()`, `pitReturn()` — T-025), interaction/tips, camera, HUD, arenas, Aurelheim
  and the defeat sequence.
- **Harness alias:** `scripts/measure.ts` routes moved player state through one `const pc = g.pc;` alias per
  `cdp.evaluate` block (introduced on untouched code as `const pc = g;` before extraction) and records a 10-segment
  seeded player trace (`759` frames) verified against an unchanged `tests/balance-baseline.json`.
- **Consequences:** `src/game/game.ts` shrinks from 2,925 to 2,761 lines (−164 lines; TD-001 partially paid), player
  movement/dash/jump/swing mechanics are directly unit-tested in Node (`tests/player.test.ts`), and D-014 and D-015 stay
  Proposed.

### D-027: Combat resolution extraction (T-023)

- **Approval:** approved by the owner on 2026-12-08 through the T-023 prompt. T-024 and T-025 still need their own
  approval.
- **What moved:** into `src/game/systems/combat.ts` (`PlayerCombat`, 163 lines):
  - State: `hp`, `ward`, `inv`, `hurtT`, `shoveT`, `hurtFlash`, `dying`.
  - Logic: live `vulnerable` getter, `hurtBox()` (returning a fresh `Box`), `tickTimers(sdt, dt)` (`inv`/`hurtT`/`shoveT`
    on `sdt`, `hurtFlash` on `dt`), `clearOnEnter()` (leaving `hurtFlash` intact), `hurtPlayer()`, `shove()`, `die()`,
    `resolveBlade()` against foes, `impact()`, and the `BLOOD`/`SPARK` particle palettes.
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; nothing imported from `src/game/aurelheim/`
    or `src/game/data/aurelheim.ts`; no new per-frame allocations (`hurtBox()` still returns a fresh `Box` as before).
  - Holds the shared `Body` (`g.player`), `PlayerController` and `Feel` directly. `resolveBlade()` takes `(foes, world,
    viewL, viewR)`.
  - Side effects and game-state checks pass through `CombatHost` (`sfx`, `burst`, `flinchHud`, `hideBossBar`,
    `showDeathTitle`, `playerActive`, `returning`, `hasRelic`, `tryAldricDefeat`, `strikeBreakables`), keeping exact
    moved member names and `World.hurtPlayer`/`World.shove` signatures.
  - Narrow `clearOnEnter()` preserves `enter()`'s reset semantics (no blanket `reset()`; `hurtFlash` carries over).
- **What stays in `Game`:** `maxHp`, `has()`, `blessing` and `checkpoint`; non-combat writes to `hp`/`ward`
  (constructor, `enter()`, bonfire, `rest()`, flask, Emberheart grant, `startAldricDefeat()`, overwhelm stage and
  `awakenInFeilheim()`); the `dying.t` tick and respawn `enter()` check; non-foe breakables (`Game.strikeBreakables()`
  for urns, `hitWall()` hollow wall and Aurelheim barricades, called from `resolveBlade()` after foes); and all callers
  (foe/shockwave loops, traps, Aurelheim hazards, pickups, arena, defeat sequence, HUD and rendering).
- **Harness alias and combat trace:** `scripts/measure.ts` routes moved combat state through one `const cb = g.combat;`
  alias per `cdp.evaluate` block (introduced on untouched code as `const cb = g;`) and adds a 6-segment (`669`-frame)
  seeded combat trace (`browser.combatTrace`) proved against all 10 intentional breaks before extraction, with
  `tests/balance-baseline.json` byte-identical from commit `3389084` to `HEAD`.
- **Consequences:** `src/game/game.ts` shrinks from 2,761 to 2,678 lines (−83 lines; TD-001 partially paid), combat
  resolution and damage rules are unit-tested in Node (`tests/combat.test.ts`, 9 tests), TD-022 remains open, and
  D-014 and D-015 stay Proposed.

### D-028: Pickups, drops and urns extraction (T-024)

- **Approval:** approved by the owner on 2026-12-08 through the T-024 prompt (including urns). T-025 still needs its
  own approval.
- **What moved:** into `src/game/systems/pickups.ts` (`Loot`, 233 lines):
  - State & types: `pickups` (assignable array field), `soulSfxT` (surviving area transitions), `Pickup`, `UrnTarget`,
    and the `CLAY` / `SOUL` particle palettes.
  - Logic: `clearForArea()`, `placeFlask()`, `drop()`, `relicFrom()`, `grant()`, `updatePickups()` (motion, soul
    magnet, soul/flask/relic collection, compaction above 60 entries), `drawPickups()`, `drawGlows()`, `addLights()`
    and `strikeUrns()`.
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; nothing imported from `src/game/aurelheim/`,
    `src/game/data/aurelheim.ts`, or `src/game/world/areas.ts` (`tileSize` is passed to the constructor so TD-020 stays
    isolated); no new per-frame allocations.
  - Holds the shared `Body` (`g.player`), `PlayerCombat`, `Feel` and readonly `SaveV1` directly, and reads relic names
    and texts straight from `RELICS` in `src/game/data/relics.ts`.
  - Side effects and live game-state checks pass through `LootHost` (`sfx`, `burst`, `emitParticle`, `showTitle`,
    `unlockRelicsAchievement`, `groundAt`, `time`, `hasSoulsBlessing`, `maxHp`, `hasRelic`, `writeSave`), reaching
    `this.saves.markDirty()` and `this.fx.emit` dynamically at call time (never holding bound copies).
  - Moved members keep the names used by the harness (`pickups`, `drop()`, `relicFrom()`), and `World.drop()` keeps its
    signature and delegates to `this.loot.drop()`.
- **What stays in `Game`:** `maxHp`, `has()`, `blessing` and `save` (`Game.writeSave()` → `SaveManager.markDirty()`
  remains the single write path); all callers at their exact points (`World.drop`, `interact()` chest opening and
  delayed dialogue/panels, `winBoss()` Guardian relic, `buildArea()` clearing and placing area flasks,
  `strikeBreakables()` running `loot.strikeUrns()` first before the hollow wall and Aurelheim barricades); the HUD
  reading souls and relics from `save`; and BUG-005 (left untouched for T-019).
- **Harness alias and loot trace:** `scripts/measure.ts` routes moved pickup state through one `const lt = g.loot;`
  alias per `cdp.evaluate` block (introduced on untouched code as `const lt = g;`) and adds a 5-segment (`369`-frame)
  seeded loot trace (`browser.lootTrace`) proved against all 12 intentional breaks before extraction (after tuning the
  urn segment seed from `0x10a3` to `0x10a5` so Break #3 failed cleanly), with `tests/balance-baseline.json`
  byte-identical from commit `1d82156` to `HEAD`.
- **Consequences:** `src/game/game.ts` shrinks from 2,678 to 2,555 lines (−123 lines; −370 lines total since before
  T-006; TD-001 and TD-023 partially paid), pickup/drop/urn rules are unit-tested in Node (`tests/pickups.test.ts`, 8
  tests), BUG-005, TD-021 and TD-022 stay unchanged, and D-014 and D-015 stay Proposed.

### D-029: Traps extraction (T-025)

- **Approval:** approved by the owner on 2026-12-08 through the T-025 prompt. The next split (T-026, arena and boss
  flow) needs its own approval.
- **What moved:** into `src/game/systems/traps.ts` (`Traps`, 236 lines):
  - State & types: `crumbles` (`Crumble`), `spikes` (`SpikeTile`), `safe`, `returning` and `PendulumTarget`.
  - Setup & resets: `clearForArea()`, `addCrumble()`, `addSpike()`, `clearReturningOnEnter()`, `setSafeOnEnter()`.
  - Logic & drawing: `spikePhase()`, `bladeHead()`, `recordSafeFooting()`, `updateSlabs()`, `updateHazards()`,
    `pitReturn()`, `drawSlabs()` and `drawRims()`.
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; nothing imported from `src/game/aurelheim/`,
    `src/game/data/aurelheim.ts`, or `src/game/world/areas.ts` (`tileSize` is passed to the constructor so TD-020 stays
    isolated); no new per-frame allocations (`bladeHead()` still returns a fresh tuple).
  - Holds the shared `Body` (`g.player`) and `PlayerCombat` directly; `map`, `cells` and `ents` are passed per call so
    `Traps` never holds area arrays across transitions.
  - Side effects and live game-state checks pass through `TrapsHost` (`sfx`, `stoneBurst` supplying `STONE` through
    `Game.burst()` without duplicating `STONE`, `time`, `playerActive`, `startPitFade` replacing `Game.fade`,
    `snapPrev`), and `RIM` is passed into `drawRims()` without duplication.
  - Moved members keep the names used by the harness (`safe`, `returning`, `crumbles`, `spikes`), and the `CombatHost`
    passed by `Game` to `PlayerCombat` reads `this.traps.returning` live through its `returning` getter.
- **What stays in `Game`:** `fade` (including the `returning ? 5 : 4` speed check), `prev`, `time`, `cells`, `map`,
  `ents`, `reduced`, `playerActive()`, `STONE` and `RIM`; `dyn` and its `drawDynamicTiles()` loop (timed spikes calling
  `this.traps.spikePhase()`); `drawEnt()`'s pendulum drawing (calling `this.traps.bladeHead()`); the hollow wall
  (`cracked`, `hitWall()`, with `cracked.shake` ticking in `Game.update()` between `traps.updateSlabs()` and
  `traps.updateHazards()`, waiting for the area-loader extraction under TD-023); arena gates (T-026); and Aurelheim's
  barricades and pressure-plate gate (T-022, D-015).
- **Harness alias and trap trace:** `scripts/measure.ts` routes moved trap state through one `const tp = g.traps;`
  alias per `cdp.evaluate` block (introduced on untouched code as `const tp = g;`) and adds a 5-segment (`533`-frame)
  seeded trap trace (`browser.trapTrace`, recording drawn pendulum heads via `ctx.translate`/`ctx.rotate` wrappers)
  proved against all 12 intentional breaks before extraction, with `tests/balance-baseline.json` byte-identical from
  commit `a8ebef3` to `HEAD`.
- **Consequences:** `src/game/game.ts` shrinks from 2,555 to 2,444 lines (−111 lines; −481 lines total since before
  T-006; TD-001 partially paid), trap rules are unit-tested in Node (`tests/traps.test.ts`, 9 tests), inline trap
  timings are proposed under TD-026, BUG-005 / TD-021 / TD-022 stay unchanged, and D-014 and D-015 stay Proposed.

### D-030: Arena and boss flow extraction (T-026)

- **Approval:** approved by the owner on 2026-12-08 through the T-026 prompt. The next split (T-027, area loader)
  needs its own approval.
- **What moved:** into `src/game/systems/arena.ts` (`BossArena`, 261 lines):
  - State & types: `arena` (`ArenaPhase`: `'idle' | 'intro' | 'fight' | 'won'`), `gates` (`Map<number, GateState>`),
    `boss` (`Guardian | null`), `shocks` (`Shock[]`) and `ArenaDef`.
  - Setup & hooks: `clearGates()`, `setupArea()`, `clearBossAndShocks()`, `attachGuardian()` (wiring `onDefeat` to
    `winBoss()`) and `spawnShock()` (called by `World.shock()`).
  - Logic & drawing: `setGate()`, `updateGates()`, `updateGuardian()`, `blockByBoss()`, `updateShocks()`, `winBoss()`,
    `drawGates()`, `drawShocks()` and `addShockLights()`.
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; nothing imported from `src/game/aurelheim/`,
    `src/game/data/aurelheim.ts`, or `src/game/world/areas.ts` (`tileSize` is passed to the constructor so TD-020 stays
    isolated); `GUARDIAN` (`data/feilheim.ts`) and type-only `Guardian` (`combat/foes.ts`) are Node-safe; no new
    per-frame allocations (the `shocks` filter keeps its existing behaviour when shocks exist).
  - Holds the shared `Body` (`g.player`), `PlayerController`, `PlayerCombat`, `Feel` and `SaveV1` directly. Never holds
    `area.arena`, `map` or `cells` across areas: `updateGates()`, `updateGuardian()` and `drawGates()` receive them per
    call, while `setGate()` and `winBoss()` read them live from `ArenaHost` at call time.
  - Side effects and live game-state checks pass through `ArenaHost` (`sfx`, `stoneBurst` supplying `STONE` through
    `Game.burst()` without duplicating `STONE`, `emitParticle`, `showTitle`, `showBoss`, `hideBoss`, `writeSave`,
    `unlockGuardian`, `relicFrom`, `later`, `spawnCryptPortal`, `solidAt`, `playerActive`, `currentArena`,
    `currentMap`, `currentCells`), reading `g.fx.emit` and `g.saves.markDirty` dynamically at call time.
  - Moved members keep the names used by the harness (`arena`, `gates`, `boss`, `shocks`), held on `Game.bossArena`.
- **What stays in `Game`:** King Aldric's half of `updateArena()`, `onAldricPhase2()`, `startAldricDefeat()`,
  `updateDefeatSequence()`, `awakenInFeilheim()`, `aldric`, `defeatSeq`, `au*` state and Aurelheim's timed gate (waiting
  for `RealmModule` in T-022 / D-015; reading/writing `this.bossArena.arena` and calling `this.bossArena.setGate()`);
  all live readers of `this.bossArena.arena` (`playerActive()`, foe loop off-screen boss wake, `clampCam()`,
  `CombatHost.tryAldricDefeat()`, Aurelheim music mood check) and `au.drawDynamicTiles()` reading
  `this.bossArena.gates`; `wireBoss()`'s kind-keyed dispatch (TD-004, D-025); `spawnCryptPortal()`, `portalAppearT`,
  `later()`, `enter()`'s `hideBoss()`, `STONE`, the hollow wall and Aurelheim barricades (TD-023).
- **Harness alias and arena trace:** `scripts/measure.ts` routes moved arena state through one `const ar = g.bossArena;`
  alias per `cdp.evaluate` block (introduced on untouched code as `const ar = g;` in `8c6d73a`) and adds a 4-segment
  (`280`-frame) seeded arena trace (`browser.arenaTrace`, recording portcullis clips via `g.r.ctx.rect`, `guardian`
  achievement via `localStorage['yf:ach']` on a clean page, and deterministic `1550 ms` pause past `winBoss()`'s
  `1200`/`1400 ms` `later()` timers) proved against all 13 intentional breaks before extraction, with
  `tests/balance-baseline.json` byte-identical from commit `dda10ba` to `HEAD`.
- **Consequences:** `src/game/game.ts` shrinks from 2,444 to 2,355 lines (−89 lines; −570 lines total since before
  T-006; TD-001, TD-004 and TD-005 partially paid), arena and Guardian flow rules are unit-tested in Node
  (`tests/arena.test.ts`, 7 tests), inline arena/boss-flow constants are proposed under TD-027, `game.ts` drops its
  direct `data/feilheim.ts` import, BUG-003 / BUG-005 / TD-021 / TD-022 stay unchanged, and D-014 and D-015 stay
  Proposed.

### D-031: Area grid and dynamic tiles extraction (T-027)

- **Approval:** approved by the owner on 2026-12-08 through the T-027 prompt (architecture change under CLAUDE.md
  rule 2). T-028 (renderer, caches and backdrops) still needs its own approval. D-014 (seeded RNG) and D-015
  (`RealmModule`) remain Proposed.
- **What moved:** into `src/game/systems/area.ts` (`class AreaGrid` and exported pure `cellOfTile()`, 304 lines),
  with no behaviour change:
  - State & types: `cells` (`Uint8Array`), `map` (`TileMap`), `dyn` (`DynamicTile[]`), `cracked` (`CrackedWall`, fresh
    object per build so a swing's `hit` set still tracks it), `rims` (`Array<[number, number, number]>`), and
    `illusoryFound` (session-scoped; never reset on `build()`).
  - Build & queries: `cellOfTile(ch, theme, opts)` (single shared tile-to-cell legend for TD-006), `build(area)`
    (resets `cells`/`dyn`/`cracked`, row-major tile scan registering crumbling slabs and spikes with `Traps` and reading
    gate state from `BossArena`, live `map.cell(c, r)`, crypt rims, Fisher-Yates random entity groups returning the kept
    `EntityDef[]` in original entity order), `groundBelow()`, `solidAt()` and `groundAt()`.
  - Hollow wall, illusory wall & drawing: `strikeHollowWall()`, `hitWall()`, `tickWallShake()`, `emitHollowWallDust()`,
    `checkIllusoryWall()`, `drawDynamicTiles()` (including private `tileArtAbove()`), `addWallLight()` and `drawRims()`.
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; nothing imported from `src/game/aurelheim/`,
    `src/game/data/aurelheim.ts`, or `src/game/world/areas.ts` (`tileSize` is passed to the constructor so TD-020 stays
    isolated); `BLADE` (`data/player.ts`), `Cell` (`engine/physics.ts`) and `overlap()` (`combat/types.ts`) are
    Node-safe; no new per-frame allocations (the break's `dyn` filter keeps its existing one-time allocation).
  - Holds the shared `Body` (`g.player`), `Feel` and `SaveV1` directly. Never caches `area` or `reduced` between calls:
    `area`, `reduced`, `time`, camera, view width, `RIM` strength and ambient rate are passed per call so harness flips
    (such as `g.reduced = true`) take effect live.
  - Side effects and neighbour queries pass through `AreaHost` (`sfx`, `stoneBurst` supplying `STONE` through
    `Game.burst()` without duplicating `STONE`, `emitParticle`, `writeSave`, `unlockOssuary`, `unlockIllusory`,
    `addCrumble`, `addSpike`, `spikePhase`, `isGateClosed`), reading `g.fx.emit` and `g.saves.markDirty` dynamically at
    call time.
  - Moved members keep the names used by the harness (`cells`, `map`, `dyn`, `cracked`, `rims`, `illusoryFound`,
    `groundBelow()`, `solidAt()`, `groundAt()`), held on `Game.grid`.
- **What stays in `Game` (and why):** `buildArea()` itself as the order of calls; `enter()` (realm switch, health,
  blessing, checkpoints, player placement, camera, minimap, boss bar, title); `ents`, `foes` and the single instantiation
  loop (preserving RNG order across foe constructors and entity phases, plus crypt region triggers); `spawnCryptPortal()`
  and `portalAppearT` (portal is an entity rendered/lit by render code, reached by `BossArena` via its host, and entered
  by the realm switch moving to `RealmModule` in T-022 / D-015); `buildCaches()`, `blitCache()`, `tileCache` and
  `backCache` (paint DOM canvases from atlas images and Aurelheim's lazy frames, so they are not Node-safe and go with
  the renderer in T-028); Aurelheim's barricades, pressure-plate timed gate and `au*` state (T-022 / D-015, now writing
  `this.grid.cells` directly); `Game.strikeBreakables()` as a thin dispatch (urns → `Loot`, hollow wall → `AreaGrid`,
  barricades in `Game`); the rest of `emitAmbient()` and `drawDarkness()`, `tileHash()`, `RIM` and `STONE`.
- **Harness alias and area trace:** `scripts/measure.ts` routes moved grid state through one `const gr = g.grid;` alias
  per `cdp.evaluate` block (7 blocks; introduced on untouched code as `const gr = g;` in `e9a1fa6`) and adds a seeded
  area trace (`browser.areaTrace`: 7 area builds across Feilheim, unbeaten/beaten crypt and Aurelheim, plus `hollowWall`
  with `176` frames and `illusoryWall` with `30` frames, reading `ossuary`/`illusory` achievements from
  `localStorage['yf:ach']` on a clean page) proved against all 15 intentional breaks before extraction, with
  `tests/balance-baseline.json` byte-identical from commit `5274b5d` to `HEAD`.
- **Consequences:** `src/game/game.ts` shrinks from 2,355 to 2,217 lines (−138 lines; −708 lines total since before
  T-006; TD-001, TD-006 and TD-023 partially paid), `AreaGrid` and `cellOfTile()` are unit-tested in Node
  (`tests/area.test.ts`, 9 tests), inline hollow-wall and illusory-wall constants are proposed under TD-028,
  `tests/adventure.test.ts`'s copied legend stays for T-016 (TD-006), BUG-003 / BUG-005 / TD-021 / TD-022 stay
  unchanged, and D-014 and D-015 stay Proposed.

### D-032: World renderer extraction (T-028)

- **Approval:** the owner approved T-028 on 2026-12-08 under CLAUDE.md rule 2 as the final split in TD-001's
  extraction order (no further `game.ts` splits are proposed; D-014 and D-015 stay Proposed).
- **What:** move world rendering out of `Game` into `src/game/systems/render.ts` (`WorldRenderer`, 850 lines, plus
  exported pure `frameKey()` and `tileHash()`), keeping `Game.render(alpha = 1)` as a one-line delegate
  (`this.view.render(alpha);`), with no behaviour change and zero `Math.random()` draws:
  - Caches: `tileCache`, `backCache`, `buildCaches()`, `blitCache()`, `tileHash()`, `dropCaches()`.
  - Backdrops and ceiling gradient: `drawOutdoorBackdrop()`, `drawSky()`, `drawCryptBackdrop()`,
    `drawInteriorBackdrop()`, `groundScreenY()`, `SKY_TOP`, `ceilGrad` / `ceilGradY`, `dropCeilingGradient()`.
  - Entities: `drawEnt()`, `ANIMATED`, and exported pure `frameKey()` (still used by `Game.buildArea()` to size each
    entity).
  - Light and dynamic-tile dispatch: `drawDarkness()`, its `lights` scratch array, `RIM` (`0.55`), and
    `drawDynamicTiles()` (calling `AreaGrid.drawDynamicTiles()`, then `Traps.drawSlabs()`, then `BossArena.drawGates()`).
  - Frame composition and overlays (`render()`): camera alpha clamp/interpolation/rounding/shake, entity/foe/glow/light
    culling, glows, outdoor fog, interaction prompt, lazy vignettes (`vignette`, `hurtVignette`, `makeVignette()`,
    `dropVignettes()`), wound sting, defeat haze with Aldric's crimson eyes, overwhelm flash, fade, echo text, and the
    `Images` bundle (`img`, dropped from `Game` once its last reader moved).
- **The interface:**
  - Node-safe: no `window`, `document` or `import.meta.env` at import time; offscreen canvases are created through
    `WorldRendererHost.createCanvas()` (implemented in `Game` with `document.createElement('canvas')`, and faked in
    Node tests). Nothing is imported at runtime from `src/game/aurelheim/` (type-only imports only),
    `src/game/data/aurelheim.ts`, or `src/game/world/areas.ts` (`tileSize` is passed via deps so TD-020 stays isolated);
    `FRAMES` (`generated/atlas.ts`) and `BLADE` (`data/player.ts`) are Node-safe.
  - Shared objects (`WorldRendererDeps`): holds the live engine and system instances owned by `Game` directly (`r`,
    `lighting`, `fx`, `feel`, `body`, `pc`, `combat`, `loot`, `traps`, `bossArena`, `grid`, `img`, `tileSize`), so
    harness method wraps on `g.lighting`, `g.r` and `g.r.ctx` work unchanged.
  - Host (`WorldRendererHost`): exposes read-only getters for live render-read state (`area`, `ents`, `foes`, `time`,
    `reduced`, `near`, `uiBusy`, `isTouch`, `cam`, `prev`, `camFollows`, `portalAppearT`, `au`, `auBarricades`,
    `auTimedGate`, `auProjectiles`, `auBeams`, `auRunes`, `auSlashes`, `auBarks`, `aldric`, `defeatSeq`,
    `overwhelmFlash`, `fade`, `fadeColor`, `echoText`, `echoAlpha`) plus `createCanvas()`. Nothing is cached across
    frames except the existing caches, ceiling gradient and lazy vignettes; resets remain exact (`resize()` calls
    `dropVignettes()`, `enter()` calls `dropCeilingGradient()`, `destroy()` calls `dropCaches()` — no blanket
    `reset()`).
  - Held on `Game.view`; `tileCache` and `backCache` keep their names.
- **What stays in `Game` (and why):** `render(alpha = 1)` as a one-line delegate (`Loop`, `resize()`, the harness and
  `smoke` call it); `loop`, `update()` and `emitAmbient()` (simulation drawing `Math.random()`); camera (`cam`, `prev`,
  `look`, `camFollows`, `camY()`, `clampCam()`); `resize()`, `enter()`, `buildArea()` and `destroy()` (calling the
  three narrow renderer hooks at the exact original points); shared engine objects (`r`, `fx`, `feel`, `lighting`);
  simulation and realm state that the renderer only reads (`area`, `ents`, `foes`, `time`, `reduced`, `near`,
  `portalAppearT`, `au`, `au*`, `aldric`, `defeatSeq`, `overwhelmFlash`, `fade`, `fadeColor`, `echoText`, `echoAlpha`,
  owned by `update()` and realm code until T-022 / D-015); `STONE`, `INTERACTIVE` and `Ent`; and Aurelheim's own
  drawing in `src/game/aurelheim/render.ts`.
- **Harness alias and render trace:** `scripts/measure.ts` routes cache reads in the new render trace through one
  `const vw = g;` alias on untouched code (`cb7c5e9`), switched in one line to `const vw = g.view;` during extraction
  (`5c1c7cc`), and adds seeded `browser.renderTrace` (7 area cache builds + 75 frames across 6 frame segments + 5
  full-canvas pixel hashes, disconnecting `ResizeObserver` and gating recording to synchronous `g.render(alpha)`),
  proved against all 20 intentional breaks before extraction, with `tests/balance-baseline.json` byte-identical from
  commit `cb7c5e9` to `HEAD`.
- **Consequences:** `src/game/game.ts` shrinks from 2,217 to 1,672 lines (−545 lines; −1,253 lines total since 2,925
  before T-006), completing TD-001's extraction order and meeting M1 acceptance criterion 5 (≤ ~2,100 lines; **TD-001
  Paid**). `WorldRenderer`, `frameKey()` and `tileHash()` are unit-tested in Node (`tests/render.test.ts`, 9 tests),
  visibility/gameplay render numbers are proposed under TD-029, Aurelheim remains lazy-loaded in its own Vite chunk,
  and D-014 and D-015 stay Proposed.

### D-033: Panel scrolling body, fixed footer and hidden touch pads (T-007)

- **Approval:** bug fix (BUG-001) within documented UI rules (CLAUDE.md rule 2 needs no owner approval; recorded as a
  convention for future menus such as T-009).
- **What:** changes confined to `src/game/systems/ui.ts` and `src/game/game.css`:
  - `.g-panel-frame` sets `grid-template-rows: minmax(0, 1fr) auto`, letting `.g-panel-body` shrink below its intrinsic
    height and scroll inside `max-height: calc(100dvh - 24px)`.
  - `GameUI`'s template adds `<div class="g-panel-foot" hidden></div>` after `.g-panel-body`. `openPanel()` moves the
    body's last direct-child action row (`:scope > .g-actions:last-child`) into `.g-panel-foot` and unhides it (leaving
    nested `.g-actions` inside quest `<details>` and earlier rows such as Contact's first row in the scrolling body);
    `closePanel()` empties and hides `.g-panel-foot`.
  - `.g-panel-body` has `tabindex="0"` with a `:focus-visible` inset focus ring (and no focus ring on mouse click) so
    Tab moves close → body → footer → close and `ArrowUp`/`ArrowDown`/`PageUp`/`PageDown`/`Home`/`End` scroll the body.
    `[LIMITATION]` Space still forwards as `jump` in `src/game/engine/core.ts` when focus is not on a button or link
    (`core.ts` left untouched).
  - `.g-viewport` adds `overflow: hidden` so an oversized canvas during a window shrink can never inflate
    `.g-root.scrollHeight` and cause `[data-quest]`'s `scrollIntoView()` to scroll `.g-root`.
  - `.g-panel:not([hidden]) ~ .g-touch { display: none; }` hides touch pads while a panel is open, `openPanel()`
    dispatches `pointercancel` on any `.g-tbtn.is-down` so held touch pads release immediately (since `display: none`
    on a connected element does not fire `lostpointercapture` in Chromium), and `GameUI`'s constructor adds
    `this.touch.addEventListener('touchend', (e) => e.preventDefault(), { passive: false, signal })` so a touch that
    starts on a pad (such as tapping Act to open a panel) cannot synthesize a click onto the panel or backdrop that
    appears under the finger.
- **Consequences:** BUG-001 is fixed across all 30 panels at desktop (`1920×1080`, `1366×768`, `1280×700`, `1280×600`)
  and touch (`390×844`, `360×640`, `844×390`) viewports. Step 6 of `scripts/smoke.ts` permanently guards: the
  scrolling-frame layout and rendered/reachable footer and body controls (failing if any `a`/`button` outside a closed
  `<details>` has empty `getClientRects()`), `.g-root` staying at `scrollTop === 0` (including across the tome
  `[data-quest]` flow), `.g-touch` computing to `display: none` while every panel is open in touch mode, and the
  `touchend` tap-through listener (four real-touch Act taps). No automated check covers `.g-viewport`'s
  `overflow: hidden` (`npm run smoke` passes 6/6 without that line because step 6 waits two frames after resize), nor
  keyboard focus/scroll of `.g-panel-body` or `openPanel()`'s held-pad `pointercancel`. Later menus (T-009 onwards)
  follow the same scrolling-body + fixed-footer pattern.

### D-034: Pause menu, settings and menu components (T-009)

- **Approval:** the owner approved three choices on 2026-12-09: (1) the HUD's "Return to title" button becomes a Menu
  button with a pause icon (desktop and touch) and Return to title moves into the pause menu; (2) the HUD's sound toggle
  is removed and replaced by the four volume sliders, with master volume 0 as mute; (3) settings are stored under their
  own key `yf:settings` through `store` (`src/scripts/storage.ts`), leaving `SaveV1` unchanged (rule 5 not involved).
  Everything else follows T-009 and the documented rules.
- **What:**
  - **Pause menu (`src/game/systems/pause.ts`):** one panel (`min(560px, 100%)` wide) with three views swapped through
    `GameUI.replacePanel()`: main list (`Resume`, `Settings`, `Controls`, `Return to title` with no confirmation because
    `SaveManager.dispose()` flushes on exit), `Settings` (Sound and Display tabs), and `Controls` (`renderHelp()` with a
    Back button). Esc and the HUD Menu button open it (not over another panel, during `transitioning`, or during
    `defeatSeq`); Esc steps back from Settings and Controls to the item you came from, and resumes from the list.
  - **Settings (`src/scripts/settings.ts`):** `SettingsV1` (`version: 1`, four volumes in whole percent 0–100,
    `screenShake`, `motion: 'system' | 'reduce' | 'full'`) stored under `yf:settings`; field-by-field parsing/clamping;
    newer versions (`version > 1`) stay untouched for the visit. `yf:sound = 'off'` stays a mute request (turns into
    master 0 at load and removes the old key; stops new sounds at once in `soundEnabled()`, preserving rule 11
    and `cdp.ts`).
  - **Sound buses (`src/scripts/sound.ts`):** `music` (Aurelheim `audioGraph()`), `effects` (all `sfx()`, UI included)
    and `ambience` (wind) feed `master` with quadratic gain `(percent / 100)²` (`× 0.6` headroom on master so 100 %
    matches the previous loudness), gliding over 20 ms via `setTargetAtTime`. Master crossing 0 suspends/resumes the
    `AudioContext` and notifies `onSoundChange()` listeners.
  - **Reduced motion & screen shake (`src/game/engine/feel.ts`, `src/game/game.ts`, `src/main.ts`, `base.css`, `game.css`):**
    `reducedMotion()` follows the override or system preference live (`Game.reduced` keeps a setter + `reducedPin` so
    `scripts/measure.ts` can pin it); `Feel` checks `shakeAllowed()` (`screenShake && !reducedMotion()`, R-V4) on every
    `shake()` and `offset()`; `<html data-motion="reduce|full">` drives CSS rules so Off overrides system reduced motion
    and On reduces motion without the system setting.
  - **Menu components (`src/game/systems/widgets.ts`):** HTML-string menu list, slider (with `--p` ember fill and gold
    thumb), switch, choice (radio group), tabs, `focusables()`, `moveFocus()`, `stepControl()`, `stepTabs()` and one
    delegated `wireWidgets()` listener set (announcing `g-change`; the gamepad drives them through `GameUI.padNav()`,
    D-035).
  - **`Input` (`src/game/engine/core.ts`):** ignores key-repeat on `back`/`map`/`help`, forwards only those three
    meta actions under `uiCapture` (letting panels keep Space scroll and Enter/Space on `<summary>`), and excludes
    range sliders from text-entry detection (`input:not([type="range"])`) so `M` and `H` work from a focused slider
    (T-009 follow-up).
  - **HUD (`src/game/systems/ui.ts`, `scripts/art/icons.ts`):** drops the sound toggle and exit button, adds Menu with a
    new `pause` icon (label hidden under 760 px); `openPanel()` / `replacePanel()` focus `[data-autofocus]` or `×`;
    `trapFocus()` delegates to `focusables()`.
- **Consequences:**
  - **TD-031** is paid, and **TD-010** is partly paid (a grid component waits for M2's inventory).
  - Step 8 of `scripts/smoke.ts` (plus the four pause views in step 6 and the updated step 5) guards the pause menu,
    settings, widgets, motion override, shake gating and persistence (`P1`–`P16` caught by smoke, `P17` by `measure`,
    `U1`–`U3` by `tests/settings.test.ts`).
  - No automated check covers: actual audio levels (`[VALIDATE]` by ear — headless browsers are muted), slider visuals,
    Firefox `-moz-*` slider styling (smoke runs Chrome), or screen readers (TD-033 stays open).
  - `[LIMITATION]` The particle pool size (`lowEnd`) is still chosen once at Begin, and there is no text size setting
    yet.

### D-035: Gamepad support (T-010)

- **Approval:** the owner approved the recommended controller layout on 2026-12-09: (1) Play — `X` strikes, `A` jumps,
  `B`/`RB`/`RT` dash, `Y` talks/reads/opens, left stick or d-pad walks, `View` opens the map, `Menu` pauses (over a
  dialogue too) and closes an open panel; (2) Menus — `A` chooses, `B` goes back, `LB`/`RB` switch tabs, right stick
  scrolls, d-pad or left stick moves focus with auto-repeat (`◀ ▶` change the focused control in menu views), and the
  game pauses if the controller goes away mid-play; (3) Names — Xbox names for every controller until Steam Input
  glyphs in M8, switching hints, tips, Controls/Help and the three control-teaching lines while the pad was used last
  (keeping keyboard wording word for word and touch's own labels). Everything else stays within the documented rules.
- **What:**
  - **Reading (`src/game/engine/gamepad.ts`):** `readPads()` merges all connected `mapping === 'standard'` pads
    (strongest axis deflection wins; non-standard pads ignored); `PAD` holds input tuning (`deadZone: 0.3`,
    `press: 0.5`, `navStick: 0.5`, `repeatDelay: 0.4`, `repeatEvery: 0.12`, `scrollSpeed: 900`); `PadReader` produces
    press edges, menu `nav` with auto-repeat, `used` (press or stick leaving centre) and capped `dt`; `padActions()`
    maps play controls; `usePads()` runs one shared `requestAnimationFrame` poller that delivers frames to the newest
    listener only (stopping when no pad is connected, waking on `gamepadconnected`, firing `lost()` once when the last
    pad goes away).
  - **Play & menus (`core.ts`, `game.ts`, `ui.ts`):** `Input` keeps `padDown` separately from keyboard `down` (so
    releasing a key never drops a held button) and exposes `pad()` and `usingPad`. `Game.onPad()` handles open panels
    (`Menu` closes, `B` → `onAction('back')`, `View` → `onAction('map')`, else `GameUI.padNav()`), `Menu` pausing even
    over dialogue, `B` ending dialogue, and play actions via `padActions()`; `Game.onPadLost()` releases buttons, clears
    `usingPad` and pauses if the pad was in use. `GameUI.padNav()` clicks on `A`, switches tabs on `LB`/`RB`, moves
    focus or steps controls on `nav`, and scrolls `.g-panel-body` with the right stick.
  - **Focus rings (`core.ts`, `base.css`, `game.css`):** `usingPad` toggles `<html data-pad>` (cleared on teardown) so
    `:where([data-pad]) … :focus` rings controls even after a mouse click has focused an element (where Chrome omits
    `:focus-visible` on script-driven focus moves until a key is pressed). A rule after the gold chosen-control styles
    restores `--btn-outline: var(--focus)` on focused chosen tabs, radio options and switched-on toggles for both
    keyboard (`:focus-visible`) and gamepad (`[data-pad]`).
  - **Prompts & art (`systems/prompts.ts`, `scripts/art/sprites.ts`, `build-art.ts`, `render.ts`, `index.ts`,
    `main.ts`):** `prompts.ts` provides `actName()`, `skipName()`, `TIPS`, `fillControls()` (`{walk}`…`{pause}` in
    `areas.ts` and `crypt.ts`) and `controlRows()` for `'keyboard' | 'touch' | 'gamepad'`. `padPromptFrame()` paints
    `public/art/pad-prompt.png` (9×9 stone-and-gold Y button, outside the atlas so no atlas frame moves), loaded as a
    seventh image and drawn by `WorldRenderer` while `usingPad` is true. `main.ts` lets `A` or `Menu` begin on the
    title screen (passing `usingPad: true`) and press `[data-adv-fail]` on load errors.
- **Consequences:**
  - M1 criteria 6 and 7 are met by design and by smoke step 9, with a real controller still `[VALIDATE]` by the owner.
  - R-V5 is met for the gamepad. UI principle 3's focus rings, shoulder-button tabs and device-used-last prompts are
    met; the grid component (M2, TD-010) and Steam Input button glyphs (M8) remain.
  - Smoke step 9 guards the flow (`S1`–`S19`), and `tests/gamepad.test.ts` (9) + `tests/prompts.test.ts` (4) +
    `tests/render.test.ts` (+1) guard the pure logic (`N1`–`N14`).
  - No automated check covers a real physical controller (hardware mappings, analogue triggers, stick drift,
    hot-plugging) or audio starting on the first pad press.
  - `[LIMITATION]` Pads without the `standard` mapping are ignored. Every controller shows Xbox button names until
    Steam Input glyphs in M8. There is no rumble and no key/button rebinding (M8). Firefox and Safari do not treat a
    gamepad press as user activation for WebAudio, so sound there waits for a click or key. "Old Words" stays a keyboard
    sequence. Remaining touch+gamepad and HUD-label details are tracked in TD-034.

### D-036: Classes and the wanderer's look (T-044)

- **Approval:** the owner asked on 2026-12-11 for classes and a "Start your adventure" screen where the character is
  made, with hair, face, outfit and cape options, laid out like a character creator but in the game's own dark style.
  From the choices offered, the owner picked: classes that set the look and a small lean (not full movesets yet);
  hair style and colour, face and skin tone, and capes; and capes stay locked until bought with souls.
- **What:**
  - **Classes (`src/game/data/looks.ts`):** Blade, Wind, Ember and Bulwark, named for the four skill branches in
    [design/SKILL_TREE.md](design/SKILL_TREE.md). Each has a cloak and scarf palette, a helm, a blurb and a lean
    (`CLASS_LEANS`): Blade none (today's wanderer), Wind dash cooldown × 0.8, Ember flasks heal 1 more heart, Bulwark
    1 more heart and run speed × 0.94. The leans stay small and readable; the branches' own skills come with the skill
    tree, open to every class. D-039 (T-048) gave each class one signature skill of its own ahead of the tree.
  - **Look (`HeroLook`):** class, hair style (6, one bald), hair colour (6), skin tone (5), face (4), cape (6, one none)
    and helm on or off. With the helm on, hair and face don't show. `DEFAULT_LOOK` is today's wanderer: Blade, horned
    helm, no cape.
  - **Layers (`scripts/art/hero-look.ts`):** `scripts/art/sprites.ts` gained hooks (`heroLayer`) so the art build
    paints every hero frame once per layer: cape behind, body per class, helm per class or a bare head with face and
    hair, and the raised blade in front. They sit on a 24 × 24 grid in `public/art/hero-look.png` (a row per layer, a
    column per frame), outside the atlas so no frame moves; `src/generated/hero-look.ts` lists the rows and columns.
    The build throws if the default layers don't rebuild the atlas's hero frames pixel for pixel.
  - **Drawing (`src/game/systems/look.ts`):** at start the game recolours the hair and skin layers (from the first
    ramp to the chosen one) and stacks the look's layers over the hero frames in a canvas copy of the atlas, which the
    `Renderer` draws from. The default look draws the atlas itself, so nothing changes for it.
  - **Save:** the optional `character.look`, absent until a character is made and cleaned field by field on load. A
    save from before T-044 has none and plays as today's wanderer. `GameOptions.look` passes a new character's look in.
- **Consequences:**
  - The "Start your adventure" screen (T-045, done 2026-12-11) and buying capes with souls (T-046, done 2026-12-11,
    D-038) build on this.
  - `tests/looks.test.ts` (8) and one test each in `tests/player.test.ts` and `tests/pickups.test.ts` guard the
    data, the save field, the layer order, the recolour and the sheet against the atlas (`N1`–`N9`).
  - `npm run measure` is unchanged: every trace uses the default look.
  - `[LIMITATION]` Hair and face are drawn on a 20 × 24 sprite, so they read as a few pixels in play; the creator
    screen shows them enlarged. The classes change no attack or animation. Smoke step 2 checks a
    Bulwark's six hearts in the browser (T-045).

### D-037: The main menu (T-047)

- **Approval:** the owner asked on 2026-12-11 to "fix the main menu, follow the MD files". Of the menu the docs name
  (Continue · New game · Save slots · Settings · Credits), the owner chose all but save slots, which stay in M2.
- **What:**
  - **Menu (`index.html`, `src/main.ts`, `src/game/systems/title.ts`):** `[data-start]` leads: Continue when a
    journey is stored (or one was played this visit without storage), else New game, which opens the creator. With a
    journey, a line under Continue names its class, souls, relics and the day it was saved (`titleState()`, read-only),
    and a second New game follows. Settings and Credits come last.
  - **New game over a journey:** a question first, "Keep my journey" focused. Start anew opens the creator; its Back
    changes nothing. Its Begin calls `startOver()` (`systems/save.ts`), which copies the stored text, readable or not,
    to `yf:adventure:backup:replaced:<ISO>` and then writes a fresh Save v1 with the chosen look. If the copy or the
    write fails, the journey stays and the title says so; with nothing stored and no storage, the look lives in memory.
    Achievements (`yf:ach`) and settings (`yf:settings`) stay.
  - **Panels:** Settings (`renderSettings()` with the game's name as its kicker), Credits and the question open in the
    game's panel frame over the title, built on open and removed on close, so the game's own `.g-panel` stays the only
    one. The menu is `inert` behind them; Esc, `B` and Back close them and return focus.
  - **Input:** the arrows walk the menu; the pad's d-pad walks it, `A` chooses, `Menu` presses the leading button,
    `B` closes a panel and `LB`/`RB` switch the settings tabs.
- **Consequences:**
  - The single Begin button is gone; every harness still starts with `[data-start]`.
  - `tests/title.test.ts` (10) and smoke step 11 guard it (breaks `M1`–`M7`, `S1`–`S5`).
  - `[LIMITATION]` One journey: a replaced one survives only as a backup key, with no way to restore it in the game.
    Save slots (M2) replace that. The credits list the fonts; the full credits with every asset's provenance are M8.

### D-038: The Cloakwright's stall (T-046)

- **Approval:** D-036 set that capes stay locked until bought with souls. On 2026-12-11 the owner chose where: "a
  little stand in the city", named by us (the Cloakwright), and that bought capes are kept through a New game.
- **What:**
  - **The stall (`world/areas.ts`, `scripts/art/cloakwright.ts`):** a `stall` entity at the east end of the
    Smith's row (column 96), with a plum awning, three capes on a rail and a counter, painted in its own row at the
    bottom of the atlas so no frame moves. The road's signpost moved two tiles east (97 → 99) to make room. The map
    lists "Cloakwright · Capes" (spawn `cloakwright`). The stall rolls no idle phase, so the seeded numbers after
    the kingdom's build stay as they were.
  - **The panel (`systems/wardrobe.ts`, `game.ts`):** a preview, the souls carried and the five capes of
    `CAPES`. One press buys an affordable cape and wears it; an owned cape is worn or taken off for free; a cape too
    dear is `aria-disabled` and names the shortfall. A purchase writes `yf:capes`, takes the souls and saves the
    look at once (`SaveManager.flush()`), and the `Renderer` swaps in a repainted atlas (`setAtlas()`).
  - **Owned capes (`yf:capes`):** a JSON array of cape ids, outside `yf:adventure`, so New game (`startOver()`)
    never touches it. "No cape" is always owned; unknown ids are dropped.
  - **The creator:** a Cape choice. Capes owned can be picked; the rest show their price, `aria-disabled`, and
    `widgets.ts` skips them for clicks, arrows and the gamepad.
- **Consequences:**
  - Souls have their first sink. Prices stay as T-044 set them (30–220); D-011's economy can revisit them in M2.
  - `tests/wardrobe.test.ts` (8) and smoke step 12 guard it (breaks `W1`–`W9`, `S1`–`S8`, `B1`).
  - `tests/balance-baseline.json` was re-recorded: five values where the kingdom's entities and the frames that draw
    the stall are recorded, nothing else.
  - `[LIMITATION]` Clearing site data loses bought capes, as it loses achievements. The HUD's counter behind the
    open panel lags until it closes (TD-037).

### D-039: A signature skill for each class (T-048)

- **Approval:** on 2026-12-11 the owner asked for each class to have its own skills, made from scratch, with effects
  that follow pixelfx's principles, and answered a quiz on how they should play: one signature skill per class, on a
  cooldown of 5 seconds, ready from the start; `R` on the keyboard and `LB` on a gamepad; effects in each class's
  own colours; full damage on bosses. The skills: Rising Arc (Blade), Phantom Step (Wind), Ember Bolt (Ember) and
  Shield Bash (Bulwark).
- **What:**
  - **The table (`src/game/data/skills.ts`):** `CLASS_SKILL`, `SKILL_RULES` (cooldown 5 s, buffer 0.12 s) and one
    record per skill (timings, damage, boxes, speeds). A save without a look plays the Blade, so it casts Rising Arc.
  - **Casting (`systems/player.ts`):** `R`, `LB`, `LT` or the Skill pad buffer a cast; it starts when the
    wanderer is free, not dashing, and the cooldown is over, and cancels a swing. Rising Arc and Ember Bolt plant the
    wanderer (slowed, no jumping); Phantom Step moves at 330 px/s for 0.22 s, untouchable; Shield Bash charges at
    200 px/s for 0.24 s. A wall ends either move. Death clears the cooldown.
  - **Effects (`systems/skills.ts`, `ClassSkills`):** Rising Arc hits every foe in its box once for 2 and throws
    the survivors back (`Foe.stagger()`); the phantom cuts every foe between its start and end for 1, 0.08 s after
    the step; the bolt flies at 240 px/s and bursts for 2 on the first foe or wall; the bash's guard turns aside blows
    from the front (`CombatHost.guard`), and the first foe met takes 1 and is stunned for 1.2 s (`Foe.stunT`; the
    game skips a stunned foe's update). Bosses take full damage but are never staggered or stunned.
  - **Art (`scripts/art/skill-fx.ts`):** 26 frames following pixelfx's principles (palette ramps, 4 × 4 Bayer
    dither, effects facing right, wind-up/release/freeze/recovery): the crescent, a glint, the phantom's gale, the
    bolt, its burst and kindling, the ward, stun stars and four HUD icons. They are packed in rows below the stall.
  - **Interface:** the HUD chip (icon, key, cooldown) where foes are; a Skill touch pad named after the skill that
    dims while it recharges; the controls lists and fight tips name the skill; the creator's class cards name it.
- **Consequences:**
  - Each class plays differently beyond its lean; the skill tree (M3) can grow from these four skills.
  - `tests/skills.test.ts` (12) and smoke step 13 guard it (breaks `K1`–`K20`).
  - `tests/balance-baseline.json` was re-recorded: two values, where the hurt-tinted atlas copy is named by its size.
  - `[LIMITATION]` No automated check sees the effects drawn; screenshots did (TD-038).

### D-040: Aurelheim's characters, effects and props repainted (T-049)

- **Approval:** on 2026-12-11 the owner asked for Aurelheim's assets to be recreated: better, cleaner, light fantasy,
  detailed pixel art on every character. In a quiz the owner chose: characters and props (the backdrops stay as T-043
  left them); the same sizes with more detail; bright ivory, gold and sky blue; coloured outlines; the same frame
  counts; the same designs, redrawn; the effects repainted too; crimson kept for the corruption.
- **What:**
  - **`scripts/art/aurelheim-paint.ts`** (new): the ramps, a sky-blue `CLOTH` ramp that replaces burgundy, shading
    helpers lit from the upper right, and `selout()`, which edges every part in its own ramp's darkest shade.
  - **`aurelheim-actors.ts`:** the Royal Swordsman, Royal Sentinel, Dawn Archer, Gilded Champion and King Aldric, and
    their effects (`fx.*`, `glow.*`), redrawn in the same canvases, poses and frames.
  - **`aurelheim-world.ts`:** every prop and the portal repainted (houses, trees, the ruin arch, fountain, banners,
    stall, statues, decree, portrait, note, shrines, throne, chests, belongings); the barricade's emblem is sky blue.
  - Crimson stays only on the corruption: the knights' visor glints, Aldric's eyes, jewel and Phase II magic, and
    the king's clues among the props.
- **Consequences:**
  - No frame moves, so no hitbox, timing, telegraph or balance value changes. The portal is in the main atlas, so
    `atlas.png` is rebuilt too.
  - `tests/aurelheim-art.test.ts` (6) guards the frames, the outlines and the palette rules (breaks `R1`–`R14`).
  - `tests/balance-baseline.json` was re-recorded: the `aurelheimApproach` and `defeatHaze` pixel hashes.
  - The `A.ink` outline colour is no longer used by Aurelheim's sprites; the backdrops never used it.

### D-041: Aurelheim's backdrops repainted (T-050)

- **Approval:** on 2026-12-12 the owner called Aurelheim's background very buggy and asked for the mountains, the castle
  and the rest to be remade in the same positions, so that it looks professional. In a quiz the owner chose: the far
  layer's copy of the palace becomes a different landmark on the same cliff (art only, no renderer change); the
  palace's banners and carpet turn sky blue; the sun moves into view; a hazy back range is added behind the peaks.
- **What:** `scripts/art/aurelheim-scenes.ts` rewritten. The sky, far and mid layers paint through `Wrap`, a canvas
  that wraps at x = 960, so the layers tile without a seam. The six peaks keep their summits, now faceted and lit from
  the upper right under a smooth snow line, with a hazed back range behind; the cliff at x = 676 is limestone, its
  waterfalls run from lip to foot, and it carries the Sun Cathedral; the sun is at `AU_SUN` (x 340, y 62), in view
  from the first screen. The mid layer and the palace keep their layout and are repainted, with sky-blue cloth.
- **Consequences:**
  - The renderer, the scroll factors and the palace's rise are unchanged; only the four PNGs and their URLs change.
  - `tests/aurelheim-scenes.test.ts` (7) guards the sizes and summits, the seam, the snow line, the single landmark,
    the sun and the palette (breaks `R1`–`R12`).
  - `tests/balance-baseline.json` was re-recorded: the `aurelheimApproach` and `defeatHaze` pixel hashes.
  - Burgundy (`A.burg*`) is no longer used anywhere in Aurelheim's art.

### D-042: "Start your adventure" redrawn in pixels (T-051)

- **Approval:** on 2026-12-12 the owner said the screen was not good and asked for it to be clean, with a dark
  fantasy look. In a quiz the owner chose: the wanderer on an altar beside one panel of choices, fitting 1280 × 720;
  no boxed panel, like the main menu; "a very pixel design" for the choices; and trimmed helper text.
- **What:** `src/game/systems/creator-view.ts` renders the screen (`renderCreator()`), its pixel icons (`pxSvg()`)
  and the altar's pixels (`altarPixels()`); `creator.ts` mounts and wires it; `src/styles/creator.css` is rewritten.
  The wanderer stands on a stone altar at ×6 (×4 on small screens); the classes are four tiles with pixel glyphs;
  the choices are pixel tiles in one framed panel, colours as shaded swatches, and each field names its choice. One
  note replaces the helm and cape notes; the portrait note and the closing line are gone.
- **Consequences:**
  - Behaviour, saving and every `data-` hook are unchanged; the old `.creator-class-*`, `.creator-portrait*`,
    `.creator-swatch` and `.creator-price` classes are gone.
  - `tests/creator.test.ts` (7) guards the markup, the icons and the altar (breaks `U1`–`U9`); smoke step 2 guards
    the fit, the altar's scale and crispness, the caption and the value labels (`S1`–`S8`).
  - Smoke step 2 waits two frames after each resize before measuring; step 12 does not yet (TD-039).

### D-043: The open-world direction (T-052)

- **Approval:** on 2026-12-12 the owner gave an open-world directive: a deeply immersive, rewarding 2D pixel-art
  open-world adventure that players want to return to, drawing on atmospheric Metroidvanias, open-world sandbox
  adventures and exploration-driven indie games, with an identity of its own, intrinsic motivation over retention
  tricks, and quality over quantity. In a quiz the owner chose **one handcrafted, interconnected world first, with
  seeded descents kept as an optional replay layer for later**, and **abilities and knowledge** as what opens the
  world. It answers Q-003.
- **What:**
  - The genre position becomes an open-world Metroidvania you can dig into and build on
    ([PROJECT_VISION.md](PROJECT_VISION.md#genre-position-approved-d-043-d-044)). The directive's thirteen design
    philosophies become the pillars.
  - The world is Feilheim, far larger (D-044), handcrafted and the same in every game (R-R2, now approved).
  - It opens through remembered techniques and knowledge, and each gate has more than one key
    ([design/EXPLORATION.md](design/EXPLORATION.md)).
  - The descents move behind the Gate Below, as the optional replay layer (M5).
  - The roadmap is re-planned ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#how-the-phases-were-adapted)): M2 first
    builds the world engine (T-053–T-060) and then proves the loop in Feilheim above and below; M3 deepens builds and
    adds techniques; M4 builds the rest of the map; M5 makes the descents.
- **Consequences:**
  - D-008, D-018 and D-019 are superseded. REALM_DESIGN's chain of realms becomes the regions and strata of one
    Feilheim; Aurelheim stays a memory realm.
  - New rules R-E1–R-E7 are proposed ([CORE_DESIGN_RULES.md](CORE_DESIGN_RULES.md#9-the-open-world)).
  - Everything else in the new design is a proposal for the owner: the techniques, the rewards, the strata's eras,
    the death rule (Q-004) and growth from discovery in place of Kindling (Q-016).

### D-044: Feilheim, far larger, to dig into and build on (T-052)

- **Approval:** in the same quiz the owner answered "It should be Feilheim just a way larger version, and it should
  be Dig and build", choosing breakable terrain and building anywhere, knowing it is a large engine change. It answers
  Q-008: taller areas, now.
- **What:**
  - One far larger Feilheim: the surface grown west, east and up, with strata below it, each an older era
    ([design/WORLD_BUILDING.md](design/WORLD_BUILDING.md#target-world-feilheim-far-larger-approved-direction-d-043-d-044-details-proposed)).
  - The terrain can be dug through and built on everywhere but the story's warded places. Light claims the dark, and
    townsfolk move into homes the player builds ([design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md)).
  - The engine gains a vertical camera, a chunked and editable tile world, a light grid, a deterministic world painter
    and Save v2 for the player's changes
    ([TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044)).
- **Consequences:**
  - T-053 pays TD-019. Every change to the save's shape goes through Save v2 with a migration (rule 5).
  - The existing areas stay as they are, and `measure` proves it; new land grows around them.
  - Performance and the save's size are the main risks, so M2's proving ground measures both before content is
    built on the engine.
  - Not planned: survival meters, a falling-sand simulation, or digging and building in the story's places.

### D-045: The town's buildings become services (T-052)

- **Approval:** asked what should happen to the portfolio in Feilheim's buildings, the owner answered "change the
  buildings into stores, quest where you get tasks, etc". It answers Q-002 and replaces D-012.
- **What:**

  | Building | Service |
  | --- | --- |
  | Guild Hall, the Guild Master and the board | **The Guild:** tasks and bounties, taken from the board |
  | Blacksmith | **The Smithy:** pick tiers, weapons and armour, upgrades |
  | Ancient Library, the Archivist | **The Archive:** region maps, lore, training |
  | Hall of Memories | **Memories:** memories replayed, keepsakes, the journal |
  | The Cloakwright's stall | Capes, as today (D-038) |
  | — (new) | **A store** for everyday goods, run by the first townsperson brought home |

  More services arrive with the townsfolk
  ([design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md#homes-and-feilheims-restoration-proposed)).
- **Consequences:**
  - The portfolio panels leave each building as its service arrives (M2), together with the Old Wanderer's portfolio
    introduction and the HUD's "Adventure Mode" label. The credits stay.
  - The CV and portrait files stay in the repository until the owner decides about them (D-024).
  - The stores need the item model and an inventory (T-021); the Guild's tasks need quests v1
    ([design/QUEST_SYSTEM.md](design/QUEST_SYSTEM.md)).

### D-046: The vertical camera (T-053)

- **Approval:** the owner approved a vertical camera and taller areas on 2026-12-12 as the world engine's first step
  (D-044, answering Q-008). The framing below is how T-053 carries that out; the owner judges its feel in the proving
  ground (T-060) `[VALIDATE]`.
- **What:** `src/game/systems/camera.ts`, pure, with every number in `CAM_V`:
  - Areas one view tall (15 rows, `VIEW_ROWS`) keep the fixed height exactly. Only taller areas get the vertical
    camera.
  - It frames the floor the wanderer last stood on 68% down the view (`feetAt`), so a third of the view shows what
    lies below.
  - Jumps do not move it: the floor it frames changes only on landing, or when the wanderer drops below it.
  - A fall past that floor is followed, with up to 48 px of look-ahead at full fall speed.
  - The head never comes within 56 px of the top, nor the feet within 40 px of the bottom.
  - It eases at 6 per second and settles within 0.25 px; entering, respawning and resizing snap it.
  - In tall areas, foes more than 200 px above or below the view rest, as foes 200 px to the side always have.
  - `AreaDef.spawnRows` gives a spawn the row it looks down from for its floor.
- **Consequences:**
  - TD-019 is paid. `measure`'s earlier traces are unchanged, and `browser.cameraTrace` pins the framing.
  - Tuning the feel changes `CAM_V` and re-records `browser.cameraTrace`.
  - Tile caches stayed one canvas per area until T-054 (D-047), so tall areas had to stay small until then.

### D-047: The chunked tile world (T-054)

- **Approval:** the owner approved a chunked world as part of D-044 on 2026-12-12. This records how T-054 builds it,
  with one departure from the design the architecture proposed: the cells stay in one array per area. The owner
  accepted that departure on 2026-12-12, answering "Yes, start T-055" to "Accept keeping the cells flat (D-047) and
  start T-055?".
- **What:**
  - `src/game/systems/chunks.ts`, pure: `CHUNK` (32 tiles), `CHUNK_AHEAD` (128 px), `CHUNK_KEEP` (384 px),
    `chunkTiles()`, `forEachChunkIn()` and `ChunkStore`. The store keeps the painted chunks of one layer, each with
    the version it was painted at, so `invalidate()` makes chunks stale and `keepOnly()` lets far ones go.
  - `WorldRenderer` paints the tiles (`tileChunks`) and the crypt's back wall (`backChunks`) in chunks of 32 × 32
    tiles, with the same painter as before. A chunk is painted in the area's own coordinates, together with what
    reaches into it from around: tufts and drips from one row away, ledge posts from up to six rows above, and the
    crypt's pillars and cobwebs. So the chunks of a layer fit together without a seam.
  - Chunks in view are painted before they are drawn, so the view never shows a hole. After drawing, at most one more
    chunk within 128 px of the view is painted ahead, and chunks more than 384 px from it are let go.
  - `buildCaches()` paints nothing now. `invalidateTiles(c0, r0, c1, r1)` makes the chunks holding those tiles stale
    in both layers; T-055 will call it. `paintWhole()` paints a whole layer for checks and tools.
- **Departure from the proposal:** the architecture proposed chunks that each hold their own cells and an edit layer.
  The cells stay one flat `Uint8Array` per area (`AreaGrid.cells`):
  - Feilheim is bounded. At about 1,024 × 384 tiles, one byte a tile comes to some 384 KB, which fits in memory
    whole. Storing cells per chunk pays off for a world that streams from disk or has no edge, and this one does
    neither.
  - A flat array keeps a tile lookup to one multiply and an add, and leaves physics, traps, arenas, Aurelheim and
    `measure` unchanged.
  - Chunks are still the unit for everything else: caching and invalidation now; the saved edits (T-056), the light
    grid (T-057) and the painter's hashes (T-059) later. The edit layer comes with T-055 and T-056, keyed by chunk.
  - If the world ever has to stream, `AreaGrid` can move its cells into chunks behind the same queries.
- **Consequences:**
  - One canvas no longer limits an area's size. Memory holds only the chunks around the view: at most 12 a layer for
    a view up to 768 px wide.
  - Entering an area paints the chunks in view instead of the whole area.
  - An edit makes whole chunks stale, and a stale chunk in view is painted again at once. An edit at a chunk's corner
    re-paints up to four chunks a layer in one frame. With the CPU throttled 4×, a full chunk takes longer than the
    2 ms budget (TD-040); T-055 measures real edits.
  - `measure` names each frame's tile draws by chunk, and `browser.chunkTrace` pins the seams and the painting ahead.
  - *(Updated in T-055: an edit now re-paints only the tiles it touched, in place, with `repaintTiles()`. Marking whole
    chunks stale cost 25 ms a frame at 4× CPU in the dig site; TD-040.)*

### D-048: Crafting and the hand (T-055)

- **Approval:** the owner's answers to T-055's questions on 2026-12-12, in their words:
  - Where to dig: "A new dig site (Recommended)": a new pocket of soil and rock under Feilheim, reached through an old
    well, while the town, the crypt and Aurelheim stay warded. T-060 grows it.
  - The pick: "There should be a whole build function, so you need to find sticks and stones etc and build an
    pickaxe, take huge insparation from Minecraft, Corekeeper and especially terarria, The rare weapons you find in
    the dungeons meanwhile items etc you have to build,"
  - Placing: "Exactly same as terraria and corekeeper".
  - Edits before Save v2: "Kept until you reload (Recommended)".
- **What:**
  - **Crafting.** Tools, blocks and pieces are made from gathered materials; rare weapons are found in dungeons, not
    made. v1 has five items (stick, stone, soil, plank, the stone pick) and two hand recipes (the pick from 3 sticks and
    3 stones; 2 planks from 1 stick) in `systems/craft.ts`. Benches and more recipes are T-063.
  - **The hand.** The held item is used where a cursor points, within reach (5 columns and 4 rows from the wanderer's
    middle): a tool works a tile over its time (soil 0.3 s, rock 0.6 s, plank 0.15 s) and drops its material, and a
    block is placed where it may go, one every 0.15 s while held. Broken tiles and the forage fall, wait 0.35 s and fly
    to the bag from 88 px. A 9-slot hotbar holds what is carried, stacks of 99.
  - **Controls.** Mouse: hold the left button at the cursor; the wheel, 1–9 or a click choose a slot. Keys: F uses the
    item ahead (↑ above the head, ↓ below the feet); I opens the bag. Gamepad: LT uses, aimed with the right stick; the
    D-pad's ↑ and ↓ step through the hotbar; pressing the right stick opens the bag. This changes D-035's layout: LT no
    longer casts the class skill, which keeps LB. Touch has no hand yet (TD-041, T-064).
  - **The dig site.** The Old Well (`world/well.ts`, 64 × 48 tiles, theme `cave`, `editable`) below a well door at
    column 50 of the town square: soil and rock with caves, a root cave, ward stone around the shaft and landing, and a
    sealed chamber of the Ember Order deep below. Ten sticks and stones lie on its floors.
  - **What may change.** Only an area marked `editable` takes edits, and in it ward stone (`w`) never breaks. New
    tiles: `d` soil, `r` rock, `w` ward stone (solid) and `p` plank (one-way).
  - **Within the flat cells (D-047).** An edit writes the area's tile strings and `AreaGrid.cells`, and re-paints the
    tile and its eight neighbours in place (`WorldRenderer.repaintTiles()`).
  - **Inspiration, not imitation.** The genre's mechanics only; names, art and look are the game's own.
- **Replaces:** the design doc's "the pick is found in the Awakening Grounds", its digging with the strike and the
  Plunge, and a building mode on a held button. The blade stays a weapon.
- **Consequences:**
  - The bag, the forage taken and every edit last until reload; Save v2 (T-056) keeps them.
  - `measure`'s baseline was re-recorded for the kingdom's new door, which takes one roll from the seeded stream.
  - Touch players cannot dig or build yet (TD-041).
  - *(Updated in T-056: Save v2 now keeps the bag, the forage taken and every edit across reloads (D-049).)*
  - *(Updated in T-063 and T-059: crafting v2 added a workbench, a stone furnace and a copper anvil set down as tiles,
    ores, bars, picks and bricks; the world painter grew the Old Well into the Undercroft. Both are D-052.)*

### D-049: Save v2 (T-056)

- **Approval:** on 2026-12-12 the owner asked: "Polish the build system, add a lot of stuff, create good pixel assets
  for atleast 500 items, do research on good assets. Also expand the map extraordinarly, follow the MD files". Asked
  four questions, they chose every recommended option, among them "Save v2, then a huge Undercroft (Recommended)":
  first T-056, so digging, building and the bag survive reloads, then the larger map (D-051). That answer approves this
  change to the save's shape (CLAUDE.md rule 2). The other answers are D-050 and D-051.
- **What:** `src/game/systems/save.ts`, `CURRENT_SAVE_VERSION = 2`. `Save` is now `SaveV2`; `SaveV1` stays as the
  historical type.
  - `progress.gathered`: the forage picked up, as `${areaId}:${x},${y}` keys, by place rather than by its index in a
    list.
  - `character.bag` (`SaveBag`): `counts` as `[id, n]` pairs, a `hotbar` of `SAVE_HOTBAR_SLOTS` (9) ids or `null`, and
    `selected`. Item ids are plain strings, so a new item never breaks a save; on restore an unknown id is dropped and
    a count is cut to its stack.
  - `world.edits`: area → `"cx,cy"` → the chunk's edits as one string, `${hash}|${runs}`
    (`src/game/systems/edits.ts`, pure). `hash` is 8 hex digits of FNV-1a over the chunk's tiles as `buildWorld()`
    built them; `runs` are `;`-joined `${skip},${count}${ch}` over the chunk's tiles in row order. A tile set back to
    what it was is not stored. A chunk is applied whole or not at all.
  - `world.drops`: area → `[item, x, y]` for each item left lying (forage excepted). The newest `SAVE_DROPS_PER_AREA` (200)
    are kept, both when a save is written (`SaveManager.flush`) and when one is read (`cleanWorld`).
  - `migrate()` goes v0 → v1 → v2; `migrateV1ToV2` adds an empty bag, no gathered forage and an empty world.
    `normalizeV2` cleans field by field (`cleanBag`, `cleanWorld`); only a wrong type at the root or of a whole field
    (the world not an object, `gathered` not an array) makes a save corrupted, as in v1.
  - **A fix to v1's backups.** `loadSave` used to back every migrated save up under `v0`, so a v1 text would have
    been filed as v0, or not backed up at all if a v0 copy already existed. The backup now follows the version it came
    from: `yf:adventure:backup:v0`, or the new `yf:adventure:backup:v1` (`SAVE_BACKUP_V1_KEY`), each written once.
    A failed backup is retried with its own reason (`pendingBackup`, `SaveManager.flush`).
  - **Pruning.** `pruneBackups()` keeps the newest `SAVE_BACKUPS_KEPT` (3) timestamped backups under each prefix
    (`corrupted:`, `replaced:`) after writing one; the v0 and v1 copies are never pruned. A large world makes each
    full-copy backup larger, and the browser's storage is about 5 MB per origin, counted in UTF-16. It needs `key()`,
    `length` and `removeItem()` on the storage (localStorage has them) and is skipped silently otherwise.
  - `SaveManager.beforeWrite`: the game copies the bag, the gathered keys and the lying items into the save just
    before each write. `Bag.onChange` and `Game.editTile()` mark the save dirty.
- **Claude's calls, made without the owner and reversible, listed for the owner to confirm:**
  1. **Forage counts as taken when it is picked up**, keyed by place. T-055 marked it when it was laid out, which,
     once saved, would have removed forage the player never took.
  2. **Items left lying are saved**, the newest 200 an area.
  3. **A stale chunk is skipped.** When a chunk's hash no longer matches the area as built (the world was repainted,
     as T-059 and T-060 will do to the Old Well), its saved edits are not applied: the chunk stays as built, and its
     edits stay in the save untouched until the player edits that chunk again.
  4. **Warded air.** A new tile `:` in the Old Well is open like `.` but takes no block, over the landing (columns 3–16,
     rows 6–10), the shaft (columns 7–9, rows 0–5) and the first passage east (columns 17–27, rows 8–11). Without it
     a player could wall the way off before having a pick (R-E2), and saving would make that soft-lock permanent.
  5. **Pruning to three.** Only the newest three timestamped backups of each kind are kept (above).
  6. **Forage renews before the pick.** Until the bag holds a pick, forage taken is not counted as gathered and lies
     there again on the next visit. Before the pick the Old Well offers 4 sticks and 4 stones within reach, so stones
     placed or planks made first could leave too few for the 3 + 3 pick; saved, that would be a permanent soft-lock
     (R-E2). Sticks and stones can be farmed this way only until the pick is made.
- **Every saved change is checked.** `editAllowed(was, now)` in `systems/dig.ts`: the tile as built must be one the
  pick breaks (`DIGGABLE`) or open air `.`, and the new tile must be `.` or one an item places (`PLACEABLE`). A stale
  or hand-edited save can never open ward stone or fill warded air.
- **Consequences:**
  - Rule 5's save is now v2. A v1 save upgrades on load and is kept once under `backup:v1`.
  - The hotbar is fixed at 9 slots in the save. Ids are strings, so the item catalogue (D-050) needs no save change;
    changing the hotbar's size or the stacks' meaning would need v3.
  - The worst case tested, the Old Well's lower right chunk (32 × 16 tiles) dug to a checkerboard, is under 5,000
    characters; the whole 64 × 48 Old Well at worst is estimated at about 16 KB, not measured.
  - The edits made in today's Old Well will mostly be skipped once the Undercroft repaints it (D-051).
  - Placed light and the map seen are not saved yet: T-057 and T-058.

### D-050: The item catalogue and its art

- **Approval:** the owner's answers on 2026-12-12 (see D-049), in their words:
  - The item mix: "Tiers × families (Recommended)": about 12 material tiers, each giving tools, blocks, walls,
    platforms, furniture, armour and light, plus ores, bars, potions and decor. Every item must build, dig, fight or
    light something (R-P1).
  - Weapons: "Common crafted, rare found (Recommended)": each tier crafts a basic sword, spear, bow and hammer; named
    and rare weapons drop only in dungeons and from bosses (as D-048).
  - Art: "Painted by code (Recommended)": 16 × 16 icons painted by TypeScript in `scripts/art/` from the palettes;
    research on other games informs the technique only.
- **Status:** approved, not built. No task holds it yet.
  *(Updated in T-065, 2026-12-12: built as data and art ([feature doc](features/T-065-item-catalogue.md)). 530 items in
  `src/game/data/catalogue.ts`, `items-rare.ts` and `items-misc.ts`; only 5 are live (stick, stone, soil, plank, the
  stone pick) and 525 are `planned`: listed with notes, recipes and icons, not yet obtainable. The stations (workbench,
  furnace, anvil) and their recipes come with T-063 (crafting v2); ores with T-059 and T-060. 530 icons in
  `public/art/item-icons.png`, painted from 85 templates in `scripts/art/icons/`.)*
- **What (T-065):** 336 items from twelve material tiers (`MATERIALS`) × 29 families (`FAMILIES`), as each family fits a
  tier, plus soil, 53 rare weapons and 140 misc items (potions, gems, trinkets, keys, writs, drops, dyes, decor); 324
  recipes (hand 3, workbench 249, furnace 6, anvil 66), of which the bag offers the two hand recipes whose output is
  live. Every tier crafts a sword, spear, bow and hammer; the rare weapons come only from dungeons and bosses, stack to
  1 and have no recipe.
- **Claude's calls in T-065, made without the owner and reversible, listed for the owner to confirm:**
  1. **Light from the upper right** for icons, the direction Aurelheim's ramps already use.
  2. **A selective outline ("selout"):** each icon's outline is the darkest step of the neighbouring part's ramp; where
     two parts meet, the darker one wins. No black outline.
  3. **The tier names** build on DIGGING_AND_BUILDING's nouns: 12 materials in order (tier = position): Timber, Stone,
     Bone, Copper, Iron, Silver, Emberforged, Gilded, Crimson, Basalt, Obsidian, Gate-steel. Timber and stone are the
     surface's; bone, copper, iron and silver the Undercroft's; emberforged, gilded and crimson the Buried Kingdom's;
     basalt, obsidian and gate-steel the Gate's.
  4. **A part in the item's own material takes a darker ramp** so it does not blur: a timber pick's haft takes
     leather; otherwise basalt.
  5. **Pick power:** a pick breaks ground no harder than its power. The stone pick has power 2, every other pick its
     tier; today's soil, rock and plank are hardness 1. The axe does not dig.
  6. **The old id `pick` became `stone-pick`;** a save holding `pick` gets the stone pick (`ITEM_ALIASES`). The hand
     recipe keeps the id `pick`.
  7. **Invented lore** in the misc and rare items: the red vault, brewing at the furnace, writs that teach recipes, the
     drawback of the Signet of the false sun, and the 53 rare weapons' names, which tie to the docs' places (the
     Ossuary, the Guardian, the Ember Order, Aldric, the Gilded Champion, the Dawn Archer, the Royal Sentinel, the
     Undercroft, the Buried Kingdom, the Gate Below, the Bell Spire, the Barrow Moor, the Ashen Wood).
- **Consequences:**
  - T-055's dig icons are 12 × 12, a deviation from the 16 × 16 icons to fix when the catalogue is built.
    *(Fixed in T-065: the bag, the hotbar and items lying draw from the 16 × 16 sheet. The 12 × 12 `item.*` frames
    still sit on the dig sheet, unused: TD-042.)*
  - The save already takes any item id (D-049).
  - *(T-065)* Blocks and materials stack to 999 (was 99). Only a pick digs, and only ground no harder than its power
    (`DIGGABLE`'s `hard`, `digInfo()`).
  - *(T-065)* One more image loads at start, `public/art/item-icons.png` (31 KB).
- **Open, not decided here:**
  - The light direction for icons: ART_DIRECTION's palette rules against Aurelheim's ramps lit from the upper right.
  - The outline style for icons.
  - The tier names. DIGGING_AND_BUILDING already names materials (iron ore, emberstone, gilded stone, crimson
    crystal, basalt); the catalogue must build on those nouns.
  - *(Decided in T-065 as Claude's calls 1–3 above, for the owner to confirm.)*

### D-051: The Undercroft: size and order

- **Approval:** the owner's answer "Save v2, then a huge Undercroft (Recommended)" on 2026-12-12 (see D-049).
- **What:** first Save v2 (T-056, done), then the world painter (T-059) grows the Old Well into the Undercroft, about
  512 × 192 tiles of strata, caves, ores and handmade rooms.
- **Status:** approved, not built.
  *(Updated in T-059, 2026-12-12: built ([feature doc](features/T-059-world-painter.md)). The world painter
  (`src/game/world/paint.ts`) paints the Undercroft (`src/game/world/undercroft.ts`), 512 × 192 tiles under the
  kingdom, around handmade pieces; the area keeps the id `well`. What was decided without the owner is D-052.)*
- **Consequences:**
  - The shaft and the chunks' coordinates in today's Old Well will move. Edits made there will then fail their chunk
    hash and be skipped, not misapplied (D-049, call 3).
    *(T-059: so it proved. Items left lying in the old Old Well keep their old coordinates; see D-052 and TD-044.)*

### D-052: Crafting v2 and the Undercroft as built (T-063, T-059)

- **Approval:** D-048 approved crafting v2 (a workbench and stations, T-063). The owner's request on 2026-12-12
  ("Polish the build system, add a lot of stuff, create good pixel assets for atleast 500 items ... Also expand the
  map extraordinarly, follow the MD files") and their answer "Save v2, then a huge Undercroft (Recommended)" approve
  the Undercroft (D-051). Everything below that the owner did not decide is Claude's call, made without the owner and
  reversible, listed for the owner to confirm.
- **What (T-063, crafting v2, `b7a553c`, [feature doc](features/T-063-crafting-v2.md)):**
  - **Stations are tiles.** A workbench `n` (item `timber-station`, made by hand from 10 sticks), a stone furnace `f`
    (`stone-station`, 10 stones at a workbench) and a copper anvil `a` (`copper-station`, 10 copper bars at a
    workbench). They are open tiles (Air) drawn from the item's icon; a station stands on ground, takes no block on top,
    and falls into the bag's reach when the ground under it is dug. `stationsNear()` (`systems/dig.ts`) finds the
    stations within the hand's reach (5 columns, 4 rows).
  - **Recipes.** `ALL_RECIPES` (`systems/craft.ts`) is the catalogue's recipes whose output and inputs are live (21
    today); `RECIPES` the hand ones (the pick, planks, the workbench); `recipesAt(near)` those the stations near allow.
    The bag lists them by hand, at a workbench, at a furnace and at an anvil. A station's recipes show greyed, with the
    way to get it, when none is near, and a click checks for the station again.
  - **Ground** (`DIGGABLE`): roots `o` give sticks (hardness 1), bone `k` raw bone (2), copper ore `u` (2), iron ore `i`
    (4), silver ore `v` (5), emberstone `e` (6). Pick power: stone 2, bone 3, copper 4, iron 5, silver 6, emberforged
    7. A pick digs a quarter faster per step of power above `max(2, hardness)` (`digTime()`), so the stone pick keeps
    T-055's times.
  - **Building:** a timber block `h` (1 stick), stone bricks `s` (2 stones), and bone `j`, copper `c`, iron `x`,
    silver `y` and ember `z` bricks (2 bars, or 2 raw bone, each). All are solid ground (`GROUND`, `cellOfTile`), and
    everything built comes back to any pick (hardness 1, R-E2).
  - **Live items: 29** (was 5): the five from T-055, and the three stations, the picks from bone to emberforged, raw
    bone, copper, iron, silver and emberstone, bars from copper to ember, the six bricks and the timber block. The
    other 501 stay `planned`.
  - **The hotbar:** the bag shows a "To slot N" button on each item (`Bag.hold()`), so an item can be held when the nine
    slots are full. A pick swapped mid-strike starts the strike again at its own pace.
- **What (T-059, the world painter and the Undercroft, `49437e3`, [feature doc](features/T-059-world-painter.md)):**
  - **The painter** (`src/game/world/paint.ts`): `WORLD_SEED` (fixed), `hash32` (salted, apart from the renderer's
    `tileHash`), `noise`, `fbm`, `Grid` and `Mask`. Pure and Node-safe; it never calls `Math.random()`, `Date` or the
    game's rng.
  - **The Undercroft** (`src/game/world/undercroft.ts`): 512 × 192 tiles; its columns lie under the kingdom's at an
    offset of 156, so the well's shaft comes down at column 206. `PAINTER_VERSION` 1; the painted land is pinned in
    tests by a sha256 prefix (`4a3a4dfcb1e66357`). Strata: soil with rock lenses and roots to about row 40, a blend
    of soil and rock to about row 56, then rock with soil pockets, the boundaries wandering by noise. Caves, worm
    tunnels (one a chunk below the soil), a headroom pass (open runs at least 3 tall), veins by depth and bone round
    the crypt's shell. A frame of ward stone; only the shaft opens at the top. 178 pieces of forage (56 sticks, 122
    stones), 8 of them the landing's.
  - **Handmade pieces**, masked from the painter: the Old Well's landing, passage and root cave; the Old Mine (a shaft
    of short planks two rows apart, left and right in turn, galleries at rows 30, 60 and 92, the Shrine of the Old
    Mine, 4 skeletons); the Smithy's cellar; the Hollow Crypt's ward shell; the Ember Order's chamber; the Seal at the
    bottom.
  - **Place boxes:** a trigger with a `box` (`EntityDef.box`) names its place and shows its card only while the
    wanderer's feet are inside it.
  - **Saves:** edits saved in the old 64 × 48 Old Well fail their chunk hash and are skipped, kept in the save (D-049,
    call 3). Items saved lying inside ground are lifted to the first open tile above (`Hand.unbury()`), or let go if
    none is open. Forage is keyed by place, so the moved forage lies there again once.
- **Claude's calls, made without the owner and reversible, listed for the owner to confirm:**
  1. **The stations and their makers:** stations are tiles; the workbench is made by hand from 10 sticks, the furnace
     from 10 stones and the anvil from 10 copper bars, both at a workbench.
  2. **Hardness and the pick order:** bone and copper yield to the stone pick, iron to copper, silver to iron,
     emberstone to silver.
  3. **Dig speed by power:** a quarter faster per step above the ground's hardness (at least 2).
  4. **Bricks for six materials** and a timber block, all coming back to any pick.
  5. **The "To slot N" button** to hold any carried item.
  6. **The Undercroft's layout:** the strata, caves and vein depths (copper rows 34–120, iron 80–170, silver 125–184,
     emberstone 160–185; bone round the crypt's shell) and where each handmade piece lies.
  7. **The offset 156,** so the Undercroft lies under the kingdom and the well's shaft comes down where the well
     stands.
  8. **The id `well` kept,** with the name "The Undercroft", because saves and the kingdom's door name it.
  9. **The Old Mine's shrine and its 4 skeletons, and the Smithy's cellar** (columns 244–262, under the kingdom's
     smith at column 88).
  10. **The tablets' words:** the Miner's tally, the warded wall and the last seal.
  11. **No save version bump for items lying in the old Old Well.** They keep their old coordinates, 156 columns
      (2,496 px) west of where they lay. Save v2 was made the same day and the game has never shipped (no remote, no
      release), so no player's save holds them. A release before this is fixed must add a v2 → v3 migration that
      shifts the `well` drops by 156 columns (TD-044).
- **Consequences:**
  - T-063 and T-059 are done; the proving ground (T-060, queued) keeps the Undercroft's perf scenes still to do.
  - The painter runs at every boot: about 30 ms in Node, about 250 ms with the CPU throttled 4× (cold). A chunk full
    of ground costs a frame of up to 40 ms at 4× when it is first painted (TD-043).
  - Darkness in the Undercroft is one value for the whole area until light (T-057); the map does not yet show what was
    seen (T-058).
  - `src/game/world/well.ts` is no longer built by the game; it stays as the small dig site the T-055/T-056 tests use.

### D-014: Seeded randomness for gameplay (T-011)

- **Approval:** the owner chose the T-011 prompt on 2026-12-10, approving D-014 with three points: (1) one gameplay
  stream per game from a 32-bit seed (spawn groups, foes' idle phases, facing and choices, the souls and flasks they
  drop, relic order, urn souls and the blessing; particles, sound and the idle animation of props keep `Math.random()`);
  (2) every game rolls a new seed, dev builds can replay one with `?seed=` while production builds ignore it, and the
  seed is not shown to players or saved yet (a seed per descent, shown on the end screen, is M2's — TD-035); (3) nothing
  the game rolls today changes (the same draws in the same order; `tests/balance-baseline.json` gains one key and keeps
  every other value). Everything else stays within the documented rules.
- **What:**
  - **Generator (`src/game/engine/rng.ts`):** `Rng` (`next()` in `[0, 1)`), `createRng(seed)` (sfc32 seeded through a
    splitmix32-style mixer with 12 warm-up draws), `randomSeed()` (`crypto.getRandomValues()` with a `Math.random()`
    fallback), `parseSeed()` (whole numbers `0`–`4,294,967,295`) and `MAX_SEED` (`0xffff_ffff`). Pure and Node-safe.
  - **One stream per game (`src/game/game.ts`):** `GameOptions.seed`, `readonly Game.seed` and public `Game.rng`
    (harnesses may swap it), created at the start of `Game`'s constructor so every host built afterwards can read it.
  - **Wiring to systems:** `World.rng` (`combat/types.ts`), `LootHost.rng` (`systems/pickups.ts`) and `AreaHost.rng`
    (`systems/area.ts`) are live getters (`get rng() { return game.rng; }`) read at draw time (never copied, so harness
    swaps take effect immediately); `FoeSpawnContext.rng` (`combat/registry.ts`) feeds every foe constructor's third
    argument (`Foe`, `Skeleton`, `Crow`, `Guardian`, `Dummy`, `RoyalSwordsman`, `RoyalSentinel`, `DawnArcher`,
    `GildedChampion`, `KingAldric`).
  - **What rolls from it (same order as before):** random spawn groups (`AreaGrid.build()` Fisher–Yates shuffle); foes'
    idle phases (`Foe`, including the crow's hover bob); the skeleton's facing and dropped souls; the crow's initial
    wait, post-recover wait, side and dropped souls; the Guardian's and King Aldric's attack choices; drop scatter
    velocities, flask rolls, relic order and urn souls (`Loot`); and the first-shrine blessing (`Game.rest()`).
  - **What stays on `Math.random()`:** particles (`Game.burst()`, `emitAmbient()`, landing dust, portal/chest/shrine
    sparks, flask heal ring), sound (`src/scripts/sound.ts`, `src/game/aurelheim/audio.ts`), props' idle animation
    phases (`Game.buildArea()`), the hollow wall's dust (`AreaGrid`), shockwave sparks (`BossArena`), foes' and King
    Aldric's bursts (`combat/foes.ts`, `aurelheim/aldric.ts`), and `randomSeed()`'s fallback without `crypto`.
  - **Dev replay (`src/main.ts`):** `devSeed()` reads `?seed=` only when `import.meta.env.DEV` (production builds strip
    it and pass `seed: void 0`); `window.__game.seed` exposes the seed in dev builds.
  - **Measurement (`scripts/measure.ts`):** the nine existing browser blocks set `g.rng = { next: () => Math.random() }`
    and the Node half uses `MATH_RNG`, preserving every recorded baseline value; section 15 (`browser.seedTrace`) opens
    three fresh pages (`?seed=20261210` under two `Math.random()` noise streams and `?seed=20261211`), clears the save
    once the title screen loads (after the previous page's `pagehide` flush), plays a crypt descent through the
    Guardian, verifies zero stray draws and noise-invariance, and records `replay` and `otherSeed`.
- **Consequences:**
  - R-R4 is met for today's content, and **TD-018** is paid.
  - Draw order is unchanged, so every earlier value in `tests/balance-baseline.json` stays identical; `browser.seedTrace`
    is new.
  - Any new gameplay draw, or a new foe placed in the crypt, moves every later roll of a seed, so `browser.seedTrace`
    changes with it. Re-record it on purpose and say why.
  - Node tests (`tests/rng.test.ts` plus the three determinism/spawn-roll tests in `foe-registry.test.ts`,
    `adventure.test.ts` and `aurelheim.test.ts`, and scripted RNG tests in `pickups.test.ts` and `area.test.ts`) and
    `npm run measure` guard it (all 26 breaks `G1`–`G15`, `W1`–`W5`, `R1`–`R4`, `C1`, `M1` proved).
  - `[LIMITATION]` One stream per game: a seed replays a game only with the same play from the title. Entering an area
    again rolls its groups again, and the kingdom's training dummy rolls each time it spawns. The seed is not shown or
    saved, so a player cannot report it yet (TD-035).

### D-053: Polish toward the genre's look and feel, a surface world with biomes (owner, 2026-12-12)

- **Approval:** the owner, 2026-12-12, after playing T-059's build: "You have to polish it, it looks very buggy ...
  make it look like Corekeeper, Terraria, etc, So the game should be very clean and smooth. I don't like the current
  UI. The UI is very AI looking and simple, does not look like a pixel game. It's also not user friendly. I don't like
  when you have to scroll to find things ... items are just laying on the floor, floating ... make it so they stick to
  the ground. When you break them, then they fall and you can use them ... the open world should not only be in a
  cave, it should also look the same as it looks in the first part, Feyliheim ... big open world game with different
  biomes, snow, etc." The owner asked for a loop of one to two hours of polish.
- **What:**
  1. **A pixel game UI** in the manner of the genre (Core Keeper, Terraria): slot grids, bevelled pixel frames, pixel
     type, icons first. Original art and layout, no copied assets or screens (R-A rules on originality hold).
  2. **No scrolling** on the main screens: the bag and crafting, the character creator and the menus each fit on one
     screen at 1280 × 720 and up.
  3. **Forage set into the ground:** sticks, stones and the like are part of the world (tiles or fixtures that stand on
     the ground) and become items only when broken; items that are dropped fall and rest on the ground.
  4. **A surface open world** that looks like Feilheim's first part (the same art, sky and backdrops), large, with
     biomes such as snow, above the Undercroft.
  5. **Clean and smooth:** a bug and feel pass (frame pacing, the chunk-paint hitch TD-043, visual glitches).
- **Tasks:** T-067 (the bag screen), T-068 (forage in the ground), T-069 (the surface world and biomes), T-070 (the
  rest of the UI in the pixel style: HUD, menus, creator, dialogue), T-071 (the smoothness and bug pass).
- **Consequences:** T-068 changes how forage is saved (gathered places become terrain edits or a new field: a save
  change needs a version bump and a migration, decided in T-068). T-069 changes the world's layout and the save's
  areas; the owner approved the direction here, and its size and biome list are Claude's calls recorded in T-069.

### D-054: The Wildlands, the surface world east of the town (Claude, 2026-12-12)

- **Under:** D-053 item 4, which left the size and biomes to Claude.
- **What:** a new area, `wilds` (`src/game/world/wilds.ts`), painted from the fixed seed in the kingdom's own art: the
  same ground, red grass, night sky and backdrops (theme `kingdom`). 1280 × 112 tiles, the ground resting near row 40,
  with soil, rock, caves and copper, iron and silver below it. Three biomes west to east: the Feilheim Reach (graves,
  dead trees, crosses, as in the town), the Ashwood (a dense dead wood, ferns and mushrooms, more twigs) and Frostfell
  (mountains to 20 rows above the rest, snow over the grass, falling snow, a colder sky, silver only here). Each biome
  names itself on entry (`box` triggers).
- **Joined, not stacked:** the East Road, a gate at the kingdom's col 197, leads to the Wildlands' west end, and a
  signpost there leads back (spawn `east`). D-053 said "above the Undercroft"; the Undercroft stays its own area under
  the well, because joining two areas vertically needs streaming that the engine does not have (TD-043). The kingdom
  keeps its fixed size, so its coordinates, tests and the measure snapshots that depend on them hold.
- **The kingdom's ground can be dug where an area allows it:** `#` is in `DIGGABLE` (soil, hardness 1) and is footing
  for blocks. The town itself is not editable, so nothing there changes.
- **The sky follows the land:** `AreaDef.horizon` (the ground row per column) sets the horizon to the average ground
  across and beyond the view, so the backdrops rise with hills and mountains and never jump. `AreaDef.skyRow` is the
  fallback.
- **Measure:** the gate is one more kingdom entity, so one more roll from the seeded stream; the baseline was
  re-recorded (as for the well door), and with the gate taken out the old baseline matched exactly.
- **Not done yet:** no foes there yet (the caves below have been dark since T-072);
  no day and night; three biomes, where more (a marsh, a desert of ash) can follow the same pattern.

### D-055: Pixel type for reading text, and the world behind the title (Claude, 2026-12-12)

- **Under:** D-053 item 1 ("does not look like a pixel game").
- **What:** `--font-body` is Pixel Operator, as the labels are, so dialogue, panels, the creator and the notes are all
  drawn on the pixel grid; Alegreya Sans had been the reading face since the portfolio. The genre's games set every word
  in pixel type. The title screen, a bonfire on black until now, stands in front of the kingdom's own sky, far hills and
  middle distance, drifting west at three speeds (CSS only, no game boot), shaded so the menu stays readable.
- **Fit:** the pixel face runs wider; the creator's look panel came out 8 px too tall, and its gaps and note shrank to
  fit (no scrolling at 1280 × 720 or 1920 × 1080, checked).
- **Undo:** one token and one CSS block.

### D-056: The dig cursor (Claude, 2026-12-12)

- **Why:** the owner, 2026-12-12: "its very buggy now, the square block to destroy a block follows the cursor". A
  headless probe found it. The mouse found its tile through the step's camera, which runs ahead of the camera drawn
  while it eases, so on turning the box sat a whole tile (16–17 px) off the mouse on 5 of 60 frames held still. The box
  also followed the mouse anywhere on screen, red over the sky and far past reach, as a thin 1 px outline.
- **What:**
  - The mouse picks its tile through the camera the last frame was drawn with (`WorldRenderer.drawnCam`). Since then
    a box seen off the mouse was one frame of camera movement (3 px once, at a tile edge, during a turn).
  - In reach, the tile under the mouse is the one, as before.
  - Past reach, the hand looks a tile at a time from the wanderer's middle toward the mouse: the first ground on the
    way for the pick, the open tile before it for a block (beside the ground, not at its corner), else the last tile
    still in reach, shown there only if Use would act. The cursor never leaves the reach.
  - The box shows only where Use would act, on ground in reach that refuses (ward stone, rock too hard), or on air a
    block cannot lean on. It never shows over the sky, past reach, or in an area that is not editable (the town).
  - It is drawn as pixel corners on a dark rim with a faint fill when Use would act, in whole pixels.
- **Review:** two independent reviewers read the change; a block past reach over the sky still slid a red box along
  the edge of the reach, a block aimed at a ground corner diagonally landed where it could not lean, and the rim's
  see-through corners doubled up. All three were fixed before the commit, with a test.
- **Undo:** `aimPointer` and the `shown` rule in `src/game/systems/hand.ts`, `drawnCam` (render.ts, game.ts),
  and `corners` in `bag-ui.ts`.

### D-057: The hotbar only where the hand works (owner, 2026-12-12)

- **Why:** the owner, 2026-12-12: "this shouldnt even show until you start the adventure either beneeth the weil or in
  The feilheim reach". It showed in the town once anything was carried (T-055).
- **What:** the hotbar shows only in an editable area (the Old Well, the Undercroft, the Wildlands). Elsewhere the
  number keys and the mouse wheel leave the held slot alone. The bag (I) still opens anywhere, with its own hotbar row.
- **Undo:** one condition in `Game.update` and two in `wireHand`.

### D-058: Growth by XP and levels, and the skill tree (owner, 2026-12-12)

- **Approval:** the owner answered a quiz on 2026-12-12. In the owner's words:
  - "skill points come from XP and levels (XP from foes, digging, ore and discoveries)"
  - "the four class skills are the roots of the tree"
  - "respec costs souls"
  - "effects follow pixelfx's principles" (D-039 and [production/ART_DIRECTION.md](production/ART_DIRECTION.md))
  - "the tree should be clean, fun and addicting, with stats like damage and HP"
- **Supersedes D-022** (Kindling: souls as experience) and **answers Q-016**: growth comes from XP earned in play, by
  fighting, digging ore and discovering, not from souls spent at shrines. Souls stay a currency; a respec costs souls.
- **What:** the approved design is the final spec in [design/SKILL_TREE.md](design/SKILL_TREE.md) ("Embers of Craft"),
  built in three steps:
  - **A. XP, levels, Save v3, the HUD bar and the level-up** (T-075, implemented): `src/game/data/xp.ts` (the curve
    `xpToNext(L) = round(20 + 12(L−1) + 1.5(L−1)²)`, level cap 30, kill XP by foe kind, a first-kill bonus of 8, the
    per-area anti-grind ledger cleared on every level-up, dig XP for bone and ore only, discovery XP, the Guardian's
    120 and Aldric's 200 with a bonus point each, once per save), `src/game/systems/growth.ts` (pure `grant()`,
    levels and points), the grant hooks in `Game`, `fx.kindleup` (3 frames, `scripts/art/growth-fx.ts`), the
    `levelup` sound, +1 heart per level, and the XP bar in the HUD's place plate.
  - **B. The tree's data, modifiers, stat and keystone nodes, the tree screen and respec** (T-076, approved, not built).
  - **C. The four new abilities, their effects and the second slot** (T-077, approved, not built).
- **Save v3** (CLAUDE.md rule 5): `progress.xp = { total, ledger, firstKills, seenRegions }` and
  `character.tree = { ranks, slots, respecs, bonusPoints }`; `migrate()` chains v0 → v1 → v2 → v3; a v2 save is kept
  once under `yf:adventure:backup:v2`; each new field is cleaned on its own. The v2 → v3 step pays TD-044: items a v2
  save left lying in `well` move 2,496 px (156 columns) east. The illusory wall's XP is kept once per save by a new
  boolean flag, `progress.flags.illusory` (unknown flags were already kept, so no shape change beyond v3).
- **Calls made in step A** (Claude's, within the spec):
  - Slot 1 is stored as `null`, meaning the class's own skill; the save does not name the class skill until T-076
    lets the slots change.
  - The first-kill bonus is paid only for kinds worth XP (not the dummy, and not the bosses, whose lump is separate).
  - XP starts at 0 for an older save: no XP is paid back for chests, relics or bosses earned before v3. King Aldric's
    lump and point are paid on the next completion of the memory, guarded by `bonusPoints`; the Guardian's only in a
    fight (a Guardian beaten before v3 is built already dead and pays nothing).
  - The spec's first-level line "Skill point! Press P" waits for T-076, which adds P; until then every level-up reads
    "Level N · a skill point" and the pip's tooltip says the tree comes soon.
  - Respec's counter decay on level-up (spec §5) is left to T-076 with the rest of respec.
- **Measure** (re-recorded 2026-12-12, `npm run measure -- --update`): the Node part did not change. The browser part
  changed in 659 values, every one explained by two causes:
  - **The atlas grew** from 512 × 620 to 512 × 648 (`fx.kindleup`'s 3 frames below the class skills' frames; no
    frame moved). The tinted copies of the atlas are named by their size in the render trace, so
    `renderTrace.overlaysAndBlink[0–1].ops` changed (2 values). Proof: with every XP grant turned off and the atlas
    as before, `measure` matched exactly; with XP off and the new atlas, only these 2 values differed.
  - **XP grants and level-ups in the traced frames** (the rest): the loot trace's skeleton (13 XP), relic chest (15),
    relic (30) and Guardian (120) and the area, arena and combat traces' kills, walls and keepsake chest add save writes
    (`saveWrites`: lootTrace 4 segments, areaTrace hollowWall and illusoryWall, arenaTrace guardianVictoryAndReload);
    each level-up adds its 6 embers through `Math.random()` (`fxEmits`, `rngCalls` in lootTrace, arenaTrace and
    combatTrace), its disc of light (`lights`) and its frame (`draws`), and restores a heart (`hp`). The harness's
    gameplay rng is the same seeded stream as `Math.random()`, so those embers also change which relic and drops come
    next (`lootTrace.relics`/`blessingAndCompaction`: `relics`, `pickups`, `maxHp` through Emberheart, and the
    relic's `title`). In the render trace, Aurelheim's first entry (40 XP) levels up just before the trace stops
    stepping the game, so `fx.kindleup.0` and its light are drawn in every later traced frame: one more op in each
    `renderTrace` frame (`backdrops`, `alphaAndShake`, `entitiesAndCulling`), one more light in the dark ones, and
    the 4 pixel hashes. Counts by field: lootTrace blessingAndCompaction relics/pickups/maxHp/hp 55 each, lights/draws
    52 each, rngCalls/fxEmits 5 each, title 3, saveWrites 1; lootTrace relics lights 33, relics/pickups/maxHp/hp 16 each,
    draws 9, title 7, rngCalls/fxEmits 6 each, saveWrites 4; lootTrace dropsAndMotion lights 23, rngCalls/fxEmits 14
    each, saveWrites 1; lootTrace aurelheimKeepsake saveWrites 1; arenaTrace guardianVictoryAndReload lights 52,
    rngCalls/fxEmits 15/14, saveWrites 1; combatTrace bladeAndBreakables rngCalls 5, cryptHazards rngCalls 4; areaTrace
    hollowWall saveWrites 3, illusoryWall saveWrites 1; renderTrace entitiesAndCulling ops 14 and lighting 4, backdrops
    ops 11 and lighting 2, alphaAndShake ops 7, overlaysAndBlink ops 2, pixels 4.
  - **After review (2026-12-12, re-recorded again):** the render trace now clears `levelUpT` in `resetRenderSeg` and
    after `enterAurelheimNow()`'s entry, as it already clears the echo, so no traced frame keeps a frozen level-up.
    Before that second re-record `measure` differed in exactly 42 values, all in `browser.renderTrace`: 32 `ops`
    (backdrops 11, alphaAndShake 7, entitiesAndCulling 14) and 6 `lighting` (backdrops 2, entitiesAndCulling 4), each
    exactly one fewer, plus the 4 pixel hashes. No other trace changed. A following `npm run measure` matched exactly.
- **Undo:** a level-up and every grant go through `Game.grantXp()`; turning it off restores the old play exactly
  (shown above). Save v3 stays (a later version would migrate from it).

### D-059: The Warding Bell turns hazards too (owner, 2026-12-13)

- **Why:** Q-018 asked whether the bell should turn spikes and pendulums as it turns foes' blows. The owner answered
  "Hazards too".
- **What:** no code change: traps strike through `PlayerCombat.hurtPlayer`, as foes do, so the bell turns them aside
  for a Toll and the ring grants its ward heart (spec §4D). A test in `tests/abilities.test.ts` now pins it (T-081).
- **Watch:** a ward heart earned on a spike pit is a small, slow farm (the bell's cooldown is 9 s and wards cap at 1);
  T-079's balance pass looks at it.

### D-060: An opening film before the first adventure (owner, 2026-12-13)

- **Approval:** the owner's directive of 2026-12-13, "FEILHEIM — THE FALL OF THE GOLDEN CROWN / Cinematic Opening
  Sequence Using Lemo-Opuscar", and the follow-up "dont use the exisiting pixel art for it, create something
  animatic, anime slideshow type".
- **What:** a pre-rendered film of about 95 s, *The Fall of the Golden Crown*, made with the Lemo-Opuscar library in a
  variation of its 80s Cel Anime style ("Dark Fantasy Cel Anime"): painted plates, two-tone cels and backlit glow, as a
  slideshow of tableaux. It tells Aurelheim's golden age, its corruption, the captain's refusal and fall, the kingdom
  sinking and Feilheim standing upon it, and ends on the Awakening Grounds where the game begins, on a waking figure
  kept look-neutral (no crest, no Order colours) so the player's own look follows. A synthesised narrator
  speaks the owner's script over an original score played on sampled CC0 instruments. The owner asked for 70–90 s;
  the film runs 94.6 s, because the nineteen lines are spoken at a measured pace and the two silences (before the
  rebellion and after the fall) and the two title holds are kept.
- **Where:** the source, treatment, style, credits and a one-command `build.sh` live in
  `cinematics/fall-of-the-golden-crown/`; the game ships its copies in `src/film/` and plays them from
  `src/game/systems/opening.ts` (T-082, [features/T-082-opening-film.md](features/T-082-opening-film.md)).
- **When it plays:** once, after the creator's Begin, before the first frame of the adventure; never on Continue.
  It can be skipped (Esc, pad B, a button), paused, muted, and captioned; with reduced motion it asks first; if it
  cannot play, its words follow as text; the title menu's "Watch the opening" replays it.
- **Answers, for this film only:** Q-012. The film carries the game's first pre-rendered picture and sound: a
  synthesised voice and sampled instruments. The game's own sound stays procedural. It also touches Q-007: the film
  tells Aurelheim's fall up front, while Realm II keeps its memory and its scripted defeat.
- **Lore:** it follows the canon: the captain helmed and nameless, Aldric's crimson eyes, the open court, and
  Aurelheim sinking under Feilheim with no number of years. New to the canon, from the owner's script: the
  title's "Golden Crown", Aldric's wisdom turning "to fear", and the wanderer being Aurelheim's captain, told at the
  start.
- **Watch:** the Steam content survey must disclose the synthesised voice as AI-generated content (Kokoro-82M,
  Apache 2.0). The build grows by the film's size (PERFORMANCE_STANDARDS.md). Committing the two encodes adds about
  63 MB to the repository, and each re-render that is committed adds as much again; the masters stay out of git.
  WebM and MP4 playback must be checked in the M3 desktop wrapper and on the Steam Deck [VALIDATE]. The credits name
  the film's third-party assets (`cinematics/fall-of-the-golden-crown/CREDITS`).

**Update to D-060 (2026-12-14), the painted edition.** The film's picture is now AI-generated illustrations made with
OpenAI image generation and animated in code, and its narrator is Google Gemini 3.8 Flash TTS (Algenib) instead of
Kokoro-82M. The code-drawn version stays in the source and opens with `?legacy=1`. The last scene shows the captain in
the Order's blue cloak and golden sun, so the figure is no longer look-neutral. The two encodes are 66.5 MB, and the
source paintings (`plates/`) add about 95 MB to the repository. The Steam content survey must disclose both the
pictures and the voice. The owner's approval of the new look is not recorded `[VALIDATE]`.

### D-061: Display settings in the browser: fullscreen and resolution (owner, 2026-12-14)

- **Approval:** the owner's request of 2026-12-14, "Add option for full screen in the settings and resolution".
- **What:** Settings → Display (the pause menu's and the title's) gains two controls after Reduced motion
  (`src/scripts/display.ts`, `src/game/systems/pause.ts`):
  - **Fullscreen**, a switch. It is live and never stored, since browsers enter fullscreen only from a user gesture:
    On asks for `requestFullscreen({ navigationUI: 'hide' })` on the page, Off leaves it. It follows the browser
    (`fullscreenchange`, and a resize check): leaving by the browser's Esc turns it Off. While the browser itself is
    in F11 fullscreen it shows On, cannot be changed and says to leave with the browser's own fullscreen key (F11;
    worded for every system, as a Mac's key differs). A refusal leaves it Off without a console error and says
    "Fullscreen needs a mouse click or a key press (or F11)": a gamepad press is read by polling, which browsers do
    not count as a gesture, so from a pad the request is refused (traced from the HTML spec, not reproduced: headless
    Chrome's fullscreen grant lifts the gesture rule) `[LIMITATION]` `[VALIDATE]`. It is not shown where the page cannot go fullscreen (`document.fullscreenEnabled` false, e.g. an
    iPhone).
  - **Resolution**: Auto · 1280 × 720 · 1600 × 900 · 1920 × 1080, stored as `resolution` in `SettingsV1`
    (version stays 1: settings stored before simply lack the field and read as Auto, as the file reads every field
    with its default). Auto is today's behaviour: the game fills the window. A size lays the whole game out at that
    size in screen pixels (CSS size = size / `devicePixelRatio`) and scales it uniformly to fit the window, centred,
    16:9, with black around it.
- **One frame for the whole game:** the title screen, the creator, the opening film, the play view with its HUD and
  panels, and the toasts live in `.game-frame` (index.html), so the title and the creator follow the resolution too.
  The frame is a size container: the layout's breakpoints became `@container frame` queries and its `vw`/`vh`
  units `cqw`/`cqh`, so they read the frame and not the window (on Auto the frame is the window, so nothing changes).
  The renderer's integer scaling works from the frame's size (1280 × 720 → 3×, a 426 × 240 view; 1920 × 1080 → 5×,
  384 × 216).
- **Scaling:** where CSS `zoom` measures a zoomed box in the window's pixels the frame is zoomed, so the page is laid
  out and painted at its final size and the canvas reaches the screen in one nearest-neighbour step: at 1280 × 720 in
  a 1600 × 900 window an art pixel is 3 or 4 screen pixels, never blended (measured in headless Chrome; other
  browsers `[VALIDATE]`). A transform blended a column at every art pixel's edge (also measured in headless Chrome),
  so it is only the fallback. The choice is made at run time (`zoomMapsPointer()`: a 10 px box inside `zoom: 2`
  must measure 20), not by `@supports (zoom)`: legacy zoom (Chrome 105–127, perhaps Safari) passes `@supports` but
  reports a zoomed canvas's box in unzoomed pixels, which would throw the mouse's aim off by the fit scale. The
  mouse's aim reads the canvas's on-screen box (game.ts), so it stays exact under either path: tested in headless
  Chrome under zoom and with the transform forced; legacy-zoom browsers were not available `[VALIDATE]`.
- **Integer scaling (R-V1) `[LIMITATION]`:** on Auto the art stays integer scaled. A fixed size whose window is not a
  whole multiple of it scales the canvas by a fraction on top of the renderer's whole number: nearest-neighbour, no
  smoothing, but uneven runs (3 or 4 screen pixels per art pixel at 1280 × 720 in 1600 × 900). This bends R-V1 for
  the player who picks such a size; the owner accepted it on 2026-12-14 ("Yes, accept it", answers Q-019).
- **Density:** the size is in CSS pixels, so 1280 × 720 lays out as a 1280 × 720 window on any screen and the renderer
  counts the frame's CSS pixels as its own (`Renderer.resize()` uses a density of 1 while `<html data-resolution>` is
  set). The first build divided by `devicePixelRatio`, which gave a 2× screen a 640 × 360 frame with the phone-width
  layout inside it; that half of Q-019 was settled this way on 2026-12-14 (the lead's call, so the layout and the
  amount of world shown are the same for a size on every screen).
- **Touch:** on a coarse primary pointer (phones, tablets) Resolution is not offered and a stored size is not applied:
  Auto only, so a phone is never letterboxed.
- **Later:** the desktop wrapper (D-013, M3 spike, M9) maps these to native window modes (fullscreen, borderless,
  windowed sizes) `[PROPOSED]`.
- **Watch:** `[VALIDATE]` in real browsers: the gesture rule and Esc with a real keyboard (headless Chrome needs a
  DevTools grant for fullscreen, which also lifts the gesture rule; there a DevTools Esc left fullscreen and once
  reached the page too, closing the title's Settings, which is what Esc does there anyway), Firefox and Safari (zoom),
  a real phone, a high-density laptop. Container queries need Chrome 105+, Safari 16+, Firefox 110+ `[LIMITATION]`.
- **Limitations:** an older build that rewrites `yf:settings` drops `resolution`, so it reads as Auto again
  `[LIMITATION]`. The F11 note or the refusal note adds a line that makes the Display tab scroll by about one line at
  1280 × 720 (TD-046) `[LIMITATION]`.
- **Feature doc:** [T-083-display-settings.md](features/T-083-display-settings.md).

### D-062: The crossing through Vesperfen (T-085, 2026-12-14)

The owner requested a playable realm between the first boss and Aurelheim. Replace the direct link and its map
shortcut. Preserve prior rewards, old save compatibility and the lazy memory bundle. This is a warded side
journey within the existing world, with the town still serving as its settlement. [Implementation](features/T-085-vesperfen.md).

### D-066: Music for the realms and the title (owner, 2026-12-14)

- **Approval:** the owner's request of 2026-12-14: "Create a theme song playing in each realm fitting the realm, it should
  play at a low volume, and also create a theme song for the main menu, a Dark fantasy RPG MMO Tavern instrumental
  that should be very catchy".
- **What:** four original themes ([T-089](features/T-089-music.md)): *The Last Lantern*, a tavern jig in D minor for
  the title; *Embers of Feilheim*, a waltz in A minor for Realm I above ground, and the same tune slower and muffled
  in the crypt, the Undercroft and the well; *Bells Beneath the Flood*, bells and a far choir in B minor for Vesperfen.
  One theme plays at a time on the `music` bus (`src/scripts/music/`), cross-faded between places.
- **Why synthesised:** procedural sound stays the default (small, no licensing; AUDIO_DIRECTION's Files row), so no
  recorded audio and no provenance entry; the themes are written for this game and imitate no existing soundtrack.
- **Calls made without the owner:** the names; one theme for all of Realm I, heard from below underground; Aurelheim
  keeps its six-mood score; no theme during a boss fight (the Guardian, Maera), so the telegraphs stay clear; the
  title's theme waits for the first click or key, as browsers require; the level (the realm themes about 5 to 7 dB under
  the tavern theme, which itself averages −32 dBFS at full volume).
- **Not verified:** no one has listened (the test browsers are muted) `[VALIDATE]`.

### D-068: An illustrated world map in place of the travel list (owner, 2026-12-14)

- **Approval:** the owner's request of 2026-12-14, "Redesign the In-Game Map Screen": "When the player presses the Map
  button, I want it to open a full illustrated fantasy map image like the reference examples, instead of showing a
  list of buttons with location names", with three parchment fantasy maps as references.
- **What:** [T-091](features/T-091-world-map.md): one 640 × 400 parchment painting of the world, made in code from one atlas of the
  geography (`src/game/worldmap/`), with the game's places as markers on it, their names lettered in, the regions
  not yet reached under haze, the wanderer's place, the next step, a card with each place's line and Travel, a legend,
  and zoom and pan. The travel list (`renderMap()`) is gone; its fast travel and exit live on in the card.
- **Why painted in code:** the art stays in the game's pixel style and in step with the atlas the markers use, a new
  place is one entry, and there is no image to keep in sync with the levels.
- **Calls made without the owner:** the map's geography where the game has none (the Feilheim strip is a line in the
  game): the town in the middle west by the Grey Sea, the Northern Crags with the Bell Spire, the Ashen Wood west,
  the Wildlands east with Frostfell in the north-east, Vesperfen and the Drowned Mere south; the names the Grey Sea,
  the Drowned Mere and the Northern Crags; the places below ground and Aurelheim as insets; the Bell Spire and the
  Ashen Wood shown as rumours (proposed in WORLD_BUILDING, not built); the next step (the Guardian is marked
  optional); discovery by region, kept in the save's flags as `map.<region>` and proven for older saves by their
  own flags (a boss beaten, the ossuary wall broken); the Hall, the Library and the Guild folded into the town at the whole map.
- **Not verified:** the owner's look, a real touch screen and a real gamepad `[VALIDATE]`.

### D-077: The long East Road (owner, 2026-12-15)

The owner asked for more and new enemies on the East Road, a far longer map with new backgrounds instead of one on
repeat, the chance to go very far, and occasional rare bosses, all designed from scratch. Decided: the Wildlands grow
from 1280 to 5120 columns with five new lands (the Barrow Moor, the Bonefields, the Cinder Wastes, the Thornwood, the
Hollow Crown). Six new foes stand along the whole road, sparse by the town and denser eastward. Three rare bosses
fight in the open, without an arena, at ten fixed sites, each there on 30% of visits (rolled from the game's seeded
RNG when the area is built). In the Wildlands a backdrop painted in code from deterministic hashes replaces the
town's repeating layers, with a look and landmarks for each land. Kill XP covers the new kinds; a boss is worth 120
under the same ledger. Feature doc: [T-099](features/T-099-long-road.md).

### D-088: The living title screen (owner, 2026-12-15)

The owner asked for a better, smoother main menu whose seasons slowly change, with night, sunrise, winter, snow and
northern lights. Decided: a scene painted in code and drawn live on a canvas replaces the still backdrop, because a
picture or a film cannot turn through every light and season smoothly at a small size. A day lasts 160 s and a season
one day, starting at an autumn sunset. The scene must never cost the menu anything: it is painted off the main thread,
stops while the game runs, stands still under reduced motion, and gives way to the page's own backdrop if it fails.
Feature doc: [T-110](features/T-110-living-title.md).

### D-089: Stjernheim, between Vesperfen and Aurelheim (owner, 2026-12-15)

The owner asked for a big new realm after Vesperfen with its own map, foes, attacks and boss, and for the way to
Aurelheim to open after that boss. Decided with them:

- **The portal.** Maera's portal leads to Stjernheim. Aurelheim needs Sorenna beaten on every save, returning ones
  included, as D-062 did for Maera.
- **What keeps a player playing.** They asked for dark patterns. Deceptive or manipulative design was declined; from the
  honest options they chose secrets and relics, challenge rooms, and elites and rare foes. A boss rematch was not chosen.
- **PixelFX.** The local copy is used to bake original effects offline. Nothing was installed and nothing of it ships.

Feature doc: [T-111](features/T-111-stjernheim.md).

## Open questions

| ID | Question | Recommendation | Blocks |
| --- | --- | --- | --- |
| Q-001 | **Name.** The game is *Tale of Feiliheim* (the folder); the kingdom in the game is *Feilheim*. Both come from the developer's surname. Keep both, or make them match, and which way? | Use one spelling for both, whichever the owner prefers | Store page (M9); string tables (M2) |
| Q-004 | **Death in the open world** (D-009, D-043). Do the souls the wanderer carries fall as an ember where they die, to take back (the Ember Remnant), or stay with them as today? Should flasks become carried items (a belt) instead of healing on pickup? | The Ember Remnant, with an assist that keeps souls (Q-015); carried flasks | M2 economy |
| Q-005 | Approve the ×10 number scale (D-010)? Should there also be random critical hits, beside the positional ones? | Yes to ×10; positional crits only at first | M2 balance; M3 |
| Q-007 | **Aurelheim's role.** Does it stay a one-time memory with a scripted defeat (a prologue or flashback)? Should it leave a keepsake reward? Will a present-day Aurelheim come later? (The opening film tells its fall up front, [D-060](#d-060-an-opening-film-before-the-first-adventure-owner-2026-12-13).) | Keep it a memory with a small keepsake reward. Its kingdom lies buried beneath Feilheim as the Buried Kingdom, a present-day region in M4 (D-044) | M2 (reward), M4 |
| Q-009 | **Languages.** English only at launch? Which languages later? | English at launch; string tables from M2 | M2, M8 |
| Q-010 | **The browser and touch builds.** Keep them maintained (a web demo, the portfolio)? | Keep the browser build (it is the same code) as the dev and demo target; keep touch working, but not as a release target | M1 onwards (testing scope) |
| Q-011 | **Scope of 1.0.** How large a world, and how many hours? | About 1,024 × 384 tiles `[VALIDATE]`; decide after the M2 playtests, with real throughput numbers | M4 planning |
| Q-012 | **Production method.** Code-painted art only, or hand-made PNG sheets too? Procedural audio only, or recorded music too? (The opening film answered it for itself: pre-rendered, with a synthesised voice and sampled instruments, [D-060](#d-060-an-opening-film-before-the-first-adventure-owner-2026-12-13).) | Allow hand-made PNGs through a palette and scale check; keep audio procedural unless the owner wants recorded music | M2 art throughput |
| Q-013 | **The 3 portfolio achievements** (`cartographer`, `eclipse`, `old-words`). | Re-create `eclipse` and `old-words` as secrets inside the game; drop `cartographer` or redefine it as "visit every region" | T-014; M9 achievements |
| Q-015 | **Assists.** Offer accessibility assists (game speed, longer invulnerability, less damage) without locking content or achievements? | Yes, in M8 | M8 |
| Q-017 | **The Old Wanderer's first lines** (D-045). Rewrite them now, ahead of the services, so that the first words a player reads point into the world (the light under the mausoleum, what sleeps below) instead of introducing the developer? | Yes, now, with the owner approving the words ([PLAYER_EXPERIENCE_AUDIT.md](PLAYER_EXPERIENCE_AUDIT.md#proposals-for-the-owner)) | Nothing; the first minute |

### Answered questions

| ID | Question | Answered | Decision |
| --- | --- | --- | --- |
| Q-006 | **Version control.** Git initialisation, remote, identity, commit conventions, and portfolio assets at baseline | 2026-12-07 | [D-023](#d-023-version-control-and-commit-conventions-answers-q-006) |
| Q-014 | **Licence and IP.** Project licence notice for the standalone repository (portfolio repo Apache-2.0 scope remains `[VALIDATE]`) | 2026-12-07 | [D-024](#d-024-project-licence-answers-q-014) |
| Q-002 | **Portfolio content.** What happens to the CV, portrait, logos, panels, the Old Wanderer's introduction and the website links? | 2026-12-12 | [D-045](#d-045-the-towns-buildings-become-services-t-052): the buildings become stores, the Guild's tasks and other services |
| Q-003 | Approve the genre position (D-008)? | 2026-12-12 | [D-043](#d-043-the-open-world-direction-t-052): an open world first, with descents later |
| Q-008 | **Taller areas.** Lift the 15-row limit with a vertical camera? | 2026-12-12 | [D-044](#d-044-feilheim-far-larger-to-dig-into-and-build-on-t-052): yes, in M2 |
| Q-018 | **Warding Bell and hazards** (D-058, T-077). Should the bell turn hazards' blows (spikes, pendulums) for Tolls and a ward heart, or only foes'? | 2026-12-13 | [D-059](#d-059-the-warding-bell-turns-hazards-too-owner-2026-12-13): hazards too |
| Q-019 | **Fixed resolutions and R-V1** (D-061). Accept the fractional nearest-neighbour scale a fixed size adds in a window that is not a whole multiple of it (uneven 3/4-pixel runs, no blending)? | 2026-12-14 | [D-061](#d-061-display-settings-in-the-browser-fullscreen-and-resolution-owner-2026-12-14): accepted; Auto keeps R-V1 exactly |
| Q-016 | **Growth** (D-022, D-043). Grow from what is found and mastered, or from Kindling (levels bought with souls)? | 2026-12-12 | [D-058](#d-058-growth-by-xp-and-levels-and-the-skill-tree-owner-2026-12-12): neither; XP from foes, digging, ore and discoveries gives levels and skill points |
