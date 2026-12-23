/**
 * Node unit tests for WorldRenderer, frameKey and tileHash (T-028, D-032).
 * Drives WorldRenderer directly with recording fakes for Renderer/ctx,
 * Lighting, systems, CanvasFactory, a real Feel, hand-made AreaDefs and real
 * crypt() — taking atlas rects from FRAMES rather than copying numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FRAMES } from '../src/generated/atlas.ts';
import { BLADE, PLAYER_BODY } from '../src/game/data/player.ts';
import { LEVELUP_FX } from '../src/game/data/xp.ts';
import { Feel } from '../src/game/engine/feel.ts';
import type { Particles, Renderer } from '../src/game/engine/core.ts';
import type { Body } from '../src/game/engine/physics.ts';
import type { Lighting } from '../src/game/engine/light.ts';
import type { Foe } from '../src/game/combat/foes.ts';
import type { Light } from '../src/game/combat/types.ts';
import type { AreaDef, EntityDef } from '../src/game/world/types.ts';
import { crypt } from '../src/game/world/crypt.ts';
import type { PlayerAttack, PlayerController } from '../src/game/systems/player.ts';
import type { PlayerCombat } from '../src/game/systems/combat.ts';
import type { Loot } from '../src/game/systems/pickups.ts';
import type { Traps } from '../src/game/systems/traps.ts';
import type { BossArena } from '../src/game/systems/arena.ts';
import type { AreaGrid } from '../src/game/systems/area.ts';
import type {
  AuBark,
  AuBarricade,
  AuBeam,
  AuProjectile,
  AuRuneZone,
  AuSlashArc,
  AuTimedGate,
  AurelheimBundle,
  DefeatSequence,
  KingAldric,
} from '../src/game/aurelheim/index.ts';
import {
  ECHO_FONT,
  WorldRenderer,
  frameKey,
  tileHash,
  type ChunkLayer,
  type Images,
  type RenderEntity,
  type WorldRendererHost,
} from '../src/game/systems/render.ts';

const T = 16;

interface FakeGradient {
  kind: 'linear' | 'radial';
  id: number;
  args: number[];
  stops: Array<[number, string]>;
  addColorStop(offset: number, color: string): void;
}

interface FakeCtx {
  log: string[];
  gradients: FakeGradient[];
  imageSmoothingEnabled: boolean;
  globalAlpha: number;
  fillStyle: string | FakeGradient;
  globalCompositeOperation: string;
  font: string;
  textAlign: string;
  drawImage(...args: unknown[]): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  fill(): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  rotate(a: number): void;
  scale(x: number, y: number): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): FakeGradient;
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): FakeGradient;
}

interface FakeCanvas {
  id: number;
  width: number;
  height: number;
  ctx: FakeCtx;
  getContext(type: '2d'): FakeCtx;
}

function makeFakeCtx(sharedLog?: string[], prefix = ''): FakeCtx {
  const log = sharedLog ?? [];
  const gradients: FakeGradient[] = [];
  let nextGrad = 1;
  let _alpha = 1;
  let _fill: string | FakeGradient = '#000';
  let _gco = 'source-over';
  let _font = '';
  let _align = 'start';
  const emit = (s: string) => log.push(prefix + s);
  const srcName = (s: unknown): string => {
    if (s && typeof s === 'object') {
      if ('__name' in s) return String((s as { __name: string }).__name);
      if ('id' in s && 'width' in s && 'height' in s) {
        const c = s as FakeCanvas;
        return `canvas#${c.id}(${c.width}x${c.height})`;
      }
    }
    return String(s);
  };
  return {
    log,
    gradients,
    imageSmoothingEnabled: true,
    get globalAlpha() {
      return _alpha;
    },
    set globalAlpha(v: number) {
      _alpha = v;
      emit(`alpha=${v}`);
    },
    get fillStyle() {
      return _fill;
    },
    set fillStyle(v: string | FakeGradient) {
      _fill = v;
      emit(`fillStyle=${typeof v === 'string' ? v : `${v.kind}Grad#${v.id}`}`);
    },
    get globalCompositeOperation() {
      return _gco;
    },
    set globalCompositeOperation(v: string) {
      _gco = v;
      emit(`gco=${v}`);
    },
    get font() {
      return _font;
    },
    set font(v: string) {
      _font = v;
      emit(`font=${v}`);
    },
    get textAlign() {
      return _align;
    },
    set textAlign(v: string) {
      _align = v;
      emit(`align=${v}`);
    },
    drawImage(...args: unknown[]) {
      emit(`drawImage(${srcName(args[0])},${args.slice(1).join(',')})`);
    },
    fillRect(x, y, w, h) {
      emit(`fillRect(${x},${y},${w},${h})`);
    },
    fillText(text, x, y) {
      emit(`fillText(${text},${x},${y})`);
    },
    beginPath() {
      emit('beginPath');
    },
    moveTo(x, y) {
      emit(`moveTo(${x},${y})`);
    },
    lineTo(x, y) {
      emit(`lineTo(${x},${y})`);
    },
    closePath() {
      emit('closePath');
    },
    fill() {
      emit('fill');
    },
    rect(x, y, w, h) {
      emit(`rect(${x},${y},${w},${h})`);
    },
    clip() {
      emit('clip');
    },
    save() {
      emit('save');
    },
    restore() {
      emit('restore');
    },
    translate(x, y) {
      emit(`translate(${x},${y})`);
    },
    setTransform(a, b, c, d, e, f) {
      emit(`setTransform(${a},${b},${c},${d},${e},${f})`);
    },
    clearRect(x, y, w, h) {
      emit(`clearRect(${x},${y},${w},${h})`);
    },
    rotate(a) {
      emit(`rotate(${a})`);
    },
    scale(x, y) {
      emit(`scale(${x},${y})`);
    },
    createLinearGradient(x0, y0, x1, y1) {
      const g: FakeGradient = {
        kind: 'linear',
        id: nextGrad++,
        args: [x0, y0, x1, y1],
        stops: [],
        addColorStop(offset, color) {
          g.stops.push([offset, color]);
          emit(`stop(linear#${g.id},${offset},${color})`);
        },
      };
      gradients.push(g);
      emit(`createLinearGradient(${x0},${y0},${x1},${y1})->linear#${g.id}`);
      return g;
    },
    createRadialGradient(x0, y0, r0, x1, y1, r1) {
      const g: FakeGradient = {
        kind: 'radial',
        id: nextGrad++,
        args: [x0, y0, r0, x1, y1, r1],
        stops: [],
        addColorStop(offset, color) {
          g.stops.push([offset, color]);
          emit(`stop(radial#${g.id},${offset},${color})`);
        },
      };
      gradients.push(g);
      emit(`createRadialGradient(${x0},${y0},${r0},${x1},${y1},${r1})->radial#${g.id}`);
      return g;
    },
  };
}

function makeImg(name: string, width = 128, height = 128): HTMLImageElement {
  return { __name: name, width, height, naturalWidth: width, naturalHeight: height } as unknown as HTMLImageElement;
}

function makeEnt(def: Partial<RenderEntity> & Pick<EntityDef, 'kind' | 'x' | 'y'>): RenderEntity {
  return {
    w: 16,
    h: 16,
    phase: 0,
    opened: false,
    read: false,
    openT: 0,
    done: false,
    lit: false,
    ...def,
  };
}

function makeArea(
  tiles: string[],
  opts?: Partial<Omit<AreaDef, 'tiles' | 'cols' | 'rows'>>,
): AreaDef {
  return {
    id: opts?.id ?? 'kingdom',
    name: opts?.name ?? 'Test Area',
    subtitle: opts?.subtitle ?? '',
    cols: tiles[0]?.length ?? 0,
    rows: tiles.length,
    tiles,
    outdoor: opts?.outdoor ?? false,
    theme: opts?.theme ?? 'kingdom',
    entities: opts?.entities ?? [],
    spawns: opts?.spawns ?? { start: 32 },
    dark: opts?.dark,
    sky: opts?.sky,
    arena: opts?.arena,
  };
}

const AU_FRAMES_FAKE: Record<string, readonly [number, number, number, number]> = {
  'au.grass-l': [10, 0, 16, 16],
  'au.grass-r': [26, 0, 16, 16],
  'au.grass-0': [42, 0, 16, 16],
  'au.grass-1': [58, 0, 16, 16],
  'au.grass-2': [74, 0, 16, 16],
  'au.earth-0': [10, 16, 16, 16],
  'au.earth-1': [26, 16, 16, 16],
  'au.earth-2': [42, 16, 16, 16],
  'au.cobble-0': [10, 32, 16, 16],
  'au.cobble-1': [26, 32, 16, 16],
  'au.cobble-2': [42, 32, 16, 16],
  'au.marble-0': [10, 48, 16, 16],
  'au.marble-1': [26, 48, 16, 16],
  'au.marble-2': [42, 48, 16, 16],
  'au.wall-0': [10, 64, 16, 16],
  'au.wall-1': [26, 64, 16, 16],
  'au.wall-2': [42, 64, 16, 16],
  'au.wall-3': [58, 64, 16, 16],
  'au.bridge': [10, 80, 16, 16],
  'au.ledge': [26, 80, 16, 16],
};

interface RenderRig {
  view: WorldRenderer;
  feel: Feel;
  body: Body;
  mainCtx: FakeCtx;
  events: string[];
  draws: Array<{ kind: 'draw' | 'drawFeet' | 'glow'; key: string; args: unknown[] }>;
  lightCalls: string[];
  createdCanvases: FakeCanvas[];
  r: { w: number; h: number; ctx: FakeCtx; hasKeys: Set<string> };
  pcState: { facing: 1 | -1; atk: PlayerAttack | null; drawCalls: unknown[][] };
  combatState: { hp: number; inv: number; hurtT: number; hurtFlash: number; dying: { t: number } | null };
  bladeHeadFn: (e: EntityDef) => [number, number, number];
  state: {
    area: AreaDef | undefined;
    ents: RenderEntity[];
    foes: Foe[];
    time: number;
    reduced: boolean;
    near: RenderEntity | null;
    uiBusy: boolean;
    isTouch: boolean;
    usingPad: boolean;
    cam: { x: number; y: number };
    prev: { x: number; y: number; cam: number; camY?: number };
    camFollows: boolean;
    portalAppearT: number;
    au: AurelheimBundle | null;
    auBarricades: AuBarricade[];
    auTimedGate: AuTimedGate | null;
    auProjectiles: AuProjectile[];
    auBeams: AuBeam[];
    auRunes: AuRuneZone[];
    auSlashes: AuSlashArc[];
    auBarks: AuBark[];
    aldric: KingAldric | null;
    defeatSeq: DefeatSequence | null;
    overwhelmFlash: number;
    fade: { a: number };
    fadeColor: string;
    echoText: string;
    echoAlpha: number;
    levelUpT: number | null;
  };
  makeAuBundle(): AurelheimBundle;
  clearLogs(): void;
}

function makeRig(opts?: { w?: number; h?: number; reduced?: boolean }): RenderRig {
  const events: string[] = [];
  const draws: RenderRig['draws'] = [];
  const lightCalls: string[] = [];
  const createdCanvases: FakeCanvas[] = [];
  const mainCtx = makeFakeCtx(events, 'ctx.');

  const hasKeys = new Set<string>([
    ...Object.keys(FRAMES),
    ...Object.keys(AU_FRAMES_FAKE),
    'au.fountain.0', 'au.fountain.1', 'au.fountain.2',
    'au.banner.0', 'au.banner.1', 'au.banner.2',
    'au.cherry.0', 'au.cherry.1',
    'au.oak.0', 'au.oak.1',
    'au.wheat.0', 'au.wheat.1',
    'prop.custom.0',
  ]);

  const rState = {
    w: opts?.w ?? 320,
    h: opts?.h ?? 216,
    ctx: mainCtx,
    hasKeys,
    has(k: string) {
      return hasKeys.has(k);
    },
    size(k: string) {
      return FRAMES[k] ?? [0, 0, 0, 0];
    },
    draw(key: string, x: number, y: number, flip?: boolean, alpha?: number, tint?: string) {
      draws.push({ kind: 'draw', key, args: [x, y, flip, alpha, tint] });
      events.push(`r.draw(${key},${x},${y},${flip ?? ''},${alpha ?? ''})`);
    },
    drawFeet(key: string, x: number, y: number, flip?: boolean, alpha?: number, tint?: string) {
      draws.push({ kind: 'drawFeet', key, args: [x, y, flip, alpha, tint] });
      events.push(`r.drawFeet(${key},${x},${y},${flip ?? ''},${alpha ?? ''})`);
    },
    glow(key: string, cx: number, cy: number, alpha: number) {
      draws.push({ kind: 'glow', key, args: [cx, cy, alpha] });
      events.push(`r.glow(${key},${cx},${cy},${alpha})`);
    },
  };

  const lightingFake = {
    begin(w: number, h: number, a: number) {
      const s = `L.begin(${w},${h},${a})`;
      lightCalls.push(s);
      events.push(s);
    },
    shaft(x0: number, x1: number, strength: number) {
      const s = `L.shaft(${x0},${x1},${strength})`;
      lightCalls.push(s);
      events.push(s);
    },
    light(x: number, y: number, radius: number, strength = 1) {
      const s = `L.light(${x},${y},${radius},${strength})`;
      lightCalls.push(s);
      events.push(s);
    },
    edge(x: number, y: number, len: number, strength: number) {
      const s = `L.edge(${x},${y},${len},${strength})`;
      lightCalls.push(s);
      events.push(s);
    },
    end() {
      const s = 'L.end';
      lightCalls.push(s);
      events.push(s);
    },
  };

  const fxFake = {
    draw(_ctx: unknown, camX: number, camY: number, t: number) {
      events.push(`fx.draw(${camX},${camY},${t})`);
    },
  };

  const pcState: RenderRig['pcState'] = { facing: 1, atk: null, drawCalls: [] };
  const pcFake = {
    get facing() {
      return pcState.facing;
    },
    get atk() {
      return pcState.atk;
    },
    draw(_r: unknown, camX: number, camY: number, px: number, py: number, blink: boolean, hurt: boolean) {
      pcState.drawCalls.push([camX, camY, px, py, blink, hurt]);
      events.push(`pc.draw(${camX},${camY},${px},${py},${blink},${hurt})`);
    },
  };

  const combatState: RenderRig['combatState'] = { hp: 5, inv: 0, hurtT: 0, hurtFlash: 0, dying: null };

  const lootFake = {
    drawPickups(_r: unknown, camX: number, camY: number, t: number) {
      events.push(`loot.drawPickups(${camX},${camY},${t})`);
    },
    drawGlows(_r: unknown, camX: number, camY: number, t: number) {
      events.push(`loot.drawGlows(${camX},${camY},${t})`);
    },
    addLights(_L: unknown, camX: number, camY: number) {
      lightCalls.push(`loot.addLights(${camX},${camY})`);
      events.push(`loot.addLights(${camX},${camY})`);
    },
  };

  let bladeHeadFn: (e: EntityDef) => [number, number, number] = (e) => [e.x + 12, e.y + 40, 0.4];
  const trapsFake = {
    bladeHead(e: EntityDef) {
      return bladeHeadFn(e);
    },
    drawSlabs(_r: unknown, camX: number, camY: number, reduced: boolean) {
      events.push(`traps.drawSlabs(${camX},${camY},${reduced})`);
    },
    drawRims(_L: unknown, camX: number, camY: number, w: number, rim: number) {
      const s = `traps.drawRims(${camX},${camY},${w},${rim})`;
      lightCalls.push(s);
      events.push(s);
    },
  };

  const gatesMap = new Map<number, { closed: boolean; k: number }>();
  const bossArenaFake = {
    gates: gatesMap,
    drawGates(_r: unknown, _arena: unknown, camX: number, camY: number) {
      events.push(`bossArena.drawGates(${camX},${camY})`);
    },
    drawShocks(_r: unknown, camX: number, camY: number) {
      events.push(`bossArena.drawShocks(${camX},${camY})`);
    },
    addShockLights(_L: unknown, camX: number, camY: number) {
      const s = `bossArena.addShockLights(${camX},${camY})`;
      lightCalls.push(s);
      events.push(s);
    },
  };

  const gridFake = {
    drawDynamicTiles(_r: unknown, _area: unknown, camX: number, camY: number, t: number, reduced: boolean) {
      events.push(`grid.drawDynamicTiles(${camX},${camY},${t},${reduced})`);
    },
    addWallLight(_L: unknown, camX: number, camY: number) {
      const s = `grid.addWallLight(${camX},${camY})`;
      lightCalls.push(s);
      events.push(s);
    },
    drawRims(_L: unknown, camX: number, camY: number, w: number, rim: number) {
      const s = `grid.drawRims(${camX},${camY},${w},${rim})`;
      lightCalls.push(s);
      events.push(s);
    },
  };

  const img: Images = {
    atlas: makeImg('atlas.png', 512, 512),
    riteFx: makeImg('rites.png', 2688, 320),
    castFx: makeImg('skill-casts.png', 1536, 1024),
    fenFx: makeImg('vesper-fx.png', 1536, 560),
    vesper: makeImg('vesper.png', 1920, 480),
    sky: makeImg('sky.png', 200, 128),
    far: makeImg('far.png', 200, 128),
    lights: makeImg('far-lights.png', 200, 128),
    mid: makeImg('mid.png', 200, 128),
    fog: makeImg('fog.png', 160, 64),
    padPrompt: makeImg('pad-prompt.png', 9, 9),
  };

  const feel = new Feel(Boolean(opts?.reduced));
  const body: Body = {
    x: 80,
    y: 12 * T - PLAYER_BODY.height,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: true,
  };

  const state: RenderRig['state'] = {
    area: undefined,
    ents: [],
    foes: [],
    time: 1.0,
    reduced: Boolean(opts?.reduced),
    near: null,
    uiBusy: false,
    isTouch: false,
    usingPad: false,
    cam: { x: 0, y: 24 },
    prev: { x: 80, y: 12 * T - PLAYER_BODY.height, cam: 0 },
    camFollows: false,
    portalAppearT: 1,
    au: null,
    auBarricades: [],
    auTimedGate: null,
    auProjectiles: [],
    auBeams: [],
    auRunes: [],
    auSlashes: [],
    auBarks: [],
    aldric: null,
    defeatSeq: null,
    overwhelmFlash: 0,
    fade: { a: 0 },
    fadeColor: '#050609',
    echoText: '',
    echoAlpha: 0,
    levelUpT: null,
  };

  let nextCanvasId = 1;
  const createCanvas = (width: number, height: number): HTMLCanvasElement => {
    const id = nextCanvasId++;
    const ctx = makeFakeCtx();
    const fc: FakeCanvas = {
      id,
      width,
      height,
      ctx,
      getContext() {
        return ctx;
      },
    };
    createdCanvases.push(fc);
    return fc as unknown as HTMLCanvasElement;
  };

  const host: WorldRendererHost = {
    get area() { return state.area; },
    get ents() { return state.ents; },
    get foes() { return state.foes; },
    get time() { return state.time; },
    get reduced() { return state.reduced; },
    get near() { return state.near; },
    get uiBusy() { return state.uiBusy; },
    get isTouch() { return state.isTouch; },
    get usingPad() { return state.usingPad; },
    get cam() { return state.cam; },
    get prev() { return state.prev; },
    get camFollows() { return state.camFollows; },
    get portalAppearT() { return state.portalAppearT; },
    get au() { return state.au; },
    get auBarricades() { return state.auBarricades; },
    get auTimedGate() { return state.auTimedGate; },
    get auProjectiles() { return state.auProjectiles; },
    get auBeams() { return state.auBeams; },
    get auRunes() { return state.auRunes; },
    get auSlashes() { return state.auSlashes; },
    get auBarks() { return state.auBarks; },
    get aldric() { return state.aldric; },
    get defeatSeq() { return state.defeatSeq; },
    get overwhelmFlash() { return state.overwhelmFlash; },
    get fade() { return state.fade; },
    get fadeColor() { return state.fadeColor; },
    get echoText() { return state.echoText; },
    get echoAlpha() { return state.echoAlpha; },
    get levelUpT() { return state.levelUpT; },
    createCanvas,
  };

  const view = new WorldRenderer(
    {
      r: rState as unknown as Renderer,
      lighting: lightingFake as unknown as Lighting,
      fx: fxFake as unknown as Particles,
      feel,
      body,
      pc: pcFake as unknown as PlayerController,
      combat: combatState as unknown as PlayerCombat,
      loot: lootFake as unknown as Loot,
      traps: trapsFake as unknown as Traps,
      bossArena: bossArenaFake as unknown as BossArena,
      grid: gridFake as unknown as AreaGrid,
      img,
      tileSize: T,
    },
    host,
  );

  const makeAuBundle = (): AurelheimBundle =>
    ({
      images: {
        sky: makeImg('au-sky.png'),
        far: makeImg('au-far.png'),
        mid: makeImg('au-mid.png'),
        palace: makeImg('au-palace.png'),
        atlas: makeImg('au-atlas.png', 512, 512),
      },
      frames: AU_FRAMES_FAKE,
      drawBackdrop(_r: unknown, _imgs: unknown, camX: number, camY: number, t: number, reduced: boolean) {
        events.push(`au.drawBackdrop(${camX},${camY},${t},${reduced})`);
      },
      drawDynamicTiles(_r: unknown, _area: unknown, camX: number, camY: number, t: number, reduced: boolean, bars: unknown, tg: unknown, gates: unknown) {
        events.push(`au.drawDynamicTiles(${camX},${camY},${t},${reduced},${bars === state.auBarricades},${tg === state.auTimedGate},${gates === gatesMap})`);
      },
      drawAmbientLife(_r: unknown, camX: number, camY: number, t: number, reduced: boolean) {
        events.push(`au.drawAmbientLife(${camX},${camY},${t},${reduced})`);
      },
      drawCombatFx(_r: unknown, camX: number, camY: number, t: number, p: unknown, b: unknown, ru: unknown, sl: unknown, bk: unknown) {
        events.push(`au.drawCombatFx(${camX},${camY},${t},${p === state.auProjectiles},${b === state.auBeams},${ru === state.auRunes},${sl === state.auSlashes},${bk === state.auBarks})`);
      },
    }) as unknown as AurelheimBundle;

  return {
    view,
    feel,
    body,
    mainCtx,
    events,
    draws,
    lightCalls,
    createdCanvases,
    r: rState,
    pcState,
    combatState,
    get bladeHeadFn() {
      return bladeHeadFn;
    },
    set bladeHeadFn(fn) {
      bladeHeadFn = fn;
    },
    state,
    makeAuBundle,
    clearLogs() {
      events.length = 0;
      draws.length = 0;
      lightCalls.length = 0;
      pcState.drawCalls.length = 0;
    },
  };
}

function makeFakeFoe(x: number, lightsToEmit: Light[] = [], tag = 'foe'): Foe {
  return {
    x,
    y: 12 * T,
    draw(_r: Renderer, camX: number, camY: number, t: number) {
      // Tag drawn via ctx comment-style fillRect? No — record directly in test via closure when needed.
      void _r; void camX; void camY; void t;
    },
    lights(out: Light[]) {
      for (const l of lightsToEmit) out.push(l);
    },
    tag,
  } as unknown as Foe;
}

test('render() early-returns before first area and executes every pass in exact order across all themes and isAu gating', () => {
  const rig = makeRig();

  // No area yet (resize() runs before enter()): must draw nothing.
  rig.view.render(1);
  assert.equal(rig.events.length, 0);

  // Build one helper foe that logs into rig.events when drawn.
  const logFoe = (x: number, name: string): Foe =>
    ({
      x,
      y: 12 * T,
      draw(_r: Renderer, camX: number, camY: number) {
        rig.events.push(`foe.draw(${name},${camX},${camY})`);
      },
      lights(out: Light[]) {
        out.push([x, 10 * T, 20, 0.5]);
      },
    }) as unknown as Foe;

  const sampleTiles = ['..........', '..........', '##########'];
  const backEnt = makeEnt({ kind: 'decor', x: 64, y: 12 * T, sprite: 'prop.bones', back: true });
  const frontEnt = makeEnt({ kind: 'torch', x: 96, y: 10 * T, back: false });

  // 1. Kingdom (outdoor): outdoor backdrop -> backEnt -> tile chunks -> dynamic tiles -> frontEnt -> pickups -> foes -> shocks -> pc -> fx -> lantern -> ent glows -> loot glows -> fog -> prompt -> vignette -> hurt -> flash -> fade -> echo
  rig.state.area = makeArea(sampleTiles, { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.view.buildCaches();
  rig.state.ents = [backEnt, frontEnt];
  rig.state.foes = [logFoe(100, 'dummy')];
  rig.state.near = frontEnt;
  rig.combatState.hurtFlash = 0.5;
  rig.state.overwhelmFlash = 0.4;
  rig.state.fade = { a: 0.3 };
  rig.state.echoText = 'Wake up.';
  rig.state.echoAlpha = 0.7;
  rig.clearLogs();
  rig.view.render(1);

  const idxOf = (sub: string) => {
    const i = rig.events.findIndex((e) => e.includes(sub));
    assert.ok(i >= 0, `expected event containing ${sub}`);
    return i;
  };
  const order = [
    idxOf('ctx.fillStyle=#0a0b11'), // 1. outdoor backdrop
    idxOf('r.drawFeet(prop.bones.0'), // 2. back entity
    idxOf('canvas#1('), // 3. the tile chunk in view
    idxOf('grid.drawDynamicTiles'), // 4a. grid dynamic tiles
    idxOf('traps.drawSlabs'), // 4b. slabs
    idxOf('bossArena.drawGates'), // 4c. gates
    idxOf('r.drawFeet(torch.'), // 5. front entity
    idxOf('loot.drawPickups'), // 7. pickups
    idxOf('foe.draw(dummy'), // 8. foes
    idxOf('bossArena.drawShocks'), // 9. shocks
    idxOf('pc.draw('), // 10. player
    idxOf('fx.draw('), // 11. particles
    idxOf('r.glow(glow.lantern'), // 13. lantern (no darkness in kingdom)
    idxOf('r.glow(glow.torch'), // 14. entity glow
    idxOf('loot.drawGlows'), // 15. loot glows
    idxOf('drawImage(fog.png'), // 16. fog
    idxOf('r.draw(prompt.1'), // 17. prompt
    idxOf('canvas#2('), // 18. dark vignette
    idxOf('canvas#3('), // 19. hurt vignette
    idxOf('ctx.fillStyle=#FFF5D4'), // 21. overwhelm flash
    idxOf('ctx.fillStyle=#050609'), // 22. fade
    idxOf('ctx.fillText(Wake up.'), // 23. echo text
  ];
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i] > order[i - 1], `pass ${i} (${order[i]}) must follow pass ${i - 1} (${order[i - 1]})`);
  }
  assert.equal(rig.lightCalls.length, 0, 'kingdom does not run crypt darkness');

  // 2. Crypt: crypt backdrop (moon, then the back wall's chunk) + darkness BEFORE lantern glow, no fog.
  rig.state.area = makeArea(sampleTiles, { id: 'crypt', theme: 'crypt', outdoor: false, dark: 0.66 });
  rig.view.buildCaches();
  rig.state.overwhelmFlash = 0;
  rig.state.fade = { a: 0 };
  rig.state.echoText = '';
  rig.combatState.hurtFlash = 0;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(idxOf('ctx.fillStyle=#08090d') < idxOf('r.drawFeet(prop.bones.0'));
  assert.ok(idxOf('L.begin(') < idxOf('L.end'));
  assert.ok(idxOf('L.end') < idxOf('r.glow(glow.lantern'));
  assert.ok(!rig.events.some((e) => e.includes('fog.png')), 'crypt draws no outdoor fog');

  // 3. Interior: interior backdrop (#0d0e14 + bricks + pillars + ceilGrad), no darkness, no fog.
  rig.state.area = makeArea(sampleTiles, { id: 'hall', theme: 'interior', outdoor: false });
  rig.view.buildCaches();
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(idxOf('ctx.fillStyle=#0d0e14') < idxOf('r.drawFeet(prop.bones.0'));
  assert.equal(rig.lightCalls.length, 0);

  // 4. Aurelheim with au === null: isAu is FALSE (falls back to outdoor backdrop, dynamic tiles, lantern, fog, dark vignette).
  rig.state.area = makeArea(sampleTiles, { id: 'aurelheim', theme: 'aurelheim', outdoor: true });
  rig.state.au = null;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.some((e) => e.includes('ctx.fillStyle=#0a0b11')), 'aurelheim without bundle falls back to outdoor backdrop');
  assert.ok(rig.events.some((e) => e.includes('r.glow(glow.lantern')), 'lantern drawn when au bundle not loaded');

  // 5. Aurelheim with au loaded: isAu is TRUE (calls all 4 bundle hooks in exact order, skips lantern, fog and dark vignette).
  rig.state.au = rig.makeAuBundle();
  rig.state.near = null;
  rig.view.buildCaches();
  rig.clearLogs();
  rig.view.render(1);
  const auOrder = [
    idxOf('au.drawBackdrop('),
    idxOf('r.drawFeet(prop.bones.0'),
    idxOf('au.drawDynamicTiles('),
    idxOf('r.drawFeet(torch.'),
    idxOf('au.drawAmbientLife('),
    idxOf('loot.drawPickups('),
    idxOf('foe.draw(dummy'),
    idxOf('bossArena.drawShocks('),
    idxOf('au.drawCombatFx('),
    idxOf('pc.draw('),
    idxOf('fx.draw('),
  ];
  for (let i = 1; i < auOrder.length; i++) {
    assert.ok(auOrder[i] > auOrder[i - 1], `au pass ${i} out of order`);
  }
  assert.ok(!rig.events.some((e) => e.includes('grid.drawDynamicTiles')), 'au uses bundle dynamic tiles');
  assert.ok(!rig.events.some((e) => e.includes('r.glow(glow.lantern')), 'no lantern in Aurelheim');
  assert.ok(!rig.events.some((e) => e.includes('fog.png')), 'no Feilheim fog in Aurelheim');
});

test('camera interpolation clamps alpha to [0, 1], honours both rounding modes and applies feel shake offset', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.state.prev = { x: 100.2, y: 150.4, cam: 40.3 };
  rig.body.x = 110.8;
  rig.body.y = 160.9;
  rig.state.cam = { x: 50.9, y: 24.6 };

  // alpha < 0 clamps to 0; alpha > 1 clamps to 1.
  rig.state.camFollows = false;
  rig.clearLogs();
  rig.view.render(-0.5);
  assert.deepEqual(rig.pcState.drawCalls[0], [Math.round(40.3), Math.round(24.6), 100.2, 150.4, false, false]);

  rig.clearLogs();
  rig.view.render(1.8);
  assert.deepEqual(rig.pcState.drawCalls[0], [Math.round(50.9), Math.round(24.6), 110.8, 160.9, false, false]);

  // Pick values where camFollows=true (round(px) - round(px - camF)) differs from camFollows=false (round(camF)):
  // px = 100.4, camF = 49.6 -> round(camF) = 50, whereas round(100.4) - round(50.8) = 100 - 51 = 49!
  rig.state.prev = { x: 100.4, y: 150, cam: 49.6 };
  rig.body.x = 100.4;
  rig.body.y = 150;
  rig.state.cam = { x: 49.6, y: 24.4 };

  rig.state.camFollows = false;
  rig.clearLogs();
  rig.view.render(0.5);
  assert.equal(rig.pcState.drawCalls[0][0], 50, 'camFollows=false rounds camF directly');

  rig.state.camFollows = true;
  rig.clearLogs();
  rig.view.render(0.5);
  assert.equal(rig.pcState.drawCalls[0][0], 49, 'camFollows=true keeps whole-pixel offset from rounded px');

  // Shake offset added to both camX and camY.
  rig.feel.shake(1.0);
  let t = 0.1;
  while (rig.feel.offset(t)[0] === 0 || rig.feel.offset(t)[1] === 0) t += 0.01;
  const [sx, sy] = rig.feel.offset(t);
  rig.state.time = t;
  rig.clearLogs();
  rig.view.render(0.5);
  assert.equal(rig.pcState.drawCalls[0][0], 49 + sx);
  assert.equal(rig.pcState.drawCalls[0][1], Math.round(24.4) + sy);
});

test('the vertical camera eases between steps, and a prev without camY holds the current height (T-053)', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.body.x = 100;
  rig.body.y = 150;
  rig.state.camFollows = false;
  rig.state.prev = { x: 100, y: 150, cam: 40, camY: 100 };
  rig.state.cam = { x: 40, y: 110 };
  rig.clearLogs();
  rig.view.render(0.5);
  assert.equal(rig.pcState.drawCalls[0][1], 105, 'halfway between the two steps');
  rig.clearLogs();
  rig.view.render(0.24);
  assert.equal(rig.pcState.drawCalls[0][1], 102, 'a quarter of the way, rounded');
  rig.state.prev = { x: 100, y: 150, cam: 40 };
  rig.clearLogs();
  rig.view.render(0.5);
  assert.equal(rig.pcState.drawCalls[0][1], 110, 'without camY: the current height');
});

test('gating covers prompt, wound sting sources, defeat haze/Aldric eyes, flash cap, fade, echo threshold and blink', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });

  // Prompt: door uses y - 42, non-door uses y - h - 6 but at least y - 38, over the wanderer's helm (T-172); bob = round(sin(t * 5) * 1.5); touch picks prompt.0; uiBusy hides it.
  const door = makeEnt({ kind: 'door', x: 100, y: 192, h: 30 });
  const sign = makeEnt({ kind: 'sign', x: 100, y: 192, h: 20 });
  rig.state.cam = { x: 10, y: 20 };
  rig.state.prev = { x: 80, y: 170, cam: 10 };
  rig.state.time = 0.18; // sin(0.9) * 1.5 = 1.175 -> round = 1
  const bob = Math.round(Math.sin(0.18 * 5) * 1.5);
  assert.equal(bob, 1);

  rig.state.near = door;
  rig.state.isTouch = false;
  rig.state.uiBusy = false;
  rig.clearLogs();
  rig.view.render(1);
  const doorPrompt = rig.draws.find((d) => d.key === 'prompt.1');
  assert.deepEqual(doorPrompt?.args.slice(0, 2), [100 - 4 - 10, 192 - 42 - 9 + bob - 20]);

  rig.state.near = sign;
  rig.state.isTouch = true;
  rig.clearLogs();
  rig.view.render(1);
  const signPrompt = rig.draws.find((d) => d.key === 'prompt.0');
  assert.deepEqual(signPrompt?.args.slice(0, 2), [100 - 4 - 10, 192 - 38 - 9 + bob - 20]);

  rig.state.uiBusy = true;
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.draws.some((d) => d.key.startsWith('prompt.')), false, 'uiBusy suppresses prompt');
  rig.state.uiBusy = false;
  rig.state.near = null;

  // Low-health pulse: NO pulse in kingdom or interior; pulses in crypt and Aurelheim only.
  rig.combatState.hp = 1;
  rig.state.time = 0.3;
  rig.clearLogs();
  rig.view.render(1);
  const canvasesAfterKingdom = rig.createdCanvases.length; // dark vignette created, NOT hurtVignette
  assert.equal(canvasesAfterKingdom, 1, 'kingdom hp=1 must not create/draw hurtVignette');

  // Crypt hp=1 -> creates hurtVignette with alpha = 0.18 + sin(t * 4) * 0.08.
  rig.state.area = makeArea(['....', '####'], { id: 'crypt', theme: 'crypt', outdoor: false });
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.createdCanvases.length, 2, 'crypt hp=1 creates hurtVignette');
  const expectedLow = 0.18 + Math.sin(0.3 * 4) * 0.08;
  assert.ok(rig.events.includes(`ctx.alpha=${expectedLow}`), 'crypt low-health sting alpha matches formula');

  // Aurelheim hp=1 -> pulses too, and hurtFlash / dying cap at 0.85 and min(1, sting).
  rig.state.area = makeArea(['....', '####'], { id: 'aurelheim', theme: 'aurelheim', outdoor: true });
  rig.state.au = rig.makeAuBundle();
  rig.combatState.hurtFlash = 1.5;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.alpha=1'), 'sting clamped at min(1, sting)');
  rig.combatState.hurtFlash = 0;
  rig.combatState.hp = 5;
  rig.combatState.dying = { t: 2.0 };
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.alpha=0.85'), 'dying sting capped at 0.85');
  rig.combatState.dying = null;

  // Defeat haze stages + Aldric eyes (facing +1 and -1, and aldric=null).
  const aldric = { x: 160, y: 192, facing: -1 } as unknown as KingAldric;
  rig.state.aldric = aldric;
  rig.state.defeatSeq = { stage: 'fall', t: 0.5, skilled: true, spoke: false, skippable: false };
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.fillStyle=rgba(14, 12, 18, 0.19)'));
  const exLeft = 160 + -1 * 2 - 10;
  const ey = 192 - 42 - 20;
  assert.deepEqual(rig.draws.find((d) => d.key === 'glow.crimson')?.args, [exLeft, ey, 0.85]);
  assert.ok(rig.events.includes(`ctx.fillRect(${Math.round(exLeft - 2)},${Math.round(ey)},2,1)`));
  assert.ok(rig.events.includes(`ctx.fillRect(${Math.round(exLeft + 1)},${Math.round(ey)},2,1)`));

  // Fall above 0.45 cap -> 0.45; later stage -> 0.48 (with facing +1 too); overwhelm -> no haze.
  rig.state.defeatSeq = { stage: 'fall', t: 2.0, skilled: true, spoke: false, skippable: false };
  (aldric as unknown as { facing: number }).facing = 1;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.fillStyle=rgba(14, 12, 18, 0.45)'));
  const exRight = 160 + 1 * 2 - 10;
  assert.deepEqual(rig.draws.find((d) => d.key === 'glow.crimson')?.args, [exRight, ey, 0.85]);

  rig.state.defeatSeq = { stage: 'approach', t: 1.0, skilled: true, spoke: false, skippable: true };
  rig.state.aldric = null;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.fillStyle=rgba(14, 12, 18, 0.48)'));
  assert.equal(rig.draws.some((d) => d.key === 'glow.crimson'), false, 'no eyes when aldric is null');

  rig.state.defeatSeq = { stage: 'overwhelm', t: 0.3, skilled: true, spoke: false, skippable: false };
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.events.some((e) => e.includes('rgba(14, 12, 18,')), false, 'no haze during overwhelm stage');
  rig.state.defeatSeq = null;

  // Overwhelm flash capped at 0.92, fade after flash, echo threshold <= 0.02 vs active vs > 1.
  rig.state.overwhelmFlash = 1.3;
  rig.state.fade = { a: 0.4 };
  rig.state.fadeColor = '#F5DDA0';
  rig.state.echoText = 'Wake up.';
  rig.state.echoAlpha = 0.02; // strict > 0.02 -> not drawn!
  rig.clearLogs();
  rig.view.render(1);
  const flashIdx = rig.events.indexOf('ctx.fillStyle=#FFF5D4');
  const fadeIdx = rig.events.indexOf('ctx.fillStyle=#F5DDA0');
  assert.ok(flashIdx >= 0 && fadeIdx > flashIdx, 'flash before fade');
  assert.ok(rig.events.includes('ctx.alpha=0.92'), 'overwhelm flash capped at 0.92');
  assert.equal(rig.events.some((e) => e.startsWith('ctx.fillText(')), false, 'echoAlpha <= 0.02 skipped');

  rig.state.overwhelmFlash = 0;
  rig.state.fade = { a: 0 };
  rig.state.echoAlpha = 1.4;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.alpha=1'), 'echoAlpha clamped at 1');
  assert.ok(rig.events.includes(`ctx.font=${ECHO_FONT}`));
  assert.ok(rig.events.includes('ctx.align=center'));
  assert.ok(rig.events.includes('ctx.fillStyle=#E8E3D1'));
  assert.ok(rig.events.includes(`ctx.fillText(Wake up.,${Math.round(rig.r.w / 2)},${Math.round(rig.r.h / 2)})`));
  rig.state.echoText = '';

  // Blink and hurtT > 0.12 passed to pc.draw().
  rig.combatState.inv = 0.3; // floor(4.2) = 4 (even -> blink=true)
  rig.combatState.hurtT = 0.13; // > 0.12 -> hurt=true
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.pcState.drawCalls[0][4], true);
  assert.equal(rig.pcState.drawCalls[0][5], true);

  rig.combatState.inv = 0.37; // floor(5.18) = 5 (odd -> blink=false)
  rig.combatState.hurtT = 0.12; // === 0.12 -> hurt=false
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.pcState.drawCalls[0][4], false);
  assert.equal(rig.pcState.drawCalls[0][5], false);

  rig.combatState.inv = 0.3;
  rig.combatState.dying = { t: 0.1 }; // dying suppresses blink
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.pcState.drawCalls[0][4], false);
});

test('culling enforces exact boundaries: foes 60 px, glows 80 px, darkness lights 90 px, entities 120 px', () => {
  const rig = makeRig({ w: 200, h: 200 });
  rig.state.area = makeArea(['....', '####'], { id: 'crypt', theme: 'crypt', outdoor: false });
  rig.state.cam = { x: 200, y: 0 };
  rig.state.prev = { x: 250, y: 100, cam: 200 };
  const camX = 200;
  const w = 200; // view [200, 400]

  const drawnFoes: string[] = [];
  const litFoes: string[] = [];
  const makeProbeFoe = (x: number, label: string): Foe =>
    ({
      x,
      y: 100,
      draw() {
        drawnFoes.push(label);
      },
      lights(out: Light[]) {
        litFoes.push(label);
        out.push([x, 100, 12, 0.5]);
      },
    }) as unknown as Foe;

  // Foes: strict camX - 60 < x < camX + w + 60 -> (140, 460)
  rig.state.foes = [
    makeProbeFoe(camX - 60, 'left-out'),
    makeProbeFoe(camX - 59, 'left-in'),
    makeProbeFoe(camX + w + 59, 'right-in'),
    makeProbeFoe(camX + w + 60, 'right-out'),
  ];

  // Entities: torch emits drawEnt (<= 120), darkness light (<= 90), glow (<= 80).
  // Remember condition in drawEnt/glow/darkness is `if (e.x < camX - M || e.x > camX + w + M) continue`, so exact boundary IS included and ±1 outside is excluded.
  rig.state.ents = [
    makeEnt({ kind: 'torch', x: camX - 121, y: 80 }),
    makeEnt({ kind: 'torch', x: camX - 120, y: 80 }),
    makeEnt({ kind: 'torch', x: camX - 91, y: 80 }),
    makeEnt({ kind: 'torch', x: camX - 90, y: 80 }),
    makeEnt({ kind: 'torch', x: camX - 81, y: 80 }),
    makeEnt({ kind: 'torch', x: camX - 80, y: 80 }),
    makeEnt({ kind: 'torch', x: camX + w + 80, y: 80 }),
    makeEnt({ kind: 'torch', x: camX + w + 81, y: 80 }),
    makeEnt({ kind: 'torch', x: camX + w + 90, y: 80 }),
    makeEnt({ kind: 'torch', x: camX + w + 91, y: 80 }),
    makeEnt({ kind: 'torch', x: camX + w + 120, y: 80 }),
    makeEnt({ kind: 'torch', x: camX + w + 121, y: 80 }),
  ];

  rig.clearLogs();
  rig.view.render(1);

  assert.deepEqual(drawnFoes, ['left-in', 'right-in'], 'foes culled strictly at 60 px');
  assert.deepEqual(litFoes, ['left-in', 'right-in'], 'foe darkness lights culled strictly at 60 px');

  const torchDraws = rig.draws.filter((d) => d.kind === 'drawFeet' && d.key.startsWith('torch.'));
  assert.deepEqual(
    torchDraws.map((d) => Number(d.args[0]) + camX),
    [camX - 120, camX - 91, camX - 90, camX - 81, camX - 80, camX + w + 80, camX + w + 81, camX + w + 90, camX + w + 91, camX + w + 120],
    'drawEnt culls strictly beyond 120 px',
  );

  const torchGlows = rig.draws.filter((d) => d.kind === 'glow' && d.key === 'glow.torch');
  assert.deepEqual(
    torchGlows.map((d) => Number(d.args[0]) + camX),
    [camX - 80, camX + w + 80],
    'entity glows cull strictly beyond 80 px',
  );

  // Torch darkness lights have strength 0.95 (player light has 1, foe lights have 0.5).
  const torchLights = rig.lightCalls.filter((s) => s.startsWith('L.light(') && s.endsWith(',0.95)'));
  assert.deepEqual(
    torchLights.map((s) => Number(s.slice('L.light('.length).split(',')[0]) + camX),
    [camX - 90, camX - 81, camX - 80, camX + w + 80, camX + w + 81, camX + w + 90],
    'darkness entity lights cull strictly beyond 90 px',
  );
});

test('frameKey() and drawEnt() cover every entity kind, offsets, flip, alpha, reduced-motion rules and pendulum transform', () => {
  const has = (k: string) => k === 'prop.valid.2' || k === 'prop.valid.0' || k === 'prop.single.0';
  assert.equal(frameKey({ kind: 'bonfire' }, 9, has), 'fire.1');
  assert.equal(frameKey({ kind: 'torch' }, 6, has), 'torch.2');
  assert.equal(frameKey({ kind: 'lamp' }, 3, has), 'prop.lamppost.0');
  assert.equal(frameKey({ kind: 'chest' }, 2, has), 'chest.2');
  assert.equal(frameKey({ kind: 'chest', sprite: 'au.chest' }, 1, has), 'au.chest.1');
  assert.equal(frameKey({ kind: 'portal' }, 5, has), 'prop.portal.1');
  assert.equal(frameKey({ kind: 'facade', sprite: 'facade.forge' }, 0, has), 'facade.forge');
  assert.equal(frameKey({ kind: 'decor', sprite: 'prop.valid' }, 2, has), 'prop.valid.2');
  assert.equal(frameKey({ kind: 'decor', sprite: 'prop.single' }, 2, has), 'prop.single.0', 'default falls back to .0');
  assert.equal(frameKey({ kind: 'decor' }, 0, has), '');

  const rig = makeRig();
  rig.body.x = 98; // body centre = 103
  rig.state.portalAppearT = 0.6;
  const t = 1.4;

  // Trigger and plate draw nothing.
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'trigger', x: 50, y: 100 }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'plate', x: 50, y: 100 }), 0, 0, t);
  assert.equal(rig.events.length, 0);

  // NPC faces live body centre (103): npc at x=100 has 103 < 100 false (not flipped), whereas body.x=98 < 100 would flip!
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'npc', x: 100, y: 192, sprite: 'npc.elder' }), 0, 0, t);
  assert.equal(rig.draws[0].args[2], false, 'npc compares against live body centre, not left edge');
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'npc', x: 105, y: 192, sprite: 'npc.elder' }), 0, 0, t);
  assert.equal(rig.draws[0].args[2], true);

  // Crow never flips even when e.flip is true.
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'crow', x: 50, y: 100, sprite: 'prop.crow', flip: true }), 0, 0, t);
  assert.equal(rig.draws[0].args[2], false);

  // Chest closed -> opening -> opened; lamp draws post + torch at y-30; portal alpha + shimmer; urn done skipped; chain repeats every 16 px.
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'chest', x: 50, y: 100, opened: false }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'chest', x: 50, y: 100, opened: true, openT: 0.25 }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'chest', x: 50, y: 100, opened: true, openT: 0.8, sprite: 'au.chest' }), 0, 0, t);
  assert.deepEqual(
    rig.draws.map((d) => d.key),
    ['chest.0', 'chest.1', 'au.chest.2'],
  );

  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'lamp', x: 50, y: 100 }), 0, 0, t);
  assert.equal(rig.draws[0].key, 'prop.lamppost.0');
  assert.equal(rig.draws[1].args[1], 70);

  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'portal', x: 100, y: 192 }), 0, 0, t);
  assert.equal(rig.draws[0].args[3], Math.min(1, 0.6 * 1.25));
  assert.ok(rig.events.includes('ctx.gco=lighter') && rig.events.includes(`ctx.alpha=${0.22 * 0.6}`));

  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'urn', x: 50, y: 100, done: false }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'urn', x: 50, y: 100, done: true }), 0, 0, t);
  assert.equal(rig.draws.length, 1);

  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'chain', x: 50, y: 20, len: 40 }), 0, 0, t);
  assert.deepEqual(
    rig.draws.map((d) => [d.key, d.args[0], d.args[1]]),
    [
      ['prop.chain.0', 47, 20],
      ['prop.chain.0', 47, 36],
      ['prop.chain.0', 47, 52],
    ],
  );

  // Shrine lit/unlit, milestone read/unread, pedestal, wisp, lectern, door with & without sprite.
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'shrine', x: 50, y: 100, lit: false }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'shrine', x: 50, y: 100, lit: true, sprite: 'au.shrine' }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'milestone', x: 50, y: 100, read: false }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'milestone', x: 50, y: 100, read: true }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'pedestal', x: 50, y: 100, sprite: 'prop.trophy' }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'wisp', x: 50, y: 100, sprite: 'prop.wisp' }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'lectern', x: 50, y: 100 }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'door', x: 50, y: 100 }), 0, 0, t);
  rig.view.drawEnt(makeEnt({ kind: 'door', x: 50, y: 100, sprite: 'prop.door' }), 0, 0, t);
  assert.deepEqual(
    rig.draws.map((d) => d.key),
    [
      'prop.shrine.0',
      `au.shrine.${1 + (Math.floor(t * 8) % 2)}`,
      'prop.milestone.0',
      'prop.milestone.1',
      'prop.pedestal.0',
      'prop.trophy.0',
      `prop.wisp.${Math.floor(t * 6) % 3}`,
      `prop.lectern.${Math.floor(t * 2) % 2}`,
      'prop.door.0',
    ],
  );

  // Pendulum ('blade'): chain links + translate(hx-camX, hy-camY) + rotate(-ang) + FRAMES['prop.blade.0'] drawImage.
  rig.bladeHeadFn = () => [120.4, 110.6, 0.55];
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'blade', x: 100, y: 30, len: 9 }), 10, 5, t);
  const fBlade = FRAMES['prop.blade.0'];
  assert.ok(fBlade);
  assert.ok(rig.events.includes('ctx.translate(110,106)'));
  assert.ok(rig.events.includes('ctx.rotate(-0.55)'));
  assert.ok(
    rig.events.includes(
      `ctx.drawImage(atlas.png,${fBlade[0]},${fBlade[1]},${fBlade[2]},${fBlade[3]},${-Math.floor(fBlade[2] / 2)},-12,${fBlade[2]},${fBlade[3]})`,
    ),
  );
  // Exact 3 chain links for len=9 (k=0, 3, 6) in order: positions and alternating #6a6976 / #3c3d4c colours.
  const chainEvents = rig.events.slice(0, rig.events.indexOf('ctx.save'));
  assert.deepEqual(chainEvents, [
    'ctx.fillStyle=#6a6976',
    'ctx.fillRect(89,24,2,2)',
    'ctx.fillStyle=#3c3d4c',
    'ctx.fillRect(91,27,2,2)',
    'ctx.fillStyle=#6a6976',
    'ctx.fillRect(92,29,2,2)',
  ]);

  // Reduced motion freezes Aurelheim decor (fountain/banner/cherry/oak/wheat) but NOT ANIMATED (prop.mushroom/etc.).
  const tAnim = 1.0; // floor(1.0 * 1.5) % 2 === 1; sin(1.4) = 0.985 > 0.35 -> 1; floor(1.0 * 6) % 3 = 0 -> use t=0.9 for fountain=2, banner=2
  rig.state.reduced = false;
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite: 'au.fountain' }), 0, 0, 0.9);
  rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite: 'au.cherry' }), 0, 0, tAnim);
  rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite: 'prop.mushroom' }), 0, 0, tAnim);
  assert.deepEqual(
    rig.draws.map((d) => d.key),
    ['au.fountain.2', 'au.cherry.1', 'prop.mushroom.1'],
  );

  rig.state.reduced = true;
  rig.clearLogs();
  rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite: 'au.fountain' }), 0, 0, 0.9);
  rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite: 'au.cherry' }), 0, 0, tAnim);
  rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite: 'prop.mushroom' }), 0, 0, tAnim);
  assert.deepEqual(
    rig.draws.map((d) => d.key),
    ['au.fountain.0', 'au.cherry.0', 'prop.mushroom.1'],
    'reduced motion freezes Aurelheim decor but keeps ANIMATED decor animating',
  );
});

test('drawDarkness() emits sky shafts, player/entity/foe/loot/shock/swing/wall lights and rims with 0.55 in exact order', () => {
  const rig = makeRig({ w: 300, h: 200 });
  rig.state.area = makeArea(['....', '####'], { id: 'crypt', theme: 'crypt', sky: [4, 6] }); // dark omitted -> defaults to 0.8
  rig.state.portalAppearT = 0.5;
  rig.pcState.facing = -1;
  rig.pcState.atk = { t: BLADE.activeStart, dir: 1, hit: new Set(), struck: false };
  rig.state.ents = [
    makeEnt({ kind: 'torch', x: 40, y: 100 }),
    makeEnt({ kind: 'portal', x: 60, y: 120 }),
    makeEnt({ kind: 'shrine', x: 80, y: 120, lit: false }),
    makeEnt({ kind: 'shrine', x: 90, y: 120, lit: true }),
    makeEnt({ kind: 'decor', x: 100, y: 120, glow: [18, 0.7] }),
    makeEnt({ kind: 'tablet', x: 110, y: 120 }),
    makeEnt({ kind: 'chest', x: 120, y: 120, opened: false }),
    makeEnt({ kind: 'chest', x: 130, y: 120, opened: true }), // opened chest must NOT emit light
  ];
  rig.state.foes = [makeFakeFoe(140, [[140, 110, 22, 0.8]])];

  const flick = 0.05;
  rig.clearLogs();
  rig.view.drawDarkness(10, 5, 50, 90, flick);

  assert.deepEqual(rig.lightCalls, [
    'L.begin(300,200,0.8)',
    `L.shaft(${4 * T - 10 - 24},${7 * T - 10 + 24},0.25)`,
    `L.shaft(${4 * T - 10},${7 * T - 10},0.6)`,
    `L.light(${50 + rig.body.w / 2 - 4 - 10},${90 + 10 - 5},${94 + flick * 30},1)`,
    `L.light(${40 - 10},${100 - 14 - 5},${68 + flick * 40},0.95)`,
    `L.light(${60 - 10},${120 - 24 - 5},${20 + 88 * 0.5 + flick * 24},1)`,
    `L.light(${80 + 6 - 10},${120 - 24 - 5},26,0.5)`,
    `L.light(${90 + 6 - 10},${120 - 24 - 5},70,1)`,
    `L.light(${100 - 10},${120 - 6 - 5},18,0.7)`,
    `L.light(${110 - 10},${120 - 10 - 5},18,0.45)`,
    `L.light(${120 - 10},${120 - 10 - 5},18,0.45)`,
    `L.light(${140 - 10},${110 - 5},22,0.8)`,
    'loot.addLights(10,5)',
    'bossArena.addShockLights(10,5)',
    `L.light(${50 + rig.body.w / 2 + 16 - 10},${90 + 10 - 5},40,0.6)`,
    'grid.addWallLight(10,5)',
    'grid.drawRims(10,5,300,0.55)',
    'traps.drawRims(10,5,300,0.55)',
    'L.end',
  ]);

  // Swing light skipped right at BLADE.activeEnd and before BLADE.activeStart.
  for (const tAtk of [BLADE.activeStart - 0.001, BLADE.activeEnd]) {
    rig.pcState.atk = { t: tAtk, dir: 1, hit: new Set(), struck: false };
    rig.clearLogs();
    rig.view.drawDarkness(10, 5, 50, 90, 0);
    assert.equal(rig.lightCalls.some((s) => s.includes(',40,0.6)')), false, `swing light must skip at t=${tAtk}`);
  }
});

test('paintWhole() and tileHash() cover skipped tiles, every theme, tufts, edges/drips, Aurelheim posts/shading and the crypt back wall', () => {
  // Pin tileHash() for a few cells.
  assert.equal(tileHash(0, 0), 0);
  assert.equal(tileHash(1, 0), 2182377942);
  assert.equal(tileHash(3, 5), 407618539);
  assert.equal(tileHash(12, 11), 3016153280);

  const rig = makeRig();

  // Kingdom: skipped dynamic/air tiles, tufts with above === '.' && (c*13+r)%4 !== 0, no back wall.
  rig.state.area = makeArea(
    [
      '.CXGtIWKT',
      '.........',
      '....####.',
      '....####B',
      '....=....',
    ],
    { id: 'kingdom', theme: 'kingdom', outdoor: true },
  );
  const kFore = rig.view.paintWhole('fore') as unknown as FakeCanvas;
  assert.equal(rig.view.paintWhole('back'), null);
  const kCtx = kFore.ctx;
  assert.equal(kCtx.imageSmoothingEnabled, false);
  // Row 0 has only skipped chars -> zero draws at y=0.
  assert.equal(kCtx.log.some((s) => s.includes(',0,16,16)')), false, 'skipped tiles draw nothing');
  // Row 2 has '#' at cols 4..7 under '.': (c*13 + 2) % 4 !== 0 -> c=4 (54%4=2), c=5 (67%4=3), c=7 (93%4=1) draw; c=6 (80%4=0) skips!
  const tuftDraws = kCtx.log.filter((s) => s.startsWith('drawImage(atlas.png,') && s.includes(',25,'));
  assert.equal(tuftDraws.length, 3, 'kingdom tufts obey above === "." && (c * 13 + r) % 4 !== 0');

  // Interior: 'F' floor + 'B' block + '=' plank, no back wall.
  rig.state.area = makeArea(['....', 'F#B=', 'F...'], { id: 'hall', theme: 'interior' });
  const iCtx = (rig.view.paintWhole('fore') as unknown as FakeCanvas).ctx;
  assert.equal(rig.view.paintWhole('back'), null);
  const fFloor = FRAMES['tile.floor'];
  assert.ok(iCtx.log.some((s) => s.includes(`drawImage(atlas.png,${fFloor[0]},${fFloor[1]},${fFloor[2]},${fFloor[3]},0,16,`)));

  // Aurelheim: skips 'F', draws posts under '=' ledges (and skips over >6-row drop), and applies source-atop 0.07*depth shading.
  rig.state.au = rig.makeAuBundle();
  rig.state.area = makeArea(
    [
      '........',
      '.===..=.', // ledge 1..3 (3 cols -> 2 posts) over floor at r=4 (drop 3 <= 6); ledge col 6 over air to bottom (skipped)
      '.F......', // 'F' skipped in Aurelheim
      '........',
      '####P.R.',
      '####M...',
      '####B...',
    ],
    { id: 'aurelheim', theme: 'aurelheim', outdoor: true },
  );
  const auCtx = (rig.view.paintWhole('fore') as unknown as FakeCanvas).ctx;
  assert.equal(rig.view.paintWhole('back'), null);
  assert.ok(auCtx.log.some((s) => s.includes('drawImage(au-atlas.png,')), 'uses Aurelheim atlas');
  assert.ok(auCtx.log.includes('fillStyle=#C6BFA9'), 'draws ivory ledge posts');
  assert.ok(auCtx.log.includes('gco=source-atop'), 'applies depth shading');
  assert.ok(auCtx.log.includes('fillStyle=rgba(52, 40, 46, 0.070)'));
  assert.ok(auCtx.log.includes('fillStyle=rgba(52, 40, 46, 0.140)'));

  // Real Hollow Crypt: the tiles have hard #08090d edges + crypt-under overhangs, and the back wall has moon lip, pillars, niches, vault gradient.
  rig.state.area = crypt();
  const cryptFore = (rig.view.paintWhole('fore') as unknown as FakeCanvas).ctx;
  const cryptBack = (rig.view.paintWhole('back') as unknown as FakeCanvas).ctx;
  const fUnder = FRAMES['tile.crypt-under'];
  assert.ok(cryptFore.log.includes('fillStyle=#08090d'));
  assert.ok(cryptFore.log.some((s) => s.includes(`${fUnder[0]},${fUnder[1]},${fUnder[2]},${fUnder[3]}`)), 'crypt draws overhang drips');
  assert.ok(cryptBack.log.includes('fillStyle=#2e2f3c') && cryptBack.log.includes('fillStyle=#14151d'), 'crypt back wall draws moon lip');
  const fPillar = FRAMES['prop.pillar-cap.0'];
  assert.ok(cryptBack.log.some((s) => s.includes(`${fPillar[0]},${fPillar[1]},${fPillar[2]},${fPillar[3]}`)), 'crypt back wall draws pillars');
  assert.equal(cryptBack.gradients.length, 1);
  assert.deepEqual(cryptBack.gradients[0].args, [0, 0, 0, 8 * T]);
});

test('backdrops and vignettes cover parallax factors, moon clip, interior beams/ceilGrad caching, and lazy vignette resize resets', () => {
  const rig = makeRig({ w: 320, h: 200 });

  // Outdoor backdrop: SKY_TOP + sky(0.04), far(0.12), lights(0.12, flicker), mid(0.32, 0.9).
  rig.state.time = 0.5;
  rig.clearLogs();
  rig.view.drawOutdoorBackdrop(100, 20);
  const top = 12 * T - 20 - 228;
  assert.ok(rig.events.includes('ctx.fillStyle=#0a0b11'));
  assert.ok(rig.events.includes(`ctx.drawImage(sky.png,${Math.round(-(100 * 0.04))},${top})`));
  assert.ok(rig.events.includes(`ctx.drawImage(far.png,${Math.round(-(100 * 0.12))},${top})`));
  assert.ok(rig.events.includes(`ctx.drawImage(far-lights.png,${Math.round(-(100 * 0.12))},${top})`));
  assert.ok(rig.events.includes('ctx.alpha=0.9') && rig.events.includes(`ctx.drawImage(mid.png,${Math.round(-(100 * 0.32))},${top})`));

  // Crypt backdrop: moon clipped to [max(0, x0), min(w, x1)], no mid layer, then the back wall's chunk blitted AFTER moon.
  rig.state.area = makeArea(['..........', '##########'], { id: 'crypt', theme: 'crypt', sky: [2, 5] });
  rig.view.buildCaches();
  rig.clearLogs();
  rig.view.drawCryptBackdrop(10, 0);
  const x0 = 2 * T - 10;
  const x1 = 6 * T - 10;
  const clipIdx = rig.events.indexOf(`ctx.rect(${x0},0,${x1 - x0},200)`);
  const clipCallIdx = rig.events.indexOf('ctx.clip');
  const restoreIdx = rig.events.indexOf('ctx.restore');
  const backChunk = rig.view.backChunks.fresh(0, 0) as unknown as FakeCanvas;
  const backBlitIdx = rig.events.findIndex((e) => e.includes(`canvas#${backChunk.id}(`));
  assert.ok(clipIdx >= 0 && clipCallIdx > clipIdx && restoreIdx > clipCallIdx && backBlitIdx > restoreIdx);
  assert.equal(rig.events.some((e) => e.includes('mid.png')), false, 'crypt sky omits mid layer');

  // Interior backdrop: pillars every 8 cols, window beams culled at [camX-120, camX+w+60], ceilGrad cached per camY & dropped by reset.
  rig.state.area = makeArea(Array.from({ length: 15 }, () => '.'.repeat(30)), { id: 'hall', theme: 'interior' });
  rig.state.ents = [
    makeEnt({ kind: 'decor', x: 100 - 121, y: 150, sprite: 'prop.window' }), // culled left
    makeEnt({ kind: 'decor', x: 100 - 120, y: 150, sprite: 'prop.window' }), // included left
    makeEnt({ kind: 'decor', x: 100 + 320 + 60, y: 150, sprite: 'prop.window' }), // included right
    makeEnt({ kind: 'decor', x: 100 + 320 + 61, y: 150, sprite: 'prop.window' }), // culled right
  ];
  rig.clearLogs();
  rig.view.drawInteriorBackdrop(100, 12);
  assert.equal(rig.events.filter((e) => e === 'ctx.fill').length, 2, 'exactly 2 window beams pass culling');
  assert.equal(rig.mainCtx.gradients.length, 1, 'ceilGrad created on first call');
  assert.deepEqual(rig.mainCtx.gradients[0].args, [0, 2 * T - 12, 0, 9 * T - 12]);
  assert.deepEqual(rig.mainCtx.gradients[0].stops, [
    [0, 'rgba(5,6,9,0.75)'],
    [1, 'rgba(5,6,9,0)'],
  ]);

  // Same camY -> reuses cached gradient (no new createLinearGradient).
  rig.view.drawInteriorBackdrop(100, 12);
  assert.equal(rig.mainCtx.gradients.length, 1);

  // Different camY -> rebuilds gradient.
  rig.view.drawInteriorBackdrop(100, 15);
  assert.equal(rig.mainCtx.gradients.length, 2);

  // dropCeilingGradient() forces rebuild even at the same camY.
  rig.view.dropCeilingGradient();
  rig.view.drawInteriorBackdrop(100, 15);
  assert.equal(rig.mainCtx.gradients.length, 3);

  // Vignettes: lazy radial gradients with exact geometry & stops, reused across frames, dropped by dropVignettes().
  const vRig = makeRig({ w: 300, h: 200 });
  vRig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  vRig.combatState.hurtFlash = 0.5;
  vRig.view.render(1);
  assert.equal(vRig.createdCanvases.length, 2);
  const darkVig = vRig.createdCanvases[0].ctx.gradients[0];
  const hurtVig = vRig.createdCanvases[1].ctx.gradients[0];
  assert.deepEqual(darkVig.args, [150, 200 * 0.55, 200 * 0.35, 150, 200 * 0.55, 300 * 0.75]);
  assert.deepEqual(darkVig.stops, [
    [0, 'rgba(5,6,9,0)'],
    [1, 'rgba(5,6,9,0.55)'],
  ]);
  assert.deepEqual(hurtVig.args, [150, 200 * 0.55, 200 * 0.35, 150, 200 * 0.55, 300 * 0.75]);
  assert.deepEqual(hurtVig.stops, [
    [0, 'rgba(98,36,39,0)'],
    [1, 'rgba(98,36,39,0.85)'],
  ]);

  // Second frame reuses both vignettes without creating new canvases.
  vRig.view.render(1);
  assert.equal(vRig.createdCanvases.length, 2);

  // dropVignettes() + resize rebuilds both at the new size.
  vRig.r.w = 240;
  vRig.r.h = 180;
  vRig.view.dropVignettes();
  vRig.view.render(1);
  assert.equal(vRig.createdCanvases.length, 4);
  assert.equal(vRig.createdCanvases[2].width, 240);
  assert.equal(vRig.createdCanvases[3].height, 180);
});

test('full buildCaches() + render() draws zero Math.random() calls in every theme', () => {
  const origRandom = Math.random;
  Math.random = () => {
    throw new Error('WorldRenderer must never call Math.random()');
  };
  try {
    const rig = makeRig();
    const tiles = ['........', '........', '########'];
    const cases: Array<{ id: AreaDef['id']; theme: AreaDef['theme']; outdoor: boolean; au: boolean }> = [
      { id: 'kingdom', theme: 'kingdom', outdoor: true, au: false },
      { id: 'hall', theme: 'interior', outdoor: false, au: false },
      { id: 'crypt', theme: 'crypt', outdoor: false, au: false },
      { id: 'aurelheim', theme: 'aurelheim', outdoor: true, au: true },
    ];
    for (const c of cases) {
      rig.state.area = makeArea(tiles, { id: c.id, theme: c.theme, outdoor: c.outdoor, sky: c.theme === 'crypt' ? [1, 3] : undefined });
      rig.state.au = c.au ? rig.makeAuBundle() : null;
      rig.state.ents = [
        makeEnt({ kind: 'torch', x: 40, y: 100 }),
        makeEnt({ kind: 'shrine', x: 80, y: 120, lit: true }),
        makeEnt({ kind: 'blade', x: 60, y: 20 }),
      ];
      rig.state.foes = [makeFakeFoe(90, [[90, 100, 16, 0.5]])];
      rig.view.buildCaches();
      rig.view.render(0.5);
    }
  } finally {
    Math.random = origRandom;
  }
});

test('low-health pulse stays off at hp 2 in the crypt and at hp 1 during Aurelheim overwhelm', () => {
  // Crypt at hp 2: dark vignette only, no hurtVignette.
  const cryptRig = makeRig();
  cryptRig.state.area = makeArea(['....', '####'], { id: 'crypt', theme: 'crypt', outdoor: false });
  cryptRig.combatState.hp = 2;
  cryptRig.combatState.hurtFlash = 0;
  cryptRig.combatState.dying = null;
  cryptRig.state.defeatSeq = null;
  cryptRig.state.time = 0.3;
  cryptRig.clearLogs();
  cryptRig.view.render(1);
  assert.equal(cryptRig.createdCanvases.length, 1, 'crypt hp=2 creates only the dark vignette, not hurtVignette');

  // Aurelheim at hp 1 while defeatSeq is in overwhelm: neither dark vignette nor hurtVignette is drawn.
  const auRig = makeRig();
  auRig.state.area = makeArea(['....', '####'], { id: 'aurelheim', theme: 'aurelheim', outdoor: true });
  auRig.state.au = auRig.makeAuBundle();
  auRig.combatState.hp = 1;
  auRig.combatState.hurtFlash = 0;
  auRig.combatState.dying = null;
  auRig.state.defeatSeq = { stage: 'overwhelm', t: 0.5, skilled: true, spoke: false, skippable: false };
  auRig.state.time = 0.3;
  auRig.clearLogs();
  auRig.view.render(1);
  assert.equal(auRig.createdCanvases.length, 0, 'Aurelheim hp=1 during overwhelm must not create/draw hurtVignette');
});

test('echo text draws just above its 0.02 threshold (echoAlpha 0.025)', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.state.echoText = 'Wake up.';
  rig.state.echoAlpha = 0.025;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes('ctx.alpha=0.025'), 'echo draws with alpha 0.025');
  assert.ok(
    rig.events.includes(`ctx.fillText(Wake up.,${Math.round(rig.r.w / 2)},${Math.round(rig.r.h / 2)})`),
    'echo text drawn at echoAlpha 0.025',
  );
});

test('the echo is drawn in the game\'s pixel font at its 16px design size (T-018)', () => {
  const tokens = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  const fonts = readFileSync(new URL('../src/styles/fonts.css', import.meta.url), 'utf8');
  const family = tokens.match(/--font-pixel:\s*'([^']+)'/)?.[1];
  assert.equal(family, 'Pixel Operator', '--font-pixel names Pixel Operator first');
  const m = ECHO_FONT.match(/^(\d+)px "([^"]+)", /);
  assert.ok(m, 'ECHO_FONT is "<size>px "<family>", <fallbacks>"');
  assert.equal(m[2], family, 'the echo uses the pixel font');
  const face = fonts.split('@font-face').find((b) => b.includes(`'${family}'`) && b.includes('font-weight: 400;'));
  const adjust = Number(face?.match(/size-adjust:\s*(\d+)%/)?.[1]);
  assert.equal(Math.round((Number(m[1]) * adjust) / 100), 16, 'size × size-adjust lands on the 16px design size');
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.state.echoText = 'Wake up.';
  rig.state.echoAlpha = 1;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes(`ctx.font=${ECHO_FONT}`), 'the echo sets ECHO_FONT');
  assert.equal(rig.events.some((e) => /Georgia|serif/.test(e)), false, 'no serif font is set');
});

test('prompt bob uses sin(t * 5) * 1.5 (rounds to 0 at t 0.6 where t * 4 would give 1)', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  const sign = makeEnt({ kind: 'sign', x: 100, y: 192, h: 20 });
  rig.state.cam = { x: 10, y: 20 };
  rig.state.prev = { x: 80, y: 170, cam: 10 };
  rig.state.near = sign;
  rig.state.isTouch = false;
  rig.state.uiBusy = false;
  rig.state.time = 0.6;
  assert.equal(Math.round(Math.sin(0.6 * 5) * 1.5), 0);
  assert.equal(Math.round(Math.sin(0.6 * 4) * 1.5), 1);

  rig.clearLogs();
  rig.view.render(1);
  const prompt = rig.draws.find((d) => d.key === 'prompt.1');
  assert.deepEqual(prompt?.args.slice(0, 2), [100 - 4 - 10, 192 - 38 - 9 + 0 - 20]);
});

test('a gamepad used last shows its Y button where the keycap would be, also over touch (T-010)', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.state.cam = { x: 10, y: 20 };
  rig.state.prev = { x: 80, y: 170, cam: 10 };
  rig.state.near = makeEnt({ kind: 'sign', x: 100, y: 192, h: 20 });
  rig.state.time = 0.6; // bob 0
  rig.state.isTouch = true;
  rig.state.usingPad = true;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.events.includes(`ctx.drawImage(pad-prompt.png,${100 - 4 - 10},${192 - 38 - 9 + 0 - 20})`), 'the Y button at the keycap position');
  assert.equal(rig.draws.some((d) => d.key.startsWith('prompt.')), false, 'no keycap from the atlas');

  rig.state.uiBusy = true;
  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.events.some((e) => e.includes('pad-prompt.png')), false, 'uiBusy hides it too');

  rig.state.uiBusy = false;
  rig.state.usingPad = false;
  rig.clearLogs();
  rig.view.render(1);
  assert.ok(rig.draws.some((d) => d.key === 'prompt.0'), 'the touch keycap again');
  assert.equal(rig.events.some((e) => e.includes('pad-prompt.png')), false);
});

test('drawSky() window-light flicker applies normal alpha outside dip and drops by 0.3 when sin(t * 2.1) > 0.97', () => {
  const rig = makeRig({ w: 320, h: 200 });

  // Outside dip: sin(0.5 * 2.1) = 0.8674 <= 0.97
  rig.state.time = 0.5;
  assert.ok(Math.sin(0.5 * 2.1) <= 0.97);
  const expectedOut = 0.85 + Math.sin(0.5 * 7) * 0.05;
  rig.clearLogs();
  rig.view.drawOutdoorBackdrop(100, 20);
  const lightsOutIdx = rig.events.findIndex((e) => e.startsWith('ctx.drawImage(far-lights.png,'));
  assert.ok(lightsOutIdx > 0);
  assert.equal(rig.events[lightsOutIdx - 1], `ctx.alpha=${expectedOut}`);

  // Inside dip: sin(0.75 * 2.1) = 0.99999 > 0.97 -> 0.3 dimmer
  rig.state.time = 0.75;
  assert.ok(Math.sin(0.75 * 2.1) > 0.97);
  const expectedIn = 0.85 - 0.3 + Math.sin(0.75 * 7) * 0.05;
  rig.clearLogs();
  rig.view.drawOutdoorBackdrop(100, 20);
  const lightsInIdx = rig.events.findIndex((e) => e.startsWith('ctx.drawImage(far-lights.png,'));
  assert.ok(lightsInIdx > 0);
  assert.equal(rig.events[lightsInIdx - 1], `ctx.alpha=${expectedIn}`);

  // Tight bounds around > 0.97: t=0.6 (sin=0.952, no dip; >0.9 would dip) and t=0.65 (sin=0.979, dip; >0.99 wouldn't)
  rig.state.time = 0.6;
  assert.ok(Math.sin(0.6 * 2.1) > 0.95 && Math.sin(0.6 * 2.1) <= 0.97);
  const expectedNearOut = 0.85 + Math.sin(0.6 * 7) * 0.05;
  rig.clearLogs();
  rig.view.drawOutdoorBackdrop(100, 20);
  const lightsNearOutIdx = rig.events.findIndex((e) => e.startsWith('ctx.drawImage(far-lights.png,'));
  assert.ok(lightsNearOutIdx > 0);
  assert.equal(rig.events[lightsNearOutIdx - 1], `ctx.alpha=${expectedNearOut}`);

  rig.state.time = 0.65;
  assert.ok(Math.sin(0.65 * 2.1) > 0.97 && Math.sin(0.65 * 2.1) < 0.99);
  const expectedNearIn = 0.85 - 0.3 + Math.sin(0.65 * 7) * 0.05;
  rig.clearLogs();
  rig.view.drawOutdoorBackdrop(100, 20);
  const lightsNearInIdx = rig.events.findIndex((e) => e.startsWith('ctx.drawImage(far-lights.png,'));
  assert.ok(lightsNearInIdx > 0);
  assert.equal(rig.events[lightsNearInIdx - 1], `ctx.alpha=${expectedNearIn}`);
});

test('Aurelheim cherry, oak and wheat sway across the 0.35 sine threshold (0 at 0.33, 1 above 0.35)', () => {
  const rig = makeRig();
  rig.state.reduced = false;
  const t = 0.2;
  const phaseBelow = Math.asin(0.33) - t * 1.4;
  const phaseAbove = Math.asin(0.36) - t * 1.4;
  assert.ok(Math.abs(Math.sin(t * 1.4 + phaseBelow) - 0.33) < 1e-12);
  assert.ok(Math.sin(t * 1.4 + phaseAbove) > 0.35);

  for (const sprite of ['au.cherry', 'au.oak', 'au.wheat'] as const) {
    rig.clearLogs();
    rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite, phase: phaseBelow }), 0, 0, t);
    assert.equal(rig.draws[0]?.key, `${sprite}.0`, `${sprite} uses frame 0 at sin=0.33`);

    rig.clearLogs();
    rig.view.drawEnt(makeEnt({ kind: 'decor', x: 50, y: 100, sprite, phase: phaseAbove }), 0, 0, t);
    assert.equal(rig.draws[0]?.key, `${sprite}.1`, `${sprite} uses frame 1 at sin=0.36`);
  }
});

test('Aurelheim low-health pulse draws hurtVignette on its own at hp 1 with hurtFlash 0 and no dying', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'aurelheim', theme: 'aurelheim', outdoor: true });
  rig.state.au = rig.makeAuBundle();
  rig.combatState.hp = 1;
  rig.combatState.hurtFlash = 0;
  rig.combatState.dying = null;
  rig.state.defeatSeq = null;
  rig.state.time = 0.3;

  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.createdCanvases.length, 1, 'creates hurtVignette only (no dark vignette in Aurelheim)');
  const expected = 0.18 + Math.sin(0.3 * 4) * 0.08;
  assert.ok(rig.events.includes(`ctx.alpha=${expected}`), 'Aurelheim standalone pulse alpha matches formula');
});

test('wound sting dying source scales below its 0.85 cap (dying.t 0.5 gives 0.3)', () => {
  const rig = makeRig();
  rig.state.area = makeArea(['....', '####'], { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.combatState.hp = 5;
  rig.combatState.hurtFlash = 0;
  rig.combatState.dying = { t: 0.5 };

  rig.clearLogs();
  rig.view.render(1);
  assert.equal(rig.createdCanvases.length, 2, 'creates dark vignette and hurtVignette');
  assert.ok(rig.events.includes('ctx.alpha=0.3'), 'dying.t 0.5 yields sting alpha 0.3');
});

test('drawEnt() pins each animated entity\'s rate, phase, frame count and offsets over 2.4 s (T-035)', () => {
  const rig = makeRig();
  rig.body.x = 0; // body centre 5: every NPC below stands to its right, so it faces left
  rig.state.portalAppearT = 1;
  // Draws the entity at t = 0, 0.05, …, 2.4 s and collapses equal draws into runs: `key@x,y` (`<` when flipped)
  // followed by `×n`. Over 2.4 s a rate one step off (8 or 10 per second for 9, 1.5 for 1.6) gives other runs.
  const runs = (def: Partial<RenderEntity> & Pick<EntityDef, 'kind' | 'x' | 'y'>, pick = 0, withY = true): string[] => {
    const out: Array<[string, number]> = [];
    for (let k = 0; k <= 48; k++) {
      rig.clearLogs();
      rig.view.drawEnt(makeEnt(def), 0, 0, k / 20);
      const d = rig.draws[pick];
      const s = d ? `${d.key}@${d.args[0]}${withY ? `,${d.args[1]}` : ''}${d.args[2] ? '<' : ''}` : '-';
      if (out.length && out[out.length - 1][0] === s) out[out.length - 1][1]++;
      else out.push([s, 1]);
    }
    return out.map(([s, n]) => `${s}×${n}`);
  };
  const got: Record<string, string[]> = {
    bonfire: runs({ kind: 'bonfire', x: 50, y: 100 }),
    'bonfire, phase 0.5': runs({ kind: 'bonfire', x: 50, y: 100, phase: 0.5 }),
    torch: runs({ kind: 'torch', x: 50, y: 100, phase: 1.2 }),
    'lamp flame': runs({ kind: 'lamp', x: 50, y: 100, phase: 0.3 }, 1),
    portal: runs({ kind: 'portal', x: 50, y: 100, phase: 3 }),
    npc: runs({ kind: 'npc', x: 50, y: 100, sprite: 'npc.elder', phase: 0.7 }),
    crow: runs({ kind: 'crow', x: 50, y: 100, sprite: 'prop.crow', flip: true }),
    wisp: runs({ kind: 'wisp', x: 50, y: 100, sprite: 'prop.wisp', phase: 0.4 }, 0, false),
    lectern: runs({ kind: 'lectern', x: 50, y: 100, phase: 0.2 }),
    'pedestal item': runs({ kind: 'pedestal', x: 50, y: 100, sprite: 'prop.trophy', phase: 1 }, 1),
    'lit shrine': runs({ kind: 'shrine', x: 50, y: 100, lit: true, phase: 0.6 }),
    fountain: runs({ kind: 'decor', x: 50, y: 100, sprite: 'au.fountain', phase: 0.5 }),
    banner: runs({ kind: 'decor', x: 50, y: 100, sprite: 'au.banner', phase: 1.3 }),
    cherry: runs({ kind: 'decor', x: 50, y: 100, sprite: 'au.cherry', phase: 2 }),
    wheat: runs({ kind: 'decor', x: 50, y: 100, sprite: 'au.wheat', flip: true }),
    runestone: runs({ kind: 'decor', x: 50, y: 100, sprite: 'prop.runestone', phase: 0.4 }),
    candles: runs({ kind: 'decor', x: 50, y: 100, sprite: 'prop.candles' }),
    door: runs({ kind: 'door', x: 50, y: 100, sprite: 'prop.door' }),
  };
  // Graves and ferns pick a still variant from their column, not from the time.
  const variants = (sprite: string): string[] =>
    [0, 1, 2, 3, 4, 5].map((c) => {
      rig.clearLogs();
      rig.view.drawEnt(makeEnt({ kind: 'decor', x: c * T + 5, y: 100, sprite }), 0, 0, 1.3);
      return rig.draws[0].key;
    });
  got['grave by column'] = variants('prop.grave');
  got['fern by column'] = variants('prop.fern');
  // The portal's shimmer is 14 ± 3 px wide at sin(t * 4.5), 34 px tall, 38 px above its feet.
  const shimmer: string[] = [];
  for (let k = 0; k <= 12; k++) {
    rig.clearLogs();
    rig.view.drawEnt(makeEnt({ kind: 'portal', x: 50, y: 100 }), 0, 0, k / 10);
    shimmer.push(rig.events.find((e) => e.startsWith('ctx.fillRect('))!.slice(13, -1));
  }
  got['portal shimmer'] = shimmer;
  assert.deepEqual(got, {
    'bonfire': [
      'fire.0@50,101×3', 'fire.1@50,101×2', 'fire.2@50,101×2', 'fire.3@50,101×2', 'fire.4@50,101×3',
      'fire.5@50,101×2', 'fire.6@50,101×2', 'fire.7@50,101×2', 'fire.0@50,101×2', 'fire.1@50,101×3',
      'fire.2@50,101×2', 'fire.3@50,101×2', 'fire.4@50,101×2', 'fire.5@50,101×3', 'fire.6@50,101×2',
      'fire.7@50,101×2', 'fire.0@50,101×2', 'fire.1@50,101×2', 'fire.2@50,101×3', 'fire.3@50,101×2',
      'fire.4@50,101×2', 'fire.5@50,101×2',
    ],
    'bonfire, phase 0.5': [
      'fire.0@50,101×2', 'fire.1@50,101×2', 'fire.2@50,101×2', 'fire.3@50,101×2', 'fire.4@50,101×2',
      'fire.5@50,101×3', 'fire.6@50,101×2', 'fire.7@50,101×2', 'fire.0@50,101×2', 'fire.1@50,101×3',
      'fire.2@50,101×2', 'fire.3@50,101×2', 'fire.4@50,101×2', 'fire.5@50,101×2', 'fire.6@50,101×3',
      'fire.7@50,101×2', 'fire.0@50,101×2', 'fire.1@50,101×2', 'fire.2@50,101×3', 'fire.3@50,101×2',
      'fire.4@50,101×2', 'fire.5@50,101×2', 'fire.6@50,101×1',
    ],
    'torch': [
      'torch.1@50,100×2', 'torch.2@50,100×2', 'torch.3@50,100×3', 'torch.0@50,100×2', 'torch.1@50,100×2',
      'torch.2@50,100×2', 'torch.3@50,100×3', 'torch.0@50,100×2', 'torch.1@50,100×2', 'torch.2@50,100×2',
      'torch.3@50,100×3', 'torch.0@50,100×2', 'torch.1@50,100×2', 'torch.2@50,100×2', 'torch.3@50,100×2',
      'torch.0@50,100×3', 'torch.1@50,100×2', 'torch.2@50,100×2', 'torch.3@50,100×2', 'torch.0@50,100×2',
      'torch.1@50,100×3', 'torch.2@50,100×2',
    ],
    'lamp flame': [
      'torch.0@50,70×2', 'torch.1@50,70×2', 'torch.2@50,70×3', 'torch.3@50,70×2', 'torch.0@50,70×2',
      'torch.1@50,70×2', 'torch.2@50,70×2', 'torch.3@50,70×3', 'torch.0@50,70×2', 'torch.1@50,70×2',
      'torch.2@50,70×2', 'torch.3@50,70×2', 'torch.0@50,70×3', 'torch.1@50,70×2', 'torch.2@50,70×2',
      'torch.3@50,70×2', 'torch.0@50,70×3', 'torch.1@50,70×2', 'torch.2@50,70×2', 'torch.3@50,70×2',
      'torch.0@50,70×2', 'torch.1@50,70×3',
    ],
    'portal': [
      'prop.portal.0@50,101×3', 'prop.portal.1@50,101×3', 'prop.portal.2@50,101×3', 'prop.portal.3@50,101×3',
      'prop.portal.0@50,101×3', 'prop.portal.1@50,101×3', 'prop.portal.2@50,101×2', 'prop.portal.3@50,101×3',
      'prop.portal.0@50,101×3', 'prop.portal.1@50,101×3', 'prop.portal.2@50,101×3', 'prop.portal.3@50,101×3',
      'prop.portal.0@50,101×3', 'prop.portal.1@50,101×2', 'prop.portal.2@50,101×3', 'prop.portal.3@50,101×3',
      'prop.portal.0@50,101×3',
    ],
    'npc': [
      'npc.elder.0@50,100<×2', 'npc.elder.1@50,100<×7', 'npc.elder.2@50,100<×6', 'npc.elder.3@50,100<×6',
      'npc.elder.0@50,100<×6', 'npc.elder.1@50,100<×7', 'npc.elder.2@50,100<×6', 'npc.elder.3@50,100<×6',
      'npc.elder.0@50,100<×3',
    ],
    'crow': [
      'prop.crow.0@50,100×13', 'prop.crow.1@50,100×12', 'prop.crow.0@50,100×13', 'prop.crow.1@50,100×11',
    ],
    'wisp': [
      'prop.wisp.0@50×2', 'prop.wisp.1@50×4', 'prop.wisp.2@50×3', 'prop.wisp.0@50×4', 'prop.wisp.1@50×3',
      'prop.wisp.2@50×3', 'prop.wisp.0@50×3', 'prop.wisp.1@50×4', 'prop.wisp.2@50×3', 'prop.wisp.0@50×3',
      'prop.wisp.1@50×4', 'prop.wisp.2@50×3', 'prop.wisp.0@50×3', 'prop.wisp.1@50×4', 'prop.wisp.2@50×3',
    ],
    'lectern': [
      'prop.lectern.0@50,100×8', 'prop.lectern.1@50,100×10', 'prop.lectern.0@50,100×10', 'prop.lectern.1@50,100×10',
      'prop.lectern.0@50,100×10', 'prop.lectern.1@50,100×1',
    ],
    'pedestal item': [
      'prop.trophy.0@50,89×17', 'prop.trophy.0@50,88×10', 'prop.trophy.0@50,87×21', 'prop.trophy.0@50,88×1',
    ],
    'lit shrine': [
      'prop.shrine.1@50,101×1', 'prop.shrine.2@50,101×3', 'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3',
      'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3', 'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3',
      'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3', 'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3',
      'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3', 'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3',
      'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3', 'prop.shrine.1@50,101×2', 'prop.shrine.2@50,101×3',
    ],
    'fountain': [
      'au.fountain.0@50,100×2', 'au.fountain.1@50,100×3', 'au.fountain.2@50,100×4', 'au.fountain.0@50,100×3',
      'au.fountain.1@50,100×3', 'au.fountain.2@50,100×4', 'au.fountain.0@50,100×3', 'au.fountain.1@50,100×3',
      'au.fountain.2@50,100×4', 'au.fountain.0@50,100×3', 'au.fountain.1@50,100×3', 'au.fountain.2@50,100×4',
      'au.fountain.0@50,100×3', 'au.fountain.1@50,100×3', 'au.fountain.2@50,100×4',
    ],
    'banner': [
      'au.banner.1@50,100×6', 'au.banner.2@50,100×8', 'au.banner.0@50,100×7', 'au.banner.1@50,100×8',
      'au.banner.2@50,100×8', 'au.banner.0@50,100×7', 'au.banner.1@50,100×5',
    ],
    'cherry': [
      'au.cherry.1@50,100×12', 'au.cherry.0@50,100×37',
    ],
    'wheat': [
      'au.wheat.0@50,100<×6', 'au.wheat.1@50,100<×34', 'au.wheat.0@50,100<×9',
    ],
    'runestone': [
      'prop.runestone.0@50,100×8', 'prop.runestone.1@50,100×14', 'prop.runestone.0@50,100×13',
      'prop.runestone.1@50,100×14',
    ],
    'candles': [
      'prop.candles.0@50,100×14', 'prop.candles.1@50,100×13', 'prop.candles.0@50,100×13', 'prop.candles.1@50,100×9',
    ],
    'door': [
      'prop.door.0@50,100×49',
    ],
    'grave by column': [
      'prop.grave.0', 'prop.grave.1', 'prop.grave.2', 'prop.grave.0', 'prop.grave.1', 'prop.grave.2',
    ],
    'fern by column': [
      'prop.fern.0', 'prop.fern.1', 'prop.fern.0', 'prop.fern.1', 'prop.fern.0', 'prop.fern.1',
    ],
    'portal shimmer': [
      '43,62,14,34', '43,62,15,34', '42,62,16,34', '42,62,17,34', '42,62,17,34', '42,62,16,34', '43,62,15,34',
      '43,62,14,34', '44,62,13,34', '44,62,12,34', '45,62,11,34', '45,62,11,34', '44,62,12,34',
    ],
  });

  // The wisp bobs 3 px at sin(t * 2 + phase) and is not rounded.
  const bob = [0, 0.4, 0.8, 1.6].map((at) => {
    rig.clearLogs();
    rig.view.drawEnt(makeEnt({ kind: 'wisp', x: 50, y: 100, sprite: 'prop.wisp', phase: 0.4 }), 0, 0, at);
    return Number((rig.draws[0].args[1] as number).toFixed(3));
  });
  assert.deepEqual(bob, [101.168, 102.796, 102.728, 98.672]);
});

test('entity glows and the lantern: key, position and strength of each, in Feilheim and in Aurelheim (T-036)', () => {
  const rig = makeRig();
  const tiles = ['..........', '##########'];
  rig.state.cam = { x: 40, y: 10 };
  rig.state.prev = { x: 100, y: 120, cam: 40 };
  rig.state.camFollows = false;
  rig.body.x = 100;
  rig.body.y = 120;
  rig.state.portalAppearT = 0.8;
  // Every kind that glows, plus look-alikes that must not: an unread milestone, an unlit shrine, a facade that is not
  // the forge and plain decor. Each stands at its own x so the glow it gives is easy to tell apart.
  rig.state.ents = [
    makeEnt({ kind: 'bonfire', x: 60, y: 150 }),
    makeEnt({ kind: 'torch', x: 80, y: 150 }),
    makeEnt({ kind: 'lamp', x: 100, y: 150 }),
    makeEnt({ kind: 'portal', x: 120, y: 150 }),
    makeEnt({ kind: 'wisp', x: 140, y: 150, sprite: 'prop.wisp', phase: 0.4 }),
    makeEnt({ kind: 'lectern', x: 160, y: 150, phase: 1.1 }),
    makeEnt({ kind: 'milestone', x: 180, y: 150, read: true }),
    makeEnt({ kind: 'milestone', x: 190, y: 150, read: false }),
    makeEnt({ kind: 'facade', x: 200, y: 150, sprite: 'facade.forge' }),
    makeEnt({ kind: 'facade', x: 210, y: 150, sprite: 'facade.hall' }),
    makeEnt({ kind: 'shrine', x: 220, y: 150, lit: true }),
    makeEnt({ kind: 'shrine', x: 230, y: 150, lit: false }),
    makeEnt({ kind: 'decor', x: 240, y: 150, sprite: 'prop.custom', glow: [18, 0.7], phase: 0.3 }),
    makeEnt({ kind: 'tablet', x: 260, y: 150, sprite: 'prop.tablet', phase: 2 }),
    makeEnt({ kind: 'decor', x: 280, y: 150, sprite: 'prop.custom' }),
  ];
  // Every r.glow() but the loot's, as `key@x,y:alpha` with alpha to 4 decimals.
  const glows = (time: number): string[] => {
    rig.state.time = time;
    rig.clearLogs();
    rig.view.render(1);
    return rig.draws
      .filter((d) => d.kind === 'glow')
      .map((d) => `${d.key}@${d.args[0]},${d.args[1]}:${Number((d.args[2] as number).toFixed(4))}`);
  };
  const got: Record<string, string[]> = {};
  rig.state.area = makeArea(tiles, { id: 'kingdom', theme: 'kingdom', outdoor: true });
  rig.view.buildCaches();
  rig.pcState.facing = 1;
  got['kingdom, t 0'] = glows(0);
  got['kingdom, t 0.7'] = glows(0.7);
  rig.pcState.facing = -1;
  got['kingdom facing left, t 1.3'] = glows(1.3);
  rig.state.area = makeArea(tiles, { id: 'aurelheim', theme: 'aurelheim', outdoor: true });
  rig.state.au = rig.makeAuBundle();
  rig.view.buildCaches();
  got['aurelheim, t 0.7'] = glows(0.7);
  // The lantern sits 7 px ahead of the body's centre. Outside Aurelheim the lit shrine's fire is 6 px to the right; in
  // Aurelheim it is the sun at 0.42, and there is no lantern and no soul glow.
  assert.deepEqual(got, {
    'kingdom, t 0': [
      'glow.lantern@72,126:0.55', 'glow.fire@20,126:0.85', 'glow.torch@40,126:0.7', 'glow.torch@60,100:0.6',
      'glow.portal@80,116:0.544', 'glow.mystic@100,134:0.5967', 'glow.mystic@120,120:0.6569',
      'glow.mystic@140,130:0.35', 'glow.fire@160,124:0.4', 'glow.fire@186,116:0.55', 'glow.soul@200,134:0.3796',
      'glow.soul@220,134:0.4409',
    ],
    'kingdom, t 0.7': [
      'glow.lantern@72,126:0.5392', 'glow.fire@20,126:0.8284', 'glow.torch@40,126:0.6892',
      'glow.torch@60,100:0.5892', 'glow.portal@80,116:0.6154', 'glow.mystic@100,134:0.6669',
      'glow.mystic@120,120:0.6218', 'glow.mystic@140,130:0.35', 'glow.fire@160,124:0.3892',
      'glow.fire@186,116:0.5284', 'glow.soul@200,134:0.4492', 'glow.soul@220,134:0.3244',
    ],
    'kingdom facing left, t 1.3': [
      'glow.lantern@58,126:0.4896', 'glow.fire@20,126:0.7291', 'glow.torch@40,126:0.6396',
      'glow.torch@60,100:0.5396', 'glow.portal@80,116:0.4335', 'glow.mystic@100,134:0.5669',
      'glow.mystic@120,120:0.4864', 'glow.mystic@140,130:0.35', 'glow.fire@160,124:0.3396',
      'glow.fire@186,116:0.4291', 'glow.soul@200,134:0.3739', 'glow.soul@220,134:0.2506',
    ],
    'aurelheim, t 0.7': [
      'glow.fire@20,126:0.8284', 'glow.torch@40,126:0.6892', 'glow.torch@60,100:0.5892', 'glow.portal@80,116:0.6154',
      'glow.mystic@100,134:0.6669', 'glow.mystic@120,120:0.6218', 'glow.mystic@140,130:0.35',
      'glow.fire@160,124:0.3892', 'glow.sun@180,116:0.3984',
    ],
  });
});

test('render() hands the time and reduced motion to the grid, the traps and the Aurelheim bundle (T-037)', () => {
  const rig = makeRig();
  const tiles = ['..........', '##########'];
  rig.state.cam = { x: 40, y: 10 };
  rig.state.prev = { x: 100, y: 120, cam: 40 };
  rig.state.camFollows = false;
  rig.state.time = 1.25;
  // The calls that get the time or reduced motion, plus the gates that follow the slabs. Each event lists its
  // camX, camY, then t and reduced where the call takes them; the bundle's dynamic tiles also say whether they got
  // Aurelheim's barricades, timed gate and the arena's gates.
  const watched = [
    'grid.drawDynamicTiles',
    'traps.drawSlabs',
    'bossArena.drawGates',
    'au.drawBackdrop',
    'au.drawDynamicTiles',
    'au.drawAmbientLife',
  ];
  const calls = (): string[] => {
    rig.clearLogs();
    rig.view.render(1);
    return rig.events.filter((e) => watched.some((name) => e.startsWith(name + '(')));
  };
  const got: Record<string, string[]> = {};
  for (const reduced of [false, true]) {
    rig.state.reduced = reduced;
    for (const theme of ['kingdom', 'crypt', 'interior'] as const) {
      const id = theme === 'interior' ? 'hall' : theme;
      rig.state.area = makeArea(tiles, { id, theme, outdoor: theme === 'kingdom' });
      rig.state.au = null;
      got[`${theme}, reduced ${reduced}`] = calls();
    }
    // Aurelheim before its bundle has loaded draws like the kingdom; with the bundle, the bundle draws instead.
    rig.state.area = makeArea(tiles, { id: 'aurelheim', theme: 'aurelheim', outdoor: true });
    rig.state.au = null;
    got[`aurelheim without its bundle, reduced ${reduced}`] = calls();
    rig.state.au = rig.makeAuBundle();
    got[`aurelheim, reduced ${reduced}`] = calls();
  }
  const feilheim = (r: boolean) => [
    `grid.drawDynamicTiles(40,10,1.25,${r})`,
    `traps.drawSlabs(40,10,${r})`,
    'bossArena.drawGates(40,10)',
  ];
  const aurelheim = (r: boolean) => [
    `au.drawBackdrop(40,10,1.25,${r})`,
    `au.drawDynamicTiles(40,10,1.25,${r},true,true,true)`,
    `au.drawAmbientLife(40,10,1.25,${r})`,
  ];
  assert.deepEqual(got, {
    'kingdom, reduced false': feilheim(false),
    'crypt, reduced false': feilheim(false),
    'interior, reduced false': feilheim(false),
    'aurelheim without its bundle, reduced false': feilheim(false),
    'aurelheim, reduced false': aurelheim(false),
    'kingdom, reduced true': feilheim(true),
    'crypt, reduced true': feilheim(true),
    'interior, reduced true': feilheim(true),
    'aurelheim without its bundle, reduced true': feilheim(true),
    'aurelheim, reduced true': aurelheim(true),
  });
});

test('the crypt moon clips to both screen edges; interior bricks and pillars repeat by column (T-038)', () => {
  const rig = makeRig(); // 320 × 216
  // The moon: the sky columns 10–13 span x 160–224 in the world. Each camera gives the clip rect, or '-' when the
  // gap is off screen and nothing is clipped or drawn.
  rig.state.area = makeArea(['.'.repeat(40), '#'.repeat(40)], { id: 'crypt', theme: 'crypt', sky: [10, 13] });
  const moon = (camX: number): string => {
    rig.clearLogs();
    rig.view.drawCryptBackdrop(camX, 0);
    const rects = rig.events.filter((e) => e.startsWith('ctx.rect('));
    const clips = rig.events.filter((e) => e === 'ctx.clip').length;
    return rects.length ? `${rects.map((e) => e.slice(9, -1)).join(' ')} clip ${clips}` : `- clip ${clips}`;
  };
  const moons: Record<string, string> = {};
  for (const camX of [0, 140, 180, 223, 224, 260, -100, -159, -160]) moons[camX] = moon(camX);
  // No sky, no moon.
  rig.state.area = makeArea(['.'.repeat(40), '#'.repeat(40)], { id: 'crypt', theme: 'crypt' });
  moons['no sky'] = moon(0);
  assert.deepEqual(moons, {
    '0': '160,0,64,216 clip 1',
    '140': '20,0,64,216 clip 1',
    '180': '0,0,44,216 clip 1',
    '223': '0,0,1,216 clip 1',
    '224': '- clip 0',
    '260': '- clip 0',
    '-100': '260,0,60,216 clip 1',
    '-159': '319,0,1,216 clip 1',
    '-160': '- clip 0',
    'no sky': '- clip 0',
  });

  // Interior: bricks in columns c0..c1, with c0 = max(0, floor(camX / 16)) and
  // c1 = min(cols − 1, ceil((camX + 320) / 16)); rows 0–3 dark, 4–11 light. Pillars every 8 columns from c0 − c0 % 8
  // to c1 + 1: a shaft on rows 2–11, the cap 2 px left at row 2, the base 2 px left and 8 px above row 12.
  rig.state.area = makeArea(Array.from({ length: 15 }, () => '.'.repeat(40)), { id: 'hall', theme: 'interior' });
  rig.state.ents = [];
  const hall = (camX: number, camY: number) => {
    rig.clearLogs();
    rig.view.drawInteriorBackdrop(camX, camY);
    const of = (key: string) =>
      rig.draws.filter((d) => d.key === key).map((d) => [d.args[0], d.args[1]] as [number, number]);
    const dark = of('tile.brick-dark');
    const light = of('tile.brick');
    const xs = (a: Array<[number, number]>) => [...new Set(a.map(([x]) => x))];
    const ys = (a: Array<[number, number]>) => [...new Set(a.map(([, y]) => y))];
    const shafts = of('prop.pillar-shaft.0');
    return {
      bricks:
        `${dark.length} dark + ${light.length} light; x ${xs(light)[0]}…${xs(light).at(-1)} (${xs(light).length}); ` +
        `dark y ${ys(dark).join(',')}; light y ${ys(light).join(',')}`,
      shafts: `x ${xs(shafts).join(',')}; y ${ys(shafts).join(',')}`,
      caps: of('prop.pillar-cap.0').map(([x, y]) => `${x},${y}`).join(' '),
      bases: of('prop.pillar-base.0').map(([x, y]) => `${x},${y}`).join(' '),
    };
  };
  const halls: Record<string, ReturnType<typeof hall>> = {};
  for (const [camX, camY] of [[0, 0], [50, 12], [130, 0], [320, 0], [-20, 0]]) {
    halls[`${camX},${camY}`] = hall(camX, camY);
  }
  // At camX 320 the bricks stop at the last column (39), but the pillars still run to column 40.
  assert.deepEqual(halls, {
    '0,0': {
      bricks: '84 dark + 168 light; x 0…320 (21); dark y 0,16,32,48; light y 64,80,96,112,128,144,160,176',
      shafts: 'x 0,128,256; y 32,48,64,80,96,112,128,144,160,176',
      caps: '-2,32 126,32 254,32',
      bases: '-2,184 126,184 254,184',
    },
    '50,12': {
      bricks: '88 dark + 176 light; x -2…334 (22); dark y -12,4,20,36; light y 52,68,84,100,116,132,148,164',
      shafts: 'x -50,78,206,334; y 20,36,52,68,84,100,116,132,148,164',
      caps: '-52,20 76,20 204,20 332,20',
      bases: '-52,172 76,172 204,172 332,172',
    },
    '130,0': {
      bricks: '88 dark + 176 light; x -2…334 (22); dark y 0,16,32,48; light y 64,80,96,112,128,144,160,176',
      shafts: 'x -2,126,254; y 32,48,64,80,96,112,128,144,160,176',
      caps: '-4,32 124,32 252,32',
      bases: '-4,184 124,184 252,184',
    },
    '320,0': {
      bricks: '80 dark + 160 light; x 0…304 (20); dark y 0,16,32,48; light y 64,80,96,112,128,144,160,176',
      shafts: 'x -64,64,192,320; y 32,48,64,80,96,112,128,144,160,176',
      caps: '-66,32 62,32 190,32 318,32',
      bases: '-66,184 62,184 190,184 318,184',
    },
    '-20,0': {
      bricks: '80 dark + 160 light; x 20…324 (20); dark y 0,16,32,48; light y 64,80,96,112,128,144,160,176',
      shafts: 'x 20,148,276; y 32,48,64,80,96,112,128,144,160,176',
      caps: '18,32 146,32 274,32',
      bases: '18,184 146,184 274,184',
    },
  });
});

test('paintWhole() picks each tile in the kingdom, crypt and interior, with crypt edges and drips (T-039)', () => {
  const rig = makeRig();
  // Atlas rects back to frame names, so each drawImage on the painted tiles reads as `key@x,y`.
  const byRect = new Map<string, string>();
  for (const [key, f] of Object.entries(FRAMES)) byRect.set(f.slice(0, 4).join(','), key);
  const build = (tiles: string[], theme: 'kingdom' | 'crypt' | 'interior'): string[] => {
    const id = theme === 'interior' ? 'hall' : theme;
    rig.state.area = makeArea(tiles, { id, theme, outdoor: theme === 'kingdom' });
    const out: string[] = [];
    let style = '';
    for (const s of (rig.view.paintWhole('fore') as unknown as FakeCanvas).ctx.log) {
      const m = /^drawImage\(atlas\.png,(\d+),(\d+),(\d+),(\d+),(-?\d+),(-?\d+),/.exec(s);
      if (m) out.push(`${byRect.get(m.slice(1, 5).join(',')) ?? '?'}@${m[5]},${m[6]}`);
      else if (s.startsWith('fillStyle=')) style = s.slice(10);
      else if (s.startsWith('fillRect(')) out.push(`${style} ${s.slice(9, -1)}`);
    }
    return out;
  };
  const got: Record<string, string[]> = {
    kingdom: build(
      [
        '............',
        '.....=......',
        '........####',
        '.#####..####',
        '.#####..####',
        '.#####..#BB#',
        'BB####..B.##',
      ],
      'kingdom',
    ),
    crypt: build(
      [
        '..........',
        '..==...^..',
        '.####..#B.',
        '.#..#..#B#',
        '.####..###',
        '##########',
      ],
      'crypt',
    ),
    interior: build(['........', '..=.....', 'FFFF.##.', 'FFFF.##B', '#B#F.##.'], 'interior'),
  };
  // Each tile is drawn, then (crypt) its dark edges and the drip under an overhang, then (kingdom, interior) a tuft
  // 7 px above an open top. Row 4 column 2 of the kingdom is the bone: tileHash(4, 2) % 17 is 0 one row under the top.
  assert.deepEqual(got, {
    kingdom: [
      'tile.plank@80,16', 'tile.ground-top-l@128,32', 'tile.tuft-1@128,25', 'tile.ground-top-0@144,32',
      'tile.tuft-0@144,25', 'tile.ground-top-1@160,32', 'tile.ground-top-1@176,32', 'tile.tuft-1@176,25',
      'tile.ground-top-l@16,48', 'tile.ground-top-0@32,48', 'tile.tuft-1@32,41', 'tile.ground-top-1@48,48',
      'tile.tuft-0@48,41', 'tile.ground-top-0@64,48', 'tile.tuft-2@64,41', 'tile.ground-top-r@80,48',
      'tile.ground-side-l@128,48', 'tile.ground-0@144,48', 'tile.ground-0@160,48', 'tile.ground-2@176,48',
      'tile.ground-side-l@16,64', 'tile.ground-bone@32,64', 'tile.ground-0@48,64', 'tile.ground-1@64,64',
      'tile.ground-side-r@80,64', 'tile.ground-side-l@128,64', 'tile.ground-deep-0@144,64',
      'tile.ground-deep-1@160,64', 'tile.ground-deep-1@176,64', 'tile.ground-side-l@16,80',
      'tile.ground-deep-2@32,80', 'tile.ground-deep-1@48,80', 'tile.ground-deep-0@64,80', 'tile.ground-side-r@80,80',
      'tile.ground-side-l@128,80', 'tile.crypt-wall-2-3@144,80', 'tile.crypt-wall-2-2@160,80',
      'tile.ground-deep-1@176,80', 'tile.crypt-floor-1@0,96', 'tile.crypt-wall-2-1@16,96',
      'tile.ground-deep-2@32,96', 'tile.ground-deep-2@48,96', 'tile.ground-deep-2@64,96', 'tile.ground-side-r@80,96',
      'tile.crypt-wall-2-0@128,96', 'tile.ground-side-l@160,96', 'tile.ground-deep-1@176,96',
    ],
    crypt: [
      'tile.ledge@32,16', 'tile.ledge@48,16', 'tile.spikes-2@112,20', 'tile.crypt-floor-2@16,32',
      '#08090d 16,34,1,14', 'tile.crypt-floor-0@32,32', 'tile.crypt-under@32,48', 'tile.crypt-floor-0@48,32',
      'tile.crypt-under@48,48', 'tile.crypt-floor-1@64,32', '#08090d 79,34,1,14', 'tile.crypt-floor-0@112,32',
      '#08090d 112,34,1,14', 'tile.crypt-floor-0@128,32', '#08090d 143,34,1,14', 'tile.crypt-wall-1-3@16,48',
      '#08090d 16,48,1,16', '#08090d 31,48,1,16', 'tile.crypt-wall-1-2@64,48', '#08090d 64,48,1,16',
      '#08090d 79,48,1,16', 'tile.crypt-wall-1-3@112,48', '#08090d 112,48,1,16', 'tile.crypt-wall-2-2@128,48',
      'tile.crypt-floor-0@144,48', 'tile.crypt-wall-1-1@16,64', '#08090d 16,64,1,16', 'tile.crypt-floor-2@32,64',
      'tile.crypt-floor-0@48,64', 'tile.crypt-wall-1-0@64,64', '#08090d 79,64,1,16', 'tile.crypt-wall-1-1@112,64',
      '#08090d 112,64,1,16', 'tile.crypt-wall-1-0@128,64', 'tile.crypt-wall-1-1@144,64', 'tile.crypt-floor-1@0,80',
      'tile.crypt-wall-1-3@16,80', 'tile.crypt-wall-1-2@32,80', 'tile.crypt-wall-1-3@48,80',
      'tile.crypt-wall-1-2@64,80', 'tile.crypt-floor-2@80,80', 'tile.crypt-floor-2@96,80',
      'tile.crypt-wall-1-3@112,80', 'tile.crypt-wall-1-2@128,80', 'tile.crypt-wall-1-3@144,80',
    ],
    interior: [
      'tile.plank@32,16', 'tile.floor@0,32', 'tile.floor@16,32', 'tile.floor@32,32', 'tile.floor@48,32',
      'tile.ground-top-0@80,32', 'tile.tuft-1@80,25', 'tile.ground-top-0@96,32', 'tile.ground-deep-0@0,48',
      'tile.ground-deep-0@16,48', 'tile.ground-deep-0@32,48', 'tile.ground-deep-1@48,48', 'tile.ground-deep-0@80,48',
      'tile.ground-deep-1@96,48', 'tile.block@112,48', 'tile.ground-deep-0@0,64', 'tile.block@16,64',
      'tile.ground-deep-2@32,64', 'tile.ground-deep-0@48,64', 'tile.ground-deep-2@80,64', 'tile.ground-deep-2@96,64',
    ],
  });
});

test("the crypt's back wall: ragged top, lit lip, pillars, cobwebs, niches and vault shade (T-040)", () => {
  const rig = makeRig();
  // Sky over columns 16–20. Pillars may stand at columns 4, 13, 22 and 31: 13 is cut short by a block at row 5,
  // 31 hangs from a deeper ceiling. Niches may sit in columns 3, 7, 10, 28 and 31; a block at row 8 shuts both of 7's.
  rig.state.area = makeArea(
    [
      '################.....###############',
      '################.....###############',
      '..............................####..',
      '..............................####..',
      '....................................',
      '.............#......................',
      '....................................',
      '....................................',
      '.......#............................',
      '....................................',
      '....................................',
      '####################################',
      '####################################',
    ],
    { id: 'crypt', theme: 'crypt', sky: [16, 20] },
  );
  const byRect = new Map<string, string>();
  for (const [key, f] of Object.entries(FRAMES)) byRect.set(f.slice(0, 4).join(','), key);
  const back = rig.view.paintWhole('back') as unknown as FakeCanvas;
  const walls = new Map<number, number[]>(); // column -> rows of its wall stones
  const wallKeys: string[] = [];
  const rest: string[] = [];
  let style = '';
  for (const s of back.ctx.log) {
    const m = /^drawImage\(atlas\.png,(\d+),(\d+),(\d+),(\d+),(-?\d+),(-?\d+),/.exec(s);
    if (m) {
      const key = byRect.get(m.slice(1, 5).join(',')) ?? '?';
      const x = Number(m[5]);
      const y = Number(m[6]);
      if (key.startsWith('tile.crypt-wall-0-')) {
        const rows = walls.get(x / T) ?? [];
        rows.push(y / T);
        walls.set(x / T, rows);
        if (x < 2 * T && y < 2 * T) wallKeys.push(`${key}@${x},${y}`);
      } else rest.push(`${key}@${x},${y}`);
    } else if (s.startsWith('fillStyle=')) style = s.slice(10);
    else if (s.startsWith('fillRect(')) rest.push(`${style} ${s.slice(9, -1)}`);
  }
  // Each column's wall runs from its top row down to the last row, one stone per row.
  const tops = [...walls].map(([c, rows]) => `${c}:${rows[0]}${rows.length === 13 - rows[0] ? '' : '!'}`);
  // Columns 16–20 under the sky start lower (3, 2, 3, 4, 6); every other column stands from row 0. No '!' means each
  // column has one stone per row down to the bottom; the stones cycle through 4 variants by row and column parity.
  assert.deepEqual(tops, [
    '0:0', '1:0', '2:0', '3:0', '4:0', '5:0', '6:0', '7:0', '8:0', '9:0', '10:0', '11:0', '12:0', '13:0', '14:0',
    '15:0', '16:3', '17:2', '18:3', '19:4', '20:6', '21:0', '22:0', '23:0', '24:0', '25:0', '26:0', '27:0', '28:0',
    '29:0', '30:0', '31:0', '32:0', '33:0', '34:0', '35:0',
  ]);
  assert.deepEqual(wallKeys, [
    'tile.crypt-wall-0-0@0,0',
    'tile.crypt-wall-0-2@0,16',
    'tile.crypt-wall-0-1@16,0',
    'tile.crypt-wall-0-3@16,16',
  ]);
  // Then the lit lip on each broken top, the pillars at 4, 22 and 31 (shafts, cap and base 2 px left, a cobweb 14 px
  // right), the niches (variant (c + r) % 2), and the shade over the top 8 rows.
  assert.deepEqual(rest, [
    '#2e2f3c 256,48,16,1', '#14151d 256,49,16,1', '#2e2f3c 272,32,16,1', '#14151d 272,33,16,1',
    '#2e2f3c 288,48,16,1', '#14151d 288,49,16,1', '#2e2f3c 304,64,16,1', '#14151d 304,65,16,1',
    '#2e2f3c 320,96,16,1', '#14151d 320,97,16,1', 'prop.pillar-shaft.0@64,32', 'prop.pillar-shaft.0@64,48',
    'prop.pillar-shaft.0@64,64', 'prop.pillar-shaft.0@64,80', 'prop.pillar-shaft.0@64,96',
    'prop.pillar-shaft.0@64,112', 'prop.pillar-shaft.0@64,128', 'prop.pillar-shaft.0@64,144',
    'prop.pillar-shaft.0@64,160', 'prop.pillar-cap.0@62,32', 'prop.pillar-base.0@62,168', 'prop.cobweb.0@78,32',
    'prop.pillar-shaft.0@352,32', 'prop.pillar-shaft.0@352,48', 'prop.pillar-shaft.0@352,64',
    'prop.pillar-shaft.0@352,80', 'prop.pillar-shaft.0@352,96', 'prop.pillar-shaft.0@352,112',
    'prop.pillar-shaft.0@352,128', 'prop.pillar-shaft.0@352,144', 'prop.pillar-shaft.0@352,160',
    'prop.pillar-cap.0@350,32', 'prop.pillar-base.0@350,168', 'prop.cobweb.0@366,32', 'prop.pillar-shaft.0@496,64',
    'prop.pillar-shaft.0@496,80', 'prop.pillar-shaft.0@496,96', 'prop.pillar-shaft.0@496,112',
    'prop.pillar-shaft.0@496,128', 'prop.pillar-shaft.0@496,144', 'prop.pillar-shaft.0@496,160',
    'prop.pillar-cap.0@494,64', 'prop.pillar-base.0@494,168', 'prop.cobweb.0@510,64', 'prop.niche.0@48,112',
    'prop.niche.0@48,144', 'prop.niche.1@160,144', 'prop.niche.1@448,112', 'prop.niche.1@448,144',
    'prop.niche.0@496,112', 'prop.niche.0@496,144', 'linearGrad#1 0,0,576,128',
  ]);
  assert.deepEqual(back.ctx.gradients.map((gr) => [gr.args, gr.stops]), [
    [[0, 0, 0, 128], [[0, 'rgba(5,6,9,0.7)'], [1, 'rgba(5,6,9,0)']]],
  ]);
});

test("paintWhole() in Aurelheim: each tile, the ledge posts and the depth shading (T-041)", () => {
  const rig = makeRig();
  rig.state.au = rig.makeAuBundle();
  // Ledges at row 1 (columns 1–3: two posts; 9–10: one post in the middle; 12: over an 8-row drop, none), row 2
  // (column 13: nothing below, none) and row 3 (column 11: one short post onto the bridge).
  rig.state.area = makeArea(
    [
      '..............',
      '.===.....==.=.',
      '.............=',
      '...........=..',
      '.####.PPMMBR..',
      '.####.PPMMB...',
      '.#F##.PPMMB...',
      '.####.........',
      '.####.........',
      '.####.......#.',
      '.####.......#.',
      '.####.......#.',
    ],
    { id: 'aurelheim', theme: 'aurelheim', outdoor: true },
  );
  const byRect = new Map<string, string>();
  for (const [key, f] of Object.entries(AU_FRAMES_FAKE)) byRect.set(f.join(','), key);
  assert.equal(rig.view.paintWhole('back'), null);
  const log = (rig.view.paintWhole('fore') as unknown as FakeCanvas).ctx.log;
  const tiles: string[] = [];
  const posts: string[] = [];
  const shade = new Map<string, string[]>(); // alpha -> cells as column,row
  const other: string[] = [];
  let style = '';
  for (const s of log) {
    const m = /^drawImage\(au-atlas\.png,(\d+),(\d+),(\d+),(\d+),(-?\d+),(-?\d+),/.exec(s);
    const f = /^fillRect\((-?\d+),(-?\d+),(\d+),(\d+)\)$/.exec(s);
    if (m) tiles.push(`${byRect.get(m.slice(1, 5).join(',')) ?? '?'}@${m[5]},${m[6]}`);
    else if (s.startsWith('fillStyle=')) style = s.slice(10);
    else if (f && style.startsWith('rgba(52, 40, 46, ')) {
      const a = style.slice(17, -1);
      shade.set(a, [...(shade.get(a) ?? []), `${Number(f[1]) / T},${Number(f[2]) / T}`]);
    } else if (f && style === '#C6BFA9') posts.push(`${Number(f[1]) + 2}:${f[2]}-${Number(f[2]) + Number(f[4])}`);
    else if (!f) other.push(s);
  }
  // Grass on open earth, with ends where the next cell is empty; earth under it; cobble and marble open, wall under
  // them; 'B' always wall; the bridge and ledges as they are; 'F' not drawn. Variants by tileHash(c, r) % 3, walls by
  // row and column parity.
  assert.deepEqual(tiles, [
    'au.ledge@16,16', 'au.ledge@32,16', 'au.ledge@48,16', 'au.ledge@144,16', 'au.ledge@160,16', 'au.ledge@192,16',
    'au.ledge@208,32', 'au.ledge@176,48', 'au.grass-l@16,64', 'au.grass-2@32,64', 'au.grass-0@48,64',
    'au.grass-r@64,64', 'au.cobble-2@96,64', 'au.cobble-2@112,64', 'au.marble-2@128,64', 'au.marble-0@144,64',
    'au.wall-0@160,64', 'au.bridge@176,64', 'au.earth-2@16,80', 'au.earth-2@32,80', 'au.earth-1@48,80',
    'au.earth-0@64,80', 'au.wall-2@96,80', 'au.wall-3@112,80', 'au.wall-2@128,80', 'au.wall-3@144,80',
    'au.wall-2@160,80', 'au.earth-1@16,96', 'au.earth-2@48,96', 'au.earth-2@64,96', 'au.wall-0@96,96',
    'au.wall-1@112,96', 'au.wall-0@128,96', 'au.wall-1@144,96', 'au.wall-0@160,96', 'au.earth-0@16,112',
    'au.earth-1@32,112', 'au.earth-1@48,112', 'au.earth-0@64,112', 'au.earth-0@16,128', 'au.earth-2@32,128',
    'au.earth-0@48,128', 'au.earth-1@64,128', 'au.earth-0@16,144', 'au.earth-2@32,144', 'au.earth-0@48,144',
    'au.earth-0@64,144', 'au.grass-l@192,144', 'au.earth-1@16,160', 'au.earth-1@32,160', 'au.earth-2@48,160',
    'au.earth-2@64,160', 'au.earth-1@192,160', 'au.earth-2@16,176', 'au.earth-1@32,176', 'au.earth-0@48,176',
    'au.earth-1@64,176', 'au.earth-2@192,176',
  ]);
  // Each post as x:top-bottom: a run of 3 or more gets one 4 px in from each end, a shorter one one in the middle;
  // each runs from 8 px under the ledge to the first solid cell below, and none stands over a drop of more than 6
  // rows or nothing at all.
  assert.deepEqual(posts, ['20:24-64', '60:24-64', '160:24-64', '184:56-64']);
  const p = log.indexOf('fillStyle=#C6BFA9');
  assert.deepEqual(log.slice(p, p + 11), [
    'fillStyle=#C6BFA9', 'fillRect(18,24,4,40)', 'fillStyle=#F5F1E3', 'fillRect(18,24,1,40)', 'fillStyle=#A09884',
    'fillRect(21,24,1,40)', 'fillStyle=#E8E3D1', 'fillRect(17,24,6,2)', 'fillRect(17,62,6,2)', 'fillStyle=#7B7463',
    'fillRect(17,26,6,1)',
  ]);
  // The shading darkens 0.07 a row below each surface of '#', 'B', 'M' or 'P', up to 0.36; anything else starts the
  // count again ('F' at column 2, row 6). It comes after every tile and post, drawn source-atop.
  assert.deepEqual(Object.fromEntries(shade), {
    '0.070': ['1,5', '2,5', '2,8', '3,5', '4,5', '6,5', '7,5', '8,5', '9,5', '10,5', '12,10'],
    '0.140': ['1,6', '2,9', '3,6', '4,6', '6,6', '7,6', '8,6', '9,6', '10,6', '12,11'],
    '0.210': ['1,7', '2,10', '3,7', '4,7'],
    '0.280': ['1,8', '2,11', '3,8', '4,8'],
    '0.350': ['1,9', '3,9', '4,9'],
    '0.360': ['1,10', '1,11', '3,10', '3,11', '4,10', '4,11'],
  });
  assert.deepEqual(other, ['save', 'gco=source-atop', 'restore']);
  assert.ok(log.findLastIndex((s) => s.startsWith('drawImage(')) < p && p < log.indexOf('save'));
});

/**
 * The drawing ops of a fake canvas in area pixels, each with the fill, alpha and composite it was drawn with and
 * the rectangle it covers; gradients are named by their arguments and stops, which do not depend on the canvas.
 */
