/**
 * The sixteen keepers at their trades (T-115, sculpted anew in T-172). The people stand on the townsfolk sheet; this
 * keeps the time of their work and draws what leaves their hands: sparks, a coin in the air, dust off a page.
 * Origin at the keeper's feet, work to the right.
 */
import { HAVENS, services, type Counter } from './havens.ts';
import { drawTownsfolk, groundShadow, KEEPER_CELL } from './townsfolk.ts';

const sparks=['#ff8738','#62ffce','#c2a1ff','#ffce50'];
const rates=[16,15,18,14];
const cycle=64;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));

/** Wrist and head centre keys. The downstroke is brief, with a two-frame hold at contact. */
const swing=[
  [0, 7,18,15,12], [4, 7,10,10,1], [8,3,6,0,-4], [10,4,6,3,-4],
  [11,8,9,15,2], [12,9,14,18,11], [14,9,14,18,11],
  [16,9,14,17,8], [20,7,18,15,12],
];
export function hammer(frame:number){
  const t=frame<40?frame%20:0;
  const j=swing.findIndex(row=>row[0]>t);
  const a=swing[j-1],b=swing[j],u=(t-a[0])/(b[0]-a[0]);
  const key=(k:number)=>Math.round(a[k]+u*(b[k]-a[k]));
  return {wristX:key(1),wristY:key(2),headX:key(3),headY:key(4),age:frame>=32?frame-32:frame-12};
}

/** Which picture of the sheet's row this moment is. 7 stands, 8 looks up, 9 blinks, 10 looks round at a visitor. */
export function keeperPose(role:number,f:number,left:boolean):number{
  if(f>=48&&f<=60)return left?10:8;
  if(f===46||f===61)return 9;
  if(role===0){
    if(f<22)return [0,1,0,2][Math.floor(f/3)%4];
    return f<25?3:f<29?4:f<34?5:f<38?6:7;
  }
  if(role===1){
    if(f>=40)return 7;
    const t=f%20;
    return t<4?0:t<7?1:t<11?2:t<12?3:t<15?4:t<18?5:0;
  }
  if(role===2)return f<9?0:f<13?1:f<21?2:f<25?1:f<28?3:f<32?4:7;
  return f<9||f>=40?7:f<15?0:Math.min(6,1+Math.floor((f-15)/3.6));
}

export function drawKeeper(g:CanvasRenderingContext2D,room:Counter,x:number,y:number,time:number,left:boolean){
  const n=HAVENS.indexOf(room.home),role=services.indexOf(room.service);
  const f=Math.floor(time*rates[n])%cycle, hot=sparks[n];
  const X=Math.round(x),Y=Math.round(y);
  groundShadow(g,X,Y,role===1?10:8);
  drawTownsfolk(g,keeperPose(role,f,left)*KEEPER_CELL[0],(n*4+role)*KEEPER_CELL[1],KEEPER_CELL,X,Y);
  const r=(a:number,b:number,w:number,h:number,c:string)=>{g.fillStyle=c;g.fillRect(X+Math.round(a),Y-32+Math.round(b),w,h);};
  if(role===1){
    const {age}=hammer(f);
    // The head falls faster than the eye: a short arc behind it.
    if(age===-1||age===19)for(let i=0;i<7;i++)r(8+i*1.5,-4+i*i*.3,2,1,i>3?'#fff1bd':hot);
    if(age>=0&&age<9){
      if(age<2){r(13,15,11,1,hot);r(18,11,1,6,hot);r(16,14,5,2,'#fff1bd');}
      for(let i=0;i<12;i++){
        const u=age*.125;
        const a=18+u*(i*3-12),b=15-u*(11+(i*13)%15)+17*u*u;
        if(b<20)r(a,b,i%3===0&&age<5?2:1,1,age>5?'#a8431f':i%3?hot:'#fff1bd');
      }
    }
  }else if(role===2){
    // Up it goes, end over end, and into the palm.
    const u=clamp((f-9)/14);
    if(u>0&&u<1){
      const cy=15-44*u*(1-u),w=[3,2,1,2][f%4];
      r(12-w/2,cy,w,3,'#e0a33f');r(12-w/2,cy,Math.max(1,w-1),1,'#fff1bd');
      if(f%5===0){r(10,cy+1,5,1,'#fff1bd');r(12,cy-1,1,5,'#fff1bd');}
    }
  }else if(role===3){
    const u=clamp((f-15)/22);
    if(u>0&&u<1)for(let i=0;i<4;i++)if((f+i)%3)r(15+i*3+Math.sin(f*.4+i*2)*2,13-u*(7+i*3),1,1,n>1?hot:'#f0dcae');
  }
}
