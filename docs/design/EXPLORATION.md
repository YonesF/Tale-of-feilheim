# Exploration

Single source of truth for how the world opens up: what makes a player curious, the gates and their keys, the
remembered techniques, what rewards exploring, the map and travel, surprises, the loops and replay. The direction is
D-043 ([../DECISION_LOG.md](../DECISION_LOG.md)). The world's layout is in [WORLD_BUILDING.md](WORLD_BUILDING.md);
digging, building and light are in [DIGGING_AND_BUILDING.md](DIGGING_AND_BUILDING.md).

## Today `[IMPLEMENTED]`

- Every area but one is one screen tall and read left to right. The engine scrolls taller areas since T-053 (D-046).
  The kingdom and the crypt are mostly flat. Since T-059 the well in the town square leads into the Undercroft, 512 ×
  192 tiles of strata, caves and ore around handmade places (the Old Mine and its shrine, the Smithy's cellar, the
  Ember Order's chamber, the Seal), to dig and build in (D-048, D-051, D-052,
  [WORLD_BUILDING.md](WORLD_BUILDING.md#the-world-today-implemented)); a place's name shows while the wanderer is in it.
- **Secrets:** the illusory wall (the crow hints at it) and the hollow wall to the ossuary.
- **Rewards off the path:** the `secret` chest, three relic chests, 5 lore tablets in the crypt and 8 in Aurelheim.
- **Movement:** run, jump, one air dash and the class skill. Nothing new is learned, so nothing opens up.
- **The map** (M) is a list of places, and "nothing is locked": every landmark can be reached from the first minute.

## The directive `[APPROVED]` (2026-12-12)

The owner's open-world directive sets thirteen design philosophies
([../PROJECT_VISION.md](../PROJECT_VISION.md#design-pillars-approved)). For exploring, they mean:

- curiosity is rewarded on every screen;
- the world opens through abilities and knowledge, never only through bigger numbers;
- a challenge has more than one solution;
- every reward feels earned and makes the player want to see more.

## The exploration cycle `[PROPOSED]`

Every part of the world is built to turn this wheel: curiosity → exploration → challenge → discovery → reward →
progression → renewed curiosity.

| Step | What creates it here | An example in Feilheim |
| --- | --- | --- |
| Curiosity | Something seen but not reached: a light far off, a ledge out of reach, a sound behind a wall, a crow on a roof | The Bell Spire's silent bells, high above the town |
| Exploration | Many ways forward: walk, climb, dig, build | Digging down from a well into the Undercroft |
| Challenge | Foes, traversal and darkness, each readable and fair (R-C1–R-C9) | A skeleton waking in an unlit tunnel |
| Discovery | Secrets, memories, people, places | A buried street of Aurelheim behind a mine wall |
| Reward | Something with a purpose (R-P1): a technique, a heart shard, an ember, a material, a person to bring home | A lost miner who will open a shop in town |
| Progression | New reach: a technique, a better pick, a brighter lantern, a shortcut, a service | The Plunge carries the wanderer across the spike pit seen an hour ago |
| Renewed curiosity | What the new reach reveals, and what the new knowledge explains | Past the pit, a glimpse of the Gate's red light far below |

## Three keys to every lock `[PROPOSED]` (R-E1)

A gate has more than one key:

1. **A technique or a tool:** the fast, elegant way, such as a wall leap up a shaft.
2. **Digging or building:** the slow, costly way, such as digging round or building a ladder.
3. **Knowledge:** the hidden way, such as a lift seen in a memory or a decree that opens a door.

Only the story's wards have a single key, and the world names it
([DIGGING_AND_BUILDING.md](DIGGING_AND_BUILDING.md#digging-rules-proposed)).

| Gate | Technique or tool | Dig or build | Knowledge |
| --- | --- | --- | --- |
| A high ledge | Wall Leap, Ember Leap | Stack blocks, build a ladder | A hidden lift or stair |
| A wide gap | The dash, Ember Leap, Chain Hook | Build a bridge | A fallen beam to walk |
| A spike pit | Plunge: rebound across | Bridge it or fill it | A way round |
| Darkness | The lantern's flame | Torches | The safe path a memory showed |
| Crimson light (false light that wounds) | Memory Sight shows its gaps | Dig a way round | The rhythm it pulses in |
| A sealed door | — | Dig through the wall beside it, unless it is warded | A decree or a bell order learned in a memory |
| Hard rock | A better pick | Blast powder | A cave that goes round |

## Remembered techniques `[PROPOSED]`

The wanderer was a captain of the Royal Order ([STORY_AND_LORE.md](STORY_AND_LORE.md)). Their old skills come back as
memories, so growing stronger and remembering are the same thing. Each technique serves both moving and fighting
(R-P5).

| Technique | Moving | Fighting | Comes back |
| --- | --- | --- | --- |
| **The lantern** | Lights the dark and shows the glint of hidden things; its flame grows with lost embers | Creatures of the dark shy from it | The wanderer wakes with it |
| **Wall Leap** | Cling to a wall, leap off it, climb shafts | Strike off the wall | First, in the Undercroft |
| **Plunge** | A strike straight down in the air that rebounds off foes and spikes and breaks cracked floors at once | Punish from above | The Undercroft |
| **Memory Sight** | At a memory ember, see the place as it was: old doors, lost paths | Shows the gaps in false light | With the first memory, Aurelheim |
| **Ember Leap** | A second jump on a burst of embers | A reset in the air | The Buried Kingdom |
| **Chain Hook** | Swing from iron rings; pull levers, loose blocks and small foes | Pull a foe into reach | The Gate Below's antechamber |
| **Ember Glide** | Glide on the heat over fires and vents | — | The Bell Spire |

- **The order is soft.** The world keeps routes for players who find techniques in another order, and sequence breaks
  are allowed wherever the story holds.
- **Class skills are tools too:** Rising Arc strikes switches overhead, Phantom Step slips through spectral bars,
  Ember Bolt lights far braziers and burns ropes, and Shield Bash breaks cracked walls and shoves blocks
  ([SKILL_TREE.md](SKILL_TREE.md#class-skills-as-tools-proposed-d-043)). Each class finds its own shortcuts and a few
  secrets of its own, and no required path needs a class skill (R-E1).

## What rewards curiosity `[PROPOSED]`

Every reward has a purpose the player understands (R-P1), and every one is placed by hand (R-E5). Counts are 1.0
targets `[VALIDATE]` (Q-011).

| Reward | What it does | About |
| --- | --- | --- |
| Lost embers | Tiny embers hidden in odd places. Carried home, they raise the Bonfire's light and the lantern's flame | 120 |
| Heart shards | Four make a heart | 12 shards |
| Ember vessels | Hold more ember for skills and ember arts (D-020) | 6 |
| Relics | Passives with a trade-off, worn in a few relic slots (D-021) | 20 |
| Materials | Dig, build, craft and upgrade ([DIGGING_AND_BUILDING.md](DIGGING_AND_BUILDING.md#materials-proposed)) | 8 kinds |
| Souls | The currency for goods and services ([ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md)) | — |
| Townsfolk | People lost in the world. Found and helped, they come home and open a service | 12 |
| Memory fragments | Lore for the journal; a full set opens a memory | 30 |
| Shortcuts | Lifts, gates and bridges that stay open | — |
| Keepsakes and cosmetics | Capes, and furnishings for homes | — |

Growth comes from what is found and mastered, not from levels bought with souls. Q-016 asks the owner to set Kindling
(D-022) aside ([PLAYER_PROGRESSION.md](PLAYER_PROGRESSION.md#growth-in-the-open-world-proposed-d-043-q-016)).

## Secrets in layers `[PROPOSED]`

- **On the surface:** glints, cracked walls, a crow on a ledge. Most players find most of them.
- **Beneath:** secrets that need knowledge from somewhere else: a decree, a bell order, a symbol repeated across the
  strata. Players who read and remember find them.
- **Hidden:** a few secrets that join many clues, for players who take notes. None is needed to finish the game.

Hints always come from inside the world (R-W3): crows, tablets, people, murals.

## The map and travel `[PROPOSED]`

- **The map is drawn as you go.** It shows what the wanderer has seen, chunk by chunk, and names landmarks once found.
  The Map-maker in Feilheim sells a region's outline, never its secrets.
- **Remembered places:** the player pins marks on the map (a few kinds of icon) for places to come back to.
- **Travel** runs from any kindled shrine to any other; "nothing is locked" goes (R-E6).
- **Return to your shrine:** from the pause menu, at any time, the wanderer returns to the last shrine they rested at,
  keeping their souls and materials. It is the way out of any hole (R-E2).

## Surprise and discovery `[PROPOSED]`

Randomness serves discovery, never the story (R-R1), and rolls from the seeded stream (D-014).

- **Wanderers:** the Old Wanderer sets up shop at a random kindled shrine. A few rare foes roam, each with a sound of
  its own and a unique drop.
- **Events:** now and then a crimson tide floods a region with false light for a while: harder foes, better finds.
- **A living town:** townsfolk move about Feilheim, notice what the wanderer did, and ask for things.
- **Crows:** a crow follows the wanderer through the world and perches near secrets.

## Loops `[PROPOSED]`

| Length | Goals | Ends with |
| --- | --- | --- |
| Short: seconds to minutes | Dig a few blocks, beat a group, spot a glint, grab an ember, light a torch | Something new in view |
| Medium: 10–40 minutes | Kindle the next shrine, open a shortcut, use a new technique, finish a Guild task, beat an elite, buy a region's map, go home and spend | A new place, or a reason to go back |
| Long: hours | Restore Feilheim (the Bonfire's light, homes, services), recover the techniques and memories, lay the Ember Order to rest, reach the Gate Below, the endings | A changed world |

Each loop hands over to the next: a place seen but not reached, a task that points further, a townsperson's request.

## Replay `[PROPOSED]`

- Each class plays the world differently, through its skill's shortcuts and secrets.
- The three keys give every player a route of their own.
- New Game Plus and the Gate Below's descents come later ([ENDGAME.md](ENDGAME.md),
  [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md)).
- Achievements, the secret ones included.

## What we take from successful games `[PROPOSED]`

The owner asked to learn from successful games without copying them. What made each one work, and what it becomes
here:

| Game | What made it work | What we take | How it becomes ours |
| --- | --- | --- | --- |
| Hollow Knight | One hand-built, interconnected world; a map you have to earn; benches; abilities that reopen old places; people met again and again | An interconnected world, an earned map, techniques that reopen places | Shrines and a map drawn as you go; the techniques are memories of who you were |
| Terraria | Dig and build anywhere; a world that becomes yours; townsfolk who move into the houses you build | Digging, building and homes | The people you find bring Feilheim's services back; light is how you claim the dark |
| SteamWorld Dig | Digging as the way forward; ore sold in town; tools that open harder rock | Pick tiers and ores tied to depth | Deeper is older: every stratum is an earlier era |
| Breath of the Wild | Go anywhere you can see; landmarks that pull you on; many small finds | Sightlines, landmarks, finite small rewards | Lost embers that light the town as you gather them |
| Outer Wilds, Tunic | Knowledge is progress | Knowledge as one of the three keys | What you learn in a memory opens doors in the present |
| Hades | Every return home moves the story and its people on | Townsfolk who react; a home worth coming back to | The Bonfire's light and the homes you build |
| Dark Souls, Elden Ring | Hard, fair fights; what you carry is at risk | Readable foes; the Ember Remnant (Q-004) | You are rekindled, and your souls wait for you as an ember |
| Prince of Persia: The Lost Crown | Marks you pin on the map for later | Map pins | "Remembered places", in a game about memory |
| Minecraft | Light keeps the monsters away | Foes wake only in the dark (R-E7) | Carry the flame: a lit place is a safe place |

## How we will know it works `[VALIDATE]`

Measured in the M2 playtests ([../DEVELOPMENT_ROADMAP.md](../DEVELOPMENT_ROADMAP.md#m2-vertical-slice-feilheim-complete-phase-2)):

- the share of optional places testers find in their first two hours;
- how long a landmark stays seen but not reached;
- how often testers leave the main path to dig or explore by their own choice;
- whether they come home to Feilheim to spend, and whether they want to keep playing.
