// Painted plates and cel sheets are built once, on first use, and kept: every frame only slides, scales and relights
// them. Building is deterministic (seeded), so any render worker builds the same pixels for the frames it draws.
const cache = new Map();
export function asset(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}
