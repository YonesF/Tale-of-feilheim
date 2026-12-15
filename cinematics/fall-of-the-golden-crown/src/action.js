// Birds bank across the two valleys at different depths. The wrists lead the wingtips.
function flock(g,time,night){
  for(let i=0;i<19;i++){
    const depth=.27+((i*37)%19)/24;
    const phase=time*13+i*4;
    const x=-200+time*(290+135*depth)-i*67;
    const y=530-i%6*53-35*time+90*Math.sin(time*.93+i*1.4);
    const wrist=Math.sin(phase)*12,tip=Math.sin(phase-.8)*28;
    g.save();
    g.translate(night?1920-x:x,y+(night?130:0));
    g.scale(depth,depth);
    g.rotate(.22*Math.cos(time*2+i));
    g.globalAlpha=.46+.43*depth;
    g.fillStyle=night?'#070a18':'#43283a';
    for(const side of [-1,1]){
      g.save();g.scale(side,1);g.beginPath();g.moveTo(0,0);
      g.quadraticCurveTo(9,wrist-6,17,wrist);
      g.lineTo(35,tip);g.quadraticCurveTo(20,wrist+8,12,wrist+5);
      g.lineTo(0,6);g.fill();g.restore();
    }
    g.restore();
  }
}
function splinters(g,u,y){
  for(let i=0;i<46;i++){
    const angle=i*2.4,v=450+i*52;
    g.save();
    g.translate(1060+Math.cos(angle)*v*u,y+Math.sin(angle)*v*u+1180*u*u);
    g.rotate(angle+u*(i%7+3));
    g.globalAlpha=Math.max(0,1-u*1.4);
    g.fillStyle=i%3?'#ffd783':'#fff8dc';
    g.beginPath();g.moveTo(-10-i%9*4,0);g.lineTo(4,-2-i%5);g.lineTo(11,2);g.fill();
    g.restore();
  }
}
export function action(g,id,t){
  if(id===0)flock(g,t-2,false);
  if(id===18)flock(g,t-76,true);
  if(id===12){
    for(const [hit,y] of [[57.8,320],[58.25,630],[60.8,320]])
      if(t>=hit && t<hit+.72)splinters(g,t-hit,y);
  }
  if(id===19 || id===20){
    g.save();
    for(let i=0;i<190;i++){
      const x=(i*101)%1931,y=940+(i*173)%170;
      const bend=35+29*Math.sin(t*4+x*.009)+9*Math.cos(i);
      g.fillStyle=i%3?'#300f20aa':'#88272b99';
      g.beginPath();g.moveTo(x-5,y);g.lineTo(x-bend,y-35-i%67);
      g.quadraticCurveTo(x,y-34,x+6,y);g.fill();
    }
    g.restore();
  }
}
