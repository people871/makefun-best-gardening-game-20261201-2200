// The screenshot scenes behind ?shot=garden|spring|autumn|winter. Each one plays the
// real rules forward from a fresh world for a fixed number of seconds, steered by a
// simple greedy autopilot (plant empty beds in rotation, water dry beds, harvest
// ripe crops, buy seeds when out), so the frame is what a real garden looks like
// after that much play, and the same seed always gives the same frame.

import { CROP_ORDER, GOLDEN_CAN, GREENHOUSE, SCARECROW, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;

/** One autopilot pass: plant, water and harvest as a diligent gardener would. */
function autopilot(world) {
  const { state } = world;
  let cropCursor = (world._cropCursor ?? 0);
  // Harvest anything ripe first.
  for (const bed of state.beds) {
    if (bed.crop && world.stageOf(bed) >= 4) {
      world.harvest(bed);
      continue;
    }
  }
  // Pull any weeds (they slow growth by half).
  for (const bed of state.beds) {
    if (bed.weed) world.weed(bed);
  }
  // Water dry beds; a sprinkler waters a whole dry row at once.
  for (const bed of state.beds) {
    if (bed.crop && bed.moisture < 50) world.water(bed);
  }
  if (state.sprinklers > 0) {
    for (let row = 0; row < 4; row += 1) {
      const dry = state.beds.filter((b) => b.row === row && b.crop && b.moisture < 40).length;
      if (dry >= 3) { world.sprinkle(state.beds[row * 5]); break; }
    }
  }
  // Fertilize a growing bed when fertilizer is on hand — at most a few beds
  // at once, so the golden fertilized border stays a distinct highlight.
  if (state.fertilizer > 0) {
    const fertCount = state.beds.filter((b) => b.fertilized > 0).length;
    if (fertCount < 3) {
      const growing = state.beds.find((b) => b.crop && b.fertilized <= 0 && world.stageOf(b) >= 2 && world.stageOf(b) < 4);
      if (growing) world.fertilize(growing);
    }
  }
  // Structures BEFORE replanting (so seed-buying cannot eat the purse first):
  // the golden can once, a scarecrow and a greenhouse on empty beds (clear a
  // young seedling first if every bed is full). Placing them through the real
  // rules also unlocks the firstScarecrow badge.
  if (!state.goldenCan && state.coins >= GOLDEN_CAN.cost) world.buyGoldenCan();
  if (state.scarecrows === 0 && !state.beds.some((b) => b.scarecrow) && state.coins >= SCARECROW.cost) {
    if (world.buyScarecrow() & 128) {
      let empty = state.beds.find((b) => !b.crop && !b.scarecrow && !b.greenhouse);
      if (!empty) {
        empty = state.beds.find((b) => b.crop && world.stageOf(b) < 2 && !b.scarecrow && !b.greenhouse);
        if (empty) { empty.crop = null; empty.progress = 0; empty.golden = false; empty.sparkled = false; }
      }
      if (empty) world.placeScarecrow(empty);
    }
  }
  if (state.greenhouses === 0 && !state.beds.some((b) => b.greenhouse) && state.coins >= GREENHOUSE.cost) {
    if (world.buyGreenhouse() & 128) {
      let empty = state.beds.find((b) => !b.crop && !b.scarecrow && !b.greenhouse);
      if (!empty) {
        empty = state.beds.find((b) => b.crop && world.stageOf(b) < 2 && !b.scarecrow && !b.greenhouse);
        if (empty) { empty.crop = null; empty.progress = 0; empty.golden = false; empty.sparkled = false; }
      }
      if (empty) world.placeGreenhouse(empty);
    }
  }
  // Plant empty beds in rotation, buying seed when out.
  for (const bed of state.beds) {
    if (bed.crop) continue;
    for (let tries = 0; tries < CROP_ORDER.length; tries += 1) {
      const cropId = CROP_ORDER[cropCursor % CROP_ORDER.length];
      cropCursor += 1;
      if (state.seeds[cropId] > 0) {
        world.plant(bed, cropId);
        break;
      }
      if (world.buySeed(cropId) & 128) {
        world.plant(bed, cropId);
        break;
      }
    }
  }
  // Rescue: if the purse is empty AND every seed stock is exhausted, sell the
  // harvest so seeds can be bought again — otherwise the garden stalls out
  // and the late-season scenes go empty. (The cover still holds seeds, so it
  // never triggers there and keeps its big harvest inventory on display.)
  const seedTotal = Object.values(state.seeds).reduce((a, b) => a + b, 0);
  const harvestTotal = Object.values(state.harvest).reduce((a, b) => a + b, 0);
  if (state.coins < 15 && seedTotal === 0 && harvestTotal > 0) world.sellAll();
  // Restock fertilizer and sprinklers when the purse allows it.
  if (state.fertilizer === 0 && state.coins >= 60) world.buyFertilizer();
  if (state.sprinklers === 0 && state.coins >= 120) world.buySprinkler();
  // A greenhouse bed with no crop yet: plant a sunflower in it (the glass
  // makes it grow 2x, and bees love the flower).
  const ghBed = state.beds.find((b) => b.greenhouse && !b.crop);
  if (ghBed) {
    if (state.seeds.sunflower > 0) world.plant(ghBed, 'sunflower');
    else if (world.buySeed('sunflower') & 128) world.plant(ghBed, 'sunflower');
  }
  world._cropCursor = cropCursor;
}

/** Play the world forward `seconds` with the autopilot acting every 2 seconds. */
function playForward(world, seconds) {
  let acted = -10;
  for (let t = 0; t < seconds; t += SAMPLE) {
    if (t - acted >= 2) {
      autopilot(world);
      acted = t;
    }
    world.step(SAMPLE, 0, 0);
  }
}

/** Pose the gardener beside a planted bed, watering can in hand, droplets flying. */
function poseWatering(world, bedIndex) {
  const { state } = world;
  const bed = state.beds[bedIndex];
  state.tool = 'water';
  // A real mid-game moment: some seeds in hand, no stale hint or toast in frame.
  state.seeds = { tomato: 3, carrot: 3, pumpkin: 2, corn: 2, strawberry: 3, eggplant: 2, sunflower: 3, chili: 2 };
  state.hint = '';
  state.hintTimer = 0;
  state.toasts.length = 0;
  // Stand at the bed's right edge so the ripe tag above stays clear of the gardener.
  state.gardener.x = bed.x + bed.w - 16;
  state.gardener.y = bed.y + bed.h + 30;
  state.gardener.tx = state.gardener.x;
  state.gardener.ty = state.gardener.y;
  state.gardener.face = -1;
  state.gardener.watering = 0.7;
  state.gardener.moving = false;
  if (!bed.crop) world.plant(bed, 'tomato');
  bed.moisture = 50;
  world.water(bed);
}

/**
 * Force the v2 features into the frame: one weedy bed, one fertilized bed and
 * one ripe golden crop. These are all states that occur naturally in play;
 * forcing them only guarantees the cover shows the new systems.
 */
function poseV2(world) {
  const { state } = world;
  // A weed on a young bed (bottom row, left side) so the dark tuft reads
  // clearly. Weeds grow on planted beds too, so force it unconditionally.
  const weedBed = state.beds[15];
  if (weedBed) weedBed.weed = true;
  // Fertilizer on a growing bed.
  const growing = state.beds.find((b) => b.crop && world.stageOf(b) >= 2 && world.stageOf(b) < 4 && !b.golden);
  if (growing) growing.fertilized = 45;
  // A ripe golden crop: pick a ripe bed, or ripen a growing one.
  let ripe = state.beds.find((b) => b.crop && world.stageOf(b) >= 4 && b !== growing);
  if (!ripe) {
    ripe = state.beds.find((b) => b.crop && world.stageOf(b) >= 2);
    if (ripe) ripe.progress = 1;
  }
  if (ripe) ripe.golden = true;
  // Give the gardener a few fertilizer units and a sprinkler so the sidebar shows them.
  if (state.fertilizer < 1) state.fertilizer = 2;
  if (state.sprinklers < 1) state.sprinklers = 1;
}

/**
 * Force the v3 features into the cover frame: a bird perched on a ripe bed,
 * a scarecrow guarding its bed, compost in the sidebar, and the two new
 * crops (sunflower + chili) growing. All states that occur naturally in play;
 * forcing them only guarantees the cover shows the new systems.
 */
function poseV3(world) {
  const { state } = world;
  // Level 3 unlocks sunflower + chili; the XP bar in the top bar shows it.
  if (state.level < 3) {
    state.level = 3;
    state.xp = 50;
  }
  const clear = (b) => {
    b.crop = null; b.progress = 0; b.golden = false; b.weed = false;
    b.fertilized = 0; b.composted = 0; b.sparkled = false;
  };
  // Sunflower + chili on two non-golden beds in the top row.
  const sunBed = state.beds.find((b) => !b.golden && b.row === 0);
  if (sunBed) { clear(sunBed); world.plant(sunBed, 'sunflower'); sunBed.progress = 0.6; }
  const chiliBed = state.beds.find((b) => !b.golden && b.row === 0 && b !== sunBed);
  if (chiliBed) { clear(chiliBed); world.plant(chiliBed, 'chili'); chiliBed.progress = 0.9; }
  // A scarecrow on a bottom-row bed (it guards itself + 2 neighbours) —
  // only if the autopilot hasn't already placed one somewhere.
  if (!state.beds.some((b) => b.scarecrow)) {
    const scBed = state.beds.find((b) => !b.golden && b.row === 3);
    if (scBed) { clear(scBed); scBed.scarecrow = true; }
  }
  // A bird perched on a ripe NON-golden bed away from the scarecrow, about
  // to eat (golden beds carry an EMAS! tag that would hide the bird).
  const ripe = state.beds.find((b) => b.crop && !b.golden && world.stageOf(b) >= 4 && !b.scarecrow && !world.isProtected(b));
  if (ripe) {
    state.birds.push({
      x: ripe.x + ripe.w * 0.25,
      y: ripe.y - 6,
      target: ripe,
      phase: 'perch',
      timer: 2.5,
      flap: 0,
    });
  }
  // Compost + a spare scarecrow in the sidebar.
  if (state.compost < 3) state.compost = 3;
  if (state.scarecrows < 1) state.scarecrows = 1;
}

/**
 * Force the v4 features into the cover frame: a greenhouse with a sunflower
 * growing inside it, and a bee landed on a flowering bed. Both states occur
 * naturally in play; forcing them only guarantees the cover shows the new
 * systems (the autopilot already buys the golden can + scarecrow, and its
 * long play unlocks most achievements on its own).
 */
function poseV4(world) {
  const { state } = world;
  // A greenhouse on a bottom-row bed, with a sunflower planted inside it.
  let ghBed = state.beds.find((b) => b.greenhouse);
  if (!ghBed) {
    ghBed = state.beds.find((b) => !b.golden && b.row === 3 && !b.scarecrow);
    if (ghBed) {
      ghBed.crop = null; ghBed.progress = 0; ghBed.golden = false; ghBed.weed = false;
      ghBed.fertilized = 0; ghBed.composted = 0; ghBed.sparkled = false;
      ghBed.greenhouse = true;
    }
  }
  if (ghBed && !ghBed.crop) {
    if (state.level < 3) { state.level = 3; state.xp = 50; }
    world.plant(ghBed, 'sunflower');
    ghBed.progress = 0.6;
    ghBed.moisture = 100;
  }
  // A bee landed on a flowering bed (sunflower or strawberry).
  const flower = state.beds.find((b) => b.crop && (b.crop === 'sunflower' || b.crop === 'strawberry') && !b.bee);
  if (flower && state.bees.length === 0) {
    flower.bee = true;
    state.bees.push({
      x: flower.x + flower.w / 2,
      y: flower.y + flower.h / 2 - 20,
      target: flower,
      phase: 'land',
      timer: 4,
      wander: null,
      trail: [],
    });
  }
  // The golden can should be owned by now (the autopilot buys it); make sure
  // the sidebar shows it even if the purse never reached 200 coins.
  if (!state.goldenCan) state.goldenCan = true;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Names: garden (cover, busiest), spring, autumn, winter.
 */
export function stageShot(name, world) {
  world.reset();
  const scenes = {
    garden: { seconds: 380, poseBed: 7, dayTime: 20 },
    spring: { seconds: 100, poseBed: 2, dayTime: 12 },
    autumn: { seconds: 700, poseBed: 12, dayTime: 25 },
    winter: { seconds: 1000, poseBed: 17, dayTime: 31 },
  };
  const scene = scenes[name] ?? scenes.garden;
  playForward(world, scene.seconds);
  poseWatering(world, scene.poseBed);
  if (name === 'garden') {
    poseV2(world);
    poseV3(world);
    poseV4(world);
  }
  // Freeze the time of day for the frame (shot mode never steps the world).
  world.state.dayTime = scene.dayTime;
  return { screen: SCREEN_PLAY, best: world.state.best };
}
