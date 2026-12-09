// The screenshot scenes behind ?shot=start|play|mid|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (charge the plunger to the skill zone, then flip when a falling ball reaches a flipper),
// so the frame is what a short game really looks like and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { EVENT_OVER, MODE_OVER, MODE_PLAY, MODE_PLUNGER, startGame, step } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 12;
const MID_SECONDS = 55;
const MID_LIMIT_SECONDS = 110;
const END_LIMIT_SECONDS = 600;
const MID_MIN_SCORE = 4000;

/** The autopilot's per-flipper hold timers, so a flip stays up briefly after it triggers. */
function createPilot() {
  return { leftHold: 0, rightHold: 0 };
}

/**
 * One step of control for the autopilot. It charges the plunger to the skill zone and
 * flips a flipper when a ball is falling toward it. `flip` false makes a passive pilot
 * that never flips, so the ball drains — that is how the end scene reaches game over.
 */
function autopilot(world, dt, pilot, flip) {
  const ctrl = { left: false, right: false, charge: false, release: false };
  if (world.mode === MODE_PLUNGER) {
    ctrl.charge = true;
    if (world.table.plunger.power >= 0.79) {
      ctrl.release = true;
      ctrl.charge = false;
    }
    return ctrl;
  }
  if (world.mode !== MODE_PLAY || !flip) return ctrl;
  for (const ball of world.balls) {
    if (ball.vy > 0 && ball.y > 550 && ball.y < 670) {
      if (ball.x < 640 && ball.x > 380) pilot.leftHold = 0.16;
      if (ball.x >= 640 && ball.x < 900) pilot.rightHold = 0.16;
    }
  }
  if (pilot.leftHold > 0) {
    ctrl.left = true;
    pilot.leftHold -= dt;
  }
  if (pilot.rightHold > 0) {
    ctrl.right = true;
    pilot.rightHold -= dt;
  }
  return ctrl;
}

/**
 * Set `world` to the named scene (start, play, mid or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  startGame(world);
  if (name !== 'play' && name !== 'mid' && name !== 'end') {
    // Title: the table idles behind the title screen.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) step(world, STEP, { left: false, right: false, charge: false, release: false }, true);
    world.mode = 'title';
    return { screen: SCREEN_TITLE, best: world.best };
  }
  const pilot = createPilot();
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      step(world, STEP, autopilot(world, STEP, pilot, true), false);
      if (world.mode === MODE_OVER) break;
    }
    return { screen: world.mode === MODE_OVER ? SCREEN_OVER : SCREEN_PLAY, best: world.best };
  }
  if (name === 'mid') {
    let seconds = 0;
    while (seconds < MID_LIMIT_SECONDS) {
      step(world, STEP, autopilot(world, STEP, pilot, true), false);
      seconds += STEP;
      const lanesLit = world.table.lanes.filter((l) => l.lit).length;
      if (seconds >= MID_SECONDS && world.score >= MID_MIN_SCORE && lanesLit >= 2) break;
      if (world.mode === MODE_OVER) {
        // The pilot lost all three balls early: start a fresh game and keep playing.
        startGame(world);
      }
    }
    return { screen: world.mode === MODE_OVER ? SCREEN_OVER : SCREEN_PLAY, best: world.best };
  }
  // end: a passive pilot never flips, so every ball drains and the game ends.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const events = step(world, STEP, autopilot(world, STEP, pilot, false), false);
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.best };
}
