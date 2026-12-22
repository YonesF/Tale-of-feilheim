import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gallerySample } from '../src/scripts/gallery-sound.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { Gallery, response, castGallery, occupied } from '../src/game/world/gallery.ts';

test('the gallery follows actual hits, with no repeated reaction to unchanged health', () => {
  const g = new Gallery();
  g.begin(120, 6);
  g.tick(2);
  assert.equal(g.watch(120, 6, 400, .8), 'galleryClap');
  assert.equal(g.call, 'strike');
  assert.equal(g.origin, 400);
  g.tick(.4);
  g.watch(120, 6, 400, .8);
  assert.equal(g.age, .4);
  assert.equal(g.watch(121, 5, 400, .8), undefined);
  assert.equal(g.call, 'hurt');
  assert.equal(g.origin, 121);
  assert.equal(response(g, 0, .2, 2), 'gasp');
  g.tick(.7);
  assert.equal(g.watch(121, 6, 350, .25), 'cheer');
  assert.equal(g.call, 'rally');
  g.tick(.5);
  g.watch(121, 6, 350, .2);
  assert.equal(g.call, 'rally');
  g.tick(4);
  assert.equal(g.heat, 0);
  assert.equal(g.watch(121, 5, 350, .2), 'galleryGasp');
});

test('sections answer in waves, sit still with reduced motion, and bow after a fall', () => {
  const g = new Gallery();
  g.react('victory', 200);
  g.tick(.2);
  assert.equal(response(g, 0, .8, 0), 'still');
  assert.ok(['raise','shout'].includes(response(g, .1, .8, 1)));
  assert.ok(!['raise','shout'].includes(response(g, .6, .8, 1)));
  g.react('mourning', 200);
  g.tick(1);
  assert.equal(response(g, .3, .8, 1), 'bow');
  g.begin(300, 6);
  assert.equal(g.call, 'arrival');
  g.watch(300, 6, 400, 1);
  assert.equal(g.call, 'arrival');
});

test('a dash through a lingering hitbox gets a single duck, guards raise shields', () => {
  const g = new Gallery();
  g.begin(80, 5);
  g.defend('dodge',80);
  g.tick(.21);
  g.defend('dodge',95);
  assert.equal(g.origin,80);
  assert.equal(response(g,0,.2,1),'duck');
  g.tick(.46);
  g.defend('guard',110);
  assert.equal(response(g,0,.2,1),'shield');
  assert.equal(response(g,0,.2,0),'still');
});

test('a quick series of hits starts a stamp, a pause breaks the chain, and one heart changes the mood', () => {
  const g = new Gallery();
  g.begin(80,5);
  for (const hp of [.95,.9,.85,.8]) {
    g.tick(hp === .9 ? 1 : .5);
    const sound = g.watch(80,5,300,hp);
    if(hp===.85) assert.equal(g.call,'strike');
    if(hp===.8) assert.equal(sound,'galleryStamp');
  }
  assert.equal(g.call,'flurry');
  g.tick(.2);
  assert.equal(response(g,0,.6,1),'stamp');
  g.watch(80,1,300,.8);
  assert.equal(response(g,0,.2,1),'cover');
  g.watch(80,3,300,.8);
  assert.equal(response(g,0,.2,1),'cup');
  g.react('victory',80);
  assert.ok(['flag','wave'].includes(response(g,0,.1,1)));
  g.defend('guard',80);
  assert.equal(g.call,'victory');
});

test('the last stretch brings closer, louder footfalls and more cheering, then silence', () => {
  function measure(hp: number) {
    const g = new Gallery(createRng(441).next);
    g.begin(180,5);
    g.watch(180,5,300,hp);
    const feet:number[] = [], cheers:number[] = [];
    for(let i=0;i<600;i++) {
      g.tick(1/60);
      g.perform(1/60,0,384,(voice,volume) => {
        if (voice==='feet') feet.push(volume);
        if (voice==='roar') cheers.push(volume);
      });
    }
    for(const call of ['victory','mourning','quiet'] as const) {
      g.react(call,180);
      g.perform(2,0,384,()=>assert.fail('crowd beat outside a fight'));
    }
    return [feet.length, Math.max(...feet), cheers.length, Math.max(...cheers)];
  }
  const start=measure(1), mid=measure(.5), finish=measure(.05);
  start.forEach((n,i)=>assert.ok(n<mid[i]! && mid[i]!<finish[i]!));
});

test('one or two occupied seats per run, different acts, no change of cast between bouts', () => {
  const positions = new Set<number>();
  for (let seed=0;seed<64;seed++) {
    const cast=castGallery(createRng(seed).next);
    assert.ok(cast.length===1 || cast.length===2);
    assert.equal(new Set(cast.map(c=>c.gag)).size,cast.length);
    for(const actor of cast) assert.ok(occupied(actor.seat, actor.bank));
    positions.add(cast[0]!.x);
  }
  assert.ok(positions.size>3);
  const g = new Gallery(()=>.15);
  const sounds:string[]=[];
  const play=(name:string)=>sounds.push(name);
  g.begin(170,5);
  g.react('strike',280);
  g.perform(.01,0,384,play);
  const first=g.comic;
  assert.equal(first?.gag,'clunk');
  g.perform(.8,0,384,play);
  assert.equal(sounds.filter(s=>s==='clunk').length,1);
  g.begin(170,5,false);
  g.react('hurt',170);
  g.perform(.1,0,384,play);
  assert.equal(g.comic,first);
});

test('gallery samples have bounded non-silent audio and clean endpoints', () => {
  for (const voice of ['roar','feet','teeth','clunk','boo','yell'] as const) {
    const samples=gallerySample(voice,createRng(10).next);
    assert.equal(Math.abs(samples[0]!),0);
    assert.equal(Math.abs(samples[samples.length-1]!),0);
    assert.ok(samples.every(x=>Math.abs(x)<=1));
    assert.ok(samples.some(x=>Math.abs(x)>.9));
  }
});
