// Garden Keeper — keyboard and mouse input.
// Mouse: click a bed to use the selected tool; click a seed card to buy it.
// Keyboard: 1-8 pick a seed, W water, H harvest, C weed, F fertilizer,
// R sprinkler, S scarecrow, K compost, G greenhouse, U golden can, J sell
// harvest, arrows/A/D walk (S is the scarecrow tool, so down is arrows
// only), P pause, M mute, Enter start.

import { CROP_ORDER } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const keys = new Set();
  const queue = [];
  let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  function onKeyDown(e) {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'Enter' || k === ' ') queue.push(ACTION_CONFIRM);
    if (k === 'p' || k === 'Escape') queue.push(ACTION_PAUSE);
    if (k === 'm') queue.push(ACTION_MUTE);
    if (k === '1' || k === '2' || k === '3' || k === '4' || k === '5' || k === '6' || k === '7' || k === '8') queue.push(`seed:${CROP_ORDER[Number(k) - 1]}`);
    if (k === 'w') queue.push('tool:water');
    if (k === 'h') queue.push('tool:harvest');
    if (k === 'c') queue.push('tool:weed');
    if (k === 'f') queue.push('tool:fertilizer');
    if (k === 'r') queue.push('tool:sprinkler');
    if (k === 's') queue.push('tool:scarecrow');
    if (k === 'k') queue.push('tool:compost');
    if (k === 'g') queue.push('tool:greenhouse');
    if (k === 'u') queue.push('tool:goldenCan');
    if (k === 'j') queue.push('action:sell');
  }

  function onKeyUp(e) {
    keys.delete(keyName(e));
  }

  function canvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function onMouseMove(e) {
    const p = canvasPoint(e);
    mouse.x = p.x;
    mouse.y = p.y;
  }

  function onMouseDown(e) {
    const p = canvasPoint(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  }

  function onTouchStart(e) {
    const t = e.touches[0];
    if (!t) return;
    const p = canvasPoint(t);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('touchstart', onTouchStart, { passive: true });

  function moveVector() {
    let x = 0;
    let y = 0;
    if (keys.has('ArrowLeft') || keys.has('a')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) x += 1;
    if (keys.has('ArrowUp')) y -= 1;
    if (keys.has('ArrowDown')) y += 1;
    // WASD: W is the water tool and S is the scarecrow tool, so only A/D move
    // sideways (W and S are reserved); arrows move in all directions.
    if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  }

  function takeClick() {
    if (!mouse.clicked) return null;
    mouse.clicked = false;
    return { x: mouse.clickX, y: mouse.clickY };
  }

  function takeActions() {
    const out = queue.splice(0, queue.length);
    return out;
  }

  function hover() {
    return { x: mouse.x, y: mouse.y };
  }

  return { moveVector, takeClick, takeActions, hover };
}
