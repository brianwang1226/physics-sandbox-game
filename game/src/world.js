// Wreckyard — a physics sandbox. The world: what the player builds and
// what counts as winning. It owns the game state (the sim, the score, the
// banners, the particles), builds the presets, and checks the two goals:
// knock the gold star off its tower, and land a ball in the basket.

import {
  GROUND_Y, VIEW_W, STEP, GOAL_STAR_POINTS, GOAL_BASKET_POINTS, MAX_BODIES,
} from './config.js';
import { makeRandom } from './random.js';
import {
  makeSim, addBall, addBox, addPlank, addSeg, stepSim, blast, sweepDead,
  removeBody,
} from './physics.js';

const BASKET = { x: 1030, y: 560, w: 150, h: 108 };
const STAR_HOME = { x: 300, y: 300 };

export function newWorld(seed = 1) {
  const sim = makeSim();
  // The room: floor, two walls and a ceiling lip the balls cannot escape.
  addSeg(sim, -40, GROUND_Y, VIEW_W + 40, GROUND_Y);
  addSeg(sim, 0, -40, 0, GROUND_Y);
  addSeg(sim, VIEW_W, -40, VIEW_W, GROUND_Y);
  // The basket: a U of static bars on the right, open at the top.
  addSeg(sim, BASKET.x, BASKET.y, BASKET.x, BASKET.y + BASKET.h);
  addSeg(sim, BASKET.x, BASKET.y + BASKET.h, BASKET.x + BASKET.w, BASKET.y + BASKET.h);
  addSeg(sim, BASKET.x + BASKET.w, BASKET.y, BASKET.x + BASKET.w, BASKET.y + BASKET.h);
  return {
    sim, rng: makeRandom(seed), seed,
    screen: 'title', tool: 'box', score: 0, toppled: 0, baskets: 0,
    ghost: null, banner: null, bannerAt: 0,
    particles: [], catapults: [], wreckers: [],
    star: null, starTimer: 0, grabbed: null, mouse: { x: 0, y: 0, down: false },
  };
}

export function bodyCount(world) {
  return world.sim.balls.length + world.sim.shapes.length;
}

function say(world, text, sub = '') {
  world.banner = { text, sub };
  world.bannerAt = world.sim.time;
}

export function burst(world, x, y, color, n = 14, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const v = world.rng.range(speed * 0.25, speed);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80,
      life: world.rng.range(0.35, 0.8), max: 0.8, color,
      size: world.rng.range(2, 5),
    });
  }
}

// ---- presets: one click builds a whole scene to play with ----

export function buildTower(world, x = STAR_HOME.x, baseY = GROUND_Y) {
  const sim = world.sim;
  // A tower of aligned columns: every crate sits squarely on the crate
  // below it, never straddling a gap, so nothing wedges the row apart.
  const cols = [x - 66, x, x + 66];
  const rows = [3, 3, 3, 3, 1];
  let y = baseY;
  for (const count of rows) {
    const start = Math.floor((cols.length - count) / 2);
    for (let i = 0; i < count; i++) {
      addBox(sim, cols[start + i], y - 31, 58, 58, 0, 'wood');
    }
    // Rows sit 8 px clear of the row below: any less and the corner
    // circles (6 px across) start overlapped, and the links keep
    // re-creating the overlap, which boils the whole stack upward.
    y -= 66;
  }
  return y;
}

export function buildStarTower(world) {
  const topY = buildTower(world);
  // Rest the star right on the top crate (one pixel of clearance), so it
  // sits there until the player knocks it down.
  const star = addBall(world.sim, STAR_HOME.x, topY - 15, 17, 'gold');
  star.kind = 'star';
  world.star = star;
  return star;
}

export function buildDominoes(world, x = 520) {
  const sim = world.sim;
  for (let i = 0; i < 9; i++) {
    addBox(sim, x + i * 46, GROUND_Y - 42, 14, 84, 0, i % 2 ? 'ice' : 'wood');
  }
  // Tip the first one over: the run falls by itself.
  const first = sim.shapes[sim.shapes.length - 9];
  if (first) {
    for (const p of first.pts) p.ox -= 6;
  }
}

