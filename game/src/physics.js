// The ball and its collisions: a circle against wall segments, round bumpers/posts and
// the two flippers (moving segments). Everything is plain arithmetic on the fixed 1280x720
// playfield; no library, no physics engine.

// Closest point on segment AB to point P.
function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + dx * t, y: ay + dy * t, t };
}

/**
 * Push the ball out of a wall segment and reflect its velocity. Returns true on a hit.
 * `restitution` is how bouncy the wall is; `extra` is added along the normal on a hit
 * (slingshots use it for their kick).
 */
export function collideSegment(ball, seg, restitution, extra) {
  const c = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const nx = ball.x - c.x;
  const ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  if (dist >= ball.r || dist === 0) return false;
  const ux = nx / dist;
  const uy = ny / dist;
  ball.x = c.x + ux * ball.r;
  ball.y = c.y + uy * ball.r;
  const vn = ball.vx * ux + ball.vy * uy;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * ux;
    ball.vy -= (1 + restitution) * vn * uy;
    if (extra) {
      ball.vx += extra * ux;
      ball.vy += extra * uy;
    }
  }
  return true;
}

/**
 * Ball against a fixed circle (bumper, post). On a hit the ball is pushed out, reflected,
 * and given at least `minOut` speed away from the centre, which is what makes pop bumpers
 * pop. Returns true on a hit.
 */
export function collideCircle(ball, cx, cy, cr, restitution, minOut) {
  const nx = ball.x - cx;
  const ny = ball.y - cy;
  const dist = Math.hypot(nx, ny);
  const minDist = ball.r + cr;
  if (dist >= minDist || dist === 0) return false;
  const ux = nx / dist;
  const uy = ny / dist;
  ball.x = cx + ux * minDist;
  ball.y = cy + uy * minDist;
  const vn = ball.vx * ux + ball.vy * uy;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * ux;
    ball.vy -= (1 + restitution) * vn * uy;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (minOut && speed < minOut) {
    ball.vx = ux * minOut;
    ball.vy = uy * minOut;
  }
  return true;
}

/** Tip position and tip velocity of a flipper at its current angle and angular velocity. */
export function flipperTip(flipper) {
  const tipX = flipper.pivot.x + Math.cos(flipper.angle) * flipper.length;
  const tipY = flipper.pivot.y + Math.sin(flipper.angle) * flipper.length;
  // Velocity of a point on a rotating arm: omega x r, perpendicular to the arm.
  const vx = -Math.sin(flipper.angle) * flipper.length * flipper.angularVel;
  const vy = Math.cos(flipper.angle) * flipper.length * flipper.angularVel;
  return { x: tipX, y: tipY, vx, vy };
}

/**
 * Ball against a flipper, treated as a capsule (segment with radius). The flipper's own
 * motion is part of the collision: a rising flipper throws the ball up. Returns true on a hit.
 */
export function collideFlipper(ball, flipper) {
  const tip = flipperTip(flipper);
  const c = closestOnSegment(ball.x, ball.y, flipper.pivot.x, flipper.pivot.y, tip.x, tip.y);
  const nx = ball.x - c.x;
  const ny = ball.y - c.y;
  const dist = Math.hypot(nx, ny);
  const minDist = ball.r + flipper.radius;
  if (dist >= minDist || dist === 0) return false;
  const ux = nx / dist;
  const uy = ny / dist;
  ball.x = c.x + ux * minDist;
  ball.y = c.y + uy * minDist;
  // Velocity of the flipper surface at the contact point (scales with distance from pivot).
  const armT = Math.max(0, Math.min(1, c.t));
  const surfVx = -Math.sin(flipper.angle) * flipper.length * armT * flipper.angularVel;
  const surfVy = Math.cos(flipper.angle) * flipper.length * armT * flipper.angularVel;
  const rvx = ball.vx - surfVx;
  const rvy = ball.vy - surfVy;
  const vn = rvx * ux + rvy * uy;
  if (vn < 0) {
    const restitution = 0.35;
    ball.vx -= (1 + restitution) * vn * ux;
    ball.vy -= (1 + restitution) * vn * uy;
    // A flipper on its way up adds a kick along the surface normal.
    if (Math.abs(flipper.angularVel) > 4) {
      ball.vx += ux * 120;
      ball.vy += uy * 120 - 60;
    }
  }
  return true;
}
