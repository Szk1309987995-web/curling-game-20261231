// Frostline Curling — the match itself: ends, turns, the hammer, hog-line
// and back-line rules, scoring by the button, and the scripted scenes the
// screenshots are taken from.

import { ENDS_PER_MATCH, PHYSICS, SHEET, STONE_R, STONES_PER_TEAM, TEAMS, clamp, dist, mulberry32 } from './config.js';
import { chooseAiShot } from './ai.js';
import { anyMoving, collideStones, fastestSpeed, makeStone, predictPath, solveRelease, stepStone } from './physics.js';
import { SoundEngine } from './audio.js';

export const PHASES = ['title', 'aim', 'slide', 'endScore', 'matchOver'];

function weightName(power) {
  if (power < 0.18) return 'soft guard';
  if (power < 0.3) return 'guard';
  if (power < 0.45) return 'draw';
  if (power < 0.65) return 'firm draw';
  return 'take-out';
}

// Weight on the meter (0–1) becomes a release speed: a draw to the button
// sits near a third of the meter, a take-out near the top.
function powerToSpeed(power) {
  return 300 + power * (PHYSICS.maxSpeed - 300);
}

export class Game {
  constructor() {
    this.sound = new SoundEngine();
    this.endsTotal = ENDS_PER_MATCH;
    this.random = mulberry32(20261231);
    this.trail = [];
    this.stones = [];
    this.phase = 'title';
    this.overlay = null; // 'help' | 'pause' | null
    this.resetMatch();
  }

  resetMatch() {
    this.end = 1;
    this.scores = { red: 0, blue: 0 };
    this.hammer = 'red'; // Red holds the hammer in the first end.
    this.startEnd();
    this.phase = 'title';
    this.message = 'Welcome to Frostline Curling';
    this.subMessage = 'Click or press SPACE to start the match.';
    this.matchResult = null;
  }

  startEnd() {
    this.stones = [];
    this.trail = [];
    this.stonesLeft = { red: STONES_PER_TEAM, blue: STONES_PER_TEAM };
    this.endResult = null;
    this.slidingStone = null;
    this.sweeping = false;
    this.aiTimer = 0;
    this.aiShot = null;
    // The team without the hammer throws first, then they alternate.
    this.currentTeam = this.hammer === 'red' ? 'blue' : 'red';
    this.beginAim();
  }

  beginAim() {
    this.phase = 'aim';
    this.aim = {
      targetX: SHEET.cx,
      targetY: SHEET.teeY,
      power: 0.36,
      curl: 1,
      dragging: false,
      weightName: weightName(0.36),
    };
    this.hackX = SHEET.cx;
    this.updateAimPath();
    this.message = `${TEAMS[this.currentTeam].name} to throw`;
    this.subMessage = this.currentTeam === 'red'
      ? 'Aim with the mouse, drag down for weight, release to throw.'
      : 'The Blue Glaciers are reading the ice…';
  }

  updateAimPath() {
    const speed = powerToSpeed(this.aim.power);
    const release = solveRelease(this.hackX, SHEET.hackY, this.aim.targetX, this.aim.targetY, speed, this.aim.curl);
    this.aimRelease = release;
    this.aimPath = predictPath(this.hackX, SHEET.hackY, release.vx, release.vy, speed, this.aim.curl);
  }

  setAimTarget(x, y) {
    this.aim.targetX = clamp(x, SHEET.x0 + 20, SHEET.x1 - 20);
    this.aim.targetY = clamp(y, SHEET.backY + 10, SHEET.teeY + 190);
    this.updateAimPath();
  }

  setPower(power) {
    this.aim.power = clamp(power, 0, 1);
    this.aim.weightName = weightName(this.aim.power);
    this.updateAimPath();
  }

  flipCurl() {
    this.aim.curl = -this.aim.curl;
    this.updateAimPath();
  }

  throwStone() {
    if (this.phase !== 'aim') return;
    const speed = powerToSpeed(this.aim.power);
    const stone = makeStone(this.currentTeam, this.hackX, SHEET.hackY);
    stone.vx = this.aimRelease.vx;
    stone.vy = this.aimRelease.vy;
    stone.v0 = speed;
    stone.curl = this.aim.curl;
    stone.moving = true;
    stone.thrown = true;
    this.stones.push(stone);
    this.slidingStone = stone;
    this.stonesLeft[this.currentTeam] -= 1;
    this.phase = 'slide';
    this.sweeping = false;
    this.message = `${TEAMS[this.currentTeam].name} stone is away — ${weightName(this.aim.power)}`;
    this.subMessage = 'Hold SPACE to sweep. Sweeping carries the stone farther and straighter.';
    this.sound.unlock();
    this.sound.thud();
  }

