import { Pixmap, hex, mix, type Color } from '../lib/pixmap.ts';
import { PIECES, type Piece } from '../../src/game/data/armor.ts';
import type { HeroLayerHooks } from './sprites.ts';

// Plain iron, leather and cloth keep their highlights subdued on the first tiers.
// Sixteen pixels wide, with the sight line at row six. Dark gaps keep the
// crown, eye and cheek plates separate at native resolution.
const CRESTS: Record<string, string> = {
  vestry: '..g........g....|..rg...H..gr....|...sm.gGg.ms....|...ogLLLLgo.....|....ommssmgo....|....oggggggo....|....osooHdoo....|....osgmsgo.....|.....osgso......|......ooo.......',
  wake: '.T...........T..|.tg.........gt..|..tm..LLL..mt...|...tmLssLLmt....|....mLsggLmo....|...oggggggggo...|....osooodHo....|.....omLsmo.....|......osLo......|.......oo.......',
  equinox: '.......T........|...G..gtg..G....|...gmgLHLmgmg...|....oLmggmLo....|....omLdgmso....|...ogggHgTggo...|....osooogdo....|....omgdgmo.....|.....otgto......|......ooo.......',
  votive: '..G....H....G...|..bg..gGg..gb...|..oGgbHLHbGgGo..|...oGLLgLLGo....|...obmLHmLbo....|...oGGggggGGo...|....osooHdoo....|....omgLmgo.....|.....obGbo......|......ogo.......',
  watch: '................|......oooo......|.....oLLmso.....|....oLmmsmso....|....ommsmsso....|....osggggggo...|....osooodLoo...|....osmdmsmo....|.....osdsso.....|......oooo......',
  reed: '.......oo.......|.....ooLmo......|....oLmmsmo.....|...ommsmssmo....|..oLmssmggggo...|..osssgooooo....|...osdoooLdo....|...odmmdsso.....|....odsmso......|.....oooo.......',
  cinder: '......g.........|.....gmo........|.....omLo.......|....omgLmo......|....osmgmmo.....|...ogLmggggo....|....osooodgo....|....osmsdmo.....|.....odgso......|......ooo.......',
  iron: '.....oooooo.....|....oLLLmLmo....|....oLmmsmso....|....ommsmmso....|....ogmggmgo....|....ossmmsmo....|....osoodggo....|....omsmsmso....|....ossdsdso....|.....oooooo.....',
  thorn: '...g........g...|...mg......gm...|...omgLLLLgmo...|....oLmgmgmo....|....ommsHmmo....|....osmgsgggo...|....osdooogTo...|....ommsdgso....|.....osmsgo.....|......ooo.......',
  vigil: '.......G........|......gHg.......|.....gHLmg......|....gmLgLmg.....|....gmsmsmg.....|...gHLgGgLHgo...|....osooTToo....|....omgmgmo.....|.....osgso......|......ogo.......',
  veil: '......ooo.......|....ooLLmo......|..oommssmLo.....|.oggsdsssmLo....|...omsmgLgggo...|....osgooooTo...|....odoottto....|....osdsssmo....|.....odmmso.....|......oooo......',
  censer: '.......o........|......ogo.......|.....ogHgo......|....ogLgmgo.....|....ommsmmo.....|....oggogggo....|....osoogHgo....|....osgoogo.....|....odsmsgo.....|....oooooo......',
  oracle: '..L.....T....L..|..mL...Tgt..Lm..|...mL.oHLgomL...|...osLLgmLLso...|....oLmgmLmo....|....osLHLgggo...|....odoogTTo....|....oLsdgso.....|.....omLgmo.....|......oooo......',
  wolf: '...Lo.......L...|...Lmo.ooo.mL...|...omLHLmLLmo...|....oLssLmHmo...|...oLmmssoogLo..|...oLssmLHLmsoo.|....omdoogTooo..|....oLsoosLo....|....omdsdmo.....|.....o.ooo......',
  raven: '....ooo.........|..oLLmmo........|.omsmLLLoo......|..oosmsLLLoo....|..oLsssmggooo...|...osLmgsoTHLo..|....osdsooogmLo.|....oodsmsooomo.|.....osddoo.....|......ooo.......',
  ossuary: '..L.........L...|..mL..oooo.Lm...|..omLLHLHLmmo...|...oLLmLmLLo....|...omLsLmsLmo...|...omsoosoggo...|....osoTosTTo...|....omLsodLo....|....ossLmLmo....|.....oomomo.....',
  eclipse: '.....ggggg......|...gg.....g.....|..g...ooo..g....|.g..oLHLLoo.g...|.g.ommsmLLLo....|.g.odsmmgHggo...|..gomdoooogTo...|...gosdsmmso....|....odsogso.....|.....ooo.o......',
  bastion: '...L....g....L..|...g...gHg...g..|..oLooogLgoooLo.|..omLLLmLmLLLmo.|...oggsmHmsgggo.|....omggggggo...|....osdooTgTo...|....omsmsmsmo...|....ogsmsmsgo...|.....ooooooo....',
  briar: '.L.....g......L.|.mL.g.oHo..g.Lm.|..mLmomsmoLmLm..|.gsgHLmLmgHmso..|..oLmgsmsLggo...|...osmgHgsmgo...|...oosdooTgTo...|....osLmdgmo....|.....osLgso.....|......oogo......',
  pyre: '...g....H...g...|..go...Hg..go...|..og..ggogggo...|..oLggsmmgLo....|...omsLggsmo....|...ogmsHgmggo...|....osoogHTo....|....omgdsgo.....|.....osgso......|......ogo.......',
  dawn: '...H....H....H..|.g.Gg..GgG..gG.g|..G.GH.GTG.HG.G.|..bGmGGgHgGGmGb.|...oGmbGsGbGGo..|...obGGGTGGGbo..|....omdoogTHo...|....obGsdoGo....|.....obGgGo.....|......obGo......',
  regent: '...ggo..........|.ggrrggg..L...L.|grrooooggoL..Lm.|roo.mLoHLmLmLmo.|o..oLmLgmssmLo..|...omsGmGgGGgo..|...osdsoogHgo...|...ommdLgsoo....|....osLmgLo.....|.....oosgo......',
  harrier: 'T...............|.tgT....g..T....|.Lttg..Tg.Lg....|..LmTgtLggLo....|.TtsmLLmGgGoo...|...tLLmGdoTTHo..|..tmmsgoooggLLo.|.tssoodmmsooomo.|....tomsgo......|...t..ooo.......',
  saint: '..G....TH....G..|..G....GG....G..|.GHG..GbTG..GHG.|.bGboGHLHGGoGbo.|..GLmLGbGLmLGG..|..oGbbGHGbbGGo..|...omGoooTgTo...|...oGsGmdGmGo...|....obGmsGbo....|.....oobGo......',
};

