// The match: the clock, the score, kick-offs, goals and the end of play. This
// module owns the rules and the state machine; players.js owns the bodies and
// ball.js owns the ball. Nothing here draws anything.

import { GOAL_FREEZE, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { makeBall, resetBall, stepBall, goalScored } from './ball.js';
import { makeRng, range } from './random.js';
import {
  makeTeams,
  resetPositions,
  nearestHomePlayer,
  aiStep,
  dribble,
  moveToward,
  topSpeed,
  tickTimers,
  tryPickup,
  passTo,
  shootAt,
  tryTackle,
} from './players.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_OVER = 'over';

export function makeMatch(seed = 1) {
  const rng = makeRng(seed);
  const teams = makeTeams();
  const ball = makeBall();
  resetPositions(teams);
  return {
    seed,
    rng,
    teams,
    ball,
    screen: SCREEN_TITLE,
    paused: false,
    clock: MATCH_SECONDS,
    score: [0, 0],
    scorer: -1,
    goalTimer: 0,
    goalFlash: 0,
    excitement: 0.25,
    confetti: [],
    controlled: null,
    charge: 0,
    charging: false,
    shots: [0, 0],
    passes: [0, 0],
    tackles: [0, 0],
    message: '',
    messageTimer: 0,
    time: 0,
    kickoffTeam: 0,
    best: null,
  };
}

/** Start a fresh match from the title screen. */
export function startMatch(match) {
  match.score = [0, 0];
  match.clock = MATCH_SECONDS;
  match.shots = [0, 0];
  match.passes = [0, 0];
  match.tackles = [0, 0];
  match.scorer = -1;
  match.goalTimer = 0;
  match.excitement = 0.3;
  match.confetti = [];
  match.charge = 0;
  match.charging = false;
  match.kickoffTeam = 0;
  resetPositions(match.teams);
  resetBall(match.ball);
  match.ball.owner = match.teams[0][3];
  match.teams[0][3].hasBall = true;
  match.controlled = match.teams[0][3];
  match.screen = SCREEN_PLAY;
  match.paused = false;
}

/** Back to the title screen. */
export function toTitle(match) {
  match.screen = SCREEN_TITLE;
  match.paused = false;
  resetPositions(match.teams);
  resetBall(match.ball);
  match.controlled = null;
  match.excitement = 0.25;
}

/** Kick-off after a goal: the conceding team takes the ball at the centre. */
function kickoff(match, concedingTeam) {
  resetPositions(match.teams);
  resetBall(match.ball);
  const taker = match.teams[concedingTeam][3];
  match.ball.owner = taker;
  taker.hasBall = true;
  match.ball.x = taker.x + TEAMS[concedingTeam].attack * 20;
  match.ball.y = taker.y;
  match.controlled = match.teams[0][3];
  match.kickoffTeam = concedingTeam;
  match.screen = SCREEN_PLAY;
}

/** A goal has been scored: banner, confetti, crowd roar, then kick-off. */
function onGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.scorer = scoringTeam;
  match.screen = SCREEN_GOAL;
  match.goalTimer = GOAL_FREEZE;
  match.goalFlash = 1;
  match.excitement = 1;
  match.charge = 0;
  match.charging = false;
  const rng = match.rng;
  match.confetti = [];
  for (let i = 0; i < 160; i += 1) {
    match.confetti.push({
      x: range(rng, 200, 1080),
      y: range(rng, -40, 200),
      vx: range(rng, -40, 40),
      vy: range(rng, 60, 190),
      size: range(rng, 4, 9),
      color: ['#ffd23e', '#e63b2e', '#2456d6', '#f5f0e6', '#2f9e44'][i % 5],
      spin: range(rng, -6, 6),
      angle: range(rng, 0, 6.28),
    });
  }
}

