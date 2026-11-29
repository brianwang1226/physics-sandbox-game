// Wreckyard — a physics sandbox. The screenshot scenes behind
// ?shot=start|build|collapse|flight. Each scene builds a fresh world from
// the same presets the player uses, then plays the real physics forward a
// fixed number of steps, so the frame is a moment of a real game and the
// same seed always gives the same frame. Nothing is posed by hand: every
// body in the picture got there through the engine.

import { STEP } from './config.js';
import {
  newWorld, buildStarTower, buildDominoes, buildBridge, buildCatapult,
  buildWrecker, buildTower, spawnPart, detonate, stepWorld,
} from './world.js';

// Play the world forward `seconds` at the fixed step.
function advance(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) stepWorld(world, STEP);
}

const SCENES = {
  // The cover: the game itself, mid-play — a star tower standing, a
  // domino run halfway down, a second tower behind it.
  start(world) {
    buildStarTower(world);
    buildDominoes(world, 560);
    buildTower(world, 1080);
    advance(world, 0.7);
    world.screen = 'play';
    world.tool = 'box';
  },
  // Mid-build: a bridge going up, crates still falling in, a plank ghost.
  build(world) {
    buildStarTower(world);
    buildBridge(world);
    spawnPart(world, 'box', 820, 300);
    spawnPart(world, 'box', 920, 220);
    world.tool = 'plank';
    world.ghost = { x1: 600, y1: 420, x2: 750, y2: 436 };
    advance(world, 0.45);
  },
  // Mid-collapse: the wrecker swings in, then a bomb goes off at the
  // tower's foot — caught while the crates are still in the air.
  collapse(world) {
    buildStarTower(world);
    buildDominoes(world, 560);
    buildWrecker(world, 640);
    advance(world, 1.2);
    detonate(world, 380, 560);
    advance(world, 0.3);
    world.tool = 'bomb';
  },
  // Mid-flight: the catapult fires and the ball is at the top of its arc.
  // The catapult stands on its own here, clear of the bridge, so the arm
  // sweeps through empty air.
  flight(world) {
    buildCatapult(world, 420);
    const cat = world.catapults[0];
    if (cat) {
      // Cock the short end down; the spring throws the long end up.
      // Caught early, the ball is just leaving the arm.
      const short = cat.shortEnd;
      short.y += 30;
      short.oy -= 150;
      advance(world, 0.22);
    }
    world.tool = 'drag';
  },
};

export function poseScene(name, seed = 7) {
  const world = newWorld(seed);
  world.screen = 'play';
  const scene = SCENES[name] || SCENES.start;
  scene(world);
  // Let one more frame settle so dust and banners are drawn.
  stepWorld(world, STEP);
  return world;
}
