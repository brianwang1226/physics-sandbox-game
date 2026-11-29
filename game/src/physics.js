// Wreckyard — a physics sandbox. The engine: small rigid parts built from
// verlet points tied together with distance links. A box is four points
// with six links (four edges, two diagonals); a ball is one point with a
// radius; a plank is two points with one link. Static segments are the
// ground, the walls and the basket. Nothing here knows about the game: it
// only moves points, keeps links at their length and pushes overlapping
// circles apart.

import { GRAVITY, STEP, MATS } from './config.js';

export function makeSim() {
  return {
    pts: [], links: [], segs: [], shapes: [], balls: [], nextShapeId: 1,
    shake: 0, time: 0, impacts: [],
  };
}

function addPoint(sim, x, y, r, inv, mat) {
  const p = { x, y, ox: x, oy: y, r, inv, mat, dead: false, body: -1 };
  sim.pts.push(p);
  return p;
}

export function addLink(sim, a, b, stiff = 1) {
  const l = { a, b, rest: Math.hypot(a.x - b.x, a.y - b.y) || 1, stiff, dead: false };
  sim.links.push(l);
  return l;
}

export function addBall(sim, x, y, r, mat = 'rubber') {
  const m = MATS[mat] || MATS.rubber;
  const p = addPoint(sim, x, y, r, m.inv, mat);
  const ball = { p, r, mat, kind: 'ball' };
  p.body = sim.balls.length;
  sim.balls.push(ball);
  return ball;
}

export function addBox(sim, cx, cy, w, h, angle = 0, mat = 'wood') {
  const m = MATS[mat] || MATS.wood;
  const c = Math.cos(angle), s = Math.sin(angle);
  const hw = w / 2, hh = h / 2;
  const corners = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ].map(([dx, dy]) => addPoint(sim, cx + dx * c - dy * s, cy + dx * s + dy * c, 3, m.inv, mat));
  for (let i = 0; i < 4; i++) addLink(sim, corners[i], corners[(i + 1) % 4]);
  addLink(sim, corners[0], corners[2]);
  addLink(sim, corners[1], corners[3]);
  const shape = { kind: 'box', pts: corners, mat, w, h, id: sim.nextShapeId++ };
  corners.forEach((p) => { p.shape = shape.id; });
  sim.shapes.push(shape);
  return shape;
}

export function addPlank(sim, x1, y1, x2, y2, thick = 12, mat = 'metal') {
  const m = MATS[mat] || MATS.metal;
  const a = addPoint(sim, x1, y1, thick / 2, m.inv, mat);
  const b = addPoint(sim, x2, y2, thick / 2, m.inv, mat);
  addLink(sim, a, b);
  const shape = { kind: 'plank', pts: [a, b], mat, thick, id: sim.nextShapeId++ };
  a.shape = shape.id;
  b.shape = shape.id;
  sim.shapes.push(shape);
  return shape;
}

// A static segment: the ground, a wall, a platform or one side of the basket.
export function addSeg(sim, x1, y1, x2, y2) {
  const s = { x1, y1, x2, y2 };
  sim.segs.push(s);
  return s;
}

function collidePointSeg(p, s, extraR = 0) {
  const R = p.r + extraR;
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const len2 = dx * dx + dy * dy || 1;
  const len = Math.sqrt(len2);
  let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
  const tClamped = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = s.x1 + dx * tClamped, cy = s.y1 + dy * tClamped;
  const d = Math.hypot(p.x - cx, p.y - cy);
  // The segment's normal, and the side the point came from: "out" is the
  // side it was on last step, so a point that crossed the line is pushed
  // back out the way it came, never deeper through it.
  const snx = -dy / len, sny = dx / len;
  const sideNow = (p.x - s.x1) * snx + (p.y - s.y1) * sny;
  const sidePrev = (p.ox - s.x1) * snx + (p.oy - s.y1) * sny;
  const side = sidePrev !== 0 ? Math.sign(sidePrev) : (sideNow !== 0 ? Math.sign(sideNow) : 1);
  const crossed = sideNow * sidePrev < 0;
  const interior = t > 0.001 && t < 0.999;
  if (interior && (d < R || crossed)) {
    // Rest at distance R on the side it came from.
    const nx = snx * side, ny = sny * side;
    const dist = sideNow * side;
    const delta = R - dist;
    p.x += nx * delta;
    p.y += ny * delta;
    // Kill the speed into the surface, or the point sinks a little every
    // step and ends up below the surface, where no check can reach it.
    // A bouncy material keeps a share of it as a rebound.
    const bounce = (MATS[p.mat] || {}).bounce || 0;
    let vx = p.x - p.ox, vy = p.y - p.oy;
    const vn = vx * nx + vy * ny;
    if (vn < 0) {
      const adj = vn * (1 + bounce);
      p.ox += nx * adj;
      p.oy += ny * adj;
      vx = p.x - p.ox;
      vy = p.y - p.oy;
    }
    // Friction: kill some of the slide along the segment.
    const tx = -ny, ty = nx;
    const along = vx * tx + vy * ty;
    p.ox += tx * along * 0.6;
    p.oy += ty * along * 0.6;
    return Math.abs(vn);
  }
  // Near an endpoint there is deliberately NO contact: a point resting
  // exactly above a segment's end (a crate corner over the crate below's
  // top corner, the usual aligned stack) sits at distance R from the
  // endpoint, and a radial push from that endpoint has no stable
  // direction — any sub-pixel offset grows into a sideways shove that
  // walks the whole stack off its base (a 2-stack toppled by 1.5 s).
  // The edge's interior contact, a pixel past its ends, carries every
  // real rest instead; a point past the end simply slides off, which is
  // what a rounded corner on a sharp edge does.
  if (!interior && d < R) {
    return 0;
  }
  return 0;
}

