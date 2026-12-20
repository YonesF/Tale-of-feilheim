import { deepFreeze } from './freeze.ts';

// A phrase alternates approaches, false retreats and passes behind the player.
// Speeds in px/s, acceleration in px/s², reach and wall clearance in px.
type Beat = 'stalk' | 'rush' | 'cross' | 'withdraw' | 'freeze';
function style(speed: number, acceleration: number, reach: number, radius: number, ...beats: Beat[]) {
  return { speed, acceleration, reach, radius, beats };
}

export const PURSUIT = deepFreeze({
  'ghoul-warden': style(162, 780, 35, 20, 'stalk', 'rush', 'withdraw'),
  hart: style(278, 1020, 52, 40, 'rush', 'cross', 'withdraw'),
  'stalker-warden': style(248, 1800, 26, 20, 'cross', 'freeze', 'rush'),
  'lantern-warden': style(169, 540, 112, 24, 'withdraw', 'stalk', 'cross'),
  moorking: style(190, 790, 64, 30, 'cross', 'stalk', 'rush'),
  'flayer-warden': style(182, 680, 44, 25, 'rush', 'freeze', 'stalk'),
  rime: style(204, 720, 92, 32, 'withdraw', 'cross', 'stalk'),
  guardian: style(138, 460, 44, 30, 'stalk', 'withdraw', 'rush'),
  colossus: style(155, 345, 58, 38, 'rush', 'withdraw', 'stalk'),
  maw: style(184, 1360, 40, 42, 'stalk', 'freeze', 'rush'),
  wyrm: style(242, 1100, 0, 30, 'cross', 'rush', 'cross'),
  maera: style(174, 680, 90, 26, 'withdraw', 'stalk', 'rush'),
  seraph: style(268, 1180, 84, 36, 'cross', 'withdraw', 'cross'),
  bride: style(220, 1340, 48, 35, 'stalk', 'cross', 'freeze', 'rush'),
  gallows: style(153, 430, 65, 42, 'stalk', 'rush', 'withdraw'),
  sorenna: style(242, 1460, 78, 25, 'cross', 'freeze', 'withdraw'),
  choir: style(183, 620, 104, 42, 'withdraw', 'cross', 'withdraw'),
  marrow: style(213, 980, 63, 42, 'rush', 'stalk', 'cross'),
  god: style(168, 390, 72, 55, 'stalk', 'withdraw', 'rush', 'rush'),
  cricket: style(356, 4200, 48, 46, 'rush', 'freeze', 'cross', 'withdraw'),
  spider: style(397, 5500, 64, 48, 'cross', 'withdraw', 'freeze', 'rush'),
  maggot: style(145, 820, 74, 50, 'stalk', 'rush', 'freeze', 'withdraw'),
  fly: style(381, 3200, 103, 39, 'cross', 'withdraw', 'cross', 'rush'),
  aldric: style(214, 1240, 38, 22, 'stalk', 'withdraw', 'cross', 'rush'),
  centipede: style(285, 2230, 82, 48, 'rush', 'withdraw', 'cross', 'freeze'),
});