/** The clock as "M:SS". */
export function clockText(match) {
  const t = Math.max(0, Math.ceil(match.clock));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/** One fixed step of the match. `human` carries the human's intent for the
 *  controlled player (move vector, sprint, pass, through, shoot, tackle);
 *  pass null and the pilot drives the home team too. */
export function stepMatch(match, human, dt = STEP) {
  match.time += dt;
  match.goalFlash = Math.max(0, match.goalFlash - dt * 0.7);
  match.excitement = Math.max(0.2, match.excitement - dt * 0.12);
  for (const c of match.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
  }
  match.confetti = match.confetti.filter((c) => c.y < 740);

  if (match.screen === SCREEN_GOAL) {
    match.goalTimer -= dt;
    stepBall(match.ball, dt);
    if (match.goalTimer <= 0) kickoff(match, 1 - match.scorer);
    return;
  }
  if (match.screen !== SCREEN_PLAY || match.paused) return;

  match.clock -= dt;
  if (match.clock <= 0) {
    match.clock = 0;
    match.screen = SCREEN_OVER;
    match.excitement = 0.4;
    return;
  }

  const { teams, ball, rng } = match;

  // Human control (or the autopilot when `human` is null).
  match.controlled = nearestHomePlayer(teams, ball);
  const ctrl = match.controlled;
  if (ctrl) {
    if (human) humanStep(match, ctrl, human, dt);
    else aiStep(ctrl, teams, ball, dt, rng, 0.6, match);
  }

  // Everyone else thinks for themselves.
  for (const team of teams) {
    for (const pl of team) {
      if (pl === ctrl) continue;
      tickTimers(pl, dt);
      aiStep(pl, teams, ball, dt, rng, 0.6, match);
    }
  }
  if (ctrl) tickTimers(ctrl, dt);

  // The ball follows its owner, or flies free.
  if (ball.owner) {
    dribble(ball, ball.owner, dt);
  } else {
    stepBall(ball, dt);
    tryPickup(ball, teams);
  }

  const scored = goalScored(ball);
  if (scored !== 0) {
    onGoal(match, scored === 1 ? 0 : 1);
    return;
  }

  // The crowd wakes up when the ball nears a goal or moves fast.
  const p = PITCH;
  const nearGoal = Math.min(Math.abs(ball.x - p.x), Math.abs(ball.x - (p.x + p.width)));
  if (nearGoal < 220) match.excitement = Math.min(1, match.excitement + dt * 0.5);
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed > 500) match.excitement = Math.min(1, match.excitement + dt * 0.3);
}

/** Drive the controlled player from the human's input. */
function humanStep(match, ctrl, human, dt) {
  const { teams, ball, rng } = match;
  const sprint = human.sprint && ctrl.stamina > 12;
  if (ctrl.hasBall) {
    const speed = Math.min(topSpeed(ctrl, sprint), PLAYER.dribbleCap);
    moveToward(ctrl, ctrl.x + human.move.x * 60, ctrl.y + human.move.y * 60, speed, dt, sprint);
    // Charge a shot while held; release to shoot.
    if (human.shootHeld) {
      match.charging = true;
      match.charge = Math.min(1, match.charge + dt * 1.1);
    } else if (match.charging) {
      match.charging = false;
      const aimY = human.move.y * 120;
      match.shots[ctrl.team] += 1;
      shootNow(match, ctrl, aimY);
      match.charge = 0;
    }
    if (human.passPressed) {
      const dirX = human.mouseAim ? human.mouseAim.x : human.move.x !== 0 || human.move.y !== 0 ? human.move.x : ctrl.face;
      const dirY = human.mouseAim ? human.mouseAim.y : human.move.y !== 0 ? human.move.y : ctrl.faceY;
      if (passNow(match, ctrl, dirX, dirY, PLAYER.passSpeed)) match.passes[ctrl.team] += 1;
    }
    if (human.throughPressed) {
      const dirX = TEAMS[ctrl.team].attack;
      if (passNow(match, ctrl, dirX, 0, PLAYER.throughSpeed)) match.passes[ctrl.team] += 1;
    }
  } else {
    moveToward(ctrl, ctrl.x + human.move.x * 60, ctrl.y + human.move.y * 60, topSpeed(ctrl, sprint), dt, sprint);
    if (human.tacklePressed) {
      if (tackleNow(match, ctrl)) match.tackles[ctrl.team] += 1;
    }
    if (human.passPressed && ball.owner && ball.owner.team !== ctrl.team) {
      if (tackleNow(match, ctrl)) match.tackles[ctrl.team] += 1;
    }
  }
}

// Small wrappers so match.js never reaches into players.js internals twice.
function passNow(match, passer, dx, dy, speed) {
  return passTo(match.ball, match.teams, passer, dx, dy, speed, match.rng);
}
function shootNow(match, shooter, aimY) {
  shootAt(match.ball, match.teams, shooter, match.charge, aimY, match.rng);
}
function tackleNow(match, tackler) {
  return tryTackle(match.ball, match.teams, tackler, match.rng);
}
