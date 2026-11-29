// Wreckyard — a physics sandbox. The renderer: everything the player sees
// is drawn on one canvas — the sky, the yard, the parts, the toolbar, the
// score and the title screen. It reads the world and draws it; it never
// changes the physics.

import { VIEW_W, VIEW_H, GROUND_Y, TOOLS, PRESETS, TOOLBAR_H, MATS } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx, x, y, r, fill, edge) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
}

function toolbarLayout() {
  const buttons = [];
  let x = 10;
  for (const t of TOOLS) {
    buttons.push({ ...t, x, y: 8, w: 76, h: 40 });
    x += 82;
  }
  const presets = [];
  let px = VIEW_W - 10;
  for (let i = PRESETS.length - 1; i >= 0; i--) {
    const p = PRESETS[i];
    px -= 92;
    presets.push({ ...p, x: px, y: 8, w: 86, h: 40 });
  }
  return { buttons, presets };
}

export function drawWorld(ctx, world) {
  const sim = world.sim;
  ctx.save();
  if (sim.shake > 0.05) {
    const s = sim.shake * 7;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  // Sky and far hills.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#1b2b4a');
  sky.addColorStop(0.55, '#33507a');
  sky.addColorStop(1, '#5a7ba6');
  ctx.fillStyle = sky;
  ctx.fillRect(-12, -12, VIEW_W + 24, VIEW_H + 24);
  ctx.fillStyle = '#24365c';
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.quadraticCurveTo(220, 540, 480, 610);
  ctx.quadraticCurveTo(760, 660, 1040, 590);
  ctx.quadraticCurveTo(1180, 560, VIEW_W, 610);
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.lineTo(0, VIEW_H);
  ctx.closePath();
  ctx.fill();
  // The yard floor.
  ctx.fillStyle = '#3d2f1d';
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#55703a';
  ctx.fillRect(0, GROUND_Y, VIEW_W, 10);
  ctx.fillStyle = '#6b8a48';
  for (let x = 12; x < VIEW_W; x += 46) {
    ctx.fillRect(x, GROUND_Y + 2, 18, 3);
  }
  // Static bars: platforms and the basket's U.
  ctx.lineCap = 'round';
  for (const s of sim.segs) {
    if (s.y1 === GROUND_Y && s.y2 === GROUND_Y) continue;
    const basketBar = s.x1 >= 1020;
    ctx.strokeStyle = basketBar ? '#ff8c2e' : '#7c6a4f';
    ctx.lineWidth = basketBar ? 10 : 8;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  // Boxes and planks.
  for (const shape of sim.shapes) {
    const mat = MATS[shape.mat] || MATS.wood;
    if (shape.kind === 'box') {
      const pts = shape.pts;
      if (pts.some((p) => p.dead)) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = mat.fill;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = mat.edge;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.moveTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[3].x, pts[3].y);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = mat.line;
      ctx.stroke();
    } else {
      const [a, b] = shape.pts;
      if (a.dead || b.dead) continue;
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = shape.thick + 4;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = mat.fill;
      ctx.lineWidth = shape.thick;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  // Balls: rubber, stone, and the gold star.
  for (const ball of sim.balls) {
    const p = ball.p;
    if (p.dead) continue;
    if (ball.kind === 'star') {
      ctx.save();
      ctx.shadowColor = '#ffd94d';
      ctx.shadowBlur = 18;
      drawStar(ctx, p.x, p.y, ball.r + 4, MATS.gold.fill, MATS.gold.edge);
      ctx.restore();
      continue;
    }
    const mat = MATS[ball.mat] || MATS.rubber;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.edge;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x - ball.r * 0.3, p.y - ball.r * 0.3, ball.r * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fill();
  }
  // Wrecker chains.
  for (const w of world.wreckers) {
    if (w.heavy.p.dead) continue;
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.anchor.x, w.anchor.y);
    ctx.lineTo(w.heavy.p.x, w.heavy.p.y);
    ctx.stroke();
  }
  // Debris and sparks.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // The ghost: where the plank will land while the player drags.
  if (world.ghost) {
    const g = world.ghost;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(g.x2, g.y2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  drawChrome(ctx, world);
}

function drawChrome(ctx, world) {
  const { buttons, presets } = toolbarLayout();
  ctx.fillStyle = 'rgba(10, 16, 32, 0.92)';
  ctx.fillRect(0, 0, VIEW_W, TOOLBAR_H);
  ctx.fillStyle = '#2c3e5e';
  ctx.fillRect(0, TOOLBAR_H - 2, VIEW_W, 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px sans-serif';
  for (const b of buttons) {
    const active = world.tool === b.id;
    ctx.fillStyle = active ? '#e8a33d' : '#22314e';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = active ? '#ffd94d' : '#46587a';
    ctx.stroke();
    ctx.fillStyle = active ? '#241a05' : '#dfe7f5';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
  for (const p of presets) {
    ctx.fillStyle = '#1d2c46';
    roundRect(ctx, p.x, p.y, p.w, p.h, 8);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#46587a';
    ctx.stroke();
    ctx.fillStyle = '#dfe7f5';
    ctx.fillText(p.label, p.x + p.w / 2, p.y + p.h / 2 + 1);
  }
  // Score and goals, right under the toolbar.
  ctx.textAlign = 'left';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`Score ${world.score}`, 14, TOOLBAR_H + 26);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#ffd94d';
  ctx.fillText('★ Topple the star  +100      ◉ Land a ball in the basket  +50', 150, TOOLBAR_H + 26);
  // The current tool's hint, bottom left.
  const tool = TOOLS.find((t) => t.id === world.tool);
  if (tool) {
    ctx.font = '14px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(tool.hint, 14, VIEW_H - 16);
  }
  // A banner after a goal.
  if (world.banner) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 6;
    ctx.strokeText(world.banner.text, VIEW_W / 2, 150);
    ctx.fillText(world.banner.text, VIEW_W / 2, 150);
    if (world.banner.sub) {
      ctx.font = '17px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(world.banner.sub, VIEW_W / 2, 182);
    }
  }
  // The title screen: the game name and how to start.
  if (world.screen === 'title') {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.45)';
    ctx.fillRect(0, TOOLBAR_H, VIEW_W, VIEW_H - TOOLBAR_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 8;
    ctx.strokeText('WRECKYARD', VIEW_W / 2, 220);
    ctx.fillText('WRECKYARD', VIEW_W / 2, 220);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A physics sandbox: build it, break it, topple the star.', VIEW_W / 2, 268);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#cfe0f5';
    ctx.fillText('Pick a tool above, or a preset on the right — Tower, Dominoes, Bridge, Catapult.', VIEW_W / 2, 306);
    ctx.fillText('Click anywhere to start playing.', VIEW_W / 2, 336);
  }
}

export function toolbarHit(x, y) {
  const { buttons, presets } = toolbarLayout();
  for (const b of buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { type: 'tool', id: b.id };
  }
  for (const p of presets) {
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return { type: 'preset', id: p.id };
  }
  return null;
}
