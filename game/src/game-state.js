// One run of the maze: the lantern-bearer's smooth movement and wall
// collision, the explored map that fills as you go, pickups, locked doors,
// spike traps, hearts, and the timer and step counter every run is judged by.

import { WORLDS, levelSpec, parTimeSeconds } from './config.js';
import { DIRS, cellIndex, edgeKey, generateMaze, hasWall, lineOfSight } from './maze-generator.js';
import { findPath, nextWaypoint } from './pathfinding.js';
import { spawnGuards, updateGuards } from './guards.js';

export function newRun(level, seedText, options = {}) {
  const spec = options.spec || levelSpec(level);
  const maze = generateMaze(spec, seedText);
  const state = {
    level,
    spec,
    world: WORLDS[spec.world],
    maze,
    seedText,
    daily: Boolean(options.daily),
    player: {
      x: maze.start.x + 0.5, y: maze.start.y + 0.5,
      facing: -Math.PI / 2, moving: false, walkPhase: 0, cell: { ...maze.start },
    },
    guards: spawnGuards(maze, seedText),
    explored: new Set(),
    seenExit: false,
    time: 0,
    steps: 0,
    hearts: 3,
    keysHeld: 0,
    keysTotal: maze.keys.length,
    coins: 0,
    gems: 0,
    invulnerable: 0,
    clickPath: null,
    toast: null,
    toastIn: 0,
    particles: [],
    events: [],
    status: 'playing',
    par: parTimeSeconds(maze.solution.length, spec),
    hurtFlash: 0,
  };
  revealAround(state);
  return state;
}

export function revealAround(state) {
  const { maze, player, spec } = state;
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  const radius = Math.ceil(spec.lantern);
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const dist = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
      if (dist > spec.lantern) continue;
      if (dist > 1.2 && !lineOfSight(maze, player, { x: x + 0.5, y: y + 0.5 })) continue;
      state.explored.add(cellIndex(maze, x, y));
      if (x === maze.exit.x && y === maze.exit.y) state.seenExit = true;
    }
  }
}

export function exploredPercent(state) {
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

function wallSegmentsNear(state) {
  const { maze, player } = state;
  const segments = [];
  const cx = Math.floor(player.x);
  const cy = Math.floor(player.y);
  for (let y = cy - 1; y <= cy + 1; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (hasWall(maze, x, y, DIRS[0])) segments.push([x, y, x + 1, y]);
      if (hasWall(maze, x, y, DIRS[3])) segments.push([x, y, x, y + 1]);
      if (y === maze.rows - 1 && hasWall(maze, x, y, DIRS[2])) segments.push([x, y + 1, x + 1, y + 1]);
      if (x === maze.cols - 1 && hasWall(maze, x, y, DIRS[1])) segments.push([x + 1, y, x + 1, y + 1]);
    }
  }
  for (const door of maze.doors) {
    if (door.open) continue;
    if (Math.abs(door.x - cx) > 1 || Math.abs(door.y - cy) > 1) continue;
    if (door.nx === door.x + 1) segments.push([door.x + 1, door.y, door.x + 1, door.y + 1]);
    else if (door.nx === door.x - 1) segments.push([door.x, door.y, door.x, door.y + 1]);
    else if (door.ny === door.y + 1) segments.push([door.x, door.y + 1, door.x + 1, door.y + 1]);
    else segments.push([door.x, door.y, door.x + 1, door.y]);
  }
  return segments;
}

function collideWithWalls(state) {
  const player = state.player;
  const radius = 0.30;
  for (const [x1, y1, x2, y2] of wallSegmentsNear(state)) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSq = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((player.x - x1) * dx + (player.y - y1) * dy) / lengthSq));
    const nearX = x1 + dx * t;
    const nearY = y1 + dy * t;
    const pushX = player.x - nearX;
    const pushY = player.y - nearY;
    const dist = Math.hypot(pushX, pushY);
    if (dist > 0 && dist < radius) {
      player.x = nearX + (pushX / dist) * radius;
      player.y = nearY + (pushY / dist) * radius;
    }
  }
}

function toast(state, text) {
  state.toast = text;
  state.toastIn = 2.6;
}

function burst(state, x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 2.2;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.55 + Math.random() * 0.4, color,
    });
  }
}

function hurt(state, reason) {
  state.hearts -= 1;
  state.hurtFlash = 0.5;
  state.events.push('hurt');
  if (state.hearts <= 0) {
    state.status = 'lost';
    state.events.push('lose');
    return;
  }
  const { maze } = state;
  state.player.x = maze.start.x + 0.5;
  state.player.y = maze.start.y + 0.5;
  state.player.cell = { ...maze.start };
  state.clickPath = null;
  state.invulnerable = 2.5;
  state.time += 10;
  toast(state, reason === 'caught'
    ? 'Caught! Back to the start, +10s'
    : 'Spikes! Back to the start, +10s');
  revealAround(state);
}

