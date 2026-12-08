// The players: their bodies, stamina, and the brains that move them. One player is
// human-controlled (the home player nearest the ball); the other nine are AI.
// Teammates make support runs, opponents press, pass and shoot; keepers guard
// their line. This module owns movement and decisions, not drawing or the clock.

import { FORMATION, PITCH, PLAYER, ROLES, STAMINA, TEAMS } from './config.js';
import { clamp, dist, length, range, chance } from './random.js';
import { kick } from './ball.js';

let nextId = 1;

export function makePlayer(teamIndex, roleIndex, number) {
  return {
    id: nextId,
    team: teamIndex,
    role: ROLES[roleIndex],
    number,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: TEAMS[teamIndex].attack,
    faceY: 0,
    stamina: STAMINA.max,
    sprinting: false,
    tackleTimer: 0,
    tackleAnim: 0,
    kickCooldown: 0,
    hasBall: false,
    homeX: 0,
    homeY: 0,
    targetX: 0,
    targetY: 0,
    think: 0,
  };
}

/** Build both teams: 5 players each, numbers 1-5 and 6-10. */
export function makeTeams() {
  const teams = [[], []];
  for (let t = 0; t < 2; t += 1) {
    for (let i = 0; i < 5; i += 1) {
      teams[t].push(makePlayer(t, i, t * 5 + i + 1));
    }
  }
  return teams;
}

/** Kick-off spots for `teamIndex`, mirrored so each team defends its own goal. */
export function formationSpot(teamIndex, roleIndex, ballX, ballY) {
  const p = PITCH;
  const f = FORMATION[roleIndex];
  const attack = TEAMS[teamIndex].attack;
  const fx = attack === 1 ? f.x : 1 - f.x;
  const x = p.x + fx * p.width;
  const y = p.y + f.y * p.height;
  return { x, y };
}

/** Place every player on its kick-off spot, facing up the pitch. */
export function resetPositions(teams) {
  for (let t = 0; t < 2; t += 1) {
    for (let i = 0; i < 5; i += 1) {
      const pl = teams[t][i];
      const spot = formationSpot(t, i);
      pl.x = spot.x;
      pl.y = spot.y;
      pl.homeX = spot.x;
      pl.homeY = spot.y;
      pl.vx = 0;
      pl.vy = 0;
      pl.face = TEAMS[t].attack;
      pl.faceY = 0;
      pl.stamina = STAMINA.max;
      pl.tackleTimer = 0;
      pl.tackleAnim = 0;
      pl.kickCooldown = 0;
      pl.hasBall = false;
    }
  }
}

/** The home player nearest the ball — the one the human controls. */
export function nearestHomePlayer(teams, ball) {
  let best = null;
  let bestD = Infinity;
  for (const pl of teams[0]) {
    if (pl.role === 'GK') continue;
    const d = dist(pl.x, pl.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = pl;
    }
  }
  return best;
}

/** Nearest player of a team to a point (keeper included when `withKeeper`). */
export function nearestPlayer(team, x, y, withKeeper) {
  let best = null;
  let bestD = Infinity;
  for (const pl of team) {
    if (!withKeeper && pl.role === 'GK') continue;
    const d = dist(pl.x, pl.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = pl;
    }
  }
  return best;
}

/** Move a player toward a point at up to `speed`, with acceleration and stamina. */
export function moveToward(pl, tx, ty, speed, dt, sprint) {
  const dx = tx - pl.x;
  const dy = ty - pl.y;
  const d = length(dx, dy);
  if (d < 4) {
    pl.vx *= Math.exp(-8 * dt);
    pl.vy *= Math.exp(-8 * dt);
  } else {
    const want = Math.min(speed, (d / dt) * 0.9 + 40);
    const ax = (dx / d) * PLAYER.accel;
    const ay = (dy / d) * PLAYER.accel;
    pl.vx += ax * dt;
    pl.vy += ay * dt;
    const sp = length(pl.vx, pl.vy);
    if (sp > want) {
      pl.vx = (pl.vx / sp) * want;
      pl.vy = (pl.vy / sp) * want;
    }
    if (sp > 20) {
      pl.face = pl.vx / sp;
      pl.faceY = pl.vy / sp;
    }
  }
  pl.x += pl.vx * dt;
  pl.y += pl.vy * dt;
  pl.x = clamp(pl.x, PITCH.x + 10, PITCH.x + PITCH.width - 10);
  pl.y = clamp(pl.y, PITCH.y + 10, PITCH.y + PITCH.height - 10);
  updateStamina(pl, sprint, dt);
}

