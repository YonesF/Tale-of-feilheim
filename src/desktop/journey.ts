/**
 * The Forgotten Road's milestones in the desktop game: src/content/journey.ts without the portfolio (T-130, D-110). They
 * count the way to the bonfire. As many stones as the web edition has, so the road looks the same and pays the same XP.
 */
export interface Milestone {
  /** Kept in the save once read, so an id is never reused for another stone. */
  id: string;
  /** The name in the stone's prompt. */
  period: string;
  title: string;
  text: string;
}

const COUNT = ['Eight', 'Seven', 'Six', 'Five', 'Four', 'Three', 'Two', 'One'];

/** In the order a traveller from the town passes them. */
export const journeySorted: readonly Milestone[] = [
  ...COUNT.map((n, i) => ({
    id: `stone-${i + 1}`,
    period: 'Milestone',
    title: `${n} more ${n === 'One' ? 'stone' : 'stones'}`,
    text: 'The way runs east, to the bonfire. The rest of the inscription has worn away.',
  })),
  {
    id: `stone-${COUNT.length + 1}`,
    period: 'Milestone',
    title: 'The last stone',
    text: 'The bonfire is near. The rest of the inscription has worn away.',
  },
];
