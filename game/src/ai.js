// Frostline Curling — the Blue Glaciers' skip: reads the sheet, picks a
// shot worth playing, and returns where to aim and how hard to throw.

import { PHYSICS, SHEET, dist } from './config.js';

function stonesInHouse(stones) {
  return stones.filter((s) => !s.removed && dist(s.x, s.y, SHEET.cx, SHEET.teeY) <= SHEET.houseOuter);
}

// Decide the Blue team's throw for this turn.
// Returns { targetX, targetY, speed, curl, label }.
export function chooseAiShot(stones, myTeam, stonesLeft, random) {
  const mine = stones.filter((s) => !s.removed && s.team === myTeam);
  const theirs = stones.filter((s) => !s.removed && s.team !== myTeam);
  const inHouse = stonesInHouse(stones);
  const theirInHouse = inHouse.filter((s) => s.team !== myTeam);
  const myInHouse = inHouse.filter((s) => s.team === myTeam);

  const curl = random() < 0.5 ? 1 : -1;

  // Take-out: an opponent stone sits in the house and we have stones to
  // spend. Aim straight at it with take-out weight.
  if (theirInHouse.length > 0 && stonesLeft > 1 && random() < 0.75) {
    theirInHouse.sort((a, b) => dist(a.x, a.y, SHEET.cx, SHEET.teeY) - dist(b.x, b.y, SHEET.cx, SHEET.teeY));
    const target = theirInHouse[0];
    return {
      targetX: target.x,
      targetY: target.y,
      speed: PHYSICS.takeoutSpeed + random() * 40,
      curl,
      label: 'Take-out!',
    };
  }

  // Guard: early in the end, with the house empty, hide a stone in front.
  if (inHouse.length === 0 && stonesLeft > 5 && random() < 0.4) {
    return {
      targetX: SHEET.cx + (random() - 0.5) * 90,
      targetY: SHEET.teeY + 150,
      speed: PHYSICS.guardSpeed + random() * 25,
      curl,
      label: 'Guard up',
    };
  }

  // Draw: park a stone on the button, or just inside the best of ours.
  const jitter = (random() - 0.5) * 36;
  const mineBest = myInHouse.length > 0
    ? myInHouse.reduce((best, s) => (dist(s.x, s.y, SHEET.cx, SHEET.teeY) < dist(best.x, best.y, SHEET.cx, SHEET.teeY) ? s : best))
    : null;
  const targetY = mineBest ? SHEET.teeY + 6 : SHEET.teeY;
  const targetX = mineBest ? mineBest.x + (random() - 0.5) * 24 : SHEET.cx + jitter;
  void theirs;
  void mine;
  return {
    targetX,
    targetY,
    speed: PHYSICS.drawSpeed + (random() - 0.5) * 36,
    curl,
    label: 'Draw to the button',
  };
}
