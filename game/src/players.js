// players.js — the footballers: their state, stamina, movement, dribbling
// and tackling. Decisions (where to run) live in ai.js; this file only moves
// a body and spends its energy.

import { DRIBBLE_OFFSET, LOW_STAMINA_SPEED, PLAYER_RADIUS, SPRINT_DRAIN, SPRINT_SPEED, STAMINA_REGEN, STAMINA_SPRINT_FLOOR, WALK_SPEED } from './config.js';
import { carryBall } from './ball.js';

export function createPlayer(team, index, number, role, x, y) {
  return {
    team, // 'home' or 'away'
    index,
    number,
    role, // 'GK', 'DF', 'MF', 'FW'
    x, y,
    faceX: team === 'home' ? 1 : -1, // facing up the pitch
    faceY: 0,
    radius: PLAYER_RADIUS,
    stamina: 100,
    sprinting: false,
    tackleCooldown: 0,
    homeX: x, // formation anchor, for falling back
    homeY: y,
    targetX: x, // where the AI wants this player to be
    targetY: y,
    diveX: 0, // goalkeeper dive offset, eases back to 0
    diveY: 0,
  };
}

// Move a player toward a point at up to `speed`, facing the way it runs.
export function movePlayerToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

// Direct movement from an input vector (the human-controlled player).
export function movePlayerByInput(player, vx, vy, sprintHeld, dt) {
  const wantSprint = sprintHeld && player.stamina > STAMINA_SPRINT_FLOOR && (vx !== 0 || vy !== 0);
  player.sprinting = wantSprint;
  if (wantSprint) {
    player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * dt);
  }
  let speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  if (player.stamina < 25) speed *= LOW_STAMINA_SPEED;
  player.x += vx * speed * dt;
  player.y += vy * speed * dt;
  if (vx !== 0 || vy !== 0) {
    const len = Math.hypot(vx, vy);
    player.faceX = vx / len;
    player.faceY = vy / len;
  }
}

// AI movement toward the player's target, with the same stamina rules.
export function movePlayerByAi(player, dt) {
  const dx = player.targetX - player.x;
  const dy = player.targetY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) {
    player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * dt);
    player.sprinting = false;
    return;
  }
  const chasing = player.role !== 'GK' && dist > 60;
  const wantSprint = chasing && player.stamina > 40;
  player.sprinting = wantSprint;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - SPRINT_DRAIN * 0.6 * dt);
  else player.stamina = Math.min(100, player.stamina + STAMINA_REGEN * 0.5 * dt);
  let speed = wantSprint ? SPRINT_SPEED * 0.92 : WALK_SPEED * 0.94;
  if (player.stamina < 25) speed *= LOW_STAMINA_SPEED;
  movePlayerToward(player, player.targetX, player.targetY, speed, dt);
}

// Keep a player inside the pitch (goalkeepers may step a little behind the
// line inside their own goal mouth).
export function clampPlayerToPitch(player, pitch, goalMouth, centerY) {
  const inMouth = Math.abs(player.y - centerY) < goalMouth / 2;
  const minX = inMouth ? pitch.x - 20 : pitch.x;
  const maxX = inMouth ? pitch.x + pitch.w + 20 : pitch.x + pitch.w;
  player.x = Math.max(minX, Math.min(maxX, player.x));
  player.y = Math.max(pitch.y, Math.min(pitch.y + pitch.h, player.y));
}

// The carrier dribbles: the ball stays a step ahead of the boot.
export function dribbleBall(ball, player) {
  carryBall(ball, player);
  ball.x = player.x + player.faceX * DRIBBLE_OFFSET;
  ball.y = player.y + player.faceY * DRIBBLE_OFFSET;
}

// A defender's tackle attempt on the carrier. Returns true on a steal.
export function tryTackle(defender, carrier, ball) {
  if (defender.tackleCooldown > 0) return false;
  defender.tackleCooldown = 0.8;
  if (Math.random() < 0.55) {
    ball.carrier = defender;
    ball.lastTouch = defender.team;
    carryBall(ball, defender);
    return true;
  }
  return false;
}

export function tickCooldowns(player, dt) {
  if (player.tackleCooldown > 0) player.tackleCooldown -= dt;
}
