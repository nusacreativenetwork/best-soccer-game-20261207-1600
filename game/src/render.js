// Everything the eye sees: the pitch, the players and their kits, the ball with its
// shadow and trail, the scoreboard and clock, the goal banner and confetti, and
// the title, pause and full-time screens. Pure drawing — no rules live here.

import { FONT, PALETTE, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { clamp } from './random.js';
import { drawPitch } from './pitch.js';
import { SCREEN_GOAL, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, clockText } from './match.js';
import { ballSpeed } from './ball.js';

/** Draw the whole frame for the current match state. */
export function render(ctx, match) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawPitch(ctx, match.time, match.excitement);
  drawPlayers(ctx, match);
  drawBall(ctx, match);
  drawConfetti(ctx, match);
  drawScoreboard(ctx, match);
  drawStaminaBar(ctx, match);
  if (match.screen === SCREEN_TITLE) drawTitle(ctx, match);
  if (match.screen === SCREEN_GOAL) drawGoalBanner(ctx, match);
  if (match.screen === SCREEN_OVER) drawFullTime(ctx, match);
  if (match.paused && match.screen === SCREEN_PLAY) drawPaused(ctx);
  if (match.charging && match.screen === SCREEN_PLAY) drawChargeMeter(ctx, match);
}

/** Each player: shadow, kit circle with trim ring, number, facing tick, and a
 *  ring on the controlled one; a thin stamina bar when they are running low. */
function drawPlayers(ctx, match) {
  const order = [];
  for (const team of match.teams) for (const pl of team) order.push(pl);
  order.sort((a, b) => a.y - b.y);
  for (const pl of order) {
    const team = TEAMS[pl.team];
    const isCtrl = match.controlled === pl && match.screen === SCREEN_PLAY;
    const tackle = pl.tackleAnim > 0 ? 1 - pl.tackleAnim / 0.28 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(pl.x, pl.y + PLAYER.radius * 0.72, PLAYER.radius * 0.9, PLAYER.radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isCtrl) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pl.x, pl.y, PLAYER.radius + 6 + Math.sin(match.time * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    const r = PLAYER.radius + tackle * 3;
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, r - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick and shirt number.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pl.x, pl.y);
    ctx.lineTo(pl.x + pl.face * (r + 5), pl.y + pl.faceY * (r + 5));
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(pl.number), pl.x, pl.y + 0.5);
    // Stamina bar when the player is tired or sprinting.
    if (pl.stamina < 55 || pl.sprinting) {
      const w = 34;
      const frac = clamp(pl.stamina / 100, 0, 1);
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(pl.x - w / 2, pl.y - r - 13, w, 5);
      ctx.fillStyle = frac > 0.5 ? '#7ee787' : frac > 0.25 ? '#ffd23e' : '#e5534b';
      ctx.fillRect(pl.x - w / 2 + 1, pl.y - r - 12, (w - 2) * frac, 3);
    }
  }
}

/** The ball: shadow on the grass, a fading trail, and the white ball itself,
 *  lifted off its shadow while a shot rises. */
