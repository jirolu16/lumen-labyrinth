// Deterministic staged scenes for the entry screenshots (?shot=cover, ember,
// map, win). Each one is the real game rendered mid-run: the player is walked
// along the true solution so the explored map, timer, steps and pickups tell
// the story of a run already in progress.

import { newRun, revealAround } from './game-state.js';

function walkSolution(state, fraction) {
  const path = state.maze.solution;
  const stop = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i <= stop; i += 2) {
    state.player.x = path[i].x + 0.5;
    state.player.y = path[i].y + 0.5;
    revealAround(state);
  }
  const at = path[stop];
  const next = path[Math.min(path.length - 1, stop + 1)];
  state.player.x = at.x + 0.5;
  state.player.y = at.y + 0.5;
  state.player.cell = { ...at };
  state.player.facing = Math.atan2(next.y - at.y, next.x - at.x);
  state.player.moving = true;
  state.player.walkPhase = 2.2;
  state.steps = Math.round(stop * 1.35);
  revealAround(state);
  return at;
}

function collectSome(state, coins, gems) {
  let left = coins;
  for (const coin of state.maze.coins) {
    if (left <= 0) break;
    if (state.explored.has(coin.y * state.maze.cols + coin.x)) { coin.taken = true; left--; }
  }
  state.coins = coins - left;
  state.gems = gems;
  for (const gem of state.maze.gems.slice(0, gems)) gem.taken = true;
}

export function stagedCoverRun() {
  const state = newRun(8, 'lumen-level-8');
  walkSolution(state, 0.58);
  collectSome(state, 9, 1);
  state.time = 84.6;
  state.steps = 187;
  state.coins = 9;
  state.keysHeld = 1;
  state.toast = 'Golden key found!';
  state.toastIn = 2.6;
  if (state.guards[0]) {
    const guard = state.guards[0];
    guard.x = state.player.x + 2.6;
    guard.y = state.player.y - 1.4;
    guard.facing = Math.atan2(state.player.y - guard.y, state.player.x - guard.x);
    guard.state = 'patrol';
  }
  return state;
}

export function stagedEmberRun() {
  const state = newRun(16, 'lumen-level-16');
  walkSolution(state, 0.44);
  collectSome(state, 13, 1);
  state.time = 132.3;
  state.hearts = 2;
  state.keysHeld = 1;
  state.toast = 'A guard spotted your lantern!';
  state.toastIn = 2.6;
  if (state.guards[0]) {
    const guard = state.guards[0];
    guard.x = state.player.x - 2.2;
    guard.y = state.player.y + 1.6;
    guard.facing = Math.atan2(state.player.y - guard.y, state.player.x - guard.x);
    guard.state = 'chase';
  }
  if (state.guards[1]) {
    state.guards[1].x = state.player.x + 3.4;
    state.guards[1].y = state.player.y + 2.2;
    state.guards[1].facing = Math.PI;
  }
  return state;
}

export function stagedWinRun() {
  const state = newRun(12, 'lumen-level-12');
  walkSolution(state, 0.97);
  collectSome(state, 16, 2);
  state.player.x = state.maze.exit.x + 0.5;
  state.player.y = state.maze.exit.y + 0.5;
  revealAround(state);
  state.time = Math.round(state.par * 0.82) + 0.4;
  state.steps = Math.round(state.maze.solution.length * 1.28);
  state.keysHeld = 0;
  state.status = 'won';
  return state;
}

export function stagedSave() {
  const save = { unlocked: 19, stars: {}, bestTime: {}, dailyBest: null, muted: false };
  const stars = [3, 3, 2, 3, 2, 3, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 2, 3];
  stars.forEach((n, i) => {
    save.stars[i + 1] = n;
    save.bestTime[i + 1] = 42 + i * 9.3;
  });
  return save;
}
