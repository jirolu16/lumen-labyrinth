// Progress saved in localStorage: unlocked levels, stars, best times and the
// daily-seed record. Guarded so the game still runs where storage is blocked.

const KEY = 'lumen-labyrinth-save-v1';

export function loadSave() {
  const fresh = { unlocked: 1, stars: {}, bestTime: {}, dailyBest: null, muted: false };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh;
    return { ...fresh, ...JSON.parse(raw) };
  } catch {
    return fresh;
  }
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ }
}

export function recordWin(save, level, stars, seconds) {
  save.stars[level] = Math.max(save.stars[level] || 0, stars);
  if (!save.bestTime[level] || seconds < save.bestTime[level]) save.bestTime[level] = seconds;
  save.unlocked = Math.max(save.unlocked, Math.min(30, level + 1));
  storeSave(save);
}

export function totalStars(save) {
  return Object.values(save.stars).reduce((sum, n) => sum + n, 0);
}