// Shoulder-to-waist plates. The lantern hand remains free at the right edge.
const PLATES: Record<string, string> = {
  vestry: '...g..G..g...|..rLLgsgLLr..|..msmoHomsmo.|...rsgmgdr...|...msdGdsm...|....ggsgg....|....smgms....|....bgGgb....',
  wake: '...T.....T...|..tLgsmsLgT..|..sgLmtLmgm..|...smgTgms...|....LmtmL....|....gtgtg....|....tmsmt....|....ggTgg....',
  equinox: '..T...H...T..|..gLmgGgmLg..|..omgtTtgmso.|...gmTHtmg...|...smtTtms...|....gmgmg....|....msTsm....|....gGHGg....',
  votive: '..G...H...G..|.bGLgGHGgLGb.|.omGmbGbmgmo.|..bsGmHmGsb..|...bgLGLgb...|...smbgbms...|....gGmGg....|....bbHbb....',
  watch: '.....ggsgs...|....mLmsmms..|...LmsdgmLso.|...mssgmmsso.|....dgLmmso..|....msmdms...|....ssdsds...|....bbggbb...',
  reed: '.....mmsms...|....mLmsmg...|...Lmsmsgmo..|...msdsgsmo..|....msgmso...|....sgmsdo...|....gmsmso...|....bbggbb...',
  cinder: '.....sgggs...|....LmssmLo..|...gmmsgsmo..|...msmgHgs...|....dmsgmo...|....smsdms...|....dssgso...|....bbggbb...',
  iron: '....ggssgg...|...LLmmLmmL..|..Lmmsmsmmsm.|..gsssmgsssg.|...oommLmo...|....sLLmso...|....dsmsds...|....bbggbb...',
  thorn: '..g..ggsgg.g.|..LLmssgmmLmo|..mgmsgHgssmo|..sssmgsgmsg.|..o.ommgmo.o.|....sLsmms...|....sdmsss...|....ggHggg...',
  vigil: '..GggmLmgGgo.|.gHmGgsGmHgo.|.mggsgHgsgmo.|.doodgmgdoo..|...smgLgmso..|...oGmsmGo...|....smsms....|...GggHggG...',
  veil: '....sgggm....|...Lmmssgs...|..Lmmdsggmo..|..gsdsgsmgo..|...ssgssmm...|....gsLmsd...|....sLgmds...|....gmgggg...',
  censer: '....ogggo....|...gmsLsgo...|..GmsgggmLo..|..gsgmHmsg...|..osmgogmo...|....gsgssm...|....sdgdsd...|....ggHggg...',
  oracle: '..L..oggo..L..|..mLLmLmLLmL..|..sLTgggTLmo..|..oggsHsggo...|...sLgTgLs....|...omsgsmo....|....sLgmms....|...gggHggg....',
  wolf: '..L..LLL..L...|.HLLLmLHLmHmo.|.mLLsLsmLsmLo.|..Lmmsmgsmm...|...msdGdsgo...|....sgmgmo....|....mssgss....|...ssgGggs....',
  raven: '..L...gg......|..mLLLssmLL...|..LsmmGgLmso..|.msoLsgHgso...|.so.smgLso....|...omsLmsd....|....mmsdss....|....ggGggs....',
  ossuary: '.Ho..oggo..L..|.LHLmLsLmLHL..|.msoLGmGLsmmo.|.sommsGsmsoo..|...oLGdGLso...|....mmGmmo....|....sLGLms....|...gmgHgmgo...',
  eclipse: '.....oGG.....|..LmgGsoGg...|.LmgmsmLsgo..|.mGsoogHoso..|.go.omgGmso..|.o..ogssgo...|....msLgss...|...GggGggg...',
  bastion: '.G..osggo..G..|.LLmLgmmgLLLo.|gHmgLgHHgLmGgo|mgsmsgLLgsmmo.|oooGbmggmbGoo.|...osgmmgso...|...oLmssmLo...|...gggHgggg...',
  briar: '.g..g..g..g...|.mLgLLmGgLLo..|gLsLmgsgsLLgo.|sogmggHgmggo..|.ooosGgmGso...|...ogsmgso....|....ssGmss....|...gsgHggg....',
  pyre: '..g...G...g...|.gggsgmgsgg...|gLmGmgggmGmgo.|mGsssgHgsmmgo.|.goosGgGso....|...osmgmso....|....gsssgs....|...sggHggs....',
  dawn: '.G..bGGb...G..|.HGGoGgGGGHG..|GGmGHGbGbGHGGo|bGoGbgTgbGmbo.|.bboGTHtGobo..|..oobGgGbso...|...obmGmbs....|...GGbHbGG....|....sbGbs.....',
  regent: '.L...oggo..L..|.mHLmGrrGLHLo.|GLmLGmGmGLmGgo|mGsmsGgGsmGso.|.osoGrHrGoso..|...omGgGmo....|...osLGmso....|...GGbgbGG....|....drgro.....',
  harrier: 'T..g.oggo.T...|tLgtLgmggTL...|.tmLTsGgLmTgo.|tsmgmoTgLmso..|.tsosgHmso....|.t.omgTgso....|...osLsGms....|....ggHggg....|.....oto......',
  saint: '.G...oGGo...G.|GHGmGGbbGGmGHG|GmGLbGLLGbLGmG|bGmsGmGgGmsmGb|mGGoGgHTgGoGGm|.boobGgGbsoob.|...oGmGmGo....|...GbGHGbG....|....dGGGd.....',
};
// Each hem is cut around the moving knees. Boots use the real foot masks.
const HEMS = [
  '.smsmdmsm|.smdo.dso|.so...so.',
  '.sgmmdgs.|.msd.smo.|.do...d..',
  '.smgmgms.|.sdmgdmo.|.so.g.so.',
  '.sLsmsLm.|.msd.smd.|.so...so.',
  'gsLsgsLmg|.smdgdms.|.go.g.og.',
  'tmmsggmst|.gmd.dmg.|.t....gt.',
  'sLmGmGmLs|.gmsbsmo.|.bo.g.bo.',
  'tLgsgsgLt|.gmsLsmo.|.t..g..t.',
  'LmsLgmLmL|.mmgsdms.|.so.g.oo.',
  'GsLsgsLmG|.gmsgdmg.|.o..G..g.',
  'GmGLsmGmG|.mmbGbmm.|.Go.G.oG.',
  'bGLbGbLGb|GmGbgbGmG|.Go.H.oG.',
  'gLsmsgmsg|.gmdgdmg.|.bo.g.bo.',
  'tmsGmGmst|.smgsgms.|.go.o.og.',
  'LsGmsmGsL|.mGdgdGm.|.Lo.g.oL.',
  'gmsGgGsmg|.GmgggmG.|.so.g.os.',
  'gsmGmGmsg|.gdsgsdg.|.go.H.og.',
  'GmgGrGgmG|.mGgHgGm.|.Lo.g.oL.',
  'tLgGmGgLt|.tGsgsGt.|.go.T.og.',
  'GmGbGbGmG|bGLgHgLGb|.Go.G.oG.',
  'gLmGgGmLg|srs.g.srs|.r..r..r.',
  'tmLTgTLmt|.tgL.Lgt.|..t...t..',
  'GgTgHgTgG|.tmgTgmt.|.g..T..g.',
  'bGLGHGLGb|GmsbGbsmG|bG..g..Gb',
];

