// main.js — the match itself: the loop, the phases (title, play, goal,
// full time), the human's passes and shots, possession changes, and the
// staged scenes the ?shot= parameter freezes for screenshots.

import { CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_CELEBRATION_SECONDS, GOAL_MOUTH, MATCH_SECONDS, PICKUP_RADIUS, TACKLE_RADIUS, WINNING_GOALS, KEEPER_SAVE_RADIUS } from './config.js';
import { AWAY, HOME, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createBall, passBall, shootBall, updateBall } from './ball.js';
import { buildTeams, resetKickoff, checkGoal, ballIsOut, restartAfterOut, attackedGoalX } from './pitch.js';
import { clampPlayerToPitch, dribbleBall, movePlayerByAi, movePlayerByInput, tickCooldowns, tryTackle } from './players.js';
import { decideCarrierMove, steerKeeper, steerOutfield } from './ai.js';
import { drawGame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();

const teams = buildTeams(HOME, AWAY);
const ball = createBall(PITCH_CENTER_X, PITCH_CENTER_Y);

const state = {
  teams,
  ball,
  controlled: teams.home[5],
  homeScore: 0,
  awayScore: 0,
  matchTime: 0,
  excitement: 0,
  time: 0,
  phase: 'title',
  goalScorer: null,
  goalTimer: 0,
  homeDef: HOME,
  awayDef: AWAY,
};

resetKickoff(teams, ball, 'home');
state.controlled = ball.carrier;

function nearestHomeOutfieldToBall() {
  let best = null;
  let bestDist = Infinity;
  for (const player of teams.home) {
    if (player.role === 'GK') continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

function startMatch() {
  state.homeScore = 0;
  state.awayScore = 0;
  state.matchTime = 0;
  state.excitement = 0;
  state.phase = 'play';
  resetKickoff(teams, ball, 'home');
  state.controlled = ball.carrier;
  audio.whistle(1);
}

function onGoal(scoringTeam) {
  if (scoringTeam === 'home') state.homeScore += 1;
  else state.awayScore += 1;
  state.goalScorer = scoringTeam;
  state.phase = 'goal';
  state.goalTimer = GOAL_CELEBRATION_SECONDS;
  state.excitement = 1;
  audio.cheer();
  audio.horn();
  audio.whistle(1);
}

function endMatch() {
  state.phase = 'fulltime';
  state.excitement = 0.4;
  audio.whistle(3);
}

function kickoffAfterGoal() {
  const conceding = state.goalScorer === 'home' ? 'away' : 'home';
  resetKickoff(teams, ball, conceding);
  state.controlled = ball.carrier;
  state.phase = 'play';
  audio.whistle(1);
}

// The human's pass: J picks the most open teammate up the pitch; a mouse
// click passes toward the teammate best aligned with the click.
function humanPass(useMouse) {
  const carrier = ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  let target = null;
  if (useMouse) {
    const dx = input.mouse.x - carrier.x;
    const dy = input.mouse.y - carrier.y;
    const len = Math.hypot(dx, dy) || 1;
    let bestDot = 0.35;
    for (const mate of teams.home) {
      if (mate === carrier || mate.role === 'GK') continue;
      const mx = mate.x - carrier.x;
      const my = mate.y - carrier.y;
      const mLen = Math.hypot(mx, my) || 1;
      const dot = (dx * mx + dy * my) / (len * mLen);
      if (dot > bestDot) {
        bestDot = dot;
        target = mate;
      }
    }
  }
  if (!target) {
    let bestScore = -Infinity;
    for (const mate of teams.home) {
      if (mate === carrier || mate.role === 'GK') continue;
      const forward = mate.x - carrier.x;
      let open = Infinity;
      for (const foe of teams.away) {
        open = Math.min(open, Math.hypot(foe.x - mate.x, foe.y - mate.y));
      }
      const score = forward * 0.7 + open;
      if (score > bestScore) {
        bestScore = score;
        target = mate;
      }
    }
  }
  if (!target) return;
  passBall(ball, carrier.x, carrier.y, target.x + target.faceX * 24, target.y + target.faceY * 24, carrier);
  ball.lastTouch = 'home';
  audio.kick(0.8);
  state.controlled = target; // run onto your own pass
}

// The human's shot: aim at the corner farthest from the keeper.
function humanShoot() {
  const carrier = ball.carrier;
  if (!carrier || carrier.team !== 'home') return;
  const goalX = attackedGoalX('home');
  const keeper = teams.away[0];
  const corner = keeper.y > PITCH_CENTER_Y ? -1 : 1;
  const goalY = PITCH_CENTER_Y + corner * (GOAL_MOUTH / 2 - 20);
  shootBall(ball, carrier.x, carrier.y, goalX, goalY, carrier);
  ball.lastTouch = 'home';
  audio.shoot();
}

function update(dt) {
  state.time += dt;
  state.excitement = Math.max(0, state.excitement - dt * 0.25);

  if (state.phase === 'title') {
    if (input.wasPressed('enter') || input.consumeClick()) {
      audio.unlock();
      audio.click();
      startMatch();
    }
    input.consumePresses();
    return;
  }

  if (state.phase === 'fulltime') {
    if (input.wasPressed('r') || input.consumeClick()) {
      audio.unlock();
      audio.click();
      startMatch();
    }
    input.consumePresses();
    return;
  }

  if (state.phase === 'goal') {
    updateBall(ball, dt);
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) kickoffAfterGoal();
    input.consumePresses();
    input.consumeClick();
    return;
  }

  // --- phase 'play' ---
  state.matchTime += dt;
  if (state.matchTime >= MATCH_SECONDS || state.homeScore >= WINNING_GOALS || state.awayScore >= WINNING_GOALS) {
    endMatch();
    input.consumePresses();
    return;
  }

  // Human input.
  audio.unlock();
  const move = input.moveVector();
  const sprint = input.isDown('shift');
  if (ball.carrier === state.controlled) {
    movePlayerByInput(state.controlled, move.x, move.y, sprint, dt);
  } else if (state.controlled) {
    movePlayerByInput(state.controlled, move.x, move.y, sprint, dt);
  }
  const clicked = input.consumeClick();
  if (input.wasPressed('j') || clicked) humanPass(clicked);
  if (input.wasPressed(' ') || input.wasPressed('k')) humanShoot();
  if (input.wasPressed('q') || input.wasPressed('tab')) {
    state.controlled = nearestHomeOutfieldToBall();
    audio.click();
  }
  if (input.wasPressed('m')) audio.toggle();

  // AI steering for everyone except the controlled player.
  for (const player of teams.home) {
    if (player.role === 'GK') steerKeeper(player, ball, dt);
    else steerOutfield(player, ball, teams.home, teams.away, state.controlled, dt);
  }
  for (const player of teams.away) {
    if (player.role === 'GK') steerKeeper(player, ball, dt);
    else steerOutfield(player, ball, teams.away, teams.home, null, dt);
  }
  // The away carrier dribbles, passes and shoots on its own.
  if (ball.carrier && ball.carrier.team === 'away' && ball.carrier.role !== 'GK') {
    decideCarrierMove(ball.carrier, ball, teams.away, teams.home, audio, dt);
  }
  // Home AI carrier (after a pass to a teammate) dribbles forward a little.
  if (ball.carrier && ball.carrier.team === 'home' && ball.carrier !== state.controlled && ball.carrier.role !== 'GK') {
    const goalX = attackedGoalX('home');
    const dirX = goalX > ball.carrier.x ? 1 : -1;
    ball.carrier.targetX = ball.carrier.x + dirX * 60;
    ball.carrier.targetY = PITCH_CENTER_Y + (ball.carrier.y - PITCH_CENTER_Y) * 0.5;
    movePlayerByAi(ball.carrier, dt);
  }

  // Move the AI players toward their targets.
  for (const player of [...teams.home, ...teams.away]) {
    if (player === state.controlled) continue;
    if (ball.carrier === player) continue; // carrier already moved above
    movePlayerByAi(player, dt);
    clampPlayerToPitch(player, PITCH, GOAL_MOUTH, PITCH_CENTER_Y);
    tickCooldowns(player, dt);
  }
  clampPlayerToPitch(state.controlled, PITCH, GOAL_MOUTH, PITCH_CENTER_Y);
  tickCooldowns(state.controlled, dt);

  // Ball: dribble with its carrier, or fly free.
  if (ball.carrier) {
    dribbleBall(ball, ball.carrier);
  } else {
    updateBall(ball, dt);
  }

  // Loose-ball pickups. The player who just kicked it cannot collect it
  // again until it has travelled clear of their feet.
  if (!ball.carrier) {
    for (const player of [...teams.home, ...teams.away]) {
      if (ball.kickCooldown > 0 && player === ball.kickedBy) continue;
      if (Math.hypot(player.x - ball.x, player.y - ball.y) < PICKUP_RADIUS && ball.z < 30) {
        const wasAway = ball.lastTouch === 'away';
        ball.carrier = player;
        ball.lastTouch = player.team;
        if (player.team === 'home' && player.role !== 'GK') state.controlled = player;
        if (player.team === 'away' && wasAway === false) state.controlled = nearestHomeOutfieldToBall();
        break;
      }
    }
  }

  // Tackles: a defender close to the carrier can win the ball.
  if (ball.carrier) {
    const carrier = ball.carrier;
    const foes = carrier.team === 'home' ? teams.away : teams.home;
    for (const foe of foes) {
      if (Math.hypot(foe.x - carrier.x, foe.y - carrier.y) < TACKLE_RADIUS) {
        if (tryTackle(foe, carrier, ball)) {
          audio.kick(0.5);
          if (foe.team === 'home' && foe.role !== 'GK') state.controlled = foe;
          if (foe.team === 'away') state.controlled = nearestHomeOutfieldToBall();
          break;
        }
      }
    }
  }

  // Goalkeeper saves: a fast low ball near the keeper is usually parried
  // away — but not always, or nobody would ever score.
  if (!ball.carrier) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 260 && ball.z < 40) {
      for (const keeper of [teams.home[0], teams.away[0]]) {
        if (Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < KEEPER_SAVE_RADIUS && Math.random() < 0.65) {
          ball.vx = -ball.vx * 0.45 + (Math.random() - 0.5) * 260;
          ball.vy = (Math.random() < 0.5 ? -1 : 1) * (140 + Math.random() * 160);
          ball.vz = 170;
          ball.lastTouch = keeper.team;
          state.excitement = Math.max(state.excitement, 0.35);
          audio.groan();
          audio.kick(0.6);
          break;
        }
      }
    }
  }

  // Goals and restarts.
  const scorer = checkGoal(ball);
  if (scorer) {
    onGoal(scorer);
  } else if (!ball.carrier && ballIsOut(ball)) {
    restartAfterOut(teams, ball);
    if (ball.carrier.team === 'home' && ball.carrier.role !== 'GK') state.controlled = ball.carrier;
  }

  input.consumePresses();
}

