// The game itself: state machine, scoring, combos, multiball, ball save, high scores.
// Physics primitives come from physics.js; the table layout from table.js.
import {
  BALL, BALLS_PER_GAME, BALL_SAVE_SECONDS, COMBO_WINDOW, FIELD, GRAVITY,
  MAX_MULTIPLIER, PLUNGER, SCORES, STEP, BEST_KEY, SCORES_KEY, FLIPPER,
} from './config.js';
import { collideCircle, collideFlipper, collideSegment } from './physics.js';
import { createTable, resetTableForBall, LANE_GATE } from './table.js';

export const MODE_TITLE = 'title';
export const MODE_PLUNGER = 'plunger';
export const MODE_PLAY = 'play';
export const MODE_OVER = 'over';

export const EVENT_NONE = 0;
export const EVENT_FLIPPER = 1;
export const EVENT_BUMPER = 2;
export const EVENT_SLING = 4;
export const EVENT_LANE = 8;
export const EVENT_SPINNER = 16;
export const EVENT_RAMP = 32;
export const EVENT_TARGET = 64;
export const EVENT_LAUNCH = 128;
export const EVENT_SKILL = 256;
export const EVENT_DRAIN = 512;
export const EVENT_SAVE = 1024;
export const EVENT_MULTIBALL = 2048;
export const EVENT_JACKPOT = 4096;
export const EVENT_OVER = 8192;
export const EVENT_ALL_TARGETS = 16384;

function newBall(x, y) {
  return { x, y, vx: 0, vy: 0, r: BALL.radius };
}

export function createWorld(random) {
  const world = {
    random,
    table: createTable(),
    mode: MODE_TITLE,
    balls: [],
    ballNumber: 1,
    ballsLeft: BALLS_PER_GAME,
    score: 0,
    best: 0,
    scores: [],
    multiplier: 1,
    combo: 0,
    comboTimer: 0,
    multiball: false,
    ballAge: 0,
    saveUsed: false,
    message: '',
    messageTimer: 0,
    time: 0,
    isNewBest: false,
    lastScore: 0,
  };
  loadScores(world);
  return world;
}

function loadScores(world) {
  try {
    world.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    world.scores = JSON.parse(window.localStorage.getItem(SCORES_KEY) ?? '[]');
    if (!Array.isArray(world.scores)) world.scores = [];
  } catch {
    world.best = 0;
    world.scores = [];
  }
}

function saveScores(world) {
  try {
    window.localStorage.setItem(BEST_KEY, String(world.best));
    window.localStorage.setItem(SCORES_KEY, JSON.stringify(world.scores.slice(0, 5)));
  } catch {
    // Storage can be off: the table then lasts this visit only.
  }
}

export function reset(world) {
  world.table = createTable();
  world.mode = MODE_TITLE;
  world.balls = [];
  world.ballNumber = 1;
  world.ballsLeft = BALLS_PER_GAME;
  world.score = 0;
  world.multiplier = 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.multiball = false;
  world.ballAge = 0;
  world.saveUsed = false;
  world.message = '';
  world.messageTimer = 0;
  world.time = 0;
  world.isNewBest = false;
  world.lastScore = 0;
  loadScores(world);
}

/** Start a fresh game: ball 1 on the plunger. */
export function startGame(world) {
  reset(world);
  world.mode = MODE_PLUNGER;
  world.balls = [newBall(PLUNGER.x, PLUNGER.restY)];
  world.ballAge = 0;
  world.saveUsed = false;
  setMessage(world, 'BALL 1 — HOLD SPACE, RELEASE TO LAUNCH', 2.5);
}

function setMessage(world, text, seconds) {
  world.message = text;
  world.messageTimer = seconds;
}

function addScore(world, base, event) {
  const points = base * world.multiplier;
  world.score += points;
  return event;
}

function bumpCombo(world) {
  world.combo += 1;
  world.comboTimer = COMBO_WINDOW;
  world.multiplier = Math.min(1 + Math.floor(world.combo / 4), MAX_MULTIPLIER);
}

