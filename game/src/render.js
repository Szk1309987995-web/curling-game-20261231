// Frostline Curling — everything the player sees: the ice, the house, the
// stones, the brush trail, the aim guide and the scoreboard panel. Drawn
// on one canvas, no images, so every screenshot is the game itself.

import { CANVAS_W, CANVAS_H, SHEET, STONE_R, TEAMS } from './config.js';

const PANEL_X = 600;
const PANEL_W = CANVAS_W - PANEL_X - 24;

let icePattern = null;

function buildIcePattern() {
  const tile = document.createElement('canvas');
  tile.width = 220;
  tile.height = 220;
  const t = tile.getContext('2d');
  t.fillStyle = '#dceef5';
  t.fillRect(0, 0, 220, 220);
  // Pebble: thousands of tiny frozen droplets catch the light.
  for (let i = 0; i < 900; i += 1) {
    const x = Math.random() * 220;
    const y = Math.random() * 220;
    const r = Math.random() * 1.6 + 0.4;
    t.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(160,200,220,0.35)';
    t.beginPath();
    t.arc(x, y, r, 0, Math.PI * 2);
    t.fill();
  }
  icePattern = tile;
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

function drawSheet(ctx) {
  if (!icePattern) buildIcePattern();
  // Rink surround: dark boards and a cold hall glow.
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  bg.addColorStop(0, '#0e2a3d');
  bg.addColorStop(1, '#0a1c2a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // The sheet.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#dceef5';
  ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  ctx.clip();
  const pattern = ctx.createPattern(icePattern, 'repeat');
  ctx.fillStyle = pattern;
  ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);
  // Sheen sweeping down the sheet.
  const sheen = ctx.createLinearGradient(SHEET.x0, 0, SHEET.x1, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(255,255,255,0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(SHEET.x0, SHEET.y0, SHEET.x1 - SHEET.x0, SHEET.y1 - SHEET.y0);

  // Centre line and tee line.
  ctx.strokeStyle = 'rgba(30,90,130,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(SHEET.cx, SHEET.y0);
  ctx.lineTo(SHEET.cx, SHEET.y1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(30,90,130,0.4)';
  ctx.beginPath();
  ctx.moveTo(SHEET.x0, SHEET.teeY);
  ctx.lineTo(SHEET.x1, SHEET.teeY);
  ctx.stroke();

  // The house: red, white and blue rings around the button.
  const rings = [
    { r: SHEET.houseOuter, colour: '#c0392b' },
    { r: SHEET.houseMid, colour: '#f4f8fa' },
    { r: SHEET.houseInner, colour: '#2f7fd0' },
  ];
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.cx, SHEET.teeY, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.colour;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(SHEET.cx, SHEET.teeY, SHEET.button, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f8fa';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(SHEET.cx, SHEET.teeY, SHEET.button, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Hog line, back line, and the hack the thrower pushes off from.
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(SHEET.x0, SHEET.hogY);
  ctx.lineTo(SHEET.x1, SHEET.hogY);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.x0, SHEET.backY);
  ctx.lineTo(SHEET.x1, SHEET.backY);
  ctx.stroke();
  ctx.fillStyle = '#22303a';
  ctx.beginPath();
  ctx.ellipse(SHEET.cx - 26, SHEET.hackY, 7, 16, 0, 0, Math.PI * 2);
  ctx.ellipse(SHEET.cx + 26, SHEET.hackY, 7, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Boards around the sheet.
  ctx.strokeStyle = '#7fa8c0';
  ctx.lineWidth = 4;
  ctx.strokeRect(SHEET.x0 - 2, SHEET.y0 - 2, SHEET.x1 - SHEET.x0 + 4, SHEET.y1 - SHEET.y0 + 4);
}

function drawTrail(ctx, trail) {
  for (const mark of trail) {
    ctx.strokeStyle = `rgba(255,255,255,${(mark.alpha * 0.55).toFixed(3)})`;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(190,220,235,${(mark.alpha * 0.35).toFixed(3)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mark.x1, mark.y1);
    ctx.lineTo(mark.x2, mark.y2);
    ctx.stroke();
  }
}

function drawStone(ctx, stone) {
  const team = TEAMS[stone.team];
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  const body = ctx.createRadialGradient(-4, -5, 2, 0, 0, STONE_R + 2);
  body.addColorStop(0, '#f2f4f6');
  body.addColorStop(0.7, '#c9ced4');
  body.addColorStop(1, '#8d949c');
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.beginPath();
  ctx.arc(0, 0, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = team.colour;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Handle: the coloured grip the thrower holds.
  ctx.fillStyle = team.dark;
  roundRect(ctx, -3.5, -STONE_R - 3, 7, STONE_R + 2, 3);
  ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath();
  ctx.arc(0, -STONE_R - 1, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBrush(ctx, stone) {
  // The sweeper's brush, scrubbing the ice just ahead of the stone.
  ctx.save();
  ctx.translate(stone.x, stone.y - STONE_R - 14);
  ctx.rotate(Math.sin(Date.now() / 90) * 0.35);
  ctx.fillStyle = '#8a5a2b';
  roundRect(ctx, -3, -26, 6, 26, 3);
  ctx.fill();
  ctx.fillStyle = '#c0392b';
  roundRect(ctx, -16, -34, 32, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#f5d76e';
  ctx.fillRect(-16, -26, 32, 3);
  ctx.restore();
}

function drawAimGuide(ctx, game) {
  if (game.phase !== 'aim' || !game.aimPath || game.aimPath.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(20,60,90,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([2, 9]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(game.aimPath[0].x, game.aimPath[0].y);
  for (const p of game.aimPath) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const end = game.aimPath[game.aimPath.length - 1];
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(20,60,90,0.5)';
  ctx.stroke();
  // The stone waiting on the hack, ready to go.
  drawStone(ctx, { team: game.currentTeam, x: game.hackX, y: SHEET.hackY });
  ctx.restore();
}

function drawPanel(ctx, game) {
  const x = PANEL_X;
  const w = PANEL_W;
  ctx.save();
  ctx.fillStyle = 'rgba(6,20,30,0.72)';
  roundRect(ctx, x, 16, w, CANVAS_H - 32, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,220,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let y = 52;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5d76e';
  ctx.font = '700 26px Georgia, serif';
  ctx.fillText('FROSTLINE CURLING', x + 24, y);
  y += 30;
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('A top-down curling match · 4 ends · 8 stones a side', x + 24, y);

  // Scoreboard.
  y += 52;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  const endLabel = game.phase === 'matchOver' ? 'FINAL' : `END ${game.end} / ${game.endsTotal}`;
  ctx.fillText(endLabel, x + 24, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f5d76e';
  ctx.fillText(game.phase === 'matchOver' ? 'MATCH OVER' : `HAMMER: ${TEAMS[game.hammer].short}`, x + w - 24, y);
  ctx.textAlign = 'left';

  y += 46;
  for (const key of ['red', 'blue']) {
    const team = TEAMS[key];
    const isThrowing = game.currentTeam === key && game.phase === 'aim';
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(x + 40, y - 7, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(team.short, x + 60, y);
    ctx.font = '700 34px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(game.scores[key]), x + w - 90, y);
    ctx.textAlign = 'left';
    if (game.hammer === key) {
      ctx.fillStyle = '#f5d76e';
      ctx.beginPath();
      ctx.arc(x + w - 52, y - 8, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a2a38';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('H', x + w - 52, y - 3);
      ctx.textAlign = 'left';
    }
    if (isThrowing) {
      ctx.fillStyle = '#f5d76e';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText('to throw', x + w - 62, y + 18);
    }
    y += 42;
  }

  // Stones left this end.
  y += 8;
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Stones left this end', x + 24, y);
  y += 24;
  for (const key of ['red', 'blue']) {
    ctx.fillStyle = TEAMS[key].colour;
    for (let i = 0; i < game.stonesLeft[key]; i += 1) {
      ctx.beginPath();
      ctx.arc(x + 34 + i * 20, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    y += 26;
  }

  // Weight meter while aiming.
  if (game.phase === 'aim') {
    y += 14;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(`WEIGHT  ${Math.round(game.aim.power * 100)}%  ·  ${game.aim.weightName}`, x + 24, y);
    y += 12;
    const barW = w - 48;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, x + 24, y, barW, 16, 8);
    ctx.fill();
    const fill = ctx.createLinearGradient(x + 24, 0, x + 24 + barW, 0);
    fill.addColorStop(0, '#6db3f2');
    fill.addColorStop(0.6, '#f5d76e');
    fill.addColorStop(1, '#d8443c');
    ctx.fillStyle = fill;
    roundRect(ctx, x + 24, y, Math.max(8, barW * game.aim.power), 16, 8);
    ctx.fill();
    // Draw-weight marker.
    const drawX = x + 24 + barW * 0.36;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(drawX, y - 3);
    ctx.lineTo(drawX, y + 19);
    ctx.stroke();
    y += 34;
    ctx.fillStyle = '#9fc3d8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Curl: ' + (game.aim.curl > 0 ? 'out-turn (bends right) — Q / E to flip' : 'in-turn (bends left) — Q / E to flip'), x + 24, y);
  }

  // Message line.
  y += 40;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 17px system-ui, sans-serif';
  wrapText(ctx, game.message, x + 24, y, w - 48, 22);
  y += 26;
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '14px system-ui, sans-serif';
  wrapText(ctx, game.subMessage, x + 24, y, w - 48, 19);

  // Controls.
  y = CANVAS_H - 118;
  ctx.strokeStyle = 'rgba(140,190,220,0.3)';
  ctx.beginPath();
  ctx.moveTo(x + 24, y - 14);
  ctx.lineTo(x + w - 24, y - 14);
  ctx.stroke();
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '13px system-ui, sans-serif';
  const controls = [
    'Mouse: aim · hold + drag down: set weight · release: throw',
    'Hold SPACE (or mouse) while sliding: sweep the ice',
    'Q / E: curl direction · P: pause · H: help · R: new match · M: sound',
  ];
  for (const line of controls) {
    ctx.fillText(line, x + 24, y);
    y += 20;
  }
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text || '').split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

function drawTitle(ctx, game) {
  ctx.save();
  ctx.fillStyle = '#081826';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // A decorative house and stones behind the title.
  ctx.translate(CANVAS_W / 2, 150);
  const rings = ['#c0392b', '#f4f8fa', '#2f7fd0'];
  rings.forEach((colour, i) => {
    ctx.beginPath();
    ctx.arc(0, 0, 96 - i * 26, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f8fa';
  ctx.fill();
  drawStone(ctx, { team: 'red', x: -34, y: 26 });
  drawStone(ctx, { team: 'blue', x: 40, y: -18 });
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d76e';
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('FROSTLINE CURLING', CANVAS_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Four ends. Eight stones a side. One button.', CANVAS_W / 2, 372);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('You are the Red Embers. The Blue Glaciers throw first — you hold the hammer.', CANVAS_W / 2, 404);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Click or press SPACE to start', CANVAS_W / 2, 470);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Aim with the mouse · drag down for weight · release to throw · hold SPACE to sweep', CANVAS_W / 2, 520);
  ctx.fillText('Closest stone to the button scores · the team that did not score takes the hammer', CANVAS_W / 2, 546);
  ctx.restore();
}

function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = '#081826';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5d76e';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText('How to play', 340, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Curling, from above: slide granite stones down the ice into the house.',
    '',
    'AIM — move the mouse; the dotted line shows where the stone will curl.',
    'WEIGHT — hold the mouse button and drag down, then release to throw.',
    '        Light weight parks a stone on the button; heavy weight takes',
    '        an opponent stone out of the house. Arrow keys work too.',
    'SWEEP — hold SPACE (or the mouse button) while a stone slides: the',
    '        brush melts the ice ahead of it, so it runs straighter and farther.',
    'CURL — Q / E picks in-turn or out-turn: the stone bends as it slows.',
    '',
    'SCORING — after all 16 stones, the team closest to the button scores',
    'one point for every stone closer than the opponent\u2019s nearest.',
    'The team that did not score takes the hammer (last stone) next end.',
    'A stone that stops short of the hog line, or crosses the back line,',
    'is removed from play.',
    '',
    'P pause · R new match · M sound on/off · H close this help',
  ];
  let y = 160;
  for (const line of lines) {
    ctx.fillText(line, 340, y);
    y += 28;
  }
  ctx.restore();
}

function drawEndOverlay(ctx, game) {
  const result = game.endResult;
  if (!result) return;
  ctx.save();
  ctx.fillStyle = 'rgba(5,18,28,0.85)';
  roundRect(ctx, 125, 250, 470, 190, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,215,110,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d76e';
  ctx.font = '700 30px Georgia, serif';
  ctx.fillText(result.title, 360, 310);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(result.detail, 360, 352);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(result.next, 360, 392);
  ctx.restore();
}

function drawMatchOver(ctx, game) {
  const result = game.matchResult;
  if (!result) return;
  ctx.save();
  ctx.fillStyle = 'rgba(5,18,28,0.8)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d76e';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText(result.title, CANVAS_W / 2, 280);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(result.detail, CANVAS_W / 2, 330);
  ctx.fillStyle = '#9fc3d8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Final score — Red Embers ' + game.scores.red + ' · Blue Glaciers ' + game.scores.blue, CANVAS_W / 2, 372);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Press R for a new match', CANVAS_W / 2, 440);
  ctx.restore();
}

// The whole frame, in order.
export function render(ctx, game) {
  drawSheet(ctx);
  drawTrail(ctx, game.trail);
  for (const stone of game.stones) {
    if (!stone.removed) drawStone(ctx, stone);
  }
  if (game.sweeping && game.slidingStone && !game.slidingStone.removed) {
    drawBrush(ctx, game.slidingStone);
  }
  drawAimGuide(ctx, game);
  drawPanel(ctx, game);
  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.overlay === 'help') drawHelp(ctx);
  if (game.phase === 'endScore') drawEndOverlay(ctx, game);
  if (game.phase === 'matchOver') drawMatchOver(ctx, game);
  if (game.overlay === 'pause') {
    ctx.save();
    ctx.fillStyle = 'rgba(5,18,28,0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 44px Georgia, serif';
    ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to carry on', CANVAS_W / 2, CANVAS_H / 2 + 40);
    ctx.restore();
  }
}