/** Sprint drains stamina; walking and standing refill it. Tired legs run slower. */
export function updateStamina(pl, sprint, dt) {
  const moving = length(pl.vx, pl.vy) > 30;
  if (sprint && pl.stamina > STAMINA.minToSprint && moving) {
    pl.stamina = Math.max(0, pl.stamina - STAMINA.sprintDrain * dt);
    pl.sprinting = true;
  } else {
    pl.sprinting = false;
    pl.stamina = Math.min(STAMINA.max, pl.stamina + (moving ? STAMINA.regenWalk : STAMINA.regenIdle) * dt);
  }
}

/** Effective top speed: sprinting when fresh, slower when tired. */
export function topSpeed(pl, sprint) {
  let speed = PLAYER.walkSpeed;
  if (sprint && pl.stamina > STAMINA.minToSprint) speed = PLAYER.sprintSpeed;
  if (pl.stamina < STAMINA.tiredBelow) speed *= 0.85;
  return speed;
}

/** Keep the ball glued just ahead of its owner while they dribble. */
export function dribble(ball, pl, dt) {
  const fx = pl.face;
  const fy = pl.faceY;
  const speed = length(pl.vx, pl.vy);
  const ahead = 18 + Math.min(10, speed * 0.02);
  ball.x = pl.x + fx * ahead;
  ball.y = pl.y + fy * ahead;
  ball.z = 0;
  ball.vx = pl.vx;
  ball.vy = pl.vy;
}

