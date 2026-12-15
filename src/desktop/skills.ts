/**
 * The Ancient Library's six tomes in the desktop game: src/content/skills.ts without the portfolio (T-130, D-110). The ids
 * are the web edition's, because the tomes' icons are painted by id (`branch:<id>`, scripts/build-art.ts).
 */
export interface Tome {
  id: string;
  name: string;
  text: string;
}

export const skillTree: readonly Tome[] = [
  { id: 'gis', name: 'Tome of Cartography', text: 'Roads drawn in a careful hand, and a wide blank to the east.' },
  { id: 'ai', name: 'Tome of the Arcane Arts', text: 'Page after page of signs. Each is crossed out but the last.' },
  { id: 'frontend', name: 'Tome of Craft', text: 'Wood, then stone, then iron. The margins are burnt.' },
  { id: 'backend', name: 'Tome of Engineering', text: 'Plans for a well, sunk deeper than any rope could reach.' },
  { id: 'data', name: 'Tome of the Archives', text: 'Names, row upon row. The last page has been torn out.' },
  { id: 'workflow', name: 'Tome of Fellowship', text: 'An oath, signed by many hands. Most of the names are gone.' },
];
