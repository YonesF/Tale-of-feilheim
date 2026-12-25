/** Adventure Mode: world simulation, rendering and interaction. */
import { Loop, Input, Renderer, Particles, type Action } from './engine/core.ts';
import { padActions, usePads, type PadFrame } from './engine/gamepad.ts';
import { createRng, randomSeed, type Rng } from './engine/rng.ts';
import { Cell, type Body, type TileMap } from './engine/physics.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from './data/player.ts';
import { BLESSINGS, BLESSING_LIST, type BlessingId } from './data/relics.ts';
import { DROPS } from './data/drops.ts';
import { Feel } from './engine/feel.ts';
import { Lighting } from './engine/light.ts';
import { buildWorld, T } from './world/areas.ts';
import { CRYPT_PORTAL_COL, CRYPT_REGIONS } from './world/crypt.ts';
import type { AreaDef, AreaId, EntityDef, PanelRequest } from './world/types.ts';
import { lamps } from './data/havens.ts';
import { isHaven, services, sites, type Haven, type Service } from './world/havens.ts';
import { counter, isRelic, tempered, trade } from './systems/havens.ts';
import { FEN } from './data/vesper.ts';
import { unlocked } from './world/vesper.ts';
import { Singer, SINGERS } from './combat/vesper.ts';
import { SORENNA, STAR_FLAGS } from './data/stjernheim.ts';
import { DOME } from './world/stjernheim.ts';
import { Star, STAR_FOES } from './combat/stars.ts';
import { SORENNA_FOE, type Sorenna } from './combat/sorenna.ts';
import { Skyworks, type SkyCompany } from './systems/skyworks.ts';
import { setStarArt } from './world/star-art.ts';
import { setCryptArt } from './world/crypt-art.ts';
import { CRYPT_NEW_FOES } from './combat/crypt-foes.ts';
import { FEILHEIM_FOES, type Foe, type Guardian } from './combat/foes.ts';
import { DREAD_FOES } from './combat/dreads.ts';
import { Horror, HORROR_FOES } from './combat/horrors.ts';
import { FAR_REST, HORROR_TIMING, HORRORS } from './data/horrors.ts';
import { ROAD_FOES } from './combat/road.ts';
import { Wretch, WRETCH_FOES } from './combat/wretches.ts';
import { WRETCHES } from './data/wretches.ts';
import { delve, isDelve, wardenFlag, wardensLeft, type DelveId } from './data/delves.ts';
import { delveColumn } from './world/delves.ts';
import { Ordeals } from './systems/ordeals.ts';
import { Keeper, KEEPER_FOES } from './combat/keepers.ts';
import { isVigil, remaining, seal, VIGILS, vigilIds, type Vigil } from './data/vigils.ts';
import { FoeRegistry } from './combat/registry.ts';
import { overlap, type Box, type World } from './combat/types.ts';
import { GameUI } from './systems/ui.ts';
import { Hud } from './systems/hud.ts';
import { renderPanel, renderHelp, itemDetail } from './systems/panels.ts';
import { moveFriends, renderWorldMap, wireWorldMap, type Friend, type MapState } from './worldmap/screen.ts';
import { landOf, WAY, WAYSTONES, type Land } from './data/waystones.ts';
import { flagOf, noteDiscovery } from './worldmap/atlas.ts';
import { primaryKey } from './engine/keybinds.ts';
import { actName, fillControls, skipName, tipText, type PromptDevice, type TipId } from './systems/prompts.ts';
import { onLedge, PHANTOM_TINT, PlayerController, type PlayerAttack } from './systems/player.ts';
import { ClassSkills } from './systems/skills.ts';
import { actionInfo, type ActionId } from './data/abilities.ts';
import { PlayerCombat } from './systems/combat.ts';
import { Finds } from './systems/finds.ts';
import { Loot } from './systems/pickups.ts';
import { Traps } from './systems/traps.ts';
import { BossArena } from './systems/arena.ts';
import { AreaGrid, cellOfTile } from './systems/area.ts';
import { renderGear, wireGear, type GearView } from './systems/equipment.ts';
import { CAM_V, VIEW_ROWS, cameraY, fixedCamY, isTall, type VerticalCam } from './systems/camera.ts';
import { WorldRenderer, frameKey, type Images } from './systems/render.ts';
import { galleryVoice, hushJeers, prepareGallery, sfx, wantAmbient, type Sfx } from '../scripts/sound.ts';
import { desktop, isAway } from '../scripts/desktop.ts';
import { getSettings, onSettingsChange, reducedMotion, shakeAllowed } from '../scripts/settings.ts';
import { refuse, replay } from './systems/feel.ts';
import { applySettingChange, renderControls, renderPause, renderSettings, type PauseView } from './systems/pause.ts';
import { moveFocus, type WidgetChange } from './systems/widgets.ts';
import { TreeEffects } from './systems/keywords.ts';
import { computeMods, type Mods } from './systems/mods.ts';
import { assignSlot, autoSlot, cleanRanks, decayRespecs, heartsAfter, pressNode, respec, respecPrice, slot2Skill, slottedSkill, spentPoints } from './systems/tree.ts';
import { firstFocus, infoHtml, nearestNode, newTreeView, renderTree, wireTree, type TreeScreen, type TreeView } from './systems/tree-ui.ts';
import { CLASS_BRANCH, TREE_RULES, treeNode } from './data/tree.ts';
import { NODE_TEXT, TREE_TEXT } from '../content/strings.ts';
import { paintSets } from './systems/armory.ts';
import { SUITS, wearSuit, armorBonus, armorName, equip, findArmor, piece, price, SLOTS, starterArmor } from './data/armor.ts';
import { toast, unlock } from '../scripts/achievements.ts';
import { createLocalStorageSaveStore, SaveManager, type Save } from './systems/save.ts';
import { asGuest, grant, pointsAvailable, ROAD_POINT, xpProgress, type XpSource } from './systems/growth.ts';
import { LEVELUP_FX } from './data/xp.ts';
import { OPENING } from './data/opening.ts';
import { XP_BAR_W } from './systems/hud.ts';
import { FRAMES } from '../generated/atlas.ts';
import { CAPES, HERO_CLASSES, CLASS_LEANS, DEFAULT_LOOK, type ClassId, type ClassLean, type HeroLook } from './data/looks.ts';
import { paintHeroAtlas } from './systems/look.ts';
import { wantMusic } from '../scripts/music/player.ts';
import { trackFor } from '../scripts/music/score.ts';
import { capeRows, drawWardrobePreview, loadOwnedCapes, paintCapes, pressCape, renderWardrobe, saveOwnedCapes } from './systems/wardrobe.ts';
import type {
  AuBark,
  AuBarricade,
  AuBeam,
  AuProjectile,
  AuRuneZone,
  AuSlashArc,
  AuTimedGate,
  AurelheimAudio,
  AurelheimBundle,
  DefeatSequence,
  KingAldric,
} from './aurelheim/index.ts';

import { Together, touches, type Other, type Shot } from './net/together.ts';
import { companyMenu, copyCode, Names, paintParty, tint, type Named } from './net/company.ts';
import { drawOther } from './net/others.ts';
import { guestStore, isRoad, welcomeTo } from './net/guest.ts';
import { canShare } from './net/lobby.ts';
import type { Room } from './net/room.ts';
import { Pursuit } from './combat/pursuit.ts';
import { VERMIN_FOES, setVerminArt, Centipede, type Pit } from './combat/vermin.ts';
import { floorOf, type Arsenal, type ArtCall, type Shot as ArtShot } from './combat/arts.ts';
import { BANE_BY_ID } from './combat/banes/index.ts';
import { drawBanesFront } from './world/banes-art.ts';
import { KITS } from './combat/kits.ts';
import { AILS, SILK } from './data/arts.ts';
import { Ails } from './systems/ails.ts';
import { drawAils, drawArts, lightArts, setSilkArt } from './world/arts-art.ts';
import { setStage } from './combat/sorenna.ts';
import { setHall } from './combat/vesper.ts';
import { blow, BOUTS, COLOSSEUM, COL_FLAGS, RINGS, wrathOf } from './data/colosseum.ts';
import { BOON_RULES, BOONS, type BoonId } from './data/boons.ts';
import { deal, sumOf, take, thirstOf, withBoons } from './systems/boons.ts';
import { boonSheet, renderBoons, renderGong, renderHand, wireBoons } from './systems/boon-ui.ts';
import { captureFall } from './world/falls.ts';
import { entrances } from './world/entrances.ts';
import { hecklers, jeer, type Volley } from './world/tomatoes.ts';
import { Gladiator, roll, wear } from './systems/glory.ts';
import { gongRank, titleBook } from './systems/glory-ui.ts';
import { honours, recordWin, winLabel } from './systems/honours.ts';
import { TROPHIES } from './data/trophies.ts';
import type { GiftKind } from './systems/favour.ts';
import { Gallery, visibleSeats, STANDS } from './world/gallery.ts';
import { boutLine, Colosseum, fallenText } from './systems/colosseum.ts';

interface Ent extends EntityDef {
  w: number;
  h: number;
  phase: number;
  opened: boolean;
  read: boolean;
  seen: boolean;
  openT: number;
  /** Urns: shattered. */
  done: boolean;
  /** Shrines: kindled on this visit. */
  lit: boolean;
}

/** Hit flashes, afterimages and the like: their tinted atlases are built up front, and again after a cape changes. */
const HIT_TINTS = ['#f6f1e6', '#8a71a8', '#c45a47', PHANTOM_TINT];

const INTERACTIVE = new Set([
  'npc',
  'sign',
  'door',
  'chest',
  'bonfire',
  'milestone',
  'lectern',
  'board',
  'pedestal',
  'stall',
  'portrait',
  'crow',
  'wisp',
  'shrine',
  'tablet',
  'portal',
]);

const STONE = ['#50515f', '#3c3d4c', '#6a6976', '#2e2f3c'] as const;

export interface GameOptions {
  onExit: () => void;
  /** Begin was pressed on a gamepad, so prompts start with its buttons (T-010). */
  usingPad?: boolean;
  /** The seed for gameplay randomness, a whole number from 0 to 4,294,967,295; a random one when left out (T-011). */
  seed?: number;
  /** Playing together (T-143, T-180): the room, and for a guest the save they play on in the host's journey. */
  online?: { room: Room; raw?: string };
  /** A new character's look from the creator (T-045); applied only to a fresh save. */
  look?: HeroLook;
  /**
   * The game follows the opening film (T-082, D-060): the wanderer kneels and rises as at the memory's end, facing
   * east under a camera already at rest, and the HUD fades in. The harnesses never set it.
   */
  opening?: boolean;
}

/**
 * The places whose door is the rest while you are inside (BUG-015): delves, vigils, the realms and the Colosseum.
 * Entering one from outside keeps the checkpoint you came with; leaving to the outside gives it back.
 */
function inner(a: string | undefined): boolean {
  return a !== undefined && (isDelve(a) || isVigil(a) || a === 'vesper' || a === 'stjernheim' || a === 'colosseum' || a === 'aurelheim');
}

/** Whose court each arena is. */
const COURTS: Readonly<Partial<Record<string, 'guardian' | 'maera' | 'sorenna' | 'aldric'>>> = { crypt: 'guardian', vesper: 'maera', stjernheim: 'sorenna', aurelheim: 'aldric' };
const KINGS_GREETING = [
  'You return with a sword in your hand, yet still you call yourself a savior.',
  'You mistake obedience for corruption.',
  'Look upon my kingdom. Do you see suffering? Do you see darkness?',
  'The people do not need freedom. They need faith.',
  'And faith requires sacrifice.',
];

export class Game {
  /** The seed this game's gameplay randomness started from (D-014, T-011): `__game.seed` in dev builds. */
  readonly seed: number;
  /** Gameplay randomness: spawn groups, drops, relic order, the blessing and foe choices. Test harnesses may swap it. */
  rng: Rng;
  private readonly armorRng: Rng;
  private ui: GameUI;
  private hud: Hud;
  private finds: Finds;
  private input: Input;
  private r: Renderer;
  private loop: Loop;
  private fx: Particles;
  private feel: Feel;
  private lighting = new Lighting();
  /** The mouse over the game's canvas in view pixels, while it is there (T-055). */
  private pointer: { x: number; y: number } | null = null;
  private areas: Partial<Record<AreaId, AreaDef>> = buildWorld();
  private area!: AreaDef;
  private ents: Ent[] = [];
  private foes: Foe[] = [];
  private foeRegistry = new FoeRegistry([...FEILHEIM_FOES, ...CRYPT_NEW_FOES, ...KEEPER_FOES, ...SINGERS, ...ROAD_FOES, ...WRETCH_FOES, ...VERMIN_FOES, ...DREAD_FOES, ...HORROR_FOES, ...STAR_FOES, SORENNA_FOE]);
  private aldric: KingAldric | null = null;
  private loot: Loot;
  private traps: Traps;
  private bossArena: BossArena;
  /** Stjernheim's own rules: wells, lenses, shards and trials. Asleep everywhere else. */
  private skyworks: Skyworks;
  private grid: AreaGrid;
  private view: WorldRenderer;
  // ── Realm IV — Aurelheim (lazy-loaded on demand) ──
  private au: AurelheimBundle | null = null;
  private auLoad: Promise<AurelheimBundle> | null = null;
  private auAudio: AurelheimAudio | null = null;
  private portalAppearT = 1;
  private transitioning = false;
  private fadeColor = '#050609';
  private auProjectiles: AuProjectile[] = [];
  /** What the bosses' arts have left on the wanderer (T-151). */
  private readonly ails = new Ails();
  private auBeams: AuBeam[] = [];
  private auRunes: AuRuneZone[] = [];
  private auSlashes: AuSlashArc[] = [];
  private auBarks: AuBark[] = [];
  private auBarricades: AuBarricade[] = [];
  private auTimedGate: AuTimedGate | null = null;
  private defeatSeq: DefeatSequence | null = null;
  private overwhelmFlash = 0;
  private awakeningT = 0;
  private echoText = '';
  private echoAlpha = 0;
  private player: Body = { x: 0, y: 0, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: false };
  private pc: PlayerController;
  /** State at the previous physics step, for render interpolation. */
  private prev = { x: 0, y: 0, cam: 0, camY: 0 };
  /** The vertical camera's memory in areas taller than the view (T-053). */
  private camV: VerticalCam = { anchor: 0 };
  private look = 24;
  private sitting = false;
  private resting = 0;
  private cam = { x: 0, y: 0 };
  /** True while the camera's target is inside the area's bounds (it is following the wanderer). */
  private camFollows = false;
  private time = 0;
  private near: Ent | null = null;
  private fade = { a: 1, dir: -1, then: null as null | (() => void) };
  private saves: SaveManager;
  private save: Save;
  private readBranches = new Set<string>();
  /** Set by test harnesses (`g.reduced = true` in measure.ts); null follows Settings. */
  private reducedPin: boolean | null = null;
  /** Reduced motion, read live: the Settings override or the system setting (T-009). */
  private get reduced(): boolean {
    return this.reducedPin ?? reducedMotion();
  }
  private set reduced(on: boolean) {
    this.reducedPin = on;
  }
  private ac = new AbortController();
  /** Which panel is open, so M and H can close their own panel again. */
  private counterAt?: {home:Haven; service:Service};
  private panelKind: 'counter' | 'map' | 'help' | 'content' | 'pause' | 'wardrobe' | 'gear' | 'tree' | 'boons' | 'gong' | 'glory' | null = null;
  /** A region found on the map (T-091) that no save has carried yet. */
  private mapFound = false;
  /** The skill tree screen's focus, this visit's pending ranks and its note (T-076). */
  private treeView: TreeView = newTreeView();
  /** What the equipment screen shows, kept while it redraws. */
  private gearView: GearView = {};
  /** The images the wanderer is painted from, kept to repaint him when a cape changes (T-046). */
  private readonly art: Images & { heroLook?: HTMLImageElement };
  /** Capes the player owns (D-038): their own key, so a New game keeps them. */
  private ownedCapes = loadOwnedCapes();
  private pauseView: PauseView = 'main';
  private opts: GameOptions;
  private resizeObs: ResizeObserver;
  private api: World;

  // ── The wanderer in combat ──
  private combat: PlayerCombat;
  private blessing: BlessingId | null = null;
  private checkpoint: { area: AreaId; spawn: string } = { area: 'kingdom', spawn: 'start' };
  /** The last rest before going down into a delve (T-142). */
  private aboveDelve: { area: AreaId; spawn: string } | null = null;
  /** A one-off control tip for the hint bar (keyboard and gamepad players; touch buttons are labelled). */
  private tip: { id: TipId; t: number; done: () => boolean } | null = null;
  /** What the visitor has tried so far this session, so tips stop once they are learned. */
  private tried = { interact: false, strike: false, dash: false, skill: false, crypt: false };
  /** The class skill's hits, bolts and effects (T-048, D-039). */
  private skills: ClassSkills;
  /** The skill tree's keywords and node effects in play (T-076): Burn, Exposed, Edge, motes, Last Stand. */
  private treeFx: TreeEffects;
  /** The modifier aggregate (T-076, TD-016) and what it was built from, rebuilt only when that changes. */
  private modsCache: Mods | null = null;
  private modsKey = '';
  private modsSave: object | null = null;
  /** Bumped by every change to the tree's ranks (learn, take back, respec), so `mods` rebuilds. */
  private treeRev = 0;
  /** Foes whose death has been paid in XP (T-075), or that were built dead (the Guardian once beaten). */
  private rewarded = new WeakSet<Foe>();
  /** Seconds since the last level-up while its effect plays (T-075), else null. */
  private levelUpT: number | null = null;

