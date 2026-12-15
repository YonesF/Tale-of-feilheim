# T-095 · Movement and combat rhythm

[IMPLEMENTED] 2026-12-14 · D-073

- Hold a direction, dash along the ground and buffer jump during the dash. At takeoff a second
  dust burst marks the extra 60 px/s. It decays over 0.2 s and gives about 6.5 px more reach
  at 60 Hz. Release or reverse to drop the bonus. The dash must finish on the ground.
  Dash cooldown, shield duration, vertical impulse and air dash rules remain unchanged.
- Reversing free movement brakes at 2100 px/s² grounded or 1500 in air. Once stopped, the
  remaining step uses normal acceleration. Measured at base speed, direction changes on
  frame three grounded and frame four airborne.
- The player can clear up to 3 px of ceiling overlap while rising under control. The whole
  body must fit in the new lane throughout the vertical step. Other actors use zero assist.
- A melee swing marked struck recovers from 35% to full grounded speed between its active
  end and finish. Whiffs retain their slowdown. Damage and the chain window stay the same.

Tune FLOW in src/game/data/player.ts. PlayerController owns the speed bonus and moveBody
takes optional corner clearance. No save or binding changes.

## Verification

Run the player tests for turns in both directions, dash timing, air limits, narrow and deep
overhangs and hit versus miss. Repeat a forward dash jump in the opening area. In Chrome
the Blade reached 152 px/s, returned to 92 after twelve steps and landed normally.
Only the walk, jump and jump-buffer traces changed in the balance fixture, affecting horizontal
position, speed and hero drawing. Check controller and touch feel on physical devices during playtesting.
