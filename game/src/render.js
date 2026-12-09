// Everything the player sees: the neon table, the HUD, the messages and the screens.
// The canvas is always 1280x720 logical pixels; CSS scales it to the window.
import { FIELD, PALETTE, FONT, PLUNGER, BALLS_PER_GAME } from './config.js';
import { MODE_OVER, MODE_PLAY, MODE_PLUNGER, MODE_TITLE } from './world.js';
import { flipperTip } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function glowCircle(x, y, r, colour, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBackground(world) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0a0618');
    g.addColorStop(0.5, PALETTE.backdrop);
    g.addColorStop(1, '#12082a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Starfield dots.
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 90; i += 1) {
      const x = (i * 173 + 41) % FIELD.width;
      const y = (i * 97 + 13) % 110;
      const tw = 0.25 + 0.25 * Math.sin(world.time * 2 + i);
      ctx.globalAlpha = Math.max(0.05, tw);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawTable(world) {
    const table = world.table;
    // Playfield slab.
    ctx.save();
    ctx.shadowColor = '#5a3cff';
    ctx.shadowBlur = 30;
    ctx.fillStyle = PALETTE.table;
    rr(185, 100, 910, 600, 90);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = PALETTE.tableEdge;
    ctx.lineWidth = 3;
    rr(185, 100, 910, 600, 90);
    ctx.stroke();

    // Chase lights along the top arch.
    const arc = [
      [200, 235], [228, 172], [298, 136], [420, 118], [640, 112],
      [860, 118], [982, 136], [1052, 172], [1080, 235],
    ];
    const chase = ['#ff2e88', '#ffb020', '#39ff88', '#22e6ff', '#b26bff'];
    for (let i = 0; i < arc.length; i += 1) {
      const on = Math.floor(world.time * 4 + i) % chase.length === 0;
      ctx.fillStyle = on ? chase[i % chase.length] : '#2a2450';
      ctx.beginPath();
      ctx.arc(arc[i][0], arc[i][1], 6, 0, Math.PI * 2);
      ctx.fill();
      if (on) glowCircle(arc[i][0], arc[i][1], 6, chase[i % chase.length], 0.5);
    }

    // Ramp band: a glowing arch on the left side of the table.
    ctx.save();
    ctx.strokeStyle = PALETTE.ramp;
    ctx.lineWidth = 16;
    ctx.globalAlpha = 0.85;
    ctx.shadowColor = PALETTE.ramp;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(300, 470);
    ctx.quadraticCurveTo(280, 260, 480, 185);
    ctx.quadraticCurveTo(560, 160, 640, 170);
    ctx.stroke();
    ctx.restore();
    // Ramp entrance ring.
    const ramp = table.ramp;
    ctx.save();
    ctx.strokeStyle = ramp.cooldown > 0 ? '#ffffff' : PALETTE.ramp;
    ctx.lineWidth = 4;
    ctx.shadowColor = PALETTE.ramp;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(ramp.entry.x, ramp.entry.y, ramp.entry.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#e9d5ff';
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('RAMP', ramp.entry.x, ramp.entry.y + 5);

    // Rollover lanes.
    for (const lane of table.lanes) {
      if (lane.lit) glowCircle(lane.x, lane.y, lane.r, PALETTE.lane, 0.8);
      ctx.fillStyle = lane.lit ? PALETTE.laneLit : '#241d4d';
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lane.lit ? PALETTE.laneLit : '#4a3f8f';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = lane.lit ? '#062b16' : '#b9b3e8';
      ctx.font = 'bold 16px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.letter, lane.x, lane.y + 1);
    }

    // Posts.
    for (const post of table.posts) {
      ctx.fillStyle = '#c9d4ff';
      ctx.beginPath();
      ctx.arc(post.x, post.y, post.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5a6bb8';
      ctx.beginPath();
      ctx.arc(post.x, post.y, post.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bumpers.
    for (const bumper of table.bumpers) {
      glowCircle(bumper.x, bumper.y, bumper.r, PALETTE.bumper, bumper.flash > 0 ? 0.9 : 0.35);
      const g = ctx.createRadialGradient(bumper.x - 8, bumper.y - 10, 4, bumper.x, bumper.y, bumper.r);
      g.addColorStop(0, bumper.flash > 0 ? '#ffffff' : '#ffd7e8');
      g.addColorStop(0.55, bumper.flash > 0 ? '#ffb3d1' : PALETTE.bumper);
      g.addColorStop(1, '#8f0f4d');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff8fc0';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffd7e8';
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8f0f4d';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('100', bumper.x, bumper.y + 1);
    }

    // Drop targets.
    for (const target of table.targets) {
      if (target.down) {
        ctx.fillStyle = '#2a1040';
        ctx.fillRect(target.x, target.y + target.h - 6, target.w, 6);
        continue;
      }
      const g = ctx.createLinearGradient(target.x, target.y, target.x, target.y + target.h);
      g.addColorStop(0, '#ff8a70');
      g.addColorStop(1, PALETTE.target);
      ctx.fillStyle = g;
      rr(target.x, target.y, target.w, target.h, 5);
      ctx.fill();
      ctx.strokeStyle = '#ffc4b3';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▼', target.x + target.w / 2, target.y + target.h / 2 + 1);
    }

    // Spinner.
    const spinner = table.spinner;
    glowCircle(spinner.x, spinner.y, spinner.r, PALETTE.spinner, 0.4);
    ctx.save();
    ctx.translate(spinner.x, spinner.y);
    ctx.rotate(spinner.angle);
    ctx.fillStyle = PALETTE.spinner;
    ctx.shadowColor = PALETTE.spinner;
    ctx.shadowBlur = 8;
    rr(-4, -26, 8, 52, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#3a2c00';
    ctx.beginPath();
    ctx.arc(spinner.x, spinner.y, 5, 0, Math.PI * 2);
    ctx.fill();

    // Slingshots.
    for (const sling of table.slings) {
      const g = ctx.createLinearGradient(sling.apex.x, sling.apex.y, sling.apex.x, sling.baseLeft.y);
      g.addColorStop(0, sling.flash > 0 ? '#fff3c4' : '#ffd166');
      g.addColorStop(1, PALETTE.sling);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sling.apex.x, sling.apex.y);
      ctx.lineTo(sling.baseRight.x, sling.baseRight.y);
      ctx.lineTo(sling.baseLeft.x, sling.baseLeft.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#4a3200';
      ctx.font = 'bold 14px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SLING', (sling.baseLeft.x + sling.baseRight.x) / 2, (sling.apex.y + sling.baseLeft.y) / 2 + 8);
    }

    // Walls: glowing neon rails.
    ctx.save();
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.shadowColor = PALETTE.wallGlow;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    for (const wall of table.walls) {
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
    }
    ctx.stroke();
    ctx.restore();

    // Launch lane label + plunger.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(1058, 480);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('LAUNCH LANE', 0, 0);
    ctx.restore();
    // One-way gate flap at the lane mouth.
    ctx.save();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(1002, 280);
    ctx.lineTo(1078, 268);
    ctx.stroke();
    ctx.restore();
    const plunger = table.plunger;
    ctx.fillStyle = '#3a2c6e';
    rr(1024, 648, 32, 40, 6);
    ctx.fill();
    ctx.fillStyle = '#8f7bff';
    const springH = 26 - plunger.power * 18;
    ctx.fillRect(1032, 688 - springH - 4, 16, springH);
    // Power meter beside the lane.
    if (world.mode === MODE_PLUNGER) {
      const mh = 150;
      ctx.fillStyle = '#1a1440';
      rr(1092, 520, 18, mh, 6);
      ctx.fill();
      const fillH = mh * plunger.power;
      const pg = ctx.createLinearGradient(0, 520 + mh, 0, 520);
      pg.addColorStop(0, '#39ff88');
      pg.addColorStop(0.6, '#ffd166');
      pg.addColorStop(1, '#ff2e88');
      ctx.fillStyle = pg;
      rr(1092, 520 + mh - fillH, 18, fillH, 6);
      ctx.fill();
      const inSkill = plunger.power >= 0.72 && plunger.power <= 0.86;
      ctx.strokeStyle = inSkill ? '#ffffff' : '#ffd166';
      ctx.lineWidth = 3;
      ctx.strokeRect(1090, 520 + mh - mh * 0.86 - 2, 22, mh * 0.14 + 4);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 12px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('SKILL', 1114, 520 + mh - mh * 0.79);
      ctx.fillText('SHOT', 1114, 520 + mh - mh * 0.79 + 14);
    }

    // Flippers.
    for (const flipper of table.flippers) {
      const tip = flipperTip(flipper);
      ctx.save();
      ctx.strokeStyle = PALETTE.flipperEdge;
      ctx.lineWidth = flipper.radius * 2;
      ctx.lineCap = 'round';
      ctx.shadowColor = PALETTE.flipper;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(flipper.pivot.x, flipper.pivot.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.flipper;
      ctx.lineWidth = flipper.radius * 2 - 6;
      ctx.beginPath();
      ctx.moveTo(flipper.pivot.x, flipper.pivot.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(flipper.pivot.x, flipper.pivot.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Balls.
    for (const ball of world.balls) {
      glowCircle(ball.x, ball.y, ball.r, '#9adcff', 0.55);
      const g = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, ball.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.6, '#dfe9ff');
      g.addColorStop(1, '#7d92c9');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // (No label in the drain gap: the controls hint sits at the bottom edge.)
  }

  function drawHud(world) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 100);
    ctx.strokeStyle = '#2b1f5e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 100);
    ctx.lineTo(FIELD.width, 100);
    ctx.stroke();

    // Title.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 30px ' + FONT;
    ctx.fillText('COMET LANE', 24, 42);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('PINBALL', 24, 64);

    // COMET lane letters.
    const letters = world.table.lanes.map((l) => l.lit);
    ctx.font = '900 22px ' + FONT;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i += 1) {
      const x = 250 + i * 34;
      ctx.fillStyle = letters[i] ? PALETTE.laneLit : '#2a2450';
      ctx.beginPath();
      ctx.arc(x, 38, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = letters[i] ? PALETTE.laneLit : '#4a3f8f';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = letters[i] ? '#062b16' : '#8b93b8';
      ctx.fillText('COM'[i], x, 46);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 12px ' + FONT;
    ctx.fillText('LIGHT C-O-M FOR MULTIBALL', 300, 82);

    // Score.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('SCORE', 640, 28);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 44px ' + FONT;
    ctx.fillText(String(world.score).padStart(6, '0'), 640, 72);

    // Multiplier badge.
    const mult = world.multiplier;
    ctx.fillStyle = mult > 1 ? '#ff2e88' : '#2a2450';
    rr(800, 22, 92, 46, 10);
    ctx.fill();
    ctx.fillStyle = mult > 1 ? '#ffffff' : '#8b93b8';
    ctx.font = '900 26px ' + FONT;
    ctx.fillText(`x${mult}`, 846, 55);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 11px ' + FONT;
    ctx.fillText('COMBO', 846, 84);

    // Balls remaining.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText('BALLS', 1256, 28);
    for (let i = 0; i < BALLS_PER_GAME; i += 1) {
      const x = 1212 + i * 22;
      const lit = i < world.ballsLeft - (world.mode === MODE_PLAY || world.mode === MODE_PLUNGER ? 1 : 0);
      ctx.fillStyle = lit ? '#ffffff' : '#2a2450';
      ctx.beginPath();
      ctx.arc(x, 52, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, 1256, 84);

    // Ball-save indicator on ball 1.
    if (world.ballNumber === 1 && world.mode !== MODE_OVER && !world.saveUsed) {
      const remain = Math.max(0, 10 - world.ballAge);
      ctx.textAlign = 'left';
      ctx.fillStyle = remain > 0 && world.mode === MODE_PLAY ? '#39ff88' : PALETTE.muted;
      ctx.font = 'bold 13px ' + FONT;
      ctx.fillText(`BALL SAVE ${remain.toFixed(0)}s`, 24, 92);
    }
    if (world.multiball) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff2e88';
      ctx.font = '900 16px ' + FONT;
      ctx.fillText('★ MULTIBALL ★', 420, 92);
    }
  }

  function drawMessage(world) {
    if (world.messageTimer <= 0 || !world.message) return;
    const alpha = Math.min(1, world.messageTimer * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(world.message).width + 48;
    ctx.fillStyle = 'rgba(7,5,18,0.85)';
    rr(640 - w / 2, 330, w, 56, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(world.message, 640, 359);
    ctx.restore();
  }

  function drawControlsHint() {
    ctx.fillStyle = 'rgba(139,147,184,0.9)';
    ctx.font = '13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Z / ← left flipper      / / → right flipper      SPACE hold + release to launch      R restart      P pause', 640, 714);
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(7,5,18,0.72)';
    ctx.fillRect(0, 100, FIELD.width, 620);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '900 84px ' + FONT;
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 30;
    ctx.fillText('COMET LANE', 640, 250);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff2e88';
    ctx.font = '900 44px ' + FONT;
    ctx.fillText('★ PINBALL ★', 640, 310);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px ' + FONT;
    ctx.fillText('Ride the comet. Light C-O-M for multiball. Chase the ramp jackpot.', 640, 360);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '17px ' + FONT;
    ctx.fillText('Bumpers 100 · Lanes 150 · Ramp 500 · Drop targets 150 · Skill shot 1000', 640, 392);
    ctx.fillText('Combos grow your multiplier up to x5 — a drain resets it.', 640, 420);
    const blink = Math.sin(world.time * 4) > 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 26px ' + FONT;
      ctx.fillText('PRESS SPACE OR CLICK TO START', 640, 490);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px ' + FONT;
    ctx.fillText('Z / ← and / / → flippers · hold SPACE to charge the plunger, release to launch', 640, 540);
    ctx.fillText('Land the power in the gold SKILL ZONE for a skill-shot bonus', 640, 566);
    if (world.best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 18px ' + FONT;
      ctx.fillText(`BEST SCORE: ${world.best}`, 640, 612);
    }
  }

  function drawGameOver(world) {
    ctx.fillStyle = 'rgba(7,5,18,0.82)';
    ctx.fillRect(0, 100, FIELD.width, 620);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2e88';
    ctx.font = '900 64px ' + FONT;
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', 640, 210);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 44px ' + FONT;
    ctx.fillText(`SCORE  ${world.lastScore}`, 640, 280);
    if (world.isNewBest) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '900 26px ' + FONT;
      ctx.fillText('★ NEW HIGH SCORE! ★', 640, 326);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 18px ' + FONT;
    ctx.fillText('HIGH SCORES', 640, 380);
    const rows = world.scores.slice(0, 5);
    ctx.font = '18px ' + FONT;
    if (rows.length === 0) {
      ctx.fillText('No scores yet — be the first!', 640, 412);
    } else {
      rows.forEach((row, i) => {
        ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
        ctx.fillText(`${i + 1}.  ${row.score}   ·   ${row.date}`, 640, 412 + i * 28);
      });
    }
    const blink = Math.sin(world.time * 4) > 0;
    if (blink) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px ' + FONT;
      ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', 640, 600);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(7,5,18,0.7)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '900 56px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 360);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('Press P or Space to resume', 640, 400);
  }

  return {
    draw(world, screen) {
      drawBackground(world);
      drawTable(world);
      drawHud(world);
      drawMessage(world);
      if (screen === SCREEN_TITLE || world.mode === MODE_TITLE) drawTitle(world);
      else if (screen === SCREEN_OVER || world.mode === MODE_OVER) drawGameOver(world);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else drawControlsHint();
    },
  };
}
