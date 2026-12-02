// Garden Keeper — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

// The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate.
export const STEP = 1 / 60;

// One in-game day lasts this many real seconds; a season lasts SEASON_DAYS days.
export const DAY_SECONDS = 45;
export const SEASON_DAYS = 7;

// Garden grid: 5 columns x 4 rows of beds, placed in the garden area right of the sidebar.
export const GRID = { cols: 5, rows: 4, x: 296, y: 96, bedW: 178, bedH: 124, gapX: 14, gapY: 10 };

// Sidebar (left) and top bar geometry.
export const SIDEBAR = { x: 0, y: 64, w: 280, h: 656 };
export const TOPBAR = { h: 64 };

/** The six crops: growth time is the base seconds from seed to ripe at 1.0x speed. */
export const CROPS = {
  tomato: {
    id: 'tomato', name: 'Tomat', short: 'TOMAT', seedCost: 3, sellCoins: 12, points: 15,
    growSeconds: 24, colour: '#e23b2e', leaf: '#3f9e4d', desc: 'Tumbuh cepat • 24 dtk',
  },
  carrot: {
    id: 'carrot', name: 'Wortel', short: 'WORTEL', seedCost: 2, sellCoins: 8, points: 10,
    growSeconds: 18, colour: '#f07d1a', leaf: '#57a83c', desc: 'Paling cepat • 18 dtk',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Labu', short: 'LABU', seedCost: 6, sellCoins: 25, points: 30,
    growSeconds: 36, colour: '#f59a1b', leaf: '#2f8f3a', desc: 'Nilai besar • 36 dtk',
  },
  corn: {
    id: 'corn', name: 'Jagung', short: 'JAGUNG', seedCost: 4, sellCoins: 16, points: 20,
    growSeconds: 30, colour: '#ffd23e', leaf: '#4da33a', desc: 'Tinggi • 30 dtk',
  },
  strawberry: {
    id: 'strawberry', name: 'Stroberi', short: 'STROBERI', seedCost: 4, sellCoins: 14, points: 18,
    growSeconds: 20, colour: '#ff4d6d', leaf: '#3f9e4d', desc: 'Manis • 20 dtk',
  },
  eggplant: {
    id: 'eggplant', name: 'Terong', short: 'TERONG', seedCost: 5, sellCoins: 20, points: 25,
    growSeconds: 32, colour: '#7b2fbe', leaf: '#2f8f3a', desc: 'Ungu besar • 32 dtk',
  },
  sunflower: {
    id: 'sunflower', name: 'Bunga Matahari', short: 'MATAHARI', seedCost: 3, sellCoins: 13, points: 16,
    growSeconds: 22, colour: '#ffd23e', leaf: '#2f8f3a', desc: 'Tinggi cerah • 22 dtk',
  },
  chili: {
    id: 'chili', name: 'Cabai', short: 'CABAI', seedCost: 4, sellCoins: 17, points: 22,
    growSeconds: 28, colour: '#d92626', leaf: '#3f9e4d', desc: 'Pedas • 28 dtk',
  },
};
export const CROP_ORDER = ['tomato', 'carrot', 'pumpkin', 'corn', 'strawberry', 'eggplant', 'sunflower', 'chili'];

/** Level needed before a crop's seeds can be bought or planted. */
export const CROP_UNLOCK = { tomato: 1, carrot: 1, pumpkin: 1, corn: 1, strawberry: 2, eggplant: 2, sunflower: 3, chili: 3 };

/** Growth stages: progress 0..1 maps to stage index by these thresholds. */
export const STAGES = [
  { id: 'seed', label: 'Benih', at: 0.0 },
  { id: 'sprout', label: 'Kecambah', at: 0.18 },
  { id: 'growing', label: 'Tumbuh', at: 0.45 },
  { id: 'mature', label: 'Dewasa', at: 0.72 },
  { id: 'ripe', label: 'Siap panen', at: 1.0 },
];

/** Seasons in order; growthMul scales how fast crops grow that season. */
export const SEASONS = [
  { id: 'spring', name: 'Musim Semi', short: 'SEMI', growthMul: 1.0, sky: '#a8e0f0', grass: '#7ec850', icon: '🌸' },
  { id: 'summer', name: 'Musim Panas', short: 'PANAS', growthMul: 1.4, sky: '#5fb8f0', grass: '#5fb53e', icon: '☀️' },
  { id: 'autumn', name: 'Musim Gugur', short: 'GUGUR', growthMul: 0.8, sky: '#f2b56b', grass: '#c9a13b', icon: '🍂' },
  { id: 'winter', name: 'Musim Dingin', short: 'DINGIN', growthMul: 0.45, sky: '#b9c9dd', grass: '#a8b8a0', icon: '❄️' },
];

