import { hex, Pixmap } from '../lib/pixmap.ts';
import { COMPASS } from '../../src/game/systems/compass.ts';

// One row per landmark. The well and hall use narrow silhouettes as they stand close together.
const glyphs: Record<typeof COMPASS[number], string> = {
  'HOLLOW HART': 'S.G...G.S/S.S...S.S/.SS...SS./..SGGGS../.bHSSSHb./..roror../...SSS.../...bHb.../....s....',
  'WIDOW OF RIME': '....T..../..B.T.B../B..BBB..B/tBtHHHtBt/.tBTTTBt./..BHHHB../.B..B..B./...BtB.../....t....',
  'BRIAR MAW': 'r...o...r/.rrooorr./.rH.H.Hr./rH..o..Hr/ro.oHo.or/rH..o..Hr/.rH.H.Hr./.rrooorr./r...o...r',
  'EYELESS SUN': 'G...H...G/.G.GGG.G./..GrorG../.GoH.HoG./HGrH.HrGH/.GoH.HoG./..GrorG../.G.GGG.G./G...H...G',
  'Sunken Shore': '....G..../....S..../...sSs.../..sSSSs../..sST.s../..sSSs.../B.sSSs.BB/BBBsBBBBB/bBBBbBBbb',
  Gallowmarch: 'bbbbbbbb./bb....b../b.b...s../b.....s../b....HHH./b.....r../b....rrr./b.....r../bbb......',
  'Glass Nave': '....G..../..GgGgG../.GrTBoTrG/.gTrGrBog/.grBGBTrg/.gTGoGrBg/.gBorTGog/.gTrBoBTg/ggggggggg',
  'Pale Orchard': '...HrH.../.HrHHHrH./rHHrHrHHr/.HrHbHrH./...rbr.../....b..../....b..../...bbb.../.rb...br.',
  'Last Dark': '.o..G..o./..oGGGo../.oGbbbGo./oGbbbbbGo/GGbbbbbGG/oGbbbbbGo/.oGbbbGo./..oGGGo../.o..G..o.',
  'DROWNED BRIDE': 'T.T.T.T../.TTTTT.T./..HHH...T/.tT.T.t../.tHHHHt../..tHt..../.BtTtB.../BBtTtBB../BBBBBBB..',
  'GALLOWS KING': '.s.s.s.../.ggggg.b./bgogog.b./bbgggbbbb/.b.H.H.../..HHHHH../...HHH.../.r.HHH.r./.rr...rr.',
  'CHOIR OF GLASS': '..rGBGr../.BT.g.TB./.GrgHgrG./.r.HbH.r./.tgHbHgt./..gHHHg../.tHtttHt./ttbHtHbtt/ttttttttt',
  'MARROW QUEEN': 'r.H...H.r/.HrH.HrH./...HHH.../..HrHrH../...HHH.../H.H.r.H.H/.HHrrrHH./H.H.r.H.H/H.......H',
  'DEVOURED GOD': 'H..oGo..H/HH.GGG.HH/.HHbbbHH./.GbbHbbG./oGbbbbbGo/.GbbHbbG./..bbbbb../.bbGHGbb./bb.GHG.bb',
  Star: '....g..../....G..../...gGg.../..gGHGg../ggGHHHGgg/..gGHGg../...gGg.../....G..../....g....',
  Awakening: '....H..../..g.G.g../...gGg.../.GGGHGGG./...gGg.../..g.G.g../.g..g..g./..ggggg../.bbbbbbs.',
  Crypt: '....s..../...sHs.../....s..../..sSSSs../.sSSSSSb./.sSSbSSb./.sSSbSSb./.sSbbbSb./sSSSSSSSb',
  Well: '........./....G..../...Grg.../..Grrrg../..b.g.b../..b...b../..SSSSs../..sBBSb../..bsssb..',
  Hall: '....g..../....G..../...gGg.../..ggGgg../..SSSSs../..s.G.s../..s...s../..s...s../..ggggg..',
  Library: '........./.gg...gg./.GgGGGgG./.HGGgGGG./.HGGgGGG./.HGGgGGG./.ggGgGgg./.bbbgbbb./....b....',
  Guild: '.g.....g./.GGgggGG./.grrGrrg./.grGGGrg./.grrGrrg./.grrrrgg./..grrg.../...ggg.../....g....',
  Smith: '........./.....GGG./.SSSSSSs./..SSSSSb./...ssss../....sS.../...sSSs../..sSSSSs./..bbbbbb.',
  Road: '....b..../.GGGGGG../.ggggggG./.bbbbbb../....b..../..gggggg./.ggggggg./....b..../....b....',
  Bonfire: '.....r.../....ro.../..r.or.../..roo.rr./.roGGoor./.roGHGor./..oGHGo../.bgrogbb./.bbb.bbb.',
  'East Road': '.G.....G./.g.....g./.SSSSSSs./.sSSSSSb./.sS...Sb./.sS...Sb./.sS...Sb./.sS...Sb./.bb...bb.',
  Gate: '....G..../...ggg.../..ggggg../.SSSSSSs./.sS...Sb./.sS...Sb./.sS...Sb./.sS...Sb./.bb...bb.',
  Ashwood: '..s..s.../s.s.ss.s./.s.ss.s../..sss..s./s..ss.s../.ssssS.../...sS..../...ss..../..ssss...',
  Frostfell: '.....H.../....HH.../....HHB../..H.HBBB./.HHHHBBB./.HBBHBBb./BBBBBBbbB/BBbbBbbbB/bbbbbbbbb',
  'Barrow Moor': '........./..ssss.../.SSSSSSs./.ssssssb./..S...s../..s.T.s../..s.t.s../..b...b../.ssbbbss.',
  Bonefields: '........./..GGGGG../.GHHHHHG./.GHGGGHG./.G..G..G./.G..G..G./..GG.GG../..gGgGg../...ggg...',
  'Cinder Wastes': '...r.or../..o.o..../...rrr.../...GGG.../..brorb../..srorb../.srborbb./.sbbbrbb./ssbbbrbbb',
  Thornwood: '....T..../...Ttt.../..ttttt../...ttt.../..ttttt../.ttttttt./..ttttt../.ttttttt./....b....',
  'Hollow Crown': '........./....g..../.s..g..s./.s.ggg.s./.sgg.ggs./.ss...sb./.sSsgssb./.sggggsb./.bbbbbbb.',
  Crossing: '........./........./.g.....g./.g.GGG.g./GGGGGGGGG/ggg...ggg/sg.....gs/BB..BBB../..BBB..BB',
  Gardens: '....G..../..G.G.G../..GGGGG../.GGGHGGG./..GGGGG../....t..../..t.t.t../...ttt.../....t....',
  Kingdom: '....G..../.G..g..G./.g.GGG.g./gggGGGggg/.sgggggs./.sGsgsGs./.ssg.gss./.ss...ss./.bb...bb.',
  Approach: '......G../.....ggg./......g../.....ggg./.....bbb./...ggggg./...bbbbb./.ggggggg./.bbbbbbb.',
  'Sunlit Court': '....G..../.G..g..G./.Gg.G.gG./.GGgGgGG./.gGGHGGg./..GGGGG../..grGrg../..GGGGG../..bbbbb..',
  Player: '....H..../...HTH.../..HTTTT../.HTTTTtt./HTTTHHttt/.tTTHttt./..ttttt../...btb.../....b....',
};

export function compassArt(): Pixmap {
  const sheet = new Pixmap(9, 9 * COMPASS.length);
  const pal = { H: hex('fff6cb'), G: hex('ffcf79'), g: hex('c18042'), b: hex('72413b'),
    s: hex('887989'), S: hex('dbbc9b'), B: hex('70adce'), T: hex('80ffed'), t: hex('2bafaa'),
    r: hex('c13d36'), o: hex('ff792a') };
  COMPASS.forEach((name, i) => sheet.ascii(glyphs[name].split('/'), pal, 0, i * 9));
  return sheet;
}
