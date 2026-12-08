// Drawing the pitch itself: striped grass, marked lines, boxes, centre circle,
// corner arcs, both goals with nets, and the crowd stands that ring the ground.
// This module knows nothing about players or the ball; it only paints the stage.

import { PITCH, PALETTE } from './config.js';

/** The whole ground, stands included: called once per frame, before the players. */
export function drawPitch(ctx, time, excitement) {
  drawStands(ctx, time, excitement);
  drawGrass(ctx);
  drawLines(ctx);
  drawGoals(ctx);
}

/** The stands and the crowd dots that fill them, bouncing with the excitement. */
function drawStands(ctx, time, excitement) {
  const p = PITCH;
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, 1280, 720);
  // Crowd dots in four bands around the pitch, deterministic per dot.
  const bands = [
    { x0: 8, y0: 8, x1: 1272, y1: p.y - 14 },
    { x0: 8, y0: p.y + p.height + 14, x1: 1272, y1: 712 },
    { x0: 8, y0: p.y - 14, x1: p.x - 14, y1: p.y + p.height + 14 },
    { x0: p.x + p.width + 14, y0: p.y - 14, x1: 1272, y1: p.y + p.height + 14 },
  ];
  const dots = PALETTE.crowdDot;
  for (let b = 0; b < bands.length; b += 1) {
    const band = bands[b];
    const cols = Math.floor((band.x1 - band.x0) / 13);
    const rows = Math.floor((band.y1 - band.y0) / 13);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const seed = (b * 7919 + r * 131 + c * 17) % 997;
        if (seed < 130) continue;
        const x = band.x0 + 7 + c * 13 + ((seed * 7) % 5);
        const y = band.y0 + 7 + r * 13 + ((seed * 3) % 5);
        const bounce = excitement * Math.abs(Math.sin(time * 9 + seed)) * 5;
        ctx.fillStyle = dots[seed % dots.length];
        ctx.beginPath();
        ctx.arc(x, y - bounce, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawGrass(ctx) {
  const p = PITCH;
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(p.x + (i * p.width) / stripes, p.y, p.width / stripes + 1, p.height);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(p.x + 1, p.y + 1, p.width - 2, p.height - 2);
  // A darker edge outside the touchlines, so the grass sits in the ground.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(p.x - 3, p.y - 3, p.width + 6, p.height + 6);
}

/** All the painted markings: touchlines, halfway line, circle, boxes, arcs, spots. */
function drawLines(ctx) {
  const p = PITCH;
  const cx = p.x + p.width / 2;
  const cy = p.y + p.height / 2;
  ctx.strokeStyle = PALETTE.line;
  ctx.fillStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.rect(p.x, p.y, p.width, p.height);
  ctx.stroke();
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(cx, p.y);
  ctx.lineTo(cx, p.y + p.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, p.centreRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Both penalty boxes, six-yard boxes, arcs and penalty spots.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? p.x : p.x + p.width - p.boxDepth;
    ctx.strokeRect(bx, cy - p.boxHalf, p.boxDepth, p.boxHalf * 2);
    const sx = left ? p.x : p.x + p.width - p.sixYardDepth;
    ctx.strokeRect(sx, cy - p.sixYardHalf, p.sixYardDepth, p.sixYardHalf * 2);
    const px = left ? p.x + p.boxDepth + 42 : p.x + p.width - p.boxDepth - 42;
    ctx.beginPath();
    ctx.arc(px, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    const arcX = left ? p.x + p.boxDepth : p.x + p.width - p.boxDepth;
    const a0 = left ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1;
    const a1 = left ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1;
    ctx.arc(arcX, cy, p.arcRadius, a0, a1, left);
    ctx.stroke();
  }
  // Corner arcs.
  const corners = [
    [p.x, p.y, 0],
    [p.x + p.width, p.y, Math.PI / 2],
    [p.x + p.width, p.y + p.height, Math.PI],
    [p.x, p.y + p.height, -Math.PI / 2],
  ];
  for (const [x, y, a] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 14, a, a + Math.PI / 2);
    ctx.stroke();
  }
}

/** Goals at both ends: white posts and a mesh net drawn behind the line. */
function drawGoals(ctx) {
  const p = PITCH;
  const cy = p.y + p.height / 2;
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? p.x - p.goalDepth : p.x + p.width;
    const gw = p.goalDepth;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - p.goalHalf, gw, p.goalHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * gw) / 5, cy - p.goalHalf);
      ctx.lineTo(gx + (i * gw) / 5, cy + p.goalHalf);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - p.goalHalf + (i * p.goalHalf * 2) / 6);
      ctx.lineTo(gx + gw, cy - p.goalHalf + (i * p.goalHalf * 2) / 6);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - p.goalHalf);
    ctx.lineTo(left ? p.x : p.x + p.width, cy - p.goalHalf);
    ctx.moveTo(gx, cy + p.goalHalf);
    ctx.lineTo(left ? p.x : p.x + p.width, cy + p.goalHalf);
    ctx.moveTo(left ? p.x : p.x + p.width, cy - p.goalHalf);
    ctx.lineTo(left ? p.x : p.x + p.width, cy + p.goalHalf);
    ctx.stroke();
  }
}
