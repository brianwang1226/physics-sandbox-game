// Wreckyard — a physics sandbox. The input: mouse and keyboard. It turns
// clicks and drags into tools — drop a crate, lay a plank, throw a ball,
// light a bomb, hang a wrecker, grab a part, erase a part — and routes
// toolbar clicks to the tools and presets. It never draws anything.

import { TOOLS, TOOLBAR_H } from './config.js';
import { spawnPart, runPreset, detonate } from './world.js';
import { bodyNear, removeBody, addPlank } from './physics.js';
import { toolbarHit } from './render.js';
import { sfx } from './audio.js';

export function attachInput(canvas, world) {
  const state = { dragging: false, startX: 0, startY: 0, grab: null, grabLink: null };

  function toWorld(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function press(ev) {
    const p = toWorld(ev);
    world.mouse.x = p.x;
    world.mouse.y = p.y;
    world.mouse.down = true;
    sfx('tap');
    if (world.screen === 'title') {
      world.screen = 'play';
      return;
    }
    const hit = toolbarHit(p.x, p.y);
    if (hit) {
      if (hit.type === 'tool') world.tool = hit.id;
      else runPreset(world, hit.id);
      return;
    }
    if (p.y < TOOLBAR_H + 4) return;
    state.dragging = true;
    state.startX = p.x;
    state.startY = p.y;
    const tool = world.tool;
    if (tool === 'bomb') {
      detonate(world, p.x, p.y);
      sfx('boom');
      state.dragging = false;
    } else if (tool === 'wrecker') {
      spawnPart(world, 'wrecker', p.x, p.y);
      sfx('clank');
      state.dragging = false;
    } else if (tool === 'ball' || tool === 'box') {
      const made = spawnPart(world, tool, p.x, p.y);
      if (made) sfx('pop');
      state.dragging = false;
    } else if (tool === 'erase') {
      const target = bodyNear(world.sim, p.x, p.y, 60);
      if (target) {
        removeBody(world.sim, target);
        sfx('poof');
      }
      state.dragging = false;
    } else if (tool === 'drag') {
      const target = bodyNear(world.sim, p.x, p.y, 70);
      if (target) {
        const pts = target.kind === 'ball' ? [target.p] : target.pts;
        let best = pts[0], bestD = Infinity;
        for (const pt of pts) {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (d < bestD) { best = pt; bestD = d; }
        }
        state.grab = best;
      }
    }
  }

  function move(ev) {
    const p = toWorld(ev);
    world.mouse.x = p.x;
    world.mouse.y = p.y;
    if (state.grab) {
      // A stiff spring from the pointer to the grabbed point.
      const g = state.grab;
      const k = 0.35;
      g.ox += (g.x - p.x) * k;
      g.oy += (g.y - p.y) * k;
      return;
    }
    if (state.dragging && world.tool === 'plank') {
      const dx = p.x - state.startX, dy = p.y - state.startY;
      if (Math.hypot(dx, dy) > 26) {
        world.ghost = { x1: state.startX, y1: state.startY, x2: p.x, y2: p.y };
      }
    }
  }

  function release(ev) {
    const p = toWorld(ev);
    world.mouse.down = false;
    // Release the grabbed point: it keeps the speed of the throw, because
    // the drag spring already gave it the pointer's velocity.
    if (state.grab) state.grab = null;
    if (state.dragging && world.tool === 'plank' && world.ghost) {
      const { x1, y1, x2, y2 } = world.ghost;
      if (Math.hypot(x2 - x1, y2 - y1) > 30) {
        addPlank(world.sim, x1, y1, x2, y2, 12, 'metal');
        sfx('clank');
      }
      world.ghost = null;
    }
    state.dragging = false;
  }

  canvas.addEventListener('pointerdown', press);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', () => {
    world.mouse.down = false;
    state.grab = null;
    world.ghost = null;
  });
  window.addEventListener('keydown', (ev) => {
    const tool = TOOLS.find((t) => t.key === ev.key);
    if (tool) world.tool = tool.id;
    if (ev.key === ' ' && world.screen === 'title') world.screen = 'play';
    if (ev.key === 'r' || ev.key === 'R') runPreset(world, 'clear');
  });
  return state;
}
