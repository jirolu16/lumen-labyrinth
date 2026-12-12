// Procedural maze generation: an iterative recursive-backtracker carves a
// perfect maze, a braid pass knocks extra loops through, then the exit, keys,
// locked doors, coins, gems, spike traps and guard posts are placed on cells
// chosen by breadth-first distance so every run is solvable by construction.

import { makeRng } from './rng.js';

export const WALL = { N: 1, E: 2, S: 4, W: 8 };
export const DIRS = [
  { dx: 0, dy: -1, wall: WALL.N, opposite: WALL.S, name: 'N' },
  { dx: 1, dy: 0, wall: WALL.E, opposite: WALL.W, name: 'E' },
  { dx: 0, dy: 1, wall: WALL.S, opposite: WALL.N, name: 'S' },
  { dx: -1, dy: 0, wall: WALL.W, opposite: WALL.E, name: 'W' },
];

export const cellIndex = (maze, x, y) => y * maze.cols + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
export const hasWall = (maze, x, y, dir) => (maze.walls[cellIndex(maze, x, y)] & dir.wall) !== 0;

function carvePassages(maze, rng) {
  const visited = new Uint8Array(maze.cols * maze.rows);
  const stack = [{ x: 0, y: maze.rows - 1 }];
  visited[cellIndex(maze, 0, maze.rows - 1)] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    maze.walls[cellIndex(maze, cell.x, cell.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
}

function braidLoops(maze, rng, braid) {
  const deadEnds = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const open = DIRS.filter((dir) => !hasWall(maze, x, y, dir)).length;
      if (open === 1) deadEnds.push({ x, y });
    }
  }
  for (const cell of deadEnds) {
    if (rng() > braid) continue;
    const closed = DIRS.filter((dir) => hasWall(maze, cell.x, cell.y, dir)
      && inBounds(maze, cell.x + dir.dx, cell.y + dir.dy));
    if (!closed.length) continue;
    const dir = rng.pick(closed);
    maze.walls[cellIndex(maze, cell.x, cell.y)] &= ~dir.wall;
    maze.walls[cellIndex(maze, cell.x + dir.dx, cell.y + dir.dy)] &= ~dir.opposite;
  }
}

// Breadth-first distances from a cell, optionally treating locked doors as
// walls. Returns distance and parent arrays indexed by cell.
export function bfsFrom(maze, start, blockedEdges = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const parent = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const dir of DIRS) {
      if (hasWall(maze, cell.x, cell.y, dir)) continue;
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      if (blockedEdges && blockedEdges.has(edgeKey(cell.x, cell.y, nx, ny))) continue;
      const ni = cellIndex(maze, nx, ny);
      if (dist[ni] !== -1) continue;
      dist[ni] = dist[cellIndex(maze, cell.x, cell.y)] + 1;
      parent[ni] = cellIndex(maze, cell.x, cell.y);
      queue.push({ x: nx, y: ny });
    }
  }
  return { dist, parent };
}

export function edgeKey(x1, y1, x2, y2) {
  return x1 < x2 || (x1 === x2 && y1 < y2) ? `${x1},${y1}-${x2},${y2}` : `${x2},${y2}-${x1},${y1}`;
}

function pathFromParents(maze, parent, target) {
  const path = [];
  let at = cellIndex(maze, target.x, target.y);
  while (at !== -1) {
    path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
    at = parent[at];
  }
  return path.reverse();
}

function deadEndCells(maze) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (DIRS.filter((dir) => !hasWall(maze, x, y, dir)).length === 1) cells.push({ x, y });
    }
  }
  return cells;
}