// Trailing ornaments are baked into the chest layer for every pose.
const MANTLES: Record<string, string> = {
  vestry:'...g.|..rg.|..rs.|.grs.|.rr..|.sg..|.r...|g....',
  wake:'....T|...tg|..tLg|..gt.|.mt..|.T...|t....',
  equinox:'....T|...gm|..mgt|..tG.|.tg..|..T..|.t...|T....',
  votive:'...GG|..bGL|..Gbg|.ogrm|.rrgb|.rgG.|gb...|G....',
  eclipse: '..G..|.g...|.mG..|.smG.|..omG|.gms.|.ms..|.o...',
  bastion: '..G..|..m..|.mLm.|.gsg.|.smsm|..ogo',
  pyre: '..g..|.og..|.gH..|.gmgo|gLmsg|.ssgo',
  briar: '.L...|.sg..|..Lg.|.gsoL|..mgg|.gso.',
  regent: 'g.....|rg....|.rg...|.rgg..|.orrg.|g.rrgg|.grrrr|.orgrr|..ogrg|.ggrr.|grroo.|ro....',
  harrier: 'T.....|.gT...|.ttg..|T.sLg.|.gtmLg|..tsmL|Tgtssm|.ttsmg|..sgt.|.tgo..|Tt....',
  dawn: '..H...|.Gg...|.bgG..|..gHG.|G.bmgG|.HGbGG|..GmgG|.gbGGb|.Gbbo.|.gG...|.g....',
  saint: '..G...|..H...|.GgG..|.bGb..|GmGmG.|bGmGbo|mGgGLm|oGbGms|.bGbbo|..Go..|..g...',
};

