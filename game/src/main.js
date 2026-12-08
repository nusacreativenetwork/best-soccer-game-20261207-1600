// Boot and the fixed-timestep loop. This file wires the pieces together: it owns
// the canvas, the screen scaling, the per-frame input read and the state changes
// on title / pause / full-time. The match itself lives in match.js.

import { STEP, VIEW } from './config.js';
import { attachInput, endFrame, held, mouseState, moveVector, wasPressed } from './input.js';
import { ensureAudio, playClick, playGoalCheer, playWhistle, setCrowd, toggleMute } from './audio.js';
import { makeMatch, startMatch, stepMatch, toTitle, SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './match.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shotName = params.get('shot');
const autoplay = params.get('autoplay') === '1';

const match = makeMatch(seed);
attachInput(canvas);

let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  scale = Math.min(w / VIEW.width, h / VIEW.height);
  offsetX = (w - VIEW.width * scale) / 2;
  offsetY = (h - VIEW.height * scale) / 2;
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
}

window.addEventListener('resize', resize);
resize();

let lastScreen = match.screen;
let lastScore = [0, 0];
let accumulator = 0;
let lastTime = performance.now();
let frozen = false;

function announce(text) {
  if (status) status.textContent = text;
}

const mouseAim = { x: 1, y: 0 };

/** Read the human's intent for this frame from the keyboard and mouse. */
function readHuman() {
  const move = moveVector();
  const mouse = mouseState();
  let passPressed = wasPressed('pass');
  if (mouse.clicked && match.ball.owner && match.ball.owner.team === 0) {
    passPressed = true;
    const dx = (mouse.x - offsetX) / scale - match.ball.x;
    const dy = (mouse.y - offsetY) / scale - match.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    mouseAim.x = dx / len;
    mouseAim.y = dy / len;
  }
  return {
    move,
    sprint: held('sprint'),
    shootHeld: held('shoot'),
    passPressed,
    throughPressed: wasPressed('through'),
    tacklePressed: wasPressed('tackle'),
    mouseAim: mouse.clicked ? mouseAim : null,
  };
}

/** One fixed step: input edges, state changes, then the match itself. */
function step() {
  if (wasPressed('confirm')) {
    ensureAudio();
    if (match.screen === SCREEN_TITLE || match.screen === SCREEN_OVER) {
      playClick();
      startMatch(match);
      announce('Kick-off! Nusa United against Garuda FC.');
    }
  }
  if (wasPressed('pause') && match.screen === SCREEN_PLAY) {
    match.paused = !match.paused;
    playClick();
  }
  if (wasPressed('mute')) {
    ensureAudio();
    toggleMute();
  }
  if (match.screen === SCREEN_PLAY && !match.paused) {
    const human = autoplay ? null : readHuman();
    stepMatch(match, human, STEP);
  } else if (match.screen === SCREEN_GOAL) {
    stepMatch(match, null, STEP);
  } else if (match.screen === SCREEN_TITLE) {
    match.time += STEP;
    match.excitement = 0.25 + Math.sin(match.time * 0.8) * 0.05;
  }

  // Sounds on the edges that matter.
  if (match.screen === SCREEN_GOAL && lastScreen !== SCREEN_GOAL) {
    playGoalCheer();
    announce(`Goal! ${match.score[0]} - ${match.score[1]}.`);
  }
  if (match.screen === SCREEN_OVER && lastScreen !== SCREEN_OVER) {
    playWhistle(true);
    const best = `Best result: Nusa United ${match.score[0]} - ${match.score[1]} Garuda FC`;
    match.best = best;
    try {
      localStorage.setItem('nusa-soccer.best', best);
    } catch {
      // Private mode: the best result just does not persist.
    }
    announce(`Full time. Nusa United ${match.score[0]}, Garuda FC ${match.score[1]}.`);
  }
  if (match.score[0] !== lastScore[0] || match.score[1] !== lastScore[1]) {
    lastScore = [match.score[0], match.score[1]];
  }
  lastScreen = match.screen;
  setCrowd(match.excitement);
  endFrame();
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!frozen) {
    accumulator += dt;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      step();
      accumulator -= STEP;
      guard += 1;
    }
    if (guard === 8) accumulator = 0;
  }
  render(ctx, match);
  requestAnimationFrame(frame);
}

if (shotName) {
  // A staged screenshot: play the real rules forward, then freeze the frame.
  const staged = stageShot(shotName, match);
  match.screen = staged.screen;
  frozen = true;
  render(ctx, match);
  document.title = `Nusa Soccer — ${shotName}`;
} else {
  try {
    match.best = localStorage.getItem('nusa-soccer.best');
  } catch {
    match.best = null;
  }
  toTitle(match);
  requestAnimationFrame(frame);
}

// Expose the match for the play-test harness in a headless browser.
window.__match = match;
window.__stepMatch = stepMatch;
