/**
 * Performance benchmark (T-012): plays the five benchmark scenes of
 * docs/production/PERFORMANCE_STANDARDS.md in the real game loop of a dev build,
 * in headless Chromium/Edge at 1280×720, first at full speed and then with the
 * CPU throttled 4× (the low-end proxy), and prints frame, update and render times
 * against the proposed budgets, plus the time a save write takes.
 *
 * Usage:
 *   npm run perf                              # 3 s warm-up + 30 s per scene, both speeds (about 6 minutes)
 *   npm run perf -- --seconds 10              # shorter scenes (5 to 45 s)
 *   npm run perf -- --scene guardian,aldric   # only some scenes: town, cloister, guardian, silent, aldric
 *
 * A scripted player walks, jumps and dashes through each scene and never falls.
 * The script exits 1 when a scene is not what it should be (the wrong place, a
 * boss out of its phase, a stopped loop, no foes at work), when `loop.perf`
 * disagrees with the frames it timed, when the throttle does not take, or on any
 * page error. It reports numbers over budget without failing: the budgets are
 * still proposed.
 */
import { cpus, totalmem, version } from 'node:os';
import { beginFromTitle, sleep, withBrowserSession, type BrowserSession } from './lib/cdp.ts';

const WARMUP_S = 3;
const DEFAULT_SECONDS = 30;
const VIEWPORT = { width: 1280, height: 720 };
const SEED = 20261212;
const THROTTLE = 4;
/** Proposed budgets (ms) from docs/production/PERFORMANCE_STANDARDS.md. */
const BUDGET = { update: 3, render: 6, worst: 33, save: 2 };
/** How long the bare frame clock is timed before and after each scene (ms). */
const CLOCK_MS = 2000;
/** A frame interval this many times the bare clock's counts as dropped. */
const DROPPED = 1.5;
/** The frame rate holds when the game keeps this share of the slower clock's rate… */
const PACE = 0.95;
/** …and drops at most this share of its frames. */
const DROP_SHARE = 0.01;
const SAVE_WRITES = 200;

const SCENES = [
  { id: 'town', label: 'Kingdom: the town' },
  { id: 'cloister', label: 'Crypt: the Broken Cloister' },
  { id: 'guardian', label: "Crypt: the Guardian's phase two" },
  { id: 'silent', label: 'Aurelheim: the Silent Kingdom' },
  { id: 'aldric', label: "Aurelheim: Aldric's Phase II" },
] as const;
type Scene = (typeof SCENES)[number];

/** What the page returns for one scene. */
interface SceneRun {
  frames: number;
  seconds: number;
  intervals: number[];
  updates: number[];
  steps: number[];
  renders: number[];
  cpu: number[];
  ema: { frame: number; update: number; render: number };
  perf: { frame: number; update: number; render: number; worst: number };
  running: boolean;
  problems: string[];
  seen: Record<string, number>;
}

interface SceneResult {
  label: string;
  cpu: string;
  frames: number;
  fps: number;
  clock: number;
  update: number;
  updateP99: number;
  render: number;
  renderP99: number;
  worst: number;
  dropped: number;
  seen: Record<string, number>;
}

function parseArgs(): { seconds: number; scenes: Scene[] } {
  const value = (flag: string): string | undefined => {
    const i = process.argv.indexOf(flag);
    return i < 0 ? undefined : process.argv[i + 1];
  };
  const s = value('--seconds');
  const seconds = s === undefined ? DEFAULT_SECONDS : Number(s);
  // At least 5 s, so every scene shows its foes at work; at most 45 s, so Aldric's 55 s Phase II patience never ends his duel.
  if (!Number.isFinite(seconds) || seconds < 5 || seconds > 45) throw new Error('--seconds takes a number from 5 to 45');
  const ids = value('--scene')?.split(',') ?? SCENES.map((scene) => scene.id);
  const scenes = ids.map((id) => {
    const scene = SCENES.find((x) => x.id === id);
    if (!scene) throw new Error(`unknown scene "${id}": use ${SCENES.map((x) => x.id).join(', ')}`);
    return scene;
  });
  return { seconds, scenes };
}

const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
function quantile(xs: number[], q: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))];
}
const ms = (v: number): string => v.toFixed(2);

/**
 * Runs in the page once per pass. Game's loop calls `this.update()` and `this.render()`, so wrapping them on the
 * instance times exactly what `loop.perf` times. The scenes enter their areas through Game's own methods.
 */
