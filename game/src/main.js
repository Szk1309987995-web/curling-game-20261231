// Frostline Curling — entry point: sizes the canvas, runs the frame loop,
// and honours ?shot= for the maker's screenshots (start, aim, play, end).

import { CANVAS_W, CANVAS_H } from './config.js';
import { Game } from './game.js';
import { bindInput } from './input.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const ctx = canvas.getContext('2d');
const game = new Game();
window.__game = game;
bindInput(canvas, game);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CANVAS_W, window.innerHeight / CANVAS_H);
  canvas.style.width = `${Math.floor(CANVAS_W * scale)}px`;
  canvas.style.height = `${Math.floor(CANVAS_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let last = performance.now();
let shotTimer = null;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen && game.overlay !== 'pause') game.update(dt);
  render(ctx, game);
  requestAnimationFrame(frame);
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
let frozen = false;
if (shot) {
  game.setupShotScene(shot);
  // The play scene is a frozen mid-slide moment: the stone, the brush and
  // the trail stay exactly where the maker placed them for the cover shot.
  frozen = shot === 'play';
  // Tell the screenshot script the frame is ready once it has been drawn.
  shotTimer = window.setTimeout(() => {
    window.__shotReady = true;
  }, 350);
} else {
  window.__shotReady = true;
}
void shotTimer;

requestAnimationFrame(frame);
