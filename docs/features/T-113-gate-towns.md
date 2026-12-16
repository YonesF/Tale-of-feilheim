# T-113 · The gate towns

[IMPLEMENTED] 2026-12-15 · D-090. Based on [realm design](../design/REALM_DESIGN.md),
[the Guild](../design/QUEST_SYSTEM.md) and [town services](../design/ECONOMY_AND_MERCHANTS.md).

## Walk the road

Use the mausoleum west of town. Walk east through each street to continue or west to go
back. Interact at a storefront to go inside. Its keeper is in reach on arrival.
Use Interact again for service. The lit arch on the left leads back to that storefront.
Combat is absent on these streets.
The three bosses still gate the roads. The last street lies outside the Aurelheim memory.
Discovered fast travel and shrine respawns remain direct.

| Entrance | Street and lodge | East arch | Smith mark | Pick |
| --- | --- | --- | --- | --- |
| Feilheim mausoleum | Hartgate · White Hart Lodge | Hollow Crypt | Hart rivet, +1 max HP for 30 souls | Stone |
| Guardian’s ferry | Lastbell Wharf · The Sunken Belfry | Vesperfen | Bell bronze, +4% run for 60 | Copper |
| Maera’s portal | Meridian Reach · Orrery Lodge | Stjernheim | Star temper, +5% haste for 95 | Iron |
| Sorenna’s portal | The Gilded Vigil · The Last Ledger | Aurelheim | Sun etching, +1 blade for 140 | Silver |

The east arch uses the normal realm entry point. Leaving the Crypt, Vesperfen or Stjernheim
by its entrance returns to the street. Walking back from the street brings you to the previous
portal. Aurelheim keeps its original ending. Continue starts in Feilheim as before.

## What changes in play

- **Guild.** Three jobs per full realm, nine in all. The Crypt and fen each have two
  exploration jobs and a boss. The observatory jobs cover four shards, three lenses
  and Sorenna. Accept for tracking at any lodge. Prior discoveries count even without
  accepting. Claim once at any unlocked lodge. Each claim lights a window on the home lodge.
  The Last Ledger displays all nine. Feilheim’s original Guild board shares these contracts.
- **Smith.** Each stamp is a permanent character upgrade that works across armour swaps.
  It costs souls once (since T-142 each smith has five works, 250–3,200 souls: [T-142](T-142-east-road-delves.md)). The maximum HP upgrade does not heal. The original town smith
  offers Hartgate’s stock. Old records at either service retain the former content.
- **Market.** Three bundles per street, from sticks and stones to refined bars and stations.
  A purchase must fit in full. Items go straight to the existing crafting bag.
- **Archive.** Each keeper offers local lore, a traversal or secret hint, and the world map.

## Enterable buildings (T-114, D-091)

Each of the four towns has four interiors. The left arch, central helper and unobstructed
floor keep the route predictable. There are no extra dialogue steps. Prices, contracts,
shop inventories and the old town’s shared records still come from the same counters.

| Street | Lodge | Smithy | Market | Archive |
| --- | --- | --- | --- | --- |
| Hartgate | White hart and contract lights | Charcoal hearth and winter branches | Herb baskets and cut timber | Amber rose window |
| Lastbell | Suspended bells | Copper pipes and sea-green fire | Ferry oil and casks | Lens and a model boat |
| Meridian | Hanging orrery | Violet crucible | Crystals under the awning | Crescent moon and orbital rings |
| Vigil | Winged hourglass and nine lamps | Crown hood | Ingot stacks | Gilded reliquary |

- `world/havens.ts` builds 16 rooms. Each room inherits its town’s boss gate, HUD theme
  and map position. Exit spawns use the service ID. No additional save fields.
- `world/room-art.ts` caches one 416 × 240 painting, refreshed on a room or quest light
  change. `world/haven-art.ts` shares the palette and drawing routines. Candle flames,
  sparks and dust use simulation time.
- `world/street-life.ts` adds walkers, a cat and rooks. These are scenery, with no collision
  or prompts. Reduced motion holds the street and room effects at zero time.
- In Chrome, all 16 storefronts opened the expected room, the keeper opened the matching
  panel, and leaving restored the original street position. The White Hart Lodge round
  trip also passed using keyboard input. `tests/havens.test.ts` checks all room links,
  gates, helper names, unobstructed floors and interaction distances.

## Keepers at work (T-115, D-092)

Every shop uses its town and service to select its keeper’s clothes, face, hair and
accessories. Hilda, Brand and Orri return at the Gilded Vigil in ceremonial dress.
During the rest between tasks the keeper glances towards the visitor. The work
surfaces remain fixed when a visitor walks past.

| Keeper | Work cycle |
| --- | --- |
| Guild | Writes with a quill, presses a seal and leaves red wax on the contract. |
| Smith | Raises the hammer twice. Each blow releases sparks in the forge colour. |
| Merchant | Flips a coin, catches it and adds it beside the stacks. |
| Archivist | Reaches across an open book and folds a page over the spine. |

`world/keeper-art.ts` paints native 72 × 56 frames on demand, retaining only the
current keeper’s cycle and mirrored glance frames. The cycle lasts 64 frames at
16, 15, 18 or 14 fps in Hartgate, Lastbell, Meridian or the Vigil respectively.
The simulation clock pauses with the service panel. Reduced motion holds frame zero.
Only gate town interiors use this painter. The normal NPC atlas remains in use elsewhere.

`tests/havens.test.ts` checks the swing length, lift, impact hold and spark frames
12 and 32. In a browser check hand alignment, the hammer’s clearance under the
prompt, both directions of the glance, and the reduced motion setting.

## Implementation and validation

- `world/havens.ts` supplies the streets. `world/haven-art.ts` paints the four skylines
  and their landmarks in native pixels, caching the current 864 × 240 strip until the
  location or lamp count changes. Sparks and smoke respect reduced motion.
- `data/havens.ts` holds prices, objectives and rewards. `systems/havens.ts` validates
  transactions and builds panels. The existing Save v3 flags store `quest.<id>`,
  `paid.<id>` and `forge.<street>`. No new save shape. Transactions flush immediately.
- `tests/havens.test.ts` covers paths, gates, all nine rewards, migration, stock, full
  bags, affordability and tempering. The combat measurement now crosses the real
  Hartgate → Crypt door. The measured differences cover that door’s coordinates,
  camera, drawing and cosmetic randomness plus the two new service panel identifiers.
- In a browser, try all four counters. Reload after paying and claiming. Check all
  three return doors and the final memory entrance. Test narrow touch panels and
  keyboard navigation. For tuning, play a fresh character through the three bosses
  without granting souls and compare the picks and stamps against crafting.
