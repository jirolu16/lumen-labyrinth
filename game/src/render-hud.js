// The heads-up display: a top bar where every run is timed and counted
// (clock, steps, hearts, keys, coins, map percent), and the right-hand panel
// with the minimap that fills in as you explore, the objective, and controls.

import { VIEW, levelName } from './config.js';
import { cellIndex, hasWall, DIRS } from './maze-generator.js';
import { exploredPercent, formatTime } from './game-state.js';
import { drawCoinIcon, drawGemIcon, drawHeartIcon, drawKeyIcon } from './render-maze.js';

export const HUD_BUTTONS = [
  { id: 'pause', label: 'II', title: 'Pause (P)' },
  { id: 'restart', label: 'R', title: 'Restart (R)' },
  { id: 'map', label: 'Map', title: 'Level map (Esc)' },
  { id: 'mute', label: '♪', title: 'Sound (M)' },
];

export function hudButtonRects() {
  const rects = [];
  let x = VIEW.width - 16;
  for (let i = HUD_BUTTONS.length - 1; i >= 0; i--) {
    const w = HUD_BUTTONS[i].id === 'map' ? 58 : 44;
    x -= w;
    rects[i] = { ...HUD_BUTTONS[i], rect: { x, y: 12, w, h: 44 } };
    x -= 8;
  }
  return rects;
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function statBlock(ctx, x, label, value, ink) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(label, x, 26);
  ctx.fillStyle = ink;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(value, x, 56);
  return ctx.measureText(value).width;
}

export function drawHud(ctx, state, muted) {
  const p = state.world.palette;
  ctx.fillStyle = p.panel;
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.fillStyle = p.wallTop;
  ctx.fillRect(0, VIEW.hudHeight - 3, VIEW.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = p.accent;
  ctx.font = '900 25px system-ui, sans-serif';
  const title = state.daily ? 'Daily Seed Maze' : `Level ${state.level} / 30`;
  ctx.fillText(title, 18, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(state.daily ? state.seedText.replace('lumen-', '') : levelName(state.level), 18, 55);

  let x = 252;
  x += statBlock(ctx, x, 'TIME', formatTime(state.time), '#ffffff') + 34;
  x += statBlock(ctx, x, 'STEPS', String(state.steps), '#ffffff') + 34;
  x += statBlock(ctx, x, 'MAP', `${exploredPercent(state)}%`, p.glow) + 30;

  for (let i = 0; i < 3; i++) drawHeartIcon(ctx, x + 14 + i * 34, 38, 14, i < state.hearts);
  x += 118;
  drawKeyIcon(ctx, x + 16, 38, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(`${state.keysHeld}/${state.keysTotal}`, x + 40, 47);
  x += 104;
  drawCoinIcon(ctx, x + 14, 38, 15);
  ctx.fillText(String(state.coins), x + 36, 47);
  x += 78;
  drawGemIcon(ctx, x + 13, 38, 15);
  ctx.fillText(String(state.gems), x + 34, 47);

  for (const button of hudButtonRects()) {
    const { rect } = button;
    panel(ctx, rect.x, rect.y, rect.w, rect.h, 'rgba(255,255,255,0.08)');
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(button.id === 'mute' && muted ? '✕' : button.label,
      rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }
  ctx.textBaseline = 'alphabetic';
}

export function drawMinimapPanel(ctx, state) {
  const p = state.world.palette;
  const { maze } = state;
  const panelX = VIEW.width - VIEW.panelWidth - 8;
  const panelY = VIEW.hudHeight + 14;
  const panelW = VIEW.panelWidth - 8;
  panel(ctx, panelX, panelY, panelW, VIEW.height - panelY - 16, p.panel);

  ctx.textAlign = 'left';
  ctx.fillStyle = p.accent;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('MAP', panelX + 18, panelY + 30);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('fills in as you explore', panelX + 66, panelY + 30);

  const mapX = panelX + 18;
  const mapY = panelY + 44;
  const mapW = panelW - 36;
  const mapH = 300;
  const cell = Math.min(mapW / maze.cols, mapH / maze.rows);
  const ox = mapX + (mapW - cell * maze.cols) / 2;
  const oy = mapY + (mapH - cell * maze.rows) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(mapX - 6, mapY - 6, mapW + 12, mapH + 12, 10);
  ctx.fill();

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      ctx.fillStyle = (x + y) % 2 ? p.floor : p.floorAlt;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.strokeStyle = p.wallTop;
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!state.explored.has(cellIndex(maze, x, y))) continue;
      if (hasWall(maze, x, y, DIRS[0])) {
        ctx.moveTo(ox + x * cell, oy + y * cell);
        ctx.lineTo(ox + (x + 1) * cell, oy + y * cell);
      }
      if (hasWall(maze, x, y, DIRS[3])) {
        ctx.moveTo(ox + x * cell, oy + y * cell);
        ctx.lineTo(ox + x * cell, oy + (y + 1) * cell);
      }
    }
  }
  ctx.stroke();

  // The exit is always marked, even before its corner of the map is explored.
  const exitX = ox + (maze.exit.x + 0.5) * cell;
  const exitY = oy + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = '#ffd60a';
  ctx.beginPath();
  ctx.moveTo(exitX, exitY - cell * 0.85);
  ctx.lineTo(exitX + cell * 0.95, exitY - cell * 0.45);
  ctx.lineTo(exitX, exitY - cell * 0.05);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffd60a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(exitX, exitY - cell * 0.85);
  ctx.lineTo(exitX, exitY + cell * 0.55);
  ctx.stroke();

  for (const key of maze.keys) {
    if (key.taken || !state.explored.has(cellIndex(maze, key.x, key.y))) continue;
    drawKeyIcon(ctx, ox + (key.x + 0.5) * cell, oy + (key.y + 0.5) * cell, cell * 0.85);
  }
  for (const guard of state.guards) {
    const gx = Math.floor(guard.x);
    const gy = Math.floor(guard.y);
    if (!state.explored.has(cellIndex(maze, gx, gy))) continue;
    ctx.fillStyle = guard.state === 'chase' ? '#ff4757' : '#ff8fa3';
    ctx.beginPath();
    ctx.arc(ox + guard.x * cell, oy + guard.y * cell, Math.max(3, cell * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0e7c86';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * cell, oy + state.player.y * cell, Math.max(4, cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  let ty = mapY + mapH + 42;
  ctx.fillStyle = p.accent;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', panelX + 18, ty);
  ty += 24;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '600 15.5px system-ui, sans-serif';
  const objective = state.keysTotal > 0 && state.maze.doors.some((d) => !d.open)
    ? ['Find the golden key, open the', 'locked door, reach the EXIT', 'portal before the guards catch you.']
    : ['Reach the glowing EXIT portal.', 'Grab coins and gems on the way,', 'and do not let guards catch you.'];
  for (const line of objective) { ctx.fillText(line, panelX + 18, ty); ty += 21; }
  ty += 8;
  ctx.fillStyle = 'rgba(255,255,255,0.66)';
  ctx.font = '600 14.5px system-ui, sans-serif';
  const help = [
    `Par time ${formatTime(state.par)} for 3 stars`,
    'Move: WASD / arrows, or click a cell',
    'Pause P · Restart R · Sound M',
  ];
  for (const line of help) { ctx.fillText(line, panelX + 18, ty); ty += 21; }

  if (state.toast && state.toastIn > 0) {
    const alpha = Math.min(1, state.toastIn);
    ctx.globalAlpha = alpha;
    panel(ctx, panelX + 14, VIEW.height - 78, panelW - 28, 48, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, panelX + panelW / 2, VIEW.height - 48);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}
