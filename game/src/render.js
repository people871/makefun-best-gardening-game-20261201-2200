// Garden Keeper — the renderer: paints the whole garden on one canvas.
// Every visual is drawn from the world state, so a screenshot staged from the
// rules is exactly what a player sees. Logical field is 1280x720.

import {
  ACHIEVEMENTS, CROPS, CROP_ORDER, CROP_UNLOCK, DAY_SECONDS, FERTILIZER, FIELD, FONT, GOLDEN_CAN, GREENHOUSE, GRID, NIGHT, PALETTE,
  QUESTS, SCARECROW, SEASONS, SEASON_DAYS, SIDEBAR, SPRINKLER, STAGES, TOOLS, TOPBAR, WEATHER, XP,
} from './config.js';
import { dayPhaseOf, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

/** Sidebar layout, shared by drawing and click hit-testing. Eight seed cards
 *  (shorter now) plus a greenhouse/golden-can row and an achievements panel. */
export function sidebarLayout() {
  const x = 16;
  const w = SIDEBAR.w - 32;
  const third = (w - 16) / 3;
  return {
    toolsY: 92, toolsH: 32,
    fertY: 128, fertH: 26,
    suppY: 158, suppH: 22,
    ghY: 184, ghH: 22,
    seedsY: 210, seedH: 34, seedGap: 4, seedStep: 38,
    harvestY: 520, harvestRowH: 16,
    statsY: 600,
    questY: 614, questH: 44,
    achY: 668, achRowH: 14,
    card: (i) => ({ x, y: 210 + i * 38, w, h: 34 }),
    buy: (i) => ({ x: x + w - 38, y: 210 + i * 38 + 4, w: 34, h: 26 }),
    toolBtn: (i) => ({ x: x + i * (third + 8), y: 92, w: third, h: 32 }),
    fertLabel: () => ({ x, y: 128, w: 86, h: 26 }),
    fertBuy: () => ({ x: x + 90, y: 130, w: 46, h: 22 }),
    sprinklerLabel: () => ({ x: x + 142, y: 128, w: 56, h: 26 }),
    sprinklerBuy: () => ({ x: x + 202, y: 130, w: 46, h: 22 }),
    compostLabel: () => ({ x, y: 158, w: 92, h: 22 }),
    scarecrowLabel: () => ({ x: x + 100, y: 158, w: 82, h: 22 }),
    scarecrowBuy: () => ({ x: x + 186, y: 158, w: 46, h: 22 }),
    ghLabel: () => ({ x, y: 184, w: 88, h: 22 }),
    ghBuy: () => ({ x: x + 92, y: 184, w: 44, h: 22 }),
    goldenLabel: () => ({ x: x + 140, y: 184, w: 44, h: 22 }),
    goldenBuy: () => ({ x: x + 188, y: 184, w: 44, h: 22 }),
    sellBtn: () => ({ x: x + 164, y: 510, w: 84, h: 20 }),
    harvestCell: (i) => ({ x: x + (i % 2) * 128, y: 538 + Math.floor(i / 2) * 16 }),
    achCell: (i) => ({ x: x + (i % 2) * 128, y: 682 + Math.floor(i / 2) * 14 }),
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, colour, weight = '700', align = 'left') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function circle(x, y, r, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function ellipse(x, y, rx, ry, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function leaf(x, y, len, angle, colour) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(len / 2, 0, len / 2, len / 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ---- plants: one crop, five visibly different stages ----
  function drawPlant(bed, time) {
    const crop = CROPS[bed.crop];
    const stage = stageOf(bed);
    const cx = bed.x + bed.w / 2;
    const groundY = bed.y + bed.h - 22;
    const sway = Math.sin(time * 1.4 + bed.sway) * 0.05 * (stage / 4);
    const within = stage < 4 ? (bed.progress - STAGES[stage].at) / (STAGES[Math.min(stage + 1, 4)].at - STAGES[stage].at) : 1;
    const size = (0.35 + 0.65 * (stage / 4)) * (0.85 + 0.15 * Math.max(0, Math.min(1, within)));
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.rotate(sway);
    ctx.scale(size, size);
    if (stage === 0) {
      // Seed: a small mound with three dots.
      ellipse(0, -2, 16, 6, '#6e4525');
      circle(-6, -6, 2.5, '#f2d8a0');
      circle(0, -8, 2.5, '#f2d8a0');
      circle(6, -6, 2.5, '#f2d8a0');
    } else if (stage === 1) {
      // Sprout: two small leaves on a short stem.
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -14); ctx.stroke();
      leaf(0, -14, 16, -0.7, '#6fbf5a');
      leaf(0, -14, 16, Math.PI + 0.7, '#6fbf5a');
    } else if (stage === 2) {
      // Growing: stem with leaves.
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -30); ctx.stroke();
      leaf(0, -12, 22, -0.8, crop.leaf);
      leaf(0, -18, 22, Math.PI + 0.8, '#6fbf5a');
      leaf(0, -28, 20, -0.4, '#6fbf5a');
      leaf(0, -28, 20, Math.PI + 0.4, crop.leaf);
    } else {
      drawMaturePlant(crop, stage, bed.golden);
    }
    ctx.restore();
    if (bed.golden) {
      // Golden crop: a warm glow behind the plant plus a gold star marker.
      ctx.save();
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 5 + bed.sway);
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 14, 44, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#e8a91c';
      ctx.font = `800 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', bed.x + 14, bed.y + 16);
      ctx.restore();
    }
    if (stage === 4) {
      // Ripe: pulsing golden glow + PANEN tag (★ EMAS! for a golden crop).
      const pulse = 0.5 + 0.5 * Math.sin(time * 4 + bed.sway);
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.25 * pulse;
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
      rr(bed.x + 3, bed.y + 3, bed.w - 6, bed.h - 6, 12);
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#e8a91c';
      rr(cx - 34, bed.y - 2, 68, 20, 10);
      ctx.fill();
      text(bed.golden ? '★ EMAS!' : 'PANEN!', cx, bed.y + 8, 12, '#fff', '800', 'center');
      ctx.restore();
    }
  }

  function drawMaturePlant(crop, stage, golden) {
    const ripe = stage === 4;
    const fruit = golden ? '#ffd23e' : crop.colour;
    if (crop.id === 'tomato') {
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -34); ctx.stroke();
      ellipse(0, -30, 26, 18, crop.leaf);
      ellipse(-16, -20, 16, 11, '#6fbf5a');
      ellipse(16, -22, 16, 11, '#6fbf5a');
      ellipse(0, -40, 15, 10, '#6fbf5a');
      if (ripe) {
        circle(-12, -28, 7, fruit);
        circle(10, -34, 7, fruit);
        circle(2, -20, 6, '#ff6b5e');
        circle(-2, -44, 4, '#ff8a7a');
      }
    } else if (crop.id === 'carrot') {
      for (const dx of [-14, -5, 4, 13]) {
        ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(dx, 0); ctx.quadraticCurveTo(dx + 3, -22, dx - 2, -38 - Math.abs(dx) * 0.3); ctx.stroke();
      }
      if (ripe) {
        ellipse(-8, 2, 7, 4, fruit);
        ellipse(8, 2, 7, 4, '#e86a10');
        ellipse(0, 3, 6, 3.5, fruit);
      }
    } else if (crop.id === 'pumpkin') {
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-26, -12, -34, -6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(26, -12, 34, -6); ctx.stroke();
      ellipse(-22, -12, 15, 10, crop.leaf);
      ellipse(22, -12, 15, 10, '#6fbf5a');
      ellipse(0, -16, 16, 11, crop.leaf);
      if (ripe) {
        circle(-24, 0, 13, fruit);
        circle(24, 0, 12, '#f28c13');
        ctx.strokeStyle = '#c96f0e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-24, 0, 13, -0.6, 0.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(24, 0, 12, -0.6, 0.6); ctx.stroke();
      }
    } else if (crop.id === 'strawberry') {
      // Low wide bush with white flowers; ripe: pink-red berries.
      ellipse(-16, -8, 16, 9, crop.leaf);
      ellipse(14, -10, 16, 9, '#6fbf5a');
      ellipse(0, -16, 15, 9, crop.leaf);
      circle(-20, -18, 2.5, '#fff');
      circle(8, -22, 2.5, '#fff');
      circle(22, -14, 2.5, '#fff');
      if (ripe) {
        circle(-14, -2, 6, fruit);
        circle(10, -4, 6, fruit);
        circle(0, 2, 5, '#ff8fab');
        circle(-4, -8, 3, '#fff');
      }
    } else if (crop.id === 'eggplant') {
      // Tall bush with big dark leaves; ripe: glossy purple ovals hanging down.
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -36); ctx.stroke();
      ellipse(-18, -22, 18, 12, crop.leaf);
      ellipse(18, -26, 18, 12, '#3a7d33');
      ellipse(0, -38, 16, 11, '#6fbf5a');
      if (ripe) {
        ellipse(-14, -6, 7, 12, fruit);
        ellipse(12, -8, 7, 12, fruit);
        ellipse(0, 2, 6, 10, '#9b4fd0');
        ellipse(-16, -10, 2, 5, 'rgba(255,255,255,0.45)');
        ellipse(10, -12, 2, 5, 'rgba(255,255,255,0.45)');
      }
    } else if (crop.id === 'sunflower') {
      // Tall stem with a big yellow flower head; ripe: full petals + brown centre.
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -52); ctx.stroke();
      leaf(0, -24, 24, -0.9, crop.leaf);
      leaf(0, -34, 24, Math.PI + 0.9, '#6fbf5a');
      ctx.fillStyle = ripe ? '#ffd23e' : '#ffe98a';
      for (let p = 0; p < 8; p += 1) {
        const a = (p / 8) * Math.PI * 2;
        ctx.save();
        ctx.translate(Math.cos(a) * 13, -58 + Math.sin(a) * 13);
        ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(7, 0, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      circle(0, -58, 9, ripe ? '#8a5a33' : '#a9804f');
      if (ripe) {
        circle(-3, -60, 1.5, '#5d3a1e');
        circle(3, -56, 1.5, '#5d3a1e');
        circle(0, -62, 1.5, '#5d3a1e');
      }
    } else if (crop.id === 'chili') {
      // Compact bush; ripe: clusters of small red chillies hanging down.
      ellipse(-16, -10, 16, 10, crop.leaf);
      ellipse(14, -12, 16, 10, '#6fbf5a');
      ellipse(0, -20, 15, 10, crop.leaf);
      ctx.fillStyle = '#fff';
      circle(-18, -20, 2, '#fff');
      circle(10, -26, 2, '#fff');
      if (ripe) {
        for (const [dx, dy, rot] of [[-14, -4, 0.4], [-2, 2, -0.3], [10, -2, 0.5], [2, -10, 0.2]]) {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(rot);
          ctx.fillStyle = fruit;
          ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 9, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#2f8f3a';
          ctx.fillRect(-1, -11, 2, 3);
          ctx.restore();
        }
      }
    } else {
      // Corn: tall stalks with long leaves and yellow cobs.
      for (const dx of [-12, 0, 12]) {
        ctx.strokeStyle = crop.leaf; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(dx, 0); ctx.lineTo(dx, -52); ctx.stroke();
        leaf(dx, -26, 26, -0.9, '#6fbf5a');
        leaf(dx, -34, 26, Math.PI + 0.9, crop.leaf);
      }
      if (ripe) {
        ellipse(-12, -30, 6, 12, fruit);
        ellipse(0, -38, 6, 13, '#ffcf3d');
        ellipse(12, -30, 6, 12, fruit);
      }
    }
  }

  // ---- the gardener: straw hat, apron, and the tool in hand ----
  function drawGardener(g, tool, time) {
    const bob = g.moving ? Math.sin(g.bob) * 2.5 : Math.sin(time * 2) * 0.8;
    const x = g.x;
    const y = g.y + bob * 0.3;
    ctx.save();
    ctx.translate(x, y);
    // Shadow.
    ellipse(0, 16, 20, 7, 'rgba(0,0,0,0.18)');
    // Legs.
    const step = g.moving ? Math.sin(g.bob) * 5 : 0;
    ctx.fillStyle = '#5b4a35';
    rr(-9 + step * 0.4, 2, 7, 14, 3); ctx.fill();
    rr(2 - step * 0.4, 2, 7, 14, 3); ctx.fill();
    // Body: blue apron over a green shirt.
    ctx.fillStyle = '#4a7d3a';
    rr(-14, -16, 28, 22, 9); ctx.fill();
    ctx.fillStyle = '#3f6fb5';
    rr(-11, -10, 22, 16, 6); ctx.fill();
    // Arm + tool in hand (right side, flipped by facing).
    const dir = g.face >= 0 ? 1 : -1;
    const armX = 12 * dir;
    ctx.strokeStyle = '#e8b98a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(8 * dir, -10); ctx.lineTo(armX + 6 * dir, 2); ctx.stroke();
    if (tool.kind === 'water') {
      const tilt = g.watering > 0 ? -0.5 : -0.15;
      ctx.save();
      ctx.translate(armX + 10 * dir, 2);
      ctx.rotate(tilt * dir);
      ctx.fillStyle = '#2e8f6e';
      rr(-12, -10, 26, 18, 5); ctx.fill();
      ctx.fillStyle = '#26755a';
      rr(-12, -10, 26, 5, 5); ctx.fill();
      ctx.strokeStyle = '#2e8f6e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.lineTo(24, 4); ctx.stroke();
      circle(24, 5, 3, '#2e8f6e');
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-14, -2, 7, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
      ctx.restore();
    } else if (tool.kind === 'seed') {
      ctx.fillStyle = '#f2e3b3';
      ctx.save();
      ctx.translate(armX + 8 * dir, 2);
      ctx.rotate(0.2 * dir);
      rr(-8, -11, 16, 22, 3); ctx.fill();
      ctx.strokeStyle = '#c9a13b'; ctx.lineWidth = 2; ctx.stroke();
      circle(0, -2, 4, CROPS[tool.crop].colour);
      ctx.restore();
    } else if (tool.kind === 'weed') {
      // Hand trowel for pulling weeds: brown handle, grey blade.
      ctx.save();
      ctx.translate(armX + 10 * dir, 2);
      ctx.rotate(0.5 * dir);
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = '#9aa5ad';
      ctx.beginPath(); ctx.moveTo(-5, -12); ctx.lineTo(5, -12); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (tool.kind === 'fertilizer') {
      // A sack of fertilizer: brown bag with a gold tie.
      ctx.save();
      ctx.translate(armX + 10 * dir, 4);
      ctx.fillStyle = '#a9804f';
      ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(9, -12); ctx.lineTo(12, 8); ctx.lineTo(-12, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8a91c';
      ctx.fillRect(-9, -13, 18, 4);
      ctx.fillStyle = '#fff';
      text('🧪', 0, 0, 11, '#fff', '700', 'center');
      ctx.restore();
    } else if (tool.kind === 'sprinkler') {
      // A silver sprinkler can with a wide rose head.
      ctx.save();
      ctx.translate(armX + 10 * dir, 2);
      ctx.fillStyle = '#8a97a3';
      rr(-11, -10, 22, 18, 5); ctx.fill();
      ctx.fillStyle = '#6e7a85';
      rr(-11, -10, 22, 5, 5); ctx.fill();
      ctx.strokeStyle = '#8a97a3'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(20, -8); ctx.stroke();
      circle(22, -9, 5, '#5d6a75');
      ctx.fillStyle = '#4db2e8';
      circle(24, -14, 2, '#4db2e8');
      circle(27, -11, 2, '#4db2e8');
      ctx.restore();
    } else if (tool.kind === 'scarecrow') {
      // A mini scarecrow held upright: pole, straw hat, green shirt.
      ctx.save();
      ctx.translate(armX + 10 * dir, 2);
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(12, -6); ctx.stroke();
      ctx.fillStyle = '#4a7d3a';
      rr(-9, -12, 18, 14, 4); ctx.fill();
      circle(0, -18, 6, '#f0c49a');
      ctx.fillStyle = '#e8c33c';
      ellipse(0, -22, 10, 3, '#e8c33c');
      ctx.restore();
    } else if (tool.kind === 'compost') {
      // A green sack of compost with a leaf mark.
      ctx.save();
      ctx.translate(armX + 10 * dir, 4);
      ctx.fillStyle = '#5da83c';
      ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(9, -12); ctx.lineTo(12, 8); ctx.lineTo(-12, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2f8f3a';
      ctx.fillRect(-9, -13, 18, 4);
      ctx.fillStyle = '#fff';
      text('🌱', 0, 0, 11, '#fff', '700', 'center');
      ctx.restore();
    } else if (tool.kind === 'goldenCan') {
      // A golden watering can with golden droplets.
      ctx.save();
      ctx.translate(armX + 10 * dir, 2);
      ctx.fillStyle = '#ffd23e';
      rr(-11, -10, 22, 18, 5); ctx.fill();
      ctx.fillStyle = '#e8a91c';
      rr(-11, -10, 22, 5, 5); ctx.fill();
      ctx.strokeStyle = '#e8a91c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(20, -8); ctx.stroke();
      circle(22, -9, 5, '#b8860b');
      ctx.fillStyle = '#ffd23e';
      circle(24, -14, 2.5, '#ffd23e');
      circle(27, -11, 2.5, '#ffd23e');
      circle(25, -18, 2, '#fff3b0');
      ctx.restore();
    } else if (tool.kind === 'greenhouse') {
      // A mini glasshouse held upright: transparent panes + frame.
      ctx.save();
      ctx.translate(armX + 10 * dir, 2);
      ctx.fillStyle = 'rgba(191,232,255,0.55)';
      rr(-12, -16, 24, 24, 4); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      rr(-12, -16, 24, 24, 4); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-12, -4); ctx.lineTo(12, -4); ctx.stroke();
      ctx.restore();
    } else {
      // Harvest basket with a few crops.
      ctx.fillStyle = '#a9804f';
      ctx.beginPath(); ctx.moveTo(armX + 2 * dir, 0); ctx.lineTo(armX + 20 * dir, 0);
      ctx.lineTo(armX + 17 * dir, 14); ctx.lineTo(armX + 5 * dir, 14); ctx.closePath(); ctx.fill();
      circle(armX + 8 * dir, -3, 4, '#e23b2e');
      circle(armX + 14 * dir, -4, 4, '#ffd23e');
    }
    // Head + straw hat.
    circle(0, -24, 11, '#f0c49a');
    ctx.fillStyle = '#e8c33c';
    ellipse(0, -30, 19, 6, '#e8c33c');
    ctx.fillStyle = '#d9a521';
    ctx.beginPath(); ctx.arc(0, -31, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2f8f3a';
    ctx.fillRect(-10, -32, 20, 3);
    // Smile.
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(2 * dir, -22, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.restore();
  }

  // A weed: a dark, spiky tuft in the bed's bottom-left corner — clearly not a crop.
  function drawWeed(bed) {
    const bx = bed.x + 22;
    const by = bed.y + bed.h - 24;
    ctx.save();
    ctx.translate(bx, by);
    for (const [ang, len] of [[-0.9, 26], [-0.45, 32], [0, 36], [0.45, 30], [0.9, 24]]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#1d5c24';
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(0, -len); ctx.lineTo(4, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#2f7d32';
    circle(-8, -6, 3, '#2f7d32');
    circle(8, -4, 3, '#2f7d32');
    ctx.restore();
  }

  // A scarecrow standing on a bed: pole, spread arms, straw hat, green shirt.
  function drawScarecrowInBed(bed) {
    const sx = bed.x + bed.w / 2;
    const sy = bed.y + bed.h - 18;
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, sy - 52); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 30, sy - 34); ctx.lineTo(sx + 30, sy - 34); ctx.stroke();
    circle(sx, sy - 58, 11, '#f0c49a');
    ctx.fillStyle = '#e8c33c';
    ellipse(sx, sy - 65, 19, 5, '#e8c33c');
    ctx.fillStyle = '#4a7d3a';
    rr(sx - 17, sy - 48, 34, 30, 6); ctx.fill();
    // Straw poking out of the sleeves and collar.
    ctx.strokeStyle = '#e8c33c'; ctx.lineWidth = 2;
    for (const dx of [-30, -24, 24, 30]) {
      ctx.beginPath(); ctx.moveTo(sx + dx, sy - 34); ctx.lineTo(sx + dx * 1.15, sy - 26); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(sx - 6, sy - 48); ctx.lineTo(sx - 10, sy - 56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 6, sy - 48); ctx.lineTo(sx + 10, sy - 56); ctx.stroke();
  }

  // Birds: black bodies with flapping wings; perched birds fold their wings.
  // Drawn 1.3x with a light outline so they read against the dark soil.
  function drawBirds(state, time) {
    for (const bird of state.birds) {
      const perched = bird.phase === 'perch';
      const flap = perched ? 0.15 : Math.sin(bird.flap) * 0.7;
      ctx.save();
      ctx.translate(bird.x, bird.y);
      ctx.scale(1.3, 1.3);
      // Wings (behind the body).
      ctx.fillStyle = '#1e1e28';
      ctx.save(); ctx.rotate(-0.5 - flap); ctx.beginPath(); ctx.ellipse(-8, -2, 11, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      ctx.save(); ctx.rotate(0.5 + flap); ctx.beginPath(); ctx.ellipse(8, -2, 11, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      // Body + tail + beak + eye.
      ctx.fillStyle = '#26262f';
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#26262f';
      ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-20, 6); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f59a1b';
      ctx.beginPath(); ctx.moveTo(11, -2); ctx.lineTo(18, 1); ctx.lineTo(11, 3); ctx.closePath(); ctx.fill();
      circle(6, -3, 2, '#fff');
      ctx.restore();
      if (perched) {
        // A little "!" above a perched bird, so the threat reads at a glance.
        text('!', bird.x + 18, bird.y - 16, 16, '#ff5a3c', '800', 'center');
      }
    }
  }

  // Bees: small yellow-black bodies with white wings, plus a fading dotted trail.
  function drawBees(state, time) {
    for (const bee of state.bees) {
      // Trail (fading dots, oldest first).
      for (let i = 0; i < bee.trail.length; i += 1) {
        const p = bee.trail[i];
        ctx.save();
        ctx.globalAlpha = (i / bee.trail.length) * 0.5;
        circle(p.x, p.y, 2, '#ffd23e');
        ctx.restore();
      }
      ctx.save();
      ctx.translate(bee.x, bee.y);
      // Wings.
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(-3, -6, 5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(3, -6, 5, 3, 0.5, 0, Math.PI * 2); ctx.fill();
      // Body: yellow with two black stripes; head + stinger.
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#26262f';
      ctx.fillRect(-2, -6, 3, 12);
      ctx.fillRect(3, -5, 3, 10);
      circle(-8, 0, 3, '#26262f');
      ctx.restore();
      if (bee.phase === 'land') {
        // A tiny sparkle over a working bee, so the boost reads at a glance.
        ctx.save();
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 6);
        text('✦', bee.x + 12, bee.y - 12, 12, '#ffd23e', '800', 'center');
        ctx.restore();
      }
    }
  }

  // Day/night tint over the garden (not the UI): dusk warms the field, night
  // darkens it and brings out fireflies and the garden lamps.
  function drawDayNight(state, time) {
    const phase = dayPhaseOf(state.dayTime);
    const fx = SIDEBAR.w; const fy = TOPBAR.h;
    const fw = FIELD.width - SIDEBAR.w; const fh = FIELD.height - TOPBAR.h;
    if (phase === 'dusk') {
      ctx.fillStyle = 'rgba(255,140,60,0.12)';
      ctx.fillRect(fx, fy, fw, fh);
    } else if (phase === 'night') {
      ctx.fillStyle = 'rgba(10,20,60,0.35)';
      ctx.fillRect(fx, fy, fw, fh);
      // Fireflies drifting over the garden.
      for (let i = 0; i < 12; i += 1) {
        const px = fx + ((i * 197.3 + time * 14) % (fw - 40)) + 20;
        const py = fy + ((i * 131.7 + time * 9) % (fh - 60)) + 30;
        const glow = 0.35 + 0.35 * Math.sin(time * 2.4 + i * 1.9);
        ctx.save();
        ctx.globalAlpha = glow;
        circle(px, py, 3, '#d8f79a');
        ctx.globalAlpha = glow * 0.3;
        circle(px, py, 8, '#d8f79a');
        ctx.restore();
      }
      // Two garden lamps glowing at the fence corners.
      for (const [lx, ly] of [[GRID.x - 18, GRID.y - 18], [GRID.x + GRID.cols * (GRID.bedW + GRID.gapX) + 18, GRID.y - 18]]) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        circle(lx, ly, 26, '#ffd23e');
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#3a3a3a';
        ctx.fillRect(lx - 2, ly, 4, 16);
        circle(lx, ly, 7, '#ffe98a');
        ctx.restore();
      }
    }
  }

  function drawBed(bed, hoverBed, time) {
    const moist = bed.moisture > 30;
    const grad = ctx.createLinearGradient(bed.x, bed.y, bed.x, bed.y + bed.h);
    grad.addColorStop(0, moist ? '#6b4423' : '#9a6a3d');
    grad.addColorStop(1, moist ? '#4e3018' : '#7a4e28');
    ctx.fillStyle = grad;
    rr(bed.x, bed.y, bed.w, bed.h, 12); ctx.fill();
    ctx.strokeStyle = PALETTE.soilEdge; ctx.lineWidth = 3; ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3;
    for (let i = 1; i <= 3; i += 1) {
      const y = bed.y + (bed.h / 4) * i;
      ctx.beginPath(); ctx.moveTo(bed.x + 10, y); ctx.lineTo(bed.x + bed.w - 10, y); ctx.stroke();
    }
    // Speckles (deterministic per bed).
    for (const s of bed.speckles) {
      circle(bed.x + s.x * bed.w, bed.y + s.y * bed.h, s.r, s.dark ? 'rgba(0,0,0,0.20)' : 'rgba(255,235,200,0.14)');
    }
    if (bed.weed) drawWeed(bed);
    if (bed.crop) drawPlant(bed, time);
    if (bed.scarecrow) drawScarecrowInBed(bed);
    if (bed.greenhouse) {
      // Glasshouse: a translucent glass panel over the bed (the crop shows
      // through it), with pane frames and shine streaks.
      ctx.save();
      ctx.fillStyle = 'rgba(191,232,255,0.30)';
      rr(bed.x + 4, bed.y + 4, bed.w - 8, bed.h - 8, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
      rr(bed.x + 4, bed.y + 4, bed.w - 8, bed.h - 8, 12); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(bed.x + bed.w / 2, bed.y + 4); ctx.lineTo(bed.x + bed.w / 2, bed.y + bed.h - 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bed.x + 4, bed.y + bed.h / 2); ctx.lineTo(bed.x + bed.w - 4, bed.y + bed.h / 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bed.x + 24, bed.y + bed.h - 16); ctx.lineTo(bed.x + 64, bed.y + 16); ctx.stroke();
      ctx.restore();
    }
    // Moisture bar.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(bed.x + 10, bed.y + bed.h - 12, bed.w - 20, 6, 3); ctx.fill();
    ctx.fillStyle = bed.moisture > 30 ? PALETTE.water : '#e8a91c';
    rr(bed.x + 10, bed.y + bed.h - 12, (bed.w - 20) * (bed.moisture / 100), 6, 3); ctx.fill();
    if (bed.crop && bed.moisture <= 30) {
      text('💧', bed.x + bed.w - 16, bed.y + 18, 15, '#fff', '700', 'center');
    }
    if (bed.fertilized > 0) {
      // Fertilized: golden dashed border + a small fertilizer mark.
      ctx.save();
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 5]);
      rr(bed.x + 3, bed.y + 3, bed.w - 6, bed.h - 6, 12); ctx.stroke();
      ctx.restore();
      text('🧪', bed.x + bed.w - 16, bed.y + bed.h - 26, 14, '#fff', '700', 'center');
    } else if (bed.composted > 0) {
      // Composted: green dashed border + a small compost mark.
      ctx.save();
      ctx.strokeStyle = '#7ed957'; ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 5]);
      rr(bed.x + 3, bed.y + 3, bed.w - 6, bed.h - 6, 12); ctx.stroke();
      ctx.restore();
      text('🌱', bed.x + bed.w - 16, bed.y + bed.h - 26, 14, '#fff', '700', 'center');
    }
    if (hoverBed === bed) {
      ctx.save();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      rr(bed.x - 2, bed.y - 2, bed.w + 4, bed.h + 4, 14); ctx.stroke();
      ctx.restore();
    }
  }

  function drawTopBar(state, best) {
    ctx.fillStyle = '#3a5a2e';
    ctx.fillRect(0, 0, FIELD.width, TOPBAR.h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, TOPBAR.h - 6, FIELD.width, 6);
    text('🌱 GARDEN KEEPER', 18, 26, 26, '#fff8e7', '800');
    text('Tanam • Siram • Panen', 18, 50, 13, '#cfe8b0', '600');
    // Score + coins.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    rr(330, 10, 150, 44, 10); ctx.fill();
    text('SKOR', 344, 24, 11, '#cfe8b0', '700');
    text(String(state.score), 344, 44, 22, '#fff', '800');
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    rr(492, 10, 130, 44, 10); ctx.fill();
    text('🪙 KOIN', 506, 24, 11, '#ffe9a0', '700');
    text(String(state.coins), 506, 44, 22, '#ffe9a0', '800');
    text(`Terbaik ${Math.max(best, state.best)}`, 640, 24, 13, '#cfe8b0', '600');
    // Level + XP (progress inside the current level).
    const xpTarget = state.level * XP.perLevel;
    text(`Lv ${state.level}  •  ${state.xp}/${xpTarget} XP`, 640, 44, 11, '#ffe9a0', '700');
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(640, 52, 120, 5, 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    rr(640, 52, 120 * Math.min(1, state.xp / xpTarget), 5, 2); ctx.fill();
    // Season calendar (right side).
    const s = SEASONS[state.seasonIndex];
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    rr(820, 8, 442, 48, 10); ctx.fill();
    const dayInSeason = ((state.day - 1) % SEASON_DAYS) + 1;
    text(`${s.icon} ${s.name}`, 836, 24, 16, '#fff', '800');
    text(`Hari ke-${state.day}  •  hari ${dayInSeason}/${SEASON_DAYS}`, 836, 44, 12, '#d9ead0', '600');
    // Tomorrow's weather forecast (storms are warned in a warm colour).
    const w = WEATHER[state.weatherTomorrow];
    text(`Besok ${w.icon} ${w.label}`, 970, 44, 12, state.weatherTomorrow === 'storm' ? '#ffb3a0' : '#d9ead0', '700');
    // Sun / dusk / moon icon for the time of day.
    const phaseIcon = dayPhaseOf(state.dayTime) === 'night' ? '🌙' : dayPhaseOf(state.dayTime) === 'dusk' ? '🌇' : '☀️';
    text(phaseIcon, 1080, 33, 16, '#fff', '700', 'center');
    // Four season chips.
    for (let i = 0; i < 4; i += 1) {
      const cx = 1120 + i * 34;
      const cur = i === state.seasonIndex;
      ctx.fillStyle = cur ? '#ffd23e' : 'rgba(255,255,255,0.18)';
      circle(cx, 32, cur ? 14 : 11, cur ? '#ffd23e' : 'rgba(255,255,255,0.18)');
      text(SEASONS[i].icon, cx, 33, cur ? 15 : 12, '#2e2a1e', '700', 'center');
    }
    // Day progress bar.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(836, 52, 180, 4, 2); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    rr(836, 52, 180 * (state.dayTime / DAY_SECONDS), 4, 2); ctx.fill();
  }

  function drawSidebar(state) {
    const L = sidebarLayout();
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(SIDEBAR.x, SIDEBAR.y, SIDEBAR.w, SIDEBAR.h);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(SIDEBAR.w - 4, SIDEBAR.y, 4, SIDEBAR.h);
    text('ALAT', 16, 84, 13, PALETTE.muted, '800');
    // Tool buttons: water + harvest + weed.
    const tools = [
      { id: 'water', label: '💧 Siram' },
      { id: 'harvest', label: '🧺 Panen' },
      { id: 'weed', label: '🌿 Cabut' },
    ];
    tools.forEach((t, i) => {
      const r = L.toolBtn(i);
      const sel = state.tool === t.id;
      ctx.fillStyle = sel ? '#2f8f3a' : '#efe3c2';
      rr(r.x, r.y, r.w, r.h, 10); ctx.fill();
      ctx.strokeStyle = sel ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
      text(t.label, r.x + r.w / 2, r.y + r.h / 2, 12, sel ? '#fff' : PALETTE.ink, '700', 'center');
    });
    // Fertilizer + sprinkler row: label selects the tool, + button buys one.
    const fl = L.fertLabel();
    ctx.fillStyle = state.tool === 'fertilizer' ? '#2f8f3a' : '#efe3c2';
    rr(fl.x, fl.y, fl.w, fl.h, 9); ctx.fill();
    ctx.strokeStyle = state.tool === 'fertilizer' ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
    text(`🧪 Pupuk ×${state.fertilizer}`, fl.x + fl.w / 2, fl.y + fl.h / 2, 11, state.tool === 'fertilizer' ? '#fff' : PALETTE.ink, '700', 'center');
    const fb = L.fertBuy();
    ctx.fillStyle = '#e8a91c';
    rr(fb.x, fb.y, fb.w, fb.h, 8); ctx.fill();
    text(`+${FERTILIZER.cost}🪙`, fb.x + fb.w / 2, fb.y + fb.h / 2, 11, '#fff', '800', 'center');
    const sl = L.sprinklerLabel();
    ctx.fillStyle = state.tool === 'sprinkler' ? '#2f8f3a' : '#efe3c2';
    rr(sl.x, sl.y, sl.w, sl.h, 9); ctx.fill();
    ctx.strokeStyle = state.tool === 'sprinkler' ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
    text(`🚿 ×${state.sprinklers}`, sl.x + sl.w / 2, sl.y + sl.h / 2, 11, state.tool === 'sprinkler' ? '#fff' : PALETTE.ink, '700', 'center');
    const sb = L.sprinklerBuy();
    const sprinklerPrice = state.level >= XP.sprinklerDiscountLevel ? Math.ceil(SPRINKLER.cost / 2) : SPRINKLER.cost;
    ctx.fillStyle = '#e8a91c';
    rr(sb.x, sb.y, sb.w, sb.h, 8); ctx.fill();
    text(`+${sprinklerPrice}🪙`, sb.x + sb.w / 2, sb.y + sb.h / 2, 11, '#fff', '800', 'center');
    // Compost + scarecrow row: compost is earned (no buy), scarecrow is bought.
    const cl = L.compostLabel();
    ctx.fillStyle = state.tool === 'compost' ? '#2f8f3a' : '#efe3c2';
    rr(cl.x, cl.y, cl.w, cl.h, 8); ctx.fill();
    ctx.strokeStyle = state.tool === 'compost' ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
    text(`🌱 Kompos ×${state.compost}`, cl.x + cl.w / 2, cl.y + cl.h / 2, 11, state.tool === 'compost' ? '#fff' : PALETTE.ink, '700', 'center');
    const sc = L.scarecrowLabel();
    ctx.fillStyle = state.tool === 'scarecrow' ? '#2f8f3a' : '#efe3c2';
    rr(sc.x, sc.y, sc.w, sc.h, 8); ctx.fill();
    ctx.strokeStyle = state.tool === 'scarecrow' ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
    text(`🧍 Orangan ×${state.scarecrows}`, sc.x + sc.w / 2, sc.y + sc.h / 2, 11, state.tool === 'scarecrow' ? '#fff' : PALETTE.ink, '700', 'center');
    const scb = L.scarecrowBuy();
    ctx.fillStyle = '#e8a91c';
    rr(scb.x, scb.y, scb.w, scb.h, 8); ctx.fill();
    text(`+${SCARECROW.cost}🪙`, scb.x + scb.w / 2, scb.y + scb.h / 2, 10, '#fff', '800', 'center');
    // Greenhouse + golden-can row: greenhouse label selects the tool, + buys
    // one; the golden can is bought once, then its label selects the tool.
    const gl = L.ghLabel();
    ctx.fillStyle = state.tool === 'greenhouse' ? '#2f8f3a' : '#efe3c2';
    rr(gl.x, gl.y, gl.w, gl.h, 8); ctx.fill();
    ctx.strokeStyle = state.tool === 'greenhouse' ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
    text(`🏠 Rumah Kaca ×${state.greenhouses}`, gl.x + gl.w / 2, gl.y + gl.h / 2, 10, state.tool === 'greenhouse' ? '#fff' : PALETTE.ink, '700', 'center');
    const gb = L.ghBuy();
    ctx.fillStyle = '#e8a91c';
    rr(gb.x, gb.y, gb.w, gb.h, 8); ctx.fill();
    text(`+${GREENHOUSE.cost}🪙`, gb.x + gb.w / 2, gb.y + gb.h / 2, 10, '#fff', '800', 'center');
    const kl = L.goldenLabel();
    ctx.fillStyle = state.tool === 'goldenCan' ? '#2f8f3a' : '#efe3c2';
    rr(kl.x, kl.y, kl.w, kl.h, 8); ctx.fill();
    ctx.strokeStyle = state.tool === 'goldenCan' ? '#1d5c24' : '#d8c49a'; ctx.lineWidth = 2; ctx.stroke();
    text('🪾 Kendi', kl.x + kl.w / 2, kl.y + kl.h / 2, 10, state.tool === 'goldenCan' ? '#fff' : PALETTE.ink, '700', 'center');
    const kb = L.goldenBuy();
    ctx.fillStyle = state.goldenCan ? '#2f8f3a' : '#e8a91c';
    rr(kb.x, kb.y, kb.w, kb.h, 8); ctx.fill();
    text(state.goldenCan ? '✓' : `+${GOLDEN_CAN.cost}🪙`, kb.x + kb.w / 2, kb.y + kb.h / 2, 10, '#fff', '800', 'center');
    CROP_ORDER.forEach((id, i) => {
      const crop = CROPS[id];
      const r = L.card(i);
      const locked = state.level < (CROP_UNLOCK[id] ?? 1);
      const sel = !locked && state.tool === `seed${id[0].toUpperCase()}${id.slice(1)}`;
      const owned = state.seeds[id];
      ctx.fillStyle = locked ? '#e8e0d0' : sel ? '#e3f2d8' : '#fff';
      rr(r.x, r.y, r.w, r.h, 10); ctx.fill();
      ctx.strokeStyle = locked ? '#c9bda0' : sel ? '#2f8f3a' : '#d8c49a'; ctx.lineWidth = sel ? 3 : 2; ctx.stroke();
      // Mini plant icon.
      circle(r.x + 20, r.y + 17, 8, crop.colour);
      ellipse(r.x + 20, r.y + 9, 7, 3.5, crop.leaf);
      if (locked) {
        text(`${i + 1}. ${crop.name}`, r.x + 36, r.y + 10, 12, '#8a7a5c', '800');
        text(`🔒 Terbuka di Lv ${CROP_UNLOCK[id]}`, r.x + 36, r.y + 24, 10, '#8a7a5c', '600');
      } else {
        // Name on the first line; growth time, points and TODAY's market
        // price (with its day-to-day arrow) on the second line, so a long
        // name can never run into the seed-count circle on the right.
        const p = state.prices[id];
        const arrow = p.price > p.prev ? '▲' : p.price < p.prev ? '▼' : '•';
        const arrowColour = p.price > p.prev ? '#2f8f3a' : p.price < p.prev ? '#c0392b' : '#8a7a5c';
        text(`${i + 1}. ${crop.name}`, r.x + 36, r.y + 10, 12, PALETTE.ink, '800');
        text(`${crop.growSeconds} dtk  •  ⭐ ${crop.points}`, r.x + 36, r.y + 24, 10, PALETTE.muted, '600');
        const infoW = ctx.measureText(`${crop.growSeconds} dtk  •  ⭐ ${crop.points}`).width;
        text(`${p.price}🪙`, r.x + 36 + infoW + 6, r.y + 24, 10, '#8a6a3e', '800');
        text(arrow, r.x + 36 + infoW + 6 + ctx.measureText(`${p.price}🪙`).width + 3, r.y + 24, 10, arrowColour, '800');
      }
      // Owned count + buy button.
      const b = L.buy(i);
      ctx.fillStyle = locked ? '#b0a488' : owned > 0 ? '#2f8f3a' : '#c0392b';
      circle(r.x + r.w - 56, r.y + 17, 10, locked ? '#b0a488' : owned > 0 ? '#2f8f3a' : '#c0392b');
      text(locked ? '🔒' : String(owned), r.x + r.w - 56, r.y + 18, locked ? 9 : 11, '#fff', '800', 'center');
      ctx.fillStyle = locked ? '#c9bda0' : '#e8a91c';
      rr(b.x, b.y, b.w, b.h, 8); ctx.fill();
      text(`+${crop.seedCost}🪙`, b.x + b.w / 2, b.y + b.h / 2, 10, '#fff', '800', 'center');
    });
    // Harvest store (two-column grid) + the sell button.
    const hy = L.harvestY;
    text('PANEN', 16, hy, 13, PALETTE.muted, '800');
    let total = 0;
    let totalValue = 0;
    CROP_ORDER.forEach((id) => {
      total += state.harvest[id];
      totalValue += state.harvest[id] * state.prices[id].price;
    });
    text(`Total: ${total}`, 80, hy, 12, PALETTE.muted, '700');
    const sell = L.sellBtn();
    ctx.fillStyle = total > 0 ? '#e8a91c' : '#c9bda0';
    rr(sell.x, sell.y, sell.w, sell.h, 8); ctx.fill();
    text(total > 0 ? `💰 JUAL ${totalValue}🪙` : '💰 JUAL', sell.x + sell.w / 2, sell.y + sell.h / 2, 11, '#fff', '800', 'center');
    CROP_ORDER.forEach((id, i) => {
      const cell = L.harvestCell(i);
      circle(cell.x + 8, cell.y, 6, CROPS[id].colour);
      // Short name (MATAHARI, STROBERI, ...) so the count never collides.
      text(CROPS[id].short, cell.x + 20, cell.y, 11, PALETTE.ink, '700');
      text(`× ${state.harvest[id]}`, cell.x + 118, cell.y, 11, PALETTE.ink, '800', 'right');
    });
    text(`Tanam ${state.stats.planted}  •  Siram ${state.stats.watered}  •  Gulma ${state.stats.weeded}  •  🐦 ${state.stats.birdsShooed}`, 16, L.statsY, 11, PALETTE.muted, '600');
    // Daily quest box.
    const q = state.quest;
    if (q) {
      const qy = L.questY;
      const qh = L.questH;
      ctx.fillStyle = q.done ? '#e3f2d8' : '#fff3d6';
      rr(16, qy, 248, qh, 10); ctx.fill();
      ctx.strokeStyle = q.done ? '#2f8f3a' : '#e8a91c'; ctx.lineWidth = 2; ctx.stroke();
      if (q.done) {
        text('🎯 MISI SELESAI! ✅', 24, qy + 14, 12, '#2f8f3a', '800');
        text(`+${QUESTS.reward} koin — misi baru besok`, 24, qy + 31, 11, PALETTE.muted, '600');
      } else {
        text(`🎯 MISI: ${q.text}`, 24, qy + 13, 12, PALETTE.ink, '800');
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        rr(24, qy + 22, 150, 8, 4); ctx.fill();
        ctx.fillStyle = '#e8a91c';
        rr(24, qy + 22, 150 * Math.min(1, q.progress / q.target), 8, 4); ctx.fill();
        text(`${q.progress}/${q.target}`, 182, qy + 26, 11, PALETTE.ink, '800');
        text(`🎁 +${QUESTS.reward}🪙`, 216, qy + 26, 11, '#8a6a3e', '800');
      }
    }
    // Achievements panel: unlocked badges (icon + short name) in a 2-column
    // grid; locked ones are greyed out.
    const achCount = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).length;
    text(`🏆 PENCAPAIAN  ${achCount}/6`, 16, L.achY, 12, PALETTE.muted, '800');
    ACHIEVEMENTS.forEach((a, i) => {
      const cell = L.achCell(i);
      const got = !!state.achievements[a.id];
      circle(cell.x + 6, cell.y, 4, got ? '#2f8f3a' : '#c9bda0');
      text(`${a.icon} ${a.short}`, cell.x + 14, cell.y, 10, got ? PALETTE.ink : '#a89878', got ? '700' : '600');
    });
  }

  function drawBackground(state, time) {
    const s = SEASONS[state.seasonIndex];
    const grad = ctx.createLinearGradient(0, TOPBAR.h, 0, FIELD.height);
    grad.addColorStop(0, s.grass);
    grad.addColorStop(1, '#5da83c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, TOPBAR.h, FIELD.width, FIELD.height - TOPBAR.h);
    // Sky band above the beds: its colour changes with the season and the
    // time of day (bright by day, orange at dusk, dark blue at night).
    const phase = dayPhaseOf(state.dayTime);
    ctx.fillStyle = phase === 'night' ? '#1a2a4a' : phase === 'dusk' ? '#e88a4a' : s.sky;
    ctx.fillRect(SIDEBAR.w, TOPBAR.h, FIELD.width - SIDEBAR.w, GRID.y - TOPBAR.h);
    if (phase === 'night') {
      // Stars in the night sky band.
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 14; i += 1) {
        const sx = SIDEBAR.w + 30 + ((i * 173.3) % (FIELD.width - SIDEBAR.w - 60));
        const sy = TOPBAR.h + 6 + ((i * 41.7) % 22);
        ctx.beginPath(); ctx.arc(sx, sy, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      // The moon.
      const moonX = 1210; const moonY = 80;
      const mglow = ctx.createRadialGradient(moonX, moonY, 4, moonX, moonY, 40);
      mglow.addColorStop(0, 'rgba(242,234,216,0.8)');
      mglow.addColorStop(1, 'rgba(242,234,216,0)');
      ctx.fillStyle = mglow;
      ctx.fillRect(moonX - 40, moonY - 40, 80, 80);
      circle(moonX, moonY, 13, '#f2ead8');
      circle(moonX - 4, moonY - 3, 3, '#d8cbb0');
      circle(moonX + 5, moonY + 4, 2.5, '#d8cbb0');
    } else {
      // Sun in the sky band (low and orange at dusk).
      const sunX = 1210; const sunY = phase === 'dusk' ? 90 : 80;
      const sunColour = phase === 'dusk' ? '#ff9a3d' : '#ffdf5e';
      const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 42);
      glow.addColorStop(0, 'rgba(255,236,140,0.9)');
      glow.addColorStop(1, 'rgba(255,236,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sunX - 42, sunY - 42, 84, 84);
      circle(sunX, sunY, 14, sunColour);
    }
    // Drifting clouds in the sky band.
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * (8 + i * 4) + i * 380 + 340) % (FIELD.width - SIDEBAR.w + 200)) + SIDEBAR.w - 100;
      const cy = 80;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ellipse(cx, cy, 34, 9, 'rgba(255,255,255,0.9)');
      ellipse(cx - 20, cy + 3, 18, 7, 'rgba(255,255,255,0.9)');
      ellipse(cx + 20, cy + 3, 20, 7, 'rgba(255,255,255,0.9)');
    }
    // Grass texture dots.
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 137.5) % FIELD.width);
      const y = TOPBAR.h + ((i * 89.3) % (FIELD.height - TOPBAR.h));
      ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
    }
    // Fence around the garden plot.
    const fx = GRID.x - 18; const fy = GRID.y - 18;
    const fw = GRID.cols * (GRID.bedW + GRID.gapX) - GRID.gapX + 36;
    const fh = GRID.rows * (GRID.bedH + GRID.gapY) - GRID.gapY + 36;
    ctx.strokeStyle = PALETTE.fence; ctx.lineWidth = 8;
    ctx.strokeRect(fx, fy, fw, fh);
    ctx.strokeStyle = PALETTE.fenceDark; ctx.lineWidth = 2;
    for (let x = fx; x <= fx + fw; x += 46) {
      ctx.beginPath(); ctx.moveTo(x, fy - 6); ctx.lineTo(x, fy + 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, fy + fh - 10); ctx.lineTo(x, fy + fh + 6); ctx.stroke();
    }
      // Stone path from the bottom to the beds.
    ctx.fillStyle = PALETTE.path;
    for (let i = 0; i < 2; i += 1) {
      ellipse(GRID.x + 90, 656 + i * 14, 26, 7, PALETTE.path);
    }
    // Flowers along the fence.
    for (let i = 0; i < 8; i += 1) {
      const fx2 = GRID.x - 8 + i * 128;
      const fy2 = GRID.y + GRID.rows * (GRID.bedH + GRID.gapY) + 44;
      const colours = ['#ff6b9d', '#ffd23e', '#c77dff', '#ff8a5c'];
      circle(fx2, fy2, 5, colours[i % 4]);
      circle(fx2, fy2, 2, '#fff');
    }
    // Scarecrow in the top-right corner of the garden.
    const sx = GRID.x + GRID.cols * (GRID.bedW + GRID.gapX) - 40;
    const sy = GRID.y + GRID.rows * (GRID.bedH + GRID.gapY) + 46;
    ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, sy - 26); ctx.lineTo(sx, sy + 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx - 18, sy - 12); ctx.lineTo(sx + 18, sy - 12); ctx.stroke();
    circle(sx, sy - 30, 9, '#f0c49a');
    ctx.fillStyle = '#e8c33c';
    ellipse(sx, sy - 36, 15, 4, '#e8c33c');
    ctx.fillStyle = '#4a7d3a';
    rr(sx - 14, sy - 22, 28, 20, 5); ctx.fill();
    // Butterflies.
    const butterflyColours = ['#ff9ecf', '#8ecbff', '#ffd23e'];
    for (let i = 0; i < 3; i += 1) {
      const bx = 420 + Math.sin(time * 0.7 + i * 2.4) * 90 + i * 260;
      const by = 130 + Math.cos(time * 1.1 + i * 1.7) * 22;
      const flap = Math.sin(time * 14 + i * 3) * 0.5;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = butterflyColours[i];
      ctx.beginPath(); ctx.ellipse(-4, 0, 6, 4 + flap * 3, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4, 0, 6, 4 - flap * 3, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'drop') {
        ctx.fillStyle = `rgba(77,178,232,${a})`;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size * 0.6, p.size, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'sparkle') {
        ctx.fillStyle = `rgba(255,210,62,${a})`;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 3);
        ctx.fillRect(-p.size, -1, p.size * 2, 2);
        ctx.fillRect(-1, -p.size, 2, p.size * 2);
        ctx.restore();
      } else if (p.kind === 'coin') {
        circle(p.x, p.y, p.size, `rgba(232,169,28,${a})`);
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size - 1.5, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'star') {
        // A gold four-point star that spins as it floats up.
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 4);
        ctx.fillStyle = `rgba(255,210,62,${a})`;
        ctx.fillRect(-p.size, -1.5, p.size * 2, 3);
        ctx.fillRect(-1.5, -p.size, 3, p.size * 2);
        ctx.restore();
        circle(p.x, p.y, p.size * 0.35, `rgba(255,255,255,${a})`);
      } else {
        ctx.fillStyle = `rgba(111,191,90,${a})`;
        ellipse(p.x, p.y, p.size, p.size * 0.6, `rgba(111,191,90,${a})`);
      }
    }
  }

  function drawRain(state) {
    if (!state.rain.active) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(140,190,235,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 90; i += 1) {
      const x = ((i * 211.7 + state.time * 320) % (FIELD.width + 40)) - 20;
      const y = ((i * 97.3 + state.time * 520) % (FIELD.height - TOPBAR.h)) + TOPBAR.h;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 14); ctx.stroke();
    }
    // Splashes where the drops land.
    ctx.fillStyle = 'rgba(140,190,235,0.45)';
    for (let i = 0; i < 14; i += 1) {
      const x = ((i * 317.7 + state.time * 260) % (FIELD.width - 40)) + 20;
      const y = 640 + ((i * 53.3 + state.time * 40) % 56);
      const r = 3 + ((i * 7 + Math.floor(state.time * 6)) % 3);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawOverlays(state, screen, best) {
    // Toasts.
    state.toasts.forEach((t, i) => {
      const a = Math.min(1, t.life / 0.6, (t.max - t.life) / 0.25 + 0.4);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, a));
      const w = ctx.measureText(t.text).width + 30;
      ctx.fillStyle = 'rgba(46,42,30,0.85)';
      rr(FIELD.width / 2 - 260, 76 + i * 36, 520, 30, 15); ctx.fill();
      text(t.text, FIELD.width / 2, 92 + i * 36, 14, '#fff8e7', '700', 'center');
      ctx.restore();
    });
    // Hint line.
    if (state.hint) {
      ctx.fillStyle = 'rgba(46,42,30,0.8)';
      rr(FIELD.width / 2 - 200, 652, 400, 26, 13); ctx.fill();
      text(state.hint, FIELD.width / 2, 665, 13, '#ffe9a0', '700', 'center');
    }
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(30,45,20,0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#fff8e7';
      rr(290, 130, 700, 420, 20); ctx.fill();
      ctx.strokeStyle = '#2f8f3a'; ctx.lineWidth = 4; ctx.stroke();
      text('🌱 GARDEN KEEPER', 640, 180, 52, '#2f8f3a', '800', 'center');
      text('Kebun kecilmu sendiri — tanam, siram, panen, ulangi.', 640, 224, 18, PALETTE.ink, '600', 'center');
      text('8 tanaman • 4 musim • burung • pasar • siang/malam • level • lebah • rumah kaca • cuaca • pencapaian', 640, 252, 14, PALETTE.muted, '600', 'center');
      const lines = [
        '🖱️  Klik bedeng untuk memakai alat yang dipilih',
        '1–8  Pilih benih (8 jenis, terbuka seiring level)',
        'W  Siram  •  H  Panen  •  C  Cabut  •  F  Pupuk  •  R  Sprinkler  •  S  Orangan  •  K  Kompos',
        'G  Rumah kaca  •  U  Kendi emas (siram 3 bedeng)  •  J  Jual panen',
        '🐦  Burung memakan tanaman matang — klik burung untuk mengusir!',
        '🐝  Lebah membantu bunga tumbuh 1,5×  •  🏠  Rumah kaca tumbuh 2× terus',
        '🌧️  Ramalan cuaca besok di kalender  •  🏆  Pencapaian = +20 koin!',
      ];
      lines.forEach((line, i) => text(line, 640, 292 + i * 26, 16, PALETTE.ink, '600', 'center'));
      const pulse = 0.7 + 0.3 * Math.sin(Date.now() / 350);
      ctx.fillStyle = '#2f8f3a';
      rr(480, 470, 320, 48, 24); ctx.fill();
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
      rr(480, 470, 320, 48, 24); ctx.stroke();
      ctx.restore();
      text('KLIK / ENTER UNTUK MULAI', 640, 495, 18, '#fff', '800', 'center');
      if (best > 0) text(`Skor terbaik: ${best}`, 640, 540, 14, PALETTE.muted, '700', 'center');
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(30,45,20,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('⏸ JEDA', 640, 330, 48, '#fff', '800', 'center');
      text('Tekan P untuk melanjutkan', 640, 380, 18, '#d9ead0', '600', 'center');
    }
    // Bottom help bar.
    ctx.fillStyle = 'rgba(46,42,30,0.75)';
    ctx.fillRect(280, 692, FIELD.width - 280, 28);
    text('1–8 Benih  •  W Siram  •  H Panen  •  C Cabut  •  F Pupuk  •  R Sprinkler  •  S Orangan  •  K Kompos  •  G Rumah Kaca  •  U Kendi Emas  •  J Jual  •  P Jeda  •  M Suara', 640, 706, 11, '#fff8e7', '600', 'center');
  }

  function draw(state, screen, best, hoverBed) {
    const time = state.time;
    drawBackground(state, time);
    for (const bed of state.beds) drawBed(bed, hoverBed, time);
    const tool = TOOLS[state.tool];
    drawGardener(state.gardener, tool, time);
    drawBirds(state, time);
    drawBees(state, time);
    drawParticles(state);
    drawRain(state);
    drawDayNight(state, time);
    drawSidebar(state);
    drawTopBar(state, best);
    drawOverlays(state, screen, best);
  }

  return { draw };
}