/** Launch the plunger ball. Returns the events that fired. */
export function launch(world, power) {
  if (world.mode !== MODE_PLUNGER || world.balls.length === 0) return EVENT_NONE;
  const ball = world.balls[0];
  const speed = PLUNGER.minSpeed + power * (PLUNGER.maxSpeed - PLUNGER.minSpeed);
  ball.vy = -speed;
  ball.vx = 0;
  world.mode = MODE_PLAY;
  world.ballAge = 0;
  let events = EVENT_LAUNCH;
  if (power >= PLUNGER.skillLow && power <= PLUNGER.skillHigh) {
    world.score += PLUNGER.skillPoints;
    const unlit = world.table.lanes.filter((l) => !l.lit);
    if (unlit.length > 0) unlit[Math.floor(world.random() * unlit.length)].lit = true;
    setMessage(world, `SKILL SHOT! +${PLUNGER.skillPoints}`, 2);
    events |= EVENT_SKILL;
  }
  return events;
}

/** Put the next ball on the plunger (or end the game when the balls run out). */
function nextBall(world) {
  world.multiball = false;
  world.combo = 0;
  world.multiplier = 1;
  world.table.lanes.forEach((l) => { l.lit = false; });
  resetTableForBall(world.table);
  if (world.ballsLeft <= 0) {
    endGame(world);
    return;
  }
  world.ballNumber = BALLS_PER_GAME - world.ballsLeft + 1;
  world.mode = MODE_PLUNGER;
  world.balls = [newBall(PLUNGER.x, PLUNGER.restY)];
  world.ballAge = 0;
  world.saveUsed = false;
  setMessage(world, `BALL ${world.ballNumber}`, 2);
}

function endGame(world) {
  world.mode = MODE_OVER;
  world.lastScore = world.score;
  world.isNewBest = world.score > world.best && world.score > 0;
  if (world.score > world.best) world.best = world.score;
  if (world.score > 0) {
    world.scores.push({ score: world.score, date: new Date().toISOString().slice(0, 10) });
    world.scores.sort((a, b) => b.score - a.score);
    world.scores = world.scores.slice(0, 5);
  }
  saveScores(world);
}

function startMultiball(world) {
  world.table.lanes.forEach((l) => { l.lit = false; });
  world.multiball = true;
  const second = newBall(640, 170);
  second.vx = (world.random() - 0.5) * 300;
  second.vy = 80;
  world.balls.push(second);
  setMessage(world, 'MULTIBALL! RAMP = JACKPOT', 2.5);
}

function drainBall(world, index) {
  world.balls.splice(index, 1);
  if (world.balls.length > 0) {
    if (world.balls.length === 1 && world.multiball) {
      // Multiball is over: the lit lanes reset so the next multiball must be earned again.
      world.multiball = false;
      world.table.lanes.forEach((l) => { l.lit = false; });
    }
    return EVENT_DRAIN;
  }
  // Last ball gone.
  if (world.ballNumber === 1 && world.ballAge < BALL_SAVE_SECONDS && !world.saveUsed) {
    world.saveUsed = true;
    world.mode = MODE_PLUNGER;
    world.balls = [newBall(PLUNGER.x, PLUNGER.restY)];
    world.ballAge = 0;
    setMessage(world, 'BALL SAVED!', 2);
    return EVENT_SAVE;
  }
  world.ballsLeft -= 1;
  const over = world.ballsLeft <= 0;
  if (over) endGame(world);
  else nextBall(world);
  return EVENT_DRAIN | (over ? EVENT_OVER : 0);
}

function updateFlippers(world, dt, ctrl) {
  const [left, right] = world.table.flippers;
  left.held = !!ctrl.left;
  right.held = !!ctrl.right;
  for (const f of world.table.flippers) {
    const target = f.held ? f.active : f.rest;
    const dir = target > f.angle ? 1 : -1;
    const speed = f.held ? FLIPPER.upSpeed : FLIPPER.downSpeed;
    const prev = f.angle;
    let next = f.angle + dir * speed * dt;
    if ((dir > 0 && next >= target) || (dir < 0 && next <= target)) next = target;
    f.angularVel = (next - prev) / dt;
    f.angle = next;
  }
}

