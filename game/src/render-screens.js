// Menu screens: the title with its lantern-lit maze backdrop, the world map
// of 30 levels in 5 worlds with stars and locks, and the pause, win and lose
// overlays that close every timed, counted run.

import { LEVELS_PER_WORLD, TOTAL_LEVELS, VIEW, WORLDS, levelName } from './config.js';
import { formatTime, runScore, runStars } from './game-state.js';
import { totalStars } from './save-data.js';
import { drawCoinIcon, drawGemIcon, drawHeartIcon, drawKeyIcon, drawStarIcon } from './render-maze.js';

export function drawButton(ctx, rect, label, { primary = false, accent = '#ffd166' } = {}) {
  ctx.fillStyle = primary ? accent : 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  if (!primary) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = primary ? '#241c05' : '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function titleButtons() {
  const cx = VIEW.width / 2;
  return [
    { id: 'play', label: '▶  Play', rect: { x: cx - 170, y: 468, w: 340, h: 62 }, primary: true },
    { id: 'levels', label: 'Level Map · 30 Mazes', rect: { x: cx - 170, y: 544, w: 340, h: 56 } },
    { id: 'daily', label: 'Daily Seed Maze', rect: { x: cx - 170, y: 612, w: 340, h: 56 } },
  ];
}

function backdropMaze(ctx, time) {
  // A decorative labyrinth of glowing walls behind the title.
  ctx.fillStyle = '#0d0a24';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cell = 64;
  const cols = Math.ceil(VIEW.width / cell);
  const rows = Math.ceil(VIEW.height / cell);
  ctx.lineCap = 'round';
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const roll = h - Math.floor(h);
      ctx.strokeStyle = roll > 0.5 ? 'rgba(110,80,200,0.55)' : 'rgba(60,160,190,0.45)';
      ctx.lineWidth = 13;
      ctx.beginPath();
      if (roll > 0.28) {
        ctx.moveTo(x * cell, y * cell);
        ctx.lineTo((x + 1) * cell, y * cell);
      }
      if (roll <= 0.72) {
        ctx.moveTo(x * cell, y * cell);
        ctx.lineTo(x * cell, (y + 1) * cell);
      }
      ctx.stroke();
    }
  }
  const glow = ctx.createRadialGradient(VIEW.width / 2, 300, 60, VIEW.width / 2, 300, 560);
  glow.addColorStop(0, 'rgba(255,209,102,0.22)');
  glow.addColorStop(1, 'rgba(13,10,36,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Drifting fireflies.
  ctx.fillStyle = 'rgba(255,233,168,0.8)';
  for (let i = 0; i < 42; i++) {
    const fx = ((i * 173) % VIEW.width) + Math.sin(time * 0.7 + i) * 18;
    const fy = ((i * 97) % VIEW.height) + Math.cos(time * 0.5 + i * 1.7) * 14;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTitleScreen(ctx, save, time) {
  backdropMaze(ctx, time);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(255,190,60,0.65)';
  ctx.shadowBlur = 30;
  ctx.fillText('LUMEN LABYRINTH', cx, 168);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 31px system-ui, sans-serif';
  ctx.fillText('30 Mazes · 5 Worlds · 1 Way Out', cx, 218);
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Carry your lantern through fog, locked doors, spike traps and patrolling guards.', cx, 256);
  ctx.fillText('Every run is timed and counted. Beat par for 3 stars.', cx, 284);

  // Feature chips.
  const chips = [
    { draw: (x, y) => drawKeyIcon(ctx, x, y, 34), text: 'Keys & doors' },
    { draw: (x, y) => drawCoinIcon(ctx, x, y, 16), text: 'Coins & gems' },
    { draw: (x, y) => drawHeartIcon(ctx, x, y, 15), text: '3 hearts' },
    { draw: (x, y) => drawStarIcon(ctx, x, y, 17), text: 'Star ratings' },
    { draw: (x, y) => drawGemIcon(ctx, x, y, 16), text: 'Daily seed' },
  ];
  let chipX = cx - 470;
  for (const chip of chips) {
    ctx.fillStyle = 'rgba(10,8,32,0.72)';
    ctx.beginPath();
    ctx.roundRect(chipX, 322, 178, 58, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.stroke();
    chip.draw(chipX + 34, 351);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(chip.text, chipX + 58, 357);
    ctx.textAlign = 'center';
    chipX += 192;
  }

  for (const button of titleButtons()) {
    const label = button.id === 'play' && save.unlocked > 1
      ? `▶  Continue · Level ${Math.min(save.unlocked, TOTAL_LEVELS)}`
      : button.label;
    drawButton(ctx, button.rect, label, { primary: button.primary });
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`Progress: ${totalStars(save)} / 90 stars · level ${save.unlocked} unlocked`, cx, 712);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Move with WASD or arrow keys, or click a cell to walk there. P pauses, R restarts, M mutes.', cx, 742);
}

export function mapLevelRects() {
  const rects = [];
  for (let world = 0; world < WORLDS.length; world++) {
    for (let step = 0; step < LEVELS_PER_WORLD; step++) {
      const level = world * LEVELS_PER_WORLD + step + 1;
      rects.push({
        id: `level-${level}`,
        level,
        rect: { x: 408 + step * 132, y: 118 + world * 126, w: 112, h: 102 },
      });
    }
  }
  return rects;
}

export function drawMapScreen(ctx, save, time) {
  backdropMaze(ctx, time);
  ctx.fillStyle = 'rgba(8,6,26,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('Level Map', 48, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`30 mazes in 5 worlds · ${totalStars(save)} / 90 stars earned`, 50, 96);
  drawButton(ctx, { x: VIEW.width - 208, y: 30, w: 160, h: 52 }, '← Title');

  for (let world = 0; world < WORLDS.length; world++) {
    ctx.textAlign = 'left';
    const y = 118 + world * 126;
    const p = WORLDS[world].palette;
    ctx.fillStyle = p.panel;
    ctx.beginPath();
    ctx.roundRect(40, y, 336, 102, 16);
    ctx.fill();
    ctx.strokeStyle = p.wallTop;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = p.accent;
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.fillText(`${world + 1}. ${WORLDS[world].name}`, 62, y + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '600 15.5px system-ui, sans-serif';
    ctx.fillText(WORLDS[world].tagline, 62, y + 66);
    const worldStars = Array.from({ length: LEVELS_PER_WORLD }, (_, s) =>
      save.stars[world * LEVELS_PER_WORLD + s + 1] || 0).reduce((a, b) => a + b, 0);
    ctx.fillStyle = '#ffd60a';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`★ ${worldStars} / 18`, 62, y + 90);
  }

  for (const { level, rect } of mapLevelRects()) {
    const world = Math.floor((level - 1) / LEVELS_PER_WORLD);
    const p = WORLDS[world].palette;
    const locked = level > save.unlocked;
    ctx.fillStyle = locked ? 'rgba(255,255,255,0.06)' : p.panel;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 16);
    ctx.fill();
    ctx.strokeStyle = locked ? 'rgba(255,255,255,0.16)' : p.wallTop;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textAlign = 'center';
    if (locked) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.fillText('🔒', rect.x + rect.w / 2, rect.y + 52);
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.fillText(`Level ${level}`, rect.x + rect.w / 2, rect.y + 82);
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px system-ui, sans-serif';
      ctx.fillText(String(level), rect.x + rect.w / 2, rect.y + 46);
      const stars = save.stars[level] || 0;
      for (let i = 0; i < 3; i++) {
        drawStarIcon(ctx, rect.x + rect.w / 2 - 30 + i * 30, rect.y + 72, 13, i < stars);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.66)';
      ctx.font = '700 13.5px system-ui, sans-serif';
      ctx.fillText(save.bestTime[level] ? `best ${formatTime(save.bestTime[level])}` : 'not cleared',
        rect.x + rect.w / 2, rect.y + 94);
    }
    ctx.textAlign = 'left';
  }
}

function overlayCard(ctx, title, accent) {
  ctx.fillStyle = 'rgba(5,4,18,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const card = { x: VIEW.width / 2 - 330, y: 112, w: 660, h: 576 };
  ctx.fillStyle = 'rgba(16,13,40,0.97)';
  ctx.beginPath();
  ctx.roundRect(card.x, card.y, card.w, card.h, 24);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, card.y + 76);
  return card;
}

