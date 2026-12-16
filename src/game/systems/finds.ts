import { armorName, GEMS, RARITIES, PIECES, type Piece } from '../data/armor.ts';
import { ALL_RELICS } from '../data/relics.ts';
import { ITEMS, type ItemId } from './craft.ts';
import { iconStyle, plural } from './bag-ui.ts';
import { sprite } from './hud.ts';

/** A short, non-interactive history. Its lifetime follows gameplay, including pause. */
export class Finds {
  private readonly list = document.createElement('div');
  private readonly rows = new Map<string,{el:HTMLElement; count:number; life:number}>();
  constructor(root: HTMLElement, private reduced:()=>boolean) {
    this.list.className='g-finds';
    this.list.setAttribute('role','status');
    root.append(this.list);
  }
  item(id:ItemId) {
    const icon=document.createElement('i');
    icon.style.cssText=iconStyle(id,2);
    this.add('item.'+id,ITEMS[id].name,icon,'#ffe0a1');
  }
  armor(p:Piece) {
    const icon=document.createElement('i');
    icon.className='g-armor-icon';
    icon.style.backgroundPosition=-32*PIECES.indexOf(p)+'px 0';
    this.add('armor.'+p.id,armorName(p),icon,GEMS[p.suit.tier], RARITIES[p.suit.tier]);
  }
  relic(id:string) {
    const def=ALL_RELICS[id as keyof typeof ALL_RELICS];
    if(def) this.add(id,def.name,sprite('relic.'+id,2),'#ffce71');
  }
  soul(n=1) { this.add('soul','Soul',sprite('prop.soul.0',2),'#e1c4ff',undefined,n); }
  flask() { this.add('flask','Ember Flask',sprite('prop.flask.0',2),'#ff9a70'); }
  private add(key:string,name:string,icon:HTMLElement,color:string,rarity?:string,n=1) {
    let row=this.rows.get(key);
    if(!row) {
      if(this.rows.size>=3) this.remove(this.rows.keys().next().value!);
      const el=document.createElement('div');
      el.style.setProperty('--gleam',color);
      el.className='g-find';
      const frame=document.createElement('span');
      frame.append(icon);
      const label=document.createElement('div');
      if(rarity) {
        const tag=document.createElement('small');
        tag.textContent=rarity;
        label.append(tag);
      }
      label.append(document.createTextNode(name));
      el.append(frame,document.createElement('b'),label);
      this.list.prepend(el);
      row={el,count:0,life:0};
      if(!this.reduced()) {
        el.classList.add('spark');
        el.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(-2px)',offset:.7},{transform:'none'}],230);
        frame.animate([{transform:'scale(.6)'},{transform:'scale(1.2)',offset:.6},{transform:'none'}],260);
      }
    }
    this.rows.delete(key);
    this.rows.set(key,row);
    row.life=key==='soul'?1.35:2.35;
    row.el.style.opacity='1';
    row.el.querySelector('b')!.textContent='+'+(row.count+=n);
    if(!rarity) row.el.lastChild!.textContent=plural(name,row.count);
  }
  private remove(key:string) {
    this.rows.get(key)?.el.remove();
    this.rows.delete(key);
  }
  update(dt:number) {
    for(const [key,row] of this.rows) {
      row.life-=dt;
      if(row.life<=0) this.remove(key);
      else if(row.life<.32) row.el.style.opacity=String(row.life/.32);
    }
  }
}
