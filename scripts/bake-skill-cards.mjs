// One two-tone emblem per card, drawn on a 24px grid. Keep the centre free of scenery.
import { writeFileSync } from 'node:fs';
import { Pixmap, hex, mix } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { blank, index, INK, WHITE, GOLD, AMBER } from './lib/playing-card.mjs';
import { BOON_SHEET as S } from '../src/game/data/boons.ts';
import { TREE, TREE_RULES } from '../src/game/data/tree.ts';

const tones = {
  blade: ['#ffbf72','#cf6145'],
  wind: ['#9ff5d8','#399ca2'],
  ember: ['#ffcf68','#ed532a'],
  bulwark: ['#bcdfff','#6089db'],
};

function emblem(id, [light, shade]) {
  const p = new Pixmap(24,24);
  const a = hex(light), b = hex(shade), w = WHITE, cut = INK;
  // Even-odd fill at pixel centres. Coordinates describe pixel boundaries.
  function shape(color, ...xy) {
    for (let y=0.5; y<24; y++) {
      const hits=[];
      for (let i=0,j=xy.length-2; i<xy.length; j=i,i+=2) {
        if ((xy[i+1]>y) !== (xy[j+1]>y))
          hits.push(xy[i]+(y-xy[i+1])*(xy[j]-xy[i])/(xy[j+1]-xy[i+1]));
      }
      hits.sort((u,v)=>u-v);
      for(let i=0;i<hits.length;i+=2)
        for(let x=Math.ceil(hits[i]-.5);x<hits[i+1]-.5;x++) p.put(x,y-.5,color);
    }
  }
  const star=(x,y,r,c=w)=>shape(c,x,y-r,x+1.5,y-1.5,x+r,y,x+1.5,y+1.5,x,y+r,x-1.5,y+1.5,x-r,y,x-1.5,y-1.5);
  function sword() {
    shape(a,6,15,17,4,22,2,20,7,9,18);
    shape(w,6,15,17,4,22,2,8,16);
    shape(b,2,20,8,14,10,16,4,22,2,22);
    shape(a,3,12,6,12,12,18,12,21);
  }
  function heart() {
    shape(a,2,8,5,5,9,5,12,8,15,5,19,5,22,8,22,12,12,22,2,12);
    shape(b,2,10,12,18,22,10,22,12,12,22,2,12);
  }
  function shield() {
    shape(a,3,5,12,2,21,5,20,15,12,23,4,15);
    shape(b,12,5,18,7,17,14,12,19);
    shape(cut,12,5,6,7,7,14,12,19);
  }
  function fire() {
    shape(b,11,23,5,20,2,14,5,6,7,12,11,6,10,0,17,7,17,12,20,8,22,16,18,21);
    shape(a,12,23,7,18,13,9,13,15,16,13,17,19);
    shape(w,12,23,10,20,13,16,14,20);
  }
  function bolt(x,y,r) {
    shape(b,x-r,y,x+r+2,y-r-3,x+r,y-r+1,x+2*r,y-r-2,x+r,y+2);
    p.disc(x,y,r,a);
    p.disc(x-1,y+1,r-2,w);
  }
  switch(id) {
    case 'rising-arc':
      shape(b,1,16,2,9,6,4,12,2,16,2,8,7,4,11);
      sword(); break;
    case 'keen-edge': sword(); star(7,6,5); break;
    case 'high-crescent':
      p.disc(11,12,10,a); p.disc(15,9,9,cut); star(16,9,5); break;
    case 'opening-strike':
      shape(b,1,11,9,10,13,1,14,10,23,13,14,14,11,23,9,14);
      shape(w,1,21,10,10,23,2,14,13); break;
    case 'third-cut':
      for(const x of [0,6,12]) shape(x===6?w:a,x,21,x+6,6,x+11,3,x+5,18); break;
    case 'iron-gyre':
      shape(a,1,13,4,6,11,3,18,5,10,6,7,10,11,10);
      shape(b,23,11,20,18,13,21,6,19,14,18,17,14,13,14);
      star(12,12,4); break;
    case 'rift-cross':
      shape(b,2,2,15,11,22,22,10,14); shape(a,2,22,10,10,22,2,14,15); break;
    case 'duelists-oath':
      shape(a,12,0,15,5,13,15,11,15,9,5); p.rect(11,15,2,8,b);
      shape(w,3,12,12,15,21,12,17,17,7,17); break;
    case 'crownfall':
      shape(a,1,5,8,11,12,3,16,11,23,5,20,17,4,17);
      p.rect(4,18,16,2,b); star(12,13,3,cut); break;
    case 'phantom-step':
      for(const y of [4,9,14]) shape(y===9?w:a,1,y,15,y,22,y+3,6,y+3);
      shape(b,4,21,17,12,9,4,16,4,23,12,11,21); break;
    case 'fleet-foot':
      shape(a,9,4,18,4,15,13,22,16,22,19,6,19,10,12);
      p.rect(6,20,16,1,b);p.rect(1,6,7,2,b);p.rect(3,10,5,2,w);break;
    case 'long-shadow':
      shape(b,1,22,6,17,8,6,13,2,19,5,22,14,18,12,19,19,13,16,10,21,8,18);
      shape(a,6,14,8,6,13,2,19,5,13,5);p.rect(11,9,2,3,w);p.rect(16,9,2,3,w);break;
    case 'close-call':
      shape(b,5,4,19,4,13,12,19,20,5,20,11,12);
      p.rect(4,2,16,2,a);p.rect(4,20,16,2,a);shape(w,7,20,12,15,17,20);break;
    case 'second-wind':
      shape(a,2,22,6,10,14,3,22,2,20,10,14,11,18,13,11,17,7,17);
      shape(cut,2,22,10,11,18,6,6,19);break;
    case 'lingering-shade':
      p.disc(12,9,8,a);p.rect(7,9,4,4,cut);p.rect(13,9,4,4,cut);
      p.rect(4,15,16,2,b);p.rect(4,17,16,1,cut);p.rect(1,19,13,2,a);p.rect(16,19,6,2,b);break;
    case 'gale-snare':
      for(let i=0;i<4;i++)shape(i%2?b:a,1+i*2,3+i*5,23-i*2,3+i*5,18-i*2,6+i*5,5+i,6+i*5);break;
    case 'gale-dancer':
      p.disc(12,12,10,b);p.disc(9,10,8,cut);p.disc(11,11,6,a);p.disc(13,12,4,cut);
      shape(cut,0,10,10,15,0,23);p.rect(0,0,12,4,cut);star(6,17,5);break;
    case 'echo-wing':
      shape(a,0,4,10,9,10,17,5,15,3,12,7,13,2,10);
      shape(a,24,4,14,9,14,17,19,15,21,12,17,13,22,10);
      shape(b,12,10,15,17,12,21,9,17);break;
    case 'ember-bolt': bolt(8,15,6);break;
    case 'kindled-will': heart();star(12,12,5,cut);break;
    case 'twin-bolt': bolt(5,11,4);bolt(14,17,4);break;
    case 'scorch': fire();break;
    case 'cinder-feast':
      shape(a,2,8,22,8,17,14,13,15,13,19,19,22,5,22,11,19,11,15,7,14);
      shape(b,7,6,12,0,13,4,17,2,16,6);break;
    case 'kindling-pillar':
      shape(b,3,21,6,6,9,15,13,0,16,14,21,8,20,21);
      shape(a,8,21,13,9,14,18,17,15,16,21);break;
    case 'ash-comet':
      shape(b,1,18,23,1,12,22);shape(a,2,17,20,6,10,21);star(7,17,7);break;
    case 'wildfire':
      shape(b,0,8,8,15,6,22,1,18,3,17,0,14,4,16,2,12);
      shape(b,24,8,16,15,18,22,23,18,21,17,24,14,20,16,22,12);
      shape(a,12,1,17,14,12,23,7,14);star(12,14,4);break;
    case 'pyre-heart': heart();shape(b,12,19,7,13,12,2,13,10,17,8,17,14);star(12,13,3);break;
    case 'shield-bash': shield();break;
    case 'stout-heart': heart();p.rect(8,10,8,2,cut);p.rect(11,7,2,8,cut);break;
    case 'iron-bash':
      shape(b,2,20,15,7,17,9,4,22);shape(a,7,9,14,2,22,10,15,17);shape(w,7,9,14,2,15,4,9,11);break;
    case 'aegis-flask':
      p.disc(12,15,7,a);p.rect(9,4,6,7,a);p.rect(7,2,10,2,b);p.disc(12,15,5,b);star(12,15,4);break;
    case 'ward-riposte':
      shape(b,2,5,10,2,10,21,3,15);shape(a,12,11,18,2,24,11,20,10,20,18,16,22,16,10);break;
    case 'warding-bell':
      p.disc(12,19,3,b);p.disc(12,4,2,w);shape(a,2,18,6,13,6,8,10,4,14,4,18,8,18,13,22,18);
      p.rect(9,8,2,5,w);break;
    case 'frostwake':
      shape(b,1,7,9,13,11,22,4,17);shape(b,23,7,15,13,13,22,20,17);
      shape(a,12,0,16,8,12,21,8,8);shape(w,12,0,12,14,8,8);break;
    case 'last-stand':
      shape(a,3,3,7,3,7,7,10,7,10,3,14,3,14,7,17,7,17,3,21,3,21,10,18,12,20,21,4,21,6,12,3,10);
      p.rect(10,14,4,7,cut);break;
    case 'star-aegis': shield();p.disc(12,11,7,cut);star(12,11,7);break;
    default: throw new Error('Missing skill emblem ' + id);
  }
  return p;
}

