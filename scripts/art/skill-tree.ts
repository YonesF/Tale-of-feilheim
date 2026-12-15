import { Pixmap, hex, mix, bayer, rng, type Color } from '../lib/pixmap.ts';
import { TREE } from '../../src/game/data/tree.ts';
import { RAMPS } from './palette.ts';

// Inked silhouettes on a 16px grid. The lit edge comes from the upper left.
// # is the branch metal, + the second metal, * a spark, o a shadow and @ the core.
const sigils: Record<string, string> = {
  'crownfall': '....**/....##/*..####..*/##**@@**##/.###**###/...#**#/...#**#/...#**#/...#**#/....##/....**',
  'echo-wing': '........**/......**##/....**###/..**####**/.**###**/.@@###/..**####**/....**###/......**##/........**',
  'pyre-heart': '*..........*/##...**...##/###..##..###/.###****###/.##**@@**##/..##*@@*##/...##**##/....####/.....**',
  'star-aegis': '....**..../..###*##../###.**.###/#...**...#/#.**@@**.#/##..**..##/.#..**..#./.##....##./..##..##../...####/....**',
  'frostwake': '.....**/.....##/..*..##..*/.##.#**#.##/.#*##**##*#/.#*##**##*#/..##****##/..###**###/...######/..********',
  'ash-comet': '##......##/..###.#####/.#######**##/...###**@@*#/##.###*@@@*#/.#######**##/...##.#####/.#.....###',
  'gale-snare': '...#######/.##......##/##..****..##/.##########/..##....##/...######/....#..#/...####/..##./..#',
  'rift-cross': '......*...../##........##/.##..*...##/..##....##/..###..###/...##@@##/..**@@@@**/...##@@##/..###..###/.##......##/##........##',
  'rising-arc':
    '..........**/.......*..**/.....*...**/...*.....**/..*....***/.*....***/.*..+**/*...+##..*/.*...+..*/..*.++*/...++/..++',
  'keen-edge':
    '........*..##/.......*..###/....*....###/........###/.......###/..*...###.+/.....###.+/...+.###.+/..++##/..+++/.#+.++/##...+',
  'high-crescent':
    '.....#####/...###..../..##......*/.##.....***/.##....**/.##...**...*/.###.**...**/..####...**/...####.***/.....####/..*..../.*',
  'opening-strike':
    '...*..+...*/......+..##/..*.....##/...+...##../......##.++/++...@@/....@@@..++/...##.*/..##...+/..#..+..+/.#...+',
  'third-cut':
    '...#...#...#/..##..##..##/..##..##..##/..##..##..##/.##..##..##/.##..##..##/.##..##..##/##..##..##/##..##..##/#...#...#',
  'iron-gyre':
    '....######/..###....###/.##....*...#/#....+***..#/#...++**...#/#..++++..###/.#######/......+.**/#.....**..##/##...**...#/.###....##/...######',
  'duelists-oath':
    '#..........#/##........##/###..**..###/.###.++.+##/..###..###/...###***/....#@@#/...+#@@#+/..++#..#++/...+....+/..##....##/.##......##',
  'phantom-step':
    '......####/...**#####/....##oo###/.**##o@o@o#/....#ooooo#/***.##ooo##/...#######/..###oo####/**##oo#####/.###.##..##/##..##...#/...#',
  'fleet-foot':
    '####..+++++/..###.++++/#######oo+/..####+++/....##+++/..###.+++/......+++##/.....++++###/....+++++++++/....ooooooooo',
  'long-shadow':
    '.....###..##/....####.###/...#o@o##o@o/...#ooo#oo#/.#####.###/..########/.###o##o##/###o##o###/..##..##.#/.##..##../#...##..#',
  'close-call':
    '.....*...++/........++/...####++##/.###..++.###/##..#@@#..##/.###++#..##/...++#####/..++./.++.....*/++',
  'second-wind':
    '.....**/....***...*/...***...**/..***...***/.****..***/.***..***/..######/.#######/...###.##/..##....#/.#',
  'lingering-shade':
    '....#####/...#######/..##oooo##/..#o@oo@o#/..#oooooo#/..##oooo##/.##########/.##o####o##/#..#####..#/#..##.##..#/.##..##..#/.#..#',
  'gale-dancer':
    '..#####/.##...###../.#......###/..*..*...##/....***..##/..##.@..##/.##....##/##...###/#..###...*/####....##/##....###/..######',
  'ember-bolt':
    '..........*/.......#.##/....#..###/..#######../.##########/.##***###/##**@@*##./##*@@**##/###***##/.######..#/..###',
  'kindled-will':
    '.....#/....##...#/..#.###..##/.##.####.##/###########/###**#**###/##**@@@**##/.##*@@@*##/.###*@*###/..#######/....###',
  'twin-bolt':
    '.....#.....#/...###...###/.####..####/##**#..#*##/#*@##.##*#/.###.##**#/....##*@#/.#..#@@##/....####/....##',
  scorch:
    '......#/.#...##/##..###...#/##.###...##/######..###/.##**#####/.#****###/##*@@*##/..#**#..#/...##..##/..#...##',
  'cinder-feast':
    '.....#..#/...#.####/...##**##/....####/++........++/++++++++++++/.+++ooo++++/..++++++++/...++++++/.....++/....++++/...++++++',
  'kindling-pillar':
    '.....##/..#..###/..##.##..#/..#####.##/.###**####/.##****##/###*@@*###/###*@@*###/.##*@@*##/.##*@@*##/..#*@@*#/.########/###....###',
  wildfire:
    '..#......#/..##....##/..###..###/.####..####/#..######..#/##..####..##/###.****.###/.###*@@*###/..##*@@*##/...##**##/....####/.....##',
  'shield-bash':
    '....####../..########/###******###/##**####**##/##**#++#**##/.#**#++#**#/.#**####**#/..##****##/...##**##/....####/.....##',
  'stout-heart':
    '.###...###/#####.#####/###########/###**#**###/##*******##/.##*****##/..##***##/...##*##/....###/.....#',
  'iron-bash':
    '...++..++/.####..####/##..####..##/##.######.##/##.##oo##.##/.#.##oo##.#/.##########/..##++++##/...######/....####',
  'aegis-flask':
    '...++++/...####/....##/...####/..#oooo#/.#oo**oo#/#ooo**ooo#/#o******o#/#o******o#/#ooo**ooo#/.###**###/..######',
  'ward-riposte':
    '......*..##/.++++...##/++++++.##/+####+##..*/+####**/+#oo**###+/.+#**###++/..#######/..##.###/.##...#',
  'warding-bell':
    '....++/....++/...####/..######/.####**##/.####**##/.####**##/##########/++++++++++/........../....++',
  'last-stand':
    '.....*/....***/*...***...*/##..###..##/###########/.##.###.##/.##..#..##/.##..#..##/..#######/..+++++++/..#######',
  'drawing-cut':
    '..........##/....+++..##/..+++...##/.++....##/++....##..+/+....##..++/....##..++/..*##.+++/...*+++/..##*/.##',
  'cinder-wake':
    '......#..++/....###.++/..####.++/..#**#..++/.#*@*#..+++/..###..+++/.....+++/..++++/+++....#/..###/####',
  'hearth-ward':
    '....++++/..++++++++/+++..#...+++/++..##...++/++..###..++/++.####..++/.+##**##.+/.+##**##.+/..+####.+/...+++++/.....+',
  'anvil-strike':
    '....##/..#####/.#######/..####..#/...##..#../..*...#...*/++..*...++++/++++++++++++/.++++++++++/...+++++/....+++/..+++++++',
};