function tryOpenDoorNear(state) {
  const { maze, player } = state;
  for (const door of maze.doors) {
    if (door.open) continue;
    const midX = (door.x + door.nx) / 2 + 0.5;
    const midY = (door.y + door.ny) / 2 + 0.5;
    if (Math.hypot(player.x - midX, player.y - midY) > 0.85) continue;
    if (state.keysHeld > 0) {
      door.open = true;
      state.keysHeld -= 1;
      state.events.push('door');
      toast(state, 'The key turns. Door open!');
      burst(state, midX, midY, '#ffd166', 18);
    } else if (!door.warnedAt || state.time - door.warnedAt > 2) {
      door.warnedAt = state.time;
      state.events.push('locked');
      toast(state, 'Locked. Find a golden key first.');
    }
  }
}

function collectPickups(state) {
  const { maze, player } = state;
  const near = (item) => !item.taken
    && Math.hypot(player.x - (item.x + 0.5), player.y - (item.y + 0.5)) < 0.52;
  for (const coin of maze.coins) {
    if (!near(coin)) continue;
    coin.taken = true;
    state.coins += 1;
    state.events.push('coin');
    burst(state, coin.x + 0.5, coin.y + 0.5, '#ffd166', 8);
  }
  for (const gem of maze.gems) {
    if (!near(gem)) continue;
    gem.taken = true;
    state.gems += 1;
    state.events.push('gem');
    toast(state, 'A star gem! +250');
    burst(state, gem.x + 0.5, gem.y + 0.5, '#6ee7ff', 16);
  }
  for (const key of maze.keys) {
    if (!near(key)) continue;
    key.taken = true;
    state.keysHeld += 1;
    state.events.push('key');
    toast(state, 'Golden key found!');
    burst(state, key.x + 0.5, key.y + 0.5, '#ffe08a', 16);
  }
}

export function spikeUp(trap, time) {
  return Math.sin(time * 1.7 + trap.phase) > 0.25;
}

function checkTraps(state) {
  if (state.invulnerable > 0) return;
  const { maze, player } = state;
  for (const trap of maze.traps) {
    if (Math.floor(player.x) !== trap.x || Math.floor(player.y) !== trap.y) continue;
    if (spikeUp(trap, state.time)
      && Math.hypot(player.x - (trap.x + 0.5), player.y - (trap.y + 0.5)) < 0.34) {
      hurt(state, 'spikes');
      return;
    }
  }
}

export function sendPlayerTo(state, cell) {
  const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  state.clickPath = findPath(state.maze, from, cell, { canOpenDoors: state.keysHeld > 0 });
  return Boolean(state.clickPath);
}

// move is a unit-ish vector from keyboard/touch, or null when click-walking.
export function updateRun(state, dt, move) {
  if (state.status !== 'playing') return;
  state.time += dt;
  state.invulnerable = Math.max(0, state.invulnerable - dt);
  state.hurtFlash = Math.max(0, state.hurtFlash - dt);
  state.toastIn = Math.max(0, state.toastIn - dt);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  const player = state.player;
  let vx = 0;
  let vy = 0;
  if (move && (move.x || move.y)) {
    const len = Math.hypot(move.x, move.y);
    vx = (move.x / len) * 4.3;
    vy = (move.y / len) * 4.3;
    state.clickPath = null;
  } else if (state.clickPath) {
    const waypoint = nextWaypoint(state.clickPath, player);
    if (waypoint) {
      const dx = waypoint.x - player.x;
      const dy = waypoint.y - player.y;
      const dist = Math.hypot(dx, dy) || 1;
      vx = (dx / dist) * 4.3;
      vy = (dy / dist) * 4.3;
    } else {
      const lastCell = state.clickPath[state.clickPath.length - 1];
      const dx = lastCell.x + 0.5 - player.x;
      const dy = lastCell.y + 0.5 - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.08) {
        vx = (dx / dist) * 4.3;
        vy = (dy / dist) * 4.3;
      } else {
        state.clickPath = null;
      }
    }
  }
  player.moving = Boolean(vx || vy);
  if (player.moving) {
    player.facing = Math.atan2(vy, vx);
    player.walkPhase += dt * 11;
    const substeps = 3;
    for (let i = 0; i < substeps; i++) {
      player.x += (vx * dt) / substeps;
      player.y += (vy * dt) / substeps;
      collideWithWalls(state);
    }
    const cell = { x: Math.floor(player.x), y: Math.floor(player.y) };
    if (cell.x !== player.cell.x || cell.y !== player.cell.y) {
      player.cell = cell;
      state.steps += 1;
      state.events.push('step');
      revealAround(state);
    }
  }

  tryOpenDoorNear(state);
  collectPickups(state);
  checkTraps(state);
  if (state.status !== 'playing') return;
  if (updateGuards(state, dt)) {
    hurt(state, 'caught');
    return;
  }

  const { maze } = state;
  if (Math.hypot(player.x - (maze.exit.x + 0.5), player.y - (maze.exit.y + 0.5)) < 0.58) {
    state.status = 'won';
    state.events.push('win');
    burst(state, maze.exit.x + 0.5, maze.exit.y + 0.5, '#ffd166', 42);
  }
}

export function runScore(state) {
  const timeBonus = Math.max(0, Math.round((state.par * 1.6 - state.time) * 5));
  return state.coins * 50 + state.gems * 250 + timeBonus + state.hearts * 100;
}

export function runStars(state) {
  if (state.time <= state.par) return 3;
  if (state.time <= state.par * 1.6) return 2;
  return 1;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

export { edgeKey };
