// Frostline Curling — stone physics: sliding, friction, curl, sweeping,
// stone-on-stone hits, the boards, and the aim solver that turns a target
// point and a weight into a release velocity.

import { PHYSICS, SHEET, STONE_R, clamp, dist } from './config.js';

// A stone on the sheet. `curl` is +1 (out-turn) or -1 (in-turn): the side
// the stone bends toward as it slows.
export function makeStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    v0: 0, // release speed, remembered so curl grows as the stone slows
    curl: 1,
    moving: false,
    thrown: false, // this stone was delivered this turn
    removed: false,
    restX: x,
    restY: y,
  };
}

export function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

function applyCurl(s, dt, sweeping) {
  const speed = stoneSpeed(s);
  if (speed <= 0 || s.v0 <= 0) return;
  const slow = clamp(1 - speed / s.v0, 0, 1);
  const strength = PHYSICS.curlMax * slow * (sweeping ? PHYSICS.sweepCurl : 1);
  // Curl acts sideways to the direction of travel.
  const px = -s.vy / speed;
  const py = s.vx / speed;
  s.vx += px * strength * s.curl * dt;
  s.vy += py * strength * s.curl * dt;
}

function applyFriction(s, dt, sweeping) {
  const speed = stoneSpeed(s);
  if (speed <= 0) return;
  const decel = PHYSICS.friction * (sweeping ? PHYSICS.sweepFriction : 1);
  const next = speed - decel * dt;
  if (next <= PHYSICS.minSpeed) {
    s.vx = 0;
    s.vy = 0;
    s.moving = false;
    s.restX = s.x;
    s.restY = s.y;
    return;
  }
  const scale = next / speed;
  s.vx *= scale;
  s.vy *= scale;
}

function keepOnSheet(s) {
  if (s.x - STONE_R < SHEET.x0) {
    s.x = SHEET.x0 + STONE_R;
    s.vx = Math.abs(s.vx) * PHYSICS.boardBounce;
  } else if (s.x + STONE_R > SHEET.x1) {
    s.x = SHEET.x1 - STONE_R;
    s.vx = -Math.abs(s.vx) * PHYSICS.boardBounce;
  }
  // Past the back line, or shoved off the sheet's end, a stone is out.
  if (s.y < SHEET.backY - STONE_R || s.y > SHEET.y1 + STONE_R) s.removed = true;
}

// One physics step for a single stone. Returns true while it still moves.
export function stepStone(s, dt, sweeping) {
  if (!s.moving || s.removed) return false;
  applyCurl(s, dt, sweeping);
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  keepOnSheet(s);
  applyFriction(s, dt, sweeping);
  if (s.removed) s.moving = false;
  return s.moving;
}

// Equal-mass elastic hits with a little energy lost, plus separation so
// stones never rest overlapped.
export function collideStones(stones) {
  let hit = 0;
  for (let i = 0; i < stones.length; i += 1) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j += 1) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d >= min || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      // Push apart so the circles just touch.
      const overlap = (min - d) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      // Swap the velocity along the line of impact.
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = (-(1 + PHYSICS.restitution) * rel) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      if (Math.abs(impulse) > 30) hit = Math.abs(impulse);
      if (!a.moving && stoneSpeed(a) > PHYSICS.minSpeed) a.moving = true;
      if (!b.moving && stoneSpeed(b) > PHYSICS.minSpeed) b.moving = true;
    }
  }
  return hit;
}

export function anyMoving(stones) {
  return stones.some((s) => s.moving && !s.removed);
}

export function fastestSpeed(stones) {
  let top = 0;
  for (const s of stones) top = Math.max(top, stoneSpeed(s));
  return top;
}

// Release a stone from the hack toward an aim point at a given weight.
// The solver tries a fan of release angles and keeps the one whose
// simulated rest point lands closest to the aim point, so curl is already
// allowed for in the throw.
export function solveRelease(fromX, fromY, targetX, targetY, speed, curl) {
  const base = Math.atan2(targetY - fromY, targetX - fromX);
  let best = null;
  for (let k = -12; k <= 12; k += 1) {
    const angle = base + (k * Math.PI) / 180;
    const rest = simulateRest(fromX, fromY, Math.cos(angle) * speed, Math.sin(angle) * speed, speed, curl);
    const err = dist(rest.x, rest.y, targetX, targetY);
    if (!best || err < best.err) best = { angle, err, rest };
  }
  return { vx: Math.cos(best.angle) * speed, vy: Math.sin(best.angle) * speed };
}

// Simulate one stone alone (no collisions) until it stops.
export function simulateRest(x, y, vx, vy, v0, curl) {
  const ghost = makeStone('red', x, y);
  ghost.vx = vx;
  ghost.vy = vy;
  ghost.v0 = v0;
  ghost.curl = curl;
  ghost.moving = true;
  const dt = 1 / 120;
  for (let step = 0; step < 1200; step += 1) {
    if (!stepStone(ghost, dt, false)) break;
  }
  return { x: ghost.x, y: ghost.y, removed: ghost.removed };
}

// Dotted aim guide: where the stone would travel, sampled as it slides.
export function predictPath(fromX, fromY, vx, vy, v0, curl) {
  const ghost = makeStone('red', fromX, fromY);
  ghost.vx = vx;
  ghost.vy = vy;
  ghost.v0 = v0;
  ghost.curl = curl;
  ghost.moving = true;
  const points = [{ x: fromX, y: fromY }];
  const dt = 1 / 60;
  for (let step = 0; step < 240; step += 1) {
    if (!stepStone(ghost, dt, false)) break;
    if (step % 3 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
