import type { Save } from './save.ts';
import { ITEMS, type Bag } from './craft.ts';
import { districts, services, type Haven, type Service } from '../world/havens.ts';
import { unlocked } from '../world/vesper.ts';
import { contracts, stamps, stock, strength, tools, lamps } from '../data/havens.ts';

export function tempered<T extends {hearts:number;speed:number;haste:number;blade:number}>(gear:T,s:Save):T {
  const f=s.progress.flags;
  return {...gear,hearts:gear.hearts+(f['forge.hartgate']?strength.hartgate:0),speed:gear.speed+(f['forge.lastbell']?strength.lastbell:0),
    haste:gear.haste+(f['forge.meridian']?strength.meridian:0),blade:gear.blade+(f['forge.vigil']?strength.vigil:0)};
}

interface Offer {id:string; name:string; detail:string; label:string; cost:number; disabled?:boolean; apply:()=>void}
function offers(h:Haven,service:Service,s:Save,bag:Bag):Offer[]{
  const flags=s.progress.flags;
  if(!unlocked(h,flags)) return [];
  if(service==='guild') return contracts.filter(q=>unlocked(q.home,flags))
    .sort((a,b)=>Number(b.home===h)-Number(a.home===h)).map(q=>{
      const paid='paid.'+q.id, took='quest.'+q.id;
      const ready=q.done(s);
      return {id:q.id,name:q.name,detail:districts[q.home].onward[1]+' · '+q.task+'  +'+q.reward+' souls',
        label:flags[paid]?'Settled':ready?'Claim':flags[took]?'In progress':'Accept',
        cost:0,disabled:flags[paid]||(!ready&&flags[took]),apply:()=>{
          flags[took]=true;
          if(ready){flags[paid]=true;s.character.souls+=q.reward;}
        }};
    });
  if(service==='smith'){
    const [name,detail,cost]=stamps[h], key='forge.'+h;
    const [pick,price]=tools[h];
    return [{id:'stamp',name,detail:detail+' · Permanent across outfits',cost,disabled:flags[key],
      label:flags[key]?'Forged':'Temper · '+cost,apply:()=>{flags[key]=true;}},
      goods(pick,1,price,bag)];
  }
  if(service==='market')return stock[h].map(([id,n,cost])=>goods(id,n,cost,bag));
  return [];
}
function goods(id:string,n:number,cost:number,bag:Bag):Offer {
  const full=bag.room(id)<n;
  return {id,name:ITEMS[id].name,detail:'Bundle × '+n+' · In bag '+bag.count(id),cost,disabled:full,
    label:full?'Full':'Buy · '+cost,apply:()=>{bag.add(id,n);}};
}
export function trade(h:Haven,service:Service,id:string,s:Save,bag:Bag):string {
  const o=offers(h,service,s,bag).find(row=>row.id===id);
  if(!o||o.disabled||s.character.souls<o.cost)return 'Unavailable';
  s.character.souls-=o.cost;
  o.apply();
  return o.name+' · '+(o.label==='Accept'?'Accepted':o.label==='Claim'?'Reward collected':o.id==='stamp'?'Forged':'Added to bag');
}
export function counter(h:Haven,service:Service,s:Save,bag:Bag,note='',focus=''):string {
  const d=districts[h],i=services.indexOf(service);
  const intro=[ 'Every contract lights a lodge lantern. All lodges pay for past deeds.',
    'My mark stays with you, even when you change armour. Rest to fill new hearts.',
    'All prices in souls. Take what you need for the road.',d.story][i];
  const rows=offers(h,service,s,bag);
  return `<div class="g-counter" data-nav="menu" data-home="${h}">
    <p class="kicker">${d.name} · ${d.people[i]}</p>
    <h2 class="g-panel-title">${d.signs[i]}</h2>
    <p>${intro}${service==='guild'?' · '+lamps(h,s.progress.flags)+'/'+(h==='vigil'?9:3)+' lit':''}</p>
    <div class="g-purse" role="status">${s.character.souls} souls &nbsp; ${note}</div>
    ${rows.map(o=>`<button class="btn" data-offer="${o.id}" ${focus===o.id?'data-autofocus':''}
      aria-disabled="${!!o.disabled||o.cost>s.character.souls}">
      <span>${o.name}<small>${o.detail}</small></span><strong>${o.label}</strong></button>`).join('')}
    ${service==='archive'?`<blockquote>${d.hint}</blockquote><button class="btn" data-atlas>Open world map</button>`:''}
    ${service==='guild'||service==='smith'?`<button class="btn btn--sm" data-records>Old records</button>`:''}
    </div>`;
}
