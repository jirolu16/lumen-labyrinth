// Lumen Labyrinth entry point: screen flow (title, level map, run, pause,
// win, lose), the animation loop, click routing for buttons and click-to-walk,
// and draining run events into synthesized sound effects.

import { TOTAL_LEVELS, VIEW, levelSpec } from './config.js';
import { dailySeedText } from './rng.js';
import { newRun, sendPlayerTo, updateRun, runStars } from './game-state.js';
import { createInput, pointInRect } from './input.js';
import { isMuted, setMuted, sfx } from './audio-synth.js';
import { loadSave, recordWin, storeSave } from './save-data.js';
import { drawMazeScene, mazeLayout } from './render-maze.js';
import { drawHud, drawMinimapPanel, hudButtonRects } from './render-hud.js';
import {
  drawLoseOverlay, drawMapScreen, drawPauseOverlay, drawTitleScreen, drawWinOverlay,
  mapLevelRects, overlayButtons, titleButtons,
} from './render-screens.js';
import { stagedCoverRun, stagedEmberRun, stagedSave, stagedWinRun } from './shot-scenes.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = createInput(canvas, VIEW);
const save = loadSave();
setMuted(Boolean(save.muted));

let screen = 'title';
let run = null;
let paused = false;
let recordedWin = false;
const shot = new URLSearchParams(location.search).get('shot');

if (shot === 'cover') { run = stagedCoverRun(); screen = 'play'; }
else if (shot === 'ember') { run = stagedEmberRun(); screen = 'play'; }
else if (shot === 'win') { run = stagedWinRun(); screen = 'play'; }
else if (shot === 'map') { Object.assign(save, stagedSave()); screen = 'map'; }

function startLevel(level) {
  run = newRun(level, `lumen-level-${level}`);
  screen = 'play';
  paused = false;
  recordedWin = false;
}

function startDaily() {
  const seed = dailySeedText();
  const spec = { ...levelSpec(14), world: new Date().getDate() % 5 };
  run = newRun(0, seed, { daily: true, spec });
  screen = 'play';
  paused = false;
  recordedWin = false;
}

function toggleMute() {
  setMuted(!isMuted());
  save.muted = isMuted();
  storeSave(save);
}

function handleAction(id) {
  sfx.click();
  if (id === 'play') startLevel(Math.min(save.unlocked, TOTAL_LEVELS));
  else if (id === 'levels') screen = 'map';
  else if (id === 'daily') startDaily();
  else if (id === 'title') screen = 'title';
  else if (id === 'pause' && run?.status === 'playing') paused = !paused;
  else if (id === 'resume') paused = false;
  else if (id === 'restart' || id === 'replay') {
    if (run?.daily) startDaily();
    else if (run) startLevel(run.level);
  } else if (id === 'map') screen = 'map';
  else if (id === 'mute') toggleMute();
  else if (id === 'next') {
    if (run?.daily || run.level >= TOTAL_LEVELS) screen = 'map';
    else startLevel(run.level + 1);
  } else if (id.startsWith('level-')) {
    const level = Number(id.slice(6));
    if (level <= save.unlocked) startLevel(level);
  }
}

function currentButtons() {
  if (screen === 'title') return titleButtons();
  if (screen === 'map') {
    return [{ id: 'title', rect: { x: VIEW.width - 208, y: 30, w: 160, h: 52 } },
      ...mapLevelRects()];
  }
  if (screen === 'play' && run) {
    if (run.status === 'won') return overlayButtons('won');
    if (run.status === 'lost') return overlayButtons('lost');
    if (paused) return [...hudButtonRects(), ...overlayButtons('paused')];
    return hudButtonRects();
  }
  return [];
}

function handleClicks() {
  for (const click of input.takeClicks()) {
    const button = currentButtons().find((b) => pointInRect(click, b.rect));
    if (button) { handleAction(button.id); continue; }
    if (screen === 'play' && run && run.status === 'playing' && !paused) {
      const layout = mazeLayout(run.maze);
      const cell = {
        x: Math.floor((click.x - layout.ox) / layout.cell),
        y: Math.floor((click.y - layout.oy) / layout.cell),
      };
      if (cell.x >= 0 && cell.y >= 0 && cell.x < run.maze.cols && cell.y < run.maze.rows) {
        sendPlayerTo(run, cell);
      }
    }
  }
}

function handlePresses() {
  for (const key of input.takePresses()) {
    if (key === 'm') toggleMute();
    else if (screen === 'title' && (key === 'enter' || key === ' ')) handleAction('play');
    else if (screen === 'play' && run) {
      if (key === 'p') paused = !paused;
      else if (key === 'r') handleAction('restart');
      else if (key === 'escape') screen = 'map';
      else if (key === 'enter' && run.status === 'won') handleAction('next');
      else if (key === 'enter' && run.status === 'lost') handleAction('replay');
    } else if (screen === 'map' && key === 'escape') screen = 'title';
  }
}

function drainEvents() {
  if (!run) return;
  for (const event of run.events.splice(0)) {
    if (sfx[event]) sfx[event]();
  }
  if (run.status === 'won' && !recordedWin && !shot) {
    recordedWin = true;
    if (run.daily) {
      if (!save.dailyBest || run.time < save.dailyBest) save.dailyBest = run.time;
      storeSave(save);
    } else {
      recordWin(save, run.level, runStars(run), run.time);
    }
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  handleClicks();
  handlePresses();

  if (screen === 'title') {
    drawTitleScreen(ctx, save, time);
  } else if (screen === 'map') {
    drawMapScreen(ctx, save, time);
  } else if (screen === 'play' && run) {
    if (!paused && !shot) updateRun(run, dt, input.moveVector());
    drainEvents();
    drawMazeScene(ctx, run, shot ? 12.5 : time);
    drawHud(ctx, run, isMuted());
    drawMinimapPanel(ctx, run);
    if (run.status === 'won') drawWinOverlay(ctx, run);
    else if (run.status === 'lost') drawLoseOverlay(ctx, run);
    else if (paused) drawPauseOverlay(ctx, run);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
