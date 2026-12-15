import { Pixmap, hex, mix, rng } from '../lib/pixmap.ts';

const ink = hex('090912'), gold = hex('c28b50'), glint = hex('ffde91'), bronze = hex('704333');

/** A split steel visor and a garnet set into the crown. Mirror the engraving, then light one side. */
export function realmCrest() {
  const p = new Pixmap(29, 32);
  const half = [
    '..............g',
    '.....b.......bg',
    '.....gb...b..gG',
    '.b...gG...g.bgG',
    '.gb..bGg.bg.gG*',
    '..gb.bgGggGgG*G',
    '..gGbgbgG*G*GGr',
    '...gGgbgbgggGrR',
    '...bgGgGbggGGr*',
    '....bgG*GG*GGrR',
    '....#bgghhhGggr',
    '.b..#dsSGggggGG',
    '.gb.#dshHSssshH',
    '..gg#dshHhSsshH',
    '...bggdshhSsshH',
    '....bGggdssssdS',
    '....#bggGbddddd',
    '....#d##bggGbgG',
    '....#s#rr##bgGG',
    '....#s#r*RRr#bG',
    '....#dS###rr#sg',
    '....#dsSS###dsG',
    '...#dsdshSSsshG',
    '...#sbds#hs#shG',
    '..#dsbgd#hs#shG',
    '..#dbGbgd#s#shG',
    '.#dbgdbGbdssshG',
    '.#bbdddbgGbdssG',
    '.....#dddbgGbsG',
    '.......#dddbgGG',
    '..........#ddbg',
    '.............##',
  ];
  for (const side of [-1, 1]) {
    const lit = side < 0;
    const pal: Record<string,number> = {
      '#': ink, d: hex('242133'), s: hex(lit ? '48465c' : '302c41'), S: hex(lit ? '787991' : '49445a'),
      h: hex(lit ? 'aca9ae' : '646076'), H: hex('f2e3cd'), b: bronze, g: lit ? gold : hex('98603e'),
      G: lit ? glint : gold, '*': hex('fff4bc'), r: hex('a02429'), R: hex('ff692e'),
    };
    half.forEach((row,y) => [...row].forEach((ch,x) => {
      if (pal[ch]) p.set(14 + side * (14 - x), y, pal[ch]);
    }));
  }
  p.outline(ink);
  return p;
}

/** Distant watchfires over the ruins. Two native pixels per CSS pair. */
export function realmSky() {
  const p = new Pixmap(94, 27), rand = rng(159);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const d = Math.hypot(x - 62, y - 11);
    const glow = Math.max(0, 1 - d / 34);
    p.set(x,y,mix(hex('12101e'), hex('ae3b35'), Math.floor(10 * glow + rand()) / 10));
  }
  for (let i = 0; i < 42; i++) p.set(8 + Math.floor(rand() * 86), Math.floor(rand() * 22), rand() < .25 ? glint : gold);
  p.disc(62,11,8,hex('d94429'));
  p.disc(62,11,7,hex('fc8240'));
  p.disc(62,10,6,hex('ffbf62'));
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rand()*90), y = 4 + Math.floor(rand()*16);
    p.hline(x,x+Math.floor(rand()*16),y,hex(y < 10 ? '5c2833' : '8d3336'));
  }
  for (let x = 0; x < p.w; x++) {
    const ridge = Math.floor(17 + Math.sin(x*.22)*3 + rand()*2);
    p.vline(x,ridge,26,hex('382033'));
    p.vline(x,Math.floor(21 + Math.sin(x*.3)*2 + rand()*2),26,hex('1d1627'));
  }
  function spire(x: number, y: number, wide: number) {
    p.vline(x,y,26,ink);
    for (let i = 1; i <= wide; i++) p.rect(x-i,y+2+i*2,2*i+1,20,ink);
    p.hline(x-wide-1,x+wide+1,y+3+wide*2,ink);
    p.vline(x-wide,y+4+wide*2,24,hex('492332'));
    for (let i = y+5+wide*2; i < 22; i+=4) p.vline(x,i,i+1,gold);
  }
  spire(72,6,2); spire(77,0,3); spire(84,4,2); spire(66,11,2);
  p.line(75,16,84,12,ink);
  for (const x of [36,41,48,52,56,88,92]) {
    const top = 8 + Math.floor(rand()*10);
    for (let y = top; y < 27; y++) {
      const r = Math.floor((y-top)*.28 + rand());
      p.hline(x-r,x+r,y,ink);
    }
  }
  return p;
}

export function realmFrame() {
  const p = new Pixmap(23,23);
  for (let i = 0; i < 4; i++) {
    const c = [ink, bronze, hex('211926'), hex('483034')][i];
    p.hline(3,19,i,c); p.hline(3,19,22-i,c);
    p.vline(i,3,19,c); p.vline(22-i,3,19,c);
  }
  const corner = ['...########','..#GGgggbbb','.#gb#######','#Gbggg#bbbb','#G#gGgb#','#g#ggb#','#g##b#','#b#b#','#b#b','#b#b','#b#b'];
  for (const sx of [-1,1]) for (const sy of [-1,1])
    corner.forEach((r,y)=>[...r].forEach((k,x)=>{
      if (k !== '.') p.set(11+sx*(11-x),11+sy*(11-y),k==='#'?ink:k==='b'?bronze:k==='G'?glint:gold);
    }));
  return p;
}

export function realmHearts() {
  const p = new Pixmap(33,10);
  const rows = ['..###.###..','.#hcC#Cch#.','#h**cccrrr#','#h*cccrrdb#','#cccrrrddb#','.#crrrddb#.','..#rrddb#..','...#ddb#...','....#b#....','.....#.....'];
  ['540f25 97162b dc2630 ff5150 ffa179 fff7cc','201825 2e2433 352b3d 423348 645063 75596a','704027 ad652d e3973c ffc95c fff29a ffffe5'].forEach((r,i)=>{
    const [b,d,red,c,h,light] = r.split(' ').map(v=>hex(v));
    p.ascii(rows,{'#':ink,b,d,r:red,c,C:c,h,'*':light},11*i,0);
  });
  return p;
}