export function overlayButtons(kind) {
  const cx = VIEW.width / 2;
  if (kind === 'won') {
    return [
      { id: 'next', label: 'Next Maze ▶', rect: { x: cx - 280, y: 548, w: 270, h: 60 }, primary: true },
      { id: 'replay', label: 'Replay', rect: { x: cx + 10, y: 548, w: 270, h: 60 } },
      { id: 'levels', label: 'Level Map', rect: { x: cx - 140, y: 618, w: 280, h: 50 } },
    ];
  }
  if (kind === 'lost') {
    return [
      { id: 'replay', label: 'Try Again', rect: { x: cx - 280, y: 548, w: 270, h: 60 }, primary: true },
      { id: 'levels', label: 'Level Map', rect: { x: cx + 10, y: 548, w: 270, h: 60 } },
    ];
  }
  return [
    { id: 'resume', label: 'Resume', rect: { x: cx - 280, y: 470, w: 270, h: 60 }, primary: true },
    { id: 'replay', label: 'Restart', rect: { x: cx + 10, y: 470, w: 270, h: 60 } },
    { id: 'levels', label: 'Level Map', rect: { x: cx - 140, y: 544, w: 280, h: 52 } },
  ];
}

export function drawWinOverlay(ctx, state) {
  const card = overlayCard(ctx, state.daily ? 'Daily Maze Cleared!' : 'You Found the Way Out!', '#ffd60a');
  const cx = VIEW.width / 2;
  const stars = runStars(state);
  for (let i = 0; i < 3; i++) {
    drawStarIcon(ctx, cx - 92 + i * 92, card.y + 152, i === 1 ? 52 : 42, i < stars);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(state.daily ? state.seedText.replace('lumen-', '') : `Level ${state.level} · ${levelName(state.level)}`,
    cx, card.y + 222);
  const rows = [
    ['Time', `${formatTime(state.time)}  (par ${formatTime(state.par)})`],
    ['Steps', String(state.steps)],
    ['Coins + gems', `${state.coins} coins · ${state.gems} gems`],
    ['Hearts left', String(state.hearts)],
    ['Score', String(runScore(state))],
  ];
  let y = card.y + 262;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(label, cx - 250, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(value, cx + 250, y);
    y += 34;
  }
  ctx.textAlign = 'center';
  for (const button of overlayButtons('won')) {
    const label = button.id === 'next' && state.level >= TOTAL_LEVELS && !state.daily
      ? 'Level Map' : button.label;
    drawButton(ctx, button.rect, label, { primary: button.primary });
  }
}

export function drawLoseOverlay(ctx, state) {
  const card = overlayCard(ctx, 'The Lantern Went Out', '#ff8fa3');
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillText('Three hearts gone. The maze keeps its secret, this time.', cx, card.y + 140);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`You explored the map, took ${state.steps} steps and lasted ${formatTime(state.time)}.`, cx, card.y + 190);
  ctx.fillText('Tip: guards only chase what their cone of light can see.', cx, card.y + 228);
  ctx.fillText('Wait for a patrol to pass, then slip behind it.', cx, card.y + 262);
  for (let i = 0; i < 3; i++) drawHeartIcon(ctx, cx - 56 + i * 56, card.y + 330, 24, false);
  for (const button of overlayButtons('lost')) {
    drawButton(ctx, button.rect, button.label, { primary: button.primary, accent: '#ff8fa3' });
  }
}

export function drawPauseOverlay(ctx, state) {
  const card = overlayCard(ctx, 'Paused', '#6ee7ff');
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`${state.daily ? 'Daily Seed Maze' : `Level ${state.level} · ${levelName(state.level)}`}`
    + ` · ${formatTime(state.time)} · ${state.steps} steps`, cx, card.y + 140);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows or click a cell to walk. Keys open golden doors.', cx, card.y + 196);
  ctx.fillText('Spikes rise and fall: cross while they are down.', cx, card.y + 228);
  ctx.fillText('Guards chase inside their cone of light. Break line of sight to lose them.', cx, card.y + 260);
  for (const button of overlayButtons('paused')) {
    drawButton(ctx, button.rect, button.label, { primary: button.primary, accent: '#6ee7ff' });
  }
}
