// Drawing the maze itself: themed floors and chunky walls, world decorations,
// the glowing exit portal with its beacon, locked doors, spike traps, coins,
// keys, guards with vision cones, the lantern-bearer, and the fog of war that
// lifts as the map fills in.

import { VIEW } from './config.js';
import { DIRS, cellIndex, hasWall } from './maze-generator.js';
import { spikeUp } from './game-state.js';

export function mazeLayout(maze) {
  const area = {
    x: 18,
    y: VIEW.hudHeight + 14,
    w: VIEW.width - VIEW.panelWidth - 44,
    h: VIEW.height - VIEW.hudHeight - 30,
  };
  const cell = Math.min(area.w / maze.cols, area.h / maze.rows);
  return {
    area,
    cell,
    ox: area.x + (area.w - cell * maze.cols) / 2,
    oy: area.y + (area.h - cell * maze.rows) / 2,
  };
}

export const cellToPx = (layout, x, y) => ({
  x: layout.ox + x * layout.cell,
  y: layout.oy + y * layout.cell,
});

function cellHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawFloor(ctx, state, layout) {
  const { maze, world } = state;
  const p = world.palette;
  const { cell } = layout;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = layout.ox + x * cell;
      const py = layout.oy + y * cell;
      ctx.fillStyle = (x + y) % 2 ? p.floor : p.floorAlt;
      ctx.fillRect(px, py, cell + 1, cell + 1);
      const speck = cellHash(x, y, 7);
      if (speck > 0.72) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.arc(px + cell * (0.25 + speck * 0.5), py + cell * 0.68, Math.max(1.2, cell * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Start rug.
  const start = cellToPx(layout, maze.start.x, maze.start.y);
  ctx.fillStyle = 'rgba(255,209,102,0.20)';
  roundedRect(ctx, start.x + cell * 0.12, start.y + cell * 0.12, cell * 0.76, cell * 0.76, cell * 0.18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawDecorations(ctx, state, layout) {
  const { maze, world, spec } = state;
  const { cell } = layout;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const roll = cellHash(x, y, 31);
      if (roll > 0.10) continue;
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      const px = layout.ox + (x + 0.18 + roll) * cell;
      const py = layout.oy + (y + 0.82) * cell;
      const s = cell * 0.30;
      ctx.save();
      ctx.translate(px, py);
      if (spec.world === 0) { // glowing mushrooms
        ctx.fillStyle = '#e8f6d8';
        ctx.fillRect(-s * 0.12, -s * 0.45, s * 0.24, s * 0.45);
        ctx.fillStyle = '#7ee787';
        ctx.beginPath(); ctx.arc(0, -s * 0.45, s * 0.5, Math.PI, 0); ctx.fill();
      } else if (spec.world === 1) { // amethyst crystals
        ctx.fillStyle = 'rgba(110,231,255,0.85)';
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.32, 0); ctx.lineTo(-s * 0.32, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(200,140,255,0.8)';
        ctx.beginPath();
        ctx.moveTo(s * 0.42, -s * 0.62); ctx.lineTo(s * 0.66, 0); ctx.lineTo(s * 0.18, 0); ctx.closePath(); ctx.fill();
      } else if (spec.world === 2) { // ember coals
        ctx.fillStyle = '#ff9a3c';
        ctx.beginPath(); ctx.arc(0, -s * 0.2, s * 0.34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(0, -s * 0.26, s * 0.17, 0, Math.PI * 2); ctx.fill();
      } else if (spec.world === 3) { // ice shards
        ctx.fillStyle = 'rgba(174,233,255,0.9)';
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.3, 0); ctx.lineTo(-s * 0.3, 0); ctx.closePath(); ctx.fill();
      } else { // gold nuggets
        ctx.fillStyle = '#ffd60a';
        ctx.beginPath(); ctx.arc(0, -s * 0.22, s * 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.arc(-s * 0.1, -s * 0.32, s * 0.12, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }
  void world;
}

function wallSegments(maze) {
  const segments = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (hasWall(maze, x, y, DIRS[0])) segments.push([x, y, x + 1, y]);
      if (hasWall(maze, x, y, DIRS[3])) segments.push([x, y, x, y + 1]);
      if (y === maze.rows - 1 && hasWall(maze, x, y, DIRS[2])) segments.push([x, y + 1, x + 1, y + 1]);
      if (x === maze.cols - 1 && hasWall(maze, x, y, DIRS[1])) segments.push([x + 1, y, x + 1, y + 1]);
    }
  }
  return segments;
}

function drawWalls(ctx, state, layout) {
  const { maze, world } = state;
  const p = world.palette;
  const { cell } = layout;
  const segments = wallSegments(maze);
  const stroke = (color, width, dy) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      ctx.moveTo(layout.ox + x1 * cell, layout.oy + y1 * cell + dy);
      ctx.lineTo(layout.ox + x2 * cell, layout.oy + y2 * cell + dy);
    }
    ctx.stroke();
  };
  stroke(p.wallEdge, cell * 0.42, cell * 0.07);
  stroke(p.wall, cell * 0.36, 0);
  stroke(p.wallTop, cell * 0.16, -cell * 0.07);
}

export function drawKeyIcon(ctx, x, y, size, color = '#ffd166') {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath(); ctx.arc(-size * 0.28, 0, size * 0.30, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.02, 0); ctx.lineTo(size * 0.55, 0);
  ctx.moveTo(size * 0.34, 0); ctx.lineTo(size * 0.34, size * 0.30);
  ctx.moveTo(size * 0.55, 0); ctx.lineTo(size * 0.55, size * 0.38);
  ctx.stroke();
  ctx.restore();
}

export function drawCoinIcon(ctx, x, y, size, squash = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(0.18, Math.abs(squash)), 1);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f4a825';
  ctx.beginPath(); ctx.arc(0, 0, size * 0.68, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe8a3';
  ctx.font = `bold ${size * 1.05}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('L', 0, size * 0.05);
  ctx.restore();
}

export function drawGemIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#6ee7ff';
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.72, -size * 0.2);
  ctx.lineTo(0, size); ctx.lineTo(-size * 0.72, -size * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.34, -size * 0.2); ctx.lineTo(-size * 0.34, -size * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawHeartIcon(ctx, x, y, size, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#ff5d73' : 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.bezierCurveTo(-size * 1.25, size * 0.05, -size * 0.72, -size * 0.95, 0, -size * 0.38);
  ctx.bezierCurveTo(size * 0.72, -size * 0.95, size * 1.25, size * 0.05, 0, size * 0.85);
  ctx.fill();
  ctx.restore();
}

export function drawStarIcon(ctx, x, y, size, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = filled ? '#ffd60a' : 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.46 : size;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPickupsAndTraps(ctx, state, layout, time) {
  const { maze } = state;
  const { cell } = layout;
  const centre = (item) => ({
    x: layout.ox + (item.x + 0.5) * cell,
    y: layout.oy + (item.y + 0.5) * cell,
  });
  for (const trap of maze.traps) {
    if (!state.explored.has(cellIndex(maze, trap.x, trap.y))) continue;
    const c = centre(trap);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundedRect(ctx, c.x - cell * 0.38, c.y - cell * 0.38, cell * 0.76, cell * 0.76, cell * 0.12);
    ctx.fill();
    const up = spikeUp(trap, time);
    const h = up ? cell * 0.34 : cell * 0.10;
    ctx.fillStyle = up ? '#e8edf2' : '#8b98a5';
    for (const [dx, dy] of [[-0.2, -0.15], [0.05, -0.22], [0.24, 0.02], [-0.08, 0.18], [0.18, 0.24]]) {
      const bx = c.x + dx * cell;
      const by = c.y + dy * cell + cell * 0.16;
      ctx.beginPath();
      ctx.moveTo(bx - cell * 0.09, by);
      ctx.lineTo(bx, by - h);
      ctx.lineTo(bx + cell * 0.09, by);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const coin of maze.coins) {
    if (coin.taken || !state.explored.has(cellIndex(maze, coin.x, coin.y))) continue;
    const c = centre(coin);
    drawCoinIcon(ctx, c.x, c.y, cell * 0.24, Math.cos(time * 3 + coin.x));
  }
  for (const gem of maze.gems) {
    if (gem.taken || !state.explored.has(cellIndex(maze, gem.x, gem.y))) continue;
    const c = centre(gem);
    drawGemIcon(ctx, c.x, c.y + Math.sin(time * 2.4 + gem.x) * cell * 0.05, cell * 0.30);
  }
  for (const key of maze.keys) {
    if (key.taken || !state.explored.has(cellIndex(maze, key.x, key.y))) continue;
    const c = centre(key);
    ctx.save();
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 14;
    drawKeyIcon(ctx, c.x, c.y + Math.sin(time * 2.8) * cell * 0.06, cell * 0.42);
    ctx.restore();
  }
}

function drawDoors(ctx, state, layout) {
  const { maze } = state;
  const { cell } = layout;
  for (const door of maze.doors) {
    const midX = layout.ox + ((door.x + door.nx) / 2 + 0.5) * cell;
    const midY = layout.oy + ((door.y + door.ny) / 2 + 0.5) * cell;
    const vertical = door.nx !== door.x;
    ctx.save();
    ctx.translate(midX, midY);
    if (!vertical) ctx.rotate(Math.PI / 2);
    if (door.open) {
      ctx.fillStyle = 'rgba(120,90,40,0.55)';
      roundedRect(ctx, -cell * 0.10, -cell * 0.5, cell * 0.2, cell * 0.34, 3);
      ctx.fill();
      roundedRect(ctx, -cell * 0.10, cell * 0.16, cell * 0.2, cell * 0.34, 3);
      ctx.fill();
    } else {
      ctx.fillStyle = '#6b4423';
      roundedRect(ctx, -cell * 0.17, -cell * 0.52, cell * 0.34, cell * 1.04, cell * 0.08);
      ctx.fill();
      ctx.strokeStyle = '#3d2712';
      ctx.lineWidth = Math.max(2, cell * 0.06);
      for (const off of [-0.34, -0.12, 0.12, 0.34]) {
        ctx.beginPath();
        ctx.moveTo(-cell * 0.17, off * cell);
        ctx.lineTo(cell * 0.17, off * cell);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, 0, cell * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a3d00';
      ctx.beginPath(); ctx.arc(0, -cell * 0.04, cell * 0.065, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-cell * 0.03, -cell * 0.02, cell * 0.06, cell * 0.12);
    }
    ctx.restore();
  }
}

function drawExitPortal(ctx, state, layout, time) {
  const { maze, world } = state;
  const { cell } = layout;
  const cx = layout.ox + (maze.exit.x + 0.5) * cell;
  const cy = layout.oy + (maze.exit.y + 0.5) * cell;
  // Beacon of light so the way out is marked from anywhere in the maze.
  const beam = ctx.createLinearGradient(cx, layout.oy, cx, cy);
  beam.addColorStop(0, 'rgba(255,214,10,0)');
  beam.addColorStop(1, 'rgba(255,214,10,0.30)');
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cell * 0.30, layout.oy, cell * 0.60, cy - layout.oy);
  ctx.save();
  ctx.shadowColor = world.palette.glow;
  ctx.shadowBlur = 22;
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring % 2 ? '#ffd60a' : world.palette.glow;
    ctx.lineWidth = Math.max(2.5, cell * 0.09);
    ctx.beginPath();
    ctx.ellipse(cx, cy, cell * (0.40 - ring * 0.10), cell * (0.47 - ring * 0.11),
      Math.sin(time * 2 + ring) * 0.18, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,246,200,0.92)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, cell * 0.16, cell * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // EXIT sign above the portal.
  const label = 'EXIT';
  ctx.font = `900 ${Math.max(13, cell * 0.42)}px system-ui, sans-serif`;
  const w = ctx.measureText(label).width + 16;
  const signY = Math.max(layout.oy + 4, cy - cell * 0.95);
  ctx.fillStyle = '#ffd60a';
  roundedRect(ctx, cx - w / 2, signY - cell * 0.30, w, cell * 0.52, 7);
  ctx.fill();
  ctx.fillStyle = '#241c05';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, signY - cell * 0.03);
}

function drawGuard(ctx, state, layout, guard, time) {
  const { cell } = layout;
  const x = layout.ox + guard.x * cell;
  const y = layout.oy + guard.y * cell;
  // Vision cone.
  ctx.save();
  ctx.fillStyle = guard.state === 'chase' ? 'rgba(255,70,70,0.20)' : 'rgba(255,190,80,0.13)';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, cell * 3.4, guard.facing - 0.62, guard.facing + 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Cloaked sentinel with a spear and a glowing eye slit.
  const bob = Math.sin(time * 7 + guard.home.x) * cell * 0.03;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, cell * 0.34, cell * 0.30, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = guard.state === 'chase' ? '#8e2434' : '#4a3550';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.46);
  ctx.quadraticCurveTo(cell * 0.34, -cell * 0.1, cell * 0.30, cell * 0.36);
  ctx.lineTo(-cell * 0.30, cell * 0.36);
  ctx.quadraticCurveTo(-cell * 0.34, -cell * 0.1, 0, -cell * 0.46);
  ctx.fill();
  ctx.fillStyle = '#1c1220';
  ctx.beginPath(); ctx.arc(0, -cell * 0.22, cell * 0.20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = guard.state === 'chase' ? '#ff4757' : '#ffb84d';
  const lookX = Math.cos(guard.facing) * cell * 0.07;
  const lookY = Math.sin(guard.facing) * cell * 0.05;
  ctx.beginPath(); ctx.arc(lookX - cell * 0.07, -cell * 0.22 + lookY, cell * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(lookX + cell * 0.07, -cell * 0.22 + lookY, cell * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9d4e0';
  ctx.lineWidth = Math.max(2, cell * 0.055);
  ctx.beginPath();
  ctx.moveTo(cell * 0.30, cell * 0.36);
  ctx.lineTo(cell * 0.38, -cell * 0.52);
  ctx.stroke();
  ctx.fillStyle = '#e8edf2';
  ctx.beginPath();
  ctx.moveTo(cell * 0.38, -cell * 0.68);
  ctx.lineTo(cell * 0.30, -cell * 0.48);
  ctx.lineTo(cell * 0.46, -cell * 0.48);
  ctx.closePath(); ctx.fill();
  if (guard.state === 'chase') {
    ctx.fillStyle = '#ff4757';
    ctx.font = `900 ${cell * 0.55}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -cell * 0.72);
  }
  ctx.restore();
}

