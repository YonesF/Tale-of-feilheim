/**
 * Which drawing of a blow shows when (T-173). The keys (the raised blade, the blow, the bow after it) are held as long as
 * their states last; these put the drawings between them at the two ends. They only look at the clock: nothing here
 * moves a warning, a blow or a rest by a single frame.
 */

/** A warning `t` seconds old out of `long`: the lift into it, the pose, and the gathering just before the blow. */
export const warned = (t: number, long: number, pose: string, lift = 'lift', coil = 'coil'): string => (t < 0.08 ? lift : t > long - 0.13 ? coil : pose);
/** A blow: the weapon on its way for the first two drawn frames, then the blow itself. */
export const struck = (t: number, pose: string, swing = 'swing'): string => (t < 0.034 ? swing : pose);
/** A rest: bowed over the blow, and up again as it ends. */
export const eased = (t: number, long: number, pose: string, rise = 'rise'): string => (t > long - 0.16 ? rise : pose);
/** The same for the foes whose drawings are columns of a sheet. */
export const into = (t: number, lift: number, pose: number): number => (t < 0.08 ? lift : pose);
export const through = (t: number, swing: number, pose: number): number => (t < 0.034 ? swing : pose);
/** Struck itself: thrown back, then shaking it off. */
export const shaken = (t: number, long: number): string => (t > long * 0.6 ? 'flinch' : 'hurt');
