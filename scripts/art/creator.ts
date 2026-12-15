import { Pixmap, hex, mix, rng } from '../lib/pixmap.ts';

/** Chapel of the last moon. Centre the opening over the 56 × 48 altar at 3:1. */
export function chapel() {
  const p = new Pixmap(168, 144);
  const noise = rng(418);
  const night = hex('0c0b18'), stone = hex('262538'), edge = hex('514458');
  const brass = hex('905639'), gold = hex('eda456'), light = hex('ffebae');
  for (let y = 0; y < 144; y++) for (let x = 0; x < 168; x++) {
    const d = Math.hypot(x-84,y-53);
    const glow = Math.max(0,1-d/70);
    const sky = mix(hex('141528'),hex('90607e'), Math.floor(y/7)/20);
    p.set(x,y,mix(sky,hex('ff8851'),Math.floor(glow*glow*18+noise())/18));
  }
  for (let i=0; i<125; i++) {
    const x = Math.floor(noise()*168), y = Math.floor(noise()*80);
    p.set(x,y,noise()<.5 ? light : hex('cd8893'));
    if (i%14 === 0) { p.vline(x,y-2,y+2,gold); p.hline(x-1,x+1,y,light); }
  }
  for (const [radius,c] of [[31,brass],[30,hex('592f44')],[28,gold],[26,hex('ffca7b')],[24,light]]) p.disc(84,53,radius,c);
  for (let i=0;i<85;i++) {
    const y=17+Math.floor(noise()*71), x=Math.floor(noise()*140);
    if (y<49 && x>42 && x<112) continue;
    const c=mix(hex('493455'),hex('f8966a'),noise()*.75);
    p.hline(x,x+Math.floor(noise()*31),y,c);
  }
  for (let x=0;x<168;x++) {
    const r=Math.floor(75+Math.sin(x/9)*5+noise()*5);
    p.vline(x,r,143,hex('44334f'));
  }
  for (const side of [-1,1]) {
    const X=(u:number)=>84+side*u;
    for (const [at,top,w] of [[34,61,3],[44,39,5],[26,70,2],[51,48,4],[38,54,2]]) {
      for (let i=0;i<=w;i++) p.rect(X(at)-i,top+i*4,1+i*2,84,stone);
      p.hline(X(at)-w-1,X(at)+w+1,top+w*4+1,night);
      for (let i=top+w*4+4; i<90;i+=7) p.vline(X(at),i,i+2,gold);
    }
    for (let i=0;i<33;i++) {
      const x=X(15+Math.floor(noise()*60)), top=76+Math.floor(noise()*26);
      for (let y=top;y<120;y++) {
        const w=Math.floor((y-top)*.19+noise()*2);
        p.hline(x-w,x+w,y,night);
      }
    }
    // Cut stone ribs follow a pointed arch. Thin bronze bands catch the moonlight.
    for (let y=0;y<144;y++) {
      const gap=Math.round(61*Math.sqrt(Math.min(1,y/59)));
      for (let j=gap;j<85;j++) {
        const t=j-gap;
        let c=night;
        if (t<18) {
          c=[gold,brass,stone,night,edge,stone,stone,night,brass,night,stone,stone,stone,edge,night,stone,stone,night][t];
          if (y%12===0 && t>3) c=night;
        }
        p.set(X(j),y,c);
      }
    }
    for (const y of [58,63,101,107]) {
      p.rect(X(69)-12,y,25,4,night);
      p.hline(X(69)-11,X(69)+11,y,edge);
      p.hline(X(69)-10,X(69)+10,y+1,stone);
    }
    // Forked red standards with stitched hems and a sun-cross.
    for(let x=-7;x<=7;x++) {
      const at = X(55)+x;
      const c = Math.abs(x)===6 ? brass : hex(x%4===0 ? '501626':'751e2e');
      p.vline(at,0,53-Math.abs(x),c);
      p.set(at,53-Math.abs(x),gold);
    }
    p.vline(X(55),15,40,gold);
    p.hline(X(55)-4,X(55)+4,28,gold);
    p.disc(X(55),28,3,brass); p.disc(X(55),28,1,light);
    for (let j=0;j<3;j++) {
      const x=X(66+j*5), y=98-j*5;
      p.rect(x-1,y,3,110-y,hex('c18862'));
      p.vline(x-1,y,106,light);
      p.disc(x,y-3,2,hex('db4925'));
      p.vline(x,y-6,y-2,gold); p.vline(x,y-3,y-2,light);
    }
  }
  for(let y=111;y<144;y++) {
    p.hline(0,167,y,y%7===0 ? stone : night);
    for(let x=(y%14)*4;x<168;x+=28) p.set(x,y,stone);
  }
  for(let i=0;i<92;i++) p.set(Math.floor(noise()*168),68+Math.floor(noise()*73),noise()>.6?gold:brass);
  return p;
}
