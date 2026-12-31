// Frostline Curling — keyboard and mouse: aiming, the drag-for-weight
// throw, sweeping while a stone slides, and the match controls.

import { SHEET } from './config.js';

export function bindInput(canvas, game) {
  const toGame = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  let dragStartY = 0;
  let dragPower = 0;

  canvas.addEventListener('mousemove', (event) => {
    const p = toGame(event);
    if (game.phase === 'aim' && game.currentTeam === 'red') {
      if (game.aim.dragging) {
        // Drag down to charge the weight, drag up to ease off.
        dragPower = Math.max(0.05, Math.min(1, dragPower + (p.y - dragStartY) / 260));
        dragStartY = p.y;
        game.setPower(dragPower);
      } else {
        game.setAimTarget(p.x, p.y);
      }
    }
  });

  canvas.addEventListener('mousedown', (event) => {
    game.sound.unlock();
    const p = toGame(event);
    if (game.phase === 'title') {
      game.startMatch();
      return;
    }
    if (game.phase === 'endScore') {
      game.advanceAfterEnd();
      return;
    }
    if (game.phase === 'matchOver') {
      game.resetMatch();
      game.startMatch();
      return;
    }
    if (game.phase === 'aim' && game.currentTeam === 'red') {
      game.aim.dragging = true;
      dragStartY = p.y;
      dragPower = game.aim.power;
    }
    if (game.phase === 'slide') {
      game.sweeping = true;
    }
  });

  window.addEventListener('mouseup', () => {
    if (game.phase === 'aim' && game.aim.dragging) {
      game.aim.dragging = false;
      game.throwStone();
    }
    if (game.phase === 'slide') game.sweeping = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'h') {
      game.overlay = game.overlay === 'help' ? null : 'help';
      return;
    }
    if (key === 'm') {
      game.sound.setEnabled(!game.sound.enabled);
      game.subMessage = game.sound.enabled ? 'Sound on.' : 'Sound off.';
      return;
    }
    if (key === 'p') {
      if (game.phase === 'slide' || game.phase === 'aim') {
        game.overlay = game.overlay === 'pause' ? null : 'pause';
      }
      return;
    }
    if (key === 'r') {
      game.resetMatch();
      game.startMatch();
      return;
    }
    if (game.overlay === 'help' || game.overlay === 'pause') return;
    if (event.key === ' ') {
      event.preventDefault();
      game.sound.unlock();
      if (game.phase === 'title') game.startMatch();
      else if (game.phase === 'endScore') game.advanceAfterEnd();
      else if (game.phase === 'matchOver') { game.resetMatch(); game.startMatch(); }
      else if (game.phase === 'aim' && game.currentTeam === 'red') game.throwStone();
      else if (game.phase === 'slide') game.sweeping = true;
      return;
    }
    if (game.phase === 'aim' && game.currentTeam === 'red') {
      if (key === 'q' || key === 'e') game.flipCurl();
      if (event.key === 'ArrowLeft') game.setAimTarget(game.aim.targetX - 12, game.aim.targetY);
      if (event.key === 'ArrowRight') game.setAimTarget(game.aim.targetX + 12, game.aim.targetY);
      if (event.key === 'ArrowUp') game.setPower(game.aim.power + 0.04);
      if (event.key === 'ArrowDown') game.setPower(game.aim.power - 0.04);
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === ' ' && game.phase === 'slide') game.sweeping = false;
  });

  // A click anywhere on the title screen also starts the match.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}
