// Hand-authored silhouettes, skeletal poses and PixelFX casts. No stock modules.
import { writeFileSync } from 'node:fs';
import { createFrame,createFx,composite,fit,sparkle } from '../../pixelfx/src/core/index.js';
import { Pixmap,hex } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { RUN_FRAMES,gait,joint } from '../src/game/world/gait.ts';
import { RITES,RITE_KEYS } from '../src/game/data/dreads.ts';

const sheet=new Pixmap(1344,1056);
const ramps=[
  ['#20151f','#503039','#98503a','#d98646','#ffb943','#fff2ac'],
  ['#171532','#313262','#455a96','#699bd2','#83f4ff','#eeffff'],
  ['#241225','#512038','#932649','#de3556','#ff8059','#fff1bb'],
  ['#24132c','#58213d','#9f3f47','#d78235','#ffcf53','#fffbc1'],
];
const round=Math.round, sin=Math.sin,cos=Math.cos;
const out=hex('#080711'),bone=hex('#ecdfb8'),shadow=hex('#7a5653'),ivory=hex('#fffbdd');
/** One picture of a hunter; `run` is the moment of its stride, or -1 when it is not running. */
function hunter(row,f,run=-1){
  const img=new Pixmap(112,88);
  const [dark,low,mid,high,fire,hot]=ramps[row].map(c=>hex(c));
  const running=run>=0;
  const a=running?run*Math.PI*2:f*1.57,bob=round(sin(a)*2),wind=f>=4&&f<=7?(f-3)/4:0;
  const strike=f===8||f===9, fallen=f===11, tired=f===10;
  const lift=round((fallen?19:tired?8:wind*-6)+(f<4?bob:0));
  const line=(x,y,u,v,c)=>img.line(56+round(x),84+round(y),56+round(u),84+round(v),c);
  const dot=(x,y,r,c)=>img.disc(56+round(x),84+round(y),r,c);
  function limb(x,y,u,v,r,c=mid,rim=high){
    const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
    for(let i=0;i<=n;i++)dot(x+(u-x)*i/n,y+(v-y)*i/n,r+1,out);
    for(let i=0;i<=n;i++)dot(x+(u-x)*i/n,y+(v-y)*i/n,r,c);
    line(x,y-r,u,v-r,rim);
  }
  function eye(x,y,r) {
    dot(x,y,r+2,out);dot(x,y,r+1,mid);dot(x,y,r,fire);
    line(x,y-r,x,y+r,out);dot(x-1,y-1,0,hot);
  }
  function skull(x,y,s){
    const mask=['....sssssss....','..ssbbbbbbbs...','.sbbiiibbbbbs..','sbiibbbbbbbibs.','sbbiibbbbbbbbs.',
      'sbbbbbbibbbbbs.','ssbbbsbbbsbbss.','soooossbssooos.','sooooosbsoooos.','.soooosssooos..',
      '..ssbbso bbs...','...sbbsoobbs...','...bsbbbbbss...','....bsbsbsb....','....s.s.s.s....'];
    for(let j=0;j<mask.length;j++)for(let i=0;i<15;i++){
      const c=({i:ivory,b:bone,s:shadow,o:out})[mask[j][i]];
      if(c)img.rect(56+round(x)+(i-7)*s,84+round(y)+(j-8)*s,s,s,c);
    }
    for(const k of [-1,1]){dot(x+4*s*k,y+s,wind?2:1,fire);dot(x+4*s*k,y+s,0,hot);}
  }
  function barbs(x,y,dx,dy,n,side) {
    for(let i=0;i<n;i++) {
      const X=x+dx*i,Y=y+dy*i;
      limb(X,Y,X+dx,Y+dy,i<2?2:1,low,high);
      line(X,Y,X+side*(6+i),Y-7,high);
      line(X+side*(6+i),Y-7,X+side*(6+i),Y-10,bone);
    }
  }
  function wings(y,angel){
    for(const s of [-1,1]) for(let i=0;i<12;i++){
      // Flex the tips a little behind the shoulder on each downstroke.
      const sweep=running ? sin(a-i*(angel ? .045 : .105)) : 0;
      const fold=running ? Math.max(0,cos(a))*(angel?14:9) : 0;
      const x=s*(49-i*1.9-fold);
      const tip=y-23+i*3.7+sin(i*.3+a)*2-wind*12+(strike?13:0)+(running?15+sweep*(26-i*.83):0);
      const shade=i%2?dark:low;
      if(running){
        // The elbow leads the outer feathers. The Seraph pulls tight on the recovery stroke.
        const elbow=s*(23-i*.65-fold*.5), bend=y-3+sin(a+.7)*10+i*.9;
        limb(6*s,y+5,elbow,bend,3,shade,mid);
        limb(elbow,bend,x-s*6,tip+6,3,shade,mid);
      } else limb(6*s,y+5,x-s*6,tip+6,3,shade,mid);
      line(x-s*7,tip+7,x,tip,high);
      line(x-s*8,tip+7,x-s*3,tip+3,mid);
      if(angel&&i%4===0)eye(x-s*9,tip+6,2);
    }
  }
  if(row===0){
    const y=-29+lift;
    if(running) for(const i of [1,3,0,2]){
      // A gallop: the hind pair drives, the fore pair catches, and for a moment nothing touches the ground.
      const far=i%2===1,fore=i>1,x=[-20,-14,13,18][i];
      const [gx,gy]=gait(run+[0,.12,.5,.62][i],18,11,.36);
      const X=x+gx+(fore?5:-3),Y=-3+gy,[kx,ky]=joint(x,y+3,X,Y,16,17,fore?1:-1);
      limb(x,y+2,kx,ky,3,dark,far?low:mid);limb(kx,ky,X,Y,1,far?dark:shadow,far?shadow:bone);
      dot(X,Y+1,2,out);line(X,Y-1,X+3,Y+2,far?mid:high);
    }else for(let i=0;i<4;i++){
      const x=[-21,-9,12,20][i],k=i%2?1:-1;
      const foot=x+k*(strike?14:6);
      limb(x,y,x-k*4,y/2,3,dark,mid);limb(x-k*4,y/2,foot,-3,1,shadow,bone);
      dot(foot,-2,2,out);line(foot,-4,foot+3,-1,high);
    }
    for(let i=-22;i<=19;i++){const h=round(9+3*cos(i*.17));line(i,y-h,i,y+h,dark);line(i,y-h,i,y-h+4,low);}
    for(let i=-20;i<14;i+=5){
      line(i,y-7,i+3,y-17+sin(i)*3,mid);
      limb(i,y-6,i+4,y+4,1,shadow,bone);line(i+4,y+4,i+2,y+8,fire);
    }
    const x=strike?34:running?29:22,Y=y-13+(strike?11:running?4+round(cos(a)*2):0);
    limb(13,y,x,Y,7,low,mid);
    // Splintered bone rack. Keep the tines forked even at the low head pose.
    for(const s of [-1,1]){
      let X=x+4*s,V=Y-3;
      for(let i=0;i<4;i++){
        const dx=s*[6,5,3,-1][i],dy=[-3,-6,-5,-8][i];
        limb(X,V,X+dx,V+dy,i===0?2:1,shadow,bone);
        X+=dx; V+=dy;
        const side=i===0?-s:s;
        line(X,V,X+side*5,V-5,high);line(X+side*5,V-5,X+side*7,V-12,ivory);
        if(i===2)line(X,V,X-4*s,V-10,bone);
      }
    }
    for(let i=0;i<6;i++) {
      const X=x-4-i*2;
      line(X,Y+2,X-7,Y+11+i,mid);
      line(X,Y+3,X-6,Y+10+i,high);
    }
    skull(x,Y,1);limb(x+3,Y+4,x+10,Y+8,3,shadow,bone);
    line(x+5,Y+11,x+13,Y+9,ivory);
    for(let j=0;j<4;j++) line(x+5+j*2,Y+9,x+6+j*2,Y+13-j%2,ivory);
    dot(x+11,Y+7,1,out);
    for(let j=-3;j<=3;j++)line(j*2,y-10,j*2-3,y-14-j%2*3,fire);
    for(let j=0;j<6;j++)line(x-j*2,Y+2,x-j*3,Y+11+j%3*3,low);
  }else if(row===1){
    const y=-43+lift;
    wings(y,false);
    for(let i=-15;i<=15;i++) {
      const tail=sin(i*.54+a)*4;
      line(i*.45,y,i+tail,-7+sin(i*7+a)*5,Math.abs(i)%4===0?mid:dark);
      line(i*.45,y,i*.7,y+16,Math.abs(i)%3===0?high:low);
    }
    for(const s of [-1,1]){
      const X=s*(strike?34:23),Y=y+(strike?2:21)-wind*30;
      limb(s*8,y,s*19,y+7,2,mid,bone);limb(s*19,y+7,X,Y,1,shadow,bone);
      for(let j=-2;j<=2;j++)line(X,Y,X+3*j,Y+7-Math.abs(j),fire);
      for(let j=0;j<6;j++)line(s*(4+j),y-6,s*(3+j*2),y-22+j*2,high);
    }
    dot(0,y-3,12,dark);dot(0,y-6,10,mid);skull(0,y-5,1);
    for(let i=-9;i<=9;i++)line(i,y-6,i,y-4,out);
    for(const s of [-1,1]){
      for(let j=0;j<4;j++){
        const X=s*(6+j);
        line(X,y-2,X+s*(j+2),y+14+j*3,dark);
        line(X+s,y-2,X+s*(j+3),y+11+j*3,mid);
        dot(X+s*(j+2),y+14+j*3,0,fire);
      }
      line(s*5,y-12,s*9,y-22,ivory);
    }
    line(-6,y-5,6,y-5,fire);
    line(-2,y,2,y,out);dot(0,y+1,2,out);line(0,y,0,y+2,high);
    eye(0,y+11,3);
  }else if(row===2){
    const y=-31+lift+(strike?5:0);
    for(const s of [-1,1]) {
      for(let i=0;i<4;i++){
        const [gx,gy]=running?gait(run+(i%2)*.5+(s>0?.25:0),6,11,.5):[0,0];
        const x=s*(17+i*8)+gx*.45,Y=-10-i*6+sin(a+i)*3+gy*.6;
        limb(0,y+7,x,Y,3,dark,mid);limb(x,Y,x+s*6+gx*.55,-2+gy,2,low,high);
        line(x,Y,x+s*7,Y-10,fire);
      }
      barbs(s*17,y,s*4,-6,4,s);
    }
    for(let i=0;i<14;i++){
      const t=i*.449;
      limb(cos(t)*13,y+sin(t)*13,cos(t)*25,y+sin(t)*24,4,low,mid);
      line(cos(t)*23,y+sin(t)*22,cos(t)*30,y+sin(t)*29,high);
    }
    dot(0,y,21,mid);dot(0,y,18,out);
    for(let i=0;i<27;i++){
      const t=i*.233,r=(strike?3:wind?14:10)+sin(i*3)*2;
      limb(17*cos(t),y+17*sin(t),r*cos(t),y+r*sin(t),0,shadow,bone);
    }
    eye(0,y,wind?6:3);
    for(let i=-2;i<=2;i++)eye(i*8,y-21+Math.abs(i)*2,1);
  }else{
    const y=-44+lift;
    for(let j=0;j<56;j++){
      const t=j*Math.PI/28+a*.04;
      const l=j%4?30:35;
      line(cos(t)*26,y+sin(t)*26,cos(t)*l,y+sin(t)*l,high);
      dot(cos(t)*26,y+sin(t)*26,1,fire);
    }
    wings(y,true);
    for(let j=-13;j<=13;j++)line(j*.6,y,j+sin(a+j)*3,-7+cos(j)*5,j%4?dark:mid);
    for(const s of [-1,1]) {
      limb(7*s,y+4,19*s,y+17,3,dark,high);
      const X=(strike?39:29)*s,Y=y+8-wind*19;
      limb(19*s,y+17,X,Y,2,low,bone);eye(X,Y,3);
      for(let j=-2;j<=2;j++)line(X+j,Y-3,X+j*3,Y-10+Math.abs(j),bone);
      for(let i=0;i<5;i++)limb(1*s,y+12+i*4,(12-i)*s,y+9+i*4,1,shadow,bone);
    }
    skull(0,y-2,2);
    for(let i=-2;i<=2;i++){
      limb(i*5,y-13,i*6,y-29+Math.abs(i)*4,1,high,fire);
      dot(i*6,y-29+Math.abs(i)*4,1,hot);
    }
    eye(0,y-7,4);
    for(let j=-2;j<=2;j++)line(j*4,y+5,j*4+1,y+16+sin(j+a)*3,mid);
  }
  return img;
}
for(let row=0;row<4;row++)for(let f=0;f<12;f++)sheet.blit(hunter(row,f),f*112,row*88);
// The two that have legs, running (T-150).
const runs=new Pixmap(RUN_FRAMES*112,4*88);
for(const [k,row] of [0,2,1,3].entries())for(let f=0;f<RUN_FRAMES;f++)runs.blit(hunter(row,0,f/RUN_FRAMES),f*112,k*88);
writeFileSync(new URL('../src/game/world/dreads-run.png',import.meta.url),encodePNG(runs));