function pal(p: Piece): Record<string, Color> {
  const [d,s,m,L,g] = p.suit.colors.split(' ').map(x => hex(x));
  const [b,G] = p.suit.tier >= 3 ? [hex('99532d'),hex('f9ba58')] : [s,L];
  return { o:hex('0b0912'), H:p.suit.tier === 0 ? L : hex('fff2c9'),
    T:mix(g,hex('ffffff'),.55), t:mix(g,d,.52), r:hex('8e1332'), b,G,d,s,m,L,g };
}

function helm(p: Piece) {
  return CRESTS[p.suit.key].split('|');
}

function plate(p: Piece) {
  return PLATES[p.suit.key].split('|');
}

export function armorLayer(p: Piece): Partial<HeroLayerHooks> {
  const {shape,key,tier} = p.suit;
  const colors = pal(p);
  if (p.slot === 'helmet') return {head:{rows:helm(p).map(row => '..'+row), pal:colors}};
  const mantle = p.slot === 'chestplate' && MANTLES[key];
  return {
    cape: mantle ? (img,x,y,flow) => {
      const trail = mantle.split('|');
      img.ascii(trail,colors,x + (tier === 4 ? 0 : 1),y + (tier === 4 ? 5 : 7) - (flow === 2 ? 1 : 0));
    } : null,
    armor: (img, rows, x, y, part) => {
      if (p.slot === 'chestplate' && part === 'scarf') {
        img.ascii(plate(p),colors,x+3,y+(tier < 2 ? 2 : 1));
      }
      if (p.slot === 'leggings' && (part === 'hem' || part === 'sit')) {
        img.ascii(HEMS[shape].split('|'),colors,x+6,Math.min(20,y));
      }
      if (p.slot === 'boots' && (part === 'boots' || part === 'sit')) {
        const foot = rows.slice(-2);
        for (let i=0;i<foot[0].length;i++) {
          const shin = foot[0][i] === '2';
          if (shin || foot[1][i] === '1') {
            img.set(i,22,shin ? colors.L : colors.s);
            if (foot[1][i] === '1') img.set(i,23,tier >= 3 ? colors.b : colors.d);
            if (shin) {
              img.set(i,21,tier ? colors.g : colors.m);
              if (tier >= 2) img.set(i-1,21,colors.G);
              if (tier === 4) img.set(i-1,20,colors.g);
            }
          }
        }
      }
    },
  };
}

