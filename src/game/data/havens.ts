import { deepFreeze } from './freeze.ts';
import type { Save } from '../systems/save.ts';
import type { Haven } from '../world/havens.ts';
import { STAR_FLAGS } from './stjernheim.ts';

// Rewards and prices in souls. Stock is [item ID, units per purchase, price].
interface Contract {
  home:Haven;
  id:string;
  name:string;
  task:string;
  reward:number;
  done:(s:Save)=>boolean;
}
const chest=(id:string)=>(s:Save)=>s.progress.chests.includes(id);
const flag=(id:string)=>(s:Save)=>!!s.progress.flags[id];
export const contracts:Contract[]=[
  {home:'hartgate',id:'steps',name:'The Lost Scout',task:'Open the chest above the Trial of Steps.',reward:35,done:chest('trial')},
  {home:'hartgate',id:'bones',name:'A Name for the Dead',task:'Find the chest behind the hollow ossuary wall.',reward:55,done:chest('ossuary')},
  {home:'hartgate',id:'oath',name:'Lay Down the Watch',task:'Defeat the Forgotten Guardian.',reward:65,done:flag('guardian')},
  {home:'lastbell',id:'fare',name:'A Ferryman’s Due',task:'Recover the tithe above the ferry road.',reward:45,done:chest('fen-tithe')},
  {home:'lastbell',id:'loft',name:'The Missing Voice',task:'Open the chest in the Choir Loft.',reward:65,done:chest('fen-loft')},
  {home:'lastbell',id:'hush',name:'Let the Drowned Sleep',task:'Silence Maera’s bell.',reward:85,done:flag('maera')},
  {home:'meridian',id:'chart',name:'Four Points of Light',task:'Gather four star shards.',reward:60,
    done:s=>Object.keys(s.progress.flags).filter(k=>k.startsWith(STAR_FLAGS.shard)&&s.progress.flags[k]).length>=4},
  {home:'meridian',id:'glass',name:'Eyes of the Dome',task:'Win all three lenses from the wardens.',reward:90,
    done:s=>STAR_FLAGS.lens.every(k=>s.progress.flags[k])},
  {home:'meridian',id:'hour',name:'The Thirteenth Hour',task:'Defeat Sorenna.',reward:110,done:flag('sorenna')},
];
export const stock:Record<Haven,[string,number,number][]>={
  hartgate:[['stick',6,6],['stone',6,8],['timber-station',1,25]],
  lastbell:[['plank',6,10],['copper-bar',2,24],['stone-station',1,35]],
  meridian:[['iron-bar',2,32],['silver-bar',1,32],['copper-station',1,48]],
  vigil:[['silver-brick',6,25],['silver-bar',1,32],['ember-bar',1,60]],
};
/**
 * The smiths' works (T-142): five to a town, each bought once and kept through every change of outfit. The first of
 * each town is the old stamp: its flag is still `forge.<town>`, so a stamp already paid for stays paid for. The rest
 * are `forge.<town>.<id>`. Prices in souls.
 * hearts: maximum HP. speed, haste, dash: percent. blade: every swing. opener, finisher: the chain's first and last
 * swing. magic: every ability that scales. shield: ms of shelter after a dash.
 */
export interface Work {
  id:string; name:string; cost:number;
  hearts?:number; speed?:number; haste?:number; blade?:number;
  opener?:number; finisher?:number; magic?:number; shield?:number; dash?:number;
}
export const works:Record<Haven,Work[]>={
  hartgate:[
    {id:'stamp',name:'Hart rivet',cost:250,hearts:1},
    {id:'sole',name:'Pilgrim hobnails',cost:350,speed:3},
    {id:'clasp',name:'Ember clasp',cost:450,haste:4},
    {id:'edge',name:'Ash-ground edge',cost:700,opener:1},
    {id:'antler',name:'Antler gorget',cost:1100,hearts:1},
  ],
  lastbell:[
    {id:'stamp',name:'Bell bronze',cost:450,speed:4},
    {id:'keel',name:'Drowned keel',cost:650,shield:30},
    {id:'tide',name:'Tide-quenched rings',cost:800,haste:5},
    {id:'toll',name:'The last toll',cost:1100,finisher:1},
    {id:'ribs',name:'Ferry ribs',cost:1400,hearts:1},
  ],
  meridian:[
    {id:'stamp',name:'Star temper',cost:750,haste:5},
    {id:'comet',name:'Comet buckle',cost:950,dash:10},
    {id:'axis',name:'Axis greaves',cost:1200,speed:5},
    {id:'lens',name:'Ground lens',cost:1700,magic:1},
    {id:'zenith',name:'Zenith plate',cost:1900,hearts:1},
  ],
  vigil:[
    {id:'stamp',name:'Sun etching',cost:1800,blade:1},
    {id:'gild',name:'Gilded filigree',cost:1600,haste:7},
    {id:'march',name:'Royal march',cost:1700,speed:6},
    {id:'crown',name:'Crown of nails',cost:2600,hearts:2},
    {id:'dawn',name:'Dawnbreak edge',cost:3200,opener:1,finisher:1},
  ],
};
export const workFlag=(h:Haven,w:Work)=>w.id==='stamp'?'forge.'+h:'forge.'+h+'.'+w.id;
export function workText(w:Work):string {
  const out:string[]=[];
  if(w.hearts)out.push('+'+w.hearts+' maximum HP');
  if(w.speed)out.push('+'+w.speed+'% run speed');
  if(w.haste)out.push('+'+w.haste+'% skill haste');
  if(w.blade)out.push('+'+w.blade+' blade damage');
  if(w.opener)out.push('+'+w.opener+' to the first swing');
  if(w.finisher)out.push('+'+w.finisher+' to the last swing');
  if(w.magic)out.push('+'+w.magic+' ability damage');
  if(w.shield)out.push('+'+w.shield+' ms dash shelter');
  if(w.dash)out.push('Dash returns '+w.dash+'% sooner');
  return out.join(' · ');
}
export const tools:Record<Haven,[string,number]>={
  hartgate:['stone-pick',20],lastbell:['copper-pick',50],meridian:['iron-pick',85],vigil:['silver-pick',125],
};
deepFreeze({stock,contracts,works,tools});

export function lamps(h:Haven,flags:Record<string,boolean>):number {
  return contracts.filter(q=>flags['paid.'+q.id] && (q.home===h||h==='vigil')).length;
}
