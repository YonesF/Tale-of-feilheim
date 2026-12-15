import type { AreaDef, AreaId, EntityDef } from './types.ts';

export const HAVENS = ['hartgate','lastbell','meridian','vigil'] as const;
export type Haven = typeof HAVENS[number];
export function isHaven(id: string): id is Haven {
  return HAVENS.some(h=>h===id);
}
export const services = ['guild','smith','market','archive'] as const;
export type Service = typeof services[number];
export type RoomId = `${Haven}.${Service}`;
export interface Counter {home:Haven;service:Service}
export const roomId = (home:Haven,service:Service):RoomId => `${home}.${service}`;
export const sites = [10,22,33,44] as const;
export const px = (col:number) => col*16+8;

interface District {
  name:string;
  subtitle:string;
  back:[AreaId,string,string];
  onward:[AreaId,string];
  signs:string[];
  people:string[];
  story:string;
  hint:string;
}
export const districts:Record<Haven,District> = {
  hartgate:{
    name:'Hartgate', subtitle:'The last hearth above the Crypt',
    back:['kingdom','crypt','Feilheim'], onward:['crypt','Hollow Crypt'],
    signs:['White Hart Lodge','The Cinder Anvil','Pine Market','Archive of Ash'],
    people:['Hilda','Brand','Orri','Sister Una'],
    story:'The Order hung its first lantern between the antlers of a white hart. Even now, someone climbs the lodge roof each dusk to trim the wick.',
    hint:'Beyond the trial steps, follow the lower passage beneath the last sanctuary. One wall there is hollow. Strike it.',
  },
  lastbell:{
    name:'Lastbell Wharf', subtitle:'A harbour for the drowned',
    back:['crypt','portal','Hollow Crypt'], onward:['vesper','Vesperfen'],
    signs:['The Sunken Belfry','Tide Kiln','Ferry Exchange','Reed Lantern'],
    people:['Mara','Holt','Iva','Brother Fen'],
    story:'Maera cut the bell free before the chapel sank. The ferrymen built this wharf under it. They take no fare from the dead.',
    hint:'Look above the ferry road for the tithe and above the singers for the loft. Jump gold reeds and leave the shadow of a rising pillar.',
  },
  meridian:{
    name:'Meridian Reach', subtitle:'Where the starwrights keep watch',
    back:['vesper','memory','Vesperfen'], onward:['stjernheim','Stjernheim'],
    signs:['Orrery Lodge','Sun Crucible','Comet Bazaar','Moon Dial'],
    people:['Astrid','Keld','Sol','Eir'],
    story:'The wardens stopped the sky at noon. These brass rings are the last things in the kingdom that still tell the time.',
    hint:'Ride a star well with a tap of jump. Three wardens hold the lenses in the Isles, Archive and Deeps. Each wing has a gate home.',
  },
  vigil:{
    name:'The Gilded Vigil', subtitle:'On the threshold of memory',
    back:['stjernheim','memory','Stjernheim'], onward:['aurelheim','Aurelheim'],
    signs:['The Last Ledger','Pilgrim’s Anvil','Last Provisions','The Winged Glass'],
    people:['Hilda','Brand','Orri','The Witness'],
    story:'One grain of sand hangs between two kingdoms. Beyond the glass, the Order is still whole. You remember how that day ends.',
    hint:'The golden arch opens into a memory. Settle outstanding contracts here. There is no market beyond this gate.',
  },
};

export function haven(id:Haven):AreaDef {
  const d=districts[id], cols=54, y=192;
  const [area,spawn,back]=d.back;
  const entities:EntityDef[]=[
    {kind:'door',x:px(2),y,verb:'Return to '+back,to:{area,spawn}},
    {kind:'door',x:px(51),y,verb:'Enter '+d.onward[1],to:{area:d.onward[0],spawn:'entry'}},
  ];
  services.forEach((service,i)=>{
    entities.push({kind:'door',x:px(sites[i]),y,id:service,name:d.signs[i],
      verb:'Enter '+['lodge','smithy','market','archive'][i],to:{area:roomId(id,service),spawn:'entry'}});
  });
  return {id,cols,rows:15,tiles:Array.from({length:15},(_,r)=>'B'+(r<12?'.':'#').repeat(cols-2)+'B'),
    theme:'kingdom',outdoor:true,name:d.name,subtitle:d.subtitle,entities,
    spawns:{entry:px(6),return:px(48),...Object.fromEntries(services.map((s,i)=>[s,px(sites[i])]))},landmarks:entities.map(e=>({label:e.name??e.verb!,x:e.x}))};
}
/** One short, unobstructed walk back to the arch. The keeper is already in reach on arrival. */
export function makeRoom(home:Haven,service:Service):AreaDef {
  const i=services.indexOf(service), d=districts[home];
  const actors=['guildmaster','smith','elder','archivist'];
  return {
    id:roomId(home,service), counter:{home,service},
    name:d.signs[i], subtitle:d.name, cols:26, rows:15, outdoor:false, theme:'interior',
    tiles:Array.from({length:15},(_,r)=>'B'+(r<12?'.':'F').repeat(24)+'B'),
    spawns:{entry:196},
    entities:[
      {kind:'door',x:120,y:192,verb:'Leave',name:d.name,to:{area:home,spawn:service}},
      {kind:'npc',x:216,y:192,id:service,name:d.people[i],verb:['Quests','Forge','Trade','Read'][i],sprite:'npc.'+actors[i]},
    ],
  };
}

export const rooms=Object.fromEntries(HAVENS.flatMap(h=>services.map(s=>[roomId(h,s),makeRoom(h,s)]))) as Record<RoomId,AreaDef>;
export const havens = { hartgate:haven('hartgate'),lastbell:haven('lastbell'),meridian:haven('meridian'),vigil:haven('vigil') };
