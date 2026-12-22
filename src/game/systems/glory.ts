import { BOUTS, RINGS } from '../data/colosseum.ts';
import { HERO_CLASSES, type ClassId } from '../data/looks.ts';
import { CLASS_TITLES, EPITHETS, RANKS, RING_TITLES, TIERS } from '../data/glory.ts';
import { honours } from './honours.ts';

type Flags = Record<string, boolean>;
const worn = 'glory.worn.';
export interface Title {
  id: string;
  name: string;
  tier: number;
  goal: string;
  count: number;
  target: number;
  earned: boolean;
}

/** Only called at the gong, on the roll and at bout boundaries. */
export function roll(flags: Readonly<Flags>) {
  const titles: Title[] = [];
  function add(id: string, name: string, tier: number, goal: string, value: number | boolean, target = 1) {
    const count = Math.min(Number(value), target);
    titles.push({ id, name, tier, goal, count, target, earned: count === target });
  }
  const records = BOUTS.map(({ kind, name, ring }, i) => {
    const h = honours(flags, i);
    const classes = HERO_CLASSES.filter(c => flags['glory.' + c.id + '.' + kind]).map(c => c.id);
    const clean = !!flags['glory.clean.' + kind];
    const loved = !!flags['glory.loved.' + kind] || h.ruby || h.azure;
    const brink = !!flags['glory.brink.' + kind];
    const jewels = Number(h.ruby) + Number(h.azure);
    const names = EPITHETS[kind]!;
    add('win.' + kind, names[0], 0, 'Defeat ' + name, h.wins);
    add('three.' + kind, names[1], 1, 'Defeat ' + name + ' 3 times', h.wins, 3);
    add('five.' + kind, names[2], 2, 'Defeat ' + name + ' 5 times', h.wins, 5);
    add('clean.' + kind, names[3], 3, name + ' · Win without a hit', clean);
    add('gifts.' + kind, names[4], 2, name + ' · Bank both crowd gifts', jewels, 2);
    add('brink.' + kind, names[5], 2, name + ' · Win on one heart', brink);
    const missing = HERO_CLASSES.filter(c => !classes.includes(c.id)).map(c => c.name);
    const task = classes.length && missing.length ? 'Win as ' + missing.join(', ') : 'Win as each class';
    add('classes.' + kind, names[6], 3, name + ' · ' + task, classes.length, HERO_CLASSES.length);
    return { ...h, classes, ring, clean, loved, brink, jewels };
  });
  const total = records.length;
  const defeated = records.filter(r => r.wins).length;
  const clean = records.filter(r => r.clean).length;
  const loved = records.filter(r => r.loved).length;
  const brink = records.filter(r => r.brink).length;
  const jewels = records.reduce((n,r) => n + r.jewels, 0);
  RINGS.forEach((ring,i) => {
    const group = records.filter(r => r.ring === i);
    const names = RING_TITLES[i]!;
    add('ring.' + i, names[0], 1, 'Clear ' + ring.name, group.filter(r => r.wins).length, group.length);
    add('repeat.' + i, names[1], 2, ring.name + ' · Beat each boss 3 times', group.filter(r => r.wins >= 3).length, group.length);
    add('ghost.' + i, names[2], 3, ring.name + ' · Each boss without a hit', group.filter(r => r.clean).length, group.length);
    add('ovation.' + i, names[3], 3, ring.name + ' · Win each at full favour', group.filter(r => r.loved).length, group.length);
  });
  for (const c of HERO_CLASSES) {
    const wins = records.filter(r => r.classes.includes(c.id)).length;
    CLASS_TITLES[c.id].forEach((name,i) => {
      const n = [1,5,10,15,total][i]!;
      add(c.id + '.' + i, name, i, (n === 1 ? 'Win a bout' : 'Defeat ' + n + ' different bosses') + ' as ' + c.name, wins, n);
    });
  }
  add('unbroken','The Unbroken',1,'Win a bout without a hit',clean);
  add('favourite',"The Crowd's Favourite",1,'Win a bout at full favour',loved);
  add('mercy','Mercy Denied',1,'Win a bout on one heart',brink);
  add('blood','Blood and Sand',2,'Beat 5 different bosses on one heart',brink,5);
  add('silk','Silk and Steel',2,'Beat 5 different bosses without a hit',clean,5);
  add('tribute','Tribute of the Dead',2,'Bank 10 different crowd gifts',jewels,10);
  add('idol','Idol of the Dead',3,'Beat 15 different bosses at full favour',loved,15);
  add('crown','Sovereign of the Ossuary',4,'Defeat every Colosseum boss',defeated,total);
  add('deathless','Deathless',4,'Clear all five rings in one run without dying',!!flags['glory.deathless']);
  add('ghost','The Untouchable',4,'Beat every boss without a hit',clean,total);
  add('adored','Beloved of the Damned',4,'Beat every boss at full favour',loved,total);
  add('treasure','Keeper of the Two Stars',4,'Bank both gifts from every boss',jewels,total * 2);
  add('heart','The Last Heartbeat',4,'Beat every boss on one heart',brink,total);
  add('master','Master of Four Paths',4,'Beat every boss as every class',records.reduce((n,r) => n + r.classes.length,0),total * HERO_CLASSES.length);
  add('eternal','The Eternal Return',4,'Defeat each boss at least 5 times',records.filter(r => r.wins >= 5).length,total);
  titles.sort((a,b) => b.tier - a.tier || Number(b.earned) - Number(a.earned));
  const earned = titles.filter(t => t.earned);
  const equipped = earned.find(t => flags[worn + t.id]);
  const level = RANKS.filter(r => r.wins <= defeated).length;
  return { titles, earned, equipped, defeated, total, level, rank: RANKS[level-1]!.name, next: RANKS[level] };
}

