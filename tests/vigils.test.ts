import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Keeper, pattern, echo } from '../src/game/combat/keepers.ts';
import type { World } from '../src/game/combat/types.ts';
import { VIGILS, vigilIds, seal, remaining, CAST, KEEPERS } from '../src/game/data/vigils.ts';
import { vigil } from '../src/game/world/vigils.ts';
import { unlocked } from '../src/game/world/vesper.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { emptySave, parseSave } from '../src/game/systems/save.ts';
import { bonusPoints } from '../src/game/systems/growth.ts';
import { computeMods, NO_LEAN } from '../src/game/systems/mods.ts';
import { TREE } from '../src/game/data/tree.ts';
import { piece, SLOTS } from '../src/game/data/armor.ts';
import { PHYS } from '../src/game/data/player.ts';
import { cellOfTile } from '../src/game/systems/area.ts';
import { moveBody } from '../src/game/engine/physics.ts';

for (const [index,id] of vigilIds.entries()) {
  const v=VIGILS[id];
  const area=vigil(id);
  test(id + ' has the correct boss locks, two reachable caches, gates and safe rest', () => {
    const flags: Record<string,boolean> = {};
    for (const boss of ['guardian','maera','sorenna'].slice(0,index)) {
      assert.equal(unlocked(id,flags),false);
      flags[boss]=true;
    }
    assert.ok(unlocked(id,flags));
    assert.deepEqual(area.entities.filter(e=>e.kind==='door').map(e=>e.to?.area),[v.haven,v.realm]);
    assert.equal(area.entities.filter(e=>e.kind==='chest').length,2);
    assert.equal(area.entities.filter(e=>e.kind==='foe').length,index+3);
    assert.ok(area.tiles.every(row=>row.length===v.cols));
    for (const c of [...v.guards,v.shrine,4,v.cols-6]) {
      assert.equal(area.tiles[12][c],'#');
      assert.equal(area.tiles[11][c],'.');
    }
    for(const slot of SLOTS) assert.ok(piece(v.suit+'.'+slot));
    // Flood platforms from ordinary floor. Two rows of rise and one column
    // of clear air are conservative for an unbuffed run and jump.
    const reachable = new Set<number>();
    for(let i=0;i<v.ledges.length;i++) for (const [n,[left,row,len]] of v.ledges.entries()) {
      if (row===10 || v.ledges.some(([x,y,w],j)=>reachable.has(j) && y-row<=2 &&
          left<=x+w+1 && x<=left+len+1)) reachable.add(n);
    }
    for(const [c,r] of v.caches) {
      assert.equal(area.tiles[r][c],'=');
      assert.ok(v.ledges.some(([x,y,w],i)=>reachable.has(i) && y===r && c>=x && c<x+w));
    }
  });

  test(id+' can be crossed both ways without equipment using the collision grid', () => {
    const map={cols:v.cols,rows:15,size:16,cell:(x:number,y:number)=>cellOfTile(area.tiles[y]?.[x]??'#',area.theme)};
    for(const dir of [1,-1]) {
      const b={x:(dir>0?4:v.cols-6)*16,y:170,w:12,h:22,vx:0,vy:0,grounded:true};
      for(let i=0;i<60*v.cols;i++){
        b.vx=dir*PHYS.run;
        if(b.grounded) b.vy=-PHYS.jump;
        b.vy=Math.min(PHYS.maxFall,b.vy+PHYS.gravity/60);
        moveBody(b,1/60,map);
        if(dir>0?b.x/16>v.cols-5:b.x/16<4) break;
      }
      assert.ok(dir>0?b.x/16>v.cols-5:b.x/16<4, 'blocked near column '+b.x/16);
    }
  });

  test(v.foe+' locks its tell, spends one hit, recovers and drops once',()=>{
    const k=new Keeper(v.foe,v.guards[0]*16+8,192,createRng(12));
    let drops=0;
    const target={x:k.x+12,y:170,w:12,h:22};
    const world={player:{...target},playerActive:true,solidAt:()=>false,burst(){},sfx(){},drop(){drops++;}} as unknown as World;
    k.update(CAST.turn+.01,world);
    assert.equal(String(k.state),'tell');
    world.player.x+=130;
    k.update(KEEPERS[v.foe].tell-.02,world);
    assert.equal(k.attackBox(target),null);
    k.update(.03,world);
    let hits=0;
    for(let i=0;i<120 && k.state==='cast';i++){
      if(k.attackBox(target))hits++;
      k.update(1/60,world);
    }
    assert.equal(hits,1);
    assert.equal(k.state,'recover');
    assert.equal(k.attackBox(target),null);
    k.update(KEEPERS[v.foe].rest+.02,world);
    assert.equal(k.state,'watch');
    world.player.x=target.x;
    k.update(.3,world);
    k.hit(100,1,world);
    k.hit(100,1,world);
    assert.equal(k.hurtbox(),null);
    assert.equal(k.attackBox(target),null);
    assert.equal(drops,1);
    const a=pattern(v.foe,150,192,200,1,false);
    assert.notDeepEqual(a,pattern(v.foe,150,192,200,1,true));
    assert.ok(a.every(s=>s.delay+CAST.active<echo(v.foe,a,200,192).delay));
  });
}

test('all seals and relic effects persist, with one bonus point per cleared road',()=>{
  const save=emptySave();
  for(const id of vigilIds) {
    const v=VIGILS[id];
    for(const c of v.guards) {
      assert.ok(remaining(id,save.progress.flags).includes(c));
      save.progress.flags[seal(id,c)]=true;
    }
    save.character.relics.push(v.relic);
  }
  const restored=parseSave(JSON.stringify(save)).save;
  for(const id of vigilIds) assert.equal(remaining(id,restored.progress.flags).length,0);
  assert.equal(bonusPoints(restored),4);
  const base={lean:NO_LEAN,ranks:{},windBlessing:false,relics:[]};
  const a=computeMods(base);
  const b=computeMods({...base,relics:restored.character.relics});
  assert.equal(b.swing1,a.swing1+1);
  assert.equal(b.swing2,a.swing2+1);
  assert.equal(b.maxHearts,a.maxHearts+1);
  assert.equal(b.dashShieldExtra,a.dashShieldExtra+.04);
  assert.equal(b.cooldown['rising-arc'],a.cooldown['rising-arc']-.35);
});

test('all eight third ranks change actual combat stats',()=>{
  const nodes=TREE.filter(n=>n.tier===2);
  assert.equal(nodes.length,8);
  for(const n of nodes) {
    const apply=(rank:number)=>computeMods({lean:NO_LEAN,windBlessing:false,relics:[],ranks:{[n.id]:rank}});
    assert.equal(n.cost[2],2);
    assert.notDeepEqual(apply(2),apply(3),n.id);
  }
});