const suits = { blade:'sword', wind:'wing', ember:'flame', bulwark:'shield' };

// Class enamel, stepped brass corners and a small jewel at each end of the inset.
function decorate(p, branch, tier) {
  const [light, shade] = tones[branch].map(tone => hex(tone));
  const enamel = mix(INK,shade,.13), trim = mix(INK,light,.36);
  const { x, y, w, h } = S.window;
  p.rect(x,y,w,h,enamel);
  for (const flipX of [false,true]) for (const flipY of [false,true]) {
    const dot = (i,j,c) => p.put(flipX ? S.w-1-i : i, flipY ? 2*y+h-1-j : j,c);
    for(let i=x+4;i<S.w/2;i++) dot(i,y-1,trim);
    for(let j=y+4;j<y+h/2;j++) dot(x-1,j,trim);
    for(let i=0;i<5;i++) {
      dot(x-1+i,y+3-i,AMBER);
      dot(x+4+i,y+2,trim);
      dot(x+2,y+4+i,trim);
      dot(41-i,y-5+i,GOLD);
      dot(41-i,y+3-i,AMBER);
    }
    dot(41,y-1,WHITE);
    dot(41,y-2,light);
    dot(41,y,shade);
    dot(41,y-3,shade);
    dot(41,y+1,shade);
    dot(40,y-1,light);
  }
  for(const turn of [false,true]) index(p,String(tier),suits[branch],[WHITE,light,mix(light,shade,.5),shade],turn);
}

const sheet=new Pixmap(9*S.w,4*S.h);
for(const [row,branch] of TREE_RULES.branches.entries()){
  for(const [i,node] of TREE.filter(n=>n.branch===branch).entries()){
    const p=blank(), icon=emblem(node.id,tones[branch]);
    decorate(p,branch,node.tier);
    for(let y=0;y<24;y++)for(let x=0;x<24;x++){
      const c=icon.get(x,y);
      if(c !== INK && (c & 255)) p.rect(S.w/2-24+x*2,48-24+y*2,2,2,c);
    }
    sheet.blit(p,i*S.w,row*S.h);
  }
}
writeFileSync(new URL('../src/game/world/skill-cards.png',import.meta.url),encodePNG(sheet));