  constructor(stage: HTMLElement, img: Images & { heroLook?: HTMLImageElement }, opts: GameOptions) {
    this.opts = opts;
    this.seed = (opts.seed ?? randomSeed()) >>> 0;
    this.rng = createRng(this.seed);
    this.armorRng = createRng((this.seed ^ 0x72c49d) >>> 0);
    const signal = this.ac.signal;
    this.input = new Input(signal);
    this.input.usingPad = Boolean(opts.usingPad);
    this.pc = new PlayerController(this.player, {
      sfx: (name) => sfx(name),
      landingDust: (x, y) => {
        for (let i = 0; i < 5; i++)
          this.fx.emit(x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * 40, -20 - Math.random() * 20, 0.35, '#50515f', 1, 1);
      },
      dashBurst: (x, y) => this.burst(x, y, 5, STONE, 40, 1, 0.4),
      onTriedStrike: () => {
        this.tried.strike = true;
      },
      onTriedDash: () => {
        this.tried.dash = true;
      },
      hasRelic: (id) => this.has(id),
      hasWindBlessing: () => this.blessing === 'wind',
      lean: () => this.lean,
      skill: () => (this.ails.has('hush') ? null : this.skillId),
      skill2: () => (this.ails.has('hush') ? null : this.skill2Id),
      mods: () => this.mods,
      hinder: () => {
        const caught = this.area.id === 'colosseum' && this.foes.some(f => f.kind === 'spider' && !f.dead && f.arts?.inSilk(this.player));
        const speed = caught ? Math.min(SILK.speed, this.ails.speed) : this.ails.speed;
        const jump = this.ails.jump, slip = this.ails.has('slip');
        return speed < 1 || jump < 1 || slip ? { speed, jump, slip } : null;
      },
      onTriedSkill: () => {
        this.tried.skill = true;
      },
    });
    this.ui = new GameUI(stage, this.input, signal, {
      menu: () => this.openPause(),
      map: () => this.openMap(),
      help: () => this.openHelp(),
      ready: () => this.sayReady(),
    });
    this.hud = new Hud(this.ui.root);
    this.finds = new Finds(this.ui.root,()=>this.reduced);
    // A host plays and keeps their own journey. A guest walks in the host's, and brings home only what is theirs (T-180).
    const online = opts.online;
    const home = createLocalStorageSaveStore();
    this.saves = new SaveManager(online?.raw === undefined ? home : guestStore(home, online.raw));
    this.save = this.saves.save;
    if (online?.raw !== undefined) asGuest(this.save);
    // Storage may have changed while the title/creator was loading its images.
    if (opts.look && this.saves.loadResult.status === 'fresh') {
      this.save.character.look = { ...opts.look };
      this.saves.markDirty();
    }
    // The tree as this build knows it (T-076): unknown, unbuilt or ungated ranks come back as points.
    cleanRanks(this.save.character.tree, this.heroLook.cls);
    this.art = img;
    this.r = new Renderer(this.ui.viewport, paintHeroAtlas(img.atlas, img.heroLook, this.heroLook, FRAMES, this.armor), FRAMES);
    this.names = new Names(this.r.canvas);
    this.r.prepareTints(HIT_TINTS);
    this.wireMouse(signal);
    this.feel = new Feel(() => !shakeAllowed());
    this.feel.shared = Boolean(online);
    const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 4 || this.reduced;
    this.fx = new Particles(lowEnd ? 140 : 320);
    const game = this;
    this.combat = new PlayerCombat(this.player, this.pc, this.feel, {
      sfx: (name) => sfx(name),
      burst: (x, y, n, colors, speed, kind, life) => this.burst(x, y, n, colors, speed, kind, life),
      flinchHud: () => { this.gladiator.hit(); this.hud.flinch(); },
      hideBossBar: () => this.hud.hideBoss(),
      // In a bout the Colosseum's own death screen says it (T-152).
      showDeathTitle: (title, subtitle) => (this.fellInBout() ? this.fall() : this.ui.showTitle(title, subtitle, undefined, undefined, 'fall')),
      playerActive: () => this.playerActive(),
      get returning() {
        return game.traps.returning;
      },
      hasRelic: (id) => this.has(id),
      tryAldricDefeat: () => {
        if (this.area.id === 'aurelheim' && this.aldric && this.bossArena.arena === 'fight') {
          // Together the memory ends when nobody is left standing before him; until then one who falls rises at the shrine.
          if (this.together?.company.some((o) => o.shot!.hp > 0 && this.inCourt(o.body))) return false;
          this.together?.tell('aldric-end', false, false);
          this.startAldricDefeat(false);
          return true;
        }
        return false;
      },
      strikeBreakables: (box, atk) => this.strikeBreakables(box, atk),
      guard: (fromX, dmg) => this.skills.guard(fromX, dmg),
      mods: () => this.mods,
      tree: {
        bladeDamage: (f, a) => this.treeFx.bladeDamage(f, a),
        extraStop: (f) => this.treeFx.extraStop(f),
        bladeLanded: (f, a, opening) => {
          this.treeFx.bladeLanded(f, a, opening);
          this.drink();
        },
        dodged: () => {
          if (this.area.id === 'colosseum' && this.colosseum.phase === 'fight') {
            this.gallery.defend('dodge', this.player.x);
            this.gallery.favour.dodge(this.combat.hp);
          }
          this.treeFx.dodged(this.foes, this.cam.x - 40, this.cam.x + this.r.w + 40);
        },
        shielded: () => {
          if (this.area.id === 'colosseum' && this.colosseum.phase === 'fight') this.gallery.defend('guard', this.player.x);
          this.treeFx.shielded(this.foes, this.api);
        },
        hurt: () => this.treeFx.hurt(),
        lastStand: () => this.secondGrave() || this.treeFx.lastStand(this.foes),
      },
    });
    this.combat.hp = this.maxHp;
    this.skills = new ClassSkills(this.player, this.pc, {
      sfx: (name) => sfx(name),
      burst: (x, y, n, colors, speed, kind, life) => this.burst(x, y, n, colors, speed, kind, life),
      stop: (s) => this.feel.stop(s),
      shake: (a) => this.feel.shake(a),
      solidAt: (x, y) => this.grid.solidAt(x, y),
      groundAt: (x, y) => this.grid.groundAt(x, y),
      ward: () => this.addWard(),
      strikeBreakables: (box, atk) => this.strikeBreakables(box, atk),
      mods: () => this.mods,
    });
    this.treeFx = new TreeEffects(this.player, this.pc, {
      mods: () => this.mods,
      sfx: (name) => sfx(name),
      burst: (x, y, n, colors, speed, kind, life) => this.burst(x, y, n, colors, speed, kind, life),
      emit: (x, y, vx, vy, life, color, size, kind) => this.fx.emit(x, y, vx, vy, life, color, size, kind),
      stop: (s) => this.feel.stop(s),
      shake: (a) => this.feel.shake(a),
      heal: (n) => {
        if (this.combat.hp <= 0 || this.combat.hp >= this.maxHp) return false;
        this.combat.hp = Math.min(this.maxHp, this.combat.hp + n);
        return true;
      },
      ward: () => this.addWard(),
      cutCooldowns: (s) => this.pc.cutCooldowns(s),
      playerActive: () => this.playerActive(),
    });
    this.skills.tree = this.treeFx;
    this.loot = new Loot(this.player, this.combat, this.feel, this.save, T, {
      sfx: (name) => sfx(name),
      burst: (x, y, n, colors, speed, kind, life) => this.burst(x, y, n, colors, speed, kind, life),
      emitParticle: (x, y, vx, vy, life, color, size, kind) => this.fx.emit(x, y, vx, vy, life, color, size, kind),
      showTitle: (title, subtitle) => this.ui.showTitle(title, subtitle),
      unlockRelicsAchievement: () => unlock('relics'),
      groundAt: (x, y) => this.grid.groundAt(x, y),
      get time() {
        return game.time;
      },
      hasSoulsBlessing: () => this.blessing === 'souls',
      flaskBonus: () => this.lean.flaskBonus,
      get maxHp() {
        return game.maxHp;
      },
      hasRelic: (id) => this.has(id),
      writeSave: () => this.writeSave(),
      get rng() {
        return game.rng;
      },
      relicClaimed: () => this.grantXp({ kind: 'discovery', what: 'relic' }),
      // Aegis Flask (T-076): a flask also grants a ward heart.
      soulTaken: (n) => this.finds.soul(n),
      relicShown: id => this.finds.relic(id),
      flaskTaken: () => {
        this.finds.flask();
        if (this.mods.rules.has('aegis-flask')) this.addWard();
      },
    });
    this.traps = new Traps(this.player, this.combat, T, {
      sfx: (name) => sfx(name),
      stoneBurst: (x, y, n, speed, kind, life) => this.burst(x, y, n, STONE, speed, kind, life),
      get time() {
        return game.time;
      },
      playerActive: () => this.playerActive(),
      startPitFade: (onBlack) => {
        this.fade = { a: 0, dir: 1, then: onBlack };
      },
      snapPrev: (x, y) => {
        this.prev.x = x;
        this.prev.y = y;
      },
    });
    this.bossArena = new BossArena(this.player, this.pc, this.combat, this.feel, this.save, T, {
      sfx: (name) => sfx(name),
      stoneBurst: (x, y, n, speed, kind, life) => this.burst(x, y, n, STONE, speed, kind, life),
      emitParticle: (x, y, vx, vy, life, color, size, kind) => this.fx.emit(x, y, vx, vy, life, color, size, kind),
      showTitle: (title, subtitle, tone) => this.ui.showTitle(title, subtitle, undefined, undefined, tone),
      showBoss: (name, frac, marks) => this.hud.showBoss(name, frac, 'guardian', false, marks),
      hideBoss: () => this.hud.hideBoss(),
      writeSave: () => this.writeSave(),
      unlockGuardian: () => unlock('guardian'),
      bossWon: () => {
        this.grantXp({ kind: 'boss', boss: 'guardian' });
        this.findArmorAt('lord');
      },
      // The Guardian leaves souls, not a relic: those are bought (T-142).
      relicFrom: (x, y) => this.loot.hoard(x, y, DROPS.hoard.souls),
      later: (fn, ms) => this.later(fn, ms),
      spawnCryptPortal: (animate) => this.spawnCryptPortal(animate),
      solidAt: (x, y) => this.grid.solidAt(x, y),
      playerActive: () => this.playerActive(),
      currentArena: () => this.area.arena,
      currentMap: () => this.grid.map,
      currentCells: () => this.grid.cells,
    });
    this.grid = new AreaGrid(this.player, this.feel, this.save, T, {
      sfx: (name) => sfx(name),
      stoneBurst: (x, y, n, speed, kind, life) => this.burst(x, y, n, STONE, speed, kind, life),
      emitParticle: (x, y, vx, vy, life, color, size, kind) => this.fx.emit(x, y, vx, vy, life, color, size, kind),
      writeSave: () => this.writeSave(),
      // The hollow wall breaks once per save (its flag keeps it broken), so its XP is paid once (T-075).
      unlockOssuary: () => {
        unlock('ossuary');
        this.grantXp({ kind: 'discovery', what: 'ossuary' });
      },
      // The illusory wall is found once per visit; its XP is paid once per save, by its own flag (T-075).
      unlockIllusory: () => {
        unlock('illusory');
        this.grantXp({ kind: 'discovery', what: 'illusory' });
      },
      addCrumble: (c, r) => this.traps.addCrumble(c, r),
      addSpike: (c, r, timed) => this.traps.addSpike(c, r, timed),
      spikePhase: (c) => this.traps.spikePhase(c),
      isGateClosed: (col) => Boolean(this.bossArena.gates.get(col)?.closed),
      get rng() {
        return game.rng;
      },
    });
    if (img.crypt) setCryptArt(img.crypt);
    if (img.stars) setStarArt(img.stars);
    this.skyworks = new Skyworks({
      body: this.player,
      get flags() {
        return game.save.progress.flags;
      },
      foes: () => this.foes,
      spawnFoe: (kind, x, y) => {
        const n = this.foes.length;
        this.spawnFoe({ kind: 'foe', foe: kind, x, y });
        const foe = this.foes[n];
        if (foe instanceof Star) foe.appear();
        return foe ?? null;
      },
      wall: (col, rows, solid) => {
        // Opening puts back what the map has there: a ledge may cross the wall's line.
        for (let r = rows[0]; r <= rows[1]; r++)
          this.grid.cells[r * this.area.cols + col] = solid ? Cell.Solid : cellOfTile(this.area.tiles[r]![col]!, this.area.theme);
      },
      playerActive: () => this.playerActive(),
      jumpHeld: () => this.input.isDown('jump') || this.input.isDown('up'),
      dashing: () => Boolean(this.pc.dash),
      write: () => this.writeSave(),
      say: (name, lines) => this.ui.say(name, this.spoken(lines), () => undefined),
      title: (title, subtitle, tone) => this.ui.showTitle(title, subtitle, undefined, undefined, tone),
      sfx: (name) => sfx(name),
      discover: (what) => this.grantXp({ kind: 'discovery', what }),
      drop: (x, y, souls, flask) => this.loot.drop(x, y, souls, flask),
      relic: (x, y) => this.starRelic(x, y),
      armor: (boss) => this.awardArmor(boss),
      travel: (spawn) => this.enter('stjernheim', spawn),
      company: () => this.skyCompany,
      dismiss: (foes) => {
        for (const f of foes) this.burst(f.x, f.y - 10, 8, STONE, 50, 1, 0.5);
        this.foes = this.foes.filter((f) => !foes.includes(f));
      },
      gift: (name, souls, relic, armor) => this.gift(name, souls, relic, armor),
    });
    this.view = new WorldRenderer(
      {
        r: this.r,
        lighting: this.lighting,
        fx: this.fx,
        feel: this.feel,
        body: this.player,
        pc: this.pc,
        combat: this.combat,
        loot: this.loot,
        traps: this.traps,
        bossArena: this.bossArena,
        grid: this.grid,
        skills: this.skills,
        skyworks: this.skyworks,
        img,
        tileSize: T,
      },
      {
        get lamps() {
          const id=game.area?.counter?.home ?? game.area?.id;
          return isHaven(id) ? lamps(id,game.save.progress.flags) : 0;
        },
        get area() {
          return game.area;
        },
        get ents() {
          return game.ents;
        },
        get foes() {
          return game.foes;
        },
        get time() {
          return game.time;
        },
        get reduced() {
          return game.reduced;
        },
        get near() {
          return game.near;
        },
        get ring() {
          return BOUTS[game.colosseum.bout]?.ring ?? 0;
        },
        get volley() {
          return game.fallen;
        },
        get gallery() {
          return game.gallery;
        },
        get bout() {
          return game.colosseum.running ? game.colosseum.bout : null;
        },
        drawOthers: (camX: number, camY: number) => {
          for (const o of game.together?.company ?? []) drawOther(game.r, game.art, o, camX, camY, game.named);
          for (const f of game.foes) if (f.arts?.shots.length) drawArts(game.r.ctx, f.arts, camX, camY, game.time, game.r.w);
        },
        drawFront: (camX: number, camY: number) => {
          // What of the bosses' banes goes over the wanderer, under the light and fog (T-165).
          for (const f of game.foes) if (f.arts?.shots.length) drawBanesFront(game.r.ctx, f.arts, camX, camY, game.time);
        },
        drawAils: (camX: number, camY: number) => {
          const p = game.player;
          drawAils(game.r.ctx, game.ails.list, p.x + p.w / 2 - camX, p.y - camY, game.time, game.r.w, game.r.h);
        },
        otherLights: (lights: Array<[number, number, number, number]>) => {
          for (const o of game.together?.company ?? []) lights.push([o.body.x + 5, o.body.y + 10, 74, 0.9]);
          for (const f of game.foes) if (f.arts?.shots.length) lightArts(f.arts, lights);
        },
        get uiBusy() {
          return game.ui.busy;
        },
        get isTouch() {
          return game.ui.isTouch;
        },
        get usingPad() {
          return game.input.usingPad;
        },
        get cam() {
          return game.cam;
        },
        get prev() {
          return game.prev;
        },
        get camFollows() {
          return game.camFollows;
        },
        get portalAppearT() {
          return game.portalAppearT;
        },
        get au() {
          return game.au;
        },
        get auBarricades() {
          return game.auBarricades;
        },
        get auTimedGate() {
          return game.auTimedGate;
        },
        get auProjectiles() {
          return game.auProjectiles;
        },
        get auBeams() {
          return game.auBeams;
        },
        get auRunes() {
          return game.auRunes;
        },
        get auSlashes() {
          return game.auSlashes;
        },
        get auBarks() {
          return game.auBarks;
        },
        get aldric() {
          return game.aldric;
        },
        get defeatSeq() {
          return game.defeatSeq;
        },
        get overwhelmFlash() {
          return game.overwhelmFlash;
        },
        get fade() {
          return game.fade;
        },
        get fadeColor() {
          return game.fadeColor;
        },
        get echoText() {
          return game.echoText;
        },
        get echoAlpha() {
          return game.echoAlpha;
        },
        get levelUpT() {
          return game.levelUpT;
        },
        createCanvas: (width, height) => {
          const c = document.createElement('canvas');
          c.width = width;
          c.height = height;
          return c;
        },
      },
    );
    this.loop = new Loop((dt) => this.update(dt), (alpha) => this.render(alpha));
    this.input.onAction = (a) => this.onAction(a);

    this.api = {
      get time() {
        return game.time;
      },
      get map() {
        return game.held.size ? game.heldMap : game.grid.map;
      },
      // Online a foe goes for whoever is nearest, so its world may be looking at someone else (T-143).
      get player() {
        return game.aim?.body ?? game.player;
      },
      get reduced() {
        return game.reduced;
      },
      get playerActive() {
        return game.aim ? Boolean(game.aim.shot?.active) : game.playerActive();
      },
      get rng() {
        return game.rng;
      },
      solidAt: (x, y) => this.grid.solidAt(x, y) || (this.held.size > 0 && this.isHeld(Math.floor(x / T), Math.floor(y / T))),
      groundAt: (x, y) => this.grid.groundAt(x, y),
      hurtPlayer: (dmg, fromX) => (this.aim ? this.together!.hurt(this.aim, dmg, fromX) : this.combat.hurtPlayer(this.toll(dmg), fromX)),
      shove: (fromX, force) => {
        this.combat.shove(fromX, force);
        this.together?.sure('shove', fromX, force);
      },
      burst: (x, y, n, colors, speed, kind, life) => {
        this.burst(x, y, n, colors, speed, kind, life);
        this.together?.event(x, 'burst', Math.round(x), Math.round(y), n, colors, speed, kind, life);
      },
      shake: (a) => {
        this.feel.shake(a);
        this.together?.event(this.actor?.x ?? this.player.x, 'shake', a);
      },
      stop: (s) => this.feel.stop(s),
      sfx: (n) => {
        sfx(n);
        this.together?.event(this.actor?.x ?? this.player.x, 'sfx', n);
      },
      drop: (x, y, souls, chance) => {
        this.loot.drop(x, y, souls, chance);
        // Everyone near gets souls of their own.
        this.together?.sure('drop', x, y, souls, chance);
      },
      shock: (x, y, dir) => {
        this.bossArena.spawnShock(x, y, dir, this.actor);
        this.together?.sure('shock', Math.round(x), Math.round(y), dir);
      },
      spawnProjectile: (p) => {
        if (!this.au) return;
        this.together?.sure('au', 'p', p);
        const cfg = this.au!.combat.projectile;
        this.auProjectiles.push({
          kind: p.kind,
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          t: 0,
          maxT: p.kind === 'arrow' ? cfg.arrowMaxLifetime : cfg.orbMaxLifetime,
          crimson: Boolean(p.crimson),
          damage: p.damage ?? cfg.defaultDamage,
          gone: false,
        });
      },
      spawnBeam: (x, y, delay, crimson) => {
        if (!this.au) return;
        this.together?.sure('au', 'b', x, y, delay, crimson);
        this.auBeams.push({ x, y, t: 0, delay, activeDur: this.au.combat.beam.activeDuration, crimson: Boolean(crimson), fired: false, done: false });
      },
      spawnRune: (x, y, delay, crimson) => {
        if (!this.au) return;
        this.together?.sure('au', 'r', x, y, delay, crimson);
        this.auRunes.push({ x, y, t: 0, delay, activeDur: this.au.combat.rune.activeDuration, crimson: Boolean(crimson), fired: false, done: false });
      },
      art: (call) => {
        this.together?.sure('art', ...call);
      },
      spawnSlash: (x, y, dir, crimson) => {
        this.auSlashes.push({ x, y, dir, t: 0, crimson: Boolean(crimson) });
        this.together?.event(x, 'slash', Math.round(x), Math.round(y), dir, Boolean(crimson));
      },
      bark: (x, y, text) => {
        this.auBarks.push({ x, y, text, t: 0, maxT: 2.6 });
        this.together?.event(x, 'bark', Math.round(x), Math.round(y), text);
      },
    };

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.ac.signal.addEventListener('abort', onSettingsChange((next, prev) => {
      // A Resolution changes the renderer's pixels even where the frame keeps its CSS size (BUG-034).
      if (next.zoom !== prev.zoom || next.resolution !== prev.resolution) this.resize();
    }));
    // So does the screen's scale (moving the window to another monitor, or the OS's scaling): no resize event follows.
    const watchScale = (): void => {
      matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
        'change',
        () => {
          this.resize();
          watchScale();
        },
        { once: true, signal },
      );
    };
    watchScale();
    this.resizeObs.observe(this.ui.viewport);
    window.addEventListener('keydown', (e) => this.ui.trapFocus(e), { signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        // Friends play on while one looks at something else, and may need what this game moves.
        if (document.hidden && this.together) this.loop.unseen();
        else if (document.hidden) {
          this.carryMap();
          this.saves.flush();
          this.loop.stop();
          this.pauseWhileAway();
        } else if (!this.ui.panelOpen || this.together) this.loop.start();
        // The wind falls silent in a background tab and returns with you (only in Feilheim).
        if (this.area?.theme !== 'aurelheim') wantAmbient(!document.hidden && this.panelKind !== 'gear');
        this.input.clear();
      },
      { signal },
    );
    window.addEventListener('pagehide', () => {
      this.carryMap();
      this.saves.flush();
    }, { signal });
    // The desktop game waits while another window is in front (T-130). The focus may be gone for an instant only, as while
    // Windows rearranges its windows, so whether the player really left is asked a moment later.
    if (desktop) window.addEventListener('blur', () => this.later(() => this.pauseWhileAway(), 150), { signal });
    this.ui.root.addEventListener('click', (e) => this.onPanelClick(e), { signal });
    // At the Cloakwright's, the cape you move to is the one the preview shows.
    this.ui.root.addEventListener('focusin', (e) => {
      const cape = (e.target as HTMLElement).closest<HTMLElement>('[data-cape]');
      if (cape?.dataset.cape && this.panelKind === 'wardrobe') this.previewCape(cape.dataset.cape);
    }, { signal });
    this.ui.root.addEventListener('g-change', (e) => applySettingChange((e as CustomEvent<WidgetChange>).detail), { signal });
    // Gamepads last, once the game is whole: from here the game hears them instead of the title screen.
    usePads(signal, (f) => this.onPad(f), () => this.onPadLost());
  }

  start(): void {
    this.resize();
    if (this.opts.online) this.gather(this.opts.online.room);
    this.enter('kingdom', 'start', false);
    if (this.opts.opening) this.wakeFromOpening();
    this.ui.showTitle('The Awakening Grounds', 'Home');
    if (this.saves.notice) this.ui.showNotice(this.saves.notice);
    // A browser that stops taking writes says so (SAVE-3); the desktop window warns and retries on its own.
    if (!desktop) this.saves.onWriteProblem = (notice) => (notice ? this.ui.showNotice(notice) : this.ui.hideNotice());
    if (this.save.progress.flags.sorenna) this.preloadAurelheim().catch(() => undefined);
    if (!this.ui.isTouch) {
      const x0 = this.player.x;
      this.tip = { id: 'move', t: 20, done: () => this.tried.interact || Math.abs(this.player.x - x0) > 160 };
    }
    this.loop.start();
    // Not in a tab already hidden while the game loaded: visibilitychange starts the wind on return (BUG-035).
    wantAmbient(!document.hidden);
    // The player may have gone to another window while the game was loading.
    this.pauseWhileAway();
  }

  // ── Playing together (T-143, T-180) ──────────────────────────────────
  private together: Together | null = null;
  /** Whether this is someone else's journey: only what is the wanderer's own is brought home from it. */
  private get guest(): boolean {
    return this.opts.online?.raw !== undefined;
  }
  /** The other player a foe's world is looking at just now, and the foe that is acting. */
  private aim: Other | null = null;
  private actor: Foe | null = null;
  private party: HTMLElement | null = null;
  private partyT = 0;
  /** Whose names stand over this picture (net/company.ts). */
  private readonly named: Named[] = [];
  private readonly names: Names;
  private lookSent = '';
  /** Where to stand once the next area is built: beside a friend. */
  private landing: { x: number; y: number } | null = null;

  private gather(room: Room): void {
    this.party = document.createElement('div');
    this.party.className = 'g-party';
    // Under the panels, so an open map or bag is never written over.
    this.ui.root.insertBefore(this.party, this.ui.root.querySelector('.g-panel'));
    this.lookSent = this.lookNow();
    this.together = new Together(room, {
      area: () => this.area.id,
      shot: () => this.shotNow(),
      foes: () => this.foes,
      setFoes: (foes) => {
        this.foes = foes;
      },
      spawn: (kind, x, y) => {
        const foe = this.foeRegistry.spawn(kind, x, y, { tileSize: T, flags: this.save.progress.flags, rng: this.rng });
        // In the ring they are shades of themselves; anywhere else a boss is the boss, for whoever comes to keep it.
        if (foe && this.area.id !== 'colosseum') this.wireBoss(foe);
        return foe;
      },
      vital: (f) => f.isBoss && this.bossArena.arena === 'fight',
      facing: (other, fn) => {
        const was = this.aim;
        this.aim = other;
        fn();
        this.aim = was;
      },
      strike: (f, dmg, dir) => {
        this.actor = f;
        f.hit(dmg, dir, this.api);
        this.actor = null;
      },
      hurt: (dmg, fromX) => this.combat.hurtPlayer(dmg, fromX),
      play: (e) => this.playEvent(e),
      flag: (key) => this.roadCame(key),
      ordeal: (id, x, y, from) => {
        if (id.startsWith('ordeal-')) this.ordeals.begin({ id, x, y });
        else if (id.startsWith('star-trial-')) this.skyworks.asked(id.slice(11));
        else if (id === 'gong') this.strikeGong();
        else if (id === 'court-heard') this.courtHeard.add(from);
        else if (id.startsWith('ready-')) this.boonReady.add(Number(id.slice(6)));
      },
      setTime: (t) => {
        // Blades and spikes keep the host's time, so all see them swing alike.
        if (Math.abs(t - this.time) > 0.2) this.time = t;
      },
      changed: () => this.showParty(),
    });
    if (room.isHost) room.welcome = () => welcomeTo(this.save);
    room.onEnd = () => {
      toast('The world has closed', 'The host left or the connection was lost. What you earned is yours');
      this.later(() => this.exit(), 0);
    };
    this.feel.shared = true;
    this.roadTold = new Set(Object.keys(this.save.progress.flags).filter((k) => this.save.progress.flags[k]));
    desktop?.setShared?.(true);
    this.showParty();
  }

  /** The road's flags the others have been told of, or told you. */
  private roadTold = new Set<string>();

  /** Tells the others what has changed on the road since the last look: it is one journey, wherever each of you stands. */
  private tellRoad(): void {
    if (!this.together) return;
    const flags = this.save.progress.flags;
    for (const k in flags) {
      if (!flags[k] || this.roadTold.has(k)) continue;
      this.roadTold.add(k);
      if (isRoad(k)) this.together.flag(k);
    }
  }

  /** A friend has changed the road: a stone woken, a seal broken, a boss fallen. */
  private roadCame(key: string): void {
    const flags = this.save.progress.flags;
    if (!isRoad(key) || flags[key]) return;
    this.roadTold.add(key);
    const [head, id = '', n = ''] = key.split('.');
    if (key === 'guardian' || key === 'maera' || key === 'sorenna') return this.bossFell(key);
    if (head === 'stjern') return this.skyworks.came(key, this.area);
    if (head === 'delve' && this.area.id === id) return this.wardenDown(this.area.id as DelveId, Number(n));
    if (head === 'seal' && this.area.id === id) return this.sealBroken(this.area.id as Vigil, Number(n), this.player.x, this.player.y);
    if (key === 'ossuary') {
      if (this.area.id === 'crypt') return this.grid.openHollow();
      this.grantXp({ kind: 'discovery', what: 'ossuary' });
    }
    flags[key] = true;
    this.writeSave();
    // The end of the memory is everyone's; whoever is still in it wakes by themselves.
    if (key === 'aurelheimCompleted' && this.area.id !== 'aurelheim') {
      this.grantXp({ kind: 'boss', boss: 'aldric' });
      toast('The memory fades', 'Your company has stood before King Aldric');
    }
    // A waystone one of you wakes is awake for all (T-144).
    if (!key.startsWith(WAY)) return;
    const land = key.slice(WAY.length);
    // The map shows a stone only in a land that has been found, so its land is found with it.
    flags[flagOf(`wilds.${land}`)] = true;
    for (const e of this.ents) if (landOf(e.id) === land) this.light(e);
  }

  /** What a friend's deed is worth to you, who were elsewhere. */
  private gift(name: string, souls: number, relic: boolean, armor: boolean): void {
    this.save.character.souls += souls + (relic ? DROPS.hoard.souls : 0);
    toast(name, `Your company · ${souls + (relic ? DROPS.hoard.souls : 0)} souls`);
    if (relic) this.findArmorAt('lord');
    if (armor) this.awardArmor(true);
    this.writeSave();
  }

  /** The company as Stjernheim's trials see it. */
  private get skyCompany(): SkyCompany | null {
    const tg = this.together;
    if (!tg) return null;
    const p = this.player;
    return {
      keeps: tg.keeps,
      ask: (id) => tg.askOrdeal(id, 0, 0),
      tell: (...e) => tg.tell(...e),
      standing: (b) => {
        const within = (q: { x: number; y: number }) => q.x > b.left - T && q.x < b.right + T && q.y > b.top - T && q.y < b.bottom + T;
        return (!this.combat.dying && within(p)) || tg.company.some((o) => o.shot!.hp > 0 && within(o.body));
      },
    };
  }

  /** Columns that are walls to the foes here though a friend may walk through them: a gate or a trial's wall (T-180). */
  private held = new Map<number, readonly [number, number]>();
  private readonly heldMap: TileMap = (() => {
    const game = this;
    return {
      get cols() { return game.grid.map.cols; },
      get rows() { return game.grid.map.rows; },
      get size() { return game.grid.map.size; },
      cell: (c: number, r: number) => (game.isHeld(c, r) ? Cell.Solid : game.grid.map.cell(c, r)),
    };
  })();
  private isHeld(c: number, r: number): boolean {
    const rows = this.held.get(c);
    return rows !== undefined && r >= rows[0] && r <= rows[1];
  }

  // ── A boss's court, together (T-180) ─────────────────────────────────
  /** Seconds the court has stood empty, or the king has spoken; and until it is told of again. */
  private courtT = 0;
  private courtTell = 0;
  /** Who has heard the king out. */
  private readonly courtHeard = new Set<number>();
  /** Whether he has begun to speak to you. */
  private courtSaid = false;
  private courtBar = false;

  private inCourt(b: { x: number; y: number }): boolean {
    const a = this.area.arena;
    // Once it has begun, whoever is past the gate is inside: a boss may shove you all the way back to it.
    const on = this.bossArena.arena === 'intro' || this.bossArena.arena === 'fight';
    return Boolean(a) && (on ? b.x >= (a!.gates[0] + 1) * T - 1 : b.x > a!.trigger) && b.x < a!.gates[1] * T && (this.area.id !== 'stjernheim' || b.y > (DOME.floor - 14) * T);
  }

  /**
   * The arena when the story is played together. The place's keeper decides when the fight begins and ends; everyone sees
   * the same. The gate falls behind each of you as you come in, so a friend who is late, or has fallen and risen, can
   * always join. With nobody left standing inside, the boss goes back to its rest, whole.
   */
  private holdCourt(dt: number, a: NonNullable<AreaDef['arena']>): void {
    const tg = this.together!;
    const kind = COURTS[this.area.id];
    if (!kind || this.defeatSeq) return;
    const { bossArena } = this;
    const boss = this.foes.find((f) => f.kind === kind && !f.dead);
    const inside = this.inCourt(this.player);
    const phase = bossArena.arena;
    const on = phase === 'intro' || phase === 'fight';
    if (phase !== 'won') {
      const [west, east] = a.gates;
      const shut = bossArena.gates.get(west)?.closed && this.player.x > (west + 1) * T;
      bossArena.setGate(west, on && Boolean(inside || shut));
      if (on || this.area.id !== 'crypt') bossArena.setGate(east, on);
    }
    this.held.clear();
    if (on) for (const col of a.gates) this.held.set(col, a.rows);
    // Whoever comes in while he speaks hears him from the beginning.
    if (phase === 'intro' && inside && !this.courtSaid && !this.combat.dying) this.hearTheKing();
    const trial = this.skyworks.held;
    if (trial) for (const col of trial.cols) this.held.set(col, trial.rows);
    if (tg.keeps) {
      const up = tg.company.filter((o) => o.shot!.hp > 0 && this.inCourt(o.body));
      const standing = up.length + (inside && !this.combat.dying ? 1 : 0);
      if (phase === 'idle') {
        if (boss && ((inside && this.playerActive()) || up.some((o) => o.shot!.active))) this.courtTurns(kind === 'aldric' ? 'intro' : 'fight');
      } else if (phase === 'intro') {
        this.courtT += dt;
        const all = [...up.map((o) => o.slot), ...(inside ? [tg.room.slot] : [])];
        if (all.every((s) => this.courtHeard.has(s)) || this.courtT > 24) this.courtTurns('fight');
      } else if (phase === 'fight' && boss) {
        this.courtT = standing ? 0 : this.courtT + dt;
        if (this.courtT > 2.5) {
          const def = this.area.entities.find((e) => e.kind === 'foe' && e.foe === kind);
          this.foes = this.foes.filter((f) => f.kind !== kind);
          if (kind === 'guardian') bossArena.clearBossAndShocks();
          if (def) this.spawnFoe(def);
          this.courtTurns('idle');
        }
      }
      if ((this.courtTell -= dt) <= 0) {
        this.courtTell = 1;
        tg.sure('court', bossArena.arena);
      }
    }
    if (bossArena.arena === 'fight' && boss && !this.combat.dying && (inside || Math.abs(this.player.x - a.trigger) < 420)) {
      this.showBossBar(boss);
      this.courtBar = true;
    } else if (this.courtBar && bossArena.arena !== 'won') {
      this.courtBar = false;
      this.hud.hideBoss();
    }
  }

  private courtTurns(phase: 'idle' | 'intro' | 'fight'): void {
    this.courtT = 0;
    this.courtTell = 1;
    this.together!.sure('court', phase);
    this.courtSeen(phase);
  }

  /** The court changes: what is seen and heard of it here. */
  private courtSeen(phase: 'idle' | 'intro' | 'fight'): void {
    const kind = COURTS[this.area.id];
    if (!kind || this.bossArena.arena === phase || this.bossArena.arena === 'won' || this.defeatSeq) return;
    this.bossArena.arena = phase;
    const inside = this.inCourt(this.player);
    const boss = this.foes.find((f) => f.kind === kind && !f.dead);
    if (phase === 'idle') {
      this.auProjectiles = [];
      this.auBeams = [];
      this.auRunes = [];
      return;
    }
    if (phase === 'intro') {
      this.courtHeard.clear();
      this.courtSaid = false;
      return;
    }
    if (kind === 'aldric') {
      if (inside && this.ui.busy) this.ui.endDialogue();
      const king = boss as KingAldric | undefined;
      this.auAudio?.setMood(king && king.bossPhase >= 2 ? 'boss2' : 'boss1');
      if (inside) this.ui.showTitle('KING ALDRIC', 'The Radiant Sovereign');
      if (this.together!.keeps) king?.beginBattle();
      return;
    }
    if (this.together!.keeps) (boss as unknown as { wake?(): void } | undefined)?.wake?.();
    // Whoever rises outside while the others fight on is not greeted anew.
    if (!inside) return;
    if (kind === 'guardian') this.ui.showTitle('The Forgotten Guardian', 'Last of the Ember Order');
    else {
      sfx('deepBell');
      if (kind === 'maera') this.ui.showTitle('Maera', 'Last Cantor of the Flood');
      else this.ui.showTitle('Sorenna', 'Keeper of the Stopped Sky');
    }
  }

  private hearTheKing(): void {
    const tg = this.together!;
    this.courtSaid = true;
    this.player.vx = 0;
    this.pc.facing = 1;
    this.ui.say('King Aldric', KINGS_GREETING, () => {
      if (this.bossArena.arena !== 'intro') return;
      if (tg.keeps) this.courtHeard.add(tg.room.slot);
      else tg.askOrdeal('court-heard', 0, 0);
    });
  }

  /** A realm's boss has fallen: before your eyes, or by word of a friend who was there (T-180). It is paid once. */
  private bossFell(kind: 'guardian' | 'maera' | 'sorenna'): void {
    const flags = this.save.progress.flags;
    if (flags[kind]) return;
    const here = COURTS[this.area.id] === kind;
    if (kind === 'guardian' && here) return this.bossArena.winBoss();
    flags[kind] = true;
    this.grantXp({ kind: 'boss', boss: kind });
    this.findArmorAt('lord');
    this.writeSave();
    this.saves.flush();
    if (!here) {
      toast(`${kind === 'guardian' ? 'The Forgotten Guardian' : kind === 'maera' ? 'Maera' : 'Sorenna'} has fallen`, 'Your company has opened the way');
      return;
    }
    this.bossArena.arena = 'won';
    for (const gate of this.area.arena!.gates) this.bossArena.setGate(gate, false);
    this.hud.hideBoss();
    if (kind === 'maera') {
      this.feel.slowmo(0.72, 0.42);
      this.ui.showTitle('The last bell falls silent', 'A way opens to the sky above', undefined, undefined, 'triumph');
    } else {
      this.feel.slowmo(0.8, 0.4);
      this.ui.showTitle('The sky turns again', 'Beyond it, a golden memory: Aurelheim', undefined, undefined, 'triumph');
    }
    this.spawnPortal(true);
  }

  private lookNow(): string {
    return JSON.stringify([this.heroLook, this.armor.equipped]);
  }

  private shotNow(): Shot {
    const p = this.player;
    const { atk, skill } = this.pc;
    const r = (n: number) => Math.round(n * 10) / 10;
    return {
      area: this.area.id, x: r(p.x), y: r(p.y), vx: r(p.vx), vy: r(p.vy), grounded: p.grounded, facing: this.pc.facing,
      anim: this.pc.anim.name, frame: this.pc.anim.frame,
      atk: atk ? { t: atk.t, dir: atk.dir, n: atk.n } : null,
      skill: skill ? { id: skill.id, t: skill.t, dir: skill.dir, x0: r(skill.x0), y0: r(skill.y0), castBounds: skill.castBounds } : null,
      hp: this.combat.hp, max: this.maxHp, active: this.playerActive(), blink: this.combat.inv > 0 && Math.floor(this.combat.inv * 14) % 2 === 0,
      time: this.time,
    };
  }

  /** Something another game's foes, stones or players did, shown here as well. */
  private playEvent(e: readonly unknown[]): void {
    const [what, a, b, c, d, f, g, h] = e;
    const n = (v: unknown, hi = 1e6) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-hi, Math.min(hi, v)) : 0);
    const s = (v: unknown) => (typeof v === 'string' ? v.slice(0, 90) : '');
    switch (what) {
      case 'say':
        return toast(s(a), `${(this.together?.others.size ?? 0) + 1} of 4 in this world`);
      case 'sfx':
        return sfx(s(a) as Sfx);
      case 'shake':
        return this.feel.shake(n(a, 1));
      case 'burst': {
        const colors = Array.isArray(d) ? (d as unknown[]).filter((x): x is string => typeof x === 'string' && /^#[0-9a-f]{3,8}$/i.test(x)) : [];
        if (colors.length) this.burst(n(a), n(b), n(c, 40), colors, n(f, 400), (g as 1 | 3 | 4) ?? 1, n(h, 3) || undefined);
        return;
      }
      case 'shove':
        return this.combat.shove(n(a), n(b, 600));
      case 'drop':
        if (Math.abs(n(a) - this.player.x) < 900) this.loot.drop(n(a), n(b), Math.round(Math.max(0, n(c, 200))), n(d, 1));
        return;
      case 'pay':
        this.loot.hoard(n(a), n(b), Math.round(Math.max(0, n(c, 2000))));
        return;
      case 'title':
        return this.ui.showTitle(s(a), s(b));
      case 'bar':
        return this.hud.showBoss(s(a), n(b, 1), 'guardian');
      case 'nobar':
        return this.hud.hideBoss();
      case 'bout':
        this.colosseum.mirror(n(a), 'fight');
        return this.boutBegins(n(a), b === true);
      case 'choice':
        this.colosseum.mirror(n(a), 'choice');
        return this.openBoons(n(a));
      case 'bout-won':
        if (this.colosseum.phase !== 'fight' || this.colosseum.bout !== n(a)) return;
        this.colosseum.mirror(n(a), 'after');
        return this.boutWon(n(a), Math.round(Math.max(0, n(b, 5000))), c === true);
      case 'bout-over':
        this.colosseum.mirror(0, 'idle');
        return this.boutOver(n(a));
      case 'bout-is':
        // Come in while one was going on.
        if (!this.together?.keeps) this.colosseum.mirror(n(a), b === true ? 'fight' : 'idle');
        return;
      case 'au':
        if (!this.au) return;
        if (a === 'p' && b && typeof b === 'object') {
          const p = b as { kind?: unknown; x?: unknown; y?: unknown; vx?: unknown; vy?: unknown; crimson?: unknown; damage?: unknown };
          this.api.spawnProjectile!({ kind: p.kind === 'orb' ? 'orb' : 'arrow', x: n(p.x), y: n(p.y), vx: n(p.vx, 900), vy: n(p.vy, 900), crimson: p.crimson === true, damage: n(p.damage, 9) || undefined });
        } else if (a === 'b') this.api.spawnBeam!(n(b), n(c), n(d, 9), f === true);
        else if (a === 'r') this.api.spawnRune!(n(b), n(c), n(d, 9), f === true);
        return;
      case 'art': {
        // A boss begins one of its arts in its keeper's game: the same shots fly here.
        const call = e.slice(1).map((v, i) => (i ? n(v) : s(v))) as unknown as ArtCall;
        const foe = this.foes.filter((q) => q.kind === call[0] && !q.dead).sort((q, o) => Math.abs(q.x - call[2]) - Math.abs(o.x - call[2]))[0];
        if (call.length === 11 && KITS[call[0]] && foe?.arts) foe.arts.open(call, floorOf(this.api, call[3]));
        return;
      }
      case 'shock': {
        const by = this.foes.filter((q) => q.isBoss).sort((q, o) => Math.abs(q.x - n(a)) - Math.abs(o.x - n(a)))[0];
        return this.bossArena.spawnShock(n(a), n(b), n(c) < 0 ? -1 : 1, by ?? null);
      }
      case 'slash':
        if (this.au) this.auSlashes.push({ x: n(a), y: n(b), dir: n(c) < 0 ? -1 : 1, t: 0, crimson: d === true });
        return;
      case 'bark':
        if (this.au) this.auBarks.push({ x: n(a), y: n(b), text: s(c), t: 0, maxT: 2.6 });
        return;
      case 'court':
        if (!this.together?.keeps && (a === 'idle' || a === 'intro' || a === 'fight')) this.courtSeen(a);
        return;
      case 'aldric-2':
        return this.kingsSecond();
      case 'aldric-end':
        return this.startAldricDefeat(a === true, b === true);
      case 'barricade': {
        const bar = this.auBarricades.find((q) => q.id === a && !q.broken);
        if (bar) this.breakBarricade(bar);
        return;
      }
      case 'trial':
        return this.skyworks.follow(s(a), n(b, 99), n(c, 60));
      case 'trial-won':
        return this.skyworks.followWon(s(a), n(b));
      case 'ordeal-won':
        return this.grantXp({ kind: 'discovery', what: 'ordeal' });
    }
  }

  /** The list of who is here, and the code to read out to a friend. */
  private showParty(): void {
    if (!this.party || !this.together) return;
    const { room, others } = this.together;
    const here = this.area?.id;
    paintParty(this.party, room.code, [...others.values()].sort((a, b) => a.slot - b.slot).map((o) => ({
      slot: o.slot, name: o.info.name, hp: o.shot?.hp ?? 0, max: o.shot?.max ?? 1,
      place: !o.shot ? 'Arriving' : o.shot.area === here ? '' : (this.areas[o.shot.area as AreaId]?.name ?? (o.shot.area === 'aurelheim' ? 'Aurelheim' : '')),
    })));
    // Someone came or went with the menu open: its ways to them follow.
    const names = [...others.values()].map((o) => o.slot + o.info.name).join();
    if (names !== this.companyShown && this.panelKind === 'pause' && this.pauseView === 'main') this.showCompany();
    this.companyShown = names;
  }
  private companyShown = '';

  private updateParty(dt: number): void {
    if (!this.together) return;
    if ((this.partyT -= dt) > 0) return;
    this.partyT = 0.25;
    this.tellRoad();
    this.showParty();
    const friends = this.friendsOnMap();
    if (this.area.outdoor) this.ui.setMinimapFriends(friends.filter((f) => f.area === this.area.id));
    if (this.panelKind === 'map') moveFriends(this.ui.root, friends);
    const look = this.lookNow();
    if (look === this.lookSent) return;
    this.lookSent = look;
    this.together.room.rename({ name: this.heroLook.name ?? '', look: this.heroLook, armor: this.armor });
  }

  /** The invitation under way, and what there is to say of it. */
  private inviting = false;
  private inviteSays = '';

  /** The pause menu's part: the code and a way to each friend, or the way to invite them. */
  private onlineMenu(): string {
    const tg = this.together;
    if (!tg && !canShare()) return '';
    const host = !tg || tg.room.isHost;
    return companyMenu({
      code: tg?.room.code ?? null,
      host,
      friends: [...(tg?.others.values() ?? [])].map((o) => ({ slot: o.slot, name: o.info.name })),
      says: this.inviteSays,
      busy: this.inviting,
      keeps: !tg ? 'Progress is saved as you play.'
        : host ? 'Your journey is saved as you play. If you leave, it closes for your friends.'
        : 'Your souls, levels, armour and finds go home with you. The road is your host’s.',
    });
  }

  /** The company's part of the open menu, drawn anew where it stands: the list above it keeps its place. */
  private showCompany(): void {
    const old = this.ui.root.querySelector<HTMLElement>('.g-panel .g-online');
    if (!old) return;
    const had = old.contains(document.activeElement);
    old.outerHTML = this.onlineMenu();
    if (had) this.ui.root.querySelector<HTMLElement>('.g-online button:not(:disabled)')?.focus();
  }

  /** Opens this journey to friends as it stands (T-180): from here on it is played together. */
  private async invite(): Promise<void> {
    if (this.together || this.inviting) return;
    this.inviting = true;
    this.inviteSays = 'Opening your world…';
    this.showCompany();
    try {
      const { hostRoom } = await import('./net/webrtc.ts');
      const room = await hostRoom({ name: this.heroLook.name ?? '', look: this.heroLook, armor: this.armor });
      if (this.ac.signal.aborted) return room.close();
      this.gather(room);
      this.together!.arrive();
      // The world is everyone's now, and goes on under the menu.
      this.loop.start();
      this.inviteSays = '';
      sfx('open');
    } catch (err) {
      this.inviteSays = err instanceof Error ? err.message : 'That did not work. Try again.';
    }
    this.inviting = false;
    this.showCompany();
  }

  /** The host closes the door behind their friends, and plays on alone. */
  private playAlone(): void {
    const tg = this.together;
    if (!tg?.room.isHost) return;
    this.tellRoad();
    if (this.skyworks.trial?.followed) this.skyworks.follow('', 0, 0);
    tg.room.close();
    tg.dissolve();
    this.together = null;
    this.held.clear();
    this.party?.remove();
    this.party = null;
    this.companyShown = '';
    this.feel.shared = false;
    desktop?.setShared?.(false);
    if (this.ui.panelOpen) this.hold();
    this.showCompany();
  }

  private goTo(slot: number): void {
    const s = this.together?.others.get(slot)?.shot;
    this.ui.closePanel();
    if (!s || this.combat.dying || this.fade.dir > 0 || this.transitioning || this.defeatSeq) return;
    // The golden memory is set up as its portal does it, from wherever you come.
    if (s.area === 'aurelheim' && this.area.id !== 'aurelheim') {
      this.landing = { x: s.x, y: s.y };
      this.enterAurelheim(true);
      return;
    }
    if (!this.areas[s.area as AreaId]) return;
    this.landing = { x: s.x, y: s.y };
    this.enter(s.area as AreaId, 'start');
  }

  destroy(): void {
    hushJeers();
    if (this.together) {
      this.tellRoad();
      this.together.room.close();
      desktop?.setShared?.(false);
    }
    this.carryMap();
    // Sorenna's dome and Maera's hall are module state the Colosseum borrows: give them back with the game, so the
    // next game started from the title does not fight in the ring's bounds (BUG-008).
    setStage();
    setHall();
    this.saves.dispose();
    this.loop.stop();
    this.ac.abort();
    this.resizeObs.disconnect();
    this.auAudio?.dispose();
    this.auAudio = null;
    this.r.setSecondaryAtlas(null, null);
    wantAmbient(false);
    this.r.canvas.width = 0;
    this.r.canvas.height = 0;
    this.view.dropCaches();
    this.ui.root.remove();
  }

  /** Rolling frame timings, for performance checks in development. */
  get perf(): Loop['perf'] {
    return this.loop.perf;
  }

  private exit(): void {
    this.opts.onExit();
  }

  /**
   * The first frame after the opening film (T-082): the wanderer kneels and rises as `awakenInFeilheim()` wakes them,
   * facing east, and the camera starts where its follow comes to rest, so nothing drifts under the cut. Only under
   * `GameOptions.opening`: `enter()` keeps its own camera, and nothing here draws from the rng.
   */
  private wakeFromOpening(): void {
    const p = this.player;
    this.awakeningT = OPENING.kneel;
    this.pc.facing = 1;
    this.look = this.pc.facing * 24;
    this.cam.x = this.clampCam(p.x + p.w / 2 - this.r.w / 2 + this.look);
    this.prev.cam = this.cam.x;
    // The HUD fades in over OPENING.hudFade (game.css reads it as --hud-fade); the class goes again after the fade
    // (plus OPENING.hudFadeSlack), so a touch layer shown again after a panel does not fade twice.
    this.ui.root.style.setProperty('--hud-fade', `${OPENING.hudFade}s`);
    this.ui.root.classList.add('is-opening');
    this.later(() => this.ui.root.classList.remove('is-opening'), (OPENING.hudFade + OPENING.hudFadeSlack) * 1000);
  }

  /** A delayed effect that never fires once the game has been closed. */
  private later(fn: () => void, ms: number): void {
    window.setTimeout(() => {
      if (!this.ac.signal.aborted) fn();
    }, ms);
  }

  /** Maximum hearts: base, Emberheart, the class lean and Stout Heart, from the aggregate (T-076). */
  private get maxHp(): number {
    return this.mods.maxHearts;
  }

  /**
   * The modifier aggregate (T-076, D-058; TD-016's first slice): relics, the wind blessing, the class lean and the
   * tree's ranks in one record. Rebuilt only when one of them changes.
   */
  private get mods(): Mods {
    const c = this.save.character;
    const wind = this.blessing === 'wind';
    const key = `${c.relics.join(',')}|${wind ? 1 : 0}|${this.heroLook.cls}|${this.treeRev}|${this.trial?.hand.join() ?? ''}`;
    if (!this.modsCache || key !== this.modsKey || this.modsSave !== c) {
      this.modsKey = key;
      this.modsSave = c;
      this.modsCache = this.modsFor(c.tree.ranks);
    }
    return this.modsCache;
  }

  /** Everything the wanderer is, with these ranks. In the Colosseum that is a beginner and a hand of cards (T-148). */
  private modsFor(ranks: Readonly<Record<string, number>>): Mods {
    const own = armorBonus(this.armor, this.heroLook.cls);
    const m = computeMods({ armor: this.trial ? own : tempered(own, this.save), relics: this.save.character.relics, lean: this.lean, ranks: { ...ranks }, windBlessing: this.blessing === 'wind' });
    return this.trial ? withBoons(m, this.trial.hand) : m;
  }

  /** Skill points to spend: the save's, or in the Colosseum those the run has given. */
  private get points(): number {
    if (!this.trial) return pointsAvailable(this.save);
    return Math.max(0, this.trial.points + sumOf(this.trial.hand, 'points') - spentPoints(this.save.character.tree, this.heroLook.cls));
  }

  /** A ward heart from the tree (Aegis Flask, Hearth Ward), up to its cap of one held. False when one is held. */
  private addWard(): boolean {
    if (this.combat.ward >= TREE_RULES.wardCap) return false;
    this.combat.ward += 1;
    return true;
  }

  /** The wanderer's look (T-044): today's wanderer until a character is made. */
  get heroLook(): HeroLook {
    return this.save.character.look ?? DEFAULT_LOOK;
  }

  /** The class lean (T-044, D-036). */
  private get lean(): ClassLean {
    return CLASS_LEANS[this.heroLook.cls];
  }

  /**
   * The skill in slot 1 (T-076): the class skill (T-048, D-039; a save made before characters carries the Blade's)
   * until the tree puts another learned root there.
   */
  private get skillId(): ActionId {
    return slottedSkill(this.save.character.tree, this.heroLook.cls);
  }

  /** The skill or ability in slot 2 (T-077): empty until the tree puts one there. */
  private get skill2Id(): ActionId | null {
    return slot2Skill(this.save.character.tree, this.heroLook.cls);
  }

  private has(relic: string): boolean {
    return this.save.character.relics.includes(relic);
  }

  // ── Setup ────────────────────────────────────────────────────────────
  /** The view's size in this place: one view is at most 15 rows tall, taller areas scroll (T-053) and may show more of themselves zoomed out (T-147). */
  private sizeView(): void {
    const vp = this.ui.viewport;
    const portrait = vp.clientHeight > vp.clientWidth * 1.15;
    const h = this.ui.isTouch && portrait ? vp.clientHeight * 0.66 : vp.clientHeight;
    const { zoom } = getSettings();
    const tall = zoom !== 'normal' && this.area && isTall(this.area.rows);
    this.r.resize(vp.clientWidth, h, portrait, (tall ? this.area.rows : VIEW_ROWS) * T, zoom, this.area ? this.area.cols * T : Infinity);
    this.view.dropVignettes();
  }

  private resize(): void {
    this.sizeView();
    // Re-frame at once: the loop may be paused under a panel, and a stale camera would misplace the scene.
    if (this.area) {
      this.cam.y = this.frameCamY(true);
      this.cam.x = this.clampCam(this.cam.x);
      this.prev.cam = this.cam.x;
      this.prev.camY = this.cam.y;
    }
    this.render();
  }

  /**
   * The fixed height of areas one view tall: the ground near the bottom of the view (outdoors a strip of sky above the
   * world's top). The game frames with frameCamY(); scripts/measure.ts places its camera with this.
   */
  camY(): number {
    return fixedCamY(this.area.rows * T, this.area.outdoor, this.r.h);
  }

  /** The camera's height (T-053): fixed in areas one view tall, framing the wanderer in taller ones. */
  private frameCamY(snap: boolean, dt = 0): number {
    return cameraY(this.area, T, this.r.h, this.cam.y, this.camV, this.player, snap, dt, this.horror || this.area.id === 'colosseum' ? CAM_V.feetAtHorror : CAM_V.feetAt);
  }

  /** The horror being fought on the Far Road (T-138), if any: its bar in the HUD, and room above for it in the view. */
  private horror: Horror | null = null;
  /** The warden of a delve being fought (T-142), for its bar. */
  private warden: Wretch | null = null;
  private frameWarden(): void {
    const was = this.warden;
    this.warden = isDelve(this.area.id) ? (this.foes.find((f): f is Wretch => f instanceof Wretch && f.warden && f.fighting && !f.dead) ?? null) : null;
    if (this.warden) this.hud.showBoss(WRETCHES[this.warden.kind].name, this.warden.hp / this.warden.maxHp, 'guardian');
    else if (was) this.hud.hideBoss();
  }

  /** A warden fell: it stays fallen, and with the last one the far door opens. */
  private wardenFell(id: DelveId, warden: Wretch): void {
    const def = this.area.entities.find((e) => e.kind === 'foe' && e.x === warden.origin && e.id?.startsWith('warden.'));
    if (def) this.wardenDown(id, Number(def.id!.slice(7)));
  }

  private wardenDown(id: DelveId, n: number): void {
    const def = this.area.entities.find((e) => e.kind === 'foe' && e.id === 'warden.' + n);
    const flags = this.save.progress.flags;
    const flag = wardenFlag(id, n);
    if (!def || flags[flag]) return;
    flags[flag] = true;
    this.tellRoad();
    const left = wardensLeft(id, flags);
    this.feel.slowmo(0.6, 0.45);
    this.findArmorAt('boss');
    this.ui.showTitle(WRETCHES[def.foe as keyof typeof WRETCHES].name + ' falls', left ? left + ' more between you and the door' : 'The far door stands open');
    this.writeSave();
    this.saves.flush();
  }

  /** The cursed stones of the East Road (T-142). */
  private readonly ordeals = new Ordeals({
    flags: () => this.save.progress.flags,
    playerX: () => this.atStone().x,
    standing: () => this.atStone().standing,
    spawn: (kind, x, y) => {
      const foe = this.foeRegistry.spawn(kind, x, y, { tileSize: T, flags: this.save.progress.flags, rng: this.rng });
      if (foe) {
        this.foes.push(foe);
        this.burst(x, y - 8, 14, STONE, 80, 4, 0.8);
      }
      return foe;
    },
    dismiss: (foes) => {
      for (const f of foes) this.burst(f.x, f.y - 10, 8, STONE, 50, 1, 0.5);
      this.foes = this.foes.filter((f) => !foes.includes(f));
    },
    title: (title, subtitle) => {
      this.ui.showTitle(title, subtitle);
      this.together?.sure('title', title, subtitle);
    },
    bar: (name, frac) => {
      this.hud.showBoss(name, frac, 'guardian');
      const now = name + frac;
      if (now !== this.barTold) this.together?.sure('bar', name, frac);
      this.barTold = now;
    },
    hideBar: () => {
      this.hud.hideBoss();
      this.together?.sure('nobar');
    },
    pay: (x, y, souls) => {
      this.loot.hoard(x, y, souls);
      this.together?.sure('pay', x, y, souls);
    },
    won: () => {
      this.together?.sure('ordeal-won');
      this.grantXp({ kind: 'discovery', what: 'ordeal' });
      this.writeSave();
      this.saves.flush();
    },
    sfx: (name) => sfx(name),
  });
  // ── The Colosseum (T-146) ────────────────────────────────────────────
  private readonly gallery = new Gallery();
  private verminArt: Promise<void> | null = null;
  private tellBout = 0;
  /** Whether this bout had never been won when it began: only then is there experience in it. */
  private boutNew = false;
  /**
   * The death screen (T-152): the bout you fell in, seconds since the fall, when nobody of yours stood any more (null
   * while the rest of your company fights on), and the cards you held.
   */
  private fallen: (Volley & { bout: number; held: number }) | null = null;

  private readonly colosseum = new Colosseum({
    flags: () => this.save.progress.flags,
    players: () => 1 + (this.together?.company.length ?? 0),
    standing: () => !this.combat.dying || Boolean(this.together?.company.some((o) => o.shot!.hp > 0)),
    spawn: (bout) => this.setChampion(bout),
    clear: () => {
      this.foes = [];
    },
    rouse: (boss) => {
      (boss as unknown as { wake?(w: World): void }).wake?.(this.api);
    },
    fade: (fn) => {
      this.fadeColor = '#050609';
      this.fade = { a: this.fade.a, dir: 1, then: fn };
    },
    begin: (bout) => {
      this.boutBegins(bout, true);
      this.together?.sure('bout', bout, true);
    },
    won: (bout, souls, last) => {
      this.boutWon(bout, souls, last);
      this.together?.sure('bout-won', bout, souls, last);
      this.writeSave();
    },
    over: (bout) => {
      this.boutOver(bout);
      this.together?.sure('bout-over', bout);
    },
    bar: (bout, frac) => this.boutBar(bout, frac),
    choose: (bout) => {
      this.boonReady.clear();
      this.boonT = 0;
      this.together?.sure('choice', bout);
      this.openBoons(bout);
    },
    ready: () => {
      const all = [this.together?.room.slot ?? 0, ...(this.together?.company.map((o) => o.slot) ?? [])];
      return all.every((s) => this.boonReady.has(s)) || (Boolean(this.together) && this.boonT > BOON_RULES.patience);
    },
  });

  // ── A beginner's kit and a hand of cards (T-148) ─────────────────────
  /** A visit to the Colosseum: the cards held, skill points given, blade hits since the last drink, graves used this bout. */
  private trial: { hand: BoonId[]; points: number; hits: number; graves: number; blessing: BlessingId | null; look: HeroLook } | null = null;
  /** `ready` (T-159): the card is taken and the tree closed, and the next champion waits until you say so. */
  private boonStep: 'cards' | 'taking' | 'tree' | 'ready' | null = null;
  private boonOffer: BoonId[] = [];
  /** Who has chosen, by their place in the room, and how long they have been waited for (s). */
  private readonly boonReady = new Set<number>();
  private boonT = 0;

  /** In at the gate, or a new run: nothing but what a beginner has. What is the wanderer's own waits outside, and is what is saved. */
  private trialBegin(): void {
    const blessing = this.trial ? this.trial.blessing : this.blessing;
    // The class chosen at the gong for this visit (T-158), in your own face and colours; else your own.
    const own = this.trial ? this.trial.look : this.heroLook;
    const cls = this.trialCls ?? own.cls;
    this.saves.lend({ relics: [], tree: { ranks: {}, slots: [null, null], respecs: 0, bonusPoints: [] }, armor: starterArmor(cls), look: { ...own, cls } });
    this.trial = { hand: [], points: 0, hits: 0, graves: 0, blessing, look: own };
    this.blessing = null;
    this.combat.ward = 0;
    this.boonStep = null;
    this.outfitChanged();
  }

  /** Out again, with everything that was left at the gate. */
  private trialEnd(): void {
    if (!this.trial) return;
    this.blessing = this.trial.blessing;
    this.trial = null;
    this.trialCls = null;
    this.boonStep = null;
    this.combat.ward = 0;
    this.saves.giveBack();
    this.outfitChanged();
  }

  private outfitChanged(): void {
    this.treeRev++;
    this.skills.rites.length = 0;
    this.r.setAtlas(paintHeroAtlas(this.art.atlas, this.art.heroLook, this.heroLook, FRAMES, this.armor));
    this.r.prepareTints(HIT_TINTS);
    this.showHand();
  }

  /** The cards held, small, at the edge of the screen. */
  private showHand(): void {
    let el = this.ui.root.querySelector<HTMLElement>('.g-hand');
    if (!el) {
      if (!this.trial?.hand.length) return;
      el = document.createElement('ul');
      el.className = 'g-hand g-minis';
      el.setAttribute('aria-label', 'Your cards');
      el.style.setProperty('--sheet', `url('${boonSheet()}')`);
      this.ui.viewport.after(el);
    }
    el.innerHTML = renderHand(this.trial?.hand ?? []);
    el.hidden = !this.trial?.hand.length;
  }

  /** Four cards after a boss. The world waits; with others it goes on, but nothing is in it. */
  private openBoons(bout: number): void {
    if (!this.trial || this.boonStep) return;
    this.trial.points += BOON_RULES.points;
    this.boonOffer = deal(this.trial.hand, this.maxHp, Math.random);
    this.ui.closePanel();
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    this.boonStep = 'cards';
    this.ui.openPanel(renderBoons(this.boonOffer, this.trial.hand, `${BOUTS[bout]!.name} has fallen · ${bout + 1} of ${BOUTS.length}`), () => this.resume(), (body) => wireBoons(body));
    this.panelKind = 'boons';
    // The house's own waltz while you choose (T-154); the ring's song comes back at the bar it was left on.
    wantMusic('cards');
    this.ui.locked = true;
    sfx('toll');
  }

  private takeBoon(id: BoonId): void {
    const { trial } = this;
    if (!trial || this.boonStep !== 'cards' || !this.boonOffer.includes(id)) return;
    this.boonStep = 'taking';
    const got = take(trial.hand, id, this.maxHp, Math.random);
    trial.hand.push(...got);
    this.combat.hp = this.maxHp;
    this.combat.ward = sumOf(trial.hand, 'ward');
    sfx('learn');
    for (const c of this.ui.root.querySelectorAll<HTMLElement>('[data-boon]')) c.classList.add(c.dataset.boon === id ? 'is-taken' : 'is-left');
    if (got.length > 1) {
      const lead = this.ui.root.querySelector('.g-boons-lead');
      if (lead) lead.textContent = `The bet gives you ${got.slice(1).map((c) => BOONS[c]!.name).join(' and ')}`;
    }
    this.later(() => {
      // The next bout may have begun without you by now.
      if (this.boonStep !== 'taking') return;
      this.showHand();
      this.ui.locked = false;
      this.ui.closePanel();
      this.boonStep = 'tree';
      this.openTree('One skill point for the boss you felled. Close this, and say when you are ready for the next.');
      if (this.panelKind !== 'tree') this.boonStep = 'ready';
    }, (this.reduced ? 300 : 950) + (got.length > 1 ? 1700 : 0));
  }

  /** The Ready button, or its key (T-159): only then is the next champion called. */
  private sayReady(): void {
    if (this.boonStep !== 'ready' || this.ui.panelOpen) return;
    sfx('select');
    this.boonDone();
  }

  /** Chosen, the skill tree closed and Ready said: the next champion may come. */
  private boonDone(): void {
    this.boonStep = null;
    const slot = this.together?.room.slot ?? 0;
    if (!this.together || this.together.keeps) this.boonReady.add(slot);
    else this.together.askOrdeal(`ready-${slot}`, 0, 0);
    if (this.together?.company.length) this.ui.showTitle('You are ready', 'The next champion waits for everyone');
  }

  /** The others would not wait: the house chooses, and the table is cleared. */
  private boonHurry(): void {
    if (!this.boonStep || !this.trial) return;
    if (this.boonStep === 'cards') this.trial.hand.push(...take(this.trial.hand, this.boonOffer[Math.floor(Math.random() * this.boonOffer.length)]!, this.maxHp, Math.random));
    this.boonStep = null;
    this.ui.locked = false;
    this.ui.closePanel();
    this.showHand();
  }

  /** Red Thirst: a heart back every so many hits of the blade. */
  private drink(): void {
    const every = this.trial ? thirstOf(this.trial.hand) : 0;
    if (!every || ++this.trial!.hits < every) return;
    this.trial!.hits = 0;
    if (this.combat.hp <= 0 || this.combat.hp >= this.maxHp) return;
    this.combat.hp++;
    sfx('heal');
    this.burst(this.player.x + 5, this.player.y + 8, 8, ['#dc5c50', '#ffb096'], 60, 3, 0.6);
  }

  /** Second Grave: a killing blow leaves one heart, once a bout for every card. */
  private secondGrave(): boolean {
    if (!this.trial || this.trial.graves >= sumOf(this.trial.hand, 'grave')) return false;
    this.trial.graves++;
    sfx('bell');
    this.feel.shake(0.4);
    this.burst(this.player.x + 5, this.player.y + 10, 16, ['#a6e06a', '#efe6c6'], 120, 3, 0.8);
    return true;
  }

  private boutBar(bout: number, frac: number): void {
    this.hud.showBoss(BOUTS[bout]!.name, frac, bout >= 20 ? 'aldric2' : 'guardian', true);
  }

  /** Loads what only the Colosseum draws: the vermin, and King Aldric with all that is his. */
  private loadColosseum(): Promise<void> {
    prepareGallery();
    const image = (url: string) => new Promise<HTMLImageElement>((done, fail) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => fail(new Error(`Failed to load ${url}`));
      img.src = url;
    });
    return (this.verminArt ??= Promise.all([
      image(new URL('./world/vermin.png', import.meta.url).href),
      image(new URL('./world/rot-fx.png', import.meta.url).href),
      image(new URL('./world/vermin-run.png', import.meta.url).href),
      image(new URL('./world/widow-silk.png', import.meta.url).href),
      this.preloadAurelheim(),
      image(boonSheet()),
    ]).then(([a, b, c, silk]) => {
      setSilkArt(silk);
      setVerminArt(a, b, c);
    }).catch((err: unknown) => {
      this.verminArt = null;
      throw err;
    }));
  }

  /** The class chosen at the gong for this visit to the Colosseum (T-158); your own when null. */
  private trialCls: ClassId | null = null;
  private gongAt: Ent | null = null;
  private readonly gladiator = new Gladiator();
  private gloryTier = 0;

  private openTitles(fromGong: boolean): void {
    const book = roll(this.save.progress.flags);
    this.gloryTier = book.earned.length ? -1 : 0;
    const html = titleBook(book, this.gloryTier, fromGong);
    if (fromGong) this.ui.replacePanel(html);
    else {
      this.gongAt = null;
      this.hold();
      this.input.uiCapture = true;
      this.input.clear();
      this.ui.openPanel(html, () => this.resume());
    }
    this.panelKind = 'glory';
  }

  private titleClick(t: HTMLElement): void {
    if (t.closest('[data-to-gong]') && this.gongAt) return this.showGong();
    const tier = t.closest<HTMLElement>('[data-tier]')?.dataset.tier;
    const id = t.closest<HTMLElement>('[data-wear]')?.dataset.wear;
    const flags = this.save.progress.flags;
    let scroll = 0;
    if (tier !== undefined) this.gloryTier = Number(tier);
    else if (id) {
      if (!wear(flags, roll(flags).equipped?.id === id ? '' : id)) return;
      scroll = this.ui.root.querySelector('.gl-list')?.scrollTop ?? 0;
      this.writeSave();
      this.saves.flush();
    } else return;
    this.ui.replacePanel(titleBook(roll(flags), this.gloryTier, !!this.gongAt, id));
    this.ui.root.querySelector('.gl-list')!.scrollTop = scroll;
  }

  /** Show each class in its own helm and colours. The run still uses the player's custom look. */
  private openGong(e: Ent): void {
    if (this.ui.panelOpen || this.transitioning || !this.trial) return;
    this.gongAt = e;
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    this.showGong();
  }

  private showGong(): void {
    if (!this.trial) return;
    const html = renderGong(HERO_CLASSES, this.heroLook.cls, this.trial.look.cls, gongRank(this.save.progress.flags));
    if (this.panelKind === 'glory') this.ui.replacePanel(html);
    else this.ui.openPanel(html, () => this.resume());
    this.panelKind = 'gong';
    if (this.art.heroLook)
      for (const c of this.ui.root.querySelectorAll<HTMLCanvasElement>('[data-gong-pic]')) {
        const cls = c.dataset.gongPic as ClassId;
        drawWardrobePreview(c, this.art.heroLook, { ...DEFAULT_LOOK, cls });
      }
    sfx('open');
  }

  /** Fight this run as `cls`: the beginner's kit of that class, and then the gong. */
  private fightAs(id: string): void {
    const cls = HERO_CLASSES.find((c) => c.id === id)?.id;
    const e = this.gongAt;
    if (!cls || !e || !this.trial) return;
    this.gongAt = null;
    this.ui.closePanel();
    if (this.colosseum.running) return;
    this.trialCls = cls === this.trial.look.cls ? null : cls;
    this.trialBegin();
    this.combat.hp = this.maxHp;
    if (this.together && !this.together.keeps) this.together.askOrdeal('gong', e.x, e.y);
    else this.strikeGong();
  }

  private strikeGong(): void {
    if (this.colosseum.running) return;
    sfx('toll');
    this.feel.shake(0.3);
    this.colosseum.start();
  }

  /** Clears the sand and sets a bout's champion on it, with the pit beside it. */
  private setChampion(bout: number): { boss: Foe; pit: Pit } | null {
    const { kind } = BOUTS[bout]!;
    const y = COLOSSEUM.floor * T;
    const ctx = { tileSize: T, flags: {}, rng: this.rng, certain: true };
    const boss = this.foeRegistry.spawn(kind, COLOSSEUM.them * T, y, ctx);
    const pit = this.foeRegistry.spawn('pit', 22 * T, y, ctx) as Pit | null;
    if (!boss || !pit) return null;
    this.auProjectiles = [];
    this.auBeams = [];
    this.auRunes = [];
    this.auSlashes = [];
    this.bossArena.clearBossAndShocks();
    boss.facing = -1;
    boss.wrath = wrathOf(bout);
    boss.pursuit = new Pursuit(kind, T);
    if ('loose' in boss) boss.loose = true;
    if (kind === 'aldric') {
      const king = boss as KingAldric;
      king.patient = true;
      // Here nothing is scripted: what overwhelmed you in the memory is his own end.
      king.onFinalOverwhelm = () => {
        king.hp = 0;
        king.dead = true;
      };
    }
    this.foes = [boss, pit];
    return { boss, pit };
  }

  private boutBegins(bout: number, fresh: boolean): void {
    const b = BOUTS[bout];
    if (!b) return;
    const p = this.player;
    this.boutNew = !this.save.progress.flags[COL_FLAGS.bout + bout];
    this.boonHurry();
    // Every run begins with empty hands.
    if (!bout) this.trialBegin();
    if (this.trial) this.trial.graves = 0;
    if (fresh) {
      const slot = this.together?.room.slot ?? 0;
      p.x = (COLOSSEUM.you - slot * 2) * T;
      p.y = COLOSSEUM.floor * T - p.h;
      p.vx = p.vy = 0;
      this.pc.facing = 1;
      this.pc.clearActionsOnEnter();
      this.revive();
      this.prev = { x: p.x, y: p.y, cam: this.cam.x, camY: this.cam.y };
      this.traps.setSafeOnEnter(p.x, p.y);
      this.loot.clearForArea();
    }
    const title = this.gladiator.begin(this.save.progress.flags, bout);
    const first = RINGS[b.ring]!.bouts[0]!.kind === b.kind;
    this.ui.showTitle(b.name, first ? `${RINGS[b.ring]!.name} · ${RINGS[b.ring]!.word}` : boutLine(bout), undefined, !bout && title ? 'Challenger · ' + title : undefined);
    this.gallery.begin(p.x, this.combat.hp, bout === 0, entrances.find(e => e.kind === b.kind));
    // Establish the two-shot under the existing fade, including on a narrow screen.
    this.prev.cam = this.cam.x = this.entranceCamera();
    sfx('deepBell');
    this.writeSave();
  }

  /** On your feet again, whole. */
  private revive(): void {
    this.ails.clear();
    this.combat.dying = null;
    this.combat.inv = 1;
    this.combat.hp = this.maxHp;
    this.combat.ward = this.trial ? sumOf(this.trial.hand, 'ward') : 0;
    // Raised by the company's win: the death screen fades away (T-152).
    if (this.fallen) {
      this.fallen = null;
      this.ui.hideFallen();
    }
  }

  private boutWon(bout: number, souls: number, last: boolean): void {
    const kind = BOUTS[bout]!.kind;
    const boss = this.foes.find(f => f.kind === kind);
    this.auBarks = [];
    recordWin(this.save.progress.flags, bout, this.boutNew, this.gallery.favour.gifts);
    const award = this.gladiator.finish(this.save.progress.flags, bout, this.heroLook.cls, this.combat.hp, this.gallery.favour.full);
    this.revive();
    this.gallery.celebrate(captureFall(this.r, kind, boss, this.player.x, COLOSSEUM.floor * T, this.time));
    souls = Math.round(souls * (1 + (this.trial ? sumOf(this.trial.hand, 'souls') : 0) / 100));
    this.hud.hideBoss();
    sfx('cheer');
    sfx('heal');
    galleryVoice('roar', .155, 0);
    this.loot.hoard(this.player.x, this.player.y, souls);
    const p = this.player;
    for (let i = 0; i < 26; i++) this.fx.emit(p.x + 5 + (Math.random() - 0.5) * 18, p.y + p.h - Math.random() * 24, 0, -24 - Math.random() * 34, 1.1, i % 2 ? '#f6b462' : '#fde3a0', 1, 0);
    if (last) {
      this.save.progress.flags[COL_FLAGS.won] = true;
      this.ui.showTitle('The house is silent', 'Then every skull in it bows to you', undefined, award, 'triumph');
    } else this.ui.showTitle(`${BOUTS[bout]!.name} falls`, `${souls} souls · Your wounds close`, undefined, award, 'triumph');
    this.writeSave();
    this.saves.flush();
  }

  private boutOver(bout: number): void {
    this.hud.hideBoss();
    if (this.gallery.entrance || this.gallery.fall) this.gallery.react('quiet', 0);
    if (this.combat.dying) this.gallery.react('mourning', this.player.x);
    this.auBeams = [];
    this.auRunes = [];
    this.auProjectiles = [];
    if (this.combat.hp > 0 && !this.combat.dying) return;
    const held = this.trial?.hand.length ?? 0;
    this.trialBegin();
    const f = this.fallen;
    if (!f) {
      this.ui.showTitle(`You fell to ${BOUTS[bout]?.name ?? 'the house'}`, `Bout ${bout + 1} of ${BOUTS.length}${held ? ` · The house takes back its ${held === 1 ? 'card' : `${held} cards`}` : ''}`);
      return;
    }
    // The run is over: the screen says what it cost, and holds a while (T-152).
    f.held = held;
    if (f.over === null) f.over = f.t;
    this.showFallen();
  }

  /** Whether a fall now is a fall in a bout: the champion's name on the sand, or the fight itself. */
  private fellInBout(): boolean {
    return this.area?.id === 'colosseum' && (this.colosseum.phase === 'intro' || this.colosseum.phase === 'fight');
  }

  /** You fall in a bout: the death screen, with the champion's own line under YOU DIED (T-152). */
  private fall(): void {
    this.gladiator.fall();
    this.hud.hideFavour();
    this.gallery.react('mourning', this.player.x);
    this.fallen = { bout: this.colosseum.bout, t: 0, over: null, held: this.trial?.hand.length ?? 0 };
    this.showFallen();
    wantMusic('pause');
  }

  private showFallen(): void {
    const f = this.fallen;
    if (!f) return;
    const waiting = f.over === null && Boolean(this.together?.company.some((o) => o.shot!.hp > 0));
    if (f.over !== null && !this.reduced && !f.tomatoes) {
      f.tomatoes = hecklers(this.cam.x, this.r.w, this.player.x + this.player.w / 2, Math.floor(this.time * 1000));
    }
    this.ui.showFallen(fallenText(f.bout, f.held, waiting), waiting);
  }

  /** Whether a key may cut the death screen short: once nobody of yours stands, and after a moment to read it. */
  private mayRise(): boolean {
    const f = this.fallen;
    return Boolean(f && f.over !== null && f.t - f.over >= COLOSSEUM.fallen.early && this.combat.dying && this.fade.dir === 0);
  }

  /** Up again at the gate: the screen fades out as the picture goes dark. */
  private rise(): void {
    hushJeers();
    this.ui.hideFallen();
    this.enter(this.checkpoint.area, this.checkpoint.spawn, true, true);
  }

  private entranceCamera(): number {
    const right = COLOSSEUM.them * T;
    const midpoint = (this.player.x + right) / 2;
    return this.clampCam(Math.max(midpoint - this.r.w / 2, right + 62 - this.r.w));
  }

  /** Ceremonial keepsakes. Neither pickup modifies combat stats or cooldowns. */
  private takeGift(kind: GiftKind): void {
    const p = this.player;
    sfx('chime');
    this.burst(p.x + p.w / 2, p.y + 12, 12, [kind === 'flask' ? '#ff5660' : '#63edff', '#ffdf8b'], 68, 3, .48);
  }

  private updateFavour(dt: number, fraction: number): void {
    const favour = this.gallery.favour;
    const x = this.player.x + this.player.w / 2;
    favour.watch(dt, this.combat.hp, fraction, this.pc.dashShield);
    if (favour.full && !favour.gifts.length) {
      const seats = visibleSeats(this.cam.x, this.r.w, Math.floor(this.time * 1000));
      if (favour.offer(seats, x, this.cam.x - Math.round(this.cam.x * STANDS))) {
        this.gallery.react('rally', x);
        galleryVoice('roar', .14, 0);
        sfx('chime');
      }
    }
    if (favour.gifts.length) favour.collect(x, this.player.y + this.player.h, kind => this.takeGift(kind));
    const waiting = favour.gifts.some(gift => !gift.taken);
    this.hud.showFavour(favour.points, favour.notice || (waiting ? 'Walk over gifts' : ''));
  }

  private updateColosseum(dt: number): void {
    if (this.area.id !== 'colosseum') return;
    const entrance = this.gallery.entrance;
    const before = this.gallery.age;
    this.gallery.tick(dt);
    const fall = this.gallery.fall;
    if (fall) {
      this.gallery.ovation(before, galleryVoice);
      if (before < fall.impact && this.gallery.age >= fall.impact) {
        sfx(fall.cue);
        sfx('galleryClap');
        if (!this.reduced) this.feel.shake(.34);
      }
    }
    if (entrance) {
      if (before < .32 && this.gallery.age >= .32) sfx(entrance.cue);
      if (before < entrance.impact && this.gallery.age >= entrance.impact) sfx(entrance.answer);
    }
    const tg = this.together;
    if (this.colosseum.phase === 'choice') this.boonT += dt;
    if (!tg || tg.keeps) this.colosseum.update(dt);
    else if (this.colosseum.running && !this.gallery.entrance && !fall) {
      const boss = this.foes.find((f) => f.kind === BOUTS[this.colosseum.bout]!.kind);
      if (boss) this.boutBar(this.colosseum.bout, boss.hp / boss.maxHp);
    }
    if (tg?.keeps && (this.tellBout -= dt) <= 0) {
      this.tellBout = 2;
      tg.sure('bout-is', this.colosseum.bout, this.colosseum.running);
    }
    const champion = !this.gallery.entrance && this.colosseum.phase === 'fight' ? this.foes.find(f => f.kind === BOUTS[this.colosseum.bout]?.kind) : undefined;
    if (champion) {
      if (!this.combat.dying && this.combat.hp > 0 && champion.hp > 0)
        this.updateFavour(dt, champion.hp / champion.maxHp);
      const answer = this.gallery.watch(this.player.x, this.combat.hp, champion.x, champion.hp / champion.maxHp);
      if (answer) sfx(answer);
      this.gallery.perform(dt, this.cam.x, this.r.w, galleryVoice);
    }
    for (const f of this.foes) {
      // A blade reaches whichever of the king's segments is nearest the one who swings it.
      if (f instanceof Centipede) f.near = { x: this.player.x + 5, y: this.player.y + 11 };
    }
  }

  private barTold = '';
  /** Who holds a stone's ordeal: the player nearest the last one to have done so and still on their feet. */
  private atStone(): { x: number; standing: boolean } {
    const self = { x: this.player.x + this.player.w / 2, standing: !this.combat.dying && !this.transitioning };
    const stone = this.ordeals.stoneX;
    if (!this.together || stone === null) return self;
    const up = this.together.company.filter((o) => o.shot!.hp > 0).map((o) => ({ x: o.body.x + o.body.w / 2, standing: true }));
    if (self.standing) up.push(self);
    return up.sort((a, b) => Math.abs(a.x - stone) - Math.abs(b.x - stone))[0] ?? self;
  }

  private frameHorror(): void {
    if (this.area.id !== 'wilds') return;
    const was = this.horror;
    this.horror = this.foes.find((f): f is Horror => f instanceof Horror && f.fighting && Math.abs(f.x - this.player.x) < HORROR_TIMING.leash + 60) ?? null;
    if (this.horror) this.hud.showBoss(HORRORS[this.horror.kind].title, this.horror.hp / this.horror.maxHp, this.horror.phase2 ? 'aldric2' : 'guardian');
    else if (was) this.hud.hideBoss();
  }

  /** Stores the loaded Aurelheim bundle and registers its foe entries idempotently. */
  private attachAurelheim(bundle: AurelheimBundle): void {
    this.au = bundle;
    this.foeRegistry.registerAll(bundle.foes);
  }

  /** Lazily loads the Aurelheim code & art bundle in the background. */
  private preloadAurelheim(): Promise<AurelheimBundle> {
    if (this.au) return Promise.resolve(this.au);
    if (!this.auLoad) {
      this.auLoad = import('./aurelheim/index.ts')
        .then((m) => m.loadAurelheimBundle())
        .then((bundle) => {
          this.attachAurelheim(bundle);
          return bundle;
        })
        .catch((err) => {
          this.auLoad = null;
          throw err;
        });
    }
    return this.auLoad;
  }

  /** Releases Aurelheim runtime & audio cleanly when returning to Feilheim. */
  private leaveAurelheim(): void {
    this.auAudio?.setMood('silent');
    this.r.setSecondaryAtlas(null, null);
    this.ui.setRealmTheme('feilheim');
    this.auProjectiles = [];
    this.auBeams = [];
    this.auRunes = [];
    this.auSlashes = [];
    this.auBarks = [];
    this.auBarricades = [];
    this.auTimedGate = null;
    this.aldric = null;
    this.defeatSeq = null;
    this.overwhelmFlash = 0;
    this.echoText = '';
    this.echoAlpha = 0;
    wantAmbient(!document.hidden);
  }

  /** Transitions through the ancient golden portal into Realm IV — Aurelheim. */
  /** `called`: on the way to a friend there, not through the portal (T-180). */
  private enterAurelheim(called = false): void {
    if (!unlocked('aurelheim',this.save.progress.flags)) return;
    if (this.transitioning || this.fade.dir > 0 || (!called && (this.fade.dir !== 0 || this.portalAppearT < 0.85))) return;
    this.transitioning = true;
    this.fadeColor = '#F5DDA0';
    sfx('portalEnter');
    const loader = this.preloadAurelheim();
    this.fade = {
      a: 0,
      dir: 1,
      then: () => {
        const activate = (bundle: AurelheimBundle) => {
          if (this.ac.signal.aborted) return;
          this.attachAurelheim(bundle);
          this.areas.aurelheim = bundle.buildAurelheim();
          this.r.setSecondaryAtlas(bundle.images.atlas, bundle.frames);
          this.r.prepareTints(['#f6f1e6'], true);
          wantAmbient(false);
          if (!this.auAudio) this.auAudio = bundle.createAudio();
          this.auAudio.setMood('peaceful');
          const firstEntry = !this.save.progress.flags.aurelheimEntered;
          this.save.progress.flags.aurelheimEntered = true;
          this.writeSave();
          this.ui.setRealmTheme('aurelheim');
          this.enter('aurelheim', 'crossing', false);
          this.ui.showTitle('AURELHEIM', 'The Kingdom Before the Fall', 'REALM IV');
          if (firstEntry) this.grantXp({ kind: 'discovery', what: 'aurelheim' });
          this.transitioning = false;
          this.fade = { a: 1, dir: -1, then: null };
        };
        if (this.au) {
          activate(this.au);
        } else {
          // Hold smoothly at golden sunlight until lazy assets finish decoding.
          this.fade = { a: 1, dir: 0, then: null };
          void loader
            .then((b) => activate(b))
            .catch(() => {
              this.transitioning = false;
              this.fadeColor = '#050609';
              this.fade = { a: 1, dir: -1, then: null };
            });
        }
      },
    };
  }

  private enter(id: AreaId, spawn: string, transition = true, respawn = false): void {
    if (!unlocked(id,this.save.progress.flags)) return;
    if (id === 'colosseum' && this.area?.id !== 'colosseum') {
      // Its beasts are loaded at the door: the dark holds until they are here.
      if (this.transitioning) return;
      this.transitioning = true;
      sfx('gate');
      this.fadeColor = '#050609';
      this.fade = { a: this.fade.a, dir: 1, then: () => {
        this.fade = { a: 1, dir: 0, then: null };
        void this.loadColosseum().then(() => {
          this.transitioning = false;
          if (this.ac.signal.aborted) return;
          this.r.setSecondaryAtlas(this.au!.images.atlas, this.au!.frames);
          this.enterNow(id, spawn, false, respawn);
        }, () => {
          this.transitioning = false;
          this.fade = { a: 1, dir: -1, then: null };
          this.ui.showTitle('The gates will not open', 'Try again in a moment');
        });
      } };
      return;
    }
    this.enterNow(id, spawn, transition, respawn);
  }

  private enterNow(id: AreaId, spawn: string, transition: boolean, respawn: boolean): void {
    if (id === 'vesper' && spawn === 'memory' && !this.save.progress.flags.maera) spawn = 'entry';
    if (id === 'stjernheim' && spawn === 'memory' && !this.save.progress.flags[STAR_FLAGS.boss]) spawn = 'entry';
    if (this.area) {
      this.carryMap();
      this.saves.flush();
    }
    const go = () => {
      const below = isDelve(this.area?.id ?? '');
      const health = this.combat.hp;
      const leavingShop = this.area?.counter?.home === id;
      const from = this.area?.id;
      if (from === 'aurelheim' && id !== 'aurelheim') this.leaveAurelheim();
      this.colosseum.reset();
      this.gallery.react('quiet', 0);
      // In the dark between: the death screen is gone when the picture comes back (T-152).
      this.fallen = null;
      this.ui.hideFallen(true);
      if (id === 'colosseum') {
        setStage((COLOSSEUM.ring[0]) * T, (COLOSSEUM.ring[1] + 1) * T);
        setHall(COLOSSEUM.ring[0] - 1, COLOSSEUM.ring[1] + 1);
        if (from !== id) this.trialBegin();
      } else if (from === 'colosseum') {
        setStage();
        setHall();
        this.trialEnd();
        this.r.setSecondaryAtlas(null, null);
      }
      const target = this.areas[id];
      if (!target) return;
      this.area = target;
      this.buildArea(spawn);
      // A fall in a delve brings you back to the door you came in by; above ground the last rest counts again.
      // So too in a vigil, a realm or the Colosseum: their doors are rests only while you are inside (BUG-015).
      if (inner(id) && !respawn) {
        if (!inner(from)) this.aboveDelve = this.checkpoint;
        if (id !== 'aurelheim') this.checkpoint = { area: id, spawn };
      } else if (inner(from) && !inner(id) && this.aboveDelve) {
        this.checkpoint = this.aboveDelve;
        this.aboveDelve = null;
      }
      if (id === 'stjernheim') this.preloadAurelheim().catch(() => undefined);
      if (id === 'crypt' && from !== 'crypt') {
        // A new descent: full health, a fresh blessing waits at the first shrine.
        this.blessing = null;
        this.combat.ward = 0;
        this.combat.hp = this.maxHp;
        this.checkpoint = { area: 'crypt', spawn };
        if (!this.tried.crypt && !this.ui.isTouch) {
          // The first time down, a reminder of the two fighting keys.
          this.tried.crypt = true;
          this.tip = { id: 'fight', t: 16, done: () => this.tried.strike && this.tried.dash && this.tried.skill };
        }
      } else if (id === 'aurelheim') {
        this.blessing = null;
        this.combat.ward = 0;
        this.combat.hp = this.maxHp;
        if (!respawn) this.checkpoint = { area: 'aurelheim', spawn: 'au-crossing' };
        const initialShrine = this.ents.find((e) => e.kind === 'shrine' && e.id === (respawn ? spawn : 'au-crossing'));
        if (initialShrine) initialShrine.lit = true;
      } else if (id !== 'crypt') {
        this.blessing = null;
        this.combat.ward = 0;
        this.combat.hp = this.maxHp;
      }
      // A delve's doors close no wounds (T-142): what you carry down, you carry back up.
      // Nor does travelling to a waystone or to a friend: rests are few on purpose.
      if (!respawn && from && (this.landing || landOf(spawn))) this.combat.hp = Math.max(1, Math.min(this.maxHp, health));
      if (!respawn && ((below && id === 'wilds') || (from === 'wilds' && isDelve(id)))) this.combat.hp = Math.max(1, Math.min(this.maxHp, health));
      if (respawn) {
        this.combat.hp = this.maxHp;
        this.combat.ward = this.blessing === 'ward' ? BLESSINGS.ward.wardHearts : 0;
        const shrine = this.ents.find((e) => e.kind === 'shrine' && e.id === spawn);
        if (shrine) shrine.lit = true;
      }
      this.combat.clearOnEnter();
      this.ails.clear();
      this.defeatSeq = null;
      this.pc.clearActionsOnEnter();
      this.skills.clear();
      this.treeFx.clear();
      this.traps.clearReturningOnEnter();
      this.feel.reset();
      const x = this.area.spawns[spawn] ?? this.area.spawns.start ?? this.area.spawns.entry ?? 48;
      const p = this.player;
      p.x = x - p.w / 2;
      p.y = this.grid.groundBelow(x, this.area.spawnRows?.[spawn], p.h) - p.h;
      if (this.landing) {
        p.x = this.landing.x;
        p.y = this.landing.y - 1;
        this.landing = null;
      }
      p.vx = 0;
      p.vy = 0;
      this.traps.setSafeOnEnter(p.x, p.y);
      this.sitting = false;
      this.resting = 0;
      if (getSettings().zoom !== 'normal') this.sizeView();
      this.cam.x = this.clampCam(p.x - this.r.w / 2);
      this.cam.y = this.frameCamY(true);
      this.prev = { x: p.x, y: p.y, cam: this.cam.x, camY: this.cam.y };
      this.look = this.pc.facing * 24;
      this.view.dropCeilingGradient();
      if (isHaven(id) || isVigil(id)) this.portalAppearT = 1;
      const region=isVigil(id) ? VIGILS[id].realm : target.counter?.home ?? id;
      this.ui.setRealmTheme(region === 'lastbell' ? 'vesper' : region === 'meridian' ? 'stjernheim' : region === 'vigil' ? 'aurelheim' : region === 'vesper' || region === 'stjernheim' || region === 'aurelheim' ? region : 'feilheim');
      this.ui.setArea(this.area.name);
      this.ui.setMinimap(this.area.outdoor, this.area.landmarks, this.area.cols, T);
      if (this.area.outdoor) this.ui.setMinimapPlayer((p.x + p.w / 2) / T);
      this.horror = null;
      this.warden = null;
      this.ordeals.clear();
      this.hud.hideBoss();
      this.held.clear();
      this.courtT = this.courtTell = 0;
      this.courtBar = false;
      this.together?.arrive();
      // The gates inside Stjernheim lead from one part of it to another: its name is said once, on arriving.
      if (transition && !target.counter && !leavingShop && (!this.area.outdoor || isHaven(id)) && !respawn && !(id === 'stjernheim' && from === id)) {
        const seals = isVigil(id) ? remaining(id, this.save.progress.flags).length : undefined;
        const subtitle = seals === undefined ? this.area.subtitle : seals ? 'Break the seals · ' + seals + ' left' : 'East gate open';
        this.ui.showTitle(this.area.name, subtitle, id === 'vesper' ? 'REALM II' : id === 'stjernheim' ? 'REALM III' : undefined);
      }
    };
    if (!transition) {
      go();
      this.fade = { a: 1, dir: -1, then: null };
      return;
    }
    this.fadeColor = '#050609';
    if (!respawn) sfx('door');
    this.fade = { a: this.fade.a, dir: 1, then: go };
  }

  /** Builds the physics grid, entities, foes, traps and render caches for the current area. */
  private buildArea(spawn: string): void {
    const a = this.area;
    this.bossArena.clearGates();
    this.traps.clearForArea();
    this.auProjectiles = [];
    this.auBeams = [];
    this.auRunes = [];
    this.auSlashes = [];
    this.auBarks = [];
    this.auBarricades = [];
    this.auTimedGate = null;
    this.aldric = null;
    this.bossArena.setupArea(a.id, a.arena);
    if (a.theme === 'aurelheim' && this.au) {
      this.auBarricades = this.au.barricades.map((b) => ({
        id: b.id,
        col: b.col,
        rows: b.rows,
        hits: 0,
        broken: false,
        shake: 0,
      }));
      const tg = this.au.timedGate;
      this.auTimedGate = {
        plateCol: tg.plateCol,
        plateRow: tg.plateRow,
        gateCol: tg.gateCol,
        rows: tg.rows,
        openTimer: 0,
        k: 1,
        pressed: false,
      };
    }
    const defs = this.grid.build(a);
    this.foes = [];
    this.skyworks.enter(a);
    this.bossArena.clearBossAndShocks();
    this.loot.clearForArea();
    this.pc.clearGhosts();
    this.ents = [];
    for (const d of this.skyworks.roster(a, defs)) {
      if (d.kind === 'foe') {
        if (isVigil(a.id) && this.save.progress.flags[seal(a.id, Math.floor(d.x/T))]) continue;
        if (isDelve(a.id) && d.id?.startsWith('warden.') && this.save.progress.flags[wardenFlag(a.id, Number(d.id.slice(7)))]) continue;
        this.spawnFoe(d);
        continue;
      }
      if (d.kind === 'flask') {
        this.loot.placeFlask(d.x, d.y);
        continue;
      }
      const key = frameKey(d, 0, (k) => this.r.has(k));
      // Stjernheim's furniture has a sheet of its own, so its size is said here.
      const f = d.sprite?.startsWith('star.') ? [0, 0, 40, 48] : this.r.size(key);
      const fw = f[2] || 16;
      const fh = f[3] || 16;
      this.ents.push({
        ...d,
        w: fw,
        h: fh,
        // The stall never animates, so it rolls no phase: a roll would shift every seeded random number after it.
        phase: d.kind === 'stall' ? 0 : Math.random() * 10,
        opened: Boolean(d.id && this.save.progress.chests.includes(d.id)),
        read: Boolean(d.id && this.save.progress.read.includes(d.id)),
        seen: false,
        openT: 0,
        done: false,
        lit: false,
      });
    }
    if (a.id === 'wilds') for (const e of this.ents) if (this.save.progress.flags[WAY + landOf(e.id)]) this.light(e);
    if (a.id === 'crypt') {
      // Region title cards as you go deeper (the chamber has the boss's own).
      CRYPT_REGIONS.slice(1).forEach(([col, title, subtitle]) =>
        this.ents.push({ kind: 'trigger', x: col * T, y: 0, title, subtitle, w: 0, h: 0, phase: 0, opened: false, read: false, seen: !subtitle, openT: 0, done: false, lit: false }),
      );
      // If the Guardian has already been defeated, the bell ferry stands ready.
      if (this.save.progress.flags.guardian) this.spawnCryptPortal(false);
    }
    if ((a.id === 'vesper' && this.save.progress.flags.maera) || (a.id === 'stjernheim' && this.save.progress.flags[STAR_FLAGS.boss])) {
      this.bossArena.arena = 'won';
      this.spawnPortal(false);
    }
    void spawn;
    // The last frame's camera was another area's: the mouse waits for this one's first frame (D-056).
    this.view.drawnCam = null;
    this.view.buildCaches();
  }

  /** Spawns the bell ferry in Feilheim's crypt once the Guardian falls (never duplicates). */
  private spawnCryptPortal(animate: boolean): void {
    if (this.area?.id !== 'crypt' || !this.save.progress.flags.guardian) return;
    this.spawnPortal(animate);
  }

  private spawnPortal(animate: boolean): void {
    const fen = this.area.id === 'vesper';
    const sky = this.area.id === 'stjernheim';
    if (!unlocked(sky ? 'aurelheim' : fen ? 'stjernheim' : 'vesper',this.save.progress.flags)) return;
    if (this.ents.some((e) => e.kind === 'portal')) return;
    const f = FRAMES['prop.portal.0'] ?? [0, 0, 36, 48];
    const x = (sky ? DOME.portal : fen ? FEN.portal : CRYPT_PORTAL_COL) * T + T / 2;
    const y = (sky ? DOME.floor : 12) * T;
    this.portalAppearT = animate ? 0 : 1;
    this.ents.push({
      kind: 'portal',
      x,
      y,
      sprite: 'prop.portal',
      verb: sky ? 'Gilded Vigil · Aurelheim' : fen ? 'Meridian Reach · Stjernheim' : 'Lastbell Wharf · Vesperfen',
      w: f[2],
      h: f[3],
      phase: 0,
      opened: false,
      read: false,
      seen: false,
      openT: 0,
      done: false,
      lit: true,
    });
    if (animate) {
      sfx('portal');
      this.feel.shake(0.22);
      for (let i = 0; i < 22; i++) {
        this.fx.emit(x + (Math.random() - 0.5) * 24, y - 4 - Math.random() * 34, (Math.random() - 0.5) * 26, -24 - Math.random() * 38, 1.4 + Math.random() * 0.8, i % 2 ? '#F5DDA0' : '#FFFDF6', 1, 0);
      }
    }
  }

  /** Stjernheim's two great finds: they held relics until those were sold for souls (T-142). */
  private starRelic(x: number, y: number): void {
    this.loot.hoard(x, y, DROPS.hoard.souls);
    this.findArmorAt('lord');
  }

  private spawnFoe(d: EntityDef): void {
    if (d.foe === 'maera' && this.save.progress.flags.maera) return;
    if (d.foe === 'sorenna' && this.save.progress.flags[STAR_FLAGS.boss]) return;
    const foe = this.foeRegistry.spawn(d.foe, d.x, d.y, {
      tileSize: T,
      flags: this.save.progress.flags,
      rng: this.rng,
    });
    if (!foe) return;
    // A foe built dead (the Guardian once beaten) was paid for long ago (T-075).
    if (foe.dead) this.rewarded.add(foe);
    this.wireBoss(foe);
    this.foes.push(foe);
  }

  /** Attaches boss-specific Game hooks until realm modules take ownership (TD-005, D-015). */
  private wireBoss(foe: Foe): void {
    if (foe.kind === 'guardian') {
      this.bossArena.attachGuardian(foe as Guardian);
    } else if (foe.kind === 'aldric') {
      const king = foe as KingAldric;
      king.onPhase2 = () => this.onAldricPhase2();
      king.onFinalOverwhelm = (earned) => {
        this.together?.tell('aldric-end', true, earned);
        this.startAldricDefeat(true, earned);
      };
      this.aldric = king;
    }
  }

  // ── Input & interaction ──────────────────────────────────────────────
  private onAction(a: Action): void {
    if (this.ui.panelOpen) {
      if (this.panelKind === 'boons') return;
      // In Settings and Controls, Esc goes back to the pause list; elsewhere it closes the panel.
      if (a === 'back' && this.panelKind === 'pause' && this.pauseView !== 'main') this.showPause('main', this.pauseView);
      else if (a === 'back') this.ui.closePanel();
      else if (a === 'map') this.openMap();
      else if (a === 'help') this.openHelp();
      else if (a === 'bag' && this.panelKind === 'gear') this.ui.closePanel();
      else if (a === 'tree' && this.panelKind === 'tree') this.ui.closePanel();
      return;
    }
    if (this.ui.busy) {
      if (a === 'back') this.ui.endDialogue();
      else if (a === 'interact' || a === 'jump' || a === 'up') this.ui.advance();
      this.input.consume(a);
      return;
    }
    // Subsequent playthroughs allow cleanly skipping the Cinematic Defeat Sequence.
    if (this.defeatSeq && this.defeatSeq.skippable && (a === 'interact' || a === 'jump' || a === 'back')) {
      this.input.consume(a);
      this.awakenInFeilheim();
      return;
    }
    // Between two bouts (T-159): Interact says you are ready, as the button does.
    if (this.boonStep === 'ready' && a === 'interact' && !this.near) {
      this.input.consume(a);
      this.sayReady();
      return;
    }
    // The Colosseum's death screen (T-152): after a moment to read it, Jump or Interact lets you up. Esc still pauses.
    if (this.fallen && (a === 'interact' || a === 'jump')) {
      this.input.consume(a);
      if (this.mayRise()) this.rise();
      return;
    }
    if (this.transitioning || this.defeatSeq) return;
    if (a === 'back') this.openPause();
    else if (a === 'map') this.openMap();
    else if (a === 'help') this.openHelp();
    else if (a === 'bag') this.openGear();
    else if (a === 'tree') this.openTree();
  }

  /** One gamepad frame (T-010, D-035): the open panel's controls, or else play and dialogue. */
  private onPad(f: PadFrame): void {
    if (f.used) {
      this.input.usingPad = true;
      this.pointer = null;
    }
    if (this.ui.panelOpen) {
      this.input.pad([]);
      // Menu closes any panel, B is Esc (back from Settings and Controls, else close) and View is M.
      if (f.pressed.has('menu')) this.ui.closePanel();
      else if (f.pressed.has('b')) this.onAction('back');
      else if (f.pressed.has('view')) this.onAction('map');
      // The right stick folds the equipment away again, as the left stick does the tree (BUG-042).
      else if (f.pressed.has('rs') && this.panelKind === 'gear') this.ui.closePanel();
      else if (this.panelKind !== 'tree' || !this.treePad(f)) this.ui.padNav(f);
      return;
    }
    // Menu pauses, over a dialogue too, like the HUD Menu button.
    if (f.pressed.has('menu')) {
      this.openPause();
      if (this.ui.panelOpen) return;
    }
    // In a dialogue, B is Esc: it ends the dialogue.
    if (this.ui.busy && f.pressed.has('b')) {
      this.onAction('back');
      return;
    }
    const { held, pressed } = padActions(f);
    this.input.pad(held, pressed);
  }

  /** The last pad went away: its buttons let go, and the game pauses if the pad was in use (D-035). */
  private onPadLost(): void {
    this.input.pad([]);
    if (!this.input.usingPad) return;
    this.input.usingPad = false;
    this.openPause();
  }

  /** Another window is in front: pause. A portal's crossing or a boss's fall cannot pause, so it is asked again. */
  private pauseWhileAway(): void {
    if (!isAway() || this.together) return;
    this.openPause();
    if (!this.ui.panelOpen) this.later(() => this.pauseWhileAway(), 250);
  }

  /** Whose names the prompts use: the gamepad's if it was used last, else the touch pads' or the keyboard's. */
  private get promptDevice(): PromptDevice {
    return this.input.usingPad ? 'gamepad' : this.ui.isTouch ? 'touch' : 'keyboard';
  }

  /** A dialogue's lines with the control names filled in for the device used last. */
  private spoken(lines: string[]): string[] {
    return lines.map((l) => fillControls(l, this.promptDevice));
  }

  private interact(e: Ent): void {
    if (this.transitioning || this.defeatSeq) return;
    this.player.vx = 0;
    this.tried.interact = true;
    if (this.skyworks.interact(e)) return;
    const here = this.area.id;
    const land = landOf(e.id);
    if (land) return this.touchWaystone(e, land);
    if (here === 'champions' && e.id === 'glory-book') return this.openTitles(false);
    if (here === 'champions' && e.id?.startsWith('trophy.')) {
      const index = Number(e.id.slice(7));
      const bout = BOUTS[index]!;
      const h = honours(this.save.progress.flags, index);
      const trophy = TROPHIES[index]!;
      const gifts = [h.ruby && 'Ruby flask', h.azure && 'Azure hourglass'].filter(Boolean);
      sfx(h.wins ? 'chime' : 'blip');
      this.ui.say(bout.name, [
        RINGS[bout.ring]!.name + ' · Bout ' + (index + 1) + ' · ' + winLabel(h),
        ...(h.wins ? [trophy.name + ' — ' + trophy.lore,
          gifts.length ? 'Gifts of the crowd · ' + gifts.join(' · ') : 'Win with a gift from the crowd to display it here.']
          : ['Defeat this champion in the Colosseum to claim the trophy.']),
        ...(h.minimum ? ['Older records kept the first victory alone. This tally is a minimum.'] : []),
      ], () => undefined);
      return;
    }
    if (e.id === 'gong') {
      // First who you fight as (T-158), then the gong.
      if (!this.colosseum.running) this.openGong(e);
      return;
    }
    if (e.id?.startsWith('ordeal-')) {
      if (this.together && !this.together.keeps) this.together.askOrdeal(e.id, e.x, e.y);
      else this.ordeals.begin({ id: e.id, x: e.x, y: e.y });
      return;
    }
    const counter=this.area.counter;
    if (counter && e.kind === 'npc' && e.id === counter.service) {
      this.openCounter(counter.home,counter.service);
      return;
    }
    switch (e.kind) {
      case 'portal':
        if (this.area.id === 'crypt') {
          sfx('reedBell');
          this.enter('lastbell','entry');
        } else if (this.area.id === 'vesper') {
          sfx('portalEnter');
          this.enter('meridian', 'entry');
        } else if (here === 'stjernheim') this.enter('vigil','entry');
        return;
      case 'door': {
        const path = vigilIds.find(id => VIGILS[id].haven === here && VIGILS[id].realm === e.to?.area);
        if (path) {
          const { flags, chests } = this.save.progress;
          const sealed = remaining(path, flags).length > 0;
          if (sealed || VIGILS[path].caches.some(([col]) => !chests.includes(path + '-' + col))) {
            this.enter(path, sealed ? 'entry' : 'crossing');
            return;
          }
        }
        if (isDelve(here) && e.id === 'far') {
          const left = wardensLeft(here, this.save.progress.flags);
          if (left) {
            this.ui.showTitle('The door is kept', left > 1 ? left + ' wardens still stand' : 'Its warden still stands');
            return;
          }
        }
        if (here === 'wilds' && e.to && isDelve(e.to.area) && e.to.spawn === 'far' && wardensLeft(e.to.area, this.save.progress.flags)) {
          sfx('thud');
          this.ui.showTitle('Barred from within', delve(e.to.area).name + ' has another door, further west');
          return;
        }
        if (isVigil(here) && e.to?.area === VIGILS[here].realm) {
          const left = remaining(here, this.save.progress.flags);
          if (left.length) {
            this.ui.showTitle('The seal holds', left.length + ' left · Return west to the keepers');
            return;
          }
        }
        if (e.to?.area === 'aurelheim') this.enterAurelheim();
        else if (e.to) this.enter(e.to.area, e.to.spawn);
        return;
      }
      case 'chest':
        if (!e.opened) {
          e.opened = true;
          e.openT = 0;
          if (e.id && this.persist('chests', e.id)) {
            this.grantXp({ kind: 'discovery', what: 'chest' });
            if (isVigil(here)) {
              const path = VIGILS[here];
              this.vigilPiece(here, e.x < path.shrine*T ? 'boots' : 'helmet');
            } else if (!this.findArmorAt('chest') && !e.relic && !e.lines?.length && !e.souls) this.loot.drop(e.x, e.y - 10, DROPS.plainChest.souls, DROPS.plainChest.flaskChance);
            if (e.souls) this.loot.hoard(e.x, e.y - 12, e.souls);
          }
          sfx('chest');
          unlock('treasure');
          for (let i = 0; i < 18; i++)
            this.fx.emit(e.x + (Math.random() - 0.5) * 10, e.y - 10, (Math.random() - 0.5) * 50, -40 - Math.random() * 60, 0.9, i % 2 ? '#f6b462' : '#e3c891', 1, 0);
          if (e.relic) {
            if (this.area.id === 'stjernheim') this.starRelic(e.x, e.y - 12);
            else this.loot.hoard(e.x, e.y - 12, DROPS.hoard.souls);
            return;
          }
          if (e.lines?.length) {
            this.loot.drop(e.x, e.y - 10, DROPS.keepsakeChest.souls, DROPS.keepsakeChest.flaskChance);
            const where = this.area.id;
            this.later(() => {
              if (this.area.id === where && !this.ui.busy && !this.combat.dying && !this.defeatSeq) {
                this.ui.say(e.name ?? 'Forgotten Keepsake', this.spoken(e.lines!), () => undefined);
              }
            }, 380);
            return;
          }
          const where = this.area.id;
          this.later(() => {
            if (e.panel && this.area.id === where && !this.ui.busy && !this.combat.dying) this.openContent(e.panel);
          }, 420);
        } else if (e.lines?.length) {
          this.ui.say(e.name ?? 'Forgotten Keepsake', this.spoken(e.lines), () => undefined);
        } else if (e.panel) this.openContent(e.panel);
        return;
      case 'bonfire':
        this.sitting = true;
        this.pc.facing = this.player.x + this.player.w / 2 < e.x ? 1 : -1;
        this.combat.hp = this.maxHp;
        sfx('fire');
        unlock('kindled');
        if (e.panel) this.openContent(e.panel, () => (this.sitting = false));
        return;
      case 'shrine':
        this.rest(e);
        return;
      case 'stall':
        sfx('blip');
        this.openWardrobe();
        return;
      case 'milestone':
        if (!e.read && e.id) {
          e.read = true;
          if (this.persist('read', e.id)) this.grantXp({ kind: 'discovery', what: 'milestone' });
        }
        sfx('select');
        if (e.panel) this.openContent(e.panel);
        return;
      case 'lectern':
        if (e.id) {
          this.readBranches.add(e.id);
          if (this.readBranches.size >= 3) unlock('scholar');
        }
        if (e.panel) this.openContent(e.panel);
        return;
      case 'board':
        unlock('questgiver');
        this.openCounter('hartgate','guild');
        return;
      default:
        if (e.kind === 'npc') this.pc.facing = this.player.x < e.x ? 1 : -1;
        if (e.lines?.length) {
          sfx('blip');
          this.ui.say(e.name ?? '', this.spoken(e.lines), () => {
            if (e.sprite === 'npc.smith' || e.panel?.kind === 'arsenal') {
              unlock('quartermaster');
              this.openCounter('hartgate','smith');
            } else if (e.panel) this.openContent(e.panel);
          }, e.sprite?.startsWith('npc.') ? e.sprite + '.0' : undefined);
        } else if (e.panel) this.openContent(e.panel);
    }
  }

  /** A waystone awake (T-144): drawn burning, and a way onto the map. */
  private light(e: Ent): void {
    e.lit = true;
    e.verb = 'Travel';
  }

  /** Wakes a waystone for good, or opens the map at one already awake. It heals nothing and is no checkpoint. */
  private touchWaystone(e: Ent, land: Land): void {
    if (e.lit) return this.openMap();
    const flag = WAY + land;
    this.save.progress.flags[flag] = true;
    this.light(e);
    this.together?.flag(flag);
    this.writeSave();
    sfx('shrine');
    this.feel.shake(0.2);
    for (let i = 0; i < 26; i++)
      this.fx.emit(e.x + (Math.random() - 0.5) * 26, e.y - Math.random() * 50, (Math.random() - 0.5) * 34, -24 - Math.random() * 46, 1.3, i % 3 ? WAYSTONES[land].hue : '#fffbe8', 1, 0);
    this.ui.showTitle(WAYSTONES[land].name, 'Awake for good · Travel here from the map');
  }

  /** Resting at a shrine: heals, becomes the place you return to, and (once per descent) blesses you. */
  private rest(e: Ent): void {
    const first = !e.lit;
    e.lit = true;
    this.resting = PLAYER_HEALTH.shrineRestDuration;
    this.pc.facing = this.player.x + this.player.w / 2 < e.x ? 1 : -1;
    this.combat.hp = this.maxHp;
    this.treeFx.recharge();
    if (e.id) this.checkpoint = { area: this.area.id, spawn: e.id };
    // A rest in a vigil, Vesperfen or Stjernheim stays the place you return to after you leave it, as a rest does,
    // wherever you go from there.
    // Delves and Aurelheim still give back the rest outside (Aurelheim is only set up by its portal).
    const id = this.area.id;
    if (e.id && inner(id) && !isDelve(id) && id !== 'aurelheim') this.aboveDelve = this.checkpoint;
    const lit = this.area.id === 'stjernheim' ? STAR_FLAGS.rest : this.area.id === 'wilds' ? FAR_REST : null;
    if (e.id && lit && !this.save.progress.flags[lit + e.id]) {
      // The map offers the way back to a rest once it has been found.
      this.save.progress.flags[lit + e.id] = true;
      this.writeSave();
    }
    sfx('shrine');
    for (let i = 0; i < 16; i++)
      this.fx.emit(e.x + 6 + (Math.random() - 0.5) * 8, e.y - 26, (Math.random() - 0.5) * 30, -30 - Math.random() * 40, 1.2, i % 2 ? '#f6b462' : '#fde3a0', 1, 0);
    if (!this.blessing && e.id === 'shrine1') {
      const b = BLESSING_LIST[Math.floor(this.rng.next() * BLESSING_LIST.length)];
      this.blessing = b.id;
      if (b.id === 'ward') this.combat.ward = BLESSINGS.ward.wardHearts;
      this.ui.showTitle(b.name, b.text, undefined, undefined, undefined, b.id === 'ward' ? 'rite.embers' : b.id === 'wind' ? 'rite.wind' : 'rite.souls');
      this.later(() => sfx('relic'), 350);
    } else {
      if (this.blessing === 'ward') this.combat.ward = BLESSINGS.ward.wardHearts;
      if (first) this.ui.showTitle('Shrine kindled', 'Your wounds close. You will return here if you fall.');
    }
  }

  /** Records a chest opened or a milestone read; true only the first time (T-075 pays its XP then). */
  private persist(key: 'chests' | 'read', id: string): boolean {
    if (this.save.progress[key].includes(id)) return false;
    this.save.progress[key].push(id);
    this.writeSave();
    return true;
  }

  /** Marks the save dirty for a region found on the map (T-091) that no save has carried yet. */
  private carryMap(): void {
    if (!this.mapFound) return;
    this.mapFound = false;
    this.writeSave();
  }

  private writeSave(): void {
    this.saves.markDirty();
  }

  /**
   * Pays an XP source (T-075, D-058): `grant()` decides what it is worth and records it in the save, which is then
   * marked dirty; a level gained plays the level-up moment. What is paid is deterministic (no rng); only the
   * level-up's cosmetic embers in `levelUp()` draw from `Math.random()`, which shifts measure's seeded stream.
   */
  private grantXp(source: XpSource): void {
    const g = grant(this.save, source);
    if (g.gained <= 0) return;
    this.writeSave();
    if (g.levelsUp > 0) this.levelUp(g.level, g.levelsUp);
  }

  /**
   * The level-up moment (T-075, spec §7): `fx.kindleup` at the feet with a small disc of light, a few embers, the
   * `levelup` chime, a heart back per level up to the maximum, and the HUD's flash and line. No hitstop, slow motion,
   * shake or pause, so it never costs a dodge. The ledger was already cleared by `grant()`.
   */
  private levelUp(level: number, levels: number): void {
    this.levelUpT = 0;
    sfx('levelup');
    // T-076: Last Stand is ready again, and the respec price eases one step per level (saved only if it moved).
    this.treeFx.recharge();
    // The player's own tree: in the Colosseum the one worn is lent (BUG-014).
    if (this.saves.ownTree.respecs > 0) {
      decayRespecs(this.saves.ownTree, levels);
      this.writeSave();
    }
    if (!this.combat.dying && !this.defeatSeq && this.combat.hp > 0)
      this.combat.hp = Math.min(this.maxHp, this.combat.hp + LEVELUP_FX.hearts * levels);
    const p = this.player;
    const x = p.x + p.w / 2;
    const y = p.y + p.h - 2;
    const n = this.reduced ? Math.ceil(LEVELUP_FX.embers / 2) : LEVELUP_FX.embers;
    for (let i = 0; i < n; i++)
      this.fx.emit(x + (Math.random() - 0.5) * 16, y - Math.random() * 6, (Math.random() - 0.5) * 14, -28 - Math.random() * 26, 1 + Math.random() * 0.5, i % 2 ? '#fff6dc' : '#f6b462', 1, 0);
    // The first level ever says where its point is spent (T-076).
    const d = this.promptDevice;
    const hint = level - levels <= 1 ? (d === 'gamepad' ? TREE_TEXT.firstLevelPad : d === 'touch' ? TREE_TEXT.firstLevelTouch : TREE_TEXT.firstLevel.replace(/P$/, primaryKey('tree'))) : '';
    this.hud.levelUp(level, levels, LEVELUP_FX.note * 1000, hint);
  }

  /** The XP bar's state (T-075): null until any XP has been earned. */
  private xpHud(): { level: number; fill: number; points: number; key: string } | null {
    if (this.save.progress.xp.total <= 0) return null;
    const x = xpProgress(this.save);
    const d = this.promptDevice;
    return { level: x.level, fill: Math.floor(x.frac * XP_BAR_W), points: this.points, key: d === 'gamepad' ? 'LS' : d === 'touch' ? '' : primaryKey('tree') };
  }

  private openCounter(home:Haven,service:Service):void {
    if (this.ui.panelOpen) return;
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    this.counterAt = {home,service};
    this.ui.openPanel(counter(home,service,this.save), () => {
      this.counterAt = undefined;
      this.resume();
    });
    this.panelKind = 'counter';
  }

  private openContent(req: PanelRequest, onClose?: () => void): void {
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    this.ui.openPanel(renderPanel(req), () => this.resume(onClose));
    this.panelKind = 'content';
  }

  /** What a foe's touch costs: its own, or what the bout says (T-146) (hearts). */
  private harm(f: Foe, damage = f.damage): number {
    return this.toll(damage);
  }

  /** What a hurt of `damage` costs here: in a bout, what the ladder says a touch costs (T-146), whatever it came from (T-153). */
  private toll(damage: number): number {
    return this.area.id === 'colosseum' && this.colosseum.running ? blow(this.colosseum.bout, damage) : damage;
  }

  /** A boss's arts in this game (T-151): they fly, and take what they touch of this game's wanderer. */
  private suffer(f: Foe, dt: number): void {
    const arms = f.arts;
    if (!arms?.shots.length) return;
    if (f.dead) return arms.clear();
    const p = this.player;
    const px = p.x + p.w / 2;
    const live = arms.shots.filter((s) => s.age < 0 && s.m !== 'bane').length;
    arms.step(dt, px, p.y + p.h / 2);
    this.baneSounds(arms, dt);
    if (arms.shots.filter((s) => s.age < 0 && s.m !== 'bane').length < live && this.time - this.artHeard > 0.14) {
      this.artHeard = this.time;
      sfx(arms.kit.voice);
      this.feel.shake(0.07);
    }
    if (!this.playerActive() || this.traps.returning) return;
    const safe = !this.combat.vulnerable;
    for (const hit of arms.touch(this.combat.hurtBox(), this.pc.facing, f.x, safe)) {
      if (hit.drag) {
        // The ground itself seems to go; a dash is free of it.
        if (this.pc.dash) continue;
        const step = Math.sign(hit.from - px) * hit.drag * dt;
        if (Math.abs(hit.from - px) > 3 && !this.grid.solidAt(step > 0 ? p.x + p.w + step : p.x + step, p.y + p.h - 6) && !this.grid.solidAt(step > 0 ? p.x + p.w + step : p.x + step, p.y + 3)) p.x += step;
        continue;
      }
      if (hit.dmg) {
        const hp = this.combat.hp;
        const ward = this.combat.ward;
        this.combat.hurtPlayer(this.harm(f, hit.dmg), hit.from);
        // Turned aside: nothing of it takes hold.
        if (this.combat.hp === hp && this.combat.ward === ward) break;
      }
      if (hit.ail && this.ails.take(hit.ail) && this.time - this.ailTold > 0.4) {
        this.ailTold = this.time;
        sfx(hit.ail === 'web' || hit.ail === 'mire' || hit.ail === 'poison' ? 'squelch' : hit.ail === 'stone' || hit.ail === 'chill' ? 'crumble' : hit.ail === 'burn' ? 'kindle' : 'undertow');
      }
      if (hit.pull) {
        // Toward what caught you: its boss, or a bane's own anchor (T-165).
        p.vx = Math.sign(hit.from - px) * hit.pull;
        p.vy = -90;
      }
      if (hit.dmg) break;
    }
  }
  private artHeard = 0;
  /** The banes (T-165): which shots have been heard begin, and when each of a bane's sounds was last played. */
  private readonly baneTold = new WeakSet<ArtShot>();
  private readonly baneHeard = new Map<string, number>();

  /** A bane's own sounds: as its warning begins, as it strikes, and its further cues; once each, however many shots it has. */
  private baneSounds(arms: Arsenal, dt: number): void {
    for (const s of arms.shots) {
      if (s.m !== 'bane') continue;
      const b = BANE_BY_ID[s.art];
      if (!b) continue;
      const play = (key: string, name: Sfx): void => {
        const k = s.art + key;
        if (this.time - (this.baneHeard.get(k) ?? -9) < 0.12) return;
        this.baneHeard.set(k, this.time);
        sfx(name);
      };
      if (!this.baneTold.has(s)) {
        this.baneTold.add(s);
        if (s.age < 0) play(':tell', b.sound.tell);
      }
      const was = s.age - dt;
      if (was < 0 && s.age >= 0) {
        play(':strike', b.sound.strike);
        this.feel.shake(0.1);
      }
      for (const c of b.sound.more ?? []) if (was < c.at && s.age >= c.at) play(`:${c.at}`, c.sfx);
    }
  }
  private ailTold = 0;

  /** Stops the world under a panel. Online it is everyone's, so it goes on (T-143). */
  private hold(): void {
    if (!this.together) this.loop.stop();
  }

  private resume(onClose?: () => void): void {
    const chosen = this.panelKind === 'tree' && this.boonStep === 'tree';
    this.panelKind = null;
    onClose?.();
    this.input.uiCapture = false;
    this.input.clear();
    if (!document.hidden) this.loop.start();
    // The next champion does not come by itself (T-159): you say when.
    if (chosen) this.boonStep = 'ready';
  }

  /** Esc and the Menu button (T-009). Not over another panel, during the portal transition or during the defeat sequence. */
  private openPause(): void {
    // Nor while a fallen Guardian's win is being settled: Return to title would lose it (BUG-016).
    if (this.ui.panelOpen || this.transitioning || this.defeatSeq || this.bossArena.settling) return;
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    this.pauseView = 'main';
    // The world goes soft and its music gives way to a quiet one (T-139); both come back as they were.
    const restoreMood = this.auAudio?.pauseForInventory();
    wantMusic('pause');
    this.ui.openPanel(renderPause('resume', this.heroLook.name, this.onlineMenu()), () => {
      restoreMood?.();
      this.playAreaMusic();
      this.resume();
    });
    this.panelKind = 'pause';
  }

  /** Moves the open pause menu to `view`; going back to the list selects the item you came from. */
  private showPause(view: PauseView, from?: PauseView): void {
    if (this.panelKind !== 'pause') return;
    this.pauseView = view;
    this.ui.replacePanel(view === 'settings' ? renderSettings(getSettings(), from === 'controls' ? 'controls' : 'sound') : view === 'controls' ? renderControls(this.promptDevice) : renderPause(from ?? 'resume', this.heroLook.name, this.onlineMenu()));
  }

  /** Where the map shows somebody at `body` in `area`: rooms and delves at the door they are behind. */
  private onMap(area: AreaDef, body: { x: number; y: number; w: number; h: number }): { area: string; col: number; row: number } {
    const { id, counter } = area;
    const at = (body.x + body.w / 2) / T;
    return {
      area: id === 'colosseum' || id === 'champions' ? 'kingdom' : isDelve(id) ? 'wilds' : isVigil(id) ? VIGILS[id].haven : counter?.home ?? id,
      col: id === 'colosseum' || id === 'champions' ? 109 : isDelve(id) ? (delveColumn(this.areas.wilds, id) ?? 4) : isVigil(id) ? 51.5 : counter ? sites[services.indexOf(counter.service)] + 0.5 : at,
      row: (body.y + body.h) / T,
    };
  }

  /** The other players of a shared world, as the map and the compass show them (T-144). */
  private friendsOnMap(): Friend[] {
    return [...(this.together?.others.values() ?? [])].flatMap((o) => {
      const area = o.shot && this.areas[o.shot.area as AreaId];
      return area ? [{ name: o.info.name, color: tint(o.slot), ...this.onMap(area, o.body) }] : [];
    });
  }

  /** The illustrated world map (T-091, D-068): the parchment, the places found, where you are, and fast travel. */
  private openMap(): void {
    // M (or the map button) again folds the map away.
    if (this.panelKind === 'map') {
      this.ui.closePanel();
      return;
    }
    // Like M and the pause menu: not while the picture fades or a defeat plays out (BUG-009), when travel would cut
    // it short.
    if (this.transitioning || this.defeatSeq) return;
    // Nor while you are dying (like goTo: travel would skip the fall and heal you, BUG-017), or while a fallen
    // Guardian's win is still being settled (BUG-016).
    if (this.combat.dying || this.bossArena.settling) return;
    // Lines first: ending them may open what follows (a smith's counter), which then closes properly (BUG-010).
    if (this.ui.busy) this.ui.endDialogue();
    if (this.ui.panelOpen) this.ui.closePanel();
    const spawnCols: Record<string, Record<string, number>> = {};
    for (const [id, a] of Object.entries(this.areas)) {
      if (!a) continue;
      spawnCols[id] = Object.fromEntries(Object.entries(a.spawns).map(([k, x]) => [k, (x as number) / T]));
    }
    const state: MapState = {
      ...this.onMap(this.area, this.player),
      friends: this.friendsOnMap(),
      flags: this.save.progress.flags,
      // Aurelheim's area is built when it is first entered; the map knows it all along.
      areas: new Set([...Object.keys(this.areas), 'aurelheim']),
      spawnCols,
      touch: this.ui.isTouch,
    };
    let cleanup: (() => void) | null = null;
    this.hold();
    this.input.uiCapture = true;
    this.ui.openPanel(
      renderWorldMap(state),
      () => {
        cleanup?.();
        cleanup = null;
        this.resume();
      },
      (body) => {
        cleanup = wireWorldMap(body, state);
      },
    );
    this.panelKind = 'map';
  }

  private openHelp(): void {
    if (this.panelKind === 'help') {
      this.ui.closePanel();
      return;
    }
    if (this.transitioning || this.defeatSeq) return;
    if (this.ui.panelOpen) this.ui.closePanel();
    this.hold();
    this.input.uiCapture = true;
    this.ui.openPanel(renderHelp(this.promptDevice), () => this.resume());
    this.panelKind = 'help';
  }

  /** The Cloakwright's stall (T-046, D-038). `focus` keeps the pressed cape selected; `note` says what happened. */
  private openWardrobe(focus?: string, note = ''): void {
    const souls = this.save.character.souls;
    const html = renderWardrobe(capeRows(this.ownedCapes, souls, this.heroLook.cape), souls, focus, note);
    if (this.panelKind === 'wardrobe') this.ui.replacePanel(html);
    else {
      if (this.ui.panelOpen) return;
      this.hold();
      this.input.uiCapture = true;
      this.input.clear();
      this.ui.openPanel(html, () => this.resume());
      this.panelKind = 'wardrobe';
    }
    this.previewCape(focus ?? this.heroLook.cape);
    if (this.art.heroLook) paintCapes(this.ui.root, this.art.heroLook, this.heroLook);
  }

  /** Shows the wanderer wearing `cape` in the stall's preview. */
  private previewCape(cape: string): void {
    const canvas = this.ui.root.querySelector<HTMLCanvasElement>('[data-wardrobe-preview]');
    if (canvas && this.art.heroLook) drawWardrobePreview(canvas, this.art.heroLook, { ...this.heroLook, cape }, this.armor);
  }

  /** A cape pressed at the stall: an owned one is worn; an affordable one is bought, saved and worn. */
  private pressCape(id: string): void {
    const press = pressCape(id, this.ownedCapes, this.save.character.souls);
    if (press.kind === 'unknown') return;
    if (press.kind === 'poor') {
      this.openWardrobe(id, `The ${press.cape.name} costs ${press.cape.price} souls: ${press.short} more to find.`);
      this.refused(`[data-cape="${CSS.escape(id)}"]`);
      return;
    }
    if (press.kind === 'buy') {
      // The souls and the cape are written together, so neither outlives the other.
      this.ownedCapes.add(press.cape.id);
      saveOwnedCapes(this.ownedCapes);
      this.save.character.souls = press.souls;
    }
    sfx(press.kind === 'buy' ? 'pay' : 'wear');
    this.applyOutfit({ ...this.heroLook, cape: press.cape.id });
    const note = press.kind === 'buy' ? `You bought the ${press.cape.name}. It is yours for every journey.`
      : press.cape.id === 'none' ? 'You go without a cape.' : `You wear the ${press.cape.name}.`;
    this.openWardrobe(id, note);
  }

  private get armor() {
    return this.save.character.armor ??= starterArmor(this.heroLook.cls);
  }

  private vigilPiece(id: Vigil, slot: typeof SLOTS[number]): void {
    const item = piece(VIGILS[id].suit + '.' + slot)!;
    if (!this.armor.owned.includes(item.id)) {
      this.armor.owned.push(item.id);
      this.finds.armor(item);
    } else this.awardArmor(false);
    this.writeSave();
  }

  private breakSeal(id: Vigil, keeper: Keeper): void {
    this.sealBroken(id, Math.floor(keeper.origin/T), keeper.x, keeper.y);
  }

  private sealBroken(id: Vigil, col: number, x: number, y: number): void {
    const flag = seal(id, col);
    const flags = this.save.progress.flags;
    if (flags[flag] || !(VIGILS[id].guards as readonly number[]).includes(col)) return;
    flags[flag] = true;
    this.tellRoad();
    const left = remaining(id, flags).length;
    if (!left) {
      this.vigilPiece(id, 'chestplate');
      // In a friend's journey the road is theirs, and its point is kept with the wanderer (T-180).
      const { bonusPoints } = this.save.character.tree;
      if (this.guest && !bonusPoints.includes(ROAD_POINT + id)) bonusPoints.push(ROAD_POINT + id);
      // The road's own relic is not given: it goes on sale in the town it belongs to (T-142).
      this.loot.hoard(x, y - 14, DROPS.hoard.souls);
      toast('All seals broken', 'East gate open · +1 skill point · a relic is for sale in town');
      this.treeRev++;
    } else {
      if (left === VIGILS[id].guards.length - 1) this.vigilPiece(id, 'leggings');
      toast('Seal broken', left + ' remaining');
    }
    this.writeSave();
    this.saves.flush();
  }

  /** Rolls whether armour is found at all (T-142), then which. True when a piece was. */
  private findArmorAt(source: keyof typeof DROPS.armor): boolean {
    if (this.armorRng.next() >= DROPS.armor[source]) return false;
    const had = this.armor.owned.length;
    this.awardArmor(source !== 'chest');
    return this.armor.owned.length > had;
  }

  private awardArmor(boss: boolean): void {
    const a = this.armor;
    const p = findArmor(a, boss, () => this.armorRng.next(), this.heroLook.cls);
    if (!p) return;
    // Batch with the chest or boss flag so the reward and source save together.
    a.owned.push(p.id);
    // Roaming bosses have no permanent victory flag to trigger that write.
    if (boss && this.area.id === 'wilds') this.writeSave();
    this.finds.armor(p);
  }

  private armorPress(gear: string): void {
    const view = this.gearView;
    const slot = SLOTS.find(s => gear === 'slot-' + s);
    if (slot) {
      delete view.sets;
      view.armorView = view.armorView?.slot === slot ? undefined : {slot};
      this.openGear();
      if (view.armorView) this.ui.root.querySelector('.g-pack-stats')?.scrollIntoView({block:'nearest'});
      return;
    }
    if (this.trial) {
      this.refused();
      return this.openGear('In the Colosseum you fight in what you began with.');
    }
    const v = view.armorView;
    const p = piece(gear.slice(5));
    if (!v || !p || p.slot !== v.slot) return;
    const a = this.armor;
    const c = this.save.character;
    if (!a.owned.includes(p.id)) {
      const cost = price(p);
      if (cost === undefined || c.souls < cost) return this.refused(`[data-gear="${gear}"]`);
      if (v.confirm !== p.id) {
        v.confirm = p.id;
        this.openGear('Buy and equip for ' + cost + ' souls?');
        this.ui.root.querySelector(`[data-gear="${gear}"]`)?.scrollIntoView({block:'nearest'});
        return;
      }
      c.souls -= cost;
      a.owned.push(p.id);
      sfx('pay');
    }
    delete v.confirm;
    const remove = a.equipped[p.slot] === p.id;
    equip(a, p.slot, remove ? undefined : p.id);
    this.refreshArmor((remove ? 'Removed ' : 'Equipped ') + armorName(p));
    this.settle(`[data-gear="slot-${p.slot}"]`);
  }

  private refreshArmor(note: string): void {
    this.skills.rites.length = 0;
    this.modsCache = null;
    this.combat.hp = Math.min(this.combat.hp, this.maxHp);
    this.applyOutfit(this.heroLook);
    sfx('wear');
    this.openGear(note);
  }

  private applyOutfit(look: HeroLook): void {
    this.save.character.look = look;
    this.saves.markDirty();
    this.saves.flush();
    this.r.setAtlas(paintHeroAtlas(this.art.atlas, this.art.heroLook, look, FRAMES, this.armor));
    this.r.prepareTints(HIT_TINTS);
  }

  private onPanelClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    if (this.panelKind === 'boons') return this.takeBoon(t.closest<HTMLElement>('[data-boon]')?.dataset.boon ?? '');
    if (this.panelKind === 'glory') return this.titleClick(t);
    if (this.panelKind === 'gong') {
      if (t.closest('[data-open-titles]')) return this.openTitles(true);
      const cls = t.closest<HTMLElement>('[data-class]')?.dataset.class;
      if (cls) this.fightAs(cls);
      return;
    }
    if (this.panelKind === 'counter' && this.counterAt) {
      const {home,service} = this.counterAt;
      if (t.closest('[data-atlas]')) return this.openMap();
      if (t.closest('[data-records]')) {
        this.ui.closePanel();
        return this.openContent({kind:service === 'guild' ? 'quests' : 'arsenal'});
      }
      const button = t.closest<HTMLButtonElement>('[data-offer]');
      if (!button?.dataset.offer || button.getAttribute('aria-disabled') === 'true') return;
      const id = button.dataset.offer;
      const held = this.has(id);
      const note = trade(home,service,id,this.save);
      this.modsCache = null;
      if (isRelic(id) && !held && this.has(id)) {
        this.loot.settle(id);
        this.finds.relic(id);
        sfx('relic');
      }
      this.writeSave();
      this.saves.flush();
      const no = note === 'Unavailable';
      if (!no && !isRelic(id)) sfx(service === 'guild' ? 'chime' : 'pay');
      this.ui.replacePanel(counter(home,service,this.save,note,id));
      if (no) this.refused(`[data-offer="${CSS.escape(id)}"]`);
      else this.settle(`[data-offer="${CSS.escape(id)}"]`);
      return;
    }
    if (this.panelKind === 'tree') {
      if (t.closest('[data-tree-close]')) this.ui.closePanel();
      else if (t.closest('[data-respec]')) this.treeRespec();
      else if (t.closest('[data-tree-slot]')) {
        const b = t.closest<HTMLElement>('[data-tree-slot]')!;
        this.treeSlot(b.dataset.treeSlot!, b.dataset.slotN === '1' ? 1 : 0);
      }
      else {
        const id = t.closest<HTMLElement>('[data-tree-action]')?.dataset.treeAction ??
          t.closest<HTMLElement>('[data-node]')?.dataset.node;
        if (id) this.treePress(id);
      }
      return;
    }
    if (this.panelKind === 'gear') {
      const v = this.gearView;
      const gear = t.closest<HTMLElement>('[data-gear]')?.dataset.gear;
      if (gear) {
        if (gear === 'sets' || gear === 'sets-next' || gear === 'sets-prev') {
          delete v.armorView;
          const i = HERO_CLASSES.findIndex(c => c.id === v.sets);
          const n = HERO_CLASSES.length;
          v.sets = gear === 'sets' ? this.heroLook.cls : HERO_CLASSES[(i + (gear === 'sets-next' ? 1 : -1) + n) % n].id;
          this.openGear();
          return;
        }
        if (gear.startsWith('wear-')) {
          // Like a single piece (armorPress): nothing is put on inside the Colosseum (BUG-013).
          if (this.trial) {
            this.refused();
            return this.openGear('In the Colosseum you fight in what you began with.');
          }
          const suit = SUITS.find(s => s.key === gear.slice(5) && s.affinity === v.sets);
          if (suit && wearSuit(this.armor, suit)) {
            this.refreshArmor('Equipped ' + suit.name);
            this.ui.root.querySelector(`[data-suit="${suit.key}"]`)?.closest('section')?.scrollIntoView({block:'nearest'});
          }
          return;
        }
        if (gear.startsWith('slot-') || gear.startsWith('item-')) return this.armorPress(gear);
        if (gear === 'tree') {
          this.ui.closePanel();
          this.openTree();
          return;
        }
        if (gear === 'helm') {
          if (this.armor.equipped.helmet) return this.armorPress('slot-helmet');
          this.applyOutfit({ ...this.heroLook, helm: !this.heroLook.helm });
          sfx('wear');
          this.openGear(this.heroLook.helm ? 'Helm equipped.' : 'Helm hidden.');
        } else if (gear === 'cape') {
          const choices = CAPES.filter(c => c.id === 'none' || this.ownedCapes.has(c.id));
          if (choices.length === 1) {
            this.openGear('Visit the Cloakwright to buy a cape.');
            return this.refused('[data-gear="cape"]');
          }
          const next = choices[(choices.findIndex(c => c.id === this.heroLook.cape) + 1) % choices.length];
          this.applyOutfit({ ...this.heroLook, cape: next.id });
          sfx('wear');
          this.openGear(next.name);
          this.settle('[data-gear="cape"]');
        } else {
          delete v.armorView;
          delete v.sets;
          v.skillPage = gear === 'skills';
          this.openGear();
        }
        return;
      }
    }
    const cape = t.closest<HTMLElement>('[data-cape]');
    if (cape?.dataset.cape && this.panelKind === 'wardrobe') {
      this.pressCape(cape.dataset.cape);
      return;
    }
    const travel = t.closest<HTMLElement>('[data-travel]');
    if (travel?.dataset.travel) {
      const [area, spawn] = travel.dataset.travel.split(':') as [AreaId, string];
      this.ui.closePanel();
      this.enter(area, spawn);
      return;
    }
    if (t.closest('[data-exit]')) {
      this.exit();
      return;
    }
    const friend = t.closest<HTMLElement>('[data-go-to]');
    if (friend) return this.goTo(Number(friend.dataset.goTo));
    if (t.closest('[data-invite]')) return void this.invite();
    if (t.closest('[data-uninvite]')) return this.playAlone();
    const copy = t.closest<HTMLElement>('[data-copy-code]');
    if (copy && this.together) return copyCode(copy, this.together.room.code);
    const pause = t.closest<HTMLElement>('[data-pause]');
    if (pause && this.panelKind === 'pause') {
      const what = pause.dataset.pause;
      if (what === 'resume') this.ui.closePanel();
      else if (what === 'skills') {
        this.ui.closePanel();
        this.openTree();
      } else if (what === 'rebind') this.showPause('settings', 'controls');
      else if (what === 'settings' || what === 'controls') this.showPause(what);
      else if (what === 'back') this.showPause('main', this.pauseView);
      else if (what === 'title') this.exit();
      else if (what === 'quit') {
        // Saved here, with the menu still open: if the last save will not write, the window asks before it closes.
        this.carryMap();
        this.saves.flush();
        desktop?.quit();
      }
      return;
    }
    const quest = t.closest<HTMLElement>('[data-quest]');
    if (quest?.dataset.quest) {
      const id = quest.dataset.quest;
      this.ui.closePanel();
      this.openContent({ kind: 'quests', focus: id });
      this.later(() => this.ui.root.querySelector(`[data-quest-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'start' }), 60);
      return;
    }
    const item = t.closest<HTMLElement>('.g-slot');
    if (item?.dataset.item) {
      item.closest('.g-slots')?.querySelectorAll('.g-slot').forEach((s) => s.setAttribute('aria-pressed', String(s === item)));
      const inspect = this.ui.root.querySelector<HTMLElement>('[data-inspect]');
      if (inspect) inspect.innerHTML = itemDetail(item.dataset.item);
      sfx('select');
      return;
    }
  }

  // ── Combat: the player ───────────────────────────────────────────────
  private playerActive(): boolean {
    return (
      !this.combat.dying &&
      !this.defeatSeq &&
      !this.transitioning &&
      this.awakeningT <= 0 &&
      // Together, the king's greeting holds only those who stand before him (T-180).
      (this.bossArena.arena !== 'intro' || (this.together !== null && !this.inCourt(this.player))) &&
      this.fade.dir <= 0 &&
      !this.ui.busy &&
      !this.sitting &&
      this.resting <= 0
    );
  }

  /** The mouse aims the wanderer, and left click strikes. */
  private wireMouse(signal: AbortSignal): void {
    const canvas = this.r.canvas;
    const toView = (e: MouseEvent) => {
      const b = canvas.getBoundingClientRect();
      return { x: ((e.clientX - b.left) / b.width) * this.r.w, y: ((e.clientY - b.top) / b.height) * this.r.h };
    };
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse') return;
        this.pointer = toView(e);
        this.input.usingPad = false;
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerleave',
      () => {
        this.pointer = null;
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'mouse' || this.input.uiCapture || !this.playerActive()) return;
        this.pointer = toView(e);
        if (e.button === 0) this.input.mouseStrike();
      },
      { signal },
    );
    canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    const resetMouse = () => { this.pointer = null; };
    canvas.addEventListener('pointercancel', resetMouse, { signal });
    window.addEventListener('blur', resetMouse, { signal });
    window.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') resetMouse();
    }, { capture: true, signal });
  }

  /** An answer of no in the open panel: its reason is written, a low knock, and what was pressed shakes its head (T-175). */
  private refused(selector?: string): void {
    refuse(selector ? this.ui.root.querySelector(selector) : null);
  }

  /** What was just put somewhere drops the last few pixels into place. */
  private settle(selector: string): void {
    const el = this.ui.root.querySelector(selector);
    if (el) replay(el, 'is-settling');
  }

  /** The equipment screen (I, or a press of the right stick), or the same redrawn with `note` while it is open. */
  private openGear(note = ''): void {
    const render = () => renderGear({
      look: this.heroLook, armor: this.armor, forged: tempered(armorBonus(this.armor,this.heroLook.cls), this.save), mods: this.mods, hp: this.combat.hp, ward: this.combat.ward,
      souls: this.save.character.souls, relics: this.save.character.relics, xp: xpProgress(this.save),
      skills: [this.skillId, this.skill2Id], points: this.points,
    }, note, this.gearView);
    const wire = () => {
      const root = this.ui.root.querySelector<HTMLElement>('[data-gear-screen]');
      if (!root) return;
      const preview = root.querySelector<HTMLCanvasElement>('[data-gear-hero]');
      if (preview && this.art.heroLook) drawWardrobePreview(preview, this.art.heroLook, this.heroLook, this.armor);
      if (this.art.heroLook && this.gearView.sets) paintSets(root, this.art.heroLook, this.heroLook);
      wireGear(root);
    };
    if (this.panelKind === 'gear') {
      const body = this.ui.root.querySelector<HTMLElement>('.g-panel-body');
      const scrollTop = body?.scrollTop ?? 0;
      const key = document.activeElement?.getAttribute('data-gear');
      this.ui.replacePanel(render());
      const next = key ? body?.querySelector<HTMLElement>(`[data-gear="${CSS.escape(key)}"]:not(:disabled)`) : null;
      if (next) {
        body?.querySelector('[data-autofocus]')?.removeAttribute('data-autofocus');
        next.setAttribute('data-autofocus', '');
      }
      if (body) body.scrollTop = scrollTop;
      wire();
      return;
    }
    if (this.ui.panelOpen) return;
    this.gearView = {};
    const html = render();
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    const restoreMood = this.auAudio?.pauseForInventory();
    wantAmbient(false);
    wantMusic('inventory');
    this.ui.openPanel(html, () => {
      restoreMood?.();
      wantAmbient(!document.hidden && this.area.theme !== 'aurelheim');
      this.playAreaMusic();
      this.resume();
    });
    this.panelKind = 'gear';
    wire();
  }

  /** The Far Road's land whose song plays (T-139). It changes a few steps inside a border, so pacing on one is quiet. */
  private musicLand = '';
  private playAreaMusic(): void {
    if (this.area.id === 'colosseum') {
      // Under the death screen the pause menu's quiet song, and the house's waltz while the cards are out (T-154).
      if (this.fallen) return wantMusic('pause');
      if (this.boonStep) return wantMusic(this.boonStep === 'tree' ? 'tree' : 'cards');
      const { bout, running } = this.colosseum;
      const kind = running ? BOUTS[bout]!.kind : '';
      const ring = BOUTS[bout]!.ring;
      const raging = this.foes.find((f) => f.kind === kind) as { fury?: number } | undefined;
      const horror = kind in HORRORS ? (kind as keyof typeof HORRORS) : null;
      wantMusic(trackFor('colosseum', '', false, { land: running && ring === 4 ? 'pit' : null, horror }), running ? (horror || ring === 4 ? raging?.fury ?? 0 : ring) : 0);
      return;
    }
    const biomes = this.area.id === 'wilds' ? this.area.biomes : undefined;
    if (biomes) {
      const c = Math.floor((this.player.x + this.player.w / 2) / T);
      const at = (d: number) => biomes[Math.max(0, Math.min(biomes.length - 1, c + d))]!;
      if (at(-6) === at(6)) this.musicLand = at(0);
    }
    wantMusic(
      trackFor(this.area.id, this.area.theme, this.bossArena.arena === 'fight', { land: this.musicLand, horror: this.horror?.kind ?? null }),
      this.horror?.fury ?? 0,
    );
  }

  // ── The skill tree (T-076, D-058) ─────────────────────────────────────
  /** What the tree screen shows, gathered from the save and the aggregate. */
  private treeScreen(): TreeScreen {
    const c = this.save.character;
    const cls = this.heroLook.cls;
    const x = xpProgress(this.save);
    return {
      tree: c.tree,
      cls,
      points: this.points,
      level: x.level,
      into: x.into,
      need: x.need,
      souls: c.souls,
      atShrine: this.near?.kind === 'shrine',
      respecPrice: respecPrice(c.tree),
      spent: spentPoints(c.tree, cls),
      device: this.promptDevice,
      seen: this.save.progress.xp.firstKills,
      mods: this.mods,
      modsWith: (id) => {
        const ranks = { ...c.tree.ranks, [id]: (c.tree.ranks[id] ?? 0) + 1 };
        return this.modsFor(ranks);
      },
    };
  }

  /** Opens the skill tree (P, LS, or Skills in the pause menu), or redraws it while open. */
  private openTree(note?: string): void {
    const wire = () => {
      const root = this.ui.root.querySelector<HTMLElement>('[data-tree]');
      if (!root) return;
      wireTree(
        root,
        (id) => {
          this.treeView.focus = id;
          return infoHtml(this.treeScreen(), id, this.treeView);
        },
        (id, slot) => this.treeSlot(id, slot),
        (dir) => this.treeMove(dir),
        (dir) => this.cycleCards(dir),
      );
    };
    if (note !== undefined) this.treeView.note = note;
    if (this.panelKind === 'tree') {
      const scroll = this.ui.root.querySelector('.g-tree-board')?.scrollTop ?? 0;
      this.ui.replacePanel(renderTree(this.treeScreen(), this.treeView));
      const board = this.ui.root.querySelector('.g-tree-board');
      if (board) board.scrollTop = scroll;
      wire();
      if (this.treeView.armed) this.ui.root.querySelector<HTMLElement>('[data-respec]')?.focus();
      else this.focusNode(this.treeView.focus);
      return;
    }
    if (this.ui.panelOpen || this.transitioning || this.defeatSeq) return;
    const s = this.treeScreen();
    this.treeView = newTreeView();
    this.treeView.focus = firstFocus(s, this.treeView, CLASS_BRANCH[s.cls]);
    this.hold();
    this.input.uiCapture = true;
    this.input.clear();
    // A winner's fanfare over the tree (T-156); the place's own song comes back at the bar it was left on.
    wantMusic('tree');
    this.ui.openPanel(renderTree(s, this.treeView), () => {
      this.playAreaMusic();
      this.resume();
    });
    this.panelKind = 'tree';
    wire();
    this.focusNode(this.treeView.focus);
    sfx('open');
  }

  private focusNode(id: string | null): void {
    if (id) this.ui.root.querySelector<HTMLElement>(`[data-node="${CSS.escape(id)}"]`)?.focus();
  }

  /**
   * The ranks changed: the aggregate rebuilds and the hearts follow (`heartsAfter`): a heart learned comes full, one
   * taken back this visit goes again, and a respec only clamps, so learning and taking back never heals.
   */
  private treeChanged(before: number, how: 'learn' | 'refund' | 'respec'): void {
    this.treeRev++;
    this.combat.hp = heartsAfter(this.combat.hp, before, this.maxHp, how);
    this.writeSave();
    this.saves.flush();
  }

  /**
   * Enter, A or a click on a node (`pressNode`): learns the next rank while one can be learned, then takes back every
   * rank learned this visit, so a two-rank node goes 0 → 1 → 2 → 0.
   */
  private treePress(id: string): void {
    const node = treeNode(id);
    if (!node || node.branch !== CLASS_BRANCH[this.heroLook.cls]) return;
    const v = this.treeView;
    v.focus = id;
    v.armed = false;
    const name = NODE_TEXT[id].name;
    const before = this.maxHp;
    const r = pressNode(this.save.character.tree, this.heroLook.cls, id, this.points, v.pending);
    if (r === 'learned' || r === 'refunded') {
      // A skill or ability learned fills an empty slot by itself (spec §3, T-077).
      const slotted = r === 'learned' && autoSlot(this.save.character.tree, this.heroLook.cls, id) === 1;
      this.treeChanged(before, r === 'learned' ? 'learn' : 'refund');
      sfx(r === 'learned' ? 'learn' : 'select');
      this.openTree(r === 'learned' ? (slotted ? TREE_TEXT.learnedSlotted(name) : TREE_TEXT.learned(name)) : TREE_TEXT.refunded(name));
      if (r === 'learned') this.ui.root.querySelector('[data-tree] .is-focus')?.classList.add('is-awakening');
      return;
    }
    const why =
      r === 'needed'
        ? TREE_TEXT.needed
        : r === 'soon'
          ? (NODE_TEXT[id].soon ?? TREE_TEXT.soon)
          : r === 'locked'
            ? TREE_TEXT.locked
            : r === 'poor'
              ? TREE_TEXT.poor
              : r === 'max'
                ? TREE_TEXT.notPending
                : '';
    this.openTree(why);
    if (why) this.refused(`[data-node="${CSS.escape(id)}"]`);
  }

  /**
   * 1 / X or 2 / Y, or the info pane's buttons: a held skill or ability goes into slot 1 or 2; one already in the other
   * slot trades places with what this one held (T-077).
   */
  private treeSlot(id: string, slot: 0 | 1 = 0): void {
    const node = treeNode(id);
    if (!node || node.branch !== CLASS_BRANCH[this.heroLook.cls]) return;
    this.treeView.armed = false;
    const r = assignSlot(this.save.character.tree, this.heroLook.cls, id, slot);
    if (r === 'ok' || r === 'same') {
      this.writeSave();
      sfx('select');
      this.openTree(TREE_TEXT.slottedNote(NODE_TEXT[id].name, slot + 1));
    } else {
      this.openTree(r === 'not-held' ? TREE_TEXT.slotLearn : r === 'only' ? TREE_TEXT.slotOnly : TREE_TEXT.notAbility);
      this.refused(`[data-node="${CSS.escape(id)}"]`);
    }
  }

  /**
   * The respec (spec §5): only at a shrine, for souls; every point back and the slots to the class's own. The first
   * press only arms it (the button then asks for a second press), so a stray press never spends souls.
   */
  private treeRespec(): void {
    const c = this.save.character;
    const cls = this.heroLook.cls;
    const v = this.treeView;
    const price = respecPrice(c.tree);
    const no = this.near?.kind !== 'shrine' ? TREE_TEXT.respecAway : spentPoints(c.tree, cls) <= 0 ? TREE_TEXT.respecNone : c.souls < price ? TREE_TEXT.respecPoor(price) : '';
    if (no) {
      this.openTree(no);
      return this.refused('[data-respec]');
    }
    if (!v.armed) {
      v.armed = true;
      sfx('select');
      // The redraw puts the focus on the armed button (data-autofocus), so a second A or Enter confirms.
      this.openTree(TREE_TEXT.respecArmed(price));
      return;
    }
    v.armed = false;
    const before = this.maxHp;
    c.souls -= price;
    respec(c.tree);
    c.tree.respecs++;
    v.pending = {};
    this.treeChanged(before, 'respec');
    sfx('shrine');
    this.openTree(TREE_TEXT.respecDone(price));
  }

  /** The pad on the tree screen: LS closes, X slot 1, Y slot 2, LB/RB cycle cards, ← → walk like ↑ ↓. */
  private treePad(f: PadFrame): boolean {
    if (f.pressed.has('ls')) {
      this.ui.closePanel();
      return true;
    }
    const at = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-node]')?.dataset.node;
    if (f.pressed.has('x') || f.pressed.has('y')) {
      if (at) this.treeSlot(at, f.pressed.has('y') ? 1 : 0);
      return true;
    }
    if (f.pressed.has('lb') || f.pressed.has('rb')) {
      this.cycleCards(f.pressed.has('rb') ? 1 : -1);
      return true;
    }
    if (f.nav) {
      this.treeMove(f.nav === 'right' || f.nav === 'down' ? 1 : -1, f.nav === 'up' || f.nav === 'down');
      return true;
    }
    return false;
  }

  /** Cycle through the current class's hand in reading order. */
  private cycleCards(dir: 1 | -1): void {
    const cards = [...this.ui.root.querySelectorAll<HTMLElement>('[data-tree] [data-node]')];
    const i = cards.findIndex(el => el.dataset.node === this.treeView.focus);
    cards[(i + dir + cards.length) % cards.length]?.focus();
  }

  /** ← →: the node beside (`nearestNode`); from anything else, or with nothing that way, the focus order. */
  private treeMove(dir: 1 | -1, vertical = false): void {
    const frame = this.ui.root.querySelector<HTMLElement>('.g-panel-frame');
    if (!frame) return;
    const from = document.activeElement as HTMLElement | null;
    const tree = frame.querySelector<HTMLElement>('[data-tree]');
    const beside = from && tree?.contains(from) && from.matches('[data-node], [data-respec], [data-tree-close]') ? nearestNode(tree, from, dir, vertical) : null;
    if (beside) beside.focus();
    else if (!from?.matches('[data-node], [data-respec], [data-tree-close]')) moveFocus(frame, dir, '.g-panel-close, .g-panel-body');
  }

  /** Strikes non-foe breakables (urns, hollow wall, Aurelheim barricades) after foes. */
  private strikeBreakables(box: Box, a: PlayerAttack): void {
    this.loot.strikeUrns(box, a, this.ents);
    this.grid.strikeHollowWall(box, a);
    // Aurelheim breakable royal barricades.
    for (const bar of this.auBarricades) {
      if (bar.broken || a.hit.has(bar)) continue;
      const barBox: Box = {
        x: bar.col * T,
        y: bar.rows[0] * T,
        w: T,
        h: (bar.rows[1] - bar.rows[0] + 1) * T,
      };
      if (!overlap(box, barBox)) continue;
      a.hit.add(bar);
      bar.hits++;
      bar.shake = 0.2;
      sfx('hit');
      this.feel.stop(0.04);
      this.feel.shake(0.14);
      this.burst(bar.col * T + 8, (bar.rows[0] + 1) * T, 8, ['#A1704D', '#D4AF58', '#7E5338'], 95, 4, 0.7);
      if (bar.hits >= this.au!.combat.barricadeHits) {
        this.together?.tell('barricade', bar.id);
        this.breakBarricade(bar);
      }
    }
  }

  private breakBarricade(bar: { col: number; rows: readonly [number, number]; broken: boolean }): void {
    bar.broken = true;
    for (let r = bar.rows[0]; r <= bar.rows[1]; r++) {
      this.grid.cells[r * this.grid.map.cols + bar.col] = Cell.Air;
      this.burst(bar.col * T + 8, r * T + 8, 10, ['#A1704D', '#D4AF58', '#E8E3D1'], 125, 4, 0.9);
    }
    sfx('break');
    this.feel.shake(0.32);
  }

  // ── Arena ────────────────────────────────────────────────────────────
  private updateArena(dt: number): void {
    const a = this.area.arena;
    if (!a) return;
    this.bossArena.updateGates(dt, a, this.grid.map, this.grid.cells);
    if (this.together) return this.holdCourt(dt, a);
    if (this.area.id === 'vesper') {
      const boss = this.foes.find(f => f.kind === 'maera') as Singer | undefined;
      if (!boss || boss.dead) return;
      if (this.bossArena.arena === 'idle' && this.player.x > a.trigger && this.playerActive()) {
        this.bossArena.arena = 'fight';
        for (const gate of a.gates) this.bossArena.setGate(gate,true);
        boss.wake();
        sfx('deepBell');
        this.ui.showTitle('Maera','Last Cantor of the Flood');
      }
      if (this.bossArena.arena === 'fight' && !this.combat.dying) this.showBossBar(boss);
      return;
    }
    if (this.area.id === 'stjernheim') {
      const boss = this.foes.find((f) => f.kind === 'sorenna') as Sorenna | undefined;
      if (!boss || boss.dead) return;
      if (this.bossArena.arena === 'idle' && this.player.x > a.trigger && this.player.y > (DOME.floor - 14) * T && this.playerActive()) {
        this.bossArena.arena = 'fight';
        for (const gate of a.gates) this.bossArena.setGate(gate, true);
        boss.wake();
        sfx('deepBell');
        this.ui.showTitle('Sorenna', 'Keeper of the Stopped Sky');
      }
      if (this.bossArena.arena === 'fight' && !this.combat.dying) this.showBossBar(boss);
      return;
    }
    // ── King Aldric — The Sunlit Court (Realm IV) ──
    const king = this.aldric;
    if (king && this.area.id === 'aurelheim') {
      const p = this.player;
      if (this.bossArena.arena === 'idle' && p.x > a.trigger && this.playerActive()) {
        this.bossArena.arena = 'intro';
        this.bossArena.setGate(a.gates[0], true);
        this.bossArena.setGate(a.gates[1], true);
        p.vx = 0;
        this.pc.facing = 1;
        this.ui.say(
          'King Aldric',
          KINGS_GREETING,
          () => {
            if (this.area.id !== 'aurelheim' || this.defeatSeq) return;
            this.bossArena.arena = 'fight';
            this.ui.showTitle('KING ALDRIC', 'The Radiant Sovereign');
            this.auAudio?.setMood('boss1');
            king.beginBattle();
          },
        );
      }
      if (this.bossArena.arena === 'fight' && !this.defeatSeq && !this.combat.dying) this.showBossBar(king);
      return;
    }

    this.bossArena.updateGuardian(a);
  }

  /** The bar of the boss whose court this is, by its own names and marks. */
  private showBossBar(f: Foe): void {
    const frac = f.hp / f.maxHp;
    if (f.kind === 'maera') this.hud.showBoss((f as Singer).second ? 'Maera · The Drowned Choir' : 'Maera · Last Cantor', frac, 'guardian', false, [FEN.toll]);
    else if (f.kind === 'sorenna')
      this.hud.showBoss(['Sorenna · Keeper of the Stopped Sky', 'Sorenna · The Second Noon', 'Sorenna · The Falling Dark'][(f as Sorenna).sky]!, frac, 'guardian', false, SORENNA.turns);
    else if (f.kind === 'aldric')
      this.hud.showBoss('King Aldric · The Radiant Sovereign', frac, (f as KingAldric).bossPhase >= 2 ? 'aldric2' : 'aldric1', false, (f as KingAldric).marks);
    else this.bossArena.showBar();
  }

  /** The king's second half together (T-180): nobody is held by a dialogue while the rest still fight. */
  private kingsSecond(): void {
    if (this.defeatSeq || this.area.id !== 'aurelheim') return;
    this.auAudio?.setMood('boss2');
    this.auProjectiles = [];
    this.auBeams = [];
    this.auRunes = [];
    this.ui.showTitle('“Enough.”', 'You still believe this is a battle you can win');
  }

  private onAldricPhase2(): void {
    if (this.defeatSeq || this.area.id !== 'aurelheim') return;
    if (this.together) {
      this.together.sure('aldric-2');
      return this.kingsSecond();
    }
    this.auAudio?.setMood('boss2');
    // Clear active hazards so the Phase II revelation dialogue never catches the player unfairly.
    this.auProjectiles = [];
    this.auBeams = [];
    this.auRunes = [];
    this.player.vx = 0;
    this.ui.say('King Aldric', ['Enough.', 'You still believe this is a battle you can win.'], () => undefined);
  }

  /**
   * Starts the deterministic Cinematic Defeat Sequence in the Sunlit Court.
   * Works identically for skilled players (hitting Aldric's final threshold) and
   * natural defeat during the fight, and is strictly guarded against double triggers.
   */
  private startAldricDefeat(skilled: boolean, earned = skilled): void {
    if (this.defeatSeq || this.area.id !== 'aurelheim') return;
    if (this.ui.busy) this.ui.endDialogue();
    // The recognition is for forcing his hand, not for outlasting his patience.
    if (earned) unlock('radiant-defiance');
    this.defeatSeq = {
      stage: skilled ? 'overwhelm' : 'fall',
      t: 0,
      skilled,
      spoke: false,
      skippable: Boolean(this.save.progress.flags.aurelheimCompleted),
    };
    this.pc.clearActionsOnDeath();
    this.combat.inv = 0;
    this.combat.dying = null;
    this.auProjectiles = [];
    this.auBeams = [];
    this.auRunes = [];
    this.player.vx = 0;
    this.hud.hideBoss();
    if (!skilled) {
      this.combat.hp = 0;
      this.auAudio?.setMood('defeat');
      this.feel.slowmo(0.55, 0.45);
      sfx('die');
      // From here he comes to each of the fallen in their own game (T-180).
      if (this.aldric) this.together?.loosen(this.aldric);
      this.aldric?.enterStandOver(this.player.x + this.player.w / 2);
    }
  }

  private updateDefeatSequence(dt: number): void {
    const seq = this.defeatSeq;
    if (!seq) return;
    seq.t += dt;
    const p = this.player;
    const pcx = p.x + p.w / 2;

    switch (seq.stage) {
      case 'overwhelm':
        // Skilled player path: Aldric gathers overwhelming golden-crimson radiance, then unleashes it!
        if (seq.t > 1.25) {
          this.combat.hp = 0;
          this.overwhelmFlash = 1;
          this.feel.shake(0.7);
          this.feel.stop(0.12);
          sfx('slam');
          sfx('aldricPhase');
          this.burst(pcx, p.y + 10, 22, ['#FFF9E8', '#D4AF58', '#A51F32'], 160, 3, 0.85);
          this.auAudio?.setMood('defeat');
          if (this.aldric) this.together?.loosen(this.aldric);
          seq.stage = 'fall';
          seq.t = 0;
        }
        break;
      case 'fall':
        if (seq.t > 1.15) {
          seq.stage = 'approach';
          seq.t = 0;
        }
        break;
      case 'approach': {
        const arrived = !this.aldric || this.aldric.approachPlayer(pcx, dt, this.api);
        if (arrived || seq.t > 2.2) {
          this.aldric?.enterStandOver(pcx);
          seq.stage = 'dialogue';
          seq.t = 0;
        }
        break;
      }
      case 'dialogue':
        if (!seq.spoke) {
          seq.spoke = true;
          this.ui.say(
            'King Aldric',
            ['You cannot save a kingdom that does not wish to be saved.', 'Let history remember me as its light.'],
            () => {
              if (!this.defeatSeq) return;
              this.defeatSeq.stage = 'fade';
              this.defeatSeq.t = 0;
              this.fadeColor = '#050609';
            },
          );
        }
        break;
      case 'fade':
        this.fade.a = Math.min(1, seq.t / 1.5);
        if (seq.t >= 1.55) {
          seq.stage = 'echo';
          seq.t = 0;
          this.echoText = 'Wake up.';
          this.echoAlpha = 0;
        }
        break;
      case 'echo':
        this.fade.a = 1;
        this.echoAlpha = seq.t < 0.55 ? seq.t / 0.55 : seq.t < 1.3 ? 1 : Math.max(0, 1 - (seq.t - 1.3) / 0.5);
        if (seq.t >= 1.85) {
          seq.stage = 'done';
          this.awakenInFeilheim();
        }
        break;
      case 'done':
        break;
    }
  }

  /**
   * Awakens the player at Feilheim's original outdoor spawn point (The Awakening Grounds)
   * after the Aurelheim memory ends, preserving all Feilheim progression and keeping
   * the unlocked memory portal available for replay.
   */
  private awakenInFeilheim(): void {
    if (this.ui.busy) this.ui.endDialogue();
    this.defeatSeq = null;
    this.transitioning = false;
    this.echoText = '';
    this.echoAlpha = 0;
    this.overwhelmFlash = 0;
    this.save.progress.flags.aurelheimCompleted = true;
    this.writeSave();
    unlock('forgotten-memory');
    this.leaveAurelheim();
    this.fadeColor = '#050609';
    this.enter('kingdom', 'start', false);
    this.combat.hp = this.maxHp;
    // King Aldric never dies; the memory's end pays his XP and bonus point, once per save (T-075).
    this.grantXp({ kind: 'boss', boss: 'aldric' });
    this.awakeningT = 1.25;
    this.pc.facing = 1;
    this.fade = { a: 1, dir: -1, then: null };
    this.ui.showTitle('The memory fades.', 'But the darkness remains.');
  }

  private updateAurelheimSystems(dt: number): void {
    if (this.area.theme !== 'aurelheim' && !(this.area.id === 'colosseum' && this.au)) return;
    const p = this.player;
    const pBox = this.combat.hurtBox();
    const pcx = p.x + p.w / 2;

    // Barricade hitshake decay
    for (const b of this.auBarricades) if (b.shake > 0) b.shake = Math.max(0, b.shake - dt);

    // Timed gilded gate & pressure plate (Area IV — The Crown's Approach)
    const auCombat = this.au!.combat;
    const tg = this.auTimedGate;
    if (tg) {
      const treads = (b: Body) => b.grounded && Math.abs(b.x + b.w / 2 - (tg.plateCol * T + 8)) < 14 && Math.abs(b.y + b.h - tg.plateRow * T) < 6;
      // A friend's weight holds it as well as yours (T-180).
      const onPlate = treads(p) || Boolean(this.together?.company.some((o) => treads(o.body)));
      const pastGate = pcx > (tg.gateCol + 1) * T;
      if (onPlate && !tg.pressed) {
        tg.pressed = true;
        tg.openTimer = auCombat.timedGate.openDuration;
        sfx('plate');
        sfx('gate');
        this.feel.shake(0.14);
        this.burst(tg.plateCol * T + 8, tg.plateRow * T - 2, 8, ['#FFF5D4', '#D4AF58'], 55, 3, 0.45);
      } else if (!onPlate) {
        tg.pressed = false;
      }
      if (pastGate) {
        // Once across, latch gate open permanently so the player can never be trapped!
        tg.openTimer = 9999;
      } else if (tg.openTimer > 0 && tg.openTimer < 9000) {
        tg.openTimer = Math.max(0, tg.openTimer - dt);
      }
      const open = tg.openTimer > 0;
      const prevK = tg.k;
      tg.k = open ? Math.max(0, tg.k - dt * auCombat.timedGate.openRate) : Math.min(1, tg.k + dt * auCombat.timedGate.closeRate);
      if (open && prevK >= 0.5 && tg.k < 0.5) {
        for (let r = tg.rows[0]; r <= tg.rows[1]; r++) this.grid.cells[r * this.grid.map.cols + tg.gateCol] = Cell.Air;
      } else if (!open && prevK < 0.5 && tg.k >= 0.5) {
        for (let r = tg.rows[0]; r <= tg.rows[1]; r++) this.grid.cells[r * this.grid.map.cols + tg.gateCol] = Cell.Solid;
        sfx('gate');
      }
    }

    // Dynamic outdoor musical progression (peaceful Crossing/Gardens → tension Silent Kingdom/Approach)
    if (this.auAudio && this.area.theme === 'aurelheim' && !this.defeatSeq && this.bossArena.arena === 'idle') {
      const col = pcx / T;
      this.auAudio.setMood(col >= 116 ? 'tension' : 'peaceful');
    }

    // Projectiles (Dawn Arrows & Crown of Radiance Orbs)
    const projCfg = auCombat.projectile;
    for (const pr of this.auProjectiles) {
      if (pr.gone) continue;
      pr.t += dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.t > pr.maxT || this.grid.solidAt(pr.x, pr.y)) {
        pr.gone = true;
        this.burst(pr.x, pr.y, 4, pr.crimson ? ['#D43248', '#F5DDA0'] : ['#FFF5D4', '#D4AF58'], 55, 3, 0.25);
        continue;
      }
      const pb = pr.kind === 'arrow' ? projCfg.arrowBox : projCfg.orbBox;
      const hb: Box = { x: pr.x - pb.halfWidth, y: pr.y - pb.halfHeight, w: pb.width, h: pb.height };
      if (this.combat.vulnerable && overlap(hb, pBox)) {
        pr.gone = true;
        this.combat.hurtPlayer(this.toll(pr.damage), pr.x - Math.sign(pr.vx) * 12);
      }
    }
    if (this.auProjectiles.length) this.auProjectiles = this.auProjectiles.filter((pr) => !pr.gone);

    // Royal Judgment descending golden/crimson beams
    const beamCfg = auCombat.beam;
    for (const b of this.auBeams) {
      b.t += dt;
      if (b.t >= b.delay && !b.fired) {
        b.fired = true;
        sfx('slam');
        this.feel.shake(0.28);
        this.burst(b.x, b.y - 4, 10, b.crimson ? ['#FFF5D4', '#D4AF58', '#A51F32'] : ['#FFF5D4', '#F5DDA0', '#D4AF58'], 110, 3, 0.55);
      }
      if (b.fired && b.t < b.delay + b.activeDur) {
        if (this.combat.vulnerable && overlap({ x: b.x - beamCfg.halfWidth, y: 0, w: beamCfg.width, h: b.y }, pBox)) {
          this.combat.hurtPlayer(this.toll(beamCfg.damage), b.x);
        }
      }
      if (b.t >= b.delay + b.activeDur) b.done = true;
    }
    if (this.auBeams.length) this.auBeams = this.auBeams.filter((b) => !b.done);

    // Sacred Dominion floor rune eruptions
    const runeCfg = auCombat.rune;
    for (const z of this.auRunes) {
      z.t += dt;
      if (z.t >= z.delay && !z.fired) {
        z.fired = true;
        sfx('lightCast');
        this.feel.shake(0.18);
        this.burst(z.x, z.y - 6, 8, z.crimson ? ['#D43248', '#F5DDA0'] : ['#FFF5D4', '#D4AF58'], 85, 3, 0.45);
      }
      if (z.fired && z.t < z.delay + z.activeDur) {
        if (this.combat.vulnerable && overlap({ x: z.x - runeCfg.halfWidth, y: z.y - runeCfg.height, w: runeCfg.width, h: runeCfg.height }, pBox)) {
          this.combat.hurtPlayer(this.toll(runeCfg.damage), z.x);
        }
      }
      if (z.t >= z.delay + z.activeDur) z.done = true;
    }
    if (this.auRunes.length) this.auRunes = this.auRunes.filter((z) => !z.done);

    // Visual sword arcs & floating knight barks
    for (const s of this.auSlashes) s.t += dt;
    if (this.auSlashes.length) this.auSlashes = this.auSlashes.filter((s) => s.t < 0.22);
    for (const bk of this.auBarks) bk.t += dt;
    if (this.auBarks.length) this.auBarks = this.auBarks.filter((bk) => bk.t < bk.maxT);
  }

  // ── Simulation ───────────────────────────────────────────────────────
  private update(dt: number): void {
    const p = this.player;
    this.ui.tick(dt, this.reduced);
    // The realm's theme, or none in a boss fight and in Aurelheim, which has its own score (T-089).
    this.playAreaMusic();
    // The map's haze lifts where the wanderer goes (T-091). The flag rides with the next save, or with leaving the
    // area or the game (carryMap): a write here would land in a boss arena's first frame, where the game keeps from saving.
    if (noteDiscovery(this.save.progress.flags, this.area.id, (this.player.x + this.player.w / 2) / T)) this.mapFound = true;
    if (this.feel.hitstop > 0) {
      // Frozen frames on impact; inputs keep buffering through them.
      this.feel.hitstop -= dt;
      this.prev.x = p.x;
      this.prev.y = p.y;
      this.prev.cam = this.cam.x;
      this.prev.camY = this.cam.y;
      return;
    }
    this.prev.x = p.x;
    this.prev.y = p.y;
    this.prev.cam = this.cam.x;
    this.prev.camY = this.cam.y;
    const sdt = dt * this.feel.timeScale;
    this.time += sdt;
    this.feel.update(dt);
    if (this.levelUpT !== null) {
      this.levelUpT += sdt;
      if (this.levelUpT >= LEVELUP_FX.frame * LEVELUP_FX.frames) this.levelUpT = null;
    }
    const inp = this.input;

    // Fade transitions
    if (this.fade.dir !== 0) {
      this.fade.a += this.fade.dir * dt * (this.traps.returning ? 5 : 4);
      if (this.fade.dir > 0 && this.fade.a >= 1) {
        this.fade.a = 1;
        this.fade.then?.();
        this.fade.then = null;
        this.fade.dir = -1;
      } else if (this.fade.dir < 0 && this.fade.a <= 0) {
        this.fade.a = 0;
        this.fade.dir = 0;
      }
    }

    // Portal materialization, awakening & defeat sequence timers
    if (this.portalAppearT < 1) this.portalAppearT = Math.min(1, this.portalAppearT + dt / 2.6);
    if (this.awakeningT > 0) this.awakeningT = Math.max(0, this.awakeningT - dt);
    if (this.overwhelmFlash > 0) this.overwhelmFlash = Math.max(0, this.overwhelmFlash - dt * 1.4);

    if (this.defeatSeq) this.updateDefeatSequence(dt);

    if (this.combat.dying) {
      this.combat.dying.t += dt;
      // In the ring whoever falls waits for the others to finish it (T-146).
      const waits = this.area.id === 'colosseum' && this.colosseum.running && Boolean(this.together?.company.some((o) => o.shot!.hp > 0));
      // The Colosseum's death screen holds a while once nobody of yours stands (T-152), however long you lay waiting.
      const f = this.fallen;
      if (f) {
        f.t += dt;
        if (!this.reduced && this.fade.dir === 0) jeer(f, dt, this.cam.x, this.r.w, galleryVoice);
        if (!waits && f.over === null) {
          f.over = f.t;
          this.showFallen();
        }
      }
      const due = f ? f.over !== null && f.t - f.over > COLOSSEUM.fallen.hold : this.combat.dying.t > PLAYER_HEALTH.respawnDelay;
      // A Guardian still falling (burned to death after you fell) is won first: the respawn would rebuild him (EDGE-1, BUG-053).
      if (!waits && due && this.fade.dir === 0 && !this.bossArena.settling) this.rise();
    }
    if (this.resting > 0) this.resting -= sdt;
    this.combat.tickTimers(sdt, dt);
    this.pc.tickTimers(sdt);

    const locked =
      Boolean(this.gallery.entrance) ||
      this.ui.busy ||
      this.fade.dir > 0 ||
      this.sitting ||
      this.resting > 0 ||
      this.awakeningT > 0 ||
      this.transitioning ||
      Boolean(this.defeatSeq) ||
      Boolean(this.combat.dying);
    const stunned = this.combat.hurtT > 0 || this.combat.shoveT > 0 || this.ails.has('stone');
    // Find the nearest interactable before handling input.
    this.near = null;
    if (!locked && !this.pc.atk && !this.pc.dash && !this.pc.skill) {
      let best = 9999;
      const cx = p.x + p.w / 2;
      for (const e of this.ents) {
        if (!INTERACTIVE.has(e.kind) || (e.kind === 'chest' && e.opened && !e.panel && !e.lines)) continue;
        if (e.kind === 'portal' && this.portalAppearT < 0.85) continue;
        if (this.skyworks.quiet(e)) continue;
        if (this.area.id === 'colosseum' && this.colosseum.running) continue;
        if (this.ordeals.active && e.id?.startsWith('ordeal-')) continue;
        const dx = Math.abs(cx - e.x);
        const reach = Math.max(14, Math.min(e.w / 2, 28)) + 8;
        if (dx > reach) continue;
        const feet = p.y + p.h;
        const below = e.kind === 'portrait' ? 64 : 24;
        if (feet < e.y - e.h - 30 || feet > e.y + below) continue;
        if (dx < best) {
          best = dx;
          this.near = e;
        }
      }
    }
    let hint: string | null = null;
    if (this.near) {
      if (this.near.kind === 'portal') {
        hint = `${actName(this.promptDevice)} — ${this.near.verb}`;
      } else {
        hint = `${actName(this.promptDevice)} — ${this.near.verb ?? 'Interact'}${this.near.name ? ` · ${this.near.name}` : ''}`;
      }
    } else if (this.defeatSeq?.skippable && !this.ui.busy && this.defeatSeq.stage !== 'done') {
      hint = `${skipName(this.promptDevice)} — Skip memory sequence`;
    } else if (this.boonStep === 'ready') {
      hint = `${actName(this.promptDevice)} — Ready for the next champion`;
    } else if (this.mayRise() && !this.ui.busy) {
      // On touch the Jump pad says it: a tap on the picture does nothing.
      hint = `${this.promptDevice === 'touch' ? 'Jump' : skipName(this.promptDevice)} — Rise`;
    }
    // A first-time control tip fills the hint bar while nothing is in reach.
    if (this.tip) {
      this.tip.t -= dt;
      if (this.tip.t <= 0 || this.tip.done()) this.tip = null;
      else if (!hint && !locked && !this.colosseum.running) hint = tipText(this.tip.id, this.promptDevice);
    }
    // On a ledge in the Colosseum the bar says how to get down through it (T-153). Touch players walk off its end.
    if (!hint && !locked && !this.ails.list.length && this.area.id === 'colosseum' && this.promptDevice !== 'touch' && onLedge(this.grid.map, this.player))
      hint = `${this.promptDevice === 'gamepad' ? 'Stick down + A' : `${primaryKey('down')} + ${primaryKey('jump')}`} — Drop down`;
    // Nothing to tear free from under the death screen (T-152).
    const ail = hint || this.fallen ? undefined : this.ails.list[0]?.[0];
    if (ail) hint = `${AILS[ail].name}${ail === 'web' || ail === 'mire' || ail === 'chill' ? ' · dash to tear free' : ''}`;
    this.ui.setReady(this.boonStep === 'ready' && !this.ui.panelOpen);
    this.ui.setHint(hint);

    // Player control
    let move = 0;
    if (!locked && !stunned) {
      if (inp.isDown('left')) move -= 1;
      if (inp.isDown('right')) move += 1;
      // Maddened: left is right.
      if (this.ails.has('mad')) move = -move;
      const wantsInteract = inp.wasPressed('interact') || (inp.wasPressed('up') && this.near);
      if (wantsInteract && this.near) {
        inp.consume('interact');
        inp.consume('up');
        this.interact(this.near);
        move = 0;
      }
    }
    // Aim through the last rendered camera, including shake and resolution scaling.
    // A two-pixel dead zone keeps the current side when the pointer is on the player.
    let aim = 0;
    if (this.pointer && !inp.usingPad && this.view.drawnCam && this.playerActive() && !locked && !stunned) {
      const dx = this.pointer.x + this.view.drawnCam.x - (p.x + p.w / 2);
      aim = Math.abs(dx) <= 2 ? this.pc.facing : Math.sign(dx);
    }
    this.pc.stepMovement(sdt, this.grid.map, inp, move, Boolean(this.near), locked, stunned, Boolean(this.combat.dying), aim);
    this.skyworks.update(sdt);
    this.traps.recordSafeFooting(this.grid.map, this.grid.cells);

    // The blade.
    if (this.pc.advanceSwing(sdt)) {
      this.combat.resolveBlade(this.foes, this.api, this.cam.x - 40, this.cam.x + this.r.w + 40);
      this.pc.finishSwingIfDone();
    }
    // The class skill, then its bolts and the phantom's cut.
    if (this.pc.advanceSkill(sdt)) {
      this.skills.resolve(this.foes, this.api, this.cam.x - 40, this.cam.x + this.r.w + 40);
      this.pc.finishSkillIfDone();
    }
    if (this.combat.dying || this.defeatSeq) this.skills.rites.length = 0;
    this.skills.update(sdt, this.foes, this.api, this.cam.x - 40, this.cam.x + this.r.w + 40);

    // Illusory wall
    this.grid.checkIllusoryWall(this.area);

    // Title-card triggers, and the region name in the HUD.
    let region = this.area.name;
    const feetCol = Math.floor((p.x + p.w / 2) / T);
    const feetRow = Math.floor((p.y + p.h - 1) / T);
    for (const e of this.ents) {
      if (e.kind !== 'trigger') continue;
      // In a tall, wide area a trigger keeps to its box: a place is named only while the wanderer is in it (T-059).
      if (e.box) {
        const [c0, r0, c1, r1] = e.box;
        if (feetCol < c0 || feetCol > c1 || feetRow < r0 || feetRow > r1) continue;
        region = e.title ?? region;
        if (!e.seen) {
          e.seen = true;
          this.ui.showTitle(e.title ?? '', e.subtitle ?? '');
          this.regionSeen(e.title);
        }
        continue;
      }
      if (p.x + p.w / 2 >= e.x) region = e.title ?? region;
      if (!e.seen && Math.abs(p.x + p.w / 2 - e.x) < 20) {
        e.seen = true;
        this.ui.showTitle(e.title ?? '', e.subtitle ?? '');
        this.regionSeen(e.title);
      }
    }
    this.ui.setArea(region);

    // The world reacts.
    this.updateArena(sdt);
    this.traps.updateSlabs(sdt, this.grid.map, this.grid.cells);
    this.grid.tickWallShake(sdt);
    this.traps.updateHazards(this.ents);
    this.updateAurelheimSystems(sdt);
    const reach = this.area.id === 'wilds' ? 320 : 200;
    const awakeL = this.cam.x - reach;
    const awakeR = this.cam.x + this.r.w + reach;
    // In areas taller than the view, foes far above or below it rest as well (T-053).
    const tall = isTall(this.area.rows);
    const awakeT = this.cam.y - 200;
    const awakeB = this.cam.y + this.r.h + 200;
    // Online (T-143) the keeper of a place thinks for its foes; the others show them, and take their own blows.
    const tg = this.together;
    tg?.update(sdt);
    this.updateColosseum(sdt);
    this.updateParty(dt);
    for (const f of this.foes) this.suffer(f, sdt);
    const worn = this.ails.update(sdt);
    for (let i = 0; i < worn; i++) this.combat.wither();
    if (this.pc.dash) this.ails.dashed();
    if (tg && !tg.keeps && !this.gallery.entrance) {
      for (const f of this.foes)
        if (f.stunT <= 0 && !f.dead && (Math.abs(f.x - p.x) < 420 || this.area.id === 'colosseum') && touches(f, this.combat.hurtBox())) this.combat.hurtPlayer(this.harm(f), f.x);
    }
    for (const f of this.gallery.entrance || (tg && !tg.keeps) ? [] : this.foes) {
      // Only foes near the screen think; active bosses always do once awake.
      const far = (f.x < awakeL || f.x > awakeR || (tall && (f.y < awakeT || f.y > awakeB))) && !tg?.near(f) && this.area.id !== 'colosseum';
      if (far && !(f.isBoss && this.bossArena.arena === 'fight')) continue;
      if (this.defeatSeq && f === this.aldric && this.defeatSeq.stage !== 'overwhelm') continue;
      if (f.stunT > 0 && !f.dead) {
        // Stunned by a Shield Bash: it neither moves nor attacks until the stars clear.
        f.stunT = Math.max(0, f.stunT - sdt);
        f.flash = Math.max(0, f.flash - sdt);
        continue;
      }
      this.actor = f;
      this.aim = tg?.quarry(f, p, this.playerActive()) ?? null;
      f.update(sdt, this.api);
      if (f.arts && f.rages) f.arts.conduct(f, sdt, this.api, f.brawls);
      this.aim = null;
      this.actor = null;
      const hit = f.attackBox(this.combat.hurtBox());
      if (hit && overlap(hit, this.combat.hurtBox())) this.combat.hurtPlayer(this.harm(f), f.x);
    }
    // The tree's keywords (T-076): Burn ticks, the dash's blade, burning ground, motes and Edge, before kills are paid.
    this.treeFx.update(sdt, this.foes, this.api, this.cam.x - 40, this.cam.x + this.r.w + 40, this.combat.hurtBox());
    // Kill XP (T-075): one scan after every way a foe can die this frame (blade, skills, bolts, hazards), each foe
    // paid once. The table is keyed by the foe's kind, so this never reads Aurelheim's data.
    for (const f of this.foes) {
      if (!f.dead || this.rewarded.has(f)) continue;
      this.rewarded.add(f);
      if (f instanceof Wretch && f.warden && isDelve(this.area.id)) this.wardenFell(this.area.id, f);
      if (f instanceof Keeper && isVigil(this.area.id)) this.breakSeal(this.area.id, f);
      // In the Colosseum they are only shades of themselves: no door opens for them there (T-146).
      if (this.area.id === 'colosseum') {
        // Experience for the first time only: the ring is no place to grind.
        if (this.boutNew) this.grantXp({ kind: 'kill', foe: f.kind, area: this.area.id });
        continue;
      }
      if (f.kind === 'maera' || f.kind === 'sorenna') this.bossFell(f.kind);
      if (this.area.id === 'wilds' && f.isBoss) this.findArmorAt('boss');
      this.grantXp({ kind: 'kill', foe: f.kind, area: this.area.id });
    }
    if (this.foes.some((f) => f.gone)) this.foes = this.foes.filter((f) => !f.gone);
    this.frameHorror();
    this.frameWarden();
    this.ordeals.update(sdt);
    this.bossArena.blockByBoss();
    this.bossArena.updateShocks(sdt);
    this.finds.update(sdt);
    this.loot.updatePickups(sdt);
    this.pc.ageGhosts(sdt);

    // Animation. Stunned is read again here, after this frame's hits, so the hit frame already shows the hurt pose
    // (TD-022); movement above still uses the value from the start of the frame.
    const fallenInCourt = Boolean(this.defeatSeq && this.defeatSeq.stage !== 'overwhelm');
    const deathT = this.combat.dying ? this.combat.dying.t : this.defeatSeq ? this.defeatSeq.t + (this.defeatSeq.stage === 'fall' ? 0 : 1) : 1;
    const hurtNow = this.combat.hurtT > 0 || this.combat.shoveT > 0;
    this.pc.updateAnimation(sdt, hurtNow, Boolean(this.combat.dying) || fallenInCourt, deathT, this.sitting || this.resting > 0 || this.awakeningT > 0.35);

    for (const e of this.ents) if (e.opened && e.openT < 1) e.openT += sdt * 5;

    // Mouse aiming must not pan the camera and move the player under the cursor.
    const ahead = aim ? move : this.pc.facing;
    if (ahead) this.look += (ahead * 24 - this.look) * Math.min(1, dt * 3);
    const fall = this.gallery.fall;
    const focus = fall && !this.reduced && this.gallery.age < fall.impact + .85;
    const centre = p.x + p.w / 2;
    const target = this.gallery.entrance ? this.entranceCamera() :
      focus ? Math.max(fall.x - this.r.w + 84, Math.min(fall.x - 84, (centre + fall.x - this.r.w) / 2)) :
      centre - this.r.w / 2 + this.look;
    const bounded = this.clampCam(target);
    this.camFollows = !focus && !this.gallery.entrance && bounded === target;
    this.cam.x += (bounded - this.cam.x) * Math.min(1, dt * 7);
    this.cam.y = this.frameCamY(false, dt);
    if (this.area.outdoor) this.ui.setMinimapPlayer((p.x + p.w / 2) / T);

    const combatArea = this.area.id === 'vesper' || this.area.id === 'stjernheim' || this.area.id === 'wilds' || this.area.theme === 'crypt' || this.area.theme === 'aurelheim';
    this.hud.update({
      visible: combatArea || this.save.character.souls > 0 || this.save.character.relics.length > 0,
      hearts: combatArea,
      hp: this.combat.hp,
      maxHp: this.maxHp,
      ward: this.combat.ward,
      souls: this.save.character.souls,
      relics: this.save.character.relics,
      // The abilities show everywhere (T-141), in the bar along the bottom.
      skill: this.skillHud(0),
      skill2: this.skillHud(1),
      skill2Key: this.slotKey(1),
      xp: this.xpHud(),
    });
    this.ui.setSkill(actionInfo(this.skillId).short, this.pc.skillCd <= 0);
    const two = this.skill2Id;
    this.ui.setSkill2(two ? actionInfo(two).short : null, this.pc.skillCd2 <= 0);

    this.emitAmbient(sdt);
    this.fx.update(sdt, this.time);
    inp.endFrame();
  }

  /** A region's title card seen (T-075): its XP is paid the first time per save, keyed by area and title. */
  private regionSeen(title: string | undefined): void {
    if (title) this.grantXp({ kind: 'discovery', what: 'region', key: `${this.area.id}:${title}` });
  }

  /**
   * A slot's HUD chip (T-048; slot 2 from T-077): its skill's name, its key on the device used last (R / LB, Q / RB),
   * and how much cooldown is left. Null for an empty slot 2.
   */
  private skillHud(slot: 0 | 1): { id: ActionId; name: string; key: string; left: number } | null {
    const id = slot === 0 ? this.skillId : this.skill2Id;
    if (!id) return null;
    return { id, name: actionInfo(id).name, key: this.slotKey(slot), left: (slot === 0 ? this.pc.skillCd : this.pc.skillCd2) / this.pc.cooldownOf(id) };
  }

  /** A slot's key on the device used last; none on touch, which has buttons of its own. */
  private slotKey(slot: 0 | 1): string {
    const d = this.promptDevice;
    return d === 'touch' ? '' : d === 'gamepad' ? (slot === 0 ? 'LB' : 'RB') : primaryKey(slot === 0 ? 'skill' : 'skill2');
  }

  private clampCam(x: number): number {
    let min = 0;
    let max = this.area.cols * T - this.r.w;
    const a = this.area.arena;
    if (a && (this.bossArena.arena === 'fight' || this.bossArena.arena === 'intro' || Boolean(this.defeatSeq))) {
      // Frame the whole chamber during the fight when it fits.
      const l = a.gates[0] * T - 8;
      const r = (a.gates[1] + 1) * T + 8;
      if (r - l <= this.r.w) {
        // Centred on the chamber, but never past the area's ends where the area is wider than the view (BUG-040).
        let c = Math.round((l + r) / 2 - this.r.w / 2);
        if (max >= 0) c = Math.max(0, Math.min(max, c));
        min = max = c;
      }
      else {
        min = Math.max(min, l);
        max = Math.min(max, r - this.r.w);
      }
    }
    return max <= min ? (max <= 0 && !a ? Math.round(max / 2) : min) : Math.max(min, Math.min(max, x));
  }

  private burst(x: number, y: number, n: number, colors: readonly string[], speed: number, kind: 0 | 1 | 3 | 4 = 3, life = 0.5): void {
    const count = this.reduced ? Math.ceil(n / 2) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      this.fx.emit(x, y, Math.cos(a) * s, Math.sin(a) * s - (kind === 3 ? 0 : speed * 0.4), life * (0.6 + Math.random() * 0.6), colors[i % colors.length], 1, kind);
    }
  }

  private emitAmbient(dt: number): void {
    const rate = this.reduced ? 0.3 : 1;
    const view0 = this.cam.x - 40;
    const view1 = this.cam.x + this.r.w + 40;
    for (const e of this.ents) {
      if (e.x < view0 || e.x > view1) continue;
      if (e.kind === 'bonfire' && Math.random() < dt * 14 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 12, e.y - 14, (Math.random() - 0.5) * 12, -26 - Math.random() * 30, 1.6 + Math.random(), Math.random() > 0.4 ? '#f6b462' : '#e88b42', 1, 0);
      else if ((e.kind === 'torch' || e.kind === 'lamp') && Math.random() < dt * 1.6 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 3, e.y - (e.kind === 'lamp' ? 44 : 16), (Math.random() - 0.5) * 6, -14 - Math.random() * 10, 1, '#f6b462', 1, 0);
      else if (e.kind === 'npc' && e.sprite === 'npc.smith' && Math.random() < dt * 3 * rate)
        this.fx.emit(e.x + 14, e.y - 6, (Math.random() - 0.3) * 50, -40 - Math.random() * 40, 0.5, '#fde3a0', 1, 1);
      else if (e.kind === 'wisp' && Math.random() < dt * 4 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 8, e.y - 6, (Math.random() - 0.5) * 8, -10, 1, '#b39cd0', 1, 0);
      else if (e.kind === 'shrine' && e.lit && Math.random() < dt * 6 * rate)
        this.fx.emit(e.x + 6 + (Math.random() - 0.5) * 4, e.y - 26, (Math.random() - 0.5) * 8, -18 - Math.random() * 16, 1.2, '#f6b462', 1, 0);
      else if (e.sprite === 'prop.mushroom' && Math.random() < dt * 0.8 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 10, e.y - 8, (Math.random() - 0.5) * 4, -6, 2.4, '#b39cd0', 1, 2);
      else if (e.kind === 'portal' && Math.random() < dt * 11 * rate)
        this.fx.emit(
          e.x + (Math.random() - 0.5) * 22,
          e.y - 4 - Math.random() * 34 * this.portalAppearT,
          (Math.random() - 0.5) * 10,
          -14 - Math.random() * 18,
          1.4 + Math.random() * 0.8,
          Math.random() > 0.4 ? '#F5DDA0' : '#FFFDF6',
          1,
          0,
        );
      else if (e.sprite === 'au.cherry' && Math.random() < dt * 1.8 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 38, e.y - 46 - Math.random() * 14, 9 + Math.random() * 10, 10 + Math.random() * 8, 2.8, Math.random() > 0.5 ? '#F6BED1' : '#FDE4EC', 1, 2);
      else if (e.sprite === 'au.oak' && Math.random() < dt * 1.1 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 34, e.y - 46 - Math.random() * 12, 8 + Math.random() * 8, 12 + Math.random() * 8, 2.5, Math.random() > 0.5 ? '#96BA5F' : '#739A4F', 1, 2);
      else if (e.sprite === 'au.fountain' && Math.random() < dt * 5 * rate)
        this.fx.emit(e.x + (Math.random() - 0.5) * 16, e.y - 22 - Math.random() * 12, (Math.random() - 0.5) * 14, -14 - Math.random() * 10, 0.7, '#ECF8FB', 1, 1);
    }
    // Dust sifting from the hollow wall gives it away to the patient eye.
    this.grid.emitHollowWallDust(dt, rate);
    if (this.area.theme === 'aurelheim') {
      // Sunlit golden pollen drifting lazily in the warm breeze
      if (Math.random() < dt * 2.8 * rate) {
        this.fx.emit(this.cam.x + Math.random() * this.r.w, this.cam.y + this.r.h * (0.2 + Math.random() * 0.55), 5, 2, 4.5 + Math.random() * 3, Math.random() > 0.3 ? '#F5DDA0' : '#FFFDF6', 1, 2);
      }
    } else if (this.area.id === 'stjernheim') {
      // Star dust, hanging in air that has not moved for a long time.
      if (Math.random() < dt * 3.5 * rate)
        this.fx.emit(this.cam.x + Math.random() * this.r.w, this.cam.y + Math.random() * this.r.h * 0.8, 2, 3, 4 + Math.random() * 3, Math.random() > 0.4 ? '#ffd27a' : '#6fe3ff', 1, 2);
    } else if (this.area.biomes?.[Math.floor((this.cam.x + this.r.w / 2) / T)] === 's') {
      // Frostfell (T-069): snow drifting down across the whole view, slow and a little sideways.
      if (Math.random() < dt * 9 * rate)
        this.fx.emit(this.cam.x + Math.random() * (this.r.w + 60) - 30, this.cam.y - 4, -6 - Math.random() * 6, 14 + Math.random() * 12, 7 + Math.random() * 3, Math.random() > 0.35 ? '#d8e1ef' : '#aab8d0', 1, 2);
    } else if (this.area.outdoor && Math.random() < dt * 1.5 * rate) {
      this.fx.emit(this.cam.x + Math.random() * this.r.w, this.cam.y + this.r.h * (0.45 + Math.random() * 0.35), 0, 0, 5 + Math.random() * 4, '#e3c891', 1, 2);
    }
    if (this.area.theme === 'crypt' && Math.random() < dt * 2 * rate)
      this.fx.emit(this.cam.x + Math.random() * this.r.w, this.cam.y + this.r.h * (0.2 + Math.random() * 0.6), 0, 0, 6, '#8f8676', 1, 2);
  }

  // ── Rendering ────────────────────────────────────────────────────────
  private render(alpha = 1): void {
    this.named.length = 0;
    this.view.render(alpha);
    this.r.drawSkirt();
    this.names.show(this.named, 1 - this.fade.a);
  }
}

export type { Sfx };