const SABATONS = {
  blade: ['GLLmg','smssg','dsmms','ogmsL','osmmg','osdmLLg','osGGGGG','oddddddd'],
  wind: ['gLLsg','tgmmg','osmsm','gmmso','otmsm','gsdmLg','osmmLLg','odddddd'],
  ember: ['gLgmG','omGms','osmgs','ogLsm','osmgs','ommgLg','sgmmLLg','odddddd'],
  bulwark: ['HGGGG','sLmsL','sGggG','smLms','sGmGG','smmmLLg','smGGGGG','odddddd'],
};

export function armorIcons(): Pixmap {
  const sheet = new Pixmap(16 * PIECES.length, 16);
  PIECES.forEach((p,i) => {
    const g = new Pixmap(16,16), colors = pal(p), k = p.suit.shape;
    if (p.slot === 'helmet') g.ascii(helm(p),colors,0,3);
    if (p.slot === 'chestplate') g.ascii(plate(p),colors,1,3);
    if (p.slot === 'leggings') {
      g.ascii(['GgggHgggG','sLLmLmmms','sLmmssLms','sLms.sLms','sggs.sggs','sLms.sLms','smms.smms','sLLs.sLLs','gggs.gggs'],colors,3,3);
      g.ascii(HEMS[k].split('|'),colors,3,4);
    }
    if (p.slot === 'boots') {
      for(const [x,y] of [[7,3],[2,5]]) g.ascii(SABATONS[p.suit.affinity],colors,x,y);
    }
    g.outline(colors.o);
    if(p.suit.tier === 4) {
      for(const [x,y] of [[2,2],[13,13]]) {
        g.hline(x-1,x+1,y,colors.g);
        g.vline(x,y-1,y+1,colors.g);
        g.set(x,y,colors.H);
      }
    }
    sheet.blit(g,16*i,0);
  });
  return sheet;
}