// Box and plank edges are solid: every point that is not part of the shape
// collides with each of its edges. Corners alone cannot hold a stack — a
// falling corner slips through the crack between two corners below — but a
// continuous edge catches it, so towers stand and balls rest on planks.
function collideEdges(sim) {
  for (const shape of sim.shapes) {
    const pts = shape.pts;
    if (pts.some((p) => p.dead)) continue;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const edges = [];
    // Each edge is tested a pixel past its ends, so a corner landing
    // exactly on another box's corner meets the flat face, not the point
    // of the corner: a point balance always walks off, a face holds.
    // One pixel is enough: further than that past the end of a face,
    // a corner is not touching the face at all.
    const pushEdge = (ax, ay, bx, by, extra) => {
      const ex = bx - ax, ey = by - ay;
      const L = Math.hypot(ex, ey) || 1;
      const ux = ex / L, uy = ey / L;
      const ext = 1;
      edges.push({ x1: ax - ux * ext, y1: ay - uy * ext, x2: bx + ux * ext, y2: by + uy * ext, extra });
    };
    if (shape.kind === 'box') {
      for (let i = 0; i < 4; i++) {
        pushEdge(pts[i].x, pts[i].y, pts[(i + 1) % 4].x, pts[(i + 1) % 4].y, 0);
      }
    } else {
      pushEdge(pts[0].x, pts[0].y, pts[1].x, pts[1].y, shape.thick / 2);
    }
    for (const p of sim.pts) {
      if (p.dead || p.inv === 0 || p.shape === shape.id) continue;
      if (p.x < minX - 30 || p.x > maxX + 30 || p.y < minY - 30 || p.y > maxY + 30) continue;
      for (const e of edges) collidePointSeg(p, e, e.extra);
    }
  }
}

function collideCircles(a, b) {
  let dx = b.x - a.x, dy = b.y - a.y;
  let d = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (d >= min || d < 0.001) return 0;
  dx /= d; dy /= d;
  const overlap = min - d;
  const total = a.inv + b.inv || 1;
  const wa = a.inv / total, wb = b.inv / total;
  a.x -= dx * overlap * wa;
  a.y -= dy * overlap * wa;
  b.x += dx * overlap * wb;
  b.y += dy * overlap * wb;
  // Kill the speed the two points are closing with, or they sink into
  // each other a little every step. Bouncy materials keep some of it.
  const bounce = Math.max((MATS[a.mat] || {}).bounce || 0, (MATS[b.mat] || {}).bounce || 0);
  const rvx = (b.x - b.ox) - (a.x - a.ox);
  const rvy = (b.y - b.oy) - (a.y - a.oy);
  const closing = rvx * dx + rvy * dy;
  if (closing < 0) {
    const adj = closing * (1 + bounce);
    a.ox -= dx * adj * wa;
    a.oy -= dy * adj * wa;
    b.ox += dx * adj * wb;
    b.oy += dy * adj * wb;
  }
  // Friction: kill some of the sliding between the two points, so a stack
  // of boxes holds together instead of shearing apart.
  const tx = -dy, ty = dx;
  const tang = (rvx * tx + rvy * ty) * 0.7;
  a.ox -= tx * tang * wa;
  a.oy -= ty * tang * wa;
  b.ox += tx * tang * wb;
  b.oy += ty * tang * wb;
  return overlap;
}

