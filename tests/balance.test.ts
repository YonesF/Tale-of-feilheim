/**
 * Pin tests for balance data tables in src/game/data/ (T-004).
 * Ensures every extracted balance value stays unchanged and every table is
 * deeply frozen so logic cannot mutate shared data at runtime.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHYS as PHYSICS_PHYS } from '../src/game/engine/physics.ts';
import { BLADE, DASH, PHYS, PLAYER_BODY, PLAYER_HEALTH, PLAYER_MOVEMENT } from '../src/game/data/player.ts';

function assertDeepFrozen(value: unknown, label: string): void {
  if (typeof value !== 'object' || value === null) return;
  assert.ok(Object.isFrozen(value), `${label} must be frozen`);
  for (const [key, child] of Object.entries(value)) {
    assertDeepFrozen(child, `${label}.${key}`);
  }
}

test('player movement, blade, dash and health tables match the original values and are deep-frozen', () => {
  assert.strictEqual(PHYSICS_PHYS, PHYS);
  assertDeepFrozen(PHYS, 'PHYS');
  assertDeepFrozen(PLAYER_BODY, 'PLAYER_BODY');
  assertDeepFrozen(PLAYER_MOVEMENT, 'PLAYER_MOVEMENT');
  assertDeepFrozen(BLADE, 'BLADE');
  assertDeepFrozen(DASH, 'DASH');
  assertDeepFrozen(PLAYER_HEALTH, 'PLAYER_HEALTH');

  assert.deepEqual(PHYS, {
    gravity: 900,
    maxFall: 360,
    run: 92,
    accel: 900,
    decel: 1300,
    airControl: 0.65,
    jump: 282,
    jumpCut: 110,
    coyote: 0.1,
    buffer: 0.12,
  });

  assert.deepEqual(PLAYER_BODY, {
    width: 10,
    height: 22,
    hurtInsetX: 1,
    hurtInsetTop: 3,
  });

  assert.deepEqual(PLAYER_MOVEMENT, {
    attackSlowFactor: 0.35,
    airDecelFactor: 0.4,
    stunDecelFactor: 0.35,
    fallGravityMultiplier: 1.35,
    apexGravityMultiplier: 0.55,
    apexVyThreshold: 45,
  });

  assert.deepEqual(BLADE, {
    activeStart: 0.05,
    activeEnd: 0.14,
    chainAt: 0.2,
    doneAt: 0.27,
    buffer: 0.16,
    damage: 1,
    box: { offsetX: 1, leftOffsetX: 31, offsetY: -5, width: 30, height: 27 },
    groundedRecoilVx: 30,
    crackedWallHits: 3,
  });

  assert.deepEqual(DASH, {
    duration: 0.16,
    speed: 265,
    cooldown: 0.45,
    wallBounceCooldown: 0.3,
    shieldExtra: 0.04,
    buffer: 0.12,
  });

  assert.deepEqual(PLAYER_HEALTH, {
    baseMaxHearts: 5,
    invulnerableDuration: 1.0,
    hurtStunDuration: 0.24,
    knockbackVx: 150,
    knockbackVy: 170,
    shoveRange: 90,
    shoveUpFactor: 0.55,
    shoveStunDuration: 0.3,
    flaskHeal: 2,
    respawnDelay: 2.3,
    shrineRestDuration: 1.1,
    hazards: {
      spikeDamage: 1,
      timedSpikeBounceVy: 230,
      pendulumDamage: 1,
      pendulumHitRadius: 9,
    },
  });
});
