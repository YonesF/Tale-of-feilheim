/**
 * Passing folk stay behind the player. Never register them as targets or consume gameplay RNG.
 * Four walkers in the dyes of their haven, a cat and the rooks, cut from the townsfolk sheet (T-172).
 */
import { px, sites } from './havens.ts';
import { CAT_CELL, drawTownsfolk, groundShadow, ROOK_CELL, ROOK_X, SMALL_Y, WALK_CELL, WALK_FRAMES, WALKERS_Y } from './townsfolk.ts';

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
    // Eight pictures to a pace of fourteen pixels, so that no boot slides.
    const frame=t===0||travel>=length?WALK_FRAMES-1:Math.floor(travel*8/14)%8;
    groundShadow(g,x,190,7);
    drawTownsfolk(g,((i%2)*WALK_FRAMES+frame)*WALK_CELL[0],WALKERS_Y+(region*2+(i>>1))*WALK_CELL[1],WALK_CELL,Math.floor(x),190,back);
  }
  // A cat runs between the apothecary and the archive, then sits to watch the road.
  const k=(t*34)%300,back=k>=150,u=k%150;
  const cat=px(33)+39+(back?95-Math.min(95,u):Math.min(95,u));
  const pose=t===0||u>=95?(t*.7%1>.72?7:6):Math.floor(u/2.6)%6;
  groundShadow(g,cat,190,4);
  drawTownsfolk(g,pose*CAT_CELL[0],SMALL_Y,CAT_CELL,cat,190,back);
  // Rooks ride above the rooftops. No motion when the renderer holds time at zero.
  for(let i=0;i<5;i++){
    const x=Math.round((t*25+176+i*17)%920)-28;
    const y=Math.round(39+i%3*5+5*Math.sin(i+t));
    // Four beats, then a glide with the wings held out.
    const beat=(t*1.3+i*.37)%5;
    drawTownsfolk(g,ROOK_X+(beat<3.4?Math.floor(beat*6)%6:0)*ROOK_CELL[0],SMALL_Y,ROOK_CELL,x,y);
  }
  g.restore();
}