/** Tools the gardener can hold. Seeds plant, water speeds growth, harvest collects
 *  ripe crops, weed pulls weeds, fertilizer doubles growth for a day, sprinkler
 *  waters a whole row at once, scarecrow keeps birds away, compost is free
 *  fertilizer made from pulled weeds and bird-eaten crops. */
export const TOOLS = {
  seedTomato: { id: 'seedTomato', kind: 'seed', crop: 'tomato', label: 'Benih Tomat' },
  seedCarrot: { id: 'seedCarrot', kind: 'seed', crop: 'carrot', label: 'Benih Wortel' },
  seedPumpkin: { id: 'seedPumpkin', kind: 'seed', crop: 'pumpkin', label: 'Benih Labu' },
  seedCorn: { id: 'seedCorn', kind: 'seed', crop: 'corn', label: 'Benih Jagung' },
  seedStrawberry: { id: 'seedStrawberry', kind: 'seed', crop: 'strawberry', label: 'Benih Stroberi' },
  seedEggplant: { id: 'seedEggplant', kind: 'seed', crop: 'eggplant', label: 'Benih Terong' },
  seedSunflower: { id: 'seedSunflower', kind: 'seed', crop: 'sunflower', label: 'Benih Bunga Matahari' },
  seedChili: { id: 'seedChili', kind: 'seed', crop: 'chili', label: 'Benih Cabai' },
  water: { id: 'water', kind: 'water', label: 'Siram Air' },
  harvest: { id: 'harvest', kind: 'harvest', label: 'Panen' },
  weed: { id: 'weed', kind: 'weed', label: 'Cabut Gulma' },
  fertilizer: { id: 'fertilizer', kind: 'fertilizer', label: 'Pupuk' },
  sprinkler: { id: 'sprinkler', kind: 'sprinkler', label: 'Sprinkler' },
  scarecrow: { id: 'scarecrow', kind: 'scarecrow', label: 'Orangan Sawah' },
  compost: { id: 'compost', kind: 'compost', label: 'Kompos' },
  greenhouse: { id: 'greenhouse', kind: 'greenhouse', label: 'Rumah Kaca' },
  goldenCan: { id: 'goldenCan', kind: 'goldenCan', label: 'Kendi Emas' },
};

export const ECONOMY = {
  startCoins: 20,
  startSeeds: 4,
  startFertilizer: 2,
  startSprinklers: 0,
  startScarecrows: 0,
  /** Points milestones: reaching one grants bonus seeds and a toast. */
  milestones: [100, 300, 600, 1000],
  milestoneBonusSeeds: 2,
};

/** Scarecrow: bought in the sidebar, placed on an empty bed; birds will not
 *  eat from that bed or the beds directly left and right of it in the row. */
export const SCARECROW = { cost: 40 };

/** Compost: earned from pulled weeds (+1) and bird-eaten crops (+1); applying it
 *  to a planted bed doubles growth for one full day, just like bought fertilizer. */
export const COMPOST = { durationSeconds: DAY_SECONDS };

/** Daily market: every new day each crop's sell price moves by up to ±30% from
 *  its base price, in 5% steps. Harvests are stored, then sold at today's price. */
export const MARKET = { swing: 0.30, step: 0.05 };

/** Day/night cycle inside one in-game day: day until dayEnd of the day,
 *  dusk until duskEnd, then night. Crops grow at nightMul overnight. */
export const NIGHT = { dayEnd: 0.55, duskEnd: 0.75, nightMul: 0.5 };

/** Birds: while ripe crops exist, a bird may arrive, perch on a ripe bed for a
 *  while, then eat one crop (it becomes compost). Click the bird to shoo it. */
export const BIRDS = { spawnChancePerSec: 0.08, perchSeconds: 2.5, flySpeed: 150, shooPoints: 2, maxBirds: 2 };

/** Experience: actions pay XP; every 100 XP is a level. Levels unlock crops
 *  (Lv 2 strawberry + eggplant, Lv 3 sunflower + chili) and halve the
 *  sprinkler price at Lv 5. */
export const XP = {
  perLevel: 100,
  values: { plant: 5, water: 3, harvest: 10, weed: 4, quest: 20, shoo: 2, golden: 10, sell: 2 },
  unlocks: { strawberry: 2, eggplant: 2, sunflower: 3, chili: 3 },
  sprinklerDiscountLevel: 5,
};