// Locked doors sit on the solution path; each key hides in a dead end that is
// reachable without crossing its door, so the level can never soft-lock.
function placeDoorsAndKeys(maze, spec, rng, solution) {
  const doors = [];
  const keys = [];
  const blocked = new Set();
  const deadEnds = rng.shuffle(deadEndCells(maze)
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y)
      && !(c.x === maze.exit.x && c.y === maze.exit.y)));
  for (let i = 0; i < spec.doors; i++) {
    const at = Math.floor(solution.length * (0.35 + 0.2 * i));
    if (at < 2 || at >= solution.length - 1) break;
    const a = solution[at];
    const b = solution[at + 1];
    const key = edgeKey(a.x, a.y, b.x, b.y);
    if (blocked.has(key)) continue;
    const trial = new Set(blocked);
    trial.add(key);
    const reach = bfsFrom(maze, maze.start, trial);
    const keyCell = deadEnds.find((c) => reach.dist[cellIndex(maze, c.x, c.y)] > 3
      && !keys.some((k) => k.x === c.x && k.y === c.y));
    if (!keyCell) continue;
    blocked.add(key);
    doors.push({ x: a.x, y: a.y, nx: b.x, ny: b.y, open: false, key: key });
    keys.push({ x: keyCell.x, y: keyCell.y, taken: false });
  }
  return { doors, keys };
}

export function generateMaze(spec, seedText) {
  const rng = makeRng(seedText);
  const maze = {
    cols: spec.cols,
    rows: spec.rows,
    walls: new Uint8Array(spec.cols * spec.rows).fill(15),
    start: { x: 0, y: spec.rows - 1 },
    exit: { x: spec.cols - 1, y: 0 },
    doors: [], keys: [], coins: [], gems: [], traps: [], guardSpawns: [],
    solution: [],
  };
  carvePassages(maze, rng);
  braidLoops(maze, rng, spec.braid);

  // The exit is the farthest cell from the start: the way out is worth finding.
  const fromStart = bfsFrom(maze, maze.start);
  let farthest = maze.start;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (fromStart.dist[cellIndex(maze, x, y)] > fromStart.dist[cellIndex(maze, farthest.x, farthest.y)]) {
        farthest = { x, y };
      }
    }
  }
  maze.exit = farthest;
  maze.solution = pathFromParents(maze, fromStart.parent, maze.exit);

  const placed = placeDoorsAndKeys(maze, spec, rng, maze.solution);
  maze.doors = placed.doors;
  maze.keys = placed.keys;

  const taken = new Set([
    `${maze.start.x},${maze.start.y}`, `${maze.exit.x},${maze.exit.y}`,
    ...maze.keys.map((k) => `${k.x},${k.y}`),
  ]);
  const scatter = (count, minDist, list, extra = {}) => {
    let guard = 0;
    while (list.length < count && guard++ < 4000) {
      const x = rng.int(0, maze.cols - 1);
      const y = rng.int(0, maze.rows - 1);
      const id = `${x},${y}`;
      if (taken.has(id)) continue;
      if (fromStart.dist[cellIndex(maze, x, y)] < minDist) continue;
      taken.add(id);
      list.push({ x, y, taken: false, ...extra });
    }
  };
  scatter(spec.coins, 3, maze.coins);
  scatter(spec.gems, 8, maze.gems);
  scatter(spec.traps, 6, maze.traps, { phase: rng.range(0, Math.PI * 2) });
  const spawns = [];
  scatter(spec.guards, 10, spawns);
  maze.guardSpawns = spawns.map(({ x, y }) => ({ x, y }));
  maze.seedText = seedText;
  return maze;
}

// True when the straight line between two cell centres crosses no wall:
// the guard's line of sight and the lantern's light both use it.
export function lineOfSight(maze, a, b) {
  const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 4));
  let prev = { x: Math.floor(a.x), y: Math.floor(a.y) };
  for (let i = 1; i <= steps; i++) {
    const px = a.x + (b.x - a.x) * (i / steps);
    const py = a.y + (b.y - a.y) * (i / steps);
    const cell = { x: Math.floor(px), y: Math.floor(py) };
    if (cell.x !== prev.x || cell.y !== prev.y) {
      const dir = DIRS.find((d) => prev.x + d.dx === cell.x && prev.y + d.dy === cell.y);
      if (!dir || hasWall(maze, prev.x, prev.y, dir)) return false;
      prev = cell;
    }
  }
  return true;
}
