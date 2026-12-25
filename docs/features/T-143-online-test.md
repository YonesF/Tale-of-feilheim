# Playing together: the online test

> **Grown into [T-180](T-180-playing-together.md) (D-149, 2026-12-25):** the whole story and the Hearthwild can be played
> together, guests keep what they earn, and every place is open. What T-180 changed is marked below; how the games find each
> other and who thinks for the foes is still described here.

## Summary

- **Task:** T-143 · **Decisions:** D-121, D-122 · **Status:** `[PARTIAL]` a test for up to four players, 2026-12-16
- **In the released desktop game for everyone** (D-122, the owner's choice), marked as a test. The web edition does not
  offer it. The window reaches the network only for this, and only the services named below.
- **Not done:** no person has played it with a friend yet. Two networks in two homes have not been tried `[VALIDATE]`;
  that the program learns its public address, which they need, has.

## What a player does

1. Choose **Play together (test)** on the title. Without a journey, the creator opens first. The panel shows the
   wanderer's name; one made without a name must get one there, and keeps it (`nameWanderer()`). It is the one thing the
   test writes to a journey. Others see it over the head, in the list, on the map and in the messages.
2. One chooses **Open my world** and reads out the five-character code (top right, and in the Esc menu).
3. The others write the code and choose **Join**. The Esc menu has a **Go to** button for each friend.

Open then: the kingdom and its rooms, Hartgate, the East Road and its delves. Since T-180 everything is.

## Rules of the test

| Matter | Rule |
| --- | --- |
| Progress | Since T-180 the host's journey goes on as if alone, and guests bring home what they earned. In the test nothing was saved |
| Souls and loot | Each player near a fallen foe gets their own. Chests are opened by each for themselves |
| Bosses | Each player beyond the first in the place makes a boss take less from every hit (`BOSS_PER_PLAYER`, 0.6) |
| Menus | The world goes on. A player in a menu cannot be hurt and is not hunted |
| Hitstop, slow motion | Off, since the world is shared |
| Death | You return to your own last rest; the others play on. Before a boss who falls rises with the win (T-180) |
| The host leaves | The world closes for all |

## How it works

| File (`src/game/net/`) | What it does |
| --- | --- |
| `webrtc.ts` | Finds the other game and links to it. The only file that Steam would replace |
| `room.ts` | Up to four players on plain links: the host is slot 0, stamps who sent what and passes it on |
| `together.ts` | What the games tell each other, and who decides |
| `pack.ts` | A foe as a message: its plain fields laid over the same kind of foe at the other end |
| `others.ts` | Draws the other players in their own look, with name and health |
| `lobby.ts`, `guest.ts`, `company.ts` | The title's panel; a guest's save; the names, the list of friends and the invitation (T-180) |

- **Your own wanderer is yours.** Each game moves its own player and takes its own blows, so the line never delays your
  hands.
- **Foes have a keeper.** The first player in a place thinks for its foes and sends those near the others 15 times a
  second. Hits on them go to the keeper. When the keeper leaves, the host names another, who goes on from what they saw.
  A keeper who comes back into its own place while others are there (rising at a rest there, Go to a friend there) also
  hands it on, and takes the foes the others are fighting. If it is named keeper again before those arrive (both rise at
  once, or the other leaves), it keeps the foes it built itself, so a place is never left empty.
- **Finding each other.** The code names a mailbox at two public MQTT brokers (EMQX, HiveMQ), and the notes left there are
  locked with a key made from the code (PBKDF2, AES-GCM). Then the games connect directly (WebRTC, Cloudflare's STUN).
- **Privacy.** The players' games learn each other's internet address, and those three services see it. The panel says so.

## Known limits

- No relay server: some networks cannot connect two players. The game says so after 20 seconds.
- A guest decides its own hits and health, so a changed game could cheat. Fine among friends, not for strangers.
- The public brokers are for trying things out and promise nothing. A release needs Steam's lobbies and relay.
- Others do not see your Ember Bolts, other flying or lingering ability effects, or your items lying about.
- Mended in T-180: a game in a hidden window no longer stops the foes it keeps.
- Everyone needs the same version. Players with a window from before this update get a full download first.

## Running and checking

- `npm run desktop:online` opens two copies of the local desktop game, checks that they can learn their public address, and
  lets them meet through the public services. It is run by hand, since it needs those services.
- `npm run online-smoke` plays ten steps with four browsers on this computer; `-- --real` uses the public services.
- `tests/net.test.ts`: rooms, 28 kinds of foe mirrored blow for blow, keepers leaving, and hostile messages.