export function treeSigils() {
  return TREE.map((n) => {
    const rows = sigils[n.id].trim().split('/');
    const width = Math.max(...rows.map((r) => r.length));
    if (width > 14 || rows.length > 14) throw new Error(n.id);
    const [a, b] = n.branch === 'hybrid' ? (Object.keys(n.needsOwned) as (keyof typeof RAMPS)[]) : [n.branch];
    const img = new Pixmap(16, 16);
    for (const [y, row] of rows.entries())
      for (const [x, ch] of [...row].entries()) {
        if (ch === '.' || ch === ' ') continue;
        const ramp = ch === '+' ? RAMPS[b ?? 'blade'] : RAMPS[a];
        const edge = !rows[y - 1]?.[x] || rows[y - 1][x] === '.';
        const shade = edge ? 1 : !row[x + 1] || row[x + 1] === '.' ? 4 : row[x - 1] === '.' ? 2 : 3;
        const c = ch === '@' ? hex('fffce0') : ch === 'o' ? hex('161022') : ch === '*' ? ramp[0] : ramp[shade];
        img.set(x + Math.floor((16 - width) / 2), y + Math.floor((16 - rows.length) / 2), c);
      }
    img.outline(hex('070610'));
    return { name: 'sigil.' + n.id, img };
  });
}

