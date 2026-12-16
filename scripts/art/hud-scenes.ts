import { Pixmap, hex, mix, rng } from '../lib/pixmap.ts';
import { HUD_SCENES, type HudScene } from '../../src/game/data/hud-scenes.ts';
import { realmSky } from './realm-hud.ts';

// The rightmost 46 pixels carry the landmark, leaving the name room to breathe.
const ink = hex('090916'), gold = hex('ffc56b'), pearl = hex('ffedb1');
const plum = hex('362039'), jade = hex('63e5ca'), blue = hex('99dfff');

function panorama(scene: HudScene): Pixmap {
  if (scene === 'The Awakening Grounds') return realmSky();
  const p = new Pixmap(94, 27);
  const r = rng(175 + HUD_SCENES.indexOf(scene));
  const roll = (n: number) => Math.floor(r() * n);
  function sky(zenith: string, horizon: string, moon = 0, color = pearl) {
    const top = hex(zenith), light = hex(horizon);
    for (let y = 0; y < 27; y++) for (let x = 0; x < 94; x++) {
      const v = Math.min(1, (y + roll(3)) / 21);
      const glow = Math.max(0, 1 - Math.hypot(x - (moon || 70), y - 12) / 32);
      p.set(x,y,mix(top,light,Math.floor((v * .62 + glow * .38) * 12) / 12));
    }
    for (let i = 0; i < 29; i++) p.set(14 + roll(80), roll(17), mix(light, color, .65));
    if (moon) {
      p.disc(moon, 9, 7, mix(light, color, .3));
      p.disc(moon, 9, 6, color);
      p.disc(moon, 8, 5, mix(color, hex('ffffff'), .35));
    }
    for (let i = 0; i < 13; i++) {
      const x = roll(90);
      p.hline(x,x+roll(12),4+roll(12),mix(top,light,.53));
    }
    for (let x = 0; x < 94; x++) {
      p.vline(x,Math.round(17 + 3*Math.sin(x*.21)) + roll(2),26,mix(ink,light,.43));
      p.vline(x,21 + roll(3),26,ink);
    }
  }
  function tower(x: number, tip: number, w: number, lit = gold) {
    const y = tip + w * 2 + 2;
    p.vline(x,tip,24,ink);
    for (let i = 0; i <= w; i++) p.rect(x-i,tip+2+i*2,2*i+1,24,ink);
    p.hline(x-w-1,x+w+1,y,ink);
    p.vline(x-w,y+1,24,mix(ink,lit,.22));
    for (let i = y+2; i < 22; i += 4) p.vline(x,i,i+1,lit);
  }
  function pine(x: number, y: number, frost = false) {
    p.vline(x,y,26,ink);
    for (let j = 2; j < 26-y; j++) {
      const w = Math.floor(j*.22 + j%4*.45);
      p.hline(x-w,x+w,y+j,ink);
      if (frost && j%4===3) p.hline(x-w,x-1,y+j,blue);
    }
  }
  function arch(x: number, y: number, stone: number) {
    for (const d of [-1,1]) {
      p.rect(x+(d < 0 ? -9 : 6),y+6,4,22,ink);
      p.vline(x+d*6,y+6,24,stone);
      for (let i=0;i<7;i++) p.rect(x+d*i-1,y+Math.floor(i*.75),3,4,ink);
      p.line(x,y+3,x+d*6,y+7,stone);
      p.rect(x+d*7-2,y+8,5,2,stone);
    }
  }
  function flame(x: number, y: number, c = gold) {
    for (let j = 0; j < 8; j++) {
      const w = Math.floor(j/3);
      const a = x + Math.round(1.4*Math.sin(j*.65));
      p.hline(a-w,a+w,y-8+j,mix(hex('e34a23'),c,j/8));
    }
    p.vline(x,y-4,y-1,pearl);
    p.hline(x-4,x+3,y,ink);
  }
  function grove(bloom: number, thorns = false) {
    for (const x of [44,53,80,89]) {
      const y = 5 + roll(7);
      p.line(x,24,x-2,y,ink);
      p.line(x+1,24,x-1,y,ink);
      for (let j = 0; j < 9; j++) {
        const u = x+roll(17)-9, v = y+roll(8)-4;
        p.line(x-1,y+8,u,v,ink);
        if (thorns) p.line(u,v+1,u-2,v-3,ink);
        else {
          p.disc(u,v,3,mix(ink,bloom,.55));
          p.hline(u-1,u+1,v-3,bloom);
          p.set(u+3,v-2,bloom);
        }
      }
    }
  }
  function water(c: number) {
    p.rect(0,19,94,8,ink);
    for (let i=0;i<54;i++) {
      const x=24+roll(70);
      p.hline(x,x+roll(6),19+roll(8),mix(ink,c,r()*.65));
    }
  }
  switch (scene) {
    case 'Feilheim':
    case 'The Silent Kingdom':
    case 'The Hollow Crown': {
      const city = scene === 'Feilheim', fallen = scene === 'The Hollow Crown';
      sky(city ? '231834' : fallen ? '191334' : '573553', city ? 'f17345' : fallen ? 'a16699' : 'ffcf74', 64);
      for (let i=30;i<94;i+=6) tower(i,12+roll(6),2);
      tower(75,2,4); tower(83,6,3); tower(71,8,2);
      if (fallen) {
        p.rect(53,14,6,12,ink); p.rect(55,10,4,5,ink);
        arch(81,9,plum); p.line(52,10,58,8,gold);
      } else if (city) {
        p.line(76,1,83,2,hex('d64d38')); pine(90,7); pine(45,11);
      } else tower(56,3,4);
      break;
    }
    case 'The Forgotten Road':
    case 'The Wildlands':
    case 'The Feilheim Reach': {
      sky('271938','d67774',64);
      p.disc(66,7,5,hex('965075'));
      tower(80,1,3); tower(86,6,2); tower(75,9,2);
      for (let x=47;x<82;x+=9) {
        p.rect(x,17,2,8,ink); p.hline(x,x+9,16,ink);
        p.set(x,15,gold);
      }
      if (scene === 'The Feilheim Reach') grove(hex('d65c3e'));
      else if (scene === 'The Wildlands') { pine(57,3); pine(48,8); pine(88,7); }
      else { p.rect(70,11,2,14,ink); p.rect(66,14,10,2,ink); pine(50,6); }
      break;
    }
    case 'The Bonfire':
      sky('231228','ff6520'); pine(51,4); pine(87,1); pine(81,9);
      flame(68,19); flame(73,21); flame(70,14);
      for(let i=0;i<16;i++) p.set(60+roll(20),roll(15),gold);
      p.line(62,22,77,19,ink); p.line(63,19,76,22,ink);
      break;
    case 'The Ashwood':
    case 'The Thornwood':
      if (scene === 'The Ashwood') sky('182236','9fa3bb',65,blue);
      else sky('200f44','d346a6',69,hex('ffb7ec'));
      grove(ink,true);
      if (scene === 'The Thornwood') for(let i=0;i<13;i++) p.set(45+roll(45),12+roll(11),hex('ff88c1'));
      break;
    case 'Frostfell':
      sky('102249','50c6cc',61,blue);
      for(const x of [48,86,73]) {
        const y = x===73 ? 3 : 8;
        for(let i=0;i<20;i++) {
          p.hline(x-i,x+i,y+i,hex('273654'));
          p.hline(x-i,x-Math.floor(i*.48),y+i,i<6 ? pearl : hex('719bc0'));
        }
      }
      pine(83,10,true); pine(89,4,true); pine(50,12,true);
      break;
    case 'The Barrow Moor':
      sky('142636','7caa8c',63,jade);
      for(const x of [49,56,69,78,85]) {
        const y=9+roll(8);
        p.rect(x,y,4,16,ink); p.vline(x,y,21,hex('587779'));
      }
      p.rect(68,8,15,3,ink); flame(75,21,jade);
      break;
    case 'The Bonefields':
      sky('261c34','cf8563',58);
      p.disc(74,15,9,hex('d0ad88'));p.rect(69,18,10,6,hex('d0ad88'));
      for(const x of [70,78]) p.disc(x,15,2,ink);
      p.vline(74,17,19,ink);
      for(let x=70;x<=78;x+=2)p.vline(x,22,24,ink);
      for(const x of [50,57,86])p.line(x,22,x+4,13,pearl);
      break;
    case 'The Cinder Wastes':
      sky('2c122b','fa4818');
      for(let i=0;i<18;i++)p.hline(68-i,76+i,7+i,ink);
      for(const x of [57,68,79,87])p.line(72,7,x,20,hex('ef4421'));
      p.hline(68,76,7,pearl);
      for(let i=0;i<22;i++)p.set(58+roll(24),roll(8),gold);
      break;
    case 'Vesperfen':
    case 'The Choir Loft':
    case 'The Last Ferry':
      sky('23183e','3dafa5',60,jade);
      tower(81,2,3,jade); tower(86,9,2,jade); water(jade);
      if (scene === 'The Last Ferry') {
        p.hline(59,78,20,gold); p.rect(61,21,15,2,plum);
        p.vline(70,7,20,ink); p.hline(69,76,8,ink); p.vline(75,9,12,gold);
      } else if (scene === 'The Choir Loft') arch(68,1,jade);
      else for (const x of [49,52,73,90]) p.line(x,25,x-3,14,ink);
      break;
    case 'The Skyquay':
    case 'The Falling Field':
    case 'The Orrery Court':
    case 'The Drifting Isles':
    case 'The Silent Archive':
    case 'The Open Roof':
    case 'The Glass Deeps':
    case 'The Zenith Dome': {
      const glass = scene === 'The Glass Deeps', inside = scene === 'The Silent Archive';
      sky(glass ? '0b1030' : '15103f', glass ? '2f9fc4' : inside ? '8b5a9e' : 'e58bb0', glass || inside ? 0 : 70, hex('fff4d0'));
      if (glass) for (const [x,y,h] of [[50,10,15],[58,15,10],[66,7,18],[76,12,13],[84,5,20],[90,13,12]]) {
        for (let i = 0; i < h; i++) p.hline(x-Math.min(3,i>>1),x+Math.min(3,i>>1),y+i,mix(hex('163a66'),blue,.15+.5*(1-i/h)));
        p.vline(x,y,y+h-4,pearl);
      } else if (inside) for (const x of [44,58,72,86]) {
        p.rect(x,2,10,24,ink);
        for (let y = 4; y < 22; y += 6) { for (let i = 1; i < 9; i += 2) p.rect(x+i,y+roll(2),1,4,[gold,hex('c86aa0'),blue][roll(3)]); p.hline(x,x+9,y+5,hex('6c4a8a')); }
      } else if (scene === 'The Drifting Isles' || scene === 'The Falling Field') {
        for (const [x,y,w] of [[50,15,7],[66,9,8],[84,14,8]]) {
          for (let i = 0; i < 7; i++) p.hline(x-w+i,x+w-i,y+i,ink);
          p.hline(x-w,x+w,y,hex('9fe0d0'));
        }
        if (scene === 'The Falling Field') for (const [x,y] of [[58,3],[78,2],[90,6]]) { p.line(x,y,x-7,y+8,gold); p.rect(x-8,y+8,2,2,pearl); }
        else tower(66,1,2);
      } else if (scene === 'The Zenith Dome' || scene === 'The Orrery Court') {
        for (let i = 0; i <= 30; i++) { const a = Math.PI*i/30; p.rect(Math.round(70+Math.cos(a)*19),Math.round(23-Math.sin(a)*19),2,2,ink); p.set(Math.round(70+Math.cos(a)*16),Math.round(23-Math.sin(a)*16),gold); }
        p.disc(70,14,3,gold); p.set(70,14,pearl);
        if (scene === 'The Orrery Court') for (const [x,y] of [[58,11],[82,9],[76,20]]) { p.disc(x,y,2,blue); p.set(x-1,y-1,pearl); }
        else p.vline(70,2,24,ink);
      } else { tower(82,3,3); tower(56,9,2); if (scene === 'The Skyquay') p.rect(40,20,30,2,ink); else arch(70,4,gold); }
      break;
    }
    case 'The Sunken Shore':
      sky('071a26', '2c7d80', 62, hex('b8fff0')); water(jade);
      for (const [x, y, w] of [[78, 4, 4], [88, 11, 3], [50, 13, 2]] as const) { tower(x, y, w, jade); p.hline(x - w - 2, x + w + 2, 21, hex('8fe8d8')); }
      break;
    case 'The Gallowmarch':
      sky('1d0a16', 'b5402f', 62, hex('ff9a6a'));
      for (const [x, y] of [[52, 8], [72, 3], [86, 9]] as const) {
        p.vline(x, y, 25, ink); p.vline(x + 1, y, 25, ink); p.hline(x, x + 9, y, ink); p.line(x, y + 5, x + 5, y, ink);
        p.vline(x + 8, y, y + 5, hex('c99a5a')); p.rect(x + 7, y + 6, 3, 7, ink); p.set(x + 8, y + 6, hex('e8c79a'));
      }
      break;
    case 'The Glass Nave':
      sky('170c33', '8d56b8', 0);
      for (const [x, w] of [[50, 5], [70, 8], [87, 5]] as const) for (let i = -w; i <= w; i++) {
        const t = Math.round(13 - w - Math.sqrt(w * w - i * i));
        for (let y = t; y < 24; y++) p.set(x + i, y, Math.abs(i) === w || y === t || (y + x) % 5 === 0 || (i + 20) % 4 === 0 ? ink : mix([hex('c23f7a'), hex('4f7be0'), gold, jade][(Math.floor((i + 20) / 4) + Math.floor((y + x) / 5)) % 4], pearl, 0.12));
      }
      break;
    case 'The Pale Orchard':
      sky('2a1233', 'e08298', 66, hex('ffe9e0')); grove(hex('ffc4cd'));
      for (let i = 0; i < 22; i++) p.set(40 + roll(54), 4 + roll(20), i % 3 ? hex('ffe3e0') : hex('e2526c'));
      break;
    case 'The Last Dark':
      sky('030207', '3a1420', 0);
      for (let y = 0; y < 27; y++) for (let x = 46; x < 94; x++) { const d = Math.hypot(x - 70, y - 11); if (d < 8) p.set(x, y, hex('020104')); else if (d < 9.2) p.set(x, y, pearl); else if (d < 11 + 3 * Math.abs(Math.sin(Math.atan2(y - 11, x - 70) * 6))) p.set(x, y, mix(gold, hex('d2401f'), (d - 9) / 5)); }
      for (const [x, y] of [[50, 9], [56, 15], [85, 12], [90, 6]] as const) for (let i = 0; i < 26 - y; i++) p.hline(x - Math.floor(i / 5), x + Math.floor(i / 5), y + i, ink);
      break;
    case 'The Sunlit Crossing':
    case 'The Royal Gardens':
    case "The Crown's Approach":
    case 'The Sunlit Court':
      sky('50446d','ffd478',68);
      if (scene==='The Royal Gardens') grove(hex('ffa5ab'));
      else if (scene==='The Sunlit Crossing') {
        water(gold);
        for(let x=40;x<94;x+=9)p.rect(x,16,2,8,ink);
        p.hline(40,93,16,ink); tower(84,2,3);
      } else if (scene==='The Sunlit Court') {
        arch(68,0,gold); arch(49,3,gold); arch(87,3,gold);
        p.rect(63,19,11,5,ink); p.hline(62,74,18,gold);
      } else {
        for(let j=0;j<11;j++) p.rect(52+j*3,24-j,45,14,ink);
        tower(80,1,3); tower(87,5,2);
      }
      break;
    case 'The Hall of Memories':
    case 'The Ancient Library':
    case 'The Guild Hall':
      sky('201324','c57439');
      arch(68,0,gold); flame(68,19);
      for(const x of [44,80]) {
        if(scene==='The Ancient Library') {
          for(let y=3;y<24;y+=7) {
            p.rect(x,y,12,7,ink);
            for(let i=0;i<11;i+=2)p.rect(x+i,y+1+roll(2),1,4,[gold,hex('d45140'),jade][roll(3)]);
            p.hline(x,x+11,y+6,hex('965836'));
          }
        } else if(scene==='The Guild Hall') {
          p.rect(x,1,10,15,hex('901d37'));p.hline(x,x+9,1,gold);
          p.line(x+2,5,x+7,12,pearl);p.line(x+7,5,x+2,12,pearl);
        } else arch(x+5,4,hex('b06756'));
      }
      break;
    case 'The Hollow Crypt':
    case 'The Undercroft':
    case 'The Old Well':
    case 'The Old Mine':
    case 'The Ember Order':
    case 'The Seal': {
      const ember = scene === 'The Ember Order';
      const glow = ember ? gold : scene==='The Seal' ? hex('db9cff') : jade;
      sky('100f21',ember ? 'dd4622' : scene==='The Seal' ? '723a95' : '246772');
      for(let x=0;x<94;x++) p.vline(x,0,roll(6),ink);
      if (scene==='The Old Mine') {
        for(const x of [51,61,79,89])p.rect(x,5,3,21,ink);
        p.rect(49,5,44,3,ink); p.line(61,15,67,7,ink);p.line(82,15,74,7,ink);
        p.vline(72,8,13,ink);p.rect(71,13,3,4,gold);
      } else if (scene==='The Old Well') {
        p.rect(65,0,10,19,hex('638da2'));p.vline(68,0,20,pearl); water(blue);
        for(const x of [55,75])for(let y=0;y<22;y+=4)p.rect(x,y,10,3,plum);
      } else if(scene==='The Undercroft') {
        for(const x of [49,59,65,72,83,87]) {
          const y=9+roll(10);
          p.rect(x-2,y,5,23-y,hex('216678'));p.vline(x,y-2,21,glow);p.vline(x+1,y,20,blue);
        }
      } else {
        arch(70,1,glow);
        for(const x of [50,56,85,90])p.rect(x,9+roll(9),3,18,ink);
        if(scene==='The Hollow Crypt') {
          p.rect(69,10,2,13,ink);p.rect(66,13,8,2,ink);
          p.vline(69,10,17,blue);
        } else if (ember) flame(70,19);
        else {
          p.disc(70,15,5,glow); p.disc(70,15,4,ink);
          p.line(68,15,70,12,glow); p.line(70,12,72,15,glow); p.vline(70,15,19,glow);
        }
      }
      break;
    }
  }
  return p;
}

export function hudSkies(): Pixmap {
  const sheet = new Pixmap(94, 27 * HUD_SCENES.length);
  HUD_SCENES.forEach((scene, i) => sheet.blit(panorama(scene), 0, i * 27));
  return sheet;
}
