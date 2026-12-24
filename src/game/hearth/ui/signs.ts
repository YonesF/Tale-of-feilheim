/** The small signs of the sandbox's own display (T-176), painted cell by cell and handed to the styles as pictures. */
type Ink = Readonly<Record<string, string>>;
const HEART = ['.kkk.kkk.', 'kaabkbbck', 'kabbbbbck', 'kbbbbbcck', 'kbbbbccdk', '.kbbccdk.', '..kccdk..', '...kdk...', '....k....'];
const LIFE: Ink = { k: '#1a060c', a: '#ffb8a8', b: '#e0303c', c: '#a81c34', d: '#6a1028' };
const DEAD: Ink = { k: '#1a1018', a: '#5a4a54', b: '#3a2e38', c: '#2e242e', d: '#241c26' };
const FLAME = ['.....k.....', '....kak....', '....kabk...', '..k.kabk...', '.kakabbk.k.', '.kabbbbkkak', 'kabbcbbbabk', 'kabccccbbbk', 'kabcddccbbk', 'kbbcdddcbbk', '.kbccdccbk.', '..kbbcbbk..', '...kkkkk...'];
const FIRE: Ink = { k: '#2a0c0a', a: '#ff9a3c', b: '#e8602a', c: '#ffcf5e', d: '#fff6d8' };
const COIN = ['..kkkkk..', '.kabbbck.', 'kabdddbck', 'kbdbbbdck', 'kbdbabdck', 'kbdbbbdck', 'kabdddbck', '.kbbbcck.', '..kkkkk..'];
const GOLD: Ink = { k: '#2a180a', a: '#fff6c8', b: '#f2c850', c: '#b8842c', d: '#d8a03c' };
const FACE = ['...kkkkkk...', '..kaaaaabk..', '.kaaaaaabbk.', '.kaaaaaabbk.', '.kakkaakkbk.', '.kakkaakkbk.', '.kaaaaaabbk.', '..kaaaabbk..', '...kaabbk...', '.kkcccccckk.', 'kccccccccddk', 'kcccccccdddk'];
const SOUL: Ink = { k: '#14101c', a: '#d8d4e4', b: '#a8a2bc', c: '#7a5a8a', d: '#5a4068' };
const SUN = ['....a....', '.a.....a.', '...bbb...', '..bcccb..', 'a.bcccb.a', '..bcccb..', '...bbb...', '.a.....a.', '....a....'];
const DAYS: Ink = { a: '#ffb84a', b: '#ffd870', c: '#fff6d0' };
const MOON = ['..aaaa...', '.abbbba..', 'abbb.....', 'abbc.....', 'abbc.....', 'abbbc....', '.abbbcca.', '..abbbba.', '...aaaa..'];
const NIGHTS: Ink = { a: '#8a9ac8', b: '#e8eeff', c: '#b8c4e8' };
const BOX = ['kkkkkkkkk', 'kaaaaaaak', 'ka.....bk', 'ka.....bk', 'ka.....bk', 'ka.....bk', 'ka.....bk', 'kbbbbbbbk', 'kkkkkkkkk'];
const BRONZE: Ink = { k: '#120c12', a: '#8a6a3c', b: '#5a4228' };
function paint(rows: readonly string[], ink: Ink, over?: { rows: Ink; upto: number }): string {
  const w = rows[0]!.length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const q = r[x]!; const set = over && x >= over.upto ? over.rows : ink; const f = set[q]; if (f) { g.fillStyle = f; g.fillRect(x, y, 1, 1); } } });
  return `url("${c.toDataURL()}")`;
}
let done = false;
export function paintSigns(): void {
  if (done) return;
  done = true;
  const set = (k: string, v: string) => document.documentElement.style.setProperty(k, v);
  [0, 3, 5, 7, 9].forEach((n, i) => set(`--hw-heart-${i}`, paint(HEART, LIFE, { rows: DEAD, upto: n })));
  set('--hw-flame', paint(FLAME, FIRE));
  set('--hw-coin', paint(COIN, GOLD));
  set('--hw-soul', paint(FACE, SOUL));
  set('--hw-sun', paint(SUN, DAYS));
  set('--hw-moon', paint(MOON, NIGHTS));
  set('--hw-box', paint(BOX, BRONZE));
}
