/** The weather of a day (T-176), from the world's seed: known a day ahead, the same for everyone who shares it. */
import { still } from '../data/still.ts';
import { dice } from '../gen/noise.ts';
import { seasonOf } from '../data/year.ts';
export interface Weather { readonly id: string; readonly name: string; readonly says: string; readonly wind: number; readonly dim: number; readonly rain: boolean; readonly fall: 'rain' | 'snow' | 'ash' | 'petals' | 'leaves' | null; readonly drain: number }
const w = (id: string, name: string, says: string, wind: number, dim: number, fall: Weather['fall'], drain = 1): Weather => ({ id, name, says, wind, dim, rain: fall === 'rain', fall, drain });
export const WEATHER: Readonly<Record<string, Weather>> = still({
  clear: w('clear', 'Clear', 'A clear day.', 0.75, 0, null),
  breeze: w('breeze', 'Fresh wind', 'Wind from the west. Good for wheels.', 1.4, 0, 'leaves'),
  mist: w('mist', 'Mist', 'Mist until noon. The Forgetting is close behind it.', 0.4, 0.12, null, 1.2),
  rain: w('rain', 'Rain', 'Rain. The fields will not need you.', 1, 0.24, 'rain'),
  storm: w('storm', 'Storm', 'A storm. The wheels will spin.', 2, 0.38, 'rain', 1.15),
  hush: w('hush', 'Dead calm', 'Not a breath. You can hear the lamps burn.', 0.25, 0, null, 0.85),
  ash: w('ash', 'Ashfall', 'Ash in the air. The ember burns faster in it.', 1.2, 0.3, 'ash', 1.35),
  snow: w('snow', 'Snow', 'Snow, very quietly.', 0.7, 0.1, 'snow'),
  petals: w('petals', 'Blossom wind', 'The Orchard has let go of a day’s worth.', 1, 0, 'petals', 0.9),
});
export function weatherOf(seed: number, day: number): string {
  if (day <= 1) return 'clear';
  const d = dice(seed, `weather${day}`);
  const list: [string, number][] = [['clear', 5], ['breeze', 3], ['mist', 1.6], ['rain', 3], ['storm', 1.2], ['hush', 1], ['ash', day > 6 ? 1 : 0], ['snow', 1], ['petals', 1]];
  const { sky } = seasonOf(day);
  for (const q of list) q[1] *= sky[q[0]] ?? 1;
  let q = d.next() * list.reduce((a, b) => a + b[1], 0);
  for (const [id, n] of list) { q -= n; if (q <= 0) return id; }
  return 'clear';
}