export function buildBridge(world) {
  const sim = world.sim;
  addSeg(sim, 560, 560, 700, 560);
  addSeg(sim, 830, 560, 970, 560);
  // Planks overlap both platforms by a few pixels so they cannot slip
  // through the gap.
  for (let i = 0; i < 3; i++) {
    addPlank(sim, 694 + i * 44, 556, 738 + i * 44, 556, 12, 'metal');
  }
  addBall(sim, 630, 520, 18, 'rubber');
}

export function buildCatapult(world, x = 880) {
  const sim = world.sim;
  const pivotY = GROUND_Y - 96;
  addSeg(sim, x - 46, GROUND_Y, x - 10, pivotY);
  addSeg(sim, x + 46, GROUND_Y, x + 10, pivotY);
  const arm = addPlank(sim, x - 150, pivotY - 26, x + 90, pivotY + 14, 14, 'wood');
  // A middle point on the arm, pinned to the pivot with a zero-length link,
  // so the arm swings around the pivot instead of sliding off it.
  const midPt = {
    x: (arm.pts[0].x + arm.pts[1].x) / 2, y: (arm.pts[0].y + arm.pts[1].y) / 2,
    ox: (arm.pts[0].x + arm.pts[1].x) / 2, oy: (arm.pts[0].y + arm.pts[1].y) / 2,
    r: 4, inv: 1, mat: 'wood', dead: false, body: -1, shape: arm.id,
  };
  sim.pts.push(midPt);
  sim.links.push({ a: midPt, b: arm.pts[0], rest: 120, stiff: 1, dead: false });
  sim.links.push({ a: midPt, b: arm.pts[1], rest: 120, stiff: 1, dead: false });
  const pivot = { x, y: pivotY, ox: x, oy: pivotY, r: 4, inv: 0, mat: 'stone', dead: false, body: -1 };
  sim.pts.push(pivot);
  sim.links.push({ a: midPt, b: pivot, rest: 0, stiff: 1, dead: false });
  // The ball rides the long end (left); the player cocks the short end down.
  const ball = addBall(sim, x - 118, pivotY - 44, 16, 'rubber');
  const cat = { arm, ball, pivot, fired: false };
  cat.longEnd = arm.pts[0];
  cat.shortEnd = arm.pts[1];
  world.catapults.push(cat);
  return cat;
}

export function buildWrecker(world, x = 640) {
  const sim = world.sim;
  const anchor = { x, y: 60, ox: x, oy: 60, r: 4, inv: 0, mat: 'stone', dead: false, body: -1 };
  sim.pts.push(anchor);
  let prev = anchor;
  for (let i = 1; i <= 5; i++) {
    const link = { x: x + i * 2, y: 60 + i * 26, ox: x + i * 2, oy: 60 + i * 26, r: 3, inv: 1, mat: 'metal', dead: false, body: -1 };
    sim.pts.push(link);
    sim.links.push({ a: prev, b: link, rest: 26, stiff: 1, dead: false });
    prev = link;
  }
  const heavy = addBall(sim, x + 12, 60 + 5 * 26 + 30, 34, 'stone');
  heavy.p.inv = 0.3;
  sim.links.push({ a: prev, b: heavy.p, rest: 34, stiff: 1, dead: false });
  const wrecker = { anchor, heavy };
  world.wreckers.push(wrecker);
  return wrecker;
}

export function runPreset(world, id) {
  if (bodyCount(world) > MAX_BODIES) return false;
  if (id === 'tower') buildStarTower(world);
  else if (id === 'dominoes') buildDominoes(world);
  else if (id === 'bridge') buildBridge(world);
  else if (id === 'catapult') buildCatapult(world);
  else if (id === 'clear') resetWorld(world, false);
  return true;
}

export function resetWorld(world, keepScore = true) {
  const seed = world.seed;
  const score = keepScore ? world.score : 0;
  const fresh = newWorld(seed);
  fresh.score = score;
  fresh.screen = 'play';
  Object.keys(fresh).forEach((k) => { world[k] = fresh[k]; });
}

// ---- spawning: what the tools drop into the world ----

