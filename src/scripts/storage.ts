/** localStorage that never throws (private mode, disabled storage, quota). The desktop game keeps files instead (T-130). */
import { savedFiles } from './desktop.ts';

const PREFIX = 'yf:';

export const store = {
  get(key: string): string | null {
    try {
      return (savedFiles ?? localStorage).getItem(PREFIX + key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      (savedFiles ?? localStorage).setItem(PREFIX + key, value);
    } catch {
      /* storage unavailable: settings last for this visit only */
    }
  },
  remove(key: string): void {
    try {
      (savedFiles ?? localStorage).removeItem?.(PREFIX + key);
    } catch {
      /* storage unavailable */
    }
  },
  json<T>(key: string, fallback: T): T {
    const raw = store.get(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
};