function stepBall(world, ball, dt) {
  let events = EVENT_NONE;
  const table = world.table;
  ball.vy += GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  for (let pass = 0; pass < 2; pass += 1) {
    for (const wall of table.walls) collideSegment(ball, wall, BALL.restitution, 0);
    for (const post of table.posts) collideCircle(ball, post.x, post.y, post.r, 0.7, 0);
    for (const flipper of table.flippers) collideFlipper(ball, flipper);
  }

  // One-way lane gate: a ball falling toward the launch lane is bounced left into
  // the playfield; a ball fired up the lane passes through untouched.
  if (ball.vy > 0 && ball.x > LANE_GATE.x1 && ball.x < LANE_GATE.x2
    && ball.y + ball.r > LANE_GATE.y && ball.y < LANE_GATE.y + 24) {
    ball.y = LANE_GATE.y - ball.r;
    ball.vy = -ball.vy * 0.35;
    ball.vx -= 220;
  }

  for (const bumper of table.bumpers) {
    bumper.cooldown = Math.max(0, bumper.cooldown - dt);
    if (bumper.cooldown === 0 && collideCircle(ball, bumper.x, bumper.y, bumper.r, 0.8, 500)) {
      bumper.flash = 0.25;
      bumper.cooldown = 0.12;
      // A small downward nudge so the ball drifts out of the bumper cluster
      // instead of ricocheting between bumpers for free points.
      ball.vy += 80;
      bumpCombo(world);
      events |= addScore(world, SCORES.bumper, EVENT_BUMPER);
    }
  }

  for (const sling of table.slings) {
    const hitA = collideSegment(ball, { x1: sling.apex.x, y1: sling.apex.y, x2: sling.baseLeft.x, y2: sling.baseLeft.y }, 0.4, 380);
    const hitB = collideSegment(ball, { x1: sling.apex.x, y1: sling.apex.y, x2: sling.baseRight.x, y2: sling.baseRight.y }, 0.4, 380);
    if (hitA || hitB) {
      sling.flash = 0.2;
      bumpCombo(world);
      events |= addScore(world, SCORES.sling, EVENT_SLING);
    }
  }

  // Rollover lanes: lighting all three starts multiball.
  for (const lane of table.lanes) {
    lane.cooldown = Math.max(0, lane.cooldown - dt);
    if (!lane.lit && lane.cooldown === 0) {
      const d = Math.hypot(ball.x - lane.x, ball.y - lane.y);
      if (d < lane.r + ball.r) {
        lane.lit = true;
        lane.cooldown = 1;
        bumpCombo(world);
        events |= addScore(world, SCORES.lane, EVENT_LANE);
        if (table.lanes.every((l) => l.lit) && !world.multiball) {
          startMultiball(world);
          events |= EVENT_MULTIBALL;
        }
      }
    }
  }

  // Spinner: each pass spins it and scores.
  const spinner = table.spinner;
  spinner.cooldown = Math.max(0, spinner.cooldown - dt);
  if (spinner.cooldown === 0 && Math.hypot(ball.x - spinner.x, ball.y - spinner.y) < spinner.r + ball.r) {
    spinner.spin = 14;
    spinner.cooldown = 0.45;
    bumpCombo(world);
    events |= addScore(world, SCORES.spinner, EVENT_SPINNER);
  }

  // Ramp: a fast ball through the entrance scores big; a jackpot during multiball.
  const ramp = table.ramp;
  ramp.cooldown = Math.max(0, ramp.cooldown - dt);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ramp.cooldown === 0 && speed > 450 && Math.hypot(ball.x - ramp.entry.x, ball.y - ramp.entry.y) < ramp.entry.r + ball.r) {
    ramp.cooldown = 1;
    bumpCombo(world);
    if (world.multiball) {
      events |= addScore(world, SCORES.multiballJackpot, EVENT_JACKPOT);
      setMessage(world, `JACKPOT! +${SCORES.multiballJackpot * world.multiplier}`, 2);
    } else {
      events |= addScore(world, SCORES.ramp, EVENT_RAMP);
    }
  }

  // Drop targets: knock all three down for a bonus, then they pop back up.
  for (const target of table.targets) {
    target.cooldown = Math.max(0, target.cooldown - dt);
    if (!target.down && target.cooldown === 0
      && ball.x + ball.r > target.x && ball.x - ball.r < target.x + target.w
      && ball.y + ball.r > target.y && ball.y - ball.r < target.y + target.h) {
      target.down = true;
      target.cooldown = 0.5;
      bumpCombo(world);
      events |= addScore(world, SCORES.target, EVENT_TARGET);
      // Push the ball back off the target face so it does not stick.
      ball.vx = Math.abs(ball.vx) + 60;
      ball.vy -= 40;
      if (table.targets.every((t) => t.down)) {
        world.score += SCORES.allTargets * world.multiplier;
        table.targets.forEach((t) => { t.down = false; });
        setMessage(world, `ALL TARGETS DOWN! +${SCORES.allTargets * world.multiplier}`, 2);
        events |= EVENT_ALL_TARGETS;
      }
    }
  }

  return events;
}

