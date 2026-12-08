// ai.js — the brains on the pitch: where each player runs, when the away
// team passes or shoots, and how goalkeepers guard their line. The human's
// controlled player is never steered here.

import { GOAL_MOUTH, PITCH, PITCH_CENTER_Y } from './config.js';
import { attackedGoalX, defendedGoalX, goalMouthBottom, goalMouthTop } from './pitch.js';
import { movePlayerToward } from './players.js';
import { passBall, shootBall } from './ball.js';

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestTo(players, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

// A support spot: the formation anchor, shifted toward the ball so the team
// keeps its shape while following play.
function supportSpot(player, ball, teamAttackDir) {
  const pull = 0.22;
  const tx = player.homeX + (ball.x - player.homeX) * pull;
  const ty = player.homeY + (ball.y - player.homeY) * pull * 0.7;
  // Forwards push up when their team has the ball.
  const push = ball.carrier && ball.carrier.team === player.team ? 60 * teamAttackDir : 0;
  return { x: tx + push, y: ty };
}

// Steer one outfield player for a frame.
export function steerOutfield(player, ball, ownTeam, otherTeam, controlled, dt) {
  if (player === controlled) return; // the human drives this one
  const hasBall = ball.carrier && ball.carrier.team === player.team;
  const ballLoose = !ball.carrier;

  if (ballLoose) {
    // Chase a loose ball, but only the closest two of the team.
    const mates = ownTeam.filter((p) => p.role !== 'GK' && p !== controlled);
    const ranked = [...mates].sort((a, b) => distance(a, ball) - distance(b, ball));
    if (ranked[0] === player || ranked[1] === player) {
      player.targetX = ball.x;
      player.targetY = ball.y;
      return;
    }
  } else if (hasBall) {
    if (ball.carrier === player) return; // the carrier is driven below
    // Make runs: forwards get behind the defence, midfielders offer a pass.
    const spot = supportSpot(player, ball, player.team === 'home' ? 1 : -1);
    if (player.role === 'FW') {
      spot.x += (player.team === 'home' ? 90 : -90);
    }
    player.targetX = spot.x;
    player.targetY = spot.y;
    return;
  } else {
    // Defending: the two nearest press the carrier, the rest fall back.
    const mates = ownTeam.filter((p) => p.role !== 'GK' && p !== controlled);
    const ranked = [...mates].sort((a, b) => distance(a, ball.carrier) - distance(b, ball.carrier));
    if (ranked[0] === player || ranked[1] === player) {
      player.targetX = ball.carrier.x;
      player.targetY = ball.carrier.y;
      return;
    }
    const spot = supportSpot(player, ball, player.team === 'home' ? 1 : -1);
    player.targetX = spot.x;
    player.targetY = spot.y;
    return;
  }
  const spot = supportSpot(player, ball, player.team === 'home' ? 1 : -1);
  player.targetX = spot.x;
  player.targetY = spot.y;
}

// The away carrier's decisions: dribble up the pitch, pass when pressed,
// shoot when close to goal. Returns 'pass' | 'shoot' | null.
export function decideCarrierMove(carrier, ball, ownTeam, otherTeam, audio, dt) {
  const goalX = attackedGoalX(carrier.team);
  const goalY = PITCH_CENTER_Y;
  const distToGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);
  const nearestFoe = nearestTo(otherTeam.filter((p) => p.role !== 'GK'), carrier.x, carrier.y);
  const pressure = nearestFoe ? Math.hypot(nearestFoe.x - carrier.x, nearestFoe.y - carrier.y) : 999;

  // Close to goal with a lane: shoot, aiming at a corner.
  if (distToGoal < 300 && Math.random() < 1.1 * dt) {
    const corner = goalY + (Math.random() < 0.5 ? -1 : 1) * (GOAL_MOUTH / 2 - 18);
    shootBall(ball, carrier.x, carrier.y, goalX, corner, carrier);
    ball.lastTouch = carrier.team;
    if (audio) audio.shoot();
    return 'shoot';
  }
  // Pressed hard: pass to the most open teammate up the pitch.
  if (pressure < 55 && Math.random() < 1.6 * dt) {
    const mates = ownTeam.filter((p) => p !== carrier && p.role !== 'GK');
    let best = null;
    let bestScore = -Infinity;
    for (const mate of mates) {
      const forward = (mate.x - carrier.x) * (carrier.team === 'home' ? 1 : -1);
      let nearestFoeDist = Infinity;
      for (const foe of otherTeam) {
        nearestFoeDist = Math.min(nearestFoeDist, Math.hypot(foe.x - mate.x, foe.y - mate.y));
      }
      const score = forward * 0.6 + nearestFoeDist;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best) {
      passBall(ball, carrier.x, carrier.y, best.x + best.faceX * 30, best.y + best.faceY * 30, carrier);
      ball.lastTouch = carrier.team;
      if (audio) audio.kick(0.7);
      return 'pass';
    }
  }
  // Otherwise dribble toward goal, veering away from the nearest defender.
  let dirX = goalX > carrier.x ? 1 : -1;
  let dirY = (goalY - carrier.y) / Math.max(1, Math.abs(goalX - carrier.x));
  if (nearestFoe && pressure < 90) {
    const awayX = carrier.x - nearestFoe.x;
    const awayY = carrier.y - nearestFoe.y;
    const len = Math.hypot(awayX, awayY) || 1;
    dirX += (awayX / len) * 0.7;
    dirY += (awayY / len) * 0.7;
  }
  const len = Math.hypot(dirX, dirY) || 1;
  movePlayerToward(carrier, carrier.x + (dirX / len) * 40, carrier.y + (dirY / len) * 40, 205, dt);
  return null;
}

// Goalkeeper: hold the line, track the ball, and dive at fast shots.
export function steerKeeper(keeper, ball, dt) {
  const goalX = defendedGoalX(keeper.team);
  const lineX = goalX + (keeper.team === 'home' ? 14 : -14);
  // Ease the dive back toward the line.
  keeper.diveX *= Math.exp(-3 * dt);
  keeper.diveY *= Math.exp(-3 * dt);
  let targetY = PITCH_CENTER_Y + (ball.y - PITCH_CENTER_Y) * 0.45;
  targetY = Math.max(goalMouthTop() - 20, Math.min(goalMouthBottom() + 20, targetY));
  keeper.targetX = lineX;
  keeper.targetY = targetY;
  // A fast ball heading for this goal: lunge at its line.
  if (!ball.carrier) {
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const headingHere = (keeper.team === 'home' && ball.vx < -200) || (keeper.team === 'away' && ball.vx > 200);
    const nearGoal = Math.abs(ball.x - goalX) < 260;
    if (ballSpeed > 380 && headingHere && nearGoal) {
      const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
      const interceptY = ball.y + ball.vy * timeToLine;
      keeper.diveX = (goalX - keeper.x) * 0.4;
      keeper.diveY = (interceptY - keeper.y) * 0.55;
      keeper.targetX = lineX + keeper.diveX;
      keeper.targetY = Math.max(goalMouthTop() - 30, Math.min(goalMouthBottom() + 30, interceptY));
    }
  }
}
