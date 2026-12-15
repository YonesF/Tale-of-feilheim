import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptySave,migrate } from '../src/game/systems/save.ts';
import { Bag } from '../src/game/systems/craft.ts';
import { trade,tempered,counter } from '../src/game/systems/havens.ts';
import { contracts,lamps,stock,tools } from '../src/game/data/havens.ts';
import { districts,HAVENS,services,havens,rooms,roomId } from '../src/game/world/havens.ts';
import { unlocked } from '../src/game/world/vesper.ts';
import { STAR_FLAGS } from '../src/game/data/stjernheim.ts';
import { crypt } from '../src/game/world/crypt.ts';
import { vesper } from '../src/game/world/vesper.ts';
import { stjernheim } from '../src/game/world/stjernheim.ts';

test('each gate town has two reachable exits, four counters and the gate of its destination',()=>{
  const world={crypt:crypt(),vesper:vesper(),stjernheim:stjernheim()};
  for(const h of HAVENS){
    const a=havens[h];
    for(const flags of [{},{guardian:true},{guardian:true,maera:true},{guardian:true,maera:true,sorenna:true}]){
      assert.equal(unlocked(h,flags as Record<string,boolean>),unlocked(districts[h].onward[0],flags as Record<string,boolean>));
    }
    assert.equal(a.entities.filter(e=>e.kind==='door'&&!e.id).length,2);
    for(const e of a.entities){
      const col=Math.floor(e.x/16);
      assert.equal(a.tiles[e.y/16][col],'#');
      assert.equal(a.tiles[e.y/16-1][col],'.');
      if(e.to && (e.to.area==='crypt'||e.to.area==='vesper'||e.to.area==='stjernheim'))assert.ok(world[e.to.area].spawns[e.to.spawn]);
    }
    assert.deepEqual(a.entities.filter(e=>e.kind==='door'&&e.id).map(e=>e.id),services);
    for(const service of services){
      const room=rooms[roomId(h,service)];
      const door=a.entities.find(e=>e.id===service)!;
      assert.equal(door.to?.area,room.id);
      assert.equal(a.spawns[service],door.x);
      assert.equal(room.entities.length,2);
      const [exit,helper]=room.entities;
      assert.deepEqual(exit.to,{area:h,spawn:service});
      assert.equal(helper.kind,'npc');
      assert.equal(helper.id,service);
      assert.equal(helper.name,districts[h].people[services.indexOf(service)]);
      assert.ok(Math.abs(helper.x-room.spawns.entry)<=22);
      assert.ok(exit.x<room.spawns.entry-22);
      assert.equal(unlocked(room.id,{}),unlocked(h,{}));
      assert.ok(room.tiles[12].includes('F'.repeat(24)));
    }
    assert.equal(a.entities.some(e=>e.kind==='foe'),false);
  }
  for(const [id,home] of [['crypt','hartgate'],['vesper','lastbell'],['stjernheim','meridian']] as const){
    assert.ok(world[id].entities.some(e=>e.to?.area===home));
  }
});

test('contracts recognise old discoveries and pay once across lodges and reloads',()=>{
  let s=emptySave();
  const bag=new Bag();
  trade('hartgate','guild','steps',s,bag);
  assert.ok(s.progress.flags['quest.steps']);
  assert.equal(s.character.souls,0);
  Object.assign(s.progress.flags,{guardian:true,maera:true,sorenna:true});
  for(const k of STAR_FLAGS.lens)s.progress.flags[k]=true;
  for(let i=0;i<4;i++)s.progress.flags[STAR_FLAGS.shard+i]=true;
  s.progress.chests.push('trial','ossuary','fen-tithe','fen-loft');
  for(const q of contracts){
    const before:number=s.character.souls;
    assert.ok(q.done(s));
    trade('vigil','guild',q.id,s,bag);
    s=migrate(JSON.parse(JSON.stringify(s)));
    trade(q.home,'guild',q.id,s,bag);
    assert.equal(s.character.souls,before+q.reward);
  }
  assert.equal(lamps('vigil',s.progress.flags),9);
  assert.equal(lamps('hartgate',s.progress.flags),3);
});

test('smith stamps survive outfit changes and do not charge for repeats or unavailable stock',()=>{
  const s=emptySave(),bag=new Bag();
  s.character.souls=1000;
  trade('vigil','smith','stamp',s,bag);
  assert.equal(s.character.souls,1000);
  Object.assign(s.progress.flags,{guardian:true,maera:true,sorenna:true});
  for(const h of HAVENS){
    for(const service of services)assert.ok(counter(h,service,s,bag).includes(districts[h].name));
    trade(h,'smith','stamp',s,bag);
    const paid:number=s.character.souls;
    trade(h,'smith','stamp',s,bag);
    assert.equal(s.character.souls,paid);
    const [pick]=tools[h];
    trade(h,'smith',pick,s,bag);
    assert.equal(bag.count(pick),1);
    for(const [item,n] of stock[h]){
      const old=bag.count(item);
      trade(h,'market',item,s,bag);
      assert.equal(bag.count(item),old+n);
    }
  }
  const stats=tempered({hearts:0,blade:0,speed:0,haste:0},migrate(JSON.parse(JSON.stringify(s))));
  assert.deepEqual(stats,{hearts:1,blade:1,speed:4,haste:5});
  const balance=s.character.souls;
  bag.add('stick',bag.room('stick')-1);
  trade('hartgate','market','stick',s,bag);
  assert.equal(s.character.souls,balance);
  s.character.souls=0;
  const old=bag.count('stone');
  trade('hartgate','market','stone',s,bag);
  assert.equal(bag.count('stone'),old);
});

import { hammer } from '../src/game/world/keeper-art.ts';

test('each smith swing rises above the head and strikes the metal on the first spark frame',()=>{
  const impacts=[];
  for(let frame=0;frame<64;frame++){
    const pose=hammer(frame);
    if(pose.age===0) impacts.push(frame);
    const reach=Math.hypot(pose.headX-pose.wristX,pose.headY-pose.wristY);
    assert.ok(reach>=8 && reach<=11,'haft length at frame '+frame);
  }
  assert.deepEqual(impacts,[12,32]);
  for(const f of impacts){
    assert.ok(hammer(f-4).headY<0);
    assert.equal(hammer(f).headX,18);
    assert.equal(hammer(f).headY+5,16);
    assert.equal(hammer(f+1).headY,hammer(f).headY);
    assert.ok(hammer(f+4).headY<hammer(f).headY);
  }
});
