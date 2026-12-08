// pitch.js — the ground itself: where the goals are, where each team lines
// up for kickoff, and what counts as a goal or as the ball going out.

import { CROSSBAR_HEIGHT, FORMATION, GOAL_DEPTH, GOAL_MOUTH, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { createPlayer } from './players.js';

export function goalMouthTop() {
  return PITCH_CENTER_Y - GOAL_MOUTH / 2;
}

export function goalMouthBottom() {
  return PITCH_CENTER_Y + GOAL_MOUTH / 2;
}

// The goal each team defends: home defends the left line, away the right.
export function defendedGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

// The goal each team attacks.
export function attackedGoalX(team) {
  return team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

// Build both teams from the formation, mirrored across the halfway line.
export function buildTeams(homeDef, awayDef) {
  const home = FORMATION.map((spot, i) => {
    const x = PITCH.x + spot.x * PITCH.w;
    const y = PITCH.y + spot.y * PITCH.h;
    return createPlayer('home', i, [1, 4, 5, 7, 8, 10][i], spot.role, x, y);
  });
  const away = FORMATION.map((spot, i) => {
    const x = PITCH.x + PITCH.w - spot.x * PITCH.w;
    const y = PITCH.y + spot.y * PITCH.h;
    return createPlayer('away', i, [1, 4, 5, 7, 8, 10][i], spot.role, x, y);
  });
  home.def = homeDef;
  away.def = awayDef;
  return { home, away };
}

// Line both teams up for kickoff. `possession` takes the ball at centre.
export function resetKickoff(teams, ball, possession) {
  const { home, away } = teams;
  home.forEach((player, i) => {
    const spot = FORMATION[i];
    player.x = PITCH.x + spot.x * PITCH.w;
    player.y = PITCH.y + spot.y * PITCH.h;
    player.homeX = player.x;
    player.homeY = player.y;
    player.targetX = player.x;
    player.targetY = player.y;
    player.faceX = 1;
    player.faceY = 0;
    player.diveX = 0;
    player.diveY = 0;
    player.stamina = Math.max(player.stamina, 60);
  });
  away.forEach((player, i) => {
    const spot = FORMATION[i];
    player.x = PITCH.x + PITCH.w - spot.x * PITCH.w;
    player.y = PITCH.y + spot.y * PITCH.h;
    player.homeX = player.x;
    player.homeY = player.y;
    player.targetX = player.x;
    player.targetY = player.y;
    player.faceX = -1;
    player.faceY = 0;
    player.diveX = 0;
    player.diveY = 0;
    player.stamina = Math.max(player.stamina, 60);
  });
  // The kickoff taker stands just behind the ball at centre.
  const taker = possession === 'home' ? home[5] : away[5];
  taker.x = PITCH_CENTER_X - (possession === 'home' ? 26 : -26);
  taker.y = PITCH_CENTER_Y;
  ball.x = PITCH_CENTER_X;
  ball.y = PITCH_CENTER_Y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = taker;
  ball.lastTouch = possession;
}

// Did the ball cross a goal line, low enough and inside the mouth? Returns
// 'home' or 'away' for the team that scored, or null.
export function checkGoal(ball) {
  if (ball.z > CROSSBAR_HEIGHT) return null;
  if (ball.x < PITCH.x - GOAL_DEPTH && ball.y > goalMouthTop() && ball.y < goalMouthBottom()) {
    return 'away'; // into the left goal: the away team scores
  }
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH && ball.y > goalMouthTop() && ball.y < goalMouthBottom()) {
    return 'home'; // into the right goal: the home team scores
  }
  return null;
}

// Has the loose ball left the field anywhere except through a goal mouth?
export function ballIsOut(ball) {
  if (ball.x < PITCH.x - GOAL_DEPTH || ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
    // Through a mouth is a goal (checked first); anything else is out.
    if (ball.y > goalMouthTop() && ball.y < goalMouthBottom() && ball.z <= CROSSBAR_HEIGHT) return false;
    return true;
  }
  return ball.y < PITCH.y - 6 || ball.y > PITCH.y + PITCH.h + 6;
}

// Bring a dead ball back: the team that did not touch it last restarts from
// the nearest spot inside the pitch, at the feet of its nearest midfielder.
export function restartAfterOut(teams, ball) {
  const restartTeam = ball.lastTouch === 'home' ? 'away' : 'home';
  const squad = restartTeam === 'home' ? teams.home : teams.away;
  const x = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.w - 30, ball.x));
  const y = Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.h - 30, ball.y));
  let best = squad[3];
  let bestDist = Infinity;
  for (const player of squad) {
    if (player.role === 'GK') continue;
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  best.x = x;
  best.y = y;
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = best;
  ball.lastTouch = restartTeam;
  return restartTeam;
}
