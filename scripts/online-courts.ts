/**
 * The story's great fights played together (T-180): three headless browsers. The first is playing alone and opens the
 * journey to two friends from the pause menu. They stand before each realm's boss together, fall and try again, win a
 * trial among the stars and end the golden memory, and each goes home with what is theirs.
 *
 *   npm run online-courts
 */
import { sleep, type BrowserSession } from './lib/cdp.ts';
import { address, finish, must, ok, picture, together } from './lib/online.ts';
import { cleanLook } from '../src/game/data/looks.ts';
import { DOME, TRIALS } from '../src/game/world/stjernheim.ts';
import { emptySave, type Save } from '../src/game/systems/save.ts';

const NAMES = ['Yrsa', 'Håkon', 'Sól'];
const journey = (i: number): Save => {
  const s = emptySave();
  s.character.look = { ...cleanLook({ cls: (['blade', 'bulwark', 'ranger'] as const)[i] })!, name: NAMES[i]! };
  s.progress.xp.total = 900;
  // The last has walked a little of their own road, which nobody else may move.
  if (i === 2) s.progress.flags['way.w'] = true;
  return s;
};

await together(3, async (games) => {
  const [host, anna, bo] = games as [BrowserSession, BrowserSession, BrowserSession];
  const on = <T>(s: BrowserSession, code: string) => s.cdp.evaluate<T>(`(() => { const g = window.__game; ${code} })()`);
  const all = <T>(code: string, of: readonly BrowserSession[] = games) => Promise.all(of.map((s) => on<T>(s, code)));
  const until = (s: BrowserSession, expr: string, what: string, ms = 20_000) => s.waitFor(`(() => { const g = window.__game; return ${expr}; })()`, what, ms).catch(async (err: Error) => {
    // What each game made of it, or a wait that ran out says nothing of why.
    const state = await all(`return g ? { area: g.area.id, at: [Math.round(g.player.x), Math.round(g.player.y)], hp: g.combat.hp, fade: g.fade.dir, court: g.bossArena.arena, keeps: g.together?.keeps, sees: g.together?.company.map((o) => [o.slot, Math.round(o.body.x), o.shot.hp]), end: g.defeatSeq?.stage, boss: g.foes.filter((f) => f.isBoss).map((f) => [f.kind, f.state, f.hp, f.dead, Math.round(f.x)]) } : null`);
    throw new Error(err.message + state.map((x) => '\n    ' + JSON.stringify(x)).join(''));
  });
  const each = async (of: readonly BrowserSession[], expr: string, what: string, ms = 20_000) => void (await Promise.all(of.map((s, i) => until(s, expr, `${what} (${i})`, ms))));
  const safe = `g.combat.hurtPlayer = () => undefined;`;
  const mortal = `delete g.combat.hurtPlayer; g.combat.inv = 0;`;
  /** Puts a wanderer on their feet at a column. */
  const stand = (col: number, row: number) => `g.player.x = ${col} * 16; g.player.y = ${row} * 16 - g.player.h; g.player.vx = g.player.vy = 0; g.cam.x = g.player.x - g.r.w / 2;`;
  /** Wears a boss down in this game until it falls. */
  const fell = (kind: string, per = 0.03) => `const t = setInterval(() => { const f = g.foes.find((f) => f.kind === '${kind}'); if (!f || f.dead) clearInterval(t); else f.hit(Math.ceil(f.maxHp * ${per}), 1, g.api); }, 60);`;
  const go = async (s: BrowserSession, area: string, spawn: string) => {
    await on(s, `g.enter('${area}', '${spawn}')`);
    await until(s, `g.area.id === '${area}' && g.fade.dir === 0`, `into ${area}`, 30_000);
  };

  for (const [i, s] of games.entries()) {
    await s.cdp.send('Page.navigate', { url: s.baseUrl + address });
    await s.waitFor(`document.querySelector('[data-title-online]:not([hidden])')`, 'title');
    await s.cdp.evaluate(`localStorage.setItem('yf:adventure', ${JSON.stringify(JSON.stringify(journey(i)))}); location.reload()`);
    await sleep(500);
    await s.waitFor(`document.querySelector('[data-title-save]:not([hidden])')`, 'the journey is there');
  }

  // Alone, as ever: the world stands still under the menu.
  await host.cdp.evaluate(`document.querySelector('[data-start]').click()`);
  await until(host, `g?.area && g.fade.dir === 0`, 'the host plays alone', 30_000);
  await on(host, `g.openPause()`);
  await host.waitFor(`document.querySelector('[data-invite]:not(:disabled)')`, 'the pause menu offers to invite friends');
  must(!(await on<boolean>(host, `return g.loop.isRunning`)), 'alone, the pause menu stops the world');
  await picture(host, 'invite');
  await host.cdp.evaluate(`document.querySelector('[data-invite]').click()`);
  await host.waitFor(`document.querySelector('[data-copy-code]')`, 'the code to share', 30_000);
  const code = await on<string>(host, `return g.together.room.code`);
  must(await on<boolean>(host, `return g.loop.isRunning`), 'with the door open the world goes on');
  for (const s of [anna, bo]) {
    await s.cdp.evaluate(`document.querySelector('[data-title-online]').click()`);
    await s.waitFor(`document.querySelector('[data-online-join]')`, 'the panel');
    await s.cdp.evaluate(`(() => { document.querySelector('[data-online-code]').value = '${code}'; document.querySelector('[data-online-join]').click(); })()`);
  }
  await each([anna, bo], `g?.together`, 'in the journey', 40_000);
  await each(games, `g.together.company.length === 2`, 'all three see each other');
  await host.waitFor(`document.querySelectorAll('.g-online [data-go-to]').length === 2`, 'the open menu shows the way to both');
  await picture(host, 'invited');
  await on(host, `g.ui.closePanel()`);
  ok('a journey under way is opened to friends from the pause menu');

  // ── The Guardian ──
  for (const s of [anna, host]) await go(s, 'crypt', 'arena');
  await until(anna, `g.together.keeps && g.foes.some((f) => f.kind === 'guardian')`, 'the first there keeps the crypt');
  await all(safe);
  await on(anna, stand(246, 12));
  await each([anna, host], `g.bossArena.arena === 'fight'`, 'the fight begins for both');
  must(await on<boolean>(anna, `return g.bossArena.gates.get(239).closed`), 'the gate falls behind the one inside');
  must(!(await on<boolean>(host, `return g.bossArena.gates.get(239).closed`)), 'and stays open for the one who is late');
  await on(host, stand(245, 12));
  await until(host, `g.bossArena.gates.get(239).closed`, 'the gate falls behind the second too');
  await each([anna, host], `Math.abs(g.foes.find((f) => f.kind === 'guardian').x / 16 - 255) < 17 && !document.querySelector('.g-boss').hidden`, 'the same boss and his bar for both');
  await sleep(2500);
  for (const [i, s] of [anna, host].entries()) await picture(s, `guardian-${i}`);
  const [x0, x1] = await all<number>(`return g.foes.find((f) => f.kind === 'guardian').x`, [anna, host]);
  must(Math.abs(x0! - x1!) < 60, `he stands at ${x0} and ${x1}`);
  // Both fall: he goes back to his rest, whole.
  await on(host, `g.foes.find((f) => f.kind === 'guardian').hit(5, 1, g.api)`);
  await until(anna, `g.foes.find((f) => f.kind === 'guardian').hp < g.foes.find((f) => f.kind === 'guardian').maxHp`, 'a friend’s blow counts');
  await all(`${mortal} g.combat.hp = 1; g.combat.hurtPlayer(3, g.player.x + 9);`, [anna, host]);
  await each([anna, host], `g.combat.dying`, 'both fall');
  await each([anna, host], `!g.combat.dying && g.fade.dir === 0 && g.bossArena.arena === 'idle'`, 'both rise, and he sleeps', 30_000);
  await each([anna, host], `(() => { const f = g.foes.filter((f) => f.kind === 'guardian'); return f.length === 1 && f[0].hp === f[0].maxHp; })()`, 'one Guardian, whole again');
  ok('two stand before the Guardian: the gate waits for the late one, and he is whole again when both have fallen');

  await go(anna, 'crypt', 'arena');
  await go(host, 'crypt', 'arena');
  await all(safe);
  const xp = await on<number>(bo, `return g.save.progress.xp.total`);
  for (const s of [anna, host]) await on(s, stand(246, 12));
  await each([anna, host], `g.bossArena.arena === 'fight'`, 'the fight begins again');
  await on(await on<boolean>(anna, `return g.together.keeps`) ? host : anna, fell('guardian'));
  await each([anna, host], `g.save.progress.flags.guardian && g.bossArena.arena === 'won'`, 'he falls for both', 30_000);
  await each([anna, host], `g.ents.some((e) => e.kind === 'portal')`, 'the way on opens for both');
  await until(bo, `g.save.progress.flags.guardian && g.save.progress.xp.total > ${xp}`, 'the third, in the town, is told and paid');
  await bo.waitFor(`/Guardian has fallen/.test(document.querySelector('[data-toasts]').textContent)`, 'and reads of it');
  ok('the Guardian falls to a friend’s blade: the way opens for all three, wherever they stand');

  // ── Maera ──
  for (const s of [bo, anna]) await go(s, 'vesper', 'boss').catch(() => go(s, 'vesper', 'start'));
  await all(`${safe} ${stand(100, 12)}`, [bo, anna]);
  await each([bo, anna], `g.bossArena.arena === 'fight' && g.foes.find((f) => f.kind === 'maera').state !== 'sealed'`, 'Maera sings for both');
  await sleep(2500);
  await picture(anna, 'maera');
  await on(anna, fell('maera'));
  await each([bo, anna], `g.save.progress.flags.maera && g.bossArena.arena === 'won' && g.ents.some((e) => e.kind === 'portal')`, 'she falls, and the sky opens', 30_000);
  await until(host, `g.save.progress.flags.maera`, 'the host’s road moves on with them');
  ok('Maera, together');

  // ── Among the stars ──
  const [trial] = TRIALS;
  await go(host, 'stjernheim', 'start');
  await go(anna, 'stjernheim', 'start');
  await all(`${safe} ${stand(trial!.altar, trial!.floor)}`, [host, anna]);
  const paid = await all<number>(`return g.save.character.souls`, [host, anna]);
  await on(anna, `g.interact(g.ents.find((e) => e.id === 'star-trial-${trial!.id}'))`);
  await each([host, anna], `g.skyworks.trial?.shut && g.foes.some((f) => f.x > ${trial!.gates[0] * 16} && f.x < ${trial!.gates[1] * 16} && !f.dead)`, 'the trial shuts both in with its foes');
  await sleep(1200);
  await picture(anna, 'trial');
  await on(anna, `window.__kill = setInterval(() => { for (const f of g.foes) if (!f.dead && Math.abs(f.x - g.player.x) < 300) f.hit(20, f.facing, g.api); }, 200);`);
  await each([host, anna], `!g.skyworks.trial && g.save.progress.flags['stjern.trial.${trial!.id}']`, 'the trial is won by both', 40_000);
  await on(anna, `clearInterval(window.__kill)`);
  await until(bo, `g.save.progress.flags['stjern.trial.${trial!.id}']`, 'the third is told');
  await on(anna, `g.save.progress.flags['stjern.lens.0'] || g.skyworks.lightLens(0, g.ents.find((e) => e.id === 'star-lens-0'))`);
  const lens = await on<boolean>(anna, `return Boolean(g.skyworks.warden(0))`);
  must(lens, 'a lens stays shut while its warden stands');
  const lit = await on<string[]>(anna, `const t = setInterval(() => { const w = [0, 1, 2].map((i) => g.skyworks.warden(i)).find(Boolean); if (!w) return clearInterval(t); g.player.x = w.x - 40; g.player.y = w.y - 30; g.player.vy = 0; w.hit(20, w.facing, g.api); }, 60); return Object.keys(g.save.progress.flags).filter((k) => /lens/.test(k));`);
  await until(anna, `[0, 1, 2].every((i) => !g.skyworks.warden(i))`, 'the wardens fall');
  await on(anna, `for (const i of [0, 1, 2]) g.skyworks.lightLens(i, g.ents.find((e) => e.id === 'star-lens-' + i))`);
  await each(games, `g.skyworks.lensesLit === 3`, `the lenses are lit for all (${lit.join()})`);
  for (const [i, s] of [host, anna].entries()) must((await on<number>(s, `return g.save.character.souls + g.loot.pickups.filter((k) => k.kind === 'soul').length`)) > paid[i]!, 'each is paid for it');
  ok('a trial and three lenses among the stars, for everyone');

  await go(host, 'stjernheim', 'zenith');
  await go(anna, 'stjernheim', 'zenith');
  await all(`${safe} ${stand(DOME.gates[0] + 6, DOME.floor)}`, [host, anna]);
  await each([host, anna], `g.bossArena.arena === 'fight' && g.foes.find((f) => f.kind === 'sorenna').state !== 'sealed'`, 'Sorenna wakes for both');
  await sleep(2500);
  await picture(anna, 'sorenna');
  await on(anna, fell('sorenna'));
  await each([host, anna], `g.save.progress.flags.sorenna && g.bossArena.arena === 'won' && g.ents.some((e) => e.kind === 'portal')`, 'the sky turns again for both', 40_000);
  await until(bo, `g.save.progress.flags.sorenna`, 'and for the third');
  ok('Sorenna, together');

  // ── The golden memory ──
  await until(host, `g.portalAppearT >= 0.85 && g.fade.dir === 0`, 'the portal stands');
  await on(host, `g.enterAurelheim()`);
  await until(host, `g.area.id === 'aurelheim' && g.fade.dir === 0`, 'the host walks into the memory', 40_000);
  await until(anna, `g.together.others.get(0).shot.area === 'aurelheim'`, 'the host is seen to go');
  await on(anna, `g.goTo(0)`);
  await until(anna, `g.area.id === 'aurelheim' && g.fade.dir === 0 && g.foes.length > 5`, 'a friend follows into it from another realm', 40_000);
  // A barricade broken by one is broken for both.
  const bar = await on<string>(anna, `const b = g.auBarricades[0]; g.together.tell('barricade', b.id); g.breakBarricade(b); return b.id;`);
  await until(host, `g.auBarricades.find((b) => b.id === '${bar}').broken`, 'a barricade falls for both');
  // One waits at the door until the other is in sight.
  await all(`${safe} ${stand(250, 12)}`, [host, anna]);
  await until(host, `g.together.company.some((o) => o.body.x > 240 * 16)`, 'they meet at the door');
  await on(anna, stand(260, 12));
  await until(host, `g.together.company.some((o) => o.body.x > 257 * 16)`, 'one goes in');
  await on(host, stand(259, 12));
  await each([host, anna], `g.bossArena.arena === 'intro' && document.querySelector('.g-dialogue:not([hidden])')`, 'the king speaks to both');
  await picture(anna, 'king-speaks');
  const hear = (s: BrowserSession) => on(s, `for (let i = 0; i < 40 && g.ui.busy; i++) g.ui.advance();`);
  await hear(host);
  await sleep(700);
  must((await on<string>(anna, `return g.bossArena.arena`)) === 'intro', 'he waits until both have heard him');
  await hear(anna);
  await each([host, anna], `g.bossArena.arena === 'fight'`, 'and draws his sword');
  await sleep(3000);
  for (const [i, s] of [host, anna].entries()) await picture(s, `aldric-${i}`);
  // Shoved all the way back to the gate they are still inside, and he does not go back to his rest.
  await all(stand(255, 12), [host, anna]);
  await sleep(3400);
  must((await all<string>(`return g.bossArena.arena`, [host, anna])).every((a) => a === 'fight'), 'whoever is pushed back to the gate is still in the fight');
  // One falls and rises while the other stands: the memory goes on.
  await on(anna, `${mortal} g.combat.hp = 1; g.combat.hurtPlayer(3, g.player.x + 9);`);
  await until(anna, `g.combat.dying`, 'one falls');
  await until(anna, `!g.combat.dying && g.fade.dir === 0 && g.area.id === 'aurelheim'`, 'and rises at the shrine', 30_000);
  must(!(await on<boolean>(host, `return Boolean(g.defeatSeq)`)), 'the memory has not ended');
  await all(`${safe} ${stand(260, 12)}`, [anna]);
  await until(anna, `g.bossArena.arena === 'fight' && g.bossArena.gates.get(254).closed`, 'and comes back into the fight');
  await on(anna, `const t = setInterval(() => { const f = g.aldric; if (g.defeatSeq || !f) clearInterval(t); else f.hit(Math.ceil(f.maxHp * 0.02), 1, g.api); }, 60);`);
  await each([host, anna], `g.aldric.bossPhase >= 2`, 'his second half, for both', 40_000);
  await each([host, anna], `g.defeatSeq`, 'the memory ends for both together', 60_000);
  await picture(anna, 'fallen');
  // Each hears him out in their own time.
  await all(`setInterval(() => { if (g.defeatSeq && g.ui.busy) g.ui.advance(); }, 400);`, [host, anna]);
  await each([host, anna], `g.save.progress.flags.aurelheimCompleted`, 'and both have stood before him', 90_000);
  await each([host, anna], `!g.defeatSeq && g.area.id !== 'aurelheim' && g.fade.dir === 0`, 'and both wake from it', 60_000);
  await until(bo, `g.save.progress.flags.aurelheimCompleted`, 'the third hears of it');
  ok('King Aldric waits for both to hear him, one falls and rises while the other stands, and the memory ends for both');

  // ── Home ──
  const earned = await on<{ souls: number; xp: number }>(bo, `return { souls: g.save.character.souls, xp: g.save.progress.xp.total }`);
  await on(host, `g.exit()`);
  for (const s of [anna, bo]) await s.waitFor(`!document.querySelector('[data-title]').hidden`, 'back at the title', 20_000);
  const stored = (s: BrowserSession) => s.cdp.evaluate<{ souls: number; xp: number; road: string }>(`(() => { const j = JSON.parse(localStorage.getItem('yf:adventure')); return { souls: j.character.souls, xp: j.progress.xp.total, road: Object.keys(j.progress.flags).filter((k) => j.progress.flags[k]).sort().join() }; })()`);
  const [h, , b] = await Promise.all(games.map(stored));
  must(/guardian/.test(h!.road) && /maera/.test(h!.road) && /sorenna/.test(h!.road) && /aurelheimCompleted/.test(h!.road), `the host keeps the road: ${h!.road}`);
  must(b!.road === 'way.w' && b!.souls === earned.souls && b!.xp === earned.xp, `the guest comes home as ${JSON.stringify(b)}, having earned ${JSON.stringify(earned)}`);
  ok('the host keeps the road they opened; a guest goes home with what they earned, their own road where it was');
  for (const s of games) s.assertNoErrors('the courts');
});
finish('the story’s great fights together');
