/** The title menu's hammered bronze plates. Transparent stepped silhouette, inlaid corners and garnets. */
import { hex, mix, Pixmap, rng } from '../lib/pixmap.ts';

export function titleButton(primary:boolean, selected:boolean):Pixmap {
  const w=161,h=primary?29:25,p=new Pixmap(w,h),random=rng(116);
  const [black,shade,bronze,gold,lit,white]=
    (primary||selected?['0c0811','421d1e','96502d','e59c49','ffda80','fff8c4']:
      ['0c0a13','30202a','614234','9e7049','ce9961','f2c88a']).map(c=>hex(c));
  const [high,low,shine]=
    (primary?['a02f38','541026','e95b3e']:selected?['543446','291829','904d41']:['302736','16131f','56414a']).map(c=>hex(c));
  const mid=(h-3)/2;
  // Build the lip below the face before stamping the upper rails.
  function slab(inset:number,down:number,fill:number) {
    for(let y=inset;y<h-2-inset;y++){
      const d=Math.min(y,h-3-y)-inset;
      const x=inset+(d===0?5:d<3?3:d<5?1:0);
      p.hline(x,w-1-x,y+down,fill);
    }
  }
  slab(0,2,black);slab(0,1,shade);slab(0,0,black);
  slab(1,0,bronze);slab(2,0,black);slab(3,0,shine);
  for(let y=4;y<h-6;y++){
    const cut=y===4||y===h-7?9:5;
    for(let x=cut;x<w-cut;x++){
      const t=(y-4)/(h-10);
      const c=mix(high,low,t*.84+(y>mid?.12:0));
      p.set(x,y,mix(c,random()<.45?shine:black,random()*.07));
    }
  }
  p.hline(6,w-7,1,gold);p.hline(10,w-11,2,shade);
  p.hline(9,w-10,h-5,gold);p.hline(11,w-12,h-6,shade);
  for(const d of [1,-1]){
    const dot=(x:number,y:number,c:number)=>p.set(d>0?x:w-1-x,y,c);
    for(let x=9;x<=34;x++)dot(x,1,x===27||x===28?white:lit);
    for(const side of [1,-1]){
      const at=(x:number,y:number,c:number)=>dot(x,side>0?y:h-3-y,c);
      for(let j=0;j<5;j++){
        at(3+j,6-j,gold);at(3+j,5-j,side>0?lit:bronze);
        at(7+j,8-j,shade);
      }
      for(let x=9;x<21;x++)at(x,3,x<16?bronze:gold);
      at(6,5,white);at(7,5,lit);at(6,6,lit);
      if(primary){
        for(let j=0;j<6;j++){
          at(14+j,9-j,gold);at(15+j,9-j,shade);
        }
        for(let x=20;x<=38;x++)at(x,4,x<26?bronze:shade);
        at(39,4,gold);
      }
    }
    // Faceted inset jewels and short quillons.
    const cx=primary?12:10,r=primary?5:3;
    for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
      const k=Math.abs(x)+Math.abs(y);
      if(k>r)continue;
      dot(cx+x,mid+y,k===r?black:k===r-1?(y<0?lit:bronze):
        primary||selected?(x+y<0?white:y<1?lit:hex('ee752c')):(y<0?gold:shade));
    }
    for(let x=cx+r+1;x<=(primary?30:20);x++)dot(x,mid,x%3?bronze:gold);
    if(primary||selected){
      const x=primary?32:22;
      dot(x,mid,white);dot(x-1,mid,lit);dot(x+1,mid,lit);
      dot(x,mid-1,gold);dot(x,mid+1,gold);
    }
  }
  return p;
}
