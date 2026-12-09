// The table itself: every wall, bumper, lane, target, ramp and spinner, plus the live
// state of the features that light up (rollover lanes, drop targets, bumper flashes).
// Geometry lives here; the rules that score off it live in world.js.
import { FLIPPER, PLUNGER } from './config.js';

/** The outer playfield outline, as wall segments (clockwise from the bottom-left). */
export function buildWalls() {
  const walls = [];
  const add = (x1, y1, x2, y2) => walls.push({ x1, y1, x2, y2 });
  // Top arch, left to right.
  const arc = [
    [200, 235], [228, 172], [298, 136], [420, 118], [640, 112],
    [860, 118], [982, 136], [1052, 172], [1080, 235],
  ];
  for (let i = 0; i < arc.length - 1; i += 1) add(arc[i][0], arc[i][1], arc[i + 1][0], arc[i + 1][1]);
  // Side walls down to the inlane guides.
  add(200, 235, 200, 560);
  add(1080, 235, 1080, 560);
  // Inlane guides, slanting in toward the flippers.
  add(200, 560, 500, 640);
  add(1000, 560, 780, 640);
  // Launch lane: divider between lane and playfield, and the lane floor. The divider
  // ends well below the top arch so a launched ball exits cleanly into the playfield
  // instead of bouncing off the divider's top corner back down the lane.
  add(1000, 260, 1000, 560);
  add(1000, 690, 1080, 690);
  add(1080, 560, 1080, 690);
  return walls;
}

/** Three pop bumpers in the classic triangle cluster. */
export function buildBumpers() {
  return [
    { x: 480, y: 300, r: 34, flash: 0, cooldown: 0 },
    { x: 640, y: 250, r: 34, flash: 0, cooldown: 0 },
    { x: 800, y: 300, r: 34, flash: 0, cooldown: 0 },
  ];
}

/** Small fixed posts the ball bounces off. */
export function buildPosts() {
  return [
    { x: 350, y: 222, r: 10 },
    { x: 930, y: 222, r: 10 },
  ];
}

/** Slingshots: triangular wedges above each flipper. Each face is a kicking segment. */
export function buildSlings() {
  const left = {
    apex: { x: 470, y: 478 },
    baseLeft: { x: 398, y: 572 },
    baseRight: { x: 562, y: 572 },
    flash: 0,
  };
  const right = {
    apex: { x: 810, y: 478 },
    baseLeft: { x: 718, y: 572 },
    baseRight: { x: 882, y: 572 },
    flash: 0,
  };
  return [left, right];
}

/** Three rollover lanes across the top. Light all three to spell COMET and start multiball. */
export function buildLanes() {
  return [
    { x: 470, y: 168, r: 15, letter: 'C', lit: false, cooldown: 0 },
    { x: 640, y: 158, r: 15, letter: 'O', lit: false, cooldown: 0 },
    { x: 810, y: 168, r: 15, letter: 'M', lit: false, cooldown: 0 },
  ];
}

/** Three drop targets on the left wall. Knock all three down for a big bonus. */
export function buildTargets() {
  return [320, 372, 424].map((y) => ({
    x: 226, y, w: 30, h: 26, down: false, cooldown: 0,
  }));
}

/** The ramp: an arched band on the left. Its entrance sensor is the glowing ring. */
export const RAMP = {
  entry: { x: 335, y: 335, r: 28 },
  cooldown: 0,
};

/**
 * One-way gate at the top of the launch lane: a ball fired up the lane passes
 * straight through, but a ball falling back down the right side is bounced left
 * into the playfield instead of dropping back onto the plunger.
 */
export const LANE_GATE = { y: 280, x1: 1002, x2: 1078 };

/** The spinner sits in a lane on the right; each pass spins it and scores. */
export const SPINNER = {
  x: 930, y: 430, r: 19, angle: 0, spin: 0, cooldown: 0,
};

/** The two flippers, with live angle and angular velocity. */
export function buildFlippers() {
  return [
    {
      side: 'left',
      pivot: { ...FLIPPER.leftPivot },
      length: FLIPPER.length,
      radius: FLIPPER.radius,
      rest: FLIPPER.leftRest,
      active: FLIPPER.leftActive,
      angle: FLIPPER.leftRest,
      angularVel: 0,
      held: false,
    },
    {
      side: 'right',
      pivot: { ...FLIPPER.rightPivot },
      length: FLIPPER.length,
      radius: FLIPPER.radius,
      rest: FLIPPER.rightRest,
      active: FLIPPER.rightActive,
      angle: FLIPPER.rightRest,
      angularVel: 0,
      held: false,
    },
  ];
}

/** A fresh feature state: nothing lit, nothing dropped, plunger ball at rest. */
export function createTable() {
  return {
    walls: buildWalls(),
    bumpers: buildBumpers(),
    posts: buildPosts(),
    slings: buildSlings(),
    lanes: buildLanes(),
    targets: buildTargets(),
    ramp: { ...RAMP, cooldown: 0 },
    spinner: { ...SPINNER },
    flippers: buildFlippers(),
    plunger: { x: PLUNGER.x, restY: PLUNGER.restY, power: 0, charging: false, dir: 1 },
  };
}

/** Reset only the per-ball feature state (lanes reset with the ball; targets reset too). */
export function resetTableForBall(table) {
  table.targets.forEach((t) => { t.down = false; t.cooldown = 0; });
  table.ramp.cooldown = 0;
  table.spinner.cooldown = 0;
  table.lanes.forEach((l) => { l.cooldown = 0; });
}
