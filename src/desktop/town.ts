/**
 * What Feilheim's town says in the desktop game: src/content/town.ts without the portfolio (T-130, D-110). The desktop
 * build reads this file in its place.
 *
 * STAND-INS. Every line here was written to fill a gap, not to add to the story: the buildings become services (D-045),
 * and the Old Wanderer's first lines are the owner's to choose (Q-017). They name nothing the game does not already show.
 */
import type { Town } from '../content/town.ts';

export const TOWN: Town = {
  welcome: [
    'Ah — a traveller wakes. Welcome to Feilheim.',
    'The town lies to the east: the Hall of Memories, the Ancient Library, the Guild Hall and the Blacksmith.',
  ],
  crypt: 'Through the mausoleum lies Hartgate, on the road to the Hollow Crypt. The dead there are restless; go down only if you want a fight.',
  hillChest: { kind: 'loot', id: 'deeds' },
  doors: { hall: 'Hall of Memories', library: 'Ancient Library', guild: 'Guild Hall' },
  smith: { lines: ['Every blade in Feilheim was tempered at this forge.'] },
  roadSign: 'The Forgotten Road. Its milestones count the way to the bonfire.',
  eastSign: 'The road runs on east, out of the town and into the Wildlands. Rest at the bonfire before you go.',
  subtitles: {
    road: 'East of the town',
    bonfire: 'A place to rest',
    hall: 'What the town still keeps',
    library: 'Six tomes of fading ink',
    guild: 'Old notices, and quiet',
  },
  hall: {
    wisp: { lines: ['I am a memory of this hall. I have forgotten whose.'] },
    portrait: { lines: ['A knight in a horned helm. The name beneath has worn away.'] },
    keepsakes: [
      { name: 'Trophy', lines: ['A golden cup. No one here remembers who won it.'] },
      { name: 'Trophy', lines: ['The twin of the first cup. Its plate is blank.'] },
      { name: 'Scroll', lines: ['The ink has faded. Only the seal can still be read.'] },
      { name: 'Medal', lines: ['A gold medal on a red ribbon. The ribbon is worn through.'] },
    ],
  },
  archivist: 'Six tomes for six branches of craft. Read what you like; the ink is fading.',
  guild: {
    master: 'Those notices are old, and the work is done. When there is more, it will be pinned there.',
    board: { lines: ['The notices are years old. Someone has ticked off every one.'] },
    trophies: [
      { name: 'Trophy', lines: ['Won by a party no one here can name.'] },
      { name: 'Trophy', lines: ['Its handles are worn smooth. It was passed around often.'] },
    ],
  },
  places: {
    hall: 'Keepsakes of the town, kept by a memory.',
    library: 'Six tomes, and the one who reads them.',
    guild: 'Contracts shared by the gate lodges.',
    road: 'Its milestones count the way to the bonfire.',
    bonfire: 'A fire to rest by.',
  },
  help: ['The Hollow Crypt beneath the mausoleum is an optional challenge with enemies, traps and relics. You can leave at any time.'],
};
