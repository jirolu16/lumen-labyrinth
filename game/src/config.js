// Lumen Labyrinth: 30 mazes, 5 worlds, 1 way out.
// Static configuration: the five worlds, their palettes, and how each of the
// 30 levels grows (size, guards, traps, locked doors, lantern reach).

export const VIEW = { width: 1280, height: 800, hudHeight: 68, panelWidth: 308 };

export const WORLDS = [
  {
    name: 'Verdant Hollow', tagline: 'Moss, fireflies and old stone',
    palette: {
      sky: '#0b1f16', floor: '#1d3a28', floorAlt: '#22432e', wall: '#3f6b4a',
      wallTop: '#5d9268', wallEdge: '#12291a', accent: '#ffd166', glow: '#9be15d',
      fog: '4,18,10', panel: '#10241a', ink: '#eaffea',
    },
  },
  {
    name: 'Crystal Deep', tagline: 'Amethyst caverns under the hill',
    palette: {
      sky: '#150b2e', floor: '#2a1b4d', floorAlt: '#311f57', wall: '#5b3a8e',
      wallTop: '#8a5fc0', wallEdge: '#1b0f38', accent: '#ffd166', glow: '#6ee7ff',
      fog: '10,4,28', panel: '#1c1238', ink: '#f1eaff',
    },
  },
  {
    name: 'Ember Vault', tagline: 'A forge that never cooled',
    palette: {
      sky: '#240b06', floor: '#40200f', floorAlt: '#482512', wall: '#7a3b1e',
      wallTop: '#b05c2c', wallEdge: '#2a1206', accent: '#ffe08a', glow: '#ff9a3c',
      fog: '24,8,2', panel: '#2c140a', ink: '#fff1e0',
    },
  },
  {
    name: 'Frostfall Keep', tagline: 'Blue ice and a locked gate',
    palette: {
      sky: '#07182b', floor: '#173550', floorAlt: '#1b3d5c', wall: '#3d6f9e',
      wallTop: '#6fa8cf', wallEdge: '#0a2238', accent: '#ffd166', glow: '#aee9ff',
      fog: '4,16,30', panel: '#0e2438', ink: '#e8f6ff',
    },
  },
  {
    name: 'Gilded Sanctum', tagline: 'The last door is gold',
    palette: {
      sky: '#1c1503', floor: '#38300f', floorAlt: '#403713', wall: '#77651f',
      wallTop: '#b39a35', wallEdge: '#241c05', accent: '#fff3b0', glow: '#ffd60a',
      fog: '20,15,2', panel: '#282004', ink: '#fffbe8',
    },
  },
];

export const LEVELS_PER_WORLD = 6;
export const TOTAL_LEVELS = WORLDS.length * LEVELS_PER_WORLD;

// Level n (1..30) difficulty curve. Mazes grow, lanterns shrink, and the
// later worlds add guards, spike traps and key-and-door detours.
export function levelSpec(level) {
  const world = Math.floor((level - 1) / LEVELS_PER_WORLD);
  const step = (level - 1) % LEVELS_PER_WORLD;
  return {
    level,
    world,
    cols: 13 + world * 3 + step * 2,
    rows: 11 + world * 2 + step * 2,
    guards: level < 3 ? 0 : Math.min(5, Math.floor((level - 1) / 5) + (step > 3 ? 1 : 0)),
    traps: level < 5 ? 0 : Math.min(14, 2 + Math.floor(level / 2)),
    doors: level < 4 ? 0 : Math.min(3, 1 + Math.floor((level - 4) / 9)),
    coins: 6 + level,
    gems: Math.floor(level / 6),
    lantern: Math.max(3.4, 5.6 - world * 0.45 - step * 0.12),
    braid: 0.10 + world * 0.02,
  };
}

export function levelName(level) {
  const spec = levelSpec(level);
  return `${WORLDS[spec.world].name} ${(level - 1) % LEVELS_PER_WORLD + 1}`;
}

// Par time in seconds for a solution of `solutionCells` cells: the yardstick
// for the 1-3 star rating on the win screen.
export function parTimeSeconds(solutionCells, spec) {
  return Math.round(solutionCells * 0.42 + spec.doors * 12 + spec.guards * 5);
}
