/** Exposure sheet. Time in film seconds, poses numbered 0, 5, 10 and 15 on each model sheet.
 * Holds bracket the action. Fast cuts skip interpolated silhouettes when objects pass each other. */
import { canvas, W, H } from './cel.js';
import { seg, smooth, T } from './story.js';

const tracks = {
  4: [25, [[24.3,0],[24.86,5],[25.1,5],[25.23,6],[25.35,10],[26.28,10],[26.46,11],[26.58,14],[26.83,15]]],
  7: [35, [[34.62,0],[34.7,1],[34.81,5],[35.97,5],[36.08,6],[36.2,10],[36.89,10],[37.16,15]]],
  17:[70, [[69.47,0],[69.83,5],[70.16,5],[70.32,6],[70.44,10],[70.76,15]]],
  20:[91, [[89.45,0],[89.9,5],[90.13,5],[90.27,6],[90.38,10],[91.3,10],[91.64,15],[92.22,15],[92.55,13],[92.92,15]]],
  2: [14, [[12.48,0],[12.73,1],[12.84,5],[13.02,6],[13.17,9],[13.26,10],[14.63,10],[15.34,15],[16.06,15],[16.8,10]]],
  3: [20, [[18.32,0],[19.04,5],[19.42,5],[20.12,10],[20.94,10],[21.62,15]]],
  5: [30, [[29.16,0],[29.53,5],[29.92,5],[30.62,10],[31.37,10],[31.49,11],[31.54,14],[31.63,15]]],
  9: [45, [[44.24,0],[44.35,1],[44.4,5],[44.55,6],[44.61,10],[44.82,10],[45.25,15],[45.94,15],[46.42,14]]],
  10:[50, [[47,0],[47.53,5],[47.91,10],[48.53,15],[49.6,15],[50.1,10],[50.36,5],[50.84,0]]],
  11:[55, [[52.96,0],[53.15,1],[53.22,5],[53.67,5],[53.82,6],[53.9,10],[54.33,10],[54.85,15],[55.71,15],[56.21,12],[56.94,15],[57.41,15],[57.58,10]]],
  12:[58, [[57.79,0],[T.clash1,5],[57.97,5],[58.01,10],[58.24,10],[T.clash2,15],[59.78,15],[T.fragC,5]]],
  14:[62, [[61.68,0],[61.8,1],[61.86,5],[62.07,5],[62.58,10],[63.07,10],[63.18,11],[63.23,14],[63.33,15]]],
  19:[84, [[83.08,0],[83.49,2],[84.01,0],[86.55,0],[86.87,5],[87.19,5],[87.67,10],[87.97,10],[88.65,15]]],
};
const images = {};
await Promise.all([...Object.values(tracks).map(([n])=>n),'sky','army'].map(async n=>{
  const im=new Image();
  im.src='plates/motion/'+n+(n==='army'?'.png':'.jpg');
  await im.decode();
  images[n]=im;
}));
const [column,ctx]=canvas(800,450);
function exposure(keys,t) {
  const index=keys.findLastIndex(([at])=>t>=at);
  if(index<0)return 0;
  const [a,from]=keys[index];
  const [b,to]=keys[index+1]??[a+1,from];
  if(b-a<.14)return from;
  return Math.round(from+(to-from)*smooth(seg(t,a,b)));
}
export function actors(g,id,t,u,alpha) {
  if(!tracks[id] && id!==8)return false;
  let frame=0,im;
  let zoom=1.015+.073*u, x=.5,y=.4;
  if(id===8){
    const elapsed=Math.max(0,t-38.6);
    const dx=elapsed*29;
    ctx.drawImage(images.sky,0,0);
    ctx.drawImage(images.army,Math.floor(elapsed*5)%4*800,0,800,450,dx,dx*.059,800,450);
    im=column; zoom=1.34; x=.09+.72*u; y=.31;
  } else {
    const [sheet,keys]=tracks[id];
    im=images[sheet]; frame=exposure(keys,t);
    if(id===4){zoom=1+.39*u;y=.21;}
    if(id===7){zoom=t<34.8?1.07+.24*u:1.64-.61*smooth(seg(t,36.3,38.6));x=.095;}
    if(id===17){zoom=1.26-.25*u;x=.26;}
    if(id===20){zoom=1.04-.04*u;x=.24;}
    if(id===3 && t>=20.9){zoom=1.53+.08*u;x=.55;y=.47;}
    if(id===11 && t>55.72){zoom=1.45-.17*smooth(seg(t,55.72,57.6));x=.28;y=.21;}
    if(id===19){
      zoom=t<86.6?1+.16*u:1.6-.59*smooth(seg(t,87.42,88.78));
      x=.82; y=.73;
    }
    if(id===14){zoom=1.11-.095*u;y=.75;}
    if(id===10)zoom=1+.17*u;
    if(id===12)zoom=t>=60.8?1.48:1.04+.12*u;
  }
  // A contact impulse is sharp on the first frame and settles over the next four.
  for(const hit of [T.clash1,T.clash2,T.fragC,63.25]){
    if(t>=hit && t<hit+.2)zoom+=.06*(1-seg(t,hit,hit+.2))**2;
  }
  const width=796/zoom,height=width*H/W;
  g.save();g.globalAlpha=alpha;
  g.drawImage(im,frame%4*800+2+(796-width)*x,Math.floor(frame/4)*450+1+(448-height)*y,width,height,0,0,W,H);
  g.restore();
  return true;
}