/**
 * Advance the world one fixed step. `ctrl` is {left, right, charge, release} for this step;
 * `attract` runs the title-screen idle animation (lights only, no ball).
 */
export function step(world, dt, ctrl, attract) {
  world.time += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  for (const b of world.table.bumpers) b.flash = Math.max(0, b.flash - dt);
  for (const s of world.table.slings) s.flash = Math.max(0, s.flash - dt);
  const spinner = world.table.spinner;
  if (spinner.spin > 0.01) {
    spinner.angle += spinner.spin * dt;
    spinner.spin *= Math.pow(0.12, dt);
  }
  if (attract) return EVENT_NONE;

  let events = EVENT_NONE;
  if (world.mode === MODE_PLUNGER) {
    const plunger = world.table.plunger;
    if (ctrl.charge) {
      plunger.charging = true;
      plunger.power += plunger.dir * dt * 1.4;
      if (plunger.power >= 1) { plunger.power = 1; plunger.dir = -1; }
      if (plunger.power <= 0) { plunger.power = 0; plunger.dir = 1; }
    }
    if (ctrl.release && plunger.charging) {
      plunger.charging = false;
      events |= launch(world, plunger.power);
      plunger.power = 0;
      plunger.dir = 1;
      // Launched: the ball is flying now, so do NOT pin it back to the plunger below.
      updateFlippers(world, dt, ctrl);
      return events;
    }
    // The ball rests on the plunger.
    if (world.balls.length > 0) {
      world.balls[0].x = PLUNGER.x;
      world.balls[0].y = PLUNGER.restY;
      world.balls[0].vx = 0;
      world.balls[0].vy = 0;
    }
    updateFlippers(world, dt, ctrl);
    return events;
  }

  if (world.mode !== MODE_PLAY) return EVENT_NONE;

  world.ballAge += dt;
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.combo = 0;
      world.multiplier = 1;
    }
  }

  const wasLeft = world.table.flippers[0].held;
  const wasRight = world.table.flippers[1].held;
  updateFlippers(world, dt, ctrl);
  if ((!wasLeft && world.table.flippers[0].held) || (!wasRight && world.table.flippers[1].held)) {
    events |= EVENT_FLIPPER;
  }

  for (let i = world.balls.length - 1; i >= 0; i -= 1) {
    const ball = world.balls[i];
    events |= stepBall(world, ball, dt);
    // A ball that rolls back down the launch lane returns to the plunger.
    if (ball.x > 1005 && ball.y > 600 && Math.hypot(ball.vx, ball.vy) < 140 && world.balls.length === 1 && !world.multiball) {
      world.mode = MODE_PLUNGER;
      world.balls = [newBall(PLUNGER.x, PLUNGER.restY)];
      setMessage(world, 'BACK ON THE PLUNGER', 1.5);
      return events;
    }
    if (ball.y - ball.r > FIELD.height + 10) {
      events |= drainBall(world, i);
      if (world.mode !== MODE_PLAY) return events;
    }
  }
  return events;
}

/** Re-export STEP for the shot staging loop. */
export { STEP };
