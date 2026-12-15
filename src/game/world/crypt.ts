/**
 * The Hollow Crypt (Realm I — expanded 288-column descent beneath the mausoleum):
 * a handcrafted gothic dungeon of the Ember Order with the escalating rhythm
 * rest → exploration → trial → cloister → nave → pit → rest → elite hall → rest → boss → reward.
 *
 *   A  Sanctuary of the First Flame   (0..18)     shrine, lore, the stair back up
 *   B  The Bone Corridor              (19..46)    restless skeletons, urns, warning tablet
 *   C  The Trial of Steps             (47..74)    spike pit, crumbling slabs, pendulum, dash gap
 *   D  The Broken Cloister            (75..103)   shrine under the moon, crows, hollow ossuary wall
 *   E  The Cinder Nave                (104..143)  vaulted choir catwalks, Ashen Acolytes, Crypt Wraith
 *   F  The Charnel Pit                (144..183)  twin pendulums, crumbling abyss, high rafter chest
 *   G  The Hall of the Oathbound      (184..223)  Shrine of the Dying Vigil, Oathbound Sentinels, secret alcove
 *   H  The Last Sanctuary             (224..238)  Last Shrine and an ember flask before the gate
 *   I  The Guardian's Chamber         (239..271)  the Forgotten Guardian (expanded 31-tile arena)
 *   J  The Reliquary                  (272..287)  the reward and the stair up
 *
 * Tile legend (in addition to areas.ts):
 *   C crumbling slab (one-way)   ^ spikes   t timed spikes
 *   X cracked wall (breakable)   G portcullis (closes during the fight)
 */
import type { AreaDef, EntityDef } from './types.ts';

const T = 16;
const ROWS = 15;
const COLS = 288;

/** Column where the bell ferry portal to Vesperfen opens once the Guardian falls. */
export const CRYPT_PORTAL_COL = 267;

const px = (col: number) => col * T + T / 2;
const top = (row: number) => row * T;

