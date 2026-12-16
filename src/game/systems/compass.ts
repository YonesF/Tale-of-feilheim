/** Order of the 9px glyphs in the HUD strip. Labels come from AreaDef.landmarks. */
export const COMPASS = [
  'Star', 'Awakening', 'Crypt', 'Well', 'Hall', 'Library', 'Guild', 'Smith', 'Road',
  'Bonfire', 'East Road', 'Gate', 'Ashwood', 'Frostfell', 'Barrow Moor', 'Bonefields',
  'Cinder Wastes', 'Thornwood', 'Hollow Crown', 'Crossing', 'Gardens', 'Kingdom',
  'Approach', 'Sunlit Court', 'Player', 'HOLLOW HART', 'WIDOW OF RIME', 'BRIAR MAW', 'EYELESS SUN',
  'Sunken Shore', 'Gallowmarch', 'Glass Nave', 'Pale Orchard', 'Last Dark',
  'DROWNED BRIDE', 'GALLOWS KING', 'CHOIR OF GLASS', 'MARROW QUEEN', 'DEVOURED GOD',
] as const;

export function compassRow(label: string): number {
  return Math.max(0, COMPASS.findIndex(name => name === label));
}

export interface Waymark {
  label: string;
  /** Position in tile columns. */
  col: number;
}

/** Compare in world space so rounding the pointer never changes the nearest landmark. */
export function nearestMark(marks: readonly Waymark[], col: number): Waymark | undefined {
  let best: Waymark | undefined;
  for (const mark of marks) {
    if (!best || Math.abs(mark.col - col) < Math.abs(best.col - col)) best = mark;
  }
  return best;
}

export function bearing(mark: Waymark, col: number): string {
  const offset = mark.col - col;
  const tiles = Math.round(Math.abs(offset));
  if (!tiles) return mark.label;
  const label = `${mark.label} · ${tiles} ${tiles === 1 ? 'tile' : 'tiles'}`;
  return offset < 0 ? `◀  ${label}` : `${label}  ▶`;
}
