# Playing together: the online test

## Summary

- **Task:** T-143 · **Decision:** D-121 · **Status:** `[PARTIAL]` a test for up to four players, 2026-12-16
- **Not in the released game.** The button shows only in dev builds and in the test's own Windows program. The released
  program's window is still shut off from the network, and its code is unchanged.
- **Not done:** no person has played it with a friend yet. Two networks in two homes have not been tried `[VALIDATE]`.

## What a player does

1. Choose **Play together (test)** on the title. Without a journey, the creator opens first.
2. One chooses **Open my world** and reads out the five-character code (top right, and in the Esc menu).
3. The others write the code and choose **Join**. The Esc menu has a **Go to** button for each friend.

Open: the kingdom and its rooms, Hartgate, the Undercroft, the East Road and its delves (`net/places.ts`). Other doors
say that they are closed in the test.

## Rules of the test

| Matter | Rule |
| --- | --- |
| Progress | Nothing is saved, for anyone. Guests play their own wanderer and XP in the host's world |
| Souls and loot | Each player near a fallen foe gets their own. Chests are opened by each for themselves |
| Bosses | Each player beyond the first in the place makes a boss take less from every hit (`BOSS_PER_PLAYER`, 0.6) |
| Menus | The world goes on. A player in a menu cannot be hurt and is not hunted |
| Hitstop, slow motion | Off, since the world is shared |
| Death | You return to your own last rest; the others play on |
| The host leaves | The world closes for all |

## How it works

| File (`src/game/net/`) | What it does |
| --- | --- |
| `webrtc.ts` | Finds the other game and links to it. The only file that Steam would replace |
| `room.ts` | Up to four players on plain links: the host is slot 0, stamps who sent what and passes it on |
| `together.ts` | What the games tell each other, and who decides |
| `pack.ts` | A foe as a message: its plain fields laid over the same kind of foe at the other end |
| `others.ts` | Draws the other players in their own look, with name and health |
| `lobby.ts`, `places.ts` | The title's panel, a guest's save, and where the test goes |

- **Your own wanderer is yours.** Each game moves its own player and takes its own blows, so the line never delays your
  hands.
- **Foes have a keeper.** The first player in a place thinks for its foes and sends those near the others 15 times a
  second. Hits on them go to the keeper. When the keeper leaves, the host names another, who goes on from what they saw.
- **Finding each other.** The code names a mailbox at two public MQTT brokers (EMQX, HiveMQ), and the notes left there are
  locked with a key made from the code (PBKDF2, AES-GCM). Then the games connect directly (WebRTC, Cloudflare's STUN).
- **Privacy.** The players' games learn each other's internet address, and those three services see it. The panel says so.

## Known limits

- No relay server: some networks cannot connect two players. The game says so after 20 seconds.
- A guest decides its own hits and health, so a changed game could cheat. Fine among friends, not for strangers.
- The public brokers are for trying things out and promise nothing. A release needs Steam's lobbies and relay.
- Others do not see your Ember Bolts, other flying or lingering ability effects, or your items lying about.
- A host in a hidden browser tab stops the foes they keep. The Windows test program keeps running.

## Running and checking

- `npm run desktop:online` makes `release/Tale of Feiliheim Online Test/` with its own saves, then lets two copies meet
  through the public services. `-- --zip` also makes a zip to hand out.
- `npm run online-smoke` plays ten steps with four browsers on this computer; `-- --real` uses the public services.
- `tests/net.test.ts`: rooms, 28 kinds of foe mirrored blow for blow, keepers leaving, and hostile messages.
