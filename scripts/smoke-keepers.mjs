// Fresh, isolated browser save. Exercise actual door interactions and payouts,
// accelerating combat by applying lethal hits through the foe interface.
import assert from 'node:assert/strict';
import { withBrowserSession, beginFromTitle, sleep } from './lib/cdp.ts';
import { VIGILS } from '../src/game/data/vigils.ts';

await withBrowserSession('keeper-roads-', async ({cdp,waitFor,baseUrl,assertNoErrors}) => {
  await cdp.send('Page.navigate',{url:baseUrl});
  await waitFor("document.readyState === 'complete' && !!document.querySelector('[data-start]')",'menu');
  await sleep(550);
  await beginFromTitle(cdp,waitFor);
  await waitFor("window.__game?.loop.isRunning",'running');
  const ev=code=>cdp.evaluate('(()=>{const g=window.__game;'+code+'})()');
  const arrive=id=>waitFor("window.__game.area.id==='"+id+"' && window.__game.fade.dir===0",id);
  for (const [road,v] of Object.entries(VIGILS)) {
    const gate="g.interact(g.ents.find(e=>e.to?.area==='"+v.realm+"'));";
    const town="g.enter('"+v.haven+"','return',false);g.fade.dir=g.fade.a=0;";
    const rebuild="g.enter('"+road+"','entry',false);g.fade.dir=g.fade.a=0;";
    await ev("Object.assign(g.save.progress.flags,{guardian:true,maera:true,sorenna:true});"+town+gate);
    await arrive(road);
    assert.deepEqual(await ev(gate+"return [g.fade.dir,g.foes.length]"),[0,v.guards.length]);
    await ev("g.foes[0].hit(100,1,g.api)");
    await waitFor("window.__game.armor.owned.includes('"+v.suit+".leggings')",'first seal');
    assert.equal(await ev(rebuild+"return g.foes.length"),v.guards.length-1);
    await ev("g.interact(g.ents.find(e=>e.kind==='shrine'));");
    assert.equal(await ev("return g.checkpoint.spawn"),road+'-rest');
    await ev("g.foes.forEach(f=>f.hit(100,1,g.api))");
    await waitFor("window.__game.save.character.relics.includes('"+v.relic+"')",'seal relic');
    await ev(town+gate);
    await arrive(road);
    assert.equal(await ev("return g.foes.length"),0);
    assert.ok(await ev("return g.player.x>g.area.cols*16-120"));
    assert.equal(await ev("for(const e of g.ents.filter(e=>e.kind==='chest'))g.interact(e);return g.armor.owned.filter(id=>id.startsWith('"+v.suit+".')).length"),4);
    await ev(rebuild+gate);
    await arrive(v.realm);
    await ev(town+gate);
    await arrive(v.realm);
    assert.equal(await ev("return g.save.character.relics.filter(id=>id==='"+v.relic+"').length"),1);
    assertNoErrors(road);
    console.log(v.name,'passed');
  }
});
