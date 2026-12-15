/** Passing folk stay behind the player. Never register them as targets or consume gameplay RNG. */
import { px, sites } from './havens.ts';

const ink='#110e1c', gold='#c88047', light='#ffdf93';
const coats=['#8f3d37','#277777','#635a98','#ae6736'];
const trim=['#ef9657','#89e1c8','#c9c0ff','#ffdf82'];
const skin=['#db9061','#f6c693','#af7256','#f0ad81'];

function walker(g:CanvasRenderingContext2D,x:number,y:number,dir:number,style:number,t:number,region:number){
  const phase=Math.floor(t*6)%4;
  const lean=phase%2;
  const dye=coats[(style+region)%4],thread=trim[region];
  g.save();g.translate(Math.floor(x),Math.round(y));g.scale(dir,1);
  const r=(a:number,b:number,w:number,h:number,c:string)=>{
    g.fillStyle=c;g.fillRect(a,b,w,h);
  };
  r(-7,-1,15,1,'#0e0a19aa');
  for(const d of [-1,1]){
    const k=d*[2,1,3,1][phase];
    r(k-1,-6,3,5,ink);r(k-1,-2,4,2,ink);
    r(k,-3,2,1,gold);
  }
  g.translate(0,-lean);
  r(-4,-14,9,11,ink);r(-5,-10,10,7,ink);
  r(-4,-10,7,6,dye);r(-3,-13,7,8,dye);r(-4,-5,7,1,thread);
  r(-1,-11,4,7,'#302132');r(0,-10,1,6,gold);
  r(-4,-20,9,8,ink);r(-3,-21,6,2,ink);
  r(-3,-19,7,6,dye);r(1,-18,4,5,skin[style]);r(3,-17,1,2,ink);
  r(-3,-13,8,2,gold);r(-2,-13,5,1,thread);
  r(-3,-19,6,1,thread);r(-4,-17,2,5,dye);
  r(-2,-10,3,4,dye);r(0,-7,2,2,skin[style]);
  if(style===0){
    // Lantern bearer.
    r(-6,-17,3,4,dye);r(3,-10,5,2,ink);
    r(7,-9,1,3,gold);r(5,-7,5,6,ink);r(6,-6,3,4,'#ec752c');r(7,-5,1,3,light);
  }else if(style===1){
    // Porter with a strapped crate.
    r(-9,-15,7,10,ink);r(-8,-14,5,8,'#834637');
    r(-6,-14,1,8,light);r(-8,-11,5,1,gold);r(-5,-20,11,2,ink);
  }else if(style===2){
    r(-7,-19,14,2,ink);r(-3,-23,6,4,dye);r(-1,-25,3,3,dye);
    r(-4,-20,9,1,thread);r(6,-16,1,16,gold);r(5,-18,3,3,thread);
  }else{
    r(-5,-20,7,2,stone);r(-4,-21,6,1,thread);r(-3,-17,2,7,stone);
    r(-6,-12,3,9,ink);r(-6,-11,2,7,dye);
  }
  g.restore();
}
const stone='#71677a';
export function streetLife(g:CanvasRenderingContext2D,region:number,cx:number,cy:number,t:number){
  g.save();
  g.translate(-cx,-cy);
  // Routes stay between the doorways. Each includes time to pause and look around.
  for(let i=0;i<4;i++){
    const left=px(i===0?2:sites[i-1])+36, right=px(sites[i])-36;
    const length=right-left;
    const phase=(t*(13+i*2)+length*(.23+i*.41))%(2*length+56);
    const back=phase>length+28;
    const travel=back?phase-length-28:phase;
    const x=back?right-Math.min(length,travel):left+Math.min(length,travel);
    if(x<cx-12||x>cx+g.canvas.width+12)continue;
    walker(g,x,190,back?-1:1,i,travel<length?t+i:0,region);
  }
  // A cat runs between the apothecary and the archive, then sits to watch the road.
  const k=(t*34)%300,back=k>=150,u=k%150;
  const cat=px(33)+39+(back?95-Math.min(95,u):Math.min(95,u));
  g.save();g.translate(Math.round(cat),191);g.scale(back?-1:1,1);
  g.fillStyle=ink;
  if(u<95){
    const stride=Math.floor(u/4)%2;
    g.fillRect(-5,-6,10,4);g.fillRect(-4-stride,-3,2,3);g.fillRect(2+stride,-3,2,3);
    g.fillRect(-8,-7,4,2);g.fillRect(-9,-9-stride,2,4);
  }else{g.fillRect(-2,-7,7,7);g.fillRect(-7,-2,7,2);}
  g.fillRect(1,-10,6,6);g.fillRect(1,-11,1,2);g.fillRect(6,-11,1,2);
  g.fillStyle=light;g.fillRect(5,-8,1,1);g.restore();
  // Rooks ride above the rooftops. No motion when the renderer holds time at zero.
  for(let i=0;i<5;i++){
    const x=Math.round((t*25+176+i*17)%920)-28;
    const y=Math.round(39+i%3*5+5*Math.sin(i+t));
    const wing=Math.round(Math.sin(8*t-i)*3);
    g.fillStyle=ink;
    g.fillRect(x-2,y,5,1);
    for(const d of [-1,1])for(let j=1;j<5;j++)g.fillRect(x+d*j,y+Math.round(j*wing/4),1,1);
  }
  g.restore();
}