// ---- staged scenes for screenshots (?shot=kickoff|play|goal|fulltime) ----
// The scene is frozen: the clock and the players hold still, so the render
// is the same every time it is captured.
function stageShot(name) {
  if (name === 'kickoff') {
    state.phase = 'play';
    state.matchTime = 4;
    resetKickoff(teams, ball, 'home');
    state.controlled = ball.carrier;
  } else if (name === 'play') {
    state.phase = 'play';
    state.matchTime = 83;
    state.homeScore = 1;
    state.awayScore = 0;
    state.excitement = 0.25;
    resetKickoff(teams, ball, 'home');
    // A Fox attack building on the right: winger with the ball, Herons closing.
    const winger = teams.home[3];
    winger.x = 950;
    winger.y = 300;
    ball.carrier = winger;
    ball.x = winger.x + 20;
    ball.y = winger.y;
    state.controlled = winger;
    teams.home[5].x = 1020;
    teams.home[5].y = 420;
    teams.away[1].x = 980;
    teams.away[1].y = 350;
    teams.away[4].x = 880;
    teams.away[4].y = 280;
    teams.away[0].x = 1160;
    teams.away[0].y = 330;
    teams.home[4].x = 830;
    teams.home[4].y = 430;
  } else if (name === 'goal') {
    state.phase = 'goal';
    state.homeScore = 1;
    state.awayScore = 0;
    state.matchTime = 67;
    state.goalScorer = 'home';
    state.excitement = 1;
    resetKickoff(teams, ball, 'away');
    ball.carrier = null;
    ball.x = PITCH.x + PITCH.w + 14;
    ball.y = PITCH_CENTER_Y - 20;
    ball.z = 0;
    teams.home[5].x = 1060;
    teams.home[5].y = 330;
    teams.away[0].x = 1150;
    teams.away[0].y = 420;
  } else if (name === 'fulltime') {
    state.phase = 'fulltime';
    state.homeScore = 2;
    state.awayScore = 1;
    state.matchTime = MATCH_SECONDS;
    state.excitement = 0.4;
    resetKickoff(teams, ball, 'home');
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const frozen = shot !== null;
if (shot) stageShot(shot);

// ---- the loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen) update(dt);
  else state.time += dt;
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
