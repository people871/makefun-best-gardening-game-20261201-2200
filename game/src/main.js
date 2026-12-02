// Garden Keeper — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between three screens:
// title, play and paused.
//
// ?seed=N fixes the garden's layout. ?shot=garden|spring|autumn|winter (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, CROPS, CROP_ORDER, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_ACHIEVEMENT, EVENT_BIRD, EVENT_BUY, EVENT_COMPOST, EVENT_DAY, EVENT_FAIL, EVENT_FERTILIZE, EVENT_GOLDEN_CAN, EVENT_GREENHOUSE, EVENT_HARVEST, EVENT_LEVEL, EVENT_MILESTONE, EVENT_PLANT, EVENT_QUEST, EVENT_RAIN, EVENT_SCARECROW, EVENT_SEASON, EVENT_SELL, EVENT_SHOO, EVENT_SPRINKLE, EVENT_WATER, EVENT_WEED } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, sidebarLayout } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function seedToolId(cropId) {
  return `seed${cropId[0].toUpperCase()}${cropId.slice(1)}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let hoverBed = null;
  let started = false;

  function announce(text) {
    status.textContent = text;
  }

  function playEvents(events) {
    if (events & EVENT_WATER) audio.sfx.water();
    if (events & EVENT_HARVEST) audio.sfx.harvest();
    if (events & EVENT_MILESTONE) audio.sfx.milestone();
    if (events & EVENT_SEASON) audio.sfx.season();
    if (events & EVENT_DAY) audio.sfx.day();
    if (events & EVENT_RAIN) audio.sfx.rain();
    if (events & EVENT_FAIL) audio.sfx.fail();
    if (events & EVENT_WEED) audio.sfx.weed();
    if (events & EVENT_FERTILIZE) audio.sfx.fertilize();
    if (events & EVENT_QUEST) audio.sfx.quest();
    if (events & EVENT_SPRINKLE) audio.sfx.water();
    if (events & EVENT_BIRD) audio.sfx.bird();
    if (events & EVENT_SHOO) audio.sfx.shoo();
    if (events & EVENT_SCARECROW) audio.sfx.scarecrow();
    if (events & EVENT_COMPOST) audio.sfx.compost();
    if (events & EVENT_SELL) audio.sfx.sell();
    if (events & EVENT_LEVEL) audio.sfx.level();
    if (events & EVENT_ACHIEVEMENT) audio.sfx.achievement();
    if (events & EVENT_GREENHOUSE) audio.sfx.greenhouse();
    if (events & EVENT_GOLDEN_CAN) audio.sfx.goldenCan();
  }

  /** Handle one click: bird shoo, seed card buy, tool button, fertilizer/sprinkler/compost/scarecrow row, sell button, or a bed. */
  function handleClick(p) {
    // Clicking a bird shoos it away (free points) — birds are top priority.
    const bird = world.birdAt(p.x, p.y);
    if (bird) {
      playEvents(world.shooBird(bird));
      announce('Burung diusir! +2 poin');
      return;
    }
    const L = sidebarLayout();
    // Seed cards: the + button buys, the card body selects the seed tool.
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const b = L.buy(i);
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        const cropId = CROP_ORDER[i];
        const events = world.buySeed(cropId);
        if (events === 128) { audio.sfx.buy(); announce(`Beli 1 benih ${CROPS[cropId].name}`); }
        else playEvents(events);
        return;
      }
      const c = L.card(i);
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
        world.setTool(seedToolId(CROP_ORDER[i]));
        audio.sfx.click();
        announce(`Alat: benih ${CROPS[CROP_ORDER[i]].name}`);
        return;
      }
    }
    // Tool buttons (water / harvest / weed).
    const toolBtns = [{ id: 'water' }, { id: 'harvest' }, { id: 'weed' }];
    for (let i = 0; i < toolBtns.length; i += 1) {
      const r = L.toolBtn(i);
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        world.setTool(toolBtns[i].id);
        audio.sfx.click();
        announce(`Alat: ${TOOLS[toolBtns[i].id].label}`);
        return;
      }
    }
    // Fertilizer row: the label selects the tool, the + button buys one.
    const fb = L.fertBuy();
    if (p.x >= fb.x && p.x <= fb.x + fb.w && p.y >= fb.y && p.y <= fb.y + fb.h) {
      const events = world.buyFertilizer();
      if (events === 128) { audio.sfx.buy(); announce('Beli 1 pupuk'); }
      else playEvents(events);
      return;
    }
    const fl = L.fertLabel();
    if (p.x >= fl.x && p.x <= fl.x + fl.w && p.y >= fl.y && p.y <= fl.y + fl.h) {
      world.setTool('fertilizer');
      audio.sfx.click();
      announce('Alat: pupuk');
      return;
    }
    // Sprinkler row: the label selects the tool, the + button buys one.
    const sb = L.sprinklerBuy();
    if (p.x >= sb.x && p.x <= sb.x + sb.w && p.y >= sb.y && p.y <= sb.y + sb.h) {
      const events = world.buySprinkler();
      if (events === 128) { audio.sfx.buy(); announce('Beli 1 sprinkler'); }
      else playEvents(events);
      return;
    }
    const sl = L.sprinklerLabel();
    if (p.x >= sl.x && p.x <= sl.x + sl.w && p.y >= sl.y && p.y <= sl.y + sl.h) {
      world.setTool('sprinkler');
      audio.sfx.click();
      announce('Alat: sprinkler');
      return;
    }
    // Compost + scarecrow row: compost label selects the tool (compost is
    // earned, never bought); scarecrow label selects, + button buys one.
    const cl = L.compostLabel();
    if (p.x >= cl.x && p.x <= cl.x + cl.w && p.y >= cl.y && p.y <= cl.y + cl.h) {
      world.setTool('compost');
      audio.sfx.click();
      announce('Alat: kompos (pupuk gratis)');
      return;
    }
    const scl = L.scarecrowLabel();
    if (p.x >= scl.x && p.x <= scl.x + scl.w && p.y >= scl.y && p.y <= scl.y + scl.h) {
      world.setTool('scarecrow');
      audio.sfx.click();
      announce('Alat: orang-orangan sawah');
      return;
    }
    const scb = L.scarecrowBuy();
    if (p.x >= scb.x && p.x <= scb.x + scb.w && p.y >= scb.y && p.y <= scb.y + scb.h) {
      const events = world.buyScarecrow();
      if (events === 128) { audio.sfx.buy(); announce('Beli 1 orang-orangan sawah'); }
      else playEvents(events);
      return;
    }
    // Greenhouse + golden-can row: greenhouse label selects the tool, + buys
    // one; the golden-can label selects it (once bought), + buys it once.
    const gl = L.ghLabel();
    if (p.x >= gl.x && p.x <= gl.x + gl.w && p.y >= gl.y && p.y <= gl.y + gl.h) {
      world.setTool('greenhouse');
      audio.sfx.click();
      announce('Alat: rumah kaca');
      return;
    }
    const gb = L.ghBuy();
    if (p.x >= gb.x && p.x <= gb.x + gb.w && p.y >= gb.y && p.y <= gb.y + gb.h) {
      const events = world.buyGreenhouse();
      if (events === 128) { audio.sfx.buy(); announce('Beli 1 rumah kaca'); }
      else playEvents(events);
      return;
    }
    const kl = L.goldenLabel();
    if (p.x >= kl.x && p.x <= kl.x + kl.w && p.y >= kl.y && p.y <= kl.y + kl.h) {
      world.setTool('goldenCan');
      audio.sfx.click();
      announce('Alat: kendi emas (siram 3 bedeng)');
      return;
    }
    const kb = L.goldenBuy();
    if (p.x >= kb.x && p.x <= kb.x + kb.w && p.y >= kb.y && p.y <= kb.y + kb.h) {
      const events = world.buyGoldenCan();
      if (events === 128) { audio.sfx.buy(); announce('Beli kendi emas!'); }
      else playEvents(events);
      return;
    }
    // Sell button: sell the whole harvest at today's market prices.
    const sell = L.sellBtn();
    if (p.x >= sell.x && p.x <= sell.x + sell.w && p.y >= sell.y && p.y <= sell.y + sell.h) {
      const events = world.sellAll();
      if (events === 128) { audio.sfx.buy(); announce('Panen terjual!'); }
      else playEvents(events);
      return;
    }
    // A bed: walk the gardener there and use the selected tool.
    const bed = world.bedAt(p.x, p.y);
    if (bed) {
      const g = world.state.gardener;
      g.tx = bed.x + bed.w / 2;
      g.ty = bed.y + bed.h + 30;
      if (world.state.tool === 'scarecrow') {
        const events = world.placeScarecrow(bed);
        playEvents(events);
        if (events & EVENT_SCARECROW) announce('Orang-orangan dipasang!');
      } else if (world.state.tool === 'compost') {
        const events = world.applyCompost(bed);
        playEvents(events);
        if (events & EVENT_COMPOST) announce('Kompos dipakai!');
      } else if (world.state.tool === 'greenhouse') {
        const events = world.placeGreenhouse(bed);
        playEvents(events);
        if (events & EVENT_GREENHOUSE) announce('Rumah kaca dipasang!');
      } else if (world.state.tool === 'goldenCan') {
        const events = world.waterGolden(bed);
        playEvents(events);
        if (events & EVENT_GOLDEN_CAN) announce('Kendi emas menyiram 3 bedeng!');
      } else {
        const events = world.applyTool(bed);
        if (events & EVENT_PLANT) {
          audio.sfx.plant();
          announce(`Menanam ${CROPS[bed.crop].name}`);
        } else {
          playEvents(events);
        }
      }
    }
  }

  function handleActions() {
    for (const action of input.takeActions()) {
      if (action === ACTION_CONFIRM) {
        if (screen === SCREEN_TITLE) {
          screen = SCREEN_PLAY;
          if (!started) { started = true; audio.ensure(); audio.startMusic(); }
          announce('Selamat berkebun!');
        }
      } else if (action === ACTION_PAUSE) {
        if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Jeda'); }
        else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Lanjut'); }
      } else if (action === ACTION_MUTE) {
        audio.setMuted(!audio.isMuted());
        announce(audio.isMuted() ? 'Suara mati' : 'Suara hidup');
      } else if (action.startsWith('seed:')) {
        const cropId = action.slice(5);
        world.setTool(seedToolId(cropId));
        announce(`Alat: benih ${CROPS[cropId].name}`);
      } else if (action === 'tool:water') {
        world.setTool('water');
        announce('Alat: siram air');
      } else if (action === 'tool:harvest') {
        world.setTool('harvest');
        announce('Alat: panen');
      } else if (action === 'tool:weed') {
        world.setTool('weed');
        announce('Alat: cabut gulma');
      } else if (action === 'tool:fertilizer') {
        world.setTool('fertilizer');
        announce('Alat: pupuk');
      } else if (action === 'tool:sprinkler') {
        world.setTool('sprinkler');
        announce('Alat: sprinkler');
      } else if (action === 'tool:scarecrow') {
        world.setTool('scarecrow');
        announce('Alat: orang-orangan sawah');
      } else if (action === 'tool:compost') {
        world.setTool('compost');
        announce('Alat: kompos (pupuk gratis)');
      } else if (action === 'tool:greenhouse') {
        world.setTool('greenhouse');
        announce('Alat: rumah kaca');
      } else if (action === 'tool:goldenCan') {
        world.setTool('goldenCan');
        announce('Alat: kendi emas (siram 3 bedeng)');
      } else if (action === 'action:sell') {
        playEvents(world.sellAll());
        announce('Panen dijual di pasar!');
      }
    }
  }

  function frame(now) {
    // Debug hook for play-testing (read-only inspection from the console).
  window.__garden = { state: world.state, world };
  requestAnimationFrame(frame);
    const delta = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleActions();
    const hover = input.hover();
    hoverBed = screen === SCREEN_PLAY ? world.bedAt(hover.x, hover.y) : null;
    const click = input.takeClick();
    if (click && screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      if (!started) { started = true; audio.ensure(); audio.startMusic(); }
      announce('Selamat berkebun!');
    } else if (click && screen === SCREEN_PLAY) {
      audio.ensure();
      handleClick(click);
    }
    if (screen === SCREEN_PLAY) {
      const move = input.moveVector();
      accumulator += delta;
      while (accumulator >= STEP) {
        const events = world.step(STEP, move.x, move.y);
        playEvents(events);
        accumulator -= STEP;
      }
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
    }
    renderer.draw(world.state, screen, best, hoverBed);
  }

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
