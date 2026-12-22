import { deepFreeze } from './freeze.ts';
import { BOUTS } from './colosseum.ts';

// Left half of each carved likeness, from outside edge to centre. The last pixel is the axis.
// s shadow, m midtone, h highlight, w bone, g brass, e fire, x hollow.
type Arms = 'blade' | 'axe' | 'spear' | 'hook' | 'mace' | 'scythe' | 'bow' | 'bell';
function mount(name: string, lore: string, arms: Arms, light: string, metal: string, rows: string) {
  return { name, lore, arms, light, metal, rows: rows.split(' ') };
}

const pieces = {
  'ghoul-warden': mount('The cellar jaw', 'A bent key still rattles between the teeth.', 'hook', '#acff67','#82906e',
    '......mmhh ....mhhwhm ...mhmmhmh h.smmssmmm mhsmxxxxsm .mhmxeexsm .smsxxxsxx ..smhmmhxx ...mhxwhwm ...swxxxxx ...smwxwxw ....shhhhm .....sssss'),
  hart: mount('Winter antlers', 'A little snow gathers here, even in summer.', 'bow','#9dffdd','#ae9272',
    '.w...h.... .h..wh.... wmh.hm.... .hmhm..w.. ..hh...h.. .w.hhmhm.. ..hhhm.mhm ....hmhwwh .mhhmmmhwm ..msxexshh ...smxmmwh .....shmmh ......mhwh .......mmx .......shh'),
  'stalker-warden': mount('The blindfold', 'Its silken lining is stitched with names.', 'blade','#a0e9ff','#647299',
    '.........g ........gh ......ghhm .....ghmsm ....ghmsmm ...ghmssxx ...hmxxxxx ..shsxeexx ..mhsxxxxx ..hmsxmhhh .shmsgmmmm .hsmssgmsm .mss..sgms sss....ssg'),
  'lantern-warden': mount('The ninth wick', 'The oil ran dry nine reigns ago.', 'bell','#ffcf62','#d78948',
    '........gg .......gxx ......sgxg ......sgxx .......mgh .....mhhww ...gghhmmg ..gmmmmsss ....gxexge ....gxexgw ....gxexge ....gxsxgm ...gghhhgg .....smmmg ........sg'),
  moorking: mount('The peat crown', 'Bog lights follow it out of the mire.', 'spear','#85ffb7','#819885',
    '...g.....e ...gg..g.g ...ghg.ggg ....ghegmg ....mgghhh ...shmmssm ....hmxxxs ....msxeex ...mhmxxsm ...msmhmxx ..ms.shmhm ..ss.smmsx .s...smhsm .....sm.ms ....s....m'),
  'flayer-warden': mount('The return cleaver', 'The edge is worn on both sides.', 'axe','#ff6950','#945460',
    '.......mhh .....mhmmh ....hmmsmm ...smmsssm ...hmxxxsm ...smxeexm ...smsxxsm ...smhhmhh ...smghhgm ....mgxxgx ....sgxxgx .....smghm .......ssm'),
  rime: mount('The ice veil', 'A frost flower blooms inside the glass.', 'spear','#b8f9ff','#669dd3',
    '...w.....w ....h...hw .w..hm.whh ..h.hwhhmh ...hmwhmhm ....hmhmhm ...hsmxxxh ...hmseexh ..shhmmhmh ..hmshwwmh .shm.swwhh .hm..smwhx hm....smhw m......ssm'),
  guardian: mount('The broken oath', 'The old sword still points towards the shrine.', 'blade','#ffb359','#9396ab',
    'h........g wh......gh .hh..mhhgg ..whhhwhgg ...mhmmmgm ...gmgggyg ...mmxxxsg ...hmxeexg ...hmssmsg ...mhmxmxg ...smhxmxg ....smhmgg ......shmg'),
  colossus: mount('The first rib', 'The marrow has hardened to iron.', 'mace','#ff9258','#b19d81',
    '.....hhwww h..mhwmmwh wh.hwhhhmm .whhmmhhwm .mmwhssmmm ..mhxxxxsh ..whxeesxm .hmhsxxxmh .hmwhmmhxx ..ssmmwmmx ...whwwhww ...whxwhxw ....m.mm.m ....smhhhh'),
  maw: mount('The hungry bloom', 'The petals close when the lamps go out.', 'scythe','#ff5974','#83964d',
    '.....h..mh .h...mh.hx ..hm.hmhew ...hhmwhxx .mhmmwhxxx ..mhwhxxex hhmhwxxxew .smhwxxxee ...mhwxxxx ..mhmmwhxx .ms.smhhwh ....hm.mhm ...hm..m.h'),
  wyrm: mount('Ashen horns', 'Black glass melts in the seams of the bone.', 'spear','#ff773e','#ae4d39',
    'g........h hg...m..gh .hm..hgmhh ..ghmhmghm h..hggmhhm .mhmmggmmm ..smmxxexm .mghhmxxhm ...sghhmhh ..ghsmhmxx .....smhhm .....whxwh ......mxxs .......hmh'),
  maera: mount('The last bell', 'Inside the bell a drop of rain hangs still.', 'bell','#69f8ea','#489694',
    '.........g ....g...ge ...ghg.ggg ....ggghhh ...shmmhgh ...mhmwhhh ..shmwhwww ..hmhsxxsh ..hmhwhewh .shmsmwhhh .hmmgmshhx hmms.gsmhw m.s..sggmg'),
  seraph: mount('The dark corona', 'No shadow falls beneath it.', 'spear','#fff39a','#dba346',
    '.........w ....h....h .w...g..gg ..h..whghw ...hghhmmm ...gwhgxxx ..gwhgxhhx whhhmgxheh ..gwhgxhhx ...gwhgxxx ...hghhmmm ..h..whghw .w...g..gg ....h....h .........w'),
  bride: mount('The drowned bouquet', 'A ribbon of kelp binds the stems.', 'hook','#84dcff','#8098ac',
    '......mwhh ....hwhmww ...hwehweh ..whhwwhwh ..hhsmwwwh .hmhwhhmmm .hmhmsxxsh .hshhxeexm hmshswhmhw hm.hmshwhx ms.mhssmhw s..h.ssgmm ...s..s.sg'),
  gallows: mount('The hangman’s knot', 'A loop of rope has worn a groove into the crown.', 'axe','#f89853','#91654c',
    '..g.....gg ..gh..g.mg ...ggmghhg ...sghhggg ....mhhmmm ....mhxxxs ...hmseexx ...smmssmm ....hmhmxx ....shwhww ...gghmmhm ...mggghgg ....shgggg ......smmg'),
  sorenna: mount('The stopped crescent', 'The two halves cast the same reflection.', 'scythe','#f8caff','#9883be',
    'w........g hh.....mgh .ww..ghwgh .hhhghhmhh ..wwhmmmmg .wwhmwhwhm ..hhmwwwwh ...hmssxsh ..whmhwwhh ..hsmshwwm .hs..mshwh ....g..smh ....e....g'),
  choir: mount('The crystal voice', 'Five notes, each cut from a single pane.', 'spear','#9cf5ff','#717ec9',
    '.........w .....w..wh ..w.wh..hw ..h.hwh.wh .whmmhhwhh .hwhwhhmhm .mmhmmwhww ..hxxshxxs ..mexsmxee ..hwhhhhmh ...hmmwhxh ...s.hshxh .....s.mxm ........h.'),
  marrow: mount('The orchard diadem', 'The tiny seeds in the setting are teeth.', 'mace','#ff90ba','#be7683',
    '...e....we .w.h..whgh .hhghhhggw ..hgggeghg ...whhhhgw ...mwhhwhh ..mhxxxswh ..hhxeexmh .hmhwhmmwh .wh.hwmhhx .mm.smwmmm .eg...hhwh .g....swmh'),
  god: mount('The hollow idol', 'Even the gold has bite marks.', 'hook','#db8cff','#846190',
    '...h....mm .hh..mhghg hm..mhhgem hm.hhmmmhh .hghmxexxm ..ghhxxmhh .hmmhwxwxx hmmhwwxxxx .shmhxxxee ..smswxxxx .mmmhmxwxx .s.mmhhwhh ...smmsmmg ..s..ss.ss'),
  cricket: mount('The sounding spur', 'The smallest joint rings like a tuning fork.', 'spear','#c4ff79','#859951',
    '..h....... ...h...... ....h...mg .....hmhhm ..hh.mhmhm .hmhmmghhm .heehmsmmh .heehmhmhm ..hhsmshmh ....hmhmxx ...hsmxwhw ...mswxxxx ....h.mhhh'),
  spider: mount('The silk hooks', 'The last strand is pulled taut between them.', 'hook','#ff5678','#865272',
    '....mhmmhh ..hhmhmhhm .hsmeemmee .mhmxxsmmx ..hxxxxsmx .hhxeexmxe .smxxxxhmx ...mmhmmhm .mhmmghmhm .hm..hmxwh .m...whxxx ..m..swxxm ......hw.. .......h..'),
  maggot: mount('The wax mitre', 'Something has eaten the seal from within.', 'bell','#d7f777','#bdb582',
    '.........g ........gg .......ghw ......ghwh .....ghhgh ....ghwgeg ...ggggghg ...hmwhhhw ..mwwmxxsh ..hmhmxexm ..mwhhmmhw ...hmshwxx ...mwhswxx .....hwhhm'),
  fly: mount('The green lenses', 'Through them, a single flame becomes a hundred.', 'mace','#ccff4e','#488882',
    '......h..m .......hhm ...mmmmshg ..heehhmmm .heheehehm .heeeheheh .hheheeehm ..heheehmm ...hmmhshg .....msmhm ....hs.smh ...mm...mh ...s.....h'),
  centipede: mount('The first pincer', 'A thousand little cuts mark its inner edge.', 'scythe','#ff884d','#b55243',
    '...h...... ....h....g ..h..h.mgh ...h.hmghg ..hmhmghhm .hm.hmgmhm ..hhmxexsm hhmmsxxxgh ..smghghhm .hmhmhmmmh .h..hmhsxx hm..whxxmm ....whm... .....wh... ......wh..'),
  aldric: mount('The sundered crown', 'The last jewel holds the light of Aurelheim.', 'blade','#ff634e','#ba8050',
    '.........w ...g..w.gh ...wh.g.hg h..hg.ghgh .g.hgghehh .hgghghghh ..gwwwhgww ...ghhgghg ...hmxxxsg ...hmxeexg ...ghmssmg ...sghmmhg ....hmhmhg ....smghhg ......shgg'),
} as const;
export const TROPHIES = deepFreeze(BOUTS.map(b => pieces[b.kind as keyof typeof pieces]));
