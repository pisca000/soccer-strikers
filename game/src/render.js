// render.js — everything the eye sees: the stands and crowd, the marked
// pitch, the goals and nets, the players in their kits, the ball, and the
// scoreboard, clock and banners drawn over the top.

import { CANVAS_HEIGHT, CANVAS_WIDTH, GOAL_DEPTH, GOAL_MOUTH, PITCH, PITCH_CENTER_X, PITCH_CENTER_Y } from './config.js';
import { goalMouthBottom, goalMouthTop } from './pitch.js';

// A tiny deterministic random, so the crowd looks the same every load.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLORS = ['#e8491d', '#1d6fe8', '#ffd23f', '#ffffff', '#3ddc84', '#ff8fb3', '#9b7ede'];
const crowd = [];
{
  const rand = mulberry32(20261207);
  for (let i = 0; i < 520; i++) {
    const top = rand() < 0.5;
    crowd.push({
      x: 40 + rand() * (CANVAS_WIDTH - 80),
      y: top ? 26 + rand() * 74 : CANVAS_HEIGHT - 92 + rand() * 66,
      color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
      phase: rand() * Math.PI * 2,
      size: 3 + rand() * 3.5,
    });
  }
}

function drawCrowd(ctx, time, excitement) {
  ctx.fillStyle = '#232a3d';
  ctx.fillRect(0, 0, CANVAS_WIDTH, PITCH.y - 14);
  ctx.fillRect(0, PITCH.y + PITCH.h + 14, CANVAS_WIDTH, CANVAS_HEIGHT - (PITCH.y + PITCH.h + 14));
  ctx.fillStyle = '#2e3852';
  ctx.fillRect(0, PITCH.y - 14, CANVAS_WIDTH, 6);
  ctx.fillRect(0, PITCH.y + PITCH.h + 8, CANVAS_WIDTH, 6);
  for (const fan of crowd) {
    const jump = excitement * Math.abs(Math.sin(time * 7 + fan.phase)) * 12;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the stands and the pitch.
  ctx.fillStyle = '#10131c';
  ctx.fillRect(0, PITCH.y - 8, CANVAS_WIDTH, 8);
  ctx.fillRect(0, PITCH.y + PITCH.h, CANVAS_WIDTH, 8);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText('STRIKERS’ MEADOW  •  EMBER FOXES vs AZURE HERONS', CANVAS_WIDTH / 2, PITCH.y - 4);
  ctx.fillStyle = '#9db8ff';
  ctx.fillText('MAKE.FUN CUP  •  NO FOULS, JUST FOOTBALL', CANVAS_WIDTH / 2, PITCH.y + PITCH.h + 4);
}

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 11; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 11, PITCH.y, PITCH.w / 11 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CENTER_X, PITCH.y);
  ctx.lineTo(PITCH_CENTER_X, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH_CENTER_X, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const boxW = 150;
    const boxH = 300;
    const sixW = 62;
    const sixH = 180;
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - boxW;
    const by = PITCH_CENTER_Y - boxH / 2;
    ctx.strokeRect(bx, by, boxW, boxH);
    const sx = left ? PITCH.x : PITCH.x + PITCH.w - sixW;
    const sy = PITCH_CENTER_Y - sixH / 2;
    ctx.strokeRect(sx, sy, sixW, sixH);
    const spotX = left ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
    ctx.beginPath();
    ctx.arc(spotX, PITCH_CENTER_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = left ? PITCH.x : PITCH.x + PITCH.w;
    const cyTop = PITCH.y;
    const cyBottom = PITCH.y + PITCH.h;
    ctx.beginPath();
    ctx.arc(cx, cyTop, 18, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cyBottom, 18, left ? -Math.PI / 2 : Math.PI, left ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.w;
    const gw = GOAL_DEPTH;
    const top = goalMouthTop();
    const bottom = goalMouthBottom();
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + gw), top, gw, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let x = Math.min(gx, gx + gw); x <= Math.max(gx, gx + gw); x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    for (let y = top; y <= bottom; y += 9) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, gx + gw), y);
      ctx.lineTo(Math.max(gx, gx + gw), y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(left ? PITCH.x : PITCH.x + PITCH.w, top);
    ctx.lineTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.w, bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(left ? PITCH.x : PITCH.x + PITCH.w, top, 5, 0, Math.PI * 2);
    ctx.arc(left ? PITCH.x : PITCH.x + PITCH.w, bottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, teamDef, isControlled, time) {
  const bob = player.sprinting ? Math.sin(time * 14 + player.index) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + player.radius * 0.85, player.radius * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, player.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - player.radius - 16);
    ctx.lineTo(player.x - 6, player.y - player.radius - 26);
    ctx.lineTo(player.x + 6, player.y - player.radius - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: kit shirt, shorts, head.
  ctx.fillStyle = teamDef.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = teamDef.shorts;
  ctx.fillRect(player.x - 7, player.y + bob + player.radius * 0.55, 14, 6);
  ctx.fillStyle = teamDef.skin[player.index % teamDef.skin.length];
  ctx.beginPath();
  ctx.arc(player.x + player.faceX * 3, player.y + bob - 4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Kit trim ring and shirt number.
  ctx.strokeStyle = teamDef.kitTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, player.radius - 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob + 1);
  // Stamina arc for the controlled player.
  if (isControlled) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, player.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = player.stamina < 25 ? '#ff5340' : '#3ddc84';
    ctx.beginPath();
    ctx.arc(player.x, player.y + bob, player.radius + 11, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * player.stamina) / 100);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  // Shadow shrinks and fades as the ball rises.
  const shadowScale = Math.max(0.35, 1 - ball.z / 160);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + ball.radius * 0.9, ball.radius * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when it flies.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - ball.z - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y - ball.z);
    ctx.stroke();
  }
  const bx = ball.x;
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon panels, rotating as the ball rolls.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    const a = ball.spin + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * 5.5, by + Math.sin(a) * 5.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, homeDef, awayDef, homeScore, awayScore, matchTime, matchSeconds) {
  const w = 520;
  const h = 46;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 10;
  ctx.fillStyle = 'rgba(10,12,20,0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = homeDef.kit;
  ctx.fillText(homeDef.short, x + 150, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = awayDef.kit;
  ctx.fillText(awayDef.short, x + w - 150, y + h / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${homeScore} — ${awayScore}`, x + w / 2, y + h / 2 + 1);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.textAlign = 'right';
  ctx.fillText(formatClock(matchTime), x + w - 16, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('3:00 MATCH', x + 16, y + h / 2);
}

function drawBanner(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(10,12,20,0.72)';
  ctx.fillRect(0, 250, CANVAS_WIDTH, 150);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(title, CANVAS_WIDTH / 2, 305);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(subtitle, CANVAS_WIDTH / 2, 365);
}

export function drawGame(ctx, state) {
  const { teams, ball, controlled, matchTime, homeScore, awayScore, excitement, time, phase, goalScorer, homeDef, awayDef } = state;
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#1d5c2a';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawCrowd(ctx, time, excitement);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so lower ones draw over higher ones.
  const all = [...teams.home, ...teams.away].sort((a, b) => a.y - b.y);
  for (const player of all) {
    const def = player.team === 'home' ? homeDef : awayDef;
    drawPlayer(ctx, player, def, player === controlled, time);
  }
  drawBall(ctx, ball);
  drawScoreboard(ctx, homeDef, awayDef, homeScore, awayScore, matchTime, 180);

  // Bottom hint bar.
  ctx.fillStyle = 'rgba(10,12,20,0.8)';
  ctx.fillRect(0, CANVAS_HEIGHT - 26, CANVAS_WIDTH, 26);
  ctx.fillStyle = '#cdd8ee';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Move WASD / Arrows  •  Sprint Shift  •  Pass J or Click  •  Shoot Space / K  •  Switch player Q  •  Sound M', 14, CANVAS_HEIGHT - 13);
  ctx.textAlign = 'right';
  ctx.fillText(`You are #${controlled.number} — ${homeDef.name}`, CANVAS_WIDTH - 14, CANVAS_HEIGHT - 13);

  if (phase === 'title') {
    ctx.fillStyle = 'rgba(8,10,18,0.66)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('STRIKERS’ MEADOW', CANVAS_WIDTH / 2, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(`${homeDef.name}  vs  ${awayDef.name}  —  3-minute match, first to 3 wins`, CANVAS_WIDTH / 2, 300);
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillStyle = '#cdd8ee';
    ctx.fillText('You control the ringed Fox. Pass with J or a mouse click, shoot with Space,', CANVAS_WIDTH / 2, 360);
    ctx.fillText('sprint with Shift — but watch the green stamina ring. Switch player with Q.', CANVAS_WIDTH / 2, 388);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to kick off', CANVAS_WIDTH / 2, 452);
  } else if (phase === 'goal') {
    drawBanner(ctx, 'GOAL!', `${goalScorer === 'home' ? homeDef.name : awayDef.name} score — ${homeScore} : ${awayScore}`);
  } else if (phase === 'fulltime') {
    const result =
      homeScore > awayScore ? `${homeDef.name} win ${homeScore}–${awayScore}!` :
      awayScore > homeScore ? `${awayDef.name} win ${awayScore}–${homeScore}!` :
      `Honours even — ${homeScore}–${awayScore}`;
    ctx.fillStyle = 'rgba(8,10,18,0.72)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '30px system-ui, sans-serif';
    ctx.fillText(result, CANVAS_WIDTH / 2, 320);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#cdd8ee';
    ctx.fillText(`${homeDef.name} ${homeScore} — ${awayScore} ${awayDef.name}`, CANVAS_WIDTH / 2, 368);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press R or click for a rematch', CANVAS_WIDTH / 2, 432);
  }
}