function drawBall(ctx, match) {
  const ball = match.ball;
  const speed = ballSpeed(ball);
  ctx.lineCap = 'round';
  for (let i = 0; i < ball.trail.length; i += 1) {
    const t = ball.trail[i];
    const a = (i / ball.trail.length) * 0.35 * Math.min(1, speed / 400);
    if (a <= 0.02) continue;
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.lineWidth = 5 * (i / ball.trail.length) + 1;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(ball.trail[Math.min(i + 1, ball.trail.length - 1)].x, ball.trail[Math.min(i + 1, ball.trail.length - 1)].y);
    ctx.stroke();
  }
  const lift = ball.z * 0.55;
  const shrink = 1 - Math.min(0.35, ball.z / 340);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 9 * shrink + 2, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bx = ball.x;
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 8 * shrink + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(bx, by, 8 * shrink + 1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(bx - 2, by - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + 2, by - 3.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, match) {
  for (const c of match.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.angle);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

/** The scoreboard, always on top: both names, the score, the clock, the half. */
function drawScoreboard(ctx, match) {
  const w = 460;
  const h = 56;
  const x = (VIEW.width - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(10,18,12,0.92)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = TEAMS[0].kit;
  ctx.fillText('NUSA', x + 62, y + 22);
  ctx.fillStyle = TEAMS[1].kit;
  ctx.fillText('GAR', x + w - 62, y + 22);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${match.score[0]}  -  ${match.score[1]}`, x + w / 2, y + 24);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(clockText(match), x + w / 2, y + 46);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS[0].name, x + 12, y + 46);
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS[1].name, x + w - 12, y + 46);
  ctx.textAlign = 'center';
  // Shots tally under the board, on its own dark strip so it reads over the crowd.
  ctx.fillStyle = 'rgba(10,18,12,0.85)';
  roundRect(ctx, x + 40, y + h + 4, w - 80, 20, 8);
  ctx.fill();
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Shots ${match.shots[0]} - ${match.shots[1]}    Passes ${match.passes[0]} - ${match.passes[1]}`, x + w / 2, y + h + 14);
}

/** The controlled player's stamina, bottom-left, with the sprint key named. */
function drawStaminaBar(ctx, match) {
  if (match.screen !== SCREEN_PLAY || !match.controlled) return;
  const pl = match.controlled;
  const x = 24;
  const y = VIEW.height - 34;
  const w = 210;
  const frac = clamp(pl.stamina / 100, 0, 1);
  ctx.fillStyle = 'rgba(10,18,12,0.85)';
  roundRect(ctx, x - 8, y - 8, w + 96, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#223026';
  roundRect(ctx, x, y, w, 14, 7);
  ctx.fill();
  ctx.fillStyle = frac > 0.5 ? '#7ee787' : frac > 0.25 ? '#ffd23e' : '#e5534b';
  if (frac > 0.02) {
    roundRect(ctx, x, y, Math.max(10, w * frac), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`STAMINA  #${pl.number}`, x + w + 10, y + 7);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,18,12,0.85)';
  const hint = 'WASD move · SHIFT sprint · X pass · C through ball · hold SPACE shoot · V tackle · P pause';
  const hintW = 640;
  roundRect(ctx, VIEW.width / 2 - hintW / 2, VIEW.height - 30, hintW, 20, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 20);
}

/** Shot power while the shoot key is held. */
function drawChargeMeter(ctx, match) {
  const w = 220;
  const h = 16;
  const x = (VIEW.width - w) / 2;
  const y = VIEW.height - 96;
  ctx.fillStyle = 'rgba(10,18,12,0.9)';
  roundRect(ctx, x - 10, y - 22, w + 20, 52, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHOT POWER', x + w / 2, y - 10);
  ctx.fillStyle = '#223026';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#7ee787');
  grad.addColorStop(0.6, '#ffd23e');
  grad.addColorStop(1, '#e5534b');
  ctx.fillStyle = grad;
  if (match.charge > 0.02) {
    roundRect(ctx, x, y, Math.max(12, w * match.charge), h, 8);
    ctx.fill();
  }
}

function drawTitle(ctx, match) {
  dim(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('NUSA SOCCER', VIEW.width / 2, 218);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Nusa United  vs  Garuda FC', VIEW.width / 2, 282);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Five-a-side · 2-minute match · first to the final whistle wins', VIEW.width / 2, 322);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('WASD / arrows — move     SHIFT — sprint (drains stamina)', VIEW.width / 2, 392);
  ctx.fillText('X — pass     C — through ball     hold SPACE — charge a shot', VIEW.width / 2, 420);
  ctx.fillText('V — tackle / press     click — pass toward the mouse', VIEW.width / 2, 448);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 512);
  if (match.best) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(match.best, VIEW.width / 2, 556);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Build a move: pass, press, sprint on fresh legs — chasing the ball alone will tire you out.', VIEW.width / 2, 596);
}

function drawGoalBanner(ctx, match) {
  const team = TEAMS[match.scorer];
  const pop = 1 + Math.max(0, match.goalFlash) * 0.12;
  ctx.save();
  ctx.translate(VIEW.width / 2, 330);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,18,12,0.88)';
  roundRect(ctx, -230, -58, 460, 116, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  roundRect(ctx, -230, -58, 460, 116, 18);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 58px ${FONT}`;
  ctx.fillText('GOAL!', 0, -12);
  ctx.fillStyle = team.kit;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`${team.name}  ${match.score[0]} - ${match.score[1]}`, 0, 34);
  ctx.restore();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('The crowd is on its feet', VIEW.width / 2, 430);
}

function drawFullTime(ctx, match) {
  dim(ctx, 0.55);
  const home = match.score[0];
  const away = match.score[1];
  const result = home > away ? 'NUSA UNITED WIN!' : home < away ? 'GARUDA FC WIN!' : 'IT IS A DRAW!';
  const winner = home === away ? null : home > away ? 0 : 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('FULL TIME', VIEW.width / 2, 196);
  ctx.fillStyle = winner === null ? PALETTE.text : TEAMS[winner].kit;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText(result, VIEW.width / 2, 252);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`${TEAMS[0].name}  ${home} - ${away}  ${TEAMS[1].name}`, VIEW.width / 2, 322);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText(`Shots ${match.shots[0]} - ${match.shots[1]}    Passes ${match.passes[0]} - ${match.passes[1]}    Tackles ${match.tackles[0]} - ${match.tackles[1]}`, VIEW.width / 2, 378);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press ENTER to play again', VIEW.width / 2, 452);
}

function drawPaused(ctx) {
  dim(ctx, 0.5);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `17px ${FONT}`;
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 34);
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(6,12,8,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
