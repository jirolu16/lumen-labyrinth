// A* pathfinding over maze cells. Guards patrol and chase with it, and a
// mouse click sends the lantern-bearer walking the route it finds. Locked
// doors block the search unless the caller says a key can open them.

import { DIRS, cellIndex, edgeKey, hasWall, inBounds } from './maze-generator.js';

export function findPath(maze, from, to, options = {}) {
  const { canOpenDoors = false } = options;
  const locked = new Set(maze.doors.filter((d) => !d.open).map((d) => d.key));
  const open = [{ x: from.x, y: from.y, g: 0, f: 0 }];
  const cameFrom = new Map();
  const gScore = new Map([[cellIndex(maze, from.x, from.y), 0]]);
  const heuristic = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);
  while (open.length) {
    let bestAt = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestAt].f) bestAt = i;
    const current = open.splice(bestAt, 1)[0];
    if (current.x === to.x && current.y === to.y) {
      const path = [current];
      let key = cellIndex(maze, current.x, current.y);
      while (cameFrom.has(key)) {
        const prev = cameFrom.get(key);
        path.push(prev);
        key = cellIndex(maze, prev.x, prev.y);
      }
      return path.reverse().map(({ x, y }) => ({ x, y }));
    }
    for (const dir of DIRS) {
      if (hasWall(maze, current.x, current.y, dir)) continue;
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      if (!canOpenDoors && locked.has(edgeKey(current.x, current.y, nx, ny))) continue;
      const ni = cellIndex(maze, nx, ny);
      const g = current.g + 1;
      if (gScore.has(ni) && gScore.get(ni) <= g) continue;
      gScore.set(ni, g);
      cameFrom.set(ni, { x: current.x, y: current.y });
      open.push({ x: nx, y: ny, g, f: g + heuristic(nx, ny) });
    }
  }
  return null;
}

// The next cell centre to walk toward along a path, skipping cells the
// walker already stands in. Returns null when the path is finished.
export function nextWaypoint(path, walker) {
  if (!path || path.length < 2) return null;
  const walkerCell = { x: Math.floor(walker.x), y: Math.floor(walker.y) };
  let onPath = -1;
  for (let i = 0; i < path.length; i++) {
    if (path[i].x === walkerCell.x && path[i].y === walkerCell.y) onPath = i;
  }
  let targetIndex;
  if (onPath >= 0) {
    targetIndex = onPath + 1;
  } else {
    let nearest = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < path.length; i++) {
      const dist = Math.hypot(walker.x - (path[i].x + 0.5), walker.y - (path[i].y + 0.5));
      if (dist < nearestDist) { nearestDist = dist; nearest = i; }
    }
    targetIndex = nearest;
  }
  if (targetIndex >= path.length) return null;
  const cell = path[targetIndex];
  return { x: cell.x + 0.5, y: cell.y + 0.5, index: targetIndex };
}