export function crypt(): AreaDef {
  const g = Array.from({ length: ROWS }, () => Array<string>(COLS).fill('.'));
  const fill = (x0: number, x1: number, y0: number, y1: number, ch: string) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch;
  };

  // Shell: vault, floor and end walls.
  fill(0, COLS - 1, 0, 1, 'B');
  fill(0, COLS - 1, 12, 14, '#');
  fill(0, 0, 0, 14, 'B');
  fill(COLS - 1, COLS - 1, 0, 14, 'B');

  // A · Sanctuary of the First Flame (0..18): a lower vault.
  fill(1, 18, 2, 2, 'B');

  // B · Bone Corridor (19..46): a raised dais and a low, crushing stretch of ceiling.
  fill(27, 31, 10, 11, '#');
  fill(35, 41, 2, 6, 'B');

  // C · Trial of Steps (47..74): a spike pit crossed on slabs, ledges and one pillar.
  fill(48, 71, 12, 13, '.');
  fill(48, 71, 13, 13, '^');
  fill(57, 58, 10, 14, '#');
  fill(49, 50, 11, 11, '=');
  fill(53, 54, 10, 10, 'C');
  fill(55, 56, 8, 8, 'C'); // up to the reward ledge
  fill(51, 54, 6, 6, '=');
  fill(61, 62, 10, 10, '=');
  fill(67, 68, 10, 10, '='); // across the dash gap
  fill(70, 71, 11, 11, 'C');
  fill(73, 74, 11, 11, 't');

  // D · Broken Cloister (75..103): the vault has fallen in; the moon looks down.
  fill(77, 101, 0, 1, '.');
  fill(76, 76, 0, 2, 'B');
  fill(75, 75, 0, 3, 'B');
  fill(102, 102, 0, 2, 'B');
  fill(82, 82, 10, 11, 'B');
  fill(92, 92, 9, 11, 'B');
  fill(90, 91, 10, 10, '=');
  fill(96, 97, 10, 10, '=');
  fill(99, 100, 8, 8, '=');
  fill(101, 102, 6, 6, '=');
  // The wall between the cloister and the nave, with the hollow ossuary tucked inside it.
  fill(103, 103, 0, 8, 'B');
  fill(103, 103, 3, 5, 'X');
  fill(104, 109, 0, 6, 'B');
  fill(104, 108, 3, 5, '.');

  // E · The Cinder Nave (104..143): soaring vaulted choir with upper catwalks and stone pulpit.
  fill(112, 114, 10, 10, '=');
  fill(116, 121, 8, 8, '='); // upper choir gallery (Ashen Acolyte vantage)
  fill(124, 124, 10, 11, '#');
  fill(126, 127, 11, 11, 't');
  fill(125, 128, 8, 8, '='); // high nave catwalk bypassing floor spikes
  fill(131, 133, 9, 9, '=');
  fill(138, 141, 10, 11, '#'); // stone pulpit for the second Acolyte

  // F · The Charnel Pit (144..183): wide chasm of iron pendulums, crumbling slabs & high rafter route.
  fill(147, 179, 12, 13, '.');
  fill(147, 179, 13, 13, '^');
  fill(149, 150, 11, 11, 'C');
  fill(153, 154, 10, 10, 'C');
  // Mid-chasm charnel island
  fill(157, 164, 10, 14, '#');
  // High rafter route above the pit leading to the Charnel keepsake chest
  fill(159, 160, 8, 8, '=');
  fill(162, 164, 6, 6, '=');
  fill(168, 172, 6, 6, '=');
  // Lower crossing east of the island
  fill(167, 168, 10, 10, '=');
  fill(172, 173, 10, 10, 'C');
  fill(176, 177, 11, 11, 'C');
  fill(181, 182, 11, 11, 't');

  // G · The Hall of the Oathbound (184..223): grand knight hall, balcony & secret high alcove.
  fill(184, 189, 2, 4, 'B'); // low threshold over the Shrine of the Dying Vigil
  fill(195, 196, 10, 10, '=');
  fill(199, 201, 8, 8, '=');
  fill(204, 208, 9, 9, '='); // choir balcony
  fill(209, 210, 7, 7, '=');
  fill(211, 214, 6, 6, '='); // high alcove holding the Oathbound keepsake chest
  fill(218, 223, 2, 4, 'B');

  // H · The Last Sanctuary (224..238): heavy low vault before the Guardian's gate.
  fill(224, 238, 0, 5, 'B');

  // I · The Guardian's Chamber (239..271): expanded 31-tile arena between two portcullises.
  fill(239, 239, 0, 7, 'B');
  fill(239, 239, 8, 11, 'G');
  fill(243, 245, 10, 10, '=');
  fill(265, 267, 10, 10, '=');
  fill(271, 271, 0, 7, 'B');
  fill(271, 271, 8, 11, 'G');

  // J · The Reliquary (272..287).
  fill(272, 286, 2, 4, 'B');

  const at = (col: number, row = 12) => ({ x: px(col), y: top(row) });
  const torch = (col: number, row = 8): EntityDef => ({ kind: 'torch', x: px(col), y: top(row) });
  const decor = (col: number, sprite: string, row = 12, back = false): EntityDef => ({ kind: 'decor', ...at(col, row), sprite, back });
  const chain = (col: number, fromRow: number, len: number): EntityDef => ({ kind: 'chain', x: px(col), y: top(fromRow), len });
  const urn = (col: number, group: string): EntityDef => ({ kind: 'urn', ...at(col), sprite: 'prop.urn', group });
  const glow = (col: number, sprite: string, radius: number, row = 12): EntityDef => ({ kind: 'decor', ...at(col, row), sprite, glow: [radius, 0.7] });

  const entities: EntityDef[] = [
    // A · Sanctuary of the First Flame (0..18)
    { kind: 'door', ...at(3), sprite: 'prop.door', to: { area: 'hartgate', spawn: 'return' }, verb: 'Ascend to Hartgate', back: true },
    torch(2, 9),
    decor(4, 'prop.bones'),
    chain(6, 3, 40),
    {
      kind: 'tablet',
      ...at(8),
      sprite: 'prop.tablet',
      name: 'Worn tablet',
      verb: 'Read',
      lines: [
        'Here rest the Ember Order, who swore to hold the gate below until the last flame went out.',
        'The flame went out long ago. They are holding the gate still.',
      ],
    },
    glow(9, 'prop.mushroom', 18),
    { kind: 'shrine', ...at(12), sprite: 'prop.shrine', id: 'shrine1', name: 'Shrine of the First Flame', verb: 'Rest' },
    glow(15, 'prop.mushroom', 18),
    chain(16, 3, 56),
    torch(17, 9),

    // B · Bone Corridor (19..46)
    decor(20, 'prop.grave', 12, true),
    urn(21, 'urns-a'),
    glow(22, 'prop.runestone', 14),
    decor(23, 'prop.bones'),
    { kind: 'foe', foe: 'skeleton', ...at(24), group: 'bones' },
    torch(25),
    decor(25, 'prop.fern'),
    urn(26, 'urns-a'),
    { kind: 'foe', foe: 'skeleton', ...at(29, 10), group: 'bones' },
    decor(30, 'prop.bones', 10),
    decor(32, 'prop.grave', 12, true),
    urn(33, 'urns-a'),
    decor(34, 'prop.statue', 12, true),
    decor(37, 'prop.bones'),
    { kind: 'foe', foe: 'skeleton', ...at(38), group: 'bones' },
    torch(39, 9),
    decor(40, 'prop.fern'),
    urn(41, 'urns-a'),
    glow(42, 'prop.mushroom', 18),
    { kind: 'foe', foe: 'skeleton', ...at(44), group: 'bones' },
    urn(45, 'urns-a'),
    {
      kind: 'tablet',
      ...at(46),
      sprite: 'prop.tablet',
      name: 'Warning tablet',
      verb: 'Read',
      lines: [
        'Beyond lies the Trial of Steps. The old stone remembers every weight and hates it — do not linger.',
        'Where the gap is too wide to leap, be swift: jump, then dash ({dash}) mid-air.',
      ],
    },

    // C · Trial of Steps (47..74)
    { kind: 'chest', ...at(52, 6), id: 'trial', relic: true, verb: 'Open' },
    chain(55, 2, 30),
    { kind: 'blade', x: 960, y: 30, sprite: 'prop.blade', len: 92, amp: 0.85, period: 2.2, offset: 0 },
    torch(64, 7),
    decor(73, 'prop.bones'),

    // D · Broken Cloister (75..103): shrine safe from waking foes; hollow ossuary wall at col 103.
    { kind: 'shrine', ...at(76), sprite: 'prop.shrine', id: 'cloister', name: 'Shrine of the Fallen Vault', verb: 'Rest' },
    urn(78, 'urns-b'),
    decor(79, 'prop.grave', 12, true),
    glow(80, 'prop.runestone', 14),
    { kind: 'foe', foe: 'crow', x: px(82), y: top(10), group: 'crows' },
    decor(84, 'prop.grave', 12, true),
    decor(85, 'prop.swordstone'),
    { kind: 'foe', foe: 'skeleton', ...at(86), group: 'cloister' },
    decor(87, 'prop.grave', 12, true),
    urn(88, 'urns-b'),
    decor(89, 'prop.statue', 12, true),
    decor(91, 'prop.fern'),
    { kind: 'foe', foe: 'crow', x: px(92), y: top(9), group: 'crows' },
    decor(94, 'prop.grave', 12, true),
    { kind: 'foe', foe: 'skeleton', ...at(95), group: 'cloister' },
    glow(97, 'prop.mushroom', 18),
    urn(98, 'urns-b'),
    { kind: 'foe', foe: 'crow', x: px(99) + 8, y: top(8), group: 'crows' },
    decor(100, 'prop.fern'),

    // The hidden ossuary behind the cracked wall (cols 104..108, row 6).
    {
      kind: 'tablet',
      ...at(105, 6),
      sprite: 'prop.tablet',
      name: 'Hidden tablet',
      verb: 'Read',
      lines: ['You found the hollow wall. The Order kept its relics where only the curious would look — the same place the best bugs hide.'],
    },
    { kind: 'chest', ...at(107, 6), id: 'ossuary', relic: true, verb: 'Open' },
    decor(104, 'prop.bones', 6),

    // E · The Cinder Nave (104..143)
    torch(106, 9),
    decor(108, 'prop.bones'),
    {
      kind: 'tablet',
      ...at(110),
      sprite: 'prop.tablet',
      name: 'Choir tablet',
      verb: 'Read',
      lines: [
        "The Cinder Nave held the Order's singers of the pyre. Their censers never cooled.",
        'Watch the stone beneath your boots when an acolyte lifts its flame.',
      ],
    },
    urn(111, 'urns-c'),
    chain(115, 2, 42),
    torch(116, 7),
    decor(117, 'prop.statue', 12, true),
    { kind: 'foe', foe: 'skeleton', ...at(118) },
    { kind: 'foe', foe: 'ashen-acolyte', ...at(119, 8) },
    decor(120, 'prop.candles', 8),
    urn(122, 'urns-c'),
    glow(123, 'prop.runestone', 16),
    chain(127, 2, 34),
    torch(129, 7),
    decor(130, 'prop.grave', 12, true),
    { kind: 'foe', foe: 'crypt-wraith', ...at(133) },
    urn(135, 'urns-c'),
    decor(136, 'prop.bones'),
    glow(137, 'prop.mushroom', 18),
    { kind: 'foe', foe: 'ashen-acolyte', ...at(140, 10) },
    decor(139, 'prop.candles', 10),
    torch(142, 8),
    urn(143, 'urns-c'),

    // F · The Charnel Pit (144..183)
    decor(145, 'prop.bones'),
    chain(148, 2, 36),
    { kind: 'blade', x: px(152), y: 30, sprite: 'prop.blade', len: 96, amp: 0.82, period: 2.3, offset: 0 },
    torch(157, 7),
    decor(158, 'prop.grave', 10, true),
    { kind: 'foe', foe: 'crypt-wraith', ...at(161, 10) },
    { kind: 'foe', foe: 'crow', x: px(163), y: top(6) },
    chain(166, 2, 30),
    {
      kind: 'chest',
      ...at(170, 6),
      id: 'charnel',
      name: 'Charnel Keepsake',
      verb: 'Open',
      lines: [
        'A charred censer-chain and a purse of old Ember Order coin, left where the iron blades could not reach.',
      ],
    },
    decor(169, 'prop.candles', 6),
    glow(172, 'prop.mushroom', 18, 6),
    { kind: 'blade', x: px(175), y: 30, sprite: 'prop.blade', len: 96, amp: 0.85, period: 2.1, offset: 0.5 },
    torch(175, 7),
    decor(180, 'prop.bones'),

    // G · The Hall of the Oathbound (184..223)
    torch(185, 8),
    { kind: 'shrine', ...at(186), sprite: 'prop.shrine', id: 'vigil', name: 'Shrine of the Dying Vigil', verb: 'Rest' },
    glow(188, 'prop.mushroom', 18),
    {
      kind: 'tablet',
      ...at(189),
      sprite: 'prop.tablet',
      name: 'Vigil tablet',
      verb: 'Read',
      lines: [
        'The Oathbound swore never to turn their shields from the ash. Steel struck head-on answers only with sparks.',
        'Slip behind their guard, or wait until the heavy halberd falls.',
      ],
    },
    urn(192, 'urns-d'),
    decor(193, 'prop.statue', 12, true),
    chain(197, 2, 46),
    torch(198, 7),
    decor(199, 'prop.swordstone'),
    { kind: 'foe', foe: 'oathbound', ...at(201) },
    urn(203, 'urns-d'),
    { kind: 'foe', foe: 'ashen-acolyte', ...at(206, 9) },
    decor(205, 'prop.candles', 9),
    glow(208, 'prop.runestone', 16),
    chain(210, 2, 32),
    {
      kind: 'chest',
      ...at(213, 6),
      id: 'oathbound',
      name: "Oathbound's Hoard",
      verb: 'Open',
      lines: [
        "Honour's wages, sealed above the hall by knights who had no need of coin once the watch grew endless.",
      ],
    },
    glow(212, 'prop.runestone', 16, 6),
    { kind: 'foe', foe: 'crypt-wraith', ...at(213) },
    decor(215, 'prop.statue', 12, true),
    torch(216, 8),
    { kind: 'foe', foe: 'oathbound', ...at(218) },
    urn(221, 'urns-d'),
    decor(222, 'prop.bones'),

    // H · The Last Sanctuary (224..238)
    torch(225, 9),
    {
      kind: 'tablet',
      ...at(227),
      sprite: 'prop.tablet',
      name: 'Tablet by the gate',
      verb: 'Read',
      lines: [
        'The Guardian was the last of the Order. It does not hate you. It simply no longer remembers how to stop.',
        'Read the floor when ash gathers or embers draw inward; every rite opens a breath when its fury spends itself.',
      ],
    },
    { kind: 'shrine', ...at(231), sprite: 'prop.shrine', id: 'shrine2', name: 'Last Shrine', verb: 'Rest' },
    { kind: 'flask', ...at(234), sprite: 'prop.flask' },
    torch(237, 9),

    // I · The Guardian's Chamber (239..271)
    torch(241),
    chain(245, 2, 48),
    torch(250),
    chain(252, 2, 68),
    chain(259, 2, 62),
    torch(260),
    { kind: 'foe', foe: 'guardian', ...at(261) },
    chain(265, 2, 48),
    torch(269),

    // J · The Reliquary (272..287)
    torch(274, 10),
    {
      kind: 'tablet',
      ...at(276),
      sprite: 'prop.tablet',
      name: 'Last tablet',
      verb: 'Read',
      lines: [
        'Rest now, Guardian. The gate is held.',
        'And you, wanderer: thank you for enduring this far. The stair leads back up to the Awakening Grounds.',
      ],
    },
    decor(278, 'prop.candles'),
    { kind: 'chest', ...at(280), id: 'reliquary', relic: true, verb: 'Open' },
    torch(282, 10),
    { kind: 'door', ...at(284), sprite: 'prop.door', to: { area: 'hartgate', spawn: 'return' }, verb: 'Ascend to Hartgate', back: true },
  ];

  return {
    id: 'crypt',
    name: 'The Hollow Crypt',
    subtitle: 'An optional descent',
    cols: COLS,
    rows: ROWS,
    tiles: g.map((r) => r.join('')),
    outdoor: false,
    theme: 'crypt',
    entities,
    spawns: {
      entry: px(5),
      shrine1: px(12),
      cloister: px(76),
      vigil: px(186),
      shrine2: px(231),
      portal: px(263),
      exit: px(283),
    },
    dark: 0.66,
    groups: { bones: 3, 'urns-a': 3, crows: 2, cloister: 1, 'urns-b': 2, 'urns-c': 3, 'urns-d': 2 },
    sky: [77, 101],
    arena: { trigger: px(242), gates: [239, 271], rows: [8, 11] },
  };
}

/** Region names for the HUD and title cards, by column. */
export const CRYPT_REGIONS: Array<[number, string, string]> = [
  [0, 'Sanctuary of the First Flame', 'Rest'],
  [19, 'The Bone Corridor', 'The dead are restless'],
  [47, 'The Trial of Steps', 'Do not linger'],
  [75, 'The Broken Cloister', 'Under the moon'],
  [104, 'The Cinder Nave', 'The censers burn still'],
  [144, 'The Charnel Pit', 'Cross the abyss of iron'],
  [184, 'The Hall of the Oathbound', 'The Order holds the line'],
  [224, 'The Last Sanctuary', 'Rest before the gate'],
  [239, "The Guardian's Chamber", ''],
  [272, 'The Reliquary', 'The reward'],
];
