// Original oath keeper sprites and strike sheets. Run with the sibling PixelFX core checkout.
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, composite, fit, sparkle } from '../../pixelfx/src/core/index.js';
import { Pixmap, hex } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const ink = '#090a14';
const ramps = [
  ['#241323','#5e2631','#aa4032','#f1783e','#ffc564','#fff4c0'],
  ['#101826','#153c52','#247085','#40adac','#8df4e4','#effff3'],
  ['#181632','#33254e','#5c418c','#9070d6','#cec1ff','#edfdff'],
  ['#281629','#612839','#ac4f36','#cd8b42','#ffdf84','#ffffd9'],
];
const sheet = new Pixmap(18*64, 192+5*80);
const masks = [
  ['.....g.....','....gHg....','....msm....','..sLmsms...','.sLsmdssm..','.smmdddms..','sLmgdgHgs..','ssmdoddds..','.ssdLdLs...','..soLsLs...','...osso....'],
  ['g.........g','sg.......gs','smg..T..gms','.smgmLmgms.','..sLmLmms..','..mssddms..','..msTddHs..','..smoLods..','..smssdds..','.smdsdsdms.','smd.sg..dms'],
  ['.....T.....','....gLg....','..s..g..s..','..LmsmsmL..','..sLmLmms..','...smdms...','...mTHgm...','...smdms...','..sLgLgLs..','..ssmgmss..','...sdsds...'],
  ['G....H....G','bg..gGg..gb','.Gg.gLg.gG.','.bgGGHGGgb.','..GmLGLmG..','..mLLmsms..','..dsgggHg..','..smdodds..','..sgmLgms..','...sgsgs...','....sgs....'],
];
const robes = [
  '..g....gLmg....g..','.mLgggLmssmgggLm.','sLLmsmgLgmgmsmLLs','smmssmsTHTsmssmms',
  '.ssdsdmgLgmdsdss.','..odoLmgdgLmood..','..smsmsLgmssmms..','..gmsdsgLgsdsmg..',
  '..smsmgggggmsms..','..odsmssgssmsdo..','...dmLmgdgmsmd...','..dsmsmdsdmsmsd..',
  '..smgmsdgdsmsgms.','.dmgsmsdsdsmsgmd.','.smdsmd...dmsdms.','gms..d.....d..smg',
];
for (let row=0;row<4;row++) for(let f=0;f<10;f++) {
  const img = new Pixmap(48,48);
  const [d,s,m,L,g,H] = ramps[row].map(c=>hex(c));
  const pal = {d,s,m,L,g,H,o:hex(ink),G:hex('#e7b95f'),b:hex('#884d34'),T:hex('#fff7df')};
  const lift = f<4 ? [0,1,2,1][f] : f===9 ? -3 : f===8 ? 0 : f-4;
  const lean = f===8 ? 3 : f===9 ? 2 : f>=4 ? -1 : 0;
  const by = 18-lift, cx=23+lean;
  // Trailing ribbons, a vaulted halo for the astrologer and paired pennons for the apostate.
  if (row===2) for(let j=0;j<48;j++) {
    const a=j*Math.PI/24;
    img.put(Math.round(cx+Math.cos(a)*9),Math.round(by+4+Math.sin(a)*9), j%6===0?g:m);
  }
  for(let j=0;j<3+row;j++) {
    const sway=Math.round(Math.sin(f*1.4+j*2)*2);
    img.line(cx-5,by+12,cx-10-j*2,by+19+j+sway,s);
    img.line(cx-10-j*2,by+19+j+sway,cx-7-j*2,by+23+j+sway,j%2?m:g);
  }
  if (row===0||row===3) for(const k of [-1,1]) {
    const x=23+k*4;
    img.rect(x-2,36,4,8,s);img.rect(x-2,40,4,1,L);img.rect(x-2,43,6,1,m);
  }
  img.ascii(robes,pal,cx-8,by+9);
  img.ascii(masks[row],pal,cx-5,by);
  const hand = f===8?41:35, h = by+14-(f>=4&&f<8?(f-3)*2:0);
  img.line(cx+5,by+12,hand,h,m);
  img.line(cx+5,by+13,hand,h+1,s);
  img.rect(hand-1,h-1,3,3,L);
  if(row===0) {
    img.line(hand,h,hand-2,h+5,g);
    img.ascii(['..g..','.GmG.','sLgLs','sTHgs','.ggg.','..g..'],pal,hand-4,h+5);
  } else if(row===1) {
    img.line(hand-3,h+10,hand+2,h-11,L);
    img.ascii(['g.g.g','m.H.m','m.g.m','.mgm.','..m..'],pal,hand,h-13);
  } else if(row===2) {
    img.disc(hand,h-5,3,m); img.disc(hand,h-5,2,g);img.put(hand,h-6,H);
    img.line(hand-4,h-3,hand+4,h-7,L);
  } else {
    img.line(hand-2,h+6,hand+1,h-13,g);
    img.line(hand-1,h+5,hand+2,h-13,L);
    img.line(hand-4,h-2,hand+4,h-2,g);
    img.put(hand,h-2,H);
  }
  if(f>=4&&f<8) {
    img.line(hand-3,h,hand+3,h,H);img.line(hand,h-3,hand,h+3,H);
    for(let i=0;i<6;i++)img.put(13+(i*7)%20,by-2-(i+f)%6,g);
  }
  img.outline(pal.o);
  sheet.blit(img,f*48,row*48);
}