/** Pass to the teammate best aligned with `dirX/dirY` from the passer. */
export function passTo(ball, teams, passer, dirX, dirY, speed, rng) {
  const mates = teams[passer.team].filter((p) => p !== passer && p.role !== 'GK');
  if (mates.length === 0) return false;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const d = length(dx, dy);
    if (d < 1) continue;
    const align = (dx * dirX + dy * dirY) / d;
    const score = align * 2 - d / 900 + (m.role === 'FW' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return false;
  const lead = 0.32;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = length(dx, dy) || 1;
  kick(ball, (dx / d) * speed, (dy / d) * speed, 0);
  ball.lastTouch = passer;
  passer.hasBall = false;
  passer.kickCooldown = 0.25;
  return true;
}

/** Shoot at the opponent's goal. Charge 0..1 sets the pace; the ball rises. */
export function shootAt(ball, teams, shooter, charge, aimY, rng) {
  const goalX = TEAMS[shooter.team].goalX;
  const cy = PITCH.y + PITCH.height / 2;
  const targetY = clamp(cy + aimY, cy - PITCH.goalHalf + 16, cy + PITCH.goalHalf - 16);
  const dx = goalX - ball.x;
  const dy = targetY - ball.y;
  const d = length(dx, dy) || 1;
  const power = 0.45 + 0.55 * charge;
  const spread = 22 + (1 - charge) * 60;
  const jx = (rng() - 0.5) * spread;
  const jy = (rng() - 0.5) * spread;
  kick(ball, ((dx / d) * PLAYER.shotSpeed + jx) * power, ((dy / d) * PLAYER.shotSpeed + jy) * power, 260 + charge * 420);
  ball.lastTouch = shooter;
  shooter.hasBall = false;
  shooter.kickCooldown = 0.3;
}

/** A lunge at the ball carrier: close enough and the tackle wins the ball. */
export function tryTackle(ball, teams, tackler, rng) {
  if (tackler.tackleTimer > 0 || tackler.kickCooldown > 0) return false;
  tackler.tackleTimer = PLAYER.tackleCooldown;
  tackler.tackleAnim = 0.28;
  const carrier = ball.owner;
  if (!carrier || carrier.team === tackler.team) return false;
  const d = dist(tackler.x, tackler.y, ball.x, ball.y);
  if (d > PLAYER.tackleRange + 14) return false;
  if (chance(rng, 0.72)) {
    carrier.hasBall = false;
    ball.owner = tackler;
    tackler.hasBall = true;
    ball.x = tackler.x + tackler.face * 16;
    ball.y = tackler.y + tackler.faceY * 16;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// AI: one decision per player, rethought a few times a second.
// ---------------------------------------------------------------------------

/** Where a player should stand when their team has the ball but they do not. */
function supportSpot(pl, ball, teams) {
  const attack = TEAMS[pl.team].attack;
  const p = PITCH;
  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  const forward = attack * 0.22;
  const spread = pl.role === 'DF' ? 0.16 : 0.3;
  const idx = pl.number % 2 === 0 ? 1 : -1;
  const tx = clamp(ball.x + forward * p.width + (pl.role === 'FW' ? attack * 90 : -attack * 40), p.x + 40, p.x + p.width - 40);
  const ty = clamp(cy + idx * spread * p.height + (ball.y - cy) * 0.25, p.y + 40, p.y + p.height - 40);
  return { x: tx, y: ty };
}

/** Where a defender should stand when the other team has the ball. */
function markSpot(pl, ball, teams) {
  const foes = teams[1 - pl.team];
  const p = PITCH;
  const cy = p.y + p.height / 2;
  if (pl.role === 'GK') {
    const goalX = TEAMS[pl.team].attack === 1 ? p.x : p.x + p.width;
    const dir = TEAMS[pl.team].attack === 1 ? 1 : -1;
    return { x: goalX + dir * 26, y: clamp(ball.y, cy - 90, cy + 90) };
  }
  let foe = null;
  let bestD = Infinity;
  for (const f of foes) {
    if (f.role === 'GK') continue;
    const d = dist(f.x, f.y, pl.x, pl.y);
    if (d < bestD) {
      bestD = d;
      foe = f;
    }
  }
  if (!foe) return { x: pl.homeX, y: pl.homeY };
  const goalX = TEAMS[pl.team].attack === 1 ? p.x : p.x + p.width;
  const mx = foe.x + (goalX - foe.x) * 0.18;
  const my = foe.y + (cy - foe.y) * 0.12;
  return { x: mx, y: my };
}

/** The AI brain for one player this step. `controlled` is skipped (human/AI pilot). */
export function aiStep(pl, teams, ball, dt, rng, difficulty, match) {
  pl.think -= dt;
  if (pl.think > 0 && !pl.hasBall) {
    const far = dist(pl.x, pl.y, pl.targetX, pl.targetY) > 220;
    moveToward(pl, pl.targetX, pl.targetY, topSpeed(pl, far), dt, far);
    return;
  }
  pl.think = 0.12 + rng() * 0.08;
  const myTeam = teams[pl.team];
  const foeTeam = teams[1 - pl.team];
  const carrier = ball.owner;
  const weHaveIt = carrier && carrier.team === pl.team;
  const p = PITCH;
  const cy = p.y + p.height / 2;
  const goalX = TEAMS[pl.team].goalX;
  const distGoal = Math.abs(goalX - ball.x);

  if (pl.role === 'GK') {
    const p = PITCH;
    const cy = p.y + p.height / 2;
    const ownGoalX = TEAMS[pl.team].attack === 1 ? p.x : p.x + p.width;
    const dir = TEAMS[pl.team].attack === 1 ? 1 : -1;
    // A shot flying at our goal: dive for where it will cross the line.
    if (ball.owner === null && Math.sign(ball.vx) === -dir && Math.abs(ball.vx) > 60) {
      const t = (ownGoalX - ball.x) / ball.vx;
      if (t > 0 && t < 1.2) {
        const py = ball.y + ball.vy * t;
        if (Math.abs(py - cy) < PITCH.goalHalf + 46) {
          const sx = ownGoalX + dir * 22;
          const sy = clamp(py, cy - 84, cy + 84);
          pl.targetX = sx;
          pl.targetY = sy;
          moveToward(pl, sx, sy, topSpeed(pl, true), dt, true);
          if (dist(pl.x, pl.y, ball.x, ball.y) < 36) {
            kick(ball, dir * 430 + (rng() - 0.5) * 120, (rng() - 0.5) * 430, 130);
            ball.lastTouch = pl;
          }
          return;
        }
      }
    }
    const spot = markSpot(pl, ball, teams);
    const rush = !carrier && dist(ball.x, ball.y, pl.x, pl.y) < 120;
    if (rush) {
      pl.targetX = ball.x;
      pl.targetY = ball.y;
      moveToward(pl, ball.x, ball.y, topSpeed(pl, true), dt, true);
    } else {
      pl.targetX = spot.x;
      pl.targetY = spot.y;
      moveToward(pl, spot.x, spot.y, PLAYER.walkSpeed, dt, false);
    }
    return;
  }

  if (pl.hasBall) {
    const nearestFoe = nearestPlayer(foeTeam, pl.x, pl.y, false);
    const foeDist = nearestFoe ? dist(nearestFoe.x, nearestFoe.y, pl.x, pl.y) : 999;
    const shootRange = 235 + difficulty * 30;
    if (distGoal < shootRange && Math.abs(pl.y - cy) < 160 && rng() < 0.3) {
      shootAt(ball, teams, pl, 0.55 + rng() * 0.4, (rng() - 0.5) * 90, rng);
      if (match) match.shots[pl.team] += 1;
      return;
    }
    if (foeDist < 55 && rng() < 0.75) {
      const dirX = TEAMS[pl.team].attack;
      const dirY = (rng() - 0.5) * 1.2;
      if (passTo(ball, teams, pl, dirX, dirY, PLAYER.passSpeed, rng) && match) match.passes[pl.team] += 1;
      return;
    }
    // Dribble upfield, steering away from the nearest defender.
    let tx = pl.x + TEAMS[pl.team].attack * 160;
    let ty = pl.y;
    if (nearestFoe && foeDist < 130) {
      ty += pl.y < nearestFoe.y ? -70 : 70;
      tx += TEAMS[pl.team].attack * 40;
    }
    if (Math.abs(pl.y - cy) > 200) ty = cy + (pl.y > cy ? -60 : 60);
    pl.targetX = clamp(tx, p.x + 30, p.x + p.width - 30);
    pl.targetY = clamp(ty, p.y + 30, p.y + p.height - 30);
    moveToward(pl, pl.targetX, pl.targetY, PLAYER.dribbleSpeed, dt, false);
    return;
  }

  if (weHaveIt) {
    const spot = supportSpot(pl, ball, teams);
    pl.targetX = spot.x;
    pl.targetY = spot.y;
    const sprint = dist(pl.x, pl.y, spot.x, spot.y) > 220;
    moveToward(pl, spot.x, spot.y, topSpeed(pl, sprint), dt, sprint);
    return;
  }

  // Loose ball: the nearest outfield player of each team chases it; the rest
  // hold a goal-side shape so the chase does not leave the defence open.
  if (!carrier) {
    const chaser = nearestPlayer(myTeam, ball.x, ball.y, false);
    if (chaser === pl) {
      pl.targetX = ball.x;
      pl.targetY = ball.y;
      const sprint = dist(pl.x, pl.y, ball.x, ball.y) > 160;
      moveToward(pl, ball.x, ball.y, topSpeed(pl, sprint), dt, sprint);
    } else {
      const spot = markSpot(pl, ball, teams);
      pl.targetX = spot.x;
      pl.targetY = spot.y;
      moveToward(pl, spot.x, spot.y, topSpeed(pl, false), dt, false);
    }
    return;
  }

  // Defending: the nearest outfield player presses the ball; the rest mark.
  // In the final third a second defender joins the press.
  const presser = nearestPlayer(myTeam, ball.x, ball.y, false);
  const goalDist = Math.abs((TEAMS[pl.team].attack === 1 ? PITCH.x : PITCH.x + PITCH.width) - ball.x);
  let secondPresser = null;
  if (goalDist < 330 && presser) {
    let secondD = Infinity;
    for (const mate of myTeam) {
      if (mate === presser || mate.role === 'GK') continue;
      const d = dist(mate.x, mate.y, ball.x, ball.y);
      if (d < secondD && d < 230) {
        secondD = d;
        secondPresser = mate;
      }
    }
  }
  if (presser === pl || secondPresser === pl) {
    const target = carrier || ball;
    pl.targetX = target.x;
    pl.targetY = target.y;
    const sprint = dist(pl.x, pl.y, target.x, target.y) > 160;
    moveToward(pl, target.x, target.y, topSpeed(pl, sprint), dt, sprint);
    if (carrier && dist(pl.x, pl.y, ball.x, ball.y) < PLAYER.tackleRange && rng() < 0.6) {
      if (tryTackle(ball, teams, pl, rng) && match) match.tackles[pl.team] += 1;
    }
  } else {
    const spot = markSpot(pl, ball, teams);
    pl.targetX = spot.x;
    pl.targetY = spot.y;
    moveToward(pl, spot.x, spot.y, topSpeed(pl, false), dt, false);
  }
}

/** Tick the per-player timers down. */
export function tickTimers(pl, dt) {
  if (pl.tackleTimer > 0) pl.tackleTimer -= dt;
  if (pl.tackleAnim > 0) pl.tackleAnim -= dt;
  if (pl.kickCooldown > 0) pl.kickCooldown -= dt;
}

/** Pick the loose ball up: the nearest player within reach claims it. */
export function tryPickup(ball, teams) {
  if (ball.owner || ball.z > 24) return;
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed > 420) return;
  let best = null;
  let bestD = Infinity;
  for (const team of teams) {
    for (const pl of team) {
      if (pl.kickCooldown > 0) continue;
      const d = dist(pl.x, pl.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = pl;
      }
    }
  }
  if (best && bestD < 26) {
    ball.owner = best;
    best.hasBall = true;
    ball.vx = 0;
    ball.vy = 0;
  }
}
