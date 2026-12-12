// Keyboard, mouse and touch input. Held keys become a movement vector;
// clicks and taps are reported in logical canvas coordinates for the screens
// and for click-to-walk pathfinding in the maze.

export function createInput(canvas, view) {
  const held = new Set();
  const input = {
    clicks: [],
    presses: [],
    moveVector() {
      let x = 0;
      let y = 0;
      if (held.has('arrowleft') || held.has('a')) x -= 1;
      if (held.has('arrowright') || held.has('d')) x += 1;
      if (held.has('arrowup') || held.has('w')) y -= 1;
      if (held.has('arrowdown') || held.has('s')) y += 1;
      return x || y ? { x, y } : null;
    },
    takeClicks() { return input.clicks.splice(0); },
    takePresses() { return input.presses.splice(0); },
  };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key.startsWith('arrow') || key === ' ') event.preventDefault();
    if (!event.repeat) input.presses.push(key);
    held.add(key);
  });
  window.addEventListener('keyup', (event) => held.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  };
  canvas.addEventListener('pointerdown', (event) => {
    input.clicks.push(toLogical(event));
  });
  return input;
}

export function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}