export function spawnPart(world, kind, x, y) {
  const sim = world.sim;
  if (bodyCount(world) >= MAX_BODIES) return null;
  if (kind === 'box') return addBox(sim, x, y, 56, 56, world.rng.range(-0.1, 0.1), 'wood');
  if (kind === 'ball') return addBall(sim, x, y, 20, 'rubber');
  if (kind === 'bomb') {
    detonate(world, x, y);
    return null;
  }
  if (kind === 'wrecker') return buildWrecker(world, x);
  return null;
}

export function detonate(world, x, y) {
  const broken = blast(world.sim, x, y, 140, 26);
  burst(world, x, y, '#ff9a3d', 26, 420);
  burst(world, x, y, '#5a5a66', 16, 260);
  world.sim.shake = 1;
  return broken;
}

// ---- the goals ----

function checkGoals(world) {
  const sim = world.sim;
  if (world.star && !world.star.p.dead) {
    const s = world.star.p;
    if (s.y > GROUND_Y - 24) {
      world.score += GOAL_STAR_POINTS;
      world.toppled += 1;
      burst(world, s.x, s.y, '#f5b81e', 30, 380);
      say(world, `Star down! +${GOAL_STAR_POINTS}`, 'The tower falls — build it again');
      world.star.p.dead = true;
      world.star = null;
      world.starTimer = 2.5;
    }
  } else if (world.starTimer > 0) {
    world.starTimer -= STEP;
    if (world.starTimer <= 0) buildStarTower(world);
  }
  for (const b of [...sim.balls]) {
    if (b.kind === 'star' || b.p.dead) continue;
    const p = b.p;
    const vx = p.x - p.ox, vy = p.y - p.oy;
    const inside = p.x > BASKET.x + 8 && p.x < BASKET.x + BASKET.w - 8
      && p.y > BASKET.y + 8 && p.y < BASKET.y + BASKET.h - 4;
    if (inside && Math.hypot(vx, vy) < 3) {
      world.score += GOAL_BASKET_POINTS;
      world.baskets += 1;
      burst(world, p.x, p.y, '#e2483d', 24, 320);
      say(world, `Basket! +${GOAL_BASKET_POINTS}`, 'Nice shot — drop another ball');
      p.dead = true;
    }
  }
}

// A catapult arm cocked down springs back on its own and throws the ball.
function springCatapults(world) {
  for (const cat of world.catapults) {
    if (!cat.arm || cat.arm.pts.some((p) => p.dead)) continue;
    const a = cat.longEnd, b = cat.shortEnd;
    const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
    // The arm's level pose: long end up-left, short end down-right of pivot.
    const levelAX = midX - 120, levelAY = midY - 20;
    const levelBX = midX + 120, levelBY = midY + 20;
    const cocked = b.y > cat.pivot.y + 26;
    // A spring toward the level pose, stronger while cocked, plus a little
    // damping on the arm, so it snaps back, throws the ball, and settles
    // level instead of flipping over the top.
    const k = cocked ? 0.06 : 0.025;
    a.ox += (a.x - levelAX) * k;
    a.oy += (a.y - levelAY) * k;
    b.ox += (b.x - levelBX) * k;
    b.oy += (b.y - levelBY) * k;
    for (const p of [a, b]) {
      const vx = (p.x - p.ox) * 0.985, vy = (p.y - p.oy) * 0.985;
      p.ox = p.x - vx;
      p.oy = p.y - vy;
    }
    if (cat.ball && !cat.ball.p.dead) {
      const bp = cat.ball.p;
      const dx = bp.x - a.x, dy = bp.y - a.y;
      if (Math.hypot(dx, dy) > 60) cat.ball = null;
    }
  }
}

export function stepWorld(world, dt = STEP) {
  stepSim(world.sim, dt);
  springCatapults(world);
  for (const hit of world.sim.impacts) {
    if (hit.hard > 6 && world.particles.length < 240) {
      burst(world, hit.x, hit.y, '#cbb98f', 3, 120);
    }
  }
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 900 * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  if (world.banner && world.sim.time - world.bannerAt > 2.6) world.banner = null;
  checkGoals(world);
  sweepDead(world.sim);
}
