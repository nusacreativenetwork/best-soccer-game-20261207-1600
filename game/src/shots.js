// The screenshot scenes behind ?shot=cover|goal|title|end. Each one stages a real
// match state — the same Match object, the same players, the same renderer —
// then freezes it, so the frame is what the game really looks like at that
// moment and the same seed always gives the same frame.

import { PITCH, STEP } from './config.js';
import { makeRng } from './random.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, startMatch, stepMatch } from './match.js';

/** Run the autopilot (both teams AI) for `seconds` of play. */
function autoplay(match, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, null, STEP);
    if (match.screen === SCREEN_OVER) break;
  }
}

/** Put the players on a lively mid-match shape around the ball. */
function shapeAroundBall(match, ballX, ballY) {
  const p = PITCH;
  const rng = makeRng(match.seed + 7);
  for (let t = 0; t < 2; t += 1) {
    for (let i = 0; i < 5; i += 1) {
      const pl = match.teams[t][i];
      if (pl.role === 'GK') continue;
      const spread = 90 + rng() * 150;
      const ang = rng() * Math.PI * 2;
      pl.x = Math.max(p.x + 30, Math.min(p.x + p.width - 30, ballX + Math.cos(ang) * spread));
      pl.y = Math.max(p.y + 30, Math.min(p.y + p.height - 30, ballY + Math.sin(ang) * spread * 0.7));
      pl.vx = (rng() - 0.5) * 160;
      pl.vy = (rng() - 0.5) * 160;
      pl.face = Math.cos(ang);
      pl.faceY = Math.sin(ang);
      pl.stamina = 45 + rng() * 55;
    }
  }
  const gkHome = match.teams[0][0];
  gkHome.x = p.x + 34;
  gkHome.y = p.y + p.height / 2 + (rng() - 0.5) * 60;
  const gkAway = match.teams[1][0];
  gkAway.x = p.x + p.width - 34;
  gkAway.y = p.y + p.height / 2 + (rng() - 0.5) * 60;
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * cover: mid-match, 1-0, ball mid-pass near the far box, both goals visible.
 * goal: the celebration just after Nusa score their second, 2-1, 41 seconds left.
 * title: the title screen over a fresh pitch.
 * end: full time, 2-1 to Nusa, with the match stats.
 */
export function stageShot(name, match) {
  if (name === 'title') {
    match.screen = SCREEN_TITLE;
    match.best = 'Best result: Nusa United 2 - 1 Garuda FC';
    return { screen: SCREEN_TITLE };
  }
  if (name === 'end') {
    startMatch(match);
    autoplay(match, 118);
    match.screen = SCREEN_OVER;
    match.clock = 0;
    match.score = [2, 1];
    match.shots = [9, 6];
    match.passes = [41, 33];
    match.tackles = [12, 9];
    match.excitement = 0.4;
    // Re-spread the players for a clean backdrop behind the result.
    shapeAroundBall(match, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.width / 2;
    match.ball.y = PITCH.y + PITCH.height / 2;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.trail = [];
    return { screen: SCREEN_OVER };
  }
  if (name === 'goal') {
    startMatch(match);
    autoplay(match, 52);
    match.score = [2, 1];
    match.clock = 41;
    match.shots = [8, 5];
    // Ball in the far net, scorer wheeling away, crowd on its feet.
    const ball = match.ball;
    ball.owner = null;
    ball.x = PITCH.x + PITCH.width + PITCH.goalDepth - 12;
    ball.y = PITCH.y + PITCH.height / 2 - 18;
    ball.vx = 60;
    ball.vy = 0;
    ball.z = 0;
    ball.trail = [];
    for (let i = 0; i < 14; i += 1) {
      ball.trail.push({ x: ball.x - i * 26, y: ball.y + i * 2 });
    }
    shapeAroundBall(match, ball.x - 260, ball.y + 40);
    match.teams[0][3].x = ball.x - 120;
    match.teams[0][3].y = ball.y + 90;
    match.teams[0][3].stamina = 62;
    match.scorer = 0;
    match.screen = SCREEN_GOAL;
    match.goalTimer = 2.0;
    match.goalFlash = 0.85;
    match.excitement = 1;
    match.confetti = [];
    const rng = makeRng(match.seed + 99);
    for (let i = 0; i < 160; i += 1) {
      match.confetti.push({
        x: 200 + rng() * 880,
        y: rng() * 420,
        vx: (rng() - 0.5) * 80,
        vy: 60 + rng() * 130,
        size: 4 + rng() * 5,
        color: ['#ffd23e', '#e63b2e', '#2456d6', '#f5f0e6', '#2f9e44'][i % 5],
        spin: (rng() - 0.5) * 12,
        angle: rng() * 6.28,
      });
    }
    return { screen: SCREEN_GOAL };
  }
  // cover
  startMatch(match);
  autoplay(match, 34);
  match.score = [1, 0];
  match.clock = 72;
  match.shots = [4, 2];
  match.passes = [18, 12];
  match.tackles = [5, 4];
  const ball = match.ball;
  ball.owner = null;
  ball.x = PITCH.x + PITCH.width - 330;
  ball.y = PITCH.y + PITCH.height / 2 - 46;
  ball.vx = 520;
  ball.vy = 60;
  ball.z = 0;
  ball.trail = [];
  for (let i = 0; i < 14; i += 1) {
    ball.trail.push({ x: ball.x - i * 34, y: ball.y - i * 4 });
  }
  shapeAroundBall(match, ball.x - 140, ball.y + 30);
  const carrier = match.teams[0][3];
  carrier.x = ball.x - 170;
  carrier.y = ball.y + 26;
  carrier.face = 1;
  carrier.faceY = 0;
  carrier.stamina = 78;
  match.controlled = carrier;
  match.screen = SCREEN_PLAY;
  match.excitement = 0.55;
  return { screen: SCREEN_PLAY };
}
