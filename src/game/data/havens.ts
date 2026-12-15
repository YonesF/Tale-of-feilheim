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
export const stamps:Record<Haven,[string,string,number]>={
  hartgate:['Hart rivet','+1 maximum HP',30],
  lastbell:['Bell bronze','+4% run speed',60],
  meridian:['Star temper','+5% skill haste',95],
  vigil:['Sun etching','+1 blade damage',140],
};
export const tools:Record<Haven,[string,number]>={
  hartgate:['stone-pick',20],lastbell:['copper-pick',50],meridian:['iron-pick',85],vigil:['silver-pick',125],
};
// Maximum HP, run percent, haste percent and unmodified blade damage.
export const strength = deepFreeze({hartgate:1,lastbell:4,meridian:5,vigil:1});
deepFreeze({stock,contracts,stamps,tools});

export function lamps(h:Haven,flags:Record<string,boolean>):number {
  return contracts.filter(q=>flags['paid.'+q.id] && (q.home===h||h==='vigil')).length;
}