/** Weeds: chance per bed each new day; a weedy bed grows at growMul until pulled. */
export const WEEDS = { chancePerDay: 0.10, growMul: 0.5, weedPoints: 2 };

/** Fertilizer: bought in the sidebar, doubles a bed's growth for one full day. */
export const FERTILIZER = { cost: 15, growMul: 2, durationSeconds: DAY_SECONDS };

/** Sprinkler: bought in the sidebar, waters one whole row (5 beds) in one click. */
export const SPRINKLER = { cost: 50 };

/** Golden crops: a small chance a planted crop turns golden; its harvest pays valueMul. */
export const GOLDEN = { chance: 0.05, valueMul: 5 };

/** Daily quests: one random quest per day; finishing it pays the coin reward. */
export const QUESTS = { reward: 30 };

export const WATER = {
  /** Moisture a bed gets when watered, and how fast it dries per second. */
  full: 100, dryRate: 2.2, moistThreshold: 30,
  /** Growth multiplier while the bed is moist vs dry. */
  moistMul: 1.0, dryMul: 0.35,
};

/** Rain: how long a rainy day rains; the forecast (WEATHER) decides which days rain. */
export const RAIN = { duration: 8 };

/** Achievements: each unlocks once, pays a coin bonus, and shows a toast.
 *  `short` is the compact name shown in the sidebar badge panel. */
export const ACHIEVEMENTS = [
  { id: 'firstHarvest', icon: '🧺', name: 'Panen Pertama', short: 'Panen 1', desc: 'Panen 1 tanaman' },
  { id: 'harvest100', icon: '💯', name: 'Panen 100', short: 'Panen 100', desc: 'Panen 100 tanaman' },
  { id: 'firstGolden', icon: '✨', name: 'Tanaman Emas Pertama', short: 'Emas 1', desc: 'Panen 1 tanaman emas' },
  { id: 'firstScarecrow', icon: '🧍', name: 'Scarecrow Pertama', short: 'Orangan 1', desc: 'Pasang 1 orang-orangan' },
  { id: 'quests5', icon: '🎯', name: 'Misi 5 Selesai', short: 'Misi 5', desc: 'Selesaikan 5 misi harian' },
  { id: 'level5', icon: '⭐', name: 'Level 5', short: 'Level 5', desc: 'Capai level 5' },
];
export const ACHIEVEMENT_BONUS = 20;

/** Greenhouse: bought in the sidebar, placed on an empty bed; that bed grows
 *  2x all the time, ignoring the season and the night slowdown. A crop can
 *  still be planted inside it (the structure stays after harvest). */
export const GREENHOUSE = { cost: 100, growMul: 2 };

/** Golden watering can: bought ONCE in the sidebar; waters the clicked bed
 *  plus its left and right neighbours in the same row, every time. */
export const GOLDEN_CAN = { cost: 80 };

/** Bees: up to 3 wander the garden and land on flowering crops (strawberry,
 *  sunflower); a bed with a landed bee grows 1.5x while the bee is there. */
export const BEES = {
  maxBees: 3, spawnChancePerSec: 0.15, flySpeed: 90, landSeconds: 4, boostMul: 1.5,
  flowers: ['strawberry', 'sunflower'],
};

/** Weather forecast: tomorrow's weather is rolled each morning (sunny 60%,
 *  rain 30%, storm 10%). Rain waters every bed; a storm destroys 1 random
 *  planted crop. The forecast is shown in the season calendar. */
export const WEATHER = {
  sunny: { icon: '☀️', label: 'Cerah' },
  rain: { icon: '🌧️', label: 'Hujan' },
  storm: { icon: '⛈️', label: 'Badai!' },
};
export const WEATHER_CHANCES = { sunny: 0.6, rain: 0.3, storm: 0.1 };

export const GARDENER = { radius: 20, speed: 260, walkBob: 0.12 };

export const PALETTE = {
  soilDry: '#8a5a33', soilMoist: '#5d3a1e', soilEdge: '#6e4525',
  grass: '#79c14f', grassDark: '#5da83c', fence: '#a9804f', fenceDark: '#8a6a3e',
  path: '#d9c49a', panel: '#fff8e7', panelEdge: '#d8c49a',
  ink: '#2e2a1e', muted: '#7a6a4f', accent: '#2f8f3a', gold: '#e8a91c',
  water: '#4db2e8', sky: '#bfe6f2', cloud: '#ffffff',
  text: '#2e2a1e', textLight: '#fff8e7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'garden-keeper.best';