export function stepSim(sim, dt = STEP) {
  const g = GRAVITY * dt * dt;
  sim.time += dt;
  sim.impacts.length = 0;
  for (const p of sim.pts) {
    if (p.dead || p.inv === 0) continue;
    const vx = (p.x - p.ox) * 0.999;
    const vy = (p.y - p.oy) * 0.999;
    p.ox = p.x;
    p.oy = p.y;
    p.x += vx;
    p.y += vy + g;
  }
  // Links: five relaxation passes keep structures stiff.
  for (let pass = 0; pass < 5; pass++) {
    for (const l of sim.links) {
      if (l.dead) continue;
      const { a, b } = l;
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const total = a.inv + b.inv;
      if (total === 0) continue;
      // Pull the two ends toward their rest length, split by inverse mass
      // so a nailed-down end (inv 0) does not move at all.
      const corr = ((d - l.rest) / d) * l.stiff;
      const ax = dx * corr * (a.inv / total);
      const ay = dy * corr * (a.inv / total);
      const bx = dx * corr * (b.inv / total);
      const by = dy * corr * (b.inv / total);
      a.x += ax; a.y += ay;
      b.x -= bx; b.y -= by;
    }
  }
  // Collisions against static segments.
  for (const p of sim.pts) {
    if (p.dead || p.inv === 0) continue;
    for (const s of sim.segs) {
      const hit = collidePointSeg(p, s);
      if (hit > 2.5) sim.impacts.push({ x: p.x, y: p.y, hard: hit });
    }
  }
  // Collisions against the edges of boxes and planks.
  collideEdges(sim);
  // Circle against circle: every point carries a radius, so balls, box
  // corners and plank ends all bounce off each other the same way.
  const pts = sim.pts;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    if (a.dead) continue;
    for (let j = i + 1; j < pts.length; j++) {
      const b = pts[j];
      if (b.dead || (a.inv === 0 && b.inv === 0)) continue;
      // Two corners of solid shapes never touch as circles: their edges
      // carry the contact instead. A corner balancing on another corner
      // is a point balance and always walks off; a corner resting on a
      // flat edge is stable. Balls and chain links (no shape) still use
      // circle contact against everything.
      if (a.shape !== undefined && b.shape !== undefined) continue;
      if (Math.abs(a.x - b.x) > a.r + b.r || Math.abs(a.y - b.y) > a.r + b.r) continue;
      collideCircles(a, b);
    }
  }
  if (sim.shake > 0) sim.shake = Math.max(0, sim.shake - dt * 3);
}

// A bomb at (x, y): shove every nearby point away and snap the links whose
// middle is close to the blast, so structures break instead of bouncing.
export function blast(sim, x, y, radius = 130, power = 26) {
  let broken = 0;
  for (const p of sim.pts) {
    if (p.dead || p.inv === 0) continue;
    const dx = p.x - x, dy = p.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius || d < 0.5) continue;
    const f = (1 - d / radius) * power;
    p.ox -= (dx / d) * f;
    p.oy -= (dy / d) * f - f * 0.35;
  }
  for (const l of sim.links) {
    if (l.dead) continue;
    const mx = (l.a.x + l.b.x) / 2, my = (l.a.y + l.b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.62) {
      l.dead = true;
      broken++;
    }
  }
  sim.shake = 1;
  return broken;
}

// Sweep dead points, links, balls and shapes out of the arrays.
export function sweepDead(sim) {
  sim.pts = sim.pts.filter((p) => !p.dead);
  sim.links = sim.links.filter((l) => !l.dead && !l.a.dead && !l.b.dead);
  sim.balls = sim.balls.filter((b) => !b.p.dead);
  sim.shapes = sim.shapes.filter((s) => s.pts.some((p) => !p.dead));
}

// Remove a whole body (a ball or a box/plank shape) and its points.
export function removeBody(sim, target) {
  if (target.kind === 'ball') {
    target.p.dead = true;
    return;
  }
  for (const p of target.pts) p.dead = true;
  for (const l of sim.links) {
    if (l.a.dead || l.b.dead) l.dead = true;
  }
}

// The nearest body whose centre is within `dist` of (x, y), or null.
export function bodyNear(sim, x, y, dist = 46) {
  let best = null, bestD = dist;
  for (const b of sim.balls) {
    if (b.p.dead) continue;
    const d = Math.hypot(b.p.x - x, b.p.y - y);
    if (d < bestD) { best = b; bestD = d; }
  }
  for (const s of sim.shapes) {
    let cx = 0, cy = 0, n = 0;
    for (const p of s.pts) {
      if (p.dead) continue;
      cx += p.x; cy += p.y; n++;
    }
    if (!n) continue;
    const d = Math.hypot(cx / n - x, cy / n - y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}
