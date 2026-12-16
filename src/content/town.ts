/**
 * What Feilheim's town says: the web edition, whose buildings show the portfolio (the buildings become services, D-045).
 *
 * The desktop build swaps this file for src/desktop/town.ts (T-130, D-110), so nothing written here, and nothing that
 * only the portfolio's panels import, is part of the game people download. Words about a person, a company or the
 * website belong here or in the files beside it, never in src/game/.
 */
import type { EntityDef, PanelRequest } from '../game/world/types.ts';

/** What a thing in the town is called, what it says, and the panel it opens. */
export type Says = Pick<EntityDef, 'name' | 'lines' | 'panel'>;

export interface Town {
  /** The Old Wanderer's first words; his lines on the controls follow them (world/areas.ts). */
  welcome: readonly string[];
  /** His last line, about the Hollow Crypt. */
  crypt: string;
  /** What lies in the chest on the hill. */
  hillChest: PanelRequest;
  /** The names in the town doors' prompts. */
  doors: Readonly<Record<'hall' | 'library' | 'guild', string>>;
  smith: Says;
  /** The signposts where the Forgotten Road starts and past the bonfire. */
  roadSign: string;
  eastSign: string;
  /** The small line under a place's name on its title card. */
  subtitles: Readonly<Record<'road' | 'bonfire' | 'hall' | 'library' | 'guild', string>>;
  hall: { wisp: Says; portrait: Says; keepsakes: readonly [Says, Says, Says, Says] };
  archivist: string;
  guild: { master: string; board: Says; trophies: readonly [Says, Says] };
  /** The line about each place on the world map. */
  places: Readonly<Record<'hall' | 'library' | 'guild' | 'road' | 'bonfire', string>>;
  /** The notes under the controls in Help. */
  help: readonly string[];
}

export const TOWN: Town = {
  welcome: [
    'Ah — a traveller wakes. Welcome to Feilheim, the realm of Yones Feili: junior developer of maps, data and AI.',
    'Each house in town keeps a part of his story: the Hall of Memories, the Ancient Library, the Guild Hall and the Blacksmith.',
  ],
  crypt: 'Beneath that mausoleum lies the Hollow Crypt. The dead there are restless; go down only if you want a fight. Nothing of his story is hidden below.',
  hillChest: { kind: 'loot', id: 'cv' },
  doors: { hall: 'Hall of Memories (About)', library: 'Ancient Library (Skills)', guild: 'Guild Hall (Projects)' },
  smith: { lines: ['Every tool he carries was tempered at this forge. Have a look at the arsenal.'], panel: { kind: 'arsenal' } },
  roadSign: 'Through the gate → the East Road and the Wildlands. Straight on → the Forgotten Road. Each milestone along it marks a step of the journey so far.',
  eastSign: 'The Forgotten Road ends here. The gate to the Wildlands stands in town, beside the Cloakwright. Rest at the bonfire to send word to Yones.',
  subtitles: { road: 'Experience', bonfire: 'Contact', hall: 'About me', library: 'Skills', guild: 'Projects' },
  hall: {
    wisp: { lines: ['I am a memory of this hall. Let me tell you of the one who keeps it…'], panel: { kind: 'about' } },
    portrait: { panel: { kind: 'about' } },
    keepsakes: [
      { name: 'Expo Challenge trophy', panel: { kind: 'deed', id: 'expo' } },
      { name: 'CreativeArt trophy', panel: { kind: 'deed', id: 'expo-creativeart' } },
      { name: 'Certificate', panel: { kind: 'deed', id: 'google-cyber' } },
      { name: 'Medal', panel: { kind: 'deed', id: 'microsoft-ai' } },
    ],
  },
  archivist: 'Six tomes for six branches of craft. Each lists what he has studied — and the quests where it was put to use.',
  guild: {
    master: 'Every quest he has taken is pinned to that board. The two trophies beside it are from his expo wins.',
    board: { panel: { kind: 'quests' } },
    trophies: [
      { name: 'Atlas trophy', panel: { kind: 'quests', focus: 'atlas' } },
      { name: 'Renate Online trophy', panel: { kind: 'quests', focus: 'renate-online' } },
    ],
  },
  places: {
    hall: 'About Yones, kept by a memory.',
    library: 'The skills, shelved.',
    guild: 'The projects, posted as tasks.',
    road: 'Each milestone marks a step of the journey so far.',
    bonfire: 'Rest, and send word to Yones.',
  },
  help: [
    'Everything here is also in the regular portfolio — the game is just another way to read it.',
    'The Hollow Crypt beneath the mausoleum is an optional challenge with enemies, traps and relics. Nothing about Yones is hidden there, and you can leave at any time.',
  ],
};