function paintOps(c: FakeCanvas): Array<{ op: string; x: number; y: number; w: number; h: number }> {
  let fill = '#000';
  let alpha = '1';
  let gco = 'source-over';
  const saved: Array<[string, string, string]> = [];
  const out: Array<{ op: string; x: number; y: number; w: number; h: number }> = [];
  for (const s of c.ctx.log) {
    if (s.startsWith('fillStyle=')) {
      fill = s.slice(10);
      const m = /^(?:linear|radial)Grad#(\d+)$/.exec(fill);
      if (m) {
        const gr = c.ctx.gradients[Number(m[1]) - 1];
        fill = JSON.stringify([gr.args, gr.stops]);
      }
    } else if (s.startsWith('alpha=')) alpha = s.slice(6);
    else if (s.startsWith('gco=')) gco = s.slice(4);
    else if (s === 'save') saved.push([fill, alpha, gco]);
    else if (s === 'restore') [fill, alpha, gco] = saved.pop()!;
    else {
      const d = /^drawImage\(([^,]+),(-?\d+),(-?\d+),(\d+),(\d+),(-?\d+),(-?\d+),(\d+),(\d+)\)$/.exec(s);
      const f = /^fillRect\((-?\d+),(-?\d+),(\d+),(\d+)\)$/.exec(s);
      if (d) out.push({ op: `${s} a${alpha} ${gco}`, x: +d[6], y: +d[7], w: +d[8], h: +d[9] });
      else if (f) out.push({ op: `${s} ${fill} a${alpha} ${gco}`, x: +f[1], y: +f[2], w: +f[3], h: +f[4] });
      else assert.ok(/^translate\(|^createLinearGradient\(|^stop\(/.test(s), `unexpected op ${s}`);
    }
  }
  return out;
}

test('each chunk draws what the whole area draws over it, across both seams, in every theme (T-054)', () => {
  const rig = makeRig();
  const grid = (fill: (c: number, r: number) => string) =>
    Array.from({ length: 40 }, (_, r) => Array.from({ length: 40 }, (_, c) => fill(c, r)).join(''));
  // Ground whose top is row 32 (tufts reach up into chunk row 0) with a gap at column 30, a hill from row 28 at
  // columns 10–14 whose deep tiles look up across the seam, planks across column 32 and a block below them.
  const kingdom = grid((c, r) =>
    (r >= 32 && c >= 20 && c !== 30) || (r >= 28 && c >= 10 && c <= 14) ? '#' : r === 31 && c >= 31 && c <= 33 ? '=' : c === 32 && r === 35 ? 'B' : '.');
  // Floors stacked across row 32 ('F' under 'F' turns deep), a plank row and a ground step with tufts.
  const interior = grid((c, r) =>
    r >= 31 && c <= 33 ? 'F' : r === 20 && c >= 28 && c <= 35 ? '=' : r >= 32 && c >= 36 ? '#' : c === 31 && r === 25 ? 'B' : '.');
  // A vault with the moon over 16–20, pillar columns 4, 13, 22 and 31 open from row 2 to 37 (31's cobweb reaches past
  // column 32), a shelf at row 31 whose drips hang into row 32, spikes and ledges at the seams.
  const crypt = grid((c, r) =>
    r < 2 || r >= 38 ? '#' : r === 31 && c >= 26 && c <= 36 && c !== 31 ? '#' : r === 37 && c === 33 ? '^' : r === 32 && (c === 31 || c === 32) ? '=' : '.');
  // Ledges at row 20 across column 32 (and one starting at 26, left of chunk 1's look), a two-tile ledge with its
  // post on the seam, one over a drop, a ledge at 29 whose post crosses row 32, ground and masonry deepening below.
  const aurelheim = grid((c, r) => {
    if (r === 20 && ((c >= 28 && c <= 36) || (c >= 5 && c <= 7))) return '=';
    if (r === 26 && c >= 26 && c <= 33) return '=';
    if (r === 12 && (c === 31 || c === 32)) return '=';
    if (r === 29 && c === 2) return '=';
    if (r === 10 && c === 38) return '=';
    if (r >= 24 && c >= 20 && c <= 39) return r === 24 && c === 30 ? 'R' : c >= 34 ? (r < 27 ? 'P' : r < 30 ? 'M' : 'B') : '#';
    if (r === 15 && (c === 31 || c === 32)) return '#';
    if (r >= 34 && c <= 19) return c === 3 ? 'F' : '#';
    return '.';
  });
  rig.state.au = rig.makeAuBundle();
  const cases: Array<[AreaDef, ChunkLayer[]]> = [
    [makeArea(kingdom, { id: 'kingdom', theme: 'kingdom', outdoor: true }), ['fore']],
    [makeArea(interior, { id: 'hall', theme: 'interior' }), ['fore']],
    [makeArea(crypt, { id: 'crypt', theme: 'crypt', sky: [16, 20] }), ['fore', 'back']],
    [makeArea(aurelheim, { id: 'aurelheim', theme: 'aurelheim', outdoor: true }), ['fore']],
  ];
  for (const [area, layers] of cases) {
    rig.state.area = area;
    for (const layer of layers) {
      const whole = paintOps(rig.view.paintWhole(layer) as unknown as FakeCanvas);
      const first = rig.createdCanvases.length;
      const joined = rig.view.paintWhole(layer, true) as unknown as FakeCanvas;
      const chunks = rig.createdCanvases.slice(first + 1);
      // Four chunks: 512 px and 128 px each way, drawn into place.
      assert.deepEqual(
        joined.ctx.log,
        chunks.map((k, i) => `drawImage(canvas#${k.id}(${k.width}x${k.height}),${(i % 2) * 512},${Math.floor(i / 2) * 512})`),
        `${area.theme} ${layer}`,
      );
      assert.deepEqual(chunks.map((k) => `${k.width}x${k.height}`), ['512x512', '128x512', '512x128', '128x128']);
      let crossing = 0;
      chunks.forEach((k, i) => {
        const x0 = (i % 2) * 512;
        const y0 = Math.floor(i / 2) * 512;
        assert.equal(k.ctx.log[0], `translate(${-x0},${-y0})`);
        assert.equal(k.ctx.imageSmoothingEnabled, false);
        const meets = (o: { x: number; y: number; w: number; h: number }) =>
          o.x < x0 + k.width && o.x + o.w > x0 && o.y < y0 + k.height && o.y + o.h > y0;
        const own = paintOps(k).filter(meets).map((o) => o.op);
        assert.deepEqual(own, whole.filter(meets).map((o) => o.op), `${area.theme} ${layer} chunk ${i}`);
        crossing += whole.filter((o) => meets(o) && (o.x < x0 || o.x + o.w > x0 + k.width || o.y < y0 || o.y + o.h > y0 + k.height)).length;
      });
      if (area.theme === 'crypt' && layer === 'fore') {
        // Nothing in the crypt's tiles crosses a seam, but the shelf at row 31 hangs its drips into chunk row 1.
        const under = FRAMES['tile.crypt-under'];
        assert.ok(paintOps(chunks[2]).some((o) => o.y === 512 && o.op.startsWith(`drawImage(atlas.png,${under.join(',')},`)));
      } else assert.ok(crossing > 0, `${area.theme} ${layer}: something crosses a seam`);
    }
  }
});

test('render() paints the chunks it draws, one more ahead a band a frame, lets far ones go and repaints stale ones (T-054, T-071)', () => {
  const rig = makeRig(); // a 320 × 216 view
  const body = rig.body;
  const look = (x: number, y: number) => {
    rig.state.cam = { x, y };
    rig.state.prev = { x: body.x, y: body.y, cam: x, camY: y };
    rig.state.camFollows = false;
  };
  /** Tile blits this frame as "canvas id:sx,sy,sw,sh,dx,dy". */
  const blits = (): string[] =>
    rig.events
      .map((e) => /^ctx\.drawImage\(canvas#(\d+)\((\d+)x(\d+)\),(-?\d+),(-?\d+),(\d+),(\d+),(-?\d+),(-?\d+),\d+,\d+\)$/.exec(e))
      .filter((m): m is RegExpExecArray => m !== null)
      .map((m) => `${m[1]}:${m.slice(4, 10).join(',')}`);
  const frame = () => {
    const before = rig.createdCanvases.length;
    rig.clearLogs();
    rig.view.render(1);
    // Chunk canvases only (they start by moving to the chunk); the vignettes are made on the first frame too.
    return rig.createdCanvases
      .slice(before)
      .filter((k) => k.ctx.log[0]?.startsWith('translate(') || (k.ctx.log[0] === 'save' && k.ctx.log.some((e) => e.startsWith('setTransform('))))
      .map((k) => `${k.width}x${k.height}`);
  };
  // A chunk ahead is painted a band of rows a frame (T-071): step() runs frames until it is whole and has joined.
  const pendingOf = () => (rig.view as unknown as { pending: unknown }).pending;
  const step = () => {
    const out = frame();
    for (let i = 0; i < 16 && pendingOf(); i++) out.push(...frame());
    return out;
  };
  const held = (s: WorldRenderer['tileChunks']) => {
    const out: string[] = [];
    s.forEach((cx, cy, _item, fresh) => out.push(`${cx},${cy}${fresh ? '' : '!'}`));
    return out;
  };

  // 100 × 80 tiles: chunk columns 0–3 (the last 4 tiles wide) and rows 0–2 (the last 16 tiles tall).
  const tall = makeArea(Array.from({ length: 80 }, (_, r) => (r >= 76 ? '#' : '.').repeat(100)), { id: 'kingdom', theme: 'kingdom' });
  rig.state.area = tall;
  const made = rig.createdCanvases.length;
  rig.view.buildCaches();
  assert.equal(rig.createdCanvases.length, made, 'nothing is painted before it is needed');

  // The view [100, 420) × [200, 416) lies in chunk (0, 0); 128 px ahead it reaches (1, 0), (0, 1) and (1, 1).
  look(100, 200);
  assert.deepEqual(step(), ['512x512', '512x512'], 'the chunk in view, then one ahead');
  const first = rig.view.tileChunks.fresh(0, 0) as unknown as FakeCanvas;
  assert.deepEqual(blits(), [`${first.id}:100,200,320,216,0,0`]);
  assert.deepEqual(held(rig.view.tileChunks), ['0,0', '1,0']);
  assert.deepEqual(step(), ['512x512']);
  assert.deepEqual(step(), ['512x512']);
  assert.deepEqual(step(), [], 'nothing left to paint ahead');
  assert.deepEqual(held(rig.view.tileChunks), ['0,0', '1,0', '0,1', '1,1']);
  assert.deepEqual(blits(), [`${first.id}:100,200,320,216,0,0`], 'the same canvas is drawn again');

  // Far down and right: the view [1280, 1600) × [1064, 1280) meets (2, 2) and the cut (3, 2); chunks more than 384 px
  // away go; (2, 1) is painted ahead.
  look(1280, 1064);
  assert.deepEqual(step(), ['512x256', '64x256', '512x512']);
  const c22 = rig.view.tileChunks.fresh(2, 2) as unknown as FakeCanvas;
  const c32 = rig.view.tileChunks.fresh(3, 2) as unknown as FakeCanvas;
  assert.deepEqual(blits(), [`${c22.id}:256,40,256,216,0,0`, `${c32.id}:0,40,64,216,256,0`]);
  assert.deepEqual(held(rig.view.tileChunks), ['1,1', '2,2', '3,2', '2,1']);

  // An edit at tile (70, 70) makes (2, 2) stale: it is painted again before it is drawn; (3, 2) is not.
  rig.view.invalidateTiles(70, 70, 71, 71);
  assert.deepEqual(held(rig.view.tileChunks), ['1,1', '2,2!', '3,2', '2,1']);
  assert.deepEqual(step(), ['512x256', '64x512'], 'the stale chunk, then (3, 1) ahead');
  const c22b = rig.view.tileChunks.fresh(2, 2) as unknown as FakeCanvas;
  assert.notEqual(c22b.id, c22.id);
  assert.deepEqual(blits(), [`${c22b.id}:256,40,256,216,0,0`, `${c32.id}:0,40,64,216,256,0`]);
  // A stale chunk out of view and beyond the look ahead waits until it is needed.
  rig.view.invalidateTiles(40, 40, 41, 41);
  assert.deepEqual(step(), []);
  assert.deepEqual(held(rig.view.tileChunks), ['1,1!', '2,2', '3,2', '2,1', '3,1']);

  // In the crypt the back wall is chunked too: drawn first, painted on demand; ahead, the tiles come before it.
  const vault = makeArea(Array.from({ length: 80 }, (_, r) => (r >= 76 ? '#' : '.').repeat(100)), { id: 'crypt', theme: 'crypt' });
  rig.state.area = vault;
  rig.view.buildCaches();
  assert.equal(rig.view.tileChunks.size + rig.view.backChunks.size, 0, 'a new area starts empty');
  look(100, 200);
  assert.deepEqual(step(), ['512x512', '512x512', '512x512']);
  const [b, t] = blits();
  assert.equal(b.split(':')[0], String((rig.view.backChunks.fresh(0, 0) as unknown as FakeCanvas).id));
  assert.equal(t.split(':')[0], String((rig.view.tileChunks.fresh(0, 0) as unknown as FakeCanvas).id));
  assert.deepEqual([held(rig.view.tileChunks), held(rig.view.backChunks)], [['0,0', '1,0'], ['0,0']]);
  for (let i = 0; i < 6; i++) step();
  assert.deepEqual([held(rig.view.tileChunks), held(rig.view.backChunks)], [['0,0', '1,0', '0,1', '1,1'], ['0,0', '1,0', '0,1', '1,1']]);
  // An edit there makes its chunk stale in both layers; both are painted again, the back wall first.
  rig.view.invalidateTiles(5, 5, 6, 6);
  assert.deepEqual([held(rig.view.tileChunks), held(rig.view.backChunks)], [['0,0!', '1,0', '0,1', '1,1'], ['0,0!', '1,0', '0,1', '1,1']]);
  assert.deepEqual(step(), ['512x512', '512x512']);
  assert.deepEqual([held(rig.view.tileChunks), held(rig.view.backChunks)], [['0,0', '1,0', '0,1', '1,1'], ['0,0', '1,0', '0,1', '1,1']]);

  // Outside the crypt there is no back wall; an area whose caches were not readied draws no tiles; nor does any after
  // a teardown.
  rig.state.area = tall;
  rig.view.buildCaches();
  look(100, 200);
  step();
  assert.equal(rig.view.backChunks.size, 0);
  rig.state.area = makeArea(Array.from({ length: 15 }, () => '#'.repeat(40)), { id: 'hall', theme: 'interior' });
  assert.deepEqual(step(), []);
  assert.deepEqual(blits(), []);
  rig.state.area = tall;
  rig.view.dropCaches();
  assert.deepEqual(step(), []);
  assert.deepEqual(blits(), []);
  assert.equal(rig.view.tileChunks.size + rig.view.backChunks.size, 0);
});

test('an edit repaints only its tiles, clipped, into each painted chunk, with the chunk\'s own offset (T-055, TD-040)', () => {
  const rig = makeRig();
  const look = (x: number, y: number) => {
    rig.state.cam = { x, y };
    rig.state.prev = { x: rig.body.x, y: rig.body.y, cam: x, camY: y };
    rig.state.camFollows = false;
  };
  const tall = makeArea(Array.from({ length: 80 }, (_, r) => (r >= 76 ? '#' : '.').repeat(100)), { id: 'kingdom', theme: 'kingdom' });
  rig.state.area = tall;
  rig.view.buildCaches();
  look(1280, 1064);
  for (let i = 0; i < 3; i++) rig.view.render(1);
  const c22 = rig.view.tileChunks.fresh(2, 2) as unknown as FakeCanvas;
  const c32 = rig.view.tileChunks.fresh(3, 2) as unknown as FakeCanvas;
  assert.ok(c22 && c32 && rig.view.tileChunks.fresh(1, 2) === null, 'chunks (2, 2) and (3, 2) are painted, (1, 2) is not');
  rig.view.invalidateTiles(97, 70, 98, 71);
  const made = rig.createdCanvases.length;
  const from22 = c22.ctx.log.length;
  const from32 = c32.ctx.log.length;
  // A block set at (64, 70), across the seam of chunk columns 1 and 2: its 3 × 3 tiles.
  tall.tiles[70] = tall.tiles[70].slice(0, 64) + '#' + tall.tiles[70].slice(65);
  rig.view.repaintTiles(63, 69, 66, 72);
  assert.equal(rig.createdCanvases.length, made, 'no canvas is made');
  assert.equal(rig.view.tileChunks.fresh(2, 2), c22 as unknown as HTMLCanvasElement, 'the chunk stays painted and up to date');
  assert.equal(c32.ctx.log.length, from32, 'a stale chunk is left to be painted whole');
  const ops = c22.ctx.log.slice(from22);
  // An absolute transform: the chunk's context still holds the translate it was first painted with.
  assert.deepEqual(ops.slice(0, 6), ['save', 'setTransform(1,0,0,1,-1024,-1024)', 'beginPath', 'rect(1024,1104,32,48)', 'clip', 'clearRect(1024,1104,32,48)']);
  assert.equal(ops.at(-1), 'restore');
  const whole = makeFakeCtx();
  (rig.view as unknown as { paintTiles(g: unknown, l: string, c0: number, r0: number, c1: number, r1: number): void }).paintTiles(whole, 'fore', 64, 69, 66, 72);
  assert.deepEqual(ops.slice(6, -1), whole.log, 'the same tiles as a whole paint of that range');
  assert.ok(ops.some((o) => o.includes('drawImage')), 'the new block is drawn');
});

test('a level-up draws fx.kindleup 0, 1, 2 at the feet, 0.15 s each, with a disc of light for its first 0.3 s (T-075)', () => {
  const rig = makeRig({ w: 300, h: 200 });
  rig.state.area = makeArea(['....', '####'], { id: 'crypt', theme: 'crypt' });
  const px = 50;
  const py = 90;
  const kindle = () => rig.draws.filter((d) => d.key.startsWith('fx.kindleup'));
  for (const [t, key] of [[0, 'fx.kindleup.0'], [0.149, 'fx.kindleup.0'], [0.15, 'fx.kindleup.1'], [0.31, 'fx.kindleup.2'], [0.449, 'fx.kindleup.2']] as const) {
    rig.state.levelUpT = t;
    rig.clearLogs();
    rig.view.drawLevelUp(10, 5, px, py);
    const f = FRAMES[key];
    assert.deepEqual(kindle().map((d) => [d.key, ...d.args.slice(0, 2)]), [[key, Math.round(px + rig.body.w / 2 - f[2] / 2 - 10), Math.round(py + rig.body.h + 2 - f[3] - 5)]], `t=${t}`);
  }
  // Done after its three frames, and nothing at all when no level-up plays.
  for (const t of [LEVELUP_FX.frame * LEVELUP_FX.frames, null]) {
    rig.state.levelUpT = t;
    rig.clearLogs();
    rig.view.drawLevelUp(10, 5, px, py);
    assert.equal(kindle().length, 0, `t=${t}`);
  }
  // The light: r 28 at the feet while t < 0.3, then gone.
  const disc = `L.light(${px + rig.body.w / 2 - 10},${py + rig.body.h - 12 - 5},${LEVELUP_FX.lightRadius},${LEVELUP_FX.lightStrength})`;
  for (const [t, on] of [[0, true], [0.299, true], [0.3, false], [null, false]] as const) {
    rig.state.levelUpT = t;
    rig.clearLogs();
    rig.view.drawDarkness(10, 5, px, py, 0);
    assert.equal(rig.lightCalls.includes(disc), on, `t=${t}`);
  }
});
