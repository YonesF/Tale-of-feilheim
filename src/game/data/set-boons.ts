/** T-109. Percentage fields use whole points. Generate the inspect text from the combat values. */
export const POWERS = ['regent','harrier','dawn','saint'] as const;
export type Power = typeof POWERS[number];
export const SIGIL = {w:112, h:80, feet:66, fps:30, frames:24, impact:5, second:12};
export const rites = {
  regent: {name:'Crimson Tithe', effect:'Two crossing cuts ahead, 2 damage each.'},
  harrier: {name:'Tempest Wings', effect:'Restore dash and air dash. Blast nearby foes back for 2 damage.'},
  dawn: {name:'Crown of Dawn', effect:'Raise a pillar of fire ahead for 4 damage.'},
  saint: {name:'Vesper Halo', effect:'Gain a ward up to cap and repel nearby foes for 1 damage.'},
};
export interface Boon {
  name:string;
  hearts?:number;
  speed?:number;
  haste?:number;
  blade?:number;
  opener?:number;
  finisher?:number;
  dash?:number;
  shield?:number;
  magic?:number;
  power?:Power;
}
export const BOONS: Record<string,Boon> = {
  vestry: {name:'Burial Hymn', finisher:1, speed:4},
  wake: {name:'Second Tide', dash:12, shield:35},
  equinox: {name:'Midnight Sun', magic:1, haste:9},
  votive: {name:'Crownless Oath', hearts:1, opener:1, shield:45},
  watch: {name:'First Watch', opener:1},
  reed: {name:'Fleetfoot', speed:5},
  cinder: {name:'Banked Coals', haste:5},
  iron: {name:'Iron Vow', hearts:1},
  thorn: {name:'Barbed Riposte', finisher:1, haste:3},
  veil: {name:'Slipstream', dash:12},
  censer: {name:'Sacred Incense', magic:1},
  vigil: {name:'Bell Keeper', shield:60},
  wolf: {name:'Pack Hunt', opener:1, speed:7},
  raven: {name:'Night Flight', speed:8, dash:10},
  oracle: {name:'Still Winter', magic:1, haste:7},
  ossuary: {name:'Bone Chapel', hearts:2, shield:40},
  briar: {name:'Roseblade', blade:1, haste:8},
  eclipse: {name:'Moonless Step', dash:18, shield:70},
  pyre: {name:'Soul Furnace', magic:2, haste:6},
  bastion: {name:'Last Rampart', hearts:2, finisher:1, shield:70},
  regent: {name:'Blood Oath', blade:1, opener:1, power:'regent'},
  harrier: {name:'Skybound', speed:10, dash:20, power:'harrier'},
  dawn: {name:'Solar Throne', magic:2, haste:10, power:'dawn'},
  saint: {name:'Hallowed Ground', hearts:3, shield:100, power:'saint'},
};
export function describe(b:Boon):string {
  const traits = [
    [b.hearts,' HP'], [b.speed,'% run'], [b.haste,'% haste'], [b.blade,' blade'],
    [b.opener,' first cut'], [b.finisher,' follow-up'], [b.magic,' skill damage'],
    [b.shield,' ms dash guard'],
  ] as const;
  return [...traits.filter(([v])=>v).map(([v,label])=>'+'+v+label), ...(b.dash?['−'+b.dash+'% dash cooldown']:[])].join(' · ');
}