  aiThrow() {
    const shot = chooseAiShot(this.stones, 'blue', this.stonesLeft.blue, this.random);
    const release = solveRelease(this.hackX, SHEET.hackY, shot.targetX, shot.targetY, shot.speed, shot.curl);
    const stone = makeStone('blue', this.hackX, SHEET.hackY);
    stone.vx = release.vx;
    stone.vy = release.vy;
    stone.v0 = shot.speed;
    stone.curl = shot.curl;
    stone.moving = true;
    stone.thrown = true;
    this.stones.push(stone);
    this.slidingStone = stone;
    this.stonesLeft.blue -= 1;
    this.phase = 'slide';
    this.message = `Blue Glaciers play a ${shot.label.toLowerCase()}`;
    this.subMessage = 'Hold SPACE to sweep their stone too — sweeping is fair game.';
    this.sound.thud();
  }

  // One frame of the match: physics, sweeping, and turn flow.
  update(dt) {
    if (this.phase === 'slide') {
      const stone = this.slidingStone;
      // Every stone that moves gets stepped — a stone knocked by a hit
      // keeps sliding under friction until it rests, not just the thrown one.
      for (const s of this.stones) {
        if (!s.moving || s.removed) continue;
        const isThrown = s === stone;
        const before = isThrown ? { x: s.x, y: s.y } : null;
        stepStone(s, dt, isThrown && this.sweeping);
        if (isThrown && this.sweeping && before) {
          this.trail.push({
            x1: before.x, y1: before.y - STONE_R - 8,
            x2: s.x, y2: s.y - STONE_R - 8,
            alpha: 1,
          });
        }
      }
      const hit = collideStones(this.stones);
      if (hit > 0) this.sound.click(Math.min(1, hit / 400));
      this.sound.updateSlide(fastestSpeed(this.stones));
      this.sound.updateSweep(this.sweeping);
      // The brush trail fades over a few seconds.
      for (const mark of this.trail) mark.alpha -= dt / 6;
      this.trail = this.trail.filter((m) => m.alpha > 0.02);
      if (!anyMoving(this.stones)) this.settleThrow();
    }

    if (this.phase === 'aim' && this.currentTeam === 'blue') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) {
        this.aiTimer = 0.9;
        this.aiThrow();
      }
    }
  }

  settleThrow() {
    this.sound.updateSlide(0);
    this.sound.updateSweep(0);
    this.sweeping = false;
    const thrown = this.slidingStone;
    this.slidingStone = null;
    if (thrown && !thrown.removed) {
      // Hog-line rule: a stone that never crossed the hog line is removed.
      if (thrown.y > SHEET.hogY) {
        thrown.removed = true;
        this.message = 'Short of the hog line — stone removed';
        this.subMessage = 'A delivered stone must cross the hog line to stay in play.';
      }
    }
    // Stones knocked out of play are already flagged removed.
    this.stones = this.stones.filter((s) => !s.removed);
    if (this.stonesLeft.red + this.stonesLeft.blue === 0) {
      this.scoreEnd();
      return;
    }
    this.currentTeam = this.currentTeam === 'red' ? 'blue' : 'red';
    this.beginAim();
  }

  scoreEnd() {
    this.phase = 'endScore';
    const inHouse = this.stones
      .filter((s) => !s.removed)
      .map((s) => ({ team: s.team, d: dist(s.x, s.y, SHEET.cx, SHEET.teeY) }))
      .filter((s) => s.d <= SHEET.houseOuter)
      .sort((a, b) => a.d - b.d);
    let title = 'Blank end — no score';
    let detail = 'Nobody sits in the house. The hammer stays where it was.';
    let next = 'Press SPACE for the next end.';
    if (inHouse.length > 0) {
      const winner = inHouse[0].team;
      const bestLoser = inHouse.find((s) => s.team !== winner);
      const count = bestLoser ? inHouse.filter((s) => s.team === winner && s.d < bestLoser.d).length : inHouse.filter((s) => s.team === winner).length;
      this.scores[winner] += count;
      // The team that did not score takes the hammer next end.
      this.hammer = winner === 'red' ? 'blue' : 'red';
      title = `${TEAMS[winner].name} score ${count}`;
      detail = `${count} stone${count > 1 ? 's' : ''} closer to the button than ${TEAMS[winner === 'red' ? 'blue' : 'red'].short}'s best.`;
      next = this.end >= this.endsTotal ? 'Press SPACE for the final result.' : 'Press SPACE for the next end.';
      this.message = title;
      this.subMessage = detail;
    }
    this.endResult = { title, detail, next };
    this.sound.chime();
  }

  advanceAfterEnd() {
    if (this.phase !== 'endScore') return;
    if (this.end >= this.endsTotal) {
      this.phase = 'matchOver';
      const { red, blue } = this.scores;
      const winner = red === blue ? null : red > blue ? 'red' : 'blue';
      this.matchResult = winner
        ? { title: `${TEAMS[winner].name} win the match!`, detail: `A ${Math.max(red, blue)}–${Math.min(red, blue)} victory on the Frostline sheet.` }
        : { title: 'A drawn match!', detail: `All square at ${red}–${blue} after ${this.endsTotal} ends.` };
      this.message = this.matchResult.title;
      this.subMessage = this.matchResult.detail;
      return;
    }
    this.end += 1;
    this.startEnd();
  }

  startMatch() {
    this.phase = 'aim';
    this.message = `${TEAMS[this.currentTeam].name} to throw`;
    this.subMessage = 'Aim with the mouse, drag down for weight, release to throw.';
  }

  // ---- Scripted scenes for the screenshots (deterministic, no AI) ----
  setupShotScene(name) {
    this.resetMatch();
    this.phase = 'aim';
    this.overlay = null;
    if (name === 'start') {
      this.phase = 'title';
      return;
    }
    if (name === 'aim') {
      // Mid-match, end 2, aiming a draw with the power meter up.
      this.end = 2;
      this.scores = { red: 2, blue: 1 };
      this.hammer = 'red';
      this.stonesLeft = { red: 5, blue: 4 };
      this.currentTeam = 'red';
      this.placeStone('red', SHEET.cx - 14, SHEET.teeY + 6);
      this.placeStone('blue', SHEET.cx + 30, SHEET.teeY - 22);
      this.placeStone('red', SHEET.cx + 52, SHEET.teeY + 48);
      this.placeStone('blue', SHEET.cx - 58, SHEET.teeY + 120);
      this.placeStone('red', SHEET.cx + 8, SHEET.teeY + 168);
      this.trail = this.brushTrailAlong(SHEET.cx + 40, 470, SHEET.cx + 8, 300);
      this.beginAim();
      this.setAimTarget(SHEET.cx - 6, SHEET.teeY - 4);
      this.setPower(0.36);
      this.message = 'Red Embers to throw — draw to the button';
      this.subMessage = 'Hold the mouse and drag down for weight, release to throw. Hold SPACE to sweep.';
      return;
    }
    if (name === 'play') {
      // A stone mid-slide with the brush on it, trail behind, stones in play.
      this.end = 2;
      this.scores = { red: 2, blue: 1 };
      this.hammer = 'red';
      this.stonesLeft = { red: 4, blue: 4 };
      this.currentTeam = 'red';
      this.placeStone('blue', SHEET.cx + 26, SHEET.teeY - 10);
      this.placeStone('red', SHEET.cx - 40, SHEET.teeY + 34);
      this.placeStone('blue', SHEET.cx + 58, SHEET.teeY + 62);
      this.placeStone('red', SHEET.cx - 6, SHEET.teeY + 150);
      this.placeStone('blue', SHEET.cx - 66, SHEET.teeY + 210);
      const stone = makeStone('red', SHEET.cx - 12, 420);
      stone.vx = -6;
      stone.vy = -260;
      stone.v0 = 560;
      stone.curl = 1;
      stone.moving = true;
      stone.thrown = true;
      this.stones.push(stone);
      this.slidingStone = stone;
      this.phase = 'slide';
      this.sweeping = true;
      this.trail = this.brushTrailAlong(SHEET.cx - 6, 620, SHEET.cx - 12, 430);
      this.message = 'Red Embers stone is away — draw';
      this.subMessage = 'Sweeping! The brush carries the stone farther and straighter.';
      return;
    }
    if (name === 'end') {
      // End 3 just scored: red takes two, scoreboard updated.
      this.end = 3;
      this.scores = { red: 4, blue: 1 };
      this.hammer = 'blue';
      this.stonesLeft = { red: 0, blue: 0 };
      this.currentTeam = 'blue';
      this.placeStone('red', SHEET.cx - 8, SHEET.teeY + 4);
      this.placeStone('red', SHEET.cx + 26, SHEET.teeY + 18);
      this.placeStone('blue', SHEET.cx - 34, SHEET.teeY - 30);
      this.placeStone('red', SHEET.cx + 48, SHEET.teeY + 44);
      this.placeStone('blue', SHEET.cx + 70, SHEET.teeY + 90);
      this.phase = 'endScore';
      this.endResult = {
        title: 'RED EMBERS score 2',
        detail: '2 stones closer to the button than BLUE\u2019s best.',
        next: 'Press SPACE for the next end.',
      };
      this.message = 'RED EMBERS score 2';
      this.subMessage = '2 stones closer to the button than BLUE\u2019s best.';
      return;
    }
    // Unknown shot name: fall back to the title screen.
    this.phase = 'title';
  }

  placeStone(team, x, y) {
    const stone = makeStone(team, x, y);
    stone.restX = x;
    stone.restY = y;
    this.stones.push(stone);
    return stone;
  }

  // A faded brush trail between two points, as if a sweeper just worked it.
  brushTrailAlong(x1, y1, x2, y2) {
    const marks = [];
    const steps = 14;
    for (let i = 0; i < steps; i += 1) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      marks.push({
        x1: x1 + (x2 - x1) * t0 + (i % 2 === 0 ? 4 : -4),
        y1: y1 + (y2 - y1) * t0,
        x2: x1 + (x2 - x1) * t1 + (i % 2 === 0 ? -4 : 4),
        y2: y1 + (y2 - y1) * t1,
        alpha: 0.55 + 0.45 * (1 - t0),
      });
    }
    return marks;
  }
}