export function wear(flags: Flags, id: string) {
  if (id && !roll(flags).earned.some(t => t.id === id)) return false;
  for (const key of Object.keys(flags)) if (key.startsWith(worn)) delete flags[key];
  if (id) flags[worn + id] = true;
  return true;
}

/** Personal feats only. The house can revive a fallen partner on a team victory. */
export class Gladiator {
  private previous?: ReturnType<typeof roll>;
  private streak = 0;
  private untouched = true;
  private alive = true;

  begin(flags: Flags, bout: number) {
    this.previous = roll(flags);
    if (!bout || bout !== this.streak) this.streak = 0;
    this.untouched = this.alive = true;
    return this.previous.equipped?.name;
  }

  hit() { this.untouched = false; }
  fall() { this.alive = false; }

  /** Called after the tally is banked but before healing or clearing favour. */
  finish(flags: Flags, bout: number, cls: ClassId, hp: number, full: boolean) {
    const before = this.previous;
    this.previous = undefined;
    if (!before) return;
    if (this.alive && hp > 0) {
      const kind = BOUTS[bout]!.kind;
      flags['glory.' + cls + '.' + kind] = true;
      if (this.untouched) flags['glory.clean.' + kind] = true;
      if (full) flags['glory.loved.' + kind] = true;
      if (hp === 1) flags['glory.brink.' + kind] = true;
      if (bout === this.streak) {
        this.streak++;
        if (this.streak === BOUTS.length) flags['glory.deathless'] = true;
      }
    } else this.streak = 0;
    const now = roll(flags);
    const gained = now.earned.filter(t => !before.earned.some(old => old.id === t.id));
    const best = gained.find(t => t.id === 'crown') ?? gained[0];
    const promotion = now.level > before.level ? now.rank : '';
    return [promotion, best && TIERS[best.tier] + ' · ' + best.name, gained.length > 1 && '+' + (gained.length - 1)].filter(Boolean).join('  ◆  ');
  }
}
