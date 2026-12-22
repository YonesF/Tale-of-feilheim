import { deepFreeze } from './freeze.ts';

const ranks = [
  [0, 'Unknown Prisoner'], [1, 'Sand Initiate'], [3, 'Pit Fighter'],
  [5, 'Free Gladiator'], [8, 'Bone Knight'], [10, 'Arena Veteran'],
  [13, 'Drowned Vanguard'], [15, 'Ring Master'], [18, 'Crown Challenger'],
  [20, 'High Champion'], [23, 'Scourge of the Pit'], [25, 'Legendary Champion'],
] as const;
export const RANKS = Object.freeze(ranks.map(([wins,name]) => Object.freeze({wins,name})));

export const TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const;

// In order: victory, three wins, five wins, untouched, both jewels, one heart, all classes.
type Names = Record<string, readonly [string,string,string,string,string,string,string]>;
const epithets = {
  'ghoul-warden': ['Cellar Rat','Grave Digger','Keeper of the Keys','Beyond the Claws','Winter Hoarder','Last Ration','Warden of the Starved'],
  hart: ['The Hunter','Antler Bearer','Master of the Herd','Silent Hooves','Crowned in Velvet','The Hunted','Lord of the Wild Hunt'],
  'stalker-warden': ['Backwatch','Knife Catcher','Cutthroat','Eyes Behind','Silver Scabbard','A Hair’s Breadth','Shadow of the Knife'],
  'lantern-warden': ['Wick Trimmer','Keeper of Oil','The Tenth Flame','Wisp Walker','Light Collector','Fading Wick','Sovereign of Vigil'],
  moorking: ['Peat Walker','Bog Knight','Heir to the Moor','Mist Veil','Wreath of Lights','The Sinking','King Under the Mire'],
  'flayer-warden': ['The Pardoned','Axe Grinder','The Executioner','Neck Untouched','Gilded Axe','Last Reprieve','Judge of the Condemned'],
  rime: ['Snowbound','Ice Carver','Winter’s End','Untouched by Frost','Crystal Veil','Final Thaw','Widow of Winter'],
  guardian: ['The Remembered','Crypt Watch','Oath Keeper','The Perfect Parry','Vault Keeper','The Last Watch','Guardian Eternal'],
  colossus: ['Bone Picker','Rib Breaker','Giant Slayer','Between the Ribs','Ivory Broker','One Bone Left','Titan of the Ossuary'],
  maw: ['Briar Cutter','Thorn Warden','Gardener of Teeth','Without a Scratch','Rose of the Pit','In the Jaws','Bloom of Ruin'],
  wyrm: ['Ash Walker','Scale Collector','Wyrm Bane','Smoke Dancer','Hoard Keeper','The Last Coal','Dragon of the Deep'],
  maera: ['Bell Ringer','Choir Keeper','The Final Note','Silent Refrain','Pearl of the Choir','One Last Verse','Cantor of the Abyss'],
  seraph: ['Sun Seeker','Wing Clipper','The Eclipse','Beyond Sight','Halo Bearer','Dying Light','Night Without End'],
  bride: ['Wedding Guest','Vow Breaker','Keeper of the Veil','The Unwed','Dowry Keeper','Last Breath','Beloved of the Deep'],
  gallows: ['Rope Cutter','Knot Binder','The Hangman','Loose Noose','Golden Scaffold','By a Thread','Monarch of the Gallows'],
  sorenna: ['Sky Watcher','Moon Chaser','Star Reaver','Between the Stars','Keeper of Twilight','Waning Crescent','Heir of the Firmament'],
  choir: ['Glass Cutter','Shard Singer','Hymn Breaker','Unshattered','Prism Keeper','The Last Shard','Maestro of Silence'],
  marrow: ['Orchard Hand','Root Cleaver','The Pale Harvest','Thornless','Fruit of Bone','Bitter Seed','Queen of the Orchard'],
  god: ['The Heretic','Idol Breaker','Faith Eater','Unseen by Heaven','Sacred Tribute','A Final Prayer','Devourer of Gods'],
  cricket: ['Chitin Cutter','The Hush','Song Slayer','Soft Step','Amber Collector','The Last Chirp','Silence of the Swarm'],
  spider: ['Web Cutter','Silk Weaver','Fang Breaker','The Unsnared','Jewelled Spinner','Silken Lifeline','Master of Eight Eyes'],
  maggot: ['Rot Walker','Grave Preacher','Vermin Purger','The Unspoiled','Reliquary Robber','Fading Faith','Saint of Decay'],
  fly: ['Swarm Chaser','Wing Hunter','Lord of Pestilence','Untainted','Carrion Prince','Plague Survivor','Herald of the Black Cloud'],
  centipede: ['Leg Breaker','Carapace Knight','The Thousand Cuts','Needle Dancer','Chitin Crown','A Single Step','Tyrant of a Thousand Feet'],
  aldric: ['Kingslayer','Crown Breaker','End of the Dynasty','Never Knelt','Royal Treasury','A Kingdom for a Heart','The True Sovereign'],
} satisfies Names;
deepFreeze(epithets);
export const EPITHETS: Readonly<Names> = epithets;

export const RING_TITLES = deepFreeze([
  ['Beyond the Gate','Master of the Outer Ring','Ghost of the Moor','Darling of the Stands'],
  ['The Bone Collector','Lord of the Catacombs','The Ivory Phantom','Ovation of Bones'],
  ['The Resurfaced','Ruler of the Undertow','Dry as Dust','Voice of the Drowned'],
  ['The Usurper','Bearer of Five Crowns','The Veiled Monarch','Royal Acclaim'],
  ['Out of the Pit','The Deepest Throne','Untouchable Below','Idol of the Pit'],
] as const);

export const CLASS_TITLES = deepFreeze({
  blade: ['Steel Squire','Knight of Ash','Oathblade','Royal Duelist','Sword of Feilheim'],
  wind: ['Gust Runner','Gale Rider','Voice of Thunder','Eye of the Storm','Tempest Incarnate'],
  ember: ['Spark Keeper','Hearth Witch','Blazing Heart','Cinder Crown','The Everlasting Flame'],
  bulwark: ['Shield Bearer','Iron Sentinel','The Bastion','The Last Rampart','Wall of Eternity'],
});
