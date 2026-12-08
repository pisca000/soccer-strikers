// ball.js — the ball's state and physics: rolling and bouncing on the pitch,
// rising on shots, and the kicks (pass and shoot) that send it moving.

import { BALL_AIR_FRICTION, BALL_BOUNCE, BALL_GRAVITY, BALL_GROUND_FRICTION, BALL_RADIUS, PASS_SPEED, SHOT_RISE, SHOT_SPEED } from './config.js';

export function createBall(x, y) {
  return {
    x, y,
    z: 0, // height above the turf; a shot rises, then gravity brings it down
    vx: 0, vy: 0, vz: 0,
    radius: BALL_RADIUS,
    spin: 0, // visual roll angle, for the panel pattern
    carrier: null, // the player dribbling it, or null when loose
    lastTouch: null, // the team that touched it last, for restarts
    kickedBy: null, // the player who last kicked it; briefly cannot re-collect
    kickCooldown: 0,
  };
}

export function ballIsLoose(ball) {
  return ball.carrier === null;
}

// Loose-ball physics: friction on the ground, gravity in the air, one bounce.
export function updateBall(ball, dt) {
  if (ball.carrier) return;
  if (ball.kickCooldown > 0) ball.kickCooldown -= dt;
  const friction = ball.z > 0.5 ? BALL_AIR_FRICTION : BALL_GROUND_FRICTION;
  const damp = Math.exp(-friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= BALL_GRAVITY * dt;
  if (ball.z <= 0) {
    if (ball.vz < -60) {
      ball.z = 0;
      ball.vz = -ball.vz * BALL_BOUNCE;
    } else {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  ball.spin += (speed * dt) / ball.radius;
  if (speed < 4 && ball.z === 0) {
    ball.vx = 0;
    ball.vy = 0;
  }
}

// A pass travels along the ground toward a target point, with a lead on it.
export function passBall(ball, fromX, fromY, toX, toY, kicker = null) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(PASS_SPEED, 260 + dist * 0.55);
  ball.carrier = null;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = 0;
  ball.z = 0;
  ball.kickedBy = kicker;
  ball.kickCooldown = 0.4;
}

// A shot rises off the boot and flies fast toward the goal.
export function shootBall(ball, fromX, fromY, goalX, goalY, kicker = null) {
  const dx = goalX - fromX;
  const dy = goalY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  ball.carrier = null;
  ball.vx = (dx / dist) * SHOT_SPEED;
  ball.vy = (dy / dist) * SHOT_SPEED;
  ball.vz = SHOT_RISE;
  ball.z = 2;
  ball.kickedBy = kicker;
  ball.kickCooldown = 0.4;
}

// The ball rides a step ahead of whoever dribbles it.
export function carryBall(ball, player) {
  ball.carrier = player;
  ball.x = player.x + player.faceX * 20;
  ball.y = player.y + player.faceY * 20;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

export function releaseBall(ball) {
  ball.carrier = null;
}