// First eight frames engrave the full danger footprint. Ten strike frames dissolve into sparks.
const widths=[30,24,18,46,26];
for(let row=0;row<5;row++)for(let f=0;f<18;f++){
  const c=fit(ramps[Math.min(row,3)],6);
  const radius=widths[row]/2;
  const frame=createFrame(64,80);
  const mod={meta:{name:'Seal '+row,size:[64,80],origin:[32,72],duration:1,fps:30,loop:false},draw(p){
    if(f<8) {
      const u=(f+1)/8;
      for(let i=-radius;i<=radius;i++) {
        const y=Math.sin(i/radius*Math.PI)*2;
        p.dot(i,y,c[Math.abs(i)<radius*u?4:2]);
        p.dot(i,-y,c[3],.7);
      }
      for(const k of [-1,1]){
        p.line(k*radius,-1,k*(radius-3),-5,c[4]);
        p.line(k*radius,-1,k*radius,-7*u,c[5]);
      }
      const h=(row===2?55:row===4?37:15)*(1-u)+6;
      for(const k of [-1,1]) {
        p.line(0,-h-4,k*3,-h,c[4]);p.line(k*3,-h,0,-h+4,c[3]);
      }
      p.glow(0,-4,radius,c[3],.08+.18*u);
      if(f===7)sparkle(p,0,-6,5,c[5],c[3]);
      return;
    }
    const u=(f-8)/10, k=Math.min(1,(1-u)*1.8);
    if(row===0) {
      for(let i=-2;i<=2;i++) {
        const h=(26-Math.abs(i)*5)*(1-u*u),x=i*5;
        for(let j=0;j<h;j++){
          const tip=x+Math.sin(j*.33+i+u*6)*j*.13;
          const w=5*(1-j/h);
          p.line(tip-w,-j,tip+w,-j,c[2],k);
          p.line(tip-w*.6,-j,tip+w*.6,-j,c[j<h*.55?5:3],k);
        }
      }
    } else if(row===1){
      for(let i=-12;i<=12;i++){
        const h=(7+Math.cos(i*.3+u*5)*5)*k;
        p.line(i,0,i,-h,c[2],k);
        p.line(i,-h,i+3,-h-2,c[4],k);
        p.dot(i,-h-2,c[5],k);
      }
    } else if(row===2){
      for(let i=-8;i<=8;i++)p.line(i*k,0,i*k,-64,c[Math.abs(i)<3?5:Math.abs(i)<6?3:2],k);
      for(let i=0;i<64;i++)p.dot(Math.sin(i*.19+u*8)*12,-i,c[4],k);
      sparkle(p,0,-52+u*46,10*k,c[5],c[3]);
    } else if(row===3){
      for(let i=-23;i<=23;i++) {
        const h=3+(1-i*i/530)*10;
        p.line(i,-h,i,-h+6,c[2],k);p.line(i,-h-2,i,-h,c[5],k);
        p.dot(i,-h+3,c[4],k);
      }
    } else {
      for(let i=-1;i<=1;i++){
        const x=i*9, h=(45-Math.abs(i)*11)*k;
        for(let j=-4;j<=4;j++)p.line(x+j,-1,x+j,-h+Math.abs(j)*3,c[j===0?5:j<0?4:2],k);
        sparkle(p,x,-h,5*k,c[5],c[3]);
      }
    }
    for(let i=0;i<18;i++){
      const a=i*2.4, d=5+u*(12+i%5*3);
      const x=Math.cos(a)*d,y=-Math.abs(Math.sin(a)*d)-u*11;
      p.line(x,y,x*.87,y+2,c[i%2?4:5],k);
    }
    p.glow(0,-8,20,c[3],k*.36);
    if(f===8)sparkle(p,0,-6,13,c[5],c[3]);
  }};
  createFx(mod,{x:32,y:72,light:.32}).draw(frame);
  const tile=new Pixmap(64,80);composite(frame,tile.data);
  sheet.blit(tile,f*64,192+row*80);
}
writeFileSync(new URL('../src/game/world/keepers.png',import.meta.url),encodePNG(sheet));