function drawPlayer(ctx, state, layout, time) {
  const { player } = state;
  const { cell } = layout;
  const x = layout.ox + player.x * cell;
  const y = layout.oy + player.y * cell;
  const blink = state.invulnerable > 0 && Math.floor(time * 10) % 2 === 0;
  ctx.save();
  ctx.globalAlpha = blink ? 0.45 : 1;
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, cell * 0.36, cell * 0.30, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * cell * 0.06 : Math.sin(time * 2.2) * cell * 0.02;
  ctx.translate(0, -bob);
  // Teal hooded cloak.
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.50);
  ctx.quadraticCurveTo(cell * 0.36, -cell * 0.12, cell * 0.31, cell * 0.38);
  ctx.lineTo(-cell * 0.31, cell * 0.38);
  ctx.quadraticCurveTo(-cell * 0.36, -cell * 0.12, 0, -cell * 0.50);
  ctx.fill();
  ctx.fillStyle = '#12a5b4';
  ctx.beginPath();
  ctx.moveTo(0, -cell * 0.50);
  ctx.quadraticCurveTo(cell * 0.24, -cell * 0.14, cell * 0.20, cell * 0.36);
  ctx.lineTo(-cell * 0.05, cell * 0.36);
  ctx.quadraticCurveTo(-cell * 0.10, -cell * 0.16, 0, -cell * 0.50);
  ctx.fill();
  // Face.
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(0, -cell * 0.24, cell * 0.205, 0, Math.PI * 2); ctx.fill();
  const lookX = Math.cos(player.facing) * cell * 0.06;
  const lookY = Math.sin(player.facing) * cell * 0.045;
  ctx.fillStyle = '#22303c';
  ctx.beginPath(); ctx.arc(lookX - cell * 0.075, -cell * 0.25 + lookY, cell * 0.042, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(lookX + cell * 0.075, -cell * 0.25 + lookY, cell * 0.042, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b06a3b';
  ctx.lineWidth = Math.max(1.6, cell * 0.04);
  ctx.beginPath(); ctx.arc(lookX, -cell * 0.17 + lookY, cell * 0.07, 0.25, Math.PI - 0.25); ctx.stroke();
  // Lantern held toward the facing direction.
  const lx = Math.cos(player.facing) * cell * 0.42;
  const ly = Math.sin(player.facing) * cell * 0.30 + cell * 0.10;
  ctx.save();
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#3a2c14';
  roundedRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.30, 3);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  roundedRect(ctx, lx - cell * 0.075, ly - cell * 0.09, cell * 0.15, cell * 0.20, 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawFog(ctx, state, layout) {
  const { maze, world, player, spec } = state;
  const { cell } = layout;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const explored = state.explored.has(cellIndex(maze, x, y));
      const dist = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
      let alpha;
      if (!explored) alpha = 0.60;
      else if (dist <= spec.lantern) alpha = Math.max(0, (dist / spec.lantern - 0.55)) * 0.55;
      else alpha = 0.26;
      if (alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(${world.palette.fog},${alpha.toFixed(3)})`;
      ctx.fillRect(layout.ox + x * cell - 0.5, layout.oy + y * cell - 0.5, cell + 1, cell + 1);
    }
  }
  // Warm lantern glow around the player.
  const px = layout.ox + player.x * cell;
  const py = layout.oy + player.y * cell;
  const glow = ctx.createRadialGradient(px, py, cell * 0.4, px, py, cell * spec.lantern);
  glow.addColorStop(0, 'rgba(255,209,102,0.20)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - cell * spec.lantern, py - cell * spec.lantern,
    cell * spec.lantern * 2, cell * spec.lantern * 2);
}

export function drawMazeScene(ctx, state, time) {
  const layout = mazeLayout(state.maze);
  const p = state.world.palette;
  ctx.fillStyle = p.sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Frame around the maze board.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundedRect(ctx, layout.ox - 12, layout.oy - 12,
    state.maze.cols * layout.cell + 24, state.maze.rows * layout.cell + 24, 16);
  ctx.fill();
  ctx.strokeStyle = p.wallTop;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawFloor(ctx, state, layout);
  drawDecorations(ctx, state, layout);
  drawPickupsAndTraps(ctx, state, layout, time);
  drawDoors(ctx, state, layout);
  drawWalls(ctx, state, layout);
  drawExitPortal(ctx, state, layout, time);
  for (const guard of state.guards) drawGuard(ctx, state, layout, guard, time);
  drawPlayer(ctx, state, layout, time);
  drawFog(ctx, state, layout);
  // Guards on explored ground stay readable through the fog.
  for (const guard of state.guards) {
    if (guard.state === 'chase'
      || state.explored.has(cellIndex(state.maze, Math.floor(guard.x), Math.floor(guard.y)))) {
      drawGuard(ctx, state, layout, guard, time);
    }
  }
  // Re-draw the exit sign and player above fog so both always read clearly.
  drawExitPortal(ctx, state, layout, time);
  drawPlayer(ctx, state, layout, time);

  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life * 1.6);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(layout.ox + particle.x * layout.cell, layout.oy + particle.y * layout.cell,
      Math.max(1.6, layout.cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,40,60,${(state.hurtFlash * 0.45).toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  return layout;
}
