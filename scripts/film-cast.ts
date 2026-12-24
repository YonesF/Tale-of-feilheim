// The cast for the Colosseum's cards (T-175): every foe standing alone on a clear ground, as the game draws it today.
// The small ones are sculpted larger instead, so that no card has to stretch its pixels. bake-cards.mjs prints from it.
// Run with `npm run dev` going, and again whenever a foe is redrawn: node scripts/film-cast.ts [url]
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beginFromTitle, CdpClient, findBrowser, findPageTargetWsUrl, launchBrowser, OPENING_SEEN, sleep } from './lib/cdp.ts';
import { larger } from './lib/figure.ts';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { decodePNG } from './lib/png-decode.ts';
import { guardianFrames, skeletonFrames } from './art/bestiary.ts';
import { aldricFrames } from './art/aurelheim-court.ts';

/** A cell of the sheet: the foe stands on its middle, this far down. Six to a row, in the order of the CARD table. */
const W = 260,
  H = 230,
  FEET = 215,
  COLS = 6;

/** A champion's kind, the state to catch it in, and how many steps (1/60 s) into that state. */
const FILMED: Record<string, [kind: string, state: string, steps: number]> = {
  whetted: ['moorking', 'roar', 25],
  first: ['stalker-warden', 'tell', 14],
  axe: ['flayer-warden', 'hunt', 25],
  witch: ['seraph', 'roar', 25],
  thirst: ['maw', 'roar', 25],
  nails: ['wyrm', 'surfaced', 24],
  heart: ['bride', 'roar', 25],
  scar: ['colossus', 'roar', 25],
  rosary: ['maggot', 'roar', 25],
  ribs: ['hart', 'roar', 25],
  crow: ['centipede', 'roar', 25],
  shade: ['rime', 'roar', 25],
  hour: ['sorenna', 'seek', 12],
  mist: ['lantern-warden', 'tell', 40],
  wing: ['fly', 'roar', 25],
  rat: ['cricket', 'roar', 25],
  finger: ['choir', 'roar', 25],
  dice: ['gallows', 'roar', 25],
  twins: ['spider', 'roar', 25],
  crown: ['marrow', 'roar', 25],
  bet: ['god', 'roar', 25],
};
const SCULPTED: Record<string, () => Pixmap> = {
  moth: () => larger(1.6, () => guardianFrames().idle![0]!),
  grave: () => larger(2, () => skeletonFrames().windup![0]!),
  tithe: () => larger(2.1, () => aldricFrames().idle![0]!),
};
const ORDER = ['whetted', 'first', 'axe', 'witch', 'thirst', 'nails', 'heart', 'moth', 'scar', 'grave', 'rosary', 'ribs', 'crow', 'shade', 'hour', 'mist', 'wing', 'rat', 'tithe', 'finger', 'dice', 'twins', 'crown', 'bet'];

const dir = mkdtempSync(join(tmpdir(), 'feiliheim-cast-'));
const { proc, debugPort } = await launchBrowser(findBrowser(), dir);
try {
  const cdp = await CdpClient.connect(await findPageTargetWsUrl(debugPort));
  const waitFor = async (js: string, what: string): Promise<void> => {
    for (let i = 0; i < 900; i++) {
      if (await cdp.evaluate(`Boolean(${js})`).catch(() => false)) return;
      await sleep(50);
    }
    throw new Error(`waited in vain for ${what}`);
  };
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.clear();localStorage.setItem('yf:sound','off');localStorage.setItem('yf:opening',${JSON.stringify(OPENING_SEEN)});` });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 960, height: 540, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: process.argv[2] ?? 'http://localhost:5173/' });
  await waitFor(`document.readyState==='complete'&&document.querySelector('[data-start]')`, 'the title');
  await beginFromTitle(cdp, waitFor);
  await waitFor(`window.__game?.area&&document.querySelector('[data-adv-loading]').hidden`, 'the game');
  await cdp.evaluate(`(()=>{const g=window.__game;for(let i=0;i<6;i++){if(g.ui.dialogueState)g.ui.endDialogue();g.ui.locked=false;if(g.ui.panelOpen)g.ui.closePanel();}g.awakeningT=0;g.sitting=false;g.enter('colosseum','entry')})()`);
  await waitFor(`window.__game.area.id==='colosseum'&&window.__game.fade.dir===0&&!window.__game.transitioning`, 'the colosseum');
  const shots = (await cdp.evaluate(`(async()=>{
    const g=window.__game,r=g.r,{BOUTS}=await import('/src/game/data/colosseum.ts'),out={};
    g.loop.stop();
    const step=()=>{const f=g.foes[0];g.player.hp=99;if(f)g.player.x=f.x-150;g.update(1/60)};
    for(const [id,[kind,state,steps]] of Object.entries(${JSON.stringify(FILMED)})){
      g.colosseum.phase='idle';g.foes=[];g.colosseum.start(BOUTS.findIndex((b)=>b.kind===kind));
      let n=0,since=0;
      while(n++<1500&&since<steps){step();since=g.colosseum.phase==='fight'&&g.foes[0]?.kind===kind&&g.foes[0].state===state?since+1:0}
      if(since<steps){out[id]='';continue}
      const f=g.foes[0],c=document.createElement('canvas'),was=[r.ctx,r.w,r.h];
      c.width=${W};c.height=${H};
      [r.ctx,r.w,r.h]=[c.getContext('2d'),${W},${H}];
      try{f.draw(r,Math.round(f.x-${W / 2}),18*16-${FEET},0)}finally{[r.ctx,r.w,r.h]=was}
      out[id]=c.toDataURL('image/png').split(',')[1];
    }
    return out})()`)) as Record<string, string>;
  const sheet = new Pixmap(COLS * W, Math.ceil(ORDER.length / COLS) * H);
  ORDER.forEach((id, i) => {
    const ox = (i % COLS) * W,
      oy = Math.floor(i / COLS) * H;
    if (SCULPTED[id]) {
      const p = SCULPTED[id]();
      return sheet.blit(p, ox + Math.round((W - p.w) / 2), oy + FEET - p.h);
    }
    if (!shots[id]) throw new Error(`${id} never stood for its portrait`);
    const p = decodePNG(Buffer.from(shots[id], 'base64'));
    // Only what is solid: shadows, haze and light belong to the arena.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = (y * W + x) * 4;
      if (p.data[k + 3]! >= 200) sheet.put(ox + x, oy + y, ((p.data[k]! << 24) | (p.data[k + 1]! << 16) | (p.data[k + 2]! << 8) | 255) >>> 0);
    }
  });
  writeFileSync(new URL('./art/card-cast.png', import.meta.url), encodePNG(sheet));
  console.log(`${ORDER.length} foes, ${sheet.w} × ${sheet.h}`);
} finally {
  proc.kill();
  await sleep(300);
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    // The browser still holds a file; Windows clears its temp folder itself.
  }
}
process.exit(0);