const night = hex('090813'),
  iron = hex('292538'),
  gilt = hex('ffdc92');
export function skillFrame(state: 'sealed' | 'ready' | 'held' | 'new' | 'crown') {
  const p = new Pixmap(24, 24);
  const metal = { sealed: '605a70', ready: 'd39a51', held: 'ffe197', new: 'ff8037', crown: 'ae8392' }[state];
  const c = hex(metal);
  const high = mix(c, hex('fff0c0'), 0.48),
    low = mix(night, c, 0.45);
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 24; x++) {
      const u = Math.min(x, 23 - x),
        v = Math.min(y, 23 - y),
        d = Math.min(u, v);
      if (u + v < (state === 'crown' ? 5 : 3)) continue;
      const lit = x + y < 23;
      p.put(x, y, [night, lit ? c : low, lit ? low : c, night, iron][d] ?? hex('12101f'));
      if (u === v && d === 3) p.put(x, y, high);
      if (u + v === 5 && d > 0) p.put(x, y, c);
      if (u + v === 4 && d > 0) p.put(x, y, high);
      if (state === 'crown' && u + v <= 9 && d >= 2) p.put(x, y, [night, c, high, low, night][u + v - 5]);
    }
  return p;
}

// Four shrine windows. The horizon runs through the same row in each branch.
export function shrine(branch: keyof typeof RAMPS) {
  const i = ['blade', 'wind', 'ember', 'bulwark'].indexOf(branch);
  const p = new Pixmap(112, 240),
    r = rng(810 + i),
    roll = (n: number) => Math.floor(r() * n);
  const glow = hex(['e79850', '64ebcc', 'ff5735', '83bffe'][i]);
  const dusk = hex(['592939', '155258', '742235', '223f71'][i]);
  const ink = hex('100e1b'),
    stone = mix(ink, dusk, 0.48);
  const moon = branch === 'wind' ? 27 : 84;
  for (let y = 0; y < 240; y++)
    for (let x = 0; x < 112; x++) {
      const k = Math.max(0, 1 - Math.abs(y - 145) / 125);
      const d = Math.hypot(x - moon, y - 125);
      const mist = Math.sin(y * 0.18 + x * 0.045) * 0.05 + Math.cos(y * 0.63 - x * 0.03) * 0.024;
      let c = mix(night, dusk, Math.max(0, Math.min(1, k + mist)));
      c = mix(c, glow, Math.max(0, Math.min(0.76, (1 - d / 86) * 0.44 + mist + (bayer(x, y) - 0.5) * 0.045)));
      if (d < 14 && (i !== 1 || Math.hypot(x - moon - 5, y - 121) > 12)) c = mix(glow, gilt, 0.2);
      if (roll(320) === 0) c = glow;
      p.set(x, y, c);
    }
  for (let layer = 0; layer < 3; layer++) {
    let h = 0;
    for (let x = 0; x < 112; x++) {
      h = h * 0.88 + roll(5) - 2;
      const y = Math.floor(149 + layer * 20 + h + 14 * Math.sin(x * 0.085 + layer * 4));
      p.vline(x, y, 239, mix(ink, dusk, 0.54 - layer * 0.2));
      if (i === 2 && layer === 1 && roll(6) === 0) p.line(x, y, x + 3, y + roll(9), glow);
    }
  }
  const pine = (x: number, y: number, h: number, c: Color) => {
    p.vline(x, y - h, y, c);
    for (let j = 3; j < h; j += 2) {
      const w = Math.floor(j * 0.18) + roll(3);
      for (const sign of [-1, 1]) p.line(x, y - h + j, x + sign * w, y - h + j + 3, c);
    }
  };
  for (let n = 0; n < 18; n++) {
    const x = roll(112),
      y = 182 + roll(38);
    if (i === 1 || i === 3) pine(x, y, 20 + roll(i === 1 ? 58 : 32), n % 2 ? ink : stone);
    else {
      const h = roll(48) + 18;
      p.rect(x, y - h, 6, h, ink);
      if (i === 0)
        for (let j = 0; j < 17; j++) p.hline(x + 3 - Math.floor(j / 4), x + 3 + Math.floor(j / 4), y - h + j - 16, ink);
      else p.line(x, y - h, x - 4, y - h - 13, ink);
      for (let j = 3; j < h; j += 7) if (roll(3) === 0) p.vline(x + 2, y - h + j, y - h + j + 1, glow);
    }
  }
  for (let x = 0; x < 112; x++) {
    const bank = 207 + roll(5) + Math.floor(6 * Math.sin(x * 0.14));
    p.vline(x, bank, 239, night);
    if (roll(4) === 0) p.line(x, bank, x + 1, bank - roll(6), ink);
  }
  // Ribbed stone arch, hanging chains and candles.
  for (let x = 0; x < 56; x++) {
    const y = Math.round(7 + 52 * (1 - Math.sqrt(1 - ((55 - x) / 56) ** 2)));
    for (const u of [x, 111 - x]) {
      p.vline(u, 0, y, night);
      for (const offset of [0, 4, 9]) p.vline(u, y - offset - 2, y - offset, offset === 4 ? dusk : stone);
      if (x % 8 === 0) p.set(u, y, mix(glow, ink, 0.25));
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign === 1 ? 0 : 111;
    for (let j = 0; j < 6; j++) p.vline(x + j * sign, 44, 239, [night, stone, ink, dusk, stone, night][j]);
    for (const j of [43, 47, 201, 206, 231]) p.hline(x, x + 8 * sign, j, stone);
    for (const u of [12, 21]) {
      const end = roll(24) + 24;
      for (let y = 0; y < end; y += 4) p.rect(x + u * sign, y, 1, 3, stone);
      p.disc(x + u * sign, end, 2, dusk);
      p.set(x + u * sign, end, glow);
    }
    for (const u of [11, 17, 21]) {
      const y = 207 + roll(19);
      p.rect(x + u * sign, y, 3, 235 - y, stone);
      p.line(x + u * sign, y, x + u * sign, 234, dusk);
      p.disc(x + u * sign + 1, y - 2, 1, glow);
      p.set(x + u * sign + 1, y - 3, gilt);
    }
  }
  return p;
}

export function pointGem() {
  const gem = new Pixmap(11, 12);
  gem.ascii(
    [
      '.....a.....',
      '....aba....',
      '...abbbc...',
      '..ababbcc..',
      '.ababbcccd.',
      'ababbcccddd',
      '.abbcccddd.',
      '..abccddd..',
      '...bcddd...',
      '....cdd....',
      '.....d.....',
    ],
    { a: hex('fffbd5'), b: gilt, c: hex('e68e32'), d: hex('96352b') },
  );
  gem.outline(night);
  return { name: 'sigil.point', img: gem };
}
