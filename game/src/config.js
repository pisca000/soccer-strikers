// config.js — every number that tunes Strikers' Meadow lives here, so the
// rest of the game reads plain names instead of magic constants.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch: a green rectangle with room around it for the crowd stands.
export const PITCH = { x: 90, y: 118, w: 1100, h: 500 };
export const PITCH_CENTER_X = PITCH.x + PITCH.w / 2;
export const PITCH_CENTER_Y = PITCH.y + PITCH.h / 2;

// Goals sit on the left and right edges of the pitch.
export const GOAL_MOUTH = 150; // height of the opening, in pixels
export const GOAL_DEPTH = 26; // how far the net sticks out past the line
export const CROSSBAR_HEIGHT = 34; // ball z above this sails over the bar

export const MATCH_SECONDS = 180; // a 3-minute match
export const WINNING_GOALS = 3; // first to 3 also ends the match
export const GOAL_CELEBRATION_SECONDS = 3.0;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;

export const WALK_SPEED = 215;
export const SPRINT_SPEED = 305;
export const SPRINT_DRAIN = 32; // stamina per second while sprinting
export const STAMINA_REGEN = 14; // stamina per second while not sprinting
export const STAMINA_SPRINT_FLOOR = 12; // below this, sprint does nothing
export const LOW_STAMINA_SPEED = 0.82; // slow factor when stamina is under 25

export const DRIBBLE_OFFSET = 20; // ball sits this far ahead of its carrier
export const PICKUP_RADIUS = 22; // loose ball within this is collected
export const TACKLE_RADIUS = 24;
export const TACKLE_COOLDOWN = 0.8;
export const STEAL_CHANCE = 0.55;

export const PASS_SPEED = 430;
export const SHOT_SPEED = 780;
export const SHOT_RISE = 200; // upward z velocity of a shot: it rises, then dips under the bar
export const KEEPER_SAVE_RADIUS = 30;

export const BALL_GROUND_FRICTION = 1.15; // exponential damping per second
export const BALL_AIR_FRICTION = 0.25;
export const BALL_GRAVITY = 620; // z acceleration pulling the ball down
export const BALL_BOUNCE = 0.45; // z velocity kept after a bounce

// The two clubs. Home attacks to the right, away attacks to the left.
export const HOME = {
  name: 'Ember Foxes',
  short: 'FOX',
  kit: '#e8491d',
  kitTrim: '#ffd23f',
  shorts: '#7a1f0a',
  skin: ['#f2c79b', '#c98d5f', '#8a5a33', '#f2c79b', '#c98d5f', '#8a5a33'],
  attackDirection: 1,
};

export const AWAY = {
  name: 'Azure Herons',
  short: 'HER',
  kit: '#1d6fe8',
  kitTrim: '#ffffff',
  shorts: '#0a2a5e',
  skin: ['#f2c79b', '#c98d5f', '#8a5a33', '#f2c79b', '#c98d5f', '#8a5a33'],
  attackDirection: -1,
};

// Formation spots, as fractions of the pitch from the team's own goal line.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.24 },
  { role: 'DF', x: 0.24, y: 0.76 },
  { role: 'MF', x: 0.46, y: 0.3 },
  { role: 'MF', x: 0.46, y: 0.7 },
  { role: 'FW', x: 0.64, y: 0.5 },
];

export const PLAYER_NUMBERS = [1, 4, 5, 7, 8, 10];