const HARNESS = String.raw`(async () => {
  const g = window.__game;
  const { createRng } = await import('/src/game/engine/rng.ts');
  const T = 16;
  const DT = 1 / 60;
  const proto = Object.getPrototypeOf(g);
  let bot = null;
  let watch = null;
  let need = {};
  let rec = null;

  g.update = function (dt) {
    const t0 = performance.now();
    if (bot) bot();
    proto.update.call(this, dt);
    if (rec) {
      rec.frameUpdate += performance.now() - t0;
      rec.frameSteps++;
    }
  };
  g.render = function (alpha) {
    const t0 = performance.now();
    proto.render.call(this, alpha);
    const r = rec;
    if (!r) return;
    const t1 = performance.now();
    if (r.lastT !== null) r.intervals.push(t0 - r.lastT);
    r.lastT = t0;
    // The loop averages after this returns, so these are the previous frame's values.
    const p = g.loop.perf;
    r.ema.frame += p.frame;
    r.ema.update += p.update;
    r.ema.render += p.render;
    r.emaN++;
    if (watch && r.problems.length < 5) {
      const problem = watch(r.seen);
      if (problem) r.problems.push('frame ' + (r.renders.length + 1) + ': ' + problem);
    }
    r.updates.push(r.frameUpdate);
    r.steps.push(r.frameSteps);
    r.renders.push(t1 - t0);
    r.cpu.push(r.frameUpdate + performance.now() - t0);
    r.frameUpdate = 0;
    r.frameSteps = 0;
  };

  const step = (n) => {
    for (let i = 0; i < n; i++) g.update(DT);
  };
  const settle = () => {
    g.fade = { a: 0, dir: 0, then: null };
    g.transitioning = false;
    g.player.grounded = true;
    g.player.vx = 0;
  };
  const centre = () => g.player.x + g.player.w / 2;
  const inside = (left, right) => centre() >= left && centre() <= right;
  const count = (seen, key) => {
    seen[key] = (seen[key] ?? 0) + 1;
  };
  const most = (seen, key, n) => {
    if (!(key in seen) || n > seen[key]) seen[key] = n;
  };
  /** Counts each new wind-up of a foe's attack. */
  const windUps = (foe) => {
    let last = foe.state;
    return (seen) => {
      if (foe.state !== last && foe.state.endsWith('Wind')) count(seen, 'attacks');
      last = foe.state;
    };
  };
  /** The checks every scene makes on every frame. */
  const playing = () => {
    if (!g.loop.isRunning) return 'the loop stopped';
    if (g.ui.busy) return 'a panel or dialogue is open';
    if (g.combat.dying || g.defeatSeq) return 'the player fell';
    if (g.transitioning || g.fade.dir !== 0) return 'an area transition started';
    return null;
  };

  /** Walks between two x positions, jumping now and then and dashing now and then. Never falls. */
  const patrol = (left, right) => {
    let dir = 1;
    let lastX = centre();
    let stuck = 0;
    let n = 0;
    let jump = 0;
    return () => {
      g.combat.hp = g.maxHp;
      const x = centre();
      if (dir > 0 && x >= right) dir = -1;
      else if (dir < 0 && x <= left) dir = 1;
      if (Math.abs(x - lastX) >= 0.01) stuck = 0;
      else if (++stuck > 30) {
        dir = -dir;
        stuck = 0;
      }
      lastX = x;
      const down = g.input.down;
      down.delete('left');
      down.delete('right');
      down.add(dir > 0 ? 'right' : 'left');
      n++;
      if (n % 100 === 0) {
        jump = 14;
        g.input.pressed.add('jump');
      }
      if (jump > 0) {
        down.add('jump');
        jump--;
      } else down.delete('jump');
      if (n % 230 === 115) g.input.pressed.add('dash');
    };
  };

  const toAurelheim = async () => {
    // The harness way in (TESTING_AND_QA): the portal past Stjernheim, then Game's own enterAurelheim().
    g.save.progress.flags.guardian = true;
    g.save.progress.flags.maera = true;
    g.save.progress.flags.sorenna = true;
    g.enter('stjernheim', 'memory', false);
    g.portalAppearT = 1;
    settle();
    g.enterAurelheim();
    const t0 = performance.now();
    while (g.area.id !== 'aurelheim' || g.transitioning) {
      if (performance.now() - t0 > 15000) throw new Error('Aurelheim did not load within 15 s');
      step(1);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    settle();
  };

  const scenes = {
    town: async () => {
      g.enter('kingdom', 'smith', false);
      settle();
      bot = patrol(50 * T, 98 * T);
      const camStart = g.cam.x;
      watch = (seen) => {
        most(seen, 'cameraTravel', Math.round(Math.abs(g.cam.x - camStart)));
        if (g.area.id !== 'kingdom') return 'left the kingdom (' + g.area.id + ')';
        if (!inside(48 * T, 100 * T)) return 'left the town (x ' + Math.round(centre()) + ')';
        return playing();
      };
      need = { cameraTravel: 160 };
    },
    cloister: async () => {
      g.save.progress.flags.guardian = false;
      g.save.progress.flags.ossuary = false;
      g.enter('crypt', 'cloister', false);
      settle();
      bot = patrol(78 * T, 102 * T);
      watch = (seen) => {
        const crows = g.foes.filter((f) => f.kind === 'crow' && !f.dead);
        most(seen, 'crows', crows.length);
        if (crows.some((f) => f.state === 'dive')) count(seen, 'crowDiveFrames');
        if (g.area.id !== 'crypt') return 'left the crypt (' + g.area.id + ')';
        if (!inside(74 * T, 104 * T)) return 'left the cloister (x ' + Math.round(centre()) + ')';
        return playing();
      };
      need = { crows: 1, crowDiveFrames: 1 };
    },
    guardian: async () => {
      g.save.progress.flags.guardian = false;
      g.enter('crypt', 'shrine2', false);
      settle();
      // Cross the arena's trigger as a player would: the gate falls and the Guardian rises.
      g.input.down.add('right');
      for (let i = 0; i < 600 && g.bossArena.arena !== 'fight'; i++) step(1);
      g.input.down.clear();
      const boss = g.bossArena.boss;
      if (g.bossArena.arena !== 'fight' || !boss) throw new Error('guardian: the fight did not start (arena ' + g.bossArena.arena + ')');
      for (let i = 0; i < 600 && !boss.hurtbox(); i++) step(1);
      // Blows until it crosses into phase two and roars, as in play.
      for (let i = 0; i < 400 && !boss.phase2 && !boss.dead; i++) boss.hit(1, 1, g.api);
      if (!boss.phase2 || boss.dead) throw new Error('guardian: phase two did not start');
      const [gEnt, gExit] = g.area.arena.gates;
      bot = patrol((gEnt + 2) * T, (gExit - 2) * T);
      const attacks = windUps(boss);
      watch = (seen) => {
        attacks(seen);
        most(seen, 'shockwaves', g.bossArena.shocks.length);
        if (g.bossArena.arena !== 'fight') return 'the fight ended (' + g.bossArena.arena + ')';
        if (!boss.phase2 || boss.dead) return 'the Guardian left phase two';
        if (!inside(gEnt * T, gExit * T)) return 'left the arena (x ' + Math.round(centre()) + ')';
        return playing();
      };
      need = { attacks: 2 };
    },
    silent: async () => {
      if (g.area.id !== 'aurelheim') await toAurelheim();
      g.enter('aurelheim', 'au-town', false);
      settle();
      bot = patrol(118 * T, 177 * T);
      watch = (seen) => {
        most(seen, 'foesNear', g.foes.filter((f) => !f.dead && f.x > g.cam.x - 200 && f.x < g.cam.x + g.r.w + 200).length);
        most(seen, 'arrows', g.auProjectiles.filter((p) => p.kind === 'arrow').length);
        if (g.area.id !== 'aurelheim') return 'left Aurelheim (' + g.area.id + ')';
        if (!inside(116 * T, 183 * T)) return 'left the Silent Kingdom (x ' + Math.round(centre()) + ')';
        return playing();
      };
      need = { foesNear: 2 };
    },
    aldric: async () => {
      if (g.area.id !== 'aurelheim') await toAurelheim();
      g.enter('aurelheim', 'court', false);
      settle();
      const king = g.aldric;
      if (!king) throw new Error('aldric: King Aldric is missing');
      // Walk across the court's trigger: his speech, then the fight.
      g.input.down.add('right');
      for (let i = 0; i < 300 && g.bossArena.arena === 'idle'; i++) step(1);
      g.input.down.clear();
      if (g.bossArena.arena !== 'intro' || !g.ui.busy) throw new Error('aldric: his speech did not start (arena ' + g.bossArena.arena + ')');
      g.ui.endDialogue();
      step(30);
      king.triggerPhase2(g.api);
      if (g.ui.busy) g.ui.endDialogue();
      for (let i = 0; i < 600 && king.state === 'phase2Shift'; i++) step(1);
      if (king.bossPhase !== 2) throw new Error('aldric: Phase II did not start');
      bot = patrol(256 * T, 277 * T);
      const attacks = windUps(king);
      watch = (seen) => {
        attacks(seen);
        if (g.auProjectiles.length + g.auBeams.length + g.auRunes.length > 0) count(seen, 'hazardFrames');
        most(seen, 'orbs', g.auProjectiles.length);
        most(seen, 'beams', g.auBeams.length);
        most(seen, 'runes', g.auRunes.length);
        if (g.bossArena.arena !== 'fight') return 'the fight ended (' + g.bossArena.arena + ')';
        if (king.bossPhase !== 2) return 'Aldric left Phase II (phase ' + king.bossPhase + ')';
        if (!inside(254 * T, 279 * T)) return 'left the court (x ' + Math.round(centre()) + ')';
        return playing();
      };
      need = { attacks: 2, hazardFrames: 1 };
    },
  };

  window.__perf = {
    async setup(id) {
      g.loop.stop();
      bot = null;
      watch = null;
      rec = null;
      // Every scene rolls the same spawns and choices, whatever ran before it.
      g.rng = createRng(${SEED});
      if (g.ui.dialogueState) g.ui.endDialogue();
      if (g.ui.busy) g.ui.closePanel();
      g.input.clear();
      g.combat.hp = g.maxHp;
      g.combat.dying = null;
      g.defeatSeq = null;
      g.awakeningT = 0;
      g.sitting = false;
      g.resting = 0;
      settle();
      await scenes[id]();
      return g.r.w + '×' + g.r.h;
    },
    /** The browser's bare frame rate, with the game's loop stopped. */
    clock(ms) {
      return new Promise((resolve) => {
        const ts = [];
        const tick = (t) => {
          ts.push(t);
          if (t - ts[0] < ms) requestAnimationFrame(tick);
          else resolve((ts.length - 1) / ((ts[ts.length - 1] - ts[0]) / 1000));
        };
        requestAnimationFrame(tick);
      });
    },
    warm() {
      Object.assign(g.loop.perf, { frame: 0, update: 0, render: 0, worst: 0 });
      g.loop.start();
    },
    begin() {
      // The worst frame is per scene (PERFORMANCE_STANDARDS).
      g.loop.perf.worst = 0;
      rec = {
        t0: performance.now(),
        lastT: null,
        intervals: [],
        updates: [],
        steps: [],
        renders: [],
        cpu: [],
        frameUpdate: 0,
        frameSteps: 0,
        ema: { frame: 0, update: 0, render: 0 },
        emaN: 0,
        problems: [],
        seen: {},
      };
    },
    end() {
      const r = rec;
      rec = null;
      const running = g.loop.isRunning;
      g.loop.stop();
      bot = null;
      watch = null;
      g.input.clear();
      for (const [key, min] of Object.entries(need)) {
        const got = r.seen[key] ?? 0;
        if (!(got >= min)) r.problems.push('saw ' + got + ' ' + key + ', at least ' + min + ' expected');
      }
      const n = Math.max(1, r.emaN);
      return {
        frames: r.renders.length,
        seconds: (performance.now() - r.t0) / 1000,
        intervals: r.intervals,
        updates: r.updates,
        steps: r.steps,
        renders: r.renders,
        cpu: r.cpu,
        ema: { frame: r.ema.frame / n, update: r.ema.update / n, render: r.ema.render / n },
        perf: { ...g.loop.perf },
        running,
        problems: r.problems,
        seen: r.seen,
      };
    },
    /** Times Game's own SaveManager writing the current save. */
    saveWrites(n) {
      const times = [];
      for (let i = 0; i < n; i++) {
        g.saves.markDirty();
        const t0 = performance.now();
        const ok = g.saves.flush();
        times.push(performance.now() - t0);
        if (!ok) throw new Error('a save write failed');
      }
      return { times, chars: (localStorage.getItem('yf:adventure') ?? '').length };
    },
    /** A fixed workload's time, to check the CPU throttle. */
    bench() {
      const runs = [];
      for (let k = 0; k < 3; k++) {
        const t0 = performance.now();
        let x = 0;
        for (let i = 0; i < 4e6; i++) x += Math.sqrt(i + k);
        runs.push(performance.now() - t0 + (x < 0 ? 1 : 0));
      }
      return runs.sort((a, b) => a - b)[1];
    },
  };
  return true;
})()`;

