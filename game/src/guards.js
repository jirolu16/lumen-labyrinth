// Patrolling guards: they walk A* routes between far corners of the maze,
// spot the lantern-bearer by line of sight inside a vision cone, chase, and
// send a caught runner back to the start with one heart fewer.

import { lineOfSight } from './maze-generator.js';
import { findPath, nextWaypoint } from './pathfinding.js';
import { makeRng } from './rng.js';

export function spawnGuards(maze, seedText) {
  const rng = makeRng(`${seedText}-guards`);
  return maze.guardSpawns.map((spawn, i) => ({
    x: spawn.x + 0.5,
    y: spawn.y + 0.5,
    home: spawn,
    facing: rng.range(0, Math.PI * 2),
    state: 'patrol',
    path: null,
    repathIn: i * 0.4,
    alert: 0,
    rng,
  }));
}

function guardSeesPlayer(maze, guard, player) {
  const dx = player.x - guard.x;
  const dy = player.y - guard.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 4.6) return false;
  if (dist > 1.7) {
    const dot = (Math.cos(guard.facing) * dx + Math.sin(guard.facing) * dy) / (dist || 1);
    if (dot < 0.25) return false;
  }
  return lineOfSight(maze, guard, player);
}

function walkToward(guard, target, speed, dt) {
  const dx = target.x - guard.x;
  const dy = target.y - guard.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.03) return true;
  const step = Math.min(dist, speed * dt);
  guard.x += (dx / dist) * step;
  guard.y += (dy / dist) * step;
  guard.facing = Math.atan2(dy, dx);
  return dist - step < 0.05;
}

export function updateGuards(state, dt) {
  const { maze, player } = state;
  for (const guard of state.guards) {
    const sees = guardSeesPlayer(maze, guard, player);
    if (sees && guard.state !== 'chase') {
      guard.state = 'chase';
      guard.alert = 1;
      guard.repathIn = 0;
      state.events.push('alarm');
    } else if (!sees && guard.state === 'chase') {
      guard.alert -= dt * 0.45;
      if (guard.alert <= 0) { guard.state = 'patrol'; guard.path = null; }
    } else if (sees) {
      guard.alert = 1;
    }

    guard.repathIn -= dt;
    if (guard.repathIn <= 0) {
      guard.repathIn = guard.state === 'chase' ? 0.45 : 2.5;
      const from = { x: Math.floor(guard.x), y: Math.floor(guard.y) };
      const to = guard.state === 'chase'
        ? { x: Math.floor(player.x), y: Math.floor(player.y) }
        : {
          x: guard.rng.int(0, maze.cols - 1),
          y: guard.rng.int(0, maze.rows - 1),
        };
      guard.path = findPath(maze, from, to);
    }

    const speed = guard.state === 'chase' ? 3.05 : 2.0;
    const waypoint = nextWaypoint(guard.path, guard);
    if (waypoint) walkToward(guard, waypoint, speed, dt);
    else if (guard.state === 'chase') walkToward(guard, player, speed, dt);

    if (state.invulnerable <= 0
      && Math.hypot(player.x - guard.x, player.y - guard.y) < 0.48) {
      state.events.push('caught');
      return true;
    }
  }
  return false;
}
