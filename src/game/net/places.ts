/** Where the online test goes (T-143): the kingdom, Hartgate, the Undercroft, the East Road and its delves. */
import { isDelve } from '../data/delves.ts';

const PLACES = new Set(['kingdom', 'hall', 'library', 'guild', 'well', 'wilds', 'colosseum', 'champions', 'hartgate', 'hartgate.guild', 'hartgate.smith', 'hartgate.market', 'hartgate.archive']);
export const inTest = (area: string): boolean => PLACES.has(area) || isDelve(area);