function summarise(label: string, cpu: string, run: SceneRun, clock: number): { result: SceneResult; problems: string[] } {
  const problems = [...run.problems];
  const steps = run.steps.reduce((a, b) => a + b, 0);
  const result: SceneResult = {
    label,
    cpu,
    frames: run.frames,
    fps: run.frames / run.seconds,
    clock,
    update: steps ? run.updates.reduce((a, b) => a + b, 0) / steps : 0,
    updateP99: quantile(run.updates.filter((_, i) => run.steps[i] === 1), 0.99),
    render: mean(run.renders),
    renderP99: quantile(run.renders, 0.99),
    worst: run.perf.worst,
    dropped: run.intervals.filter((v) => v > (DROPPED * 1000) / clock).length,
    seen: run.seen,
  };
  if (!run.running) problems.push('the loop was not running at the end');
  if (run.frames < run.seconds * 10) problems.push(`only ${run.frames} frames in ${run.seconds.toFixed(1)} s`);
  // loop.perf must read true: its moving averages match the frames' own timings, and its worst frame is this scene's.
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.05 + 0.1 * b;
  const check = (name: string, got: number, want: number) => {
    if (!near(got, want)) problems.push(`loop.perf.${name} averaged ${ms(got)} ms, the frames ${ms(want)} ms`);
  };
  check('frame', run.ema.frame, mean(run.intervals));
  check('update', run.ema.update, mean(run.updates));
  check('render', run.ema.render, mean(run.renders));
  const worst = Math.max(0, ...run.cpu);
  if (run.perf.worst < worst - 0.15 || run.perf.worst > worst + 2 + 0.25 * worst) {
    problems.push(`loop.perf.worst is ${ms(run.perf.worst)} ms, the scene's worst frame ${ms(worst)} ms`);
  }
  return { result, problems };
}

