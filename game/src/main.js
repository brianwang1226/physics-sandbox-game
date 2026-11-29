// Wreckyard — a physics sandbox. The boot: size the canvas, build the
// world, run the fixed-step loop, and draw every frame. With ?shot= in the
// URL it poses one screenshot scene instead, draws it once and stops —
// that is how the screenshots in screenshots/ were taken.

import { VIEW_W, VIEW_H, STEP } from './config.js';
import { newWorld, buildStarTower, buildDominoes, stepWorld } from './world.js';
import { drawWorld } from './render.js';
import { attachInput } from './input.js';
import { poseScene } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '7') || 7;

if (shot) {
  // Screenshot mode: pose the scene, draw one frame, signal readiness.
  const world = poseScene(shot, seed);
  drawWorld(ctx, world);
  window.__shotReady = true;
} else {
  const world = newWorld(seed);
  buildStarTower(world);
  buildDominoes(world, 560);
  attachInput(canvas, world);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      stepWorld(world, STEP);
      acc -= STEP;
    }
    drawWorld(ctx, world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