// Rasterise each independently authored PixelFX frame at native game resolution.
function fx(w,h,x,y,title,draw) {
  const frame=createFrame(w,h);
  createFx({meta:{name:title,size:[w,h],origin:[x,y],duration:1,fps:30,loop:false},draw},{x,y,light:.36}).draw(frame);
  const cell=new Pixmap(w,h);
  composite(frame,cell.data);
  return cell;
}
for(const [row,key] of RITE_KEYS.entries()){
  const c=fit(ramps[Math.floor(row/2)],6);
  const [width,h]=RITES[key],r=width/2;
  for(let f=0;f<18;f++){
    const cell=fx(64,88,32,80,key,p=>{
      if(f<8){
        const u=(f+1)/8,H=6+(h-6)*(1-u);
        p.line(-r,0,r,0,c[3]);p.line(-r*u,-1,r*u,-1,c[5]);
        for(const s of [-1,1]){
          p.line(s*r,0,s*r,-6,c[4]);p.line(s*r,-6,s*(r-3),-3,c[5]);
          p.line(0,-H-4,s*4,-H,c[4]);p.line(s*4,-H,0,-H+4,c[5]);
          for(let i=3;i<h;i+=6)p.dot(s*(r-1),-i,c[3],.75);
        }
        p.glow(0,-3,r,c[3],u*.24);
        if(f===7)sparkle(p,0,-4,6,c[5],c[3]);
        return;
      }
      const t=f-8,u=t/10,k=Math.min(1,(10-t)/6);
      const stripe=(x,y,x2,y2,col)=>p.line(x,y,x2,y2,c[col],k);
      if(key==='antler'||key==='briar'){
        for(const s of [-1,1])for(let i=0;i<h*k;i++){
          const q=i/h,x=s*(3+q*(r-4)+sin(q*10+u*4)*2);
          stripe(x,-i,x-s*(1+4*(1-q)),-i,2);
          p.dot(x,-i,c[4],k);
          if(i%8===2)stripe(x,-i,x-s*(key==='antler'?5:10),-i-7,5);
          if(key==='briar')p.dot(-x*.6,-i,c[3],k);
        }
        if(key==='briar')for(let j=0;j<8;j++){
          const a=j*.785+u;
          stripe(0,-22,cos(a)*8,-22+sin(a)*8,4);
        }
      }else if(key==='shard'){
        for(let i=0;i<h;i++) {
          const radius=Math.min(1,(h-i)/20,i/9)*r*k;
          stripe(-radius,-i,0,-i,2);stripe(0,-i,radius,-i,4);
          p.dot(-radius,-i,c[5],k);p.dot(radius*.5,-i,c[5],k);
        }
        sparkle(p,0,-56+u*46,9*k,c[5],c[3]);
      }else if(key==='gaze'){
        for(let i=0;i<h;i++) {
          const x=cos(i*.22+u*9)*r;
          stripe(-r*k*.77,-i,r*k*.77,-i,3);
          stripe(-3*k,-i,3*k,-i,5);
          p.dot(x,-i,c[5],k);p.dot(-x,-i,c[2],k);
        }
        for(let i=0;i<36;i++)p.dot(cos(i*.175)*12,-61+sin(i*.175)*6,c[5],k);
      }else if(key==='bite'){
        for(const s of [-1,1]) for(let i=-r;i<=r;i++) {
          const y=-15+s*(15-8*sin(u*Math.PI))*(1-i*i/r/r);
          stripe(i,y,i,y-s*4,2);p.dot(i,y,c[4],k);
          stripe(i,y-s*4,i,y-s*(5+Math.abs(sin(i*.67))*6),5);
        }
      }else if(key==='halo'){
        for(let j=0;j<3;j++) for(let i=0;i<120;i++){
          const a=i*.0524+u*6;
          p.dot(cos(a)*r,-8+sin(a)*6+cos(a)*sin(j*2+u*6)*6,c[3+j],k);
        }
        sparkle(p,0,-8,10*k,c[5],c[3]);
      }else {
        for(let i=-r;i<=r;i++) {
          const y=key==='rush'?-(1-i*i/r/r)*h*k:-(4+Math.abs(sin(i*.62+u*5))*10)*k;
          stripe(i,0,i,y,2);stripe(i,y*.55,i,y,4);p.dot(i,y,c[5],k);
          if(key==='rush' && i%6===0)stripe(i,y,i-7,y+7,5);
        }
      }
      for(let j=0;j<12;j++)p.dot(sin(j*7+u)*(r+3),-((j*13+t*3)%(h+6)),c[4+j%2],k);
      p.glow(0,-7,21,c[3],k*.56);
    });
    sheet.blit(cell,f*64,352+88*row);
  }
}
writeFileSync(new URL('../src/game/world/dreads.png',import.meta.url),encodePNG(sheet));

const glint=new Pixmap(480,40), gold=fit(ramps[3],6);
for(let f=0;f<12;f++){
  const u=f/12;
  glint.blit(fx(40,40,20,20,'Found',p=>{
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+.18+u*.4,r=7+u*12;
      const x=cos(a)*r,y=sin(a)*r;
      if(j%2 && f<11) sparkle(p,x,y,1+4*sin(u*Math.PI),gold[5],gold[4]);
      else p.line(x*.76,y*.76,x,y,gold[4],1-u);
    }
    p.glow(0,0,17,gold[4],.4*(1-u));
  }),40*f,0);
}
writeFileSync(new URL('../src/game/world/find-glint.png',import.meta.url),encodePNG(glint));
