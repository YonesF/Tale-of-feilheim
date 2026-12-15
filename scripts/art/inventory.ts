import { Pixmap, hex, rng } from '../lib/pixmap.ts';

/** Quarter-sawn timber with short bands of grain. Repeats at 192 × 128 CSS pixels. */
export function inventoryWood() {
  const p = new Pixmap(96,64);
  const roll = rng(255);
  const wood = ['59301e','63361f','6a3c22','734225','79482b'].map(c=>hex(c));
  for (let y=0;y<64;y++) {
    const base = roll() > .5 ? 2 : 3;
    p.hline(0,95,y,wood[base]);
    for (let j=0;j<8;j++) {
      const x = Math.floor(roll()*96);
      p.hline(x,Math.min(95,x+Math.floor(roll()*17)),y,wood[Math.floor(roll()*5)]);
    }
  }
  return p;
}

/** Nine-slice with hammered brass caps and recessed copper rivets. */
export function inventoryRim() {
  const p = new Pixmap(19,19);
  const ink=hex('1c1013'), dark=hex('442218'), red=hex('904829'), lit=hex('f5bb6d'), gold=hex('c58240');
  [ink,gold,lit,red,dark,red].forEach((c,i)=>{
    p.hline(3,15,i,c);p.vline(i,3,15,c);
    p.hline(3,15,18-i,i===2?red:c);p.vline(18-i,3,15,i===2?red:c);
  });
  const cap=['..#####','.#+GGrr','#++ggrr','#Gg##gr','#Gg#Ggr','#rrggd#','#rrrr#','..##'];
  const pal: Record<string,number> = {'#':ink,'+':lit,G:gold,g:hex('aa622d'),r:red,d:dark};
  for (const sx of [-1,1]) for (const sy of [-1,1])
    cap.forEach((row,y)=>[...row].forEach((v,x)=>{
      if (pal[v]) p.set(9+sx*(9-x),9+sy*(9-y),pal[v]);
    }));
  return p;
}

/** Etched slot marks. The order matches the icons in bag-ui. */
export function inventoryMarks() {
  const p = new Pixmap(96,12);
  const patterns = [
    ['....xxxx','...xxxxxx','..xxxxxxxx','..xxxxxxxx','..xxx..xxx','..x......x','..xxx..xxx','..xxx..xxx','..xxx..xxx','...xx..xx'],
    ['....xxxx','...xx..xx','...xxxxxx','..xxxxxxxx','..xxx.x.xx','..xxx.x.xx','.xxxx.x.xxx','.xxx..x.xxx','xxxx.xx.x.xx','xx..xxx...xx'],
    ['.....x.x','...x.x.x.x','...x.x.x.x','...x.x.x.x','.x.xxxxxxx','.xxxxxxxxx','..xxxxxxxx','...xxxxxx','....xxxxx','....xxxxx'],
    ['.....xx','....xxxx','...xx..xx','..xx....xx','.xx......xx','xx..xxxx..xx','.xx......xx','..xx....xx','...xx..xx','....xxxx','.....xx'],
    ['.....xx','....xxxx','....xxxx','.xxxxxxxxxx','..xxxxxxxx','...xxxxxx','...xxxxxx','..xxx..xxx','..xx....xx','.x........x'],
    ['.....xx','....xxxx','.....xx','..x..xx..x','.xxxxxxxxxx','..x..xx..x','.....xx','...xxxxxx','..xx.xx.xx','.xx..xx..xx','.....xx'],
    ['....xxxx','..xxxxxxxx','.xxxxxxxxxx','............','..xxxxxxxx','..x.xx.x.x','..x.xx.x.x','..x.xx.x.x','..x.xx.x.x','..xxxxxxxx'],
    ['....xxxx','..xx....xx','.xx......xx','xx..xx....xx','xx..xx....xx','xx..xxxx..xx','xx........xx','.xx......xx','..xx....xx','....xxxx'],
  ];
  patterns.forEach((rows,i)=>p.ascii(rows,{x:hex('d29452')},12*i,1));
  return p;
}
