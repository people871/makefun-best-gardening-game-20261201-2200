// Garden Keeper — the world: beds, crops, water, days and seasons, coins and score.
// Pure rules, no drawing: the renderer paints what is here, and the screenshot
// stager plays these same rules forward, so every frame is a real game state.

import {
  ACHIEVEMENTS, ACHIEVEMENT_BONUS, BEES, BIRDS, COMPOST, CROPS, CROP_ORDER, CROP_UNLOCK, DAY_SECONDS, ECONOMY, FERTILIZER, GOLDEN, GOLDEN_CAN, GREENHOUSE, GRID, GARDENER,
  MARKET, NIGHT, QUESTS, RAIN, SCARECROW, SEASONS, SEASON_DAYS, SPRINKLER, STAGES, TOOLS, WATER, WEATHER, WEATHER_CHANCES, WEEDS, XP,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_SEASON = 16;
export const EVENT_MILESTONE = 32;
export const EVENT_RAIN = 64;
export const EVENT_BUY = 128;
export const EVENT_FAIL = 256;
export const EVENT_WEED = 512;
export const EVENT_FERTILIZE = 1024;
export const EVENT_QUEST = 2048;
export const EVENT_SPRINKLE = 4096;
export const EVENT_BIRD = 8192;
export const EVENT_SHOO = 16384;
export const EVENT_SCARECROW = 32768;
export const EVENT_COMPOST = 65536;
export const EVENT_SELL = 131072;
export const EVENT_LEVEL = 262144;
export const EVENT_ACHIEVEMENT = 524288;
export const EVENT_GREENHOUSE = 1048576;
export const EVENT_GOLDEN_CAN = 2097152;

/** Day phase from the clock inside one day: day, dusk, then night. */
export function dayPhaseOf(dayTime) {
  const f = dayTime / DAY_SECONDS;
  if (f < NIGHT.dayEnd) return 'day';
  if (f < NIGHT.duskEnd) return 'dusk';
  return 'night';
}

/** Growth stage index (0..4) of a bed from its progress. */
export function stageOf(bed) {
  if (!bed.crop) return -1;
  let stage = 0;
  for (let i = 0; i < STAGES.length; i += 1) {
    if (bed.progress >= STAGES[i].at) stage = i;
  }
  return stage;
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    dayTime: 0,
    seasonIndex: 0,
    coins: ECONOMY.startCoins,
    score: 0,
    best: 0,
    tool: 'seedTomato',
    seeds: {},
    harvest: {},
    beds: [],
    gardener: {
      x: GRID.x + 90, y: GRID.y + GRID.rows * (GRID.bedH + GRID.gapY) + 40,
      tx: 0, ty: 0, moving: false, face: 1, bob: 0, watering: 0, planting: 0, harvesting: 0,
    },
    rain: { active: false, timer: 0 },
    particles: [],
    toasts: [],
    fertilizer: ECONOMY.startFertilizer,
    sprinklers: ECONOMY.startSprinklers,
    scarecrows: ECONOMY.startScarecrows,
    compost: 0,
    birds: [],
    birdTimer: 0,
    bees: [],
    beeTimer: 0,
    greenhouses: 0,
    goldenCan: false,
    achievements: {},
    weatherToday: 'sunny',
    weatherTomorrow: 'sunny',
    prices: {},
    xp: 0,
    level: 1,
    phase: 'day',
    quest: null,
    stats: { planted: 0, watered: 0, harvested: 0, bought: 0, weeded: 0, fertilized: 0, goldenHarvests: 0, sold: 0, soldCoins: 0, birdsAte: 0, birdsShooed: 0, composted: 0, scarecrowsPlaced: 0, questsDone: 0 },
    milestonesHit: [],
    hint: '',
    hintTimer: 0,
  };
  for (const id of CROP_ORDER) {
    state.seeds[id] = ECONOMY.startSeeds;
    state.harvest[id] = 0;
    state.prices[id] = { price: CROPS[id].sellCoins, prev: CROPS[id].sellCoins };
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const speckles = [];
      for (let i = 0; i < 26; i += 1) {
        speckles.push({ x: random.next(), y: random.next(), r: random.range(1.5, 4), dark: random.chance(0.5) });
      }
      state.beds.push({
        index: row * GRID.cols + col,
        col, row,
        x: GRID.x + col * (GRID.bedW + GRID.gapX),
        y: GRID.y + row * (GRID.bedH + GRID.gapY),
        w: GRID.bedW, h: GRID.bedH,
        crop: null, progress: 0, moisture: random.range(25, 60),
        weed: false, fertilized: 0, composted: 0, golden: false, scarecrow: false,
        greenhouse: false, bee: false,
        sparkled: false, sway: random.range(0, Math.PI * 2),
        speckles,
      });
    }
  }
  state.gardener.tx = state.gardener.x;
  state.gardener.ty = state.gardener.y;
  // Roll the first two days' weather from the seeded random.
  state.weatherToday = rollWeather();
  state.weatherTomorrow = rollWeather();

  /** Tomorrow's weather, weighted: sunny 60%, rain 30%, storm 10%. */
  function rollWeather() {
    const r = random.next();
    if (r < WEATHER_CHANCES.sunny) return 'sunny';
    if (r < WEATHER_CHANCES.sunny + WEATHER_CHANCES.rain) return 'rain';
    return 'storm';
  }

  /** Unlock any newly-earned achievement: +20 coins each, with a toast. */
  function checkAchievements() {
    let events = EVENT_NONE;
    const earned = {
      firstHarvest: state.stats.harvested >= 1,
      harvest100: state.stats.harvested >= 100,
      firstGolden: state.stats.goldenHarvests >= 1,
      firstScarecrow: state.stats.scarecrowsPlaced >= 1,
      quests5: state.stats.questsDone >= 5,
      level5: state.level >= 5,
    };
    for (const a of ACHIEVEMENTS) {
      if (!state.achievements[a.id] && earned[a.id]) {
        state.achievements[a.id] = true;
        state.coins += ACHIEVEMENT_BONUS;
        toast(`🏆 Pencapaian: ${a.name}! +${ACHIEVEMENT_BONUS} koin`, 4);
        events |= EVENT_ACHIEVEMENT;
      }
    }
    return events;
  }

  function toast(text, seconds = 3) {
    state.toasts.push({ text, life: seconds, max: seconds });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function hint(text) {
    state.hint = text;
    state.hintTimer = 2.5;
  }

  /** Daily quests: one random task per day, paying QUESTS.reward coins when done. */
  const QUEST_POOL = [
    { kind: 'harvestCrop', crop: 'tomato', target: 5 },
    { kind: 'harvestCrop', crop: 'carrot', target: 6 },
    { kind: 'harvestCrop', crop: 'pumpkin', target: 3 },
    { kind: 'harvestCrop', crop: 'corn', target: 4 },
    { kind: 'harvestCrop', crop: 'strawberry', target: 4, unlock: 2 },
    { kind: 'harvestCrop', crop: 'eggplant', target: 3, unlock: 2 },
    { kind: 'harvestCrop', crop: 'sunflower', target: 4, unlock: 3 },
    { kind: 'harvestCrop', crop: 'chili', target: 3, unlock: 3 },
    { kind: 'harvestAny', target: 8 },
    { kind: 'water', target: 8 },
    { kind: 'plant', target: 6 },
    { kind: 'weed', target: 3 },
    { kind: 'shoo', target: 1 },
  ];

  function questText(q) {
    if (q.kind === 'harvestCrop') return `Panen ${q.target} ${CROPS[q.crop].name}`;
    if (q.kind === 'harvestAny') return `Panen ${q.target} tanaman apa saja`;
    if (q.kind === 'water') return `Siram ${q.target} bedeng`;
    if (q.kind === 'plant') return `Tanam ${q.target} benih`;
    if (q.kind === 'weed') return `Cabut ${q.target} gulma`;
    if (q.kind === 'shoo') return `Usir ${q.target} burung`;
    return 'Berkebun';
  }

  function rollQuest() {
    // Only quests whose crop is unlocked can appear.
    const pool = QUEST_POOL.filter((q) => state.level >= (q.unlock ?? 1));
    const pick = pool[Math.floor(random.next() * pool.length)];
    state.quest = { ...pick, text: questText(pick), progress: 0, done: false };
  }

  /** Advance the daily quest for one action; returns true when it just completed. */
  /** Bump the daily quest; returns the events it raised (quest done, level, achievement). */
  function bumpQuest(action, cropId) {
    const q = state.quest;
    if (!q || q.done) return EVENT_NONE;
    let hit = false;
    if (q.kind === action) hit = true;
    else if (action === 'harvest' && q.kind === 'harvestAny') hit = true;
    else if (action === 'harvest' && q.kind === 'harvestCrop') hit = q.crop === cropId;
    if (!hit) return EVENT_NONE;
    q.progress += 1;
    if (q.progress >= q.target) {
      q.done = true;
      q.progress = q.target;
      state.coins += QUESTS.reward;
      state.stats.questsDone += 1;
      const xpEvents = addXp(XP.values.quest);
      toast(`🎯 Misi selesai! +${QUESTS.reward} koin, +${XP.values.quest} XP`, 4);
      return EVENT_QUEST | xpEvents;
    }
    return EVENT_NONE;
  }

  function season() {
    return SEASONS[state.seasonIndex];
  }

  /** Today's sell price for a crop (rolled fresh every new day). */
  function priceOf(cropId) {
    return state.prices[cropId].price;
  }

  /** Roll every crop's price: yesterday's price becomes the reference, today's
   *  moves by up to ±MARKET.swing in MARKET.step steps. */
  function rollPrices() {
    for (const id of CROP_ORDER) {
      const base = CROPS[id].sellCoins;
      const steps = Math.round((random.next() * 2 - 1) * (MARKET.swing / MARKET.step));
      const price = Math.max(1, Math.round(base * (1 + steps * MARKET.step)));
      state.prices[id] = { price, prev: state.prices[id].price };
    }
  }

  /** A crop's seeds can only be bought and planted once its level is reached. */
  function isUnlocked(cropId) {
    return state.level >= (CROP_UNLOCK[cropId] ?? 1);
  }

  /** Sprinkler price: half price from level 5 up. */
  function sprinklerCost() {
    return state.level >= XP.sprinklerDiscountLevel ? Math.ceil(SPRINKLER.cost / 2) : SPRINKLER.cost;
  }

  /** Pay XP; returns the events it raised (level-up, achievement). */
  function addXp(n) {
    state.xp += n;
    let events = EVENT_NONE;
    while (state.xp >= state.level * XP.perLevel) {
      state.xp -= state.level * XP.perLevel;
      state.level += 1;
      events |= EVENT_LEVEL;
      const unlocked = CROP_ORDER.filter((id) => (CROP_UNLOCK[id] ?? 1) === state.level);
      toast(`🎉 Naik ke Lv ${state.level}!${unlocked.length ? ` Terbuka: ${unlocked.map((id) => CROPS[id].name).join(', ')}` : ''}`, 4);
      if (state.level === XP.sprinklerDiscountLevel) toast('🚿 Sprinkler sekarang setengah harga!', 4);
    }
    events |= checkAchievements();
    return events;
  }

  /** A bed is protected from birds when it holds a scarecrow, or a scarecrow
   *  stands on the bed directly left or right of it in the same row. */
  function isProtected(bed) {
    if (bed.scarecrow) return true;
    for (const b of state.beds) {
      if (b.row === bed.row && Math.abs(b.col - bed.col) === 1 && b.scarecrow) return true;
    }
    return false;
  }

  /** The bird nearest a point, if one is close enough to click. */
  function birdAt(px, py) {
    for (const bird of state.birds) {
      if (Math.hypot(bird.x - px, bird.y - py) <= 30) return bird;
    }
    return null;
  }

  /** Shoo a bird away before it eats: a few points and a little XP. */
  function shooBird(bird) {
    const i = state.birds.indexOf(bird);
    if (i < 0) return EVENT_NONE;
    state.birds.splice(i, 1);
    state.score += BIRDS.shooPoints;
    state.stats.birdsShooed += 1;
    if (state.score > state.best) state.best = state.score;
    const xpEvents = addXp(XP.values.shoo);
    toast(`🐦 Burung diusir! +${BIRDS.shooPoints} poin`, 2.5);
    return EVENT_SHOO | xpEvents;
  }

  function addParticles(kind, x, y, n, randomLocal) {
    for (let i = 0; i < n; i += 1) {
      if (kind === 'drop') {
        state.particles.push({
          kind, x: x + randomLocal.range(-26, 26), y: y - 46,
          vx: randomLocal.range(-12, 12), vy: randomLocal.range(90, 170),
          life: randomLocal.range(0.35, 0.6), max: 0.6, size: randomLocal.range(2, 4.5),
        });
      } else if (kind === 'sparkle') {
        state.particles.push({
          kind, x: x + randomLocal.range(-30, 30), y: y + randomLocal.range(-34, 6),
          vx: randomLocal.range(-8, 8), vy: randomLocal.range(-26, -8),
          life: randomLocal.range(0.6, 1.1), max: 1.1, size: randomLocal.range(2, 3.5),
        });
      } else if (kind === 'coin') {
        state.particles.push({
          kind, x, y: y - 20,
          vx: randomLocal.range(-30, 30), vy: randomLocal.range(-120, -70),
          life: randomLocal.range(0.6, 0.9), max: 0.9, size: randomLocal.range(3, 5),
        });
      } else if (kind === 'leaf') {
        state.particles.push({
          kind, x: x + randomLocal.range(-24, 24), y: y - 10,
          vx: randomLocal.range(-16, 16), vy: randomLocal.range(14, 34),
          life: randomLocal.range(0.8, 1.4), max: 1.4, size: randomLocal.range(3, 5),
        });
      } else if (kind === 'star') {
        state.particles.push({
          kind, x: x + randomLocal.range(-30, 30), y: y + randomLocal.range(-30, 10),
          vx: randomLocal.range(-10, 10), vy: randomLocal.range(-50, -20),
          life: randomLocal.range(0.7, 1.2), max: 1.2, size: randomLocal.range(3, 6),
        });
      }
    }
    if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
  }

  function bedAt(px, py) {
    for (const bed of state.beds) {
      if (px >= bed.x && px <= bed.x + bed.w && py >= bed.y && py <= bed.y + bed.h) return bed;
    }
    return null;
  }

  function plant(bed, cropId) {
    if (bed.scarecrow) { hint('Bedeng ini ada orang-orangan — cabut dulu dengan alat Cabut'); return EVENT_FAIL; }
    if (!isUnlocked(cropId)) { hint(`🔒 ${CROPS[cropId].name} terbuka di Lv ${CROP_UNLOCK[cropId]}`); return EVENT_FAIL; }
    if (bed.crop) { hint('Bedeng sudah ada tanamannya'); return EVENT_FAIL; }
    if (state.seeds[cropId] <= 0) { hint(`Benih ${CROPS[cropId].name} habis — beli di panel Benih`); return EVENT_FAIL; }
    state.seeds[cropId] -= 1;
    bed.crop = cropId;
    bed.progress = 0;
    bed.sparkled = false;
    bed.golden = random.chance(GOLDEN.chance);
    state.stats.planted += 1;
    state.gardener.planting = 0.5;
    addParticles('leaf', bed.x + bed.w / 2, bed.y + bed.h / 2, 6, random);
    if (bed.golden) {
      addParticles('sparkle', bed.x + bed.w / 2, bed.y + bed.h / 2, 12, random);
      toast(`✨ Tanaman emas! Panennya bernilai ${GOLDEN.valueMul}×`, 3.5);
    }
    const xpEvents = addXp(XP.values.plant);
    const questEvents = bumpQuest('plant');
    return EVENT_PLANT | questEvents | xpEvents;
  }

  function water(bed) {
    if (!bed.crop) { hint('Tidak ada tanaman untuk disiram'); return EVENT_FAIL; }
    if (bed.moisture > 92) { hint('Tanah sudah cukup basah'); return EVENT_FAIL; }
    bed.moisture = WATER.full;
    state.stats.watered += 1;
    state.gardener.watering = 0.7;
    addParticles('drop', bed.x + bed.w / 2, bed.y + bed.h / 2, 16, random);
    const xpEvents = addXp(XP.values.water);
    const questEvents = bumpQuest('water');
    return EVENT_WATER | questEvents | xpEvents;
  }

  function harvest(bed) {
    if (!bed.crop) { hint('Bedeng masih kosong'); return EVENT_FAIL; }
    if (stageOf(bed) < 4) { hint(`${CROPS[bed.crop].name} belum matang — tunggu sampai berbuah`); return EVENT_FAIL; }
    const crop = CROPS[bed.crop];
    const cropId = bed.crop;
    const mult = bed.golden ? GOLDEN.valueMul : 1;
    const wasGolden = bed.golden;
    // A golden crop sells at once for a premium; a normal crop goes into the
    // harvest store and is sold later at today's market price.
    if (bed.golden) {
      state.coins += priceOf(cropId) * mult;
      state.stats.soldCoins += priceOf(cropId) * mult;
    } else {
      state.harvest[cropId] += 1;
    }
    state.score += crop.points * mult;
    state.stats.harvested += 1;
    state.gardener.harvesting = 0.5;
    addParticles('coin', bed.x + bed.w / 2, bed.y + bed.h / 2, bed.golden ? 16 : 8, random);
    addParticles('sparkle', bed.x + bed.w / 2, bed.y + bed.h / 2, 10, random);
    if (bed.golden) {
      state.stats.goldenHarvests += 1;
      addParticles('star', bed.x + bed.w / 2, bed.y + bed.h / 2, 12, random);
      toast(`✨ TANAMAN EMAS! +${priceOf(cropId) * mult} koin, +${crop.points * mult} poin`, 4);
    }
    bed.crop = null;
    bed.progress = 0;
    bed.sparkled = false;
    bed.golden = false;
    if (state.score > state.best) state.best = state.score;
    let events = EVENT_HARVEST;
    events |= addXp(XP.values.harvest + (wasGolden ? XP.values.golden : 0));
    events |= bumpQuest('harvest', cropId);
    for (const mark of ECONOMY.milestones) {
      if (state.score >= mark && !state.milestonesHit.includes(mark)) {
        state.milestonesHit.push(mark);
        for (const id of CROP_ORDER) {
          if (isUnlocked(id)) state.seeds[id] += ECONOMY.milestoneBonusSeeds;
        }
        toast(`🎉 ${mark} poin! Bonus +${ECONOMY.milestoneBonusSeeds} benih tiap jenis`, 4);
        events |= EVENT_MILESTONE;
      }
    }
    return events;
  }

  /** Sell the whole harvest store at today's market prices. */
  function sellAll() {
    let units = 0;
    let total = 0;
    for (const id of CROP_ORDER) {
      units += state.harvest[id];
      total += state.harvest[id] * priceOf(id);
    }
    if (units === 0) { hint('Belum ada hasil panen untuk dijual — panen dulu!'); return EVENT_FAIL; }
    for (const id of CROP_ORDER) state.harvest[id] = 0;
    state.coins += total;
    state.stats.sold += units;
    state.stats.soldCoins += total;
    const xpEvents = addXp(XP.values.sell * units);
    toast(`💰 Jual ${units} panen: +${total} koin`, 3.5);
    return EVENT_SELL | xpEvents;
  }

  /** Pull a weed: the bed grows full speed again, pays a few points, and the
   *  weed becomes one unit of compost. Pulling a scarecrow just removes it. */
  function weed(bed) {
    if (bed.scarecrow) {
      bed.scarecrow = false;
      toast('🧍 Orangan dicabut — bedeng bisa ditanami lagi', 2.5);
      return EVENT_WEED;
    }
    if (!bed.weed) { hint('Tidak ada gulma di bedeng ini'); return EVENT_FAIL; }
    bed.weed = false;
    state.score += WEEDS.weedPoints;
    state.compost += 1;
    state.stats.weeded += 1;
    state.gardener.harvesting = 0.4;
    addParticles('leaf', bed.x + bed.w / 2, bed.y + bed.h / 2, 8, random);
    if (state.score > state.best) state.best = state.score;
    hint('Gulma dicabut — +1 kompos 🌱');
    const xpEvents = addXp(XP.values.weed);
    const questEvents = bumpQuest('weed');
    return EVENT_WEED | questEvents | xpEvents;
  }

  /** Spread fertilizer: the bed grows at FERTILIZER.growMul for one full day. */
  function fertilize(bed) {
    if (!bed.crop) { hint('Pupuk hanya untuk bedeng bertanaman'); return EVENT_FAIL; }
    if (bed.fertilized > 0) { hint('Bedeng ini sudah dipupuk'); return EVENT_FAIL; }
    if (bed.composted > 0) { hint('Bedeng ini sudah dikompos'); return EVENT_FAIL; }
    if (state.fertilizer <= 0) { hint(`Pupuk habis — beli di panel (${FERTILIZER.cost} koin)`); return EVENT_FAIL; }
    state.fertilizer -= 1;
    bed.fertilized = FERTILIZER.durationSeconds;
    state.stats.fertilized += 1;
    addParticles('sparkle', bed.x + bed.w / 2, bed.y + bed.h / 2, 12, random);
    return EVENT_FERTILIZE;
  }

  /** Spread compost: free fertilizer from pulled weeds and bird-eaten crops. */
  function applyCompost(bed) {
    if (!bed.crop) { hint('Kompos hanya untuk bedeng bertanaman'); return EVENT_FAIL; }
    if (bed.composted > 0) { hint('Bedeng ini sudah dikompos'); return EVENT_FAIL; }
    if (bed.fertilized > 0) { hint('Bedeng ini sudah dipupuk'); return EVENT_FAIL; }
    if (state.compost <= 0) { hint('Kompos habis — cabut gulma untuk kompos 🌱'); return EVENT_FAIL; }
    state.compost -= 1;
    bed.composted = COMPOST.durationSeconds;
    state.stats.composted += 1;
    addParticles('leaf', bed.x + bed.w / 2, bed.y + bed.h / 2, 10, random);
    addParticles('sparkle', bed.x + bed.w / 2, bed.y + bed.h / 2, 6, random);
    return EVENT_COMPOST;
  }

  function buyFertilizer() {
    if (state.coins < FERTILIZER.cost) { hint(`Koin kurang — pupuk butuh ${FERTILIZER.cost} koin`); return EVENT_FAIL; }
    state.coins -= FERTILIZER.cost;
    state.fertilizer += 1;
    return EVENT_BUY;
  }

  function buySprinkler() {
    const cost = sprinklerCost();
    if (state.coins < cost) { hint(`Koin kurang — sprinkler butuh ${cost} koin`); return EVENT_FAIL; }
    state.coins -= cost;
    state.sprinklers += 1;
    return EVENT_BUY;
  }

  function buyScarecrow() {
    if (state.coins < SCARECROW.cost) { hint(`Koin kurang — orangan butuh ${SCARECROW.cost} koin`); return EVENT_FAIL; }
    state.coins -= SCARECROW.cost;
    state.scarecrows += 1;
    return EVENT_BUY;
  }

  /** Place a scarecrow on an empty bed: birds keep away from it and its neighbours. */
  function placeScarecrow(bed) {
    if (bed.crop) { hint('Orangan butuh bedeng kosong'); return EVENT_FAIL; }
    if (bed.scarecrow) { hint('Sudah ada orangan di sini'); return EVENT_FAIL; }
    if (bed.greenhouse) { hint('Bedeng ini ada rumah kaca — pilih bedeng lain'); return EVENT_FAIL; }
    if (state.scarecrows <= 0) { hint(`Orangan habis — beli di panel (${SCARECROW.cost} koin)`); return EVENT_FAIL; }
    state.scarecrows -= 1;
    bed.scarecrow = true;
    state.stats.scarecrowsPlaced += 1;
    toast('🧍 Orangan dipasang — burung menjauh dari bedeng ini!', 3.5);
    return EVENT_SCARECROW | checkAchievements();
  }

  function buyGreenhouse() {
    if (state.coins < GREENHOUSE.cost) { hint(`Koin kurang — rumah kaca butuh ${GREENHOUSE.cost} koin`); return EVENT_FAIL; }
    state.coins -= GREENHOUSE.cost;
    state.greenhouses += 1;
    return EVENT_BUY;
  }

  /** Place a greenhouse on an empty bed: that bed grows 2x all the time,
   *  ignoring the season and the night slowdown. A crop can still be
   *  planted inside it afterwards (the structure stays after harvest). */
  function placeGreenhouse(bed) {
    if (bed.crop) { hint('Rumah kaca butuh bedeng kosong — tanam setelah dipasang'); return EVENT_FAIL; }
    if (bed.greenhouse) { hint('Sudah ada rumah kaca di sini'); return EVENT_FAIL; }
    if (bed.scarecrow) { hint('Bedeng ini ada orangan — pilih bedeng lain'); return EVENT_FAIL; }
    if (state.greenhouses <= 0) { hint(`Rumah kaca habis — beli di panel (${GREENHOUSE.cost} koin)`); return EVENT_FAIL; }
    state.greenhouses -= 1;
    bed.greenhouse = true;
    toast('🏠 Rumah kaca dipasang — bedeng ini tumbuh 2× terus!', 3.5);
    return EVENT_GREENHOUSE;
  }

  function buyGoldenCan() {
    if (state.goldenCan) { hint('Kendi emas sudah dibeli — pakai dengan tombol U'); return EVENT_FAIL; }
    if (state.coins < GOLDEN_CAN.cost) { hint(`Koin kurang — kendi emas butuh ${GOLDEN_CAN.cost} koin`); return EVENT_FAIL; }
    state.coins -= GOLDEN_CAN.cost;
    state.goldenCan = true;
    toast('🪾 Kendi emas dibeli! Siram 3 bedeng sekaligus dengan tombol U', 4);
    return EVENT_BUY;
  }

  /** Water with the golden can: the clicked bed plus its left and right
   *  neighbours in the same row, all at once. */
  function waterGolden(bed) {
    if (!state.goldenCan) { hint(`Beli kendi emas dulu di panel (${GOLDEN_CAN.cost} koin)`); return EVENT_FAIL; }
    let n = 0;
    for (const b of state.beds) {
      if (b.row === bed.row && Math.abs(b.col - bed.col) <= 1 && b.crop) {
        b.moisture = WATER.full;
        n += 1;
        addParticles('drop', b.x + b.w / 2, b.y + b.h / 2, 10, random);
      }
    }
    if (n === 0) { hint('Tidak ada tanaman untuk disiram di sini'); return EVENT_FAIL; }
    state.stats.watered += n;
    state.gardener.watering = 0.7;
    const xpEvents = addXp(XP.values.water);
    const questEvents = bumpQuest('water');
    toast(`🪾 Kendi emas menyiram ${n} bedeng sekaligus!`, 3);
    return EVENT_GOLDEN_CAN | questEvents | xpEvents;
  }

  /** A sprinkler waters the whole row of the clicked bed in one go. */
  function sprinkle(bed) {
    if (state.sprinklers <= 0) { hint(`Sprinkler habis — beli di panel (${SPRINKLER.cost} koin)`); return EVENT_FAIL; }
    state.sprinklers -= 1;
    let n = 0;
    for (const b of state.beds) {
      if (b.row === bed.row) {
        b.moisture = WATER.full;
        n += 1;
        addParticles('drop', b.x + b.w / 2, b.y + b.h / 2, 8, random);
      }
    }
    state.stats.watered += n;
    state.gardener.watering = 0.7;
    toast(`🚿 Sprinkler menyiram baris ${bed.row + 1} (${n} bedeng)!`, 3);
    return EVENT_SPRINKLE;
  }

  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (!isUnlocked(cropId)) { hint(`🔒 ${crop.name} terbuka di Lv ${CROP_UNLOCK[cropId]}`); return EVENT_FAIL; }
    if (state.coins < crop.seedCost) { hint(`Koin kurang — ${crop.name} butuh ${crop.seedCost} koin`); return EVENT_FAIL; }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    state.stats.bought += 1;
    return EVENT_BUY;
  }

  /** Apply the currently selected tool to a bed (or buy a seed when the click lands on the shop). */
  function applyTool(bed) {
    const tool = TOOLS[state.tool];
    if (!tool) return EVENT_NONE;
    if (tool.kind === 'seed') return plant(bed, tool.crop);
    if (tool.kind === 'water') return water(bed);
    if (tool.kind === 'harvest') return harvest(bed);
    if (tool.kind === 'weed') return weed(bed);
    if (tool.kind === 'fertilizer') return fertilize(bed);
    if (tool.kind === 'sprinkler') return sprinkle(bed);
    if (tool.kind === 'scarecrow') return placeScarecrow(bed);
    if (tool.kind === 'compost') return applyCompost(bed);
    if (tool.kind === 'greenhouse') return placeGreenhouse(bed);
    if (tool.kind === 'goldenCan') return waterGolden(bed);
    return EVENT_NONE;
  }

  function setTool(toolId) {
    if (TOOLS[toolId]) state.tool = toolId;
  }

  function reset() {
    const fresh = createWorld(random);
    Object.keys(state).forEach((k) => { state[k] = fresh.state[k]; });
  }

  function step(dt, moveX, moveY) {
    state.time += dt;
    let events = EVENT_NONE;

    // --- gardener walks toward the target (mouse click sets it, keys nudge it) ---
    const g = state.gardener;
    const dx = g.tx - g.x;
    const dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    const speed = GARDENER.speed * (moveX !== 0 || moveY !== 0 ? 1 : 1);
    if (moveX !== 0 || moveY !== 0) {
      g.x += moveX * speed * dt;
      g.y += moveY * speed * dt;
      g.tx = g.x;
      g.ty = g.y;
      g.moving = true;
      g.face = moveX !== 0 ? Math.sign(moveX) : g.face;
    } else if (dist > 4) {
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed;
      g.x += vx * dt;
      g.y += vy * dt;
      g.moving = true;
      g.face = Math.abs(dx) > 6 ? Math.sign(dx) : g.face;
    } else {
      g.moving = false;
    }
    // Keep the gardener inside the garden area.
    g.x = Math.max(GRID.x - 10, Math.min(GRID.x + GRID.cols * (GRID.bedW + GRID.gapX) + 20, g.x));
    g.y = Math.max(GRID.y - 30, Math.min(GRID.y + GRID.rows * (GRID.bedH + GRID.gapY) + 70, g.y));
    if (g.moving) g.bob += dt * 11;
    if (g.watering > 0) g.watering -= dt;
    if (g.planting > 0) g.planting -= dt;
    if (g.harvesting > 0) g.harvesting -= dt;

    // --- day and season clock ---
    state.dayTime += dt;
    state.phase = dayPhaseOf(state.dayTime);
    if (state.dayTime >= DAY_SECONDS) {
      state.dayTime -= DAY_SECONDS;
      state.day += 1;
      events |= EVENT_DAY;
      // The market moves every morning, and so does the weather forecast:
      // today's weather is what yesterday predicted; tomorrow gets a fresh roll.
      rollPrices();
      state.weatherToday = state.weatherTomorrow;
      state.weatherTomorrow = rollWeather();
      if (state.weatherTomorrow === 'storm') {
        toast('⚠️ Besok ada BADAI! Panen tanaman matangmu hari ini', 4.5);
      }
      if (state.weatherToday === 'rain') {
        state.rain.active = true;
        state.rain.timer = RAIN.duration;
        for (const bed of state.beds) bed.moisture = WATER.full;
        events |= EVENT_RAIN;
        toast('🌧️ Hujan turun — semua bedeng tersiram!', 3.5);
      } else if (state.weatherToday === 'storm') {
        // A storm destroys one random planted crop.
        const planted = state.beds.filter((b) => b.crop);
        if (planted.length > 0) {
          const victim = planted[Math.floor(random.next() * planted.length)];
          const name = CROPS[victim.crop].name;
          victim.crop = null;
          victim.progress = 0;
          victim.sparkled = false;
          victim.golden = false;
          toast(`⛈️ Badai merusak 1 ${name}!`, 4);
        } else {
          toast('⛈️ Badai lewat — tidak ada tanaman yang rusak', 3.5);
        }
      }
      const newSeason = Math.floor((state.day - 1) / SEASON_DAYS) % SEASONS.length;
      if (newSeason !== state.seasonIndex) {
        state.seasonIndex = newSeason;
        events |= EVENT_SEASON;
        toast(`🍃 ${season().name} tiba — tanaman tumbuh ${season().growthMul >= 1 ? 'lebih cepat' : 'lebih lambat'}`, 4);
      } else {
        toast(`☀️ Hari ke-${state.day} — ${season().name}`, 2.5);
      }
      // Weeds sprout overnight, and a fresh daily quest arrives with the new day.
      let weeds = 0;
      for (const bed of state.beds) {
        if (!bed.weed && random.chance(WEEDS.chancePerDay)) { bed.weed = true; weeds += 1; }
      }
      if (weeds > 0) toast(`🌿 ${weeds} gulma tumbuh! Cabut dengan alat Cabut (C)`, 3.5);
      rollQuest();
    }
    if (state.rain.active) {
      state.rain.timer -= dt;
      if (state.rain.timer <= 0) state.rain.active = false;
    }

    // --- bees: they wander the garden and land on flowering crops; a bed
    // with a landed bee grows 1.5x while the bee is there ---
    for (const bed of state.beds) bed.bee = false;
    state.beeTimer += dt;
    if (state.beeTimer >= 1) {
      state.beeTimer -= 1;
      const flowers = state.beds.filter((b) => b.crop && BEES.flowers.includes(b.crop));
      if (flowers.length > 0 && state.bees.length < BEES.maxBees && random.chance(BEES.spawnChancePerSec)) {
        state.bees.push({
          x: random.range(GRID.x, GRID.x + GRID.cols * (GRID.bedW + GRID.gapX)),
          y: random.range(GRID.y, GRID.y + GRID.rows * (GRID.bedH + GRID.gapY)),
          target: null,
          phase: 'fly',
          timer: 0,
          wander: null,
          trail: [],
        });
      }
    }
    for (let i = state.bees.length - 1; i >= 0; i -= 1) {
      const bee = state.bees[i];
      bee.trail.push({ x: bee.x, y: bee.y });
      if (bee.trail.length > 18) bee.trail.shift();
      if (bee.phase === 'fly') {
        // Pick a flowering bed to visit (one no other bee is heading for).
        if (!bee.target || !bee.target.crop || !BEES.flowers.includes(bee.target.crop)) {
          const free = state.beds.filter((b) => b.crop && BEES.flowers.includes(b.crop)
            && !state.bees.some((o) => o !== bee && o.target === b));
          bee.target = free.length > 0 ? free[Math.floor(random.next() * free.length)] : null;
        }
        let tx; let ty;
        if (bee.target) { tx = bee.target.x + bee.target.w / 2; ty = bee.target.y + bee.target.h / 2 - 20; }
        else {
          // No flowers: wander to a random point in the garden.
          if (!bee.wander || Math.hypot(bee.wander.x - bee.x, bee.wander.y - bee.y) < 12) {
            bee.wander = {
              x: random.range(GRID.x, GRID.x + GRID.cols * (GRID.bedW + GRID.gapX)),
              y: random.range(GRID.y, GRID.y + GRID.rows * (GRID.bedH + GRID.gapY)),
            };
          }
          tx = bee.wander.x; ty = bee.wander.y;
        }
        const dx = tx - bee.x; const dy = ty - bee.y;
        const dist = Math.hypot(dx, dy);
        const move = BEES.flySpeed * dt;
        if (dist <= move) {
          bee.x = tx; bee.y = ty;
          if (bee.target) {
            bee.phase = 'land';
            bee.timer = BEES.landSeconds;
            bee.target.bee = true;
          } else {
            bee.wander = null;
          }
        } else {
          bee.x += (dx / dist) * move;
          bee.y += (dy / dist) * move;
          bee.y += Math.sin(state.time * 10 + i) * 8 * dt;
        }
      } else {
        // Landed on a flower: the bed grows faster; then fly off.
        if (bee.target) bee.target.bee = true;
        bee.timer -= dt;
        if (bee.timer <= 0 || !bee.target || !bee.target.crop || !BEES.flowers.includes(bee.target.crop)) {
          if (bee.target) bee.target.bee = false;
          bee.target = null;
          bee.phase = 'fly';
        }
      }
    }

    // --- growth and drying ---
    const sMul = season().growthMul;
    const nightMul = state.phase === 'night' ? NIGHT.nightMul : 1;
    for (const bed of state.beds) {
      if (state.rain.active) bed.moisture = WATER.full;
      else bed.moisture = Math.max(0, bed.moisture - WATER.dryRate * dt);
      if (bed.fertilized > 0) bed.fertilized -= dt;
      if (bed.composted > 0) bed.composted -= dt;
      if (!bed.crop) continue;
      const crop = CROPS[bed.crop];
      const wet = bed.moisture > WATER.moistThreshold ? WATER.moistMul : WATER.dryMul;
      const weedMul = bed.weed ? WEEDS.growMul : 1;
      const fertMul = (bed.fertilized > 0 || bed.composted > 0) ? FERTILIZER.growMul : 1;
      // A greenhouse bed grows 2x all the time, ignoring season and night;
      // a landed bee adds 1.5x on top of that.
      const climate = bed.greenhouse ? GREENHOUSE.growMul : sMul * nightMul;
      const beeMul = bed.bee ? BEES.boostMul : 1;
      bed.progress += (dt / crop.growSeconds) * climate * wet * weedMul * fertMul * beeMul;
      if (bed.progress >= 1) {
        bed.progress = 1;
        if (!bed.sparkled) {
          bed.sparkled = true;
          addParticles('sparkle', bed.x + bed.w / 2, bed.y + bed.h / 2, 8, random);
        }
      }
    }

    // --- birds: they arrive while ripe crops are unguarded, perch, then eat ---
    state.birdTimer += dt;
    if (state.birdTimer >= 1) {
      state.birdTimer -= 1;
      const ripe = state.beds.filter((b) => b.crop && stageOf(b) >= 4 && !isProtected(b));
      if (ripe.length > 0 && state.birds.length < BIRDS.maxBirds && random.chance(BIRDS.spawnChancePerSec)) {
        const target = ripe[Math.floor(random.next() * ripe.length)];
        state.birds.push({
          x: random.range(GRID.x, GRID.x + GRID.cols * (GRID.bedW + GRID.gapX)),
          y: 54,
          target,
          phase: 'fly',
          timer: 0,
          flap: random.range(0, Math.PI * 2),
        });
        events |= EVENT_BIRD;
        toast('🐦 Burung datang! Klik burungnya untuk mengusir', 3);
      }
    }
    for (let i = state.birds.length - 1; i >= 0; i -= 1) {
      const bird = state.birds[i];
      bird.flap += dt * 16;
      if (bird.phase === 'fly') {
        const tx = bird.target.x + bird.target.w / 2;
        const ty = bird.target.y - 6;
        const dx = tx - bird.x;
        const dy = ty - bird.y;
        const dist = Math.hypot(dx, dy);
        const move = BIRDS.flySpeed * dt;
        if (dist <= move) {
          bird.x = tx;
          bird.y = ty;
          bird.phase = 'perch';
          bird.timer = BIRDS.perchSeconds;
        } else {
          bird.x += (dx / dist) * move;
          bird.y += (dy / dist) * move;
        }
      } else if (bird.phase === 'perch') {
        bird.timer -= dt;
        if (bird.timer <= 0) {
          // Eat one ripe crop: it becomes compost.
          const bed = bird.target;
          if (bed.crop && stageOf(bed) >= 4) {
            const name = CROPS[bed.crop].name;
            bed.crop = null;
            bed.progress = 0;
            bed.sparkled = false;
            bed.golden = false;
            state.compost += 1;
            state.stats.birdsAte += 1;
            toast(`🐦 Burung memakan 1 ${name}! (+1 kompos)`, 3.5);
          }
          bird.phase = 'leave';
        }
      } else {
        // Fly away upward, then off the garden.
        bird.y -= BIRDS.flySpeed * dt;
        if (bird.y < 24) state.birds.splice(i, 1);
      }
    }

    // --- particles ---
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) { state.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'coin') p.vy += 260 * dt;
      if (p.kind === 'drop') p.vy += 60 * dt;
    }

    // --- toasts and hints ---
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].life -= dt;
      if (state.toasts[i].life <= 0) state.toasts.splice(i, 1);
    }
    if (state.hintTimer > 0) {
      state.hintTimer -= dt;
      if (state.hintTimer <= 0) state.hint = '';
    }

    return events;
  }

  // The first day's quest is ready from the start.
  rollQuest();

  return {
    state,
    season, stageOf, bedAt, plant, water, harvest, weed, fertilize, sprinkle,
    buySeed, buyFertilizer, buySprinkler, buyScarecrow, placeScarecrow, applyCompost,
    buyGreenhouse, placeGreenhouse, buyGoldenCan, waterGolden,
    sellAll, priceOf, isUnlocked, sprinklerCost, isProtected, birdAt, shooBird,
    applyTool, setTool, reset, step,
    toast, hint,
  };
}
