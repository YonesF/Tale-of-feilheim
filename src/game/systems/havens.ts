import type { Save } from './save.ts';
import { ITEMS, type Bag } from './craft.ts';
import { signIcon } from './signs.ts';
import { iconStyle } from './bag-ui.ts';
import { districts, HAVENS, services, type Haven, type Service } from '../world/havens.ts';
import { unlocked } from '../world/vesper.ts';
import { contracts, stock, tools, lamps, works, workFlag, workText } from '../data/havens.ts';
import { ALL_RELICS, RELICS, RELIC_PRICES, SEAL_RELICS } from '../data/relics.ts';
import { remaining, VIGILS, vigilIds } from '../data/vigils.ts';
import type { Bonus } from '../data/armor.ts';

/** The outfit with every work the smiths have done on it (T-142). */
export function tempered(gear:Bonus,s:Save):Bonus {
  const out:Bonus={...gear}, forge={opener:0,finisher:0,magic:0,shield:0,dash:0};
  let extra=false;
  for(const h of HAVENS)for(const w of works[h]){
    if(!s.progress.flags[workFlag(h,w)])continue;
    for(const k of ['hearts','speed','haste','blade'] as const)out[k]+=w[k]??0;
    for(const k of Object.keys(forge) as (keyof typeof forge)[])if(w[k]){forge[k]+=w[k]!;extra=true;}
  }
  if(extra)out.forge=forge;
  return out;
}

/** The relics a town's market holds: the four old ones everywhere, and its own road's once the road is clear. */
export function relicsFor(h:Haven,flags:Readonly<Record<string,boolean>>):(keyof typeof RELIC_PRICES)[]{
  const own=vigilIds.filter(id=>VIGILS[id].haven===h&&!remaining(id,flags).length).map(id=>VIGILS[id].relic);
  return [...Object.keys(RELICS) as (keyof typeof RELICS)[],...own].sort((a,b)=>RELIC_PRICES[a]-RELIC_PRICES[b]);
}
export const isRelic=(id:string):id is keyof typeof RELIC_PRICES=>Object.hasOwn(RELIC_PRICES,id);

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
    const [pick,price]=tools[h];
    return [...works[h].map(w=>{
      const key=workFlag(h,w);
      return {id:w.id,name:w.name,detail:workText(w),cost:w.cost,disabled:flags[key],
        label:flags[key]?'Forged':'Forge · '+w.cost,apply:()=>{flags[key]=true;}};
    }),goods(pick,1,price,bag)];
  }
  if(service==='market')return [...relicsFor(h,flags).map(id=>{
    const held=s.character.relics.includes(id);
    return {id,name:ALL_RELICS[id].name,detail:ALL_RELICS[id].text,cost:RELIC_PRICES[id],disabled:held,
      label:held?'Yours':'Buy · '+RELIC_PRICES[id],apply:()=>{s.character.relics.push(id);}};
  }),...stock[h].map(([id,n,cost])=>goods(id,n,cost,bag))];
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
  return o.name+' · '+(o.label==='Accept'?'Accepted':o.label==='Claim'?'Reward collected':service==='smith'&&o.label.startsWith('Forge')?'Forged':isRelic(o.id)?'The relic is yours':'Added to bag');
}
/** What a row sells, in a socket at its head: the thing itself, or the sign of the deed or the work. */
function ware(id:string,service:Service,h:Haven):string {
  const art=isRelic(id)?signIcon('relic.'+id):ITEMS[id]?`<i class="g-slot-icon" style='${iconStyle(id)}'></i>`:signIcon(service==='guild'?'deed.'+id:'work.'+h+'.'+id);
  return `<span class="g-ware" aria-hidden="true">${art}</span>`;
}
export function counter(h:Haven,service:Service,s:Save,bag:Bag,note='',focus=''):string {
  const d=districts[h],i=services.indexOf(service);
  const intro=[ 'Every contract lights a lodge lantern. All lodges pay for past deeds.',
    'My mark stays with you, even when you change armour. Rest to fill new hearts.',
    'Relics are sold here and nowhere else. They cost what they are worth, in souls.',d.story][i];
  const rows=offers(h,service,s,bag);
  return `<div class="g-counter" data-nav="menu" data-home="${h}">
    <p class="kicker">${d.name} · ${d.people[i]}</p>
    <h2 class="g-panel-title">${d.signs[i]}</h2>
    <p>${intro}${service==='guild'?' · '+lamps(h,s.progress.flags)+'/'+(h==='vigil'?9:3)+' lit':''}</p>
    ${service==='market'&&!Object.keys(SEAL_RELICS).some(id=>relicsFor(h,s.progress.flags).includes(id as keyof typeof SEAL_RELICS))?'<p>Break every seal on this town’s road and one more relic comes up for sale.</p>':''}
    <div class="g-purse" role="status">${signIcon('rite.soul',true)}${s.character.souls} souls &nbsp; ${note}</div>
    ${rows.map(o=>`<button class="btn" data-offer="${o.id}" ${focus===o.id?'data-autofocus':''}
      aria-disabled="${!!o.disabled||o.cost>s.character.souls}">
      ${ware(o.id,service,h)}<span>${o.name}<small>${o.detail}</small></span><strong>${o.label}</strong></button>`).join('')}
    ${service==='archive'?`<blockquote>${d.hint}</blockquote><button class="btn" data-atlas>Open world map</button>`:''}
    ${service==='guild'||service==='smith'?`<button class="btn btn--sm" data-records>Old records</button>`:''}
    </div>`;
}
