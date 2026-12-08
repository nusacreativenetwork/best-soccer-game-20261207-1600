// The ball: position, velocity, height (for shots that rise) and the trail it
// leaves behind, so it still reads at speed. Pure physics — no drawing here.

import { BALL, PITCH } from './config.js';
import { clamp } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0,
    vz: 0,
    owner: null,
    trail: [],
    lastTouch: null,
  };
}

/** Centre spot, dead still. */
export function resetBall(ball) {
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.trail.length = 0;
}

/** Give the ball a ground velocity. */
export function kick(ball, vx, vy, vz = 0) {
  ball.owner = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.z = Math.max(ball.z, 0);
}

/** One fixed step of flight: friction, gravity on the height, wall bounces. */
export function stepBall(ball, dt) {
  if (ball.owner) {
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.abs(ball.vx) < BALL.stopSpeed && Math.abs(ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
    ball.z = clamp(ball.z, 0, BALL.maxZ);
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
  bounceOffWalls(ball);
}

/** Side walls and the back of each goal: the ball stays in play off the touchlines
 *  only through a goal mouth; everywhere else it bounces softly. */
function bounceOffWalls(ball) {
  const p = PITCH;
  const cy = p.y + p.height / 2;
  const inMouth = Math.abs(ball.y - cy) < p.goalHalf - BALL.radius;
  const minX = inMouth ? p.x - p.goalDepth + BALL.radius : p.x + BALL.radius;
  const maxX = inMouth ? p.x + p.width + p.goalDepth - BALL.radius : p.x + p.width - BALL.radius;
  if (ball.x < minX) {
    ball.x = minX;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > maxX) {
    ball.x = maxX;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < p.y + BALL.radius) {
    ball.y = p.y + BALL.radius;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > p.y + p.height - BALL.radius) {
    ball.y = p.y + p.height - BALL.radius;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
}

/** True when the ball has fully crossed a goal line inside the mouth. */
export function goalScored(ball) {
  const p = PITCH;
  const cy = p.y + p.height / 2;
  if (Math.abs(ball.y - cy) >= p.goalHalf - 2) return 0;
  if (ball.x <= p.x - p.goalDepth + 14) return -1;
  if (ball.x >= p.x + p.width + p.goalDepth - 14) return 1;
  return 0;
}

/** Speed of the ball across the ground, for the trail and the crowd. */
export function ballSpeed(ball) {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}