function overBudget(r: SceneResult): string[] {
  const over: string[] = [];
  // Headless frames follow the browser's own clock, not a display: the frame rate holds when the game keeps its pace.
  if (r.fps < r.clock * PACE || r.dropped > r.frames * DROP_SHARE) over.push(`frame rate (${r.fps.toFixed(1)} fps on a ${r.clock.toFixed(1)} Hz clock)`);
  if (r.update > BUDGET.update) over.push('update');
  if (r.render > BUDGET.render) over.push('render');
  if (r.worst > BUDGET.worst) over.push('worst frame');
  return over;
}

/** Boots a fresh game, then plays each scene at one CPU speed. */
async function pass(session: BrowserSession, rate: number, scenes: Scene[], seconds: number, failures: string[]): Promise<SceneResult[]> {
  const { cdp, baseUrl, assertNoErrors, waitFor } = session;
  const cpu = `${rate}×`;
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await cdp.send('Page.navigate', { url: baseUrl });
  await waitFor(`document.readyState === 'complete' && Boolean(document.querySelector('[data-start]'))`, 'title screen');
  // Cleared only now: the page just left saved the game on pagehide.
  await cdp.evaluate<void>(`try { localStorage.removeItem('yf:adventure'); localStorage.removeItem('yf:ach'); } catch {}`);
  await beginFromTitle(cdp, waitFor);
  await waitFor(
    `Boolean(window.__game) && Boolean(document.querySelector('[data-adv-loading]')?.hidden) && window.__game.loop.isRunning`,
    'game mounted',
  );
  await cdp.evaluate<boolean>(HARNESS);
  assertNoErrors('harness');
  // The first frames after a load come slow, so let them pass before the clock is timed.
  await cdp.evaluate<number>(`window.__perf.clock(1000)`);
  if (rate !== 1) {
    const before = await cdp.evaluate<number>(`window.__perf.bench()`);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const slowed = (await cdp.evaluate<number>(`window.__perf.bench()`)) / before;
    console.log(`perf: CPU throttled ${cpu} (a fixed workload took ${slowed.toFixed(2)}× as long)`);
    if (slowed < rate * 0.6) failures.push(`the ${cpu} CPU throttle did not take (a fixed workload took ${slowed.toFixed(2)}× as long)`);
  }
  const results: SceneResult[] = [];
  for (const scene of scenes) {
    const view = await cdp.evaluate<string>(`window.__perf.setup('${scene.id}')`);
    // The browser's own frame rate drifts (on Windows it has run at 60 and at 56.6 Hz), so time it on both sides.
    const before = await cdp.evaluate<number>(`window.__perf.clock(${CLOCK_MS})`);
    await cdp.evaluate<void>(`window.__perf.warm()`);
    await sleep(WARMUP_S * 1000);
    await cdp.evaluate<void>(`window.__perf.begin()`);
    await sleep(seconds * 1000);
    const run = await cdp.evaluate<SceneRun>(`window.__perf.end()`);
    const clock = Math.min(before, await cdp.evaluate<number>(`window.__perf.clock(${CLOCK_MS})`));
    assertNoErrors(scene.label);
    const { result, problems } = summarise(scene.label, cpu, run, clock);
    results.push(result);
    for (const p of problems) failures.push(`[${cpu}] ${scene.label}: ${p}`);
    const over = overBudget(result);
    console.log(
      `  [${cpu}] ${scene.label.padEnd(32)} ${result.fps.toFixed(1)} fps (clock ${clock.toFixed(1)}) · update ${ms(result.update)} ms/step` +
        ` · render ${ms(result.render)} ms · worst ${ms(result.worst)} ms · ${result.dropped} dropped · ` +
        `${over.length ? `OVER BUDGET: ${over.join(', ')}` : 'within budget'}${problems.length ? ' · FAILED' : ''} (${view}, ${JSON.stringify(result.seen)})`,
    );
  }
  const save = await cdp.evaluate<{ times: number[]; chars: number }>(`window.__perf.saveWrites(${SAVE_WRITES})`);
  const saveMean = mean(save.times);
  console.log(
    `  [${cpu}] save write: ${ms(saveMean)} ms average, ${ms(Math.max(...save.times))} ms worst, ${SAVE_WRITES} writes of ${save.chars} characters` +
      ` · ${saveMean <= BUDGET.save ? 'within budget' : 'OVER BUDGET'}`,
  );
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return results;
}

async function main(): Promise<void> {
  const { seconds, scenes } = parseArgs();
  const startedAt = Date.now();
  const failures: string[] = [];
  const results: SceneResult[] = [];

  await withBrowserSession('feiliheim-perf-', async (session) => {
    const { cdp, browserPath } = session;
    const browser = (await cdp.send('Browser.getVersion')) as { product?: string };
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...VIEWPORT, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.navigate', { url: 'about:blank' });
    const gpu = await cdp.evaluate<string>(`(() => {
      const gl = document.createElement('canvas').getContext('webgl');
      const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    })()`);
    const host = cpus();
    console.log(`perf: ${browser.product ?? 'browser'}, headless (${browserPath})`);
    console.log(`perf: ${host[0]?.model.trim() ?? 'unknown CPU'}, ${host.length} threads, ${Math.round(totalmem() / 2 ** 30)} GB, ${version()}`);
    console.log(`perf: GPU ${gpu}${/swiftshader|llvmpipe|software/i.test(gpu) ? ' — SOFTWARE RENDERING, so these numbers do not stand for this PC' : ''}`);
    console.log(`perf: ${VIEWPORT.width}×${VIEWPORT.height}, ${WARMUP_S} s warm-up + ${seconds} s per scene, seed ${SEED}`);
    for (const rate of [1, THROTTLE]) results.push(...(await pass(session, rate, scenes, seconds, failures)));
  });

  console.log('');
  console.log('| Scene | CPU | fps (clock) | Update, ms per step (p99) | Render, ms (p99) | Worst frame, ms | Dropped |');
  console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const r of results) {
    console.log(
      `| ${r.label} | ${r.cpu} | ${r.fps.toFixed(1)} (${r.clock.toFixed(1)}) | ${ms(r.update)} (${ms(r.updateP99)}) | ${ms(r.render)} (${ms(r.renderP99)}) | ${ms(r.worst)} | ${r.dropped} |`,
    );
  }
  console.log('');
  if (failures.length) {
    console.error(`perf: FAILED — ${failures.length} problem(s):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exitCode = 1;
    return;
  }
  console.log(`perf: ${scenes.length} scene(s) at 1× and ${THROTTLE}× measured in ${((Date.now() - startedAt) / 1000).toFixed(1)} s`);
}

main().catch((err) => {
  console.error(`perf: FAILED — ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
