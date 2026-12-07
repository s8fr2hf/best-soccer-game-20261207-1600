// Everything the eye sees: the stadium and its crowd, the marked pitch, the players and
// the ball, the scoreboard and clock, and the title, goal and full-time overlays. All art
// is drawn in canvas code; there are no image files.

import { FONT, PALETTE, PITCH, TEAM_AWAY, TEAM_HOME, VIEW } from './config.js';
import { SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const CROWD_COLOURS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c', '#a78bfa'];

/** The crowd dots, fixed once per page load so the stands do not shimmer. */
function makeCrowd(rng) {
  const dots = [];
  const band = (x0, y0, x1, y1, n) => {
    for (let i = 0; i < n; i += 1) {
      dots.push({
        x: x0 + rng() * (x1 - x0),
        y: y0 + rng() * (y1 - y0),
        colour: CROWD_COLOURS[Math.floor(rng() * CROWD_COLOURS.length)],
        phase: rng() * Math.PI * 2,
        size: 2.2 + rng() * 2.2,
      });
    }
  };
  band(16, 14, 1264, 88, 520);
  band(16, 664, 1264, 706, 520);
  band(16, 104, 78, 648, 130);
  band(1202, 104, 1264, 648, 130);
  return dots;
}

export class Renderer {
  constructor(canvas, rng) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = makeCrowd(rng);
  }

  draw(world, time) {
    const ctx = this.ctx;
    ctx.save();
    // The canvas backing store is the logical pitch scaled to the window; map logical
    // coordinates onto it so every draw call below works in 1280x720 space.
    const scale = this.canvas.width / VIEW.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    this.drawStadium(ctx, world, time);
    this.drawPitch(ctx);
    this.drawPlayers(ctx, world, time);
    this.drawBall(ctx, world, time);
    this.drawScoreboard(ctx, world);
    if (world.screen === SCREEN_TITLE) this.drawTitle(ctx, world);
    if (world.screen === SCREEN_FULLTIME) this.drawFulltime(ctx, world);
    if (world.banner) this.drawBanner(ctx, world);
    ctx.restore();
  }

  drawStadium(ctx, world, time) {
    ctx.fillStyle = PALETTE.page;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Stands.
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(8, 6, 1264, 88);
    ctx.fillRect(8, 660, 1264, 54);
    ctx.fillRect(8, 94, 76, 566);
    ctx.fillRect(1196, 94, 76, 566);
    ctx.strokeStyle = PALETTE.standEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 6, 1264, 88);
    ctx.strokeRect(8, 660, 1264, 54);
    ctx.strokeRect(8, 94, 76, 566);
    ctx.strokeRect(1196, 94, 76, 566);
    // The crowd: dots that bob when the excitement rises.
    const bounce = world.crowd * 5;
    for (const dot of this.crowd) {
      const lift = Math.abs(Math.sin(time * 6 + dot.phase)) * bounce * world.crowd;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - lift, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Floodlight glow in the corners.
    ctx.fillStyle = 'rgba(250, 204, 21, 0.10)';
    ctx.beginPath();
    ctx.arc(40, 40, 90, 0, Math.PI * 2);
    ctx.arc(1240, 40, 90, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPitch(ctx) {
    // Mowing stripes.
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + (i * PITCH.width) / stripes, PITCH.top, PITCH.width / stripes + 1, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [-1, 1]) {
      const x = side < 0 ? PITCH.left : PITCH.right;
      const dir = -side;
      ctx.strokeRect(Math.min(x, x + dir * 168), PITCH.centerY - 168, 168, 336);
      ctx.strokeRect(Math.min(x, x + dir * 64), PITCH.centerY - 96, 64, 192);
      ctx.beginPath();
      ctx.arc(x + dir * 116, PITCH.centerY, 68, side < 0 ? -0.9 : Math.PI - 0.9, side < 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(x + dir * 116, PITCH.centerY, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [PITCH.top, PITCH.bottom]) {
        ctx.beginPath();
        ctx.arc(x, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Goals: white posts and a net behind the line.
    for (const side of [-1, 1]) {
      const x = side < 0 ? PITCH.left : PITCH.right;
      const nx = x + side * PITCH.goalDepth;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.fillRect(Math.min(x, nx), PITCH.centerY - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let gy = PITCH.centerY - PITCH.goalHalf; gy <= PITCH.centerY + PITCH.goalHalf; gy += 14) {
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(nx, gy);
        ctx.stroke();
      }
      for (let gx = 0; gx <= PITCH.goalDepth; gx += 10) {
        ctx.beginPath();
        ctx.moveTo(x + side * gx, PITCH.centerY - PITCH.goalHalf);
        ctx.lineTo(x + side * gx, PITCH.centerY + PITCH.goalHalf);
        ctx.stroke();
      }
      // Posts and crossbar caps.
      ctx.fillStyle = PALETTE.post;
      for (const py of [PITCH.centerY - PITCH.goalHalf, PITCH.centerY + PITCH.goalHalf]) {
        ctx.beginPath();
        ctx.arc(x, py, PITCH.postRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPlayers(ctx, world, time) {
    for (const player of world.allPlayers()) {
      const team = player.team;
      const bob = Math.sin(time * 9 + player.number * 1.7) * (Math.hypot(player.vx, player.vy) > 30 ? 1.5 : 0.4);
      // Shadow.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 13, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled-player ring.
      if (player.controlled) {
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y + bob * 0.3, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Body: jersey circle with trim ring and number.
      ctx.fillStyle = team.jersey;
      ctx.beginPath();
      ctx.arc(player.x, player.y + bob * 0.3, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + bob * 0.3 + 0.5);
      // Facing tick: the direction the player is running.
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 40) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(player.x + (player.vx / speed) * 15, player.y + (player.vy / speed) * 15);
        ctx.lineTo(player.x + (player.vx / speed) * 22, player.y + (player.vy / speed) * 22);
        ctx.stroke();
      }
      // Stamina bar under the controlled player.
      if (player.controlled) {
        const w = 44;
        const frac = player.stamina / 100;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(player.x - w / 2, player.y + 26, w, 6);
        ctx.fillStyle = player.tired ? '#f87171' : '#4ade80';
        ctx.fillRect(player.x - w / 2 + 1, player.y + 27, (w - 2) * frac, 4);
      }
    }
  }

  drawBall(ctx, world, time) {
    const ball = world.ball;
    const lift = ball.z;
    const scale = 1 + lift / 260;
    // Shadow stays on the grass and shrinks as the ball rises.
    const shadowR = 10 * (1 - Math.min(0.5, lift / 160));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Motion trail.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 260) {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - lift - (ball.vy / speed) * 26);
      ctx.lineTo(ball.x, ball.y - lift);
      ctx.stroke();
    }
    const by = ball.y - lift;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, 9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Pentagon dots, rotating with the roll.
    const roll = time * (speed / 60) + ball.x / 40;
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 5; i += 1) {
      const a = roll + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 5.2 * scale, by + Math.sin(a) * 5.2 * scale, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(ball.x, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  drawScoreboard(ctx, world) {
    const cx = VIEW.width / 2;
    const w = 640;
    const h = 66;
    const x = cx - w / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, 10, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 10, w, h, 10);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home side, left.
    ctx.fillStyle = TEAM_HOME.jersey;
    ctx.fillRect(x + 12, 22, 14, 14);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('FOX', x + 34, 30);
    ctx.font = '20px ' + FONT;
    ctx.fillText('Ember Foxes', x + 84, 30);
    // Score, centre.
    ctx.font = 'bold 30px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(world.scoreText(), cx, 30);
    // Away side, right.
    ctx.font = '20px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText('Azure Herons', x + w - 100, 30);
    ctx.font = 'bold 20px ' + FONT;
    ctx.fillText('HER', x + w - 48, 30);
    ctx.fillStyle = TEAM_AWAY.jersey;
    ctx.fillRect(x + w - 26, 22, 14, 14);
    // Clock, centred on the second line.
    ctx.fillStyle = world.screen === SCREEN_FULLTIME ? PALETTE.gold : PALETTE.text;
    ctx.font = 'bold 19px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(world.screen === SCREEN_FULLTIME ? 'FULL TIME' : world.clockText(), cx, 58);
    ctx.textAlign = 'left';
    ctx.font = '13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('2:00 match · first to 3 ends it', 14, 34);
  }

  drawBanner(ctx, world) {
    const cx = VIEW.width / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
    roundRect(ctx, cx - 330, 250, 660, 74, 12);
    ctx.fill();
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 3;
    roundRect(ctx, cx - 330, 250, 660, 74, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(world.banner, cx, 288);
    ctx.restore();
  }

  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(4, 12, 7, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('MAKE.FUN PRESENTS', cx, 128);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 84px ' + FONT;
    ctx.fillText('SUNSET STRIKERS', cx, 196);
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillStyle = '#fdba74';
    ctx.fillText('Ember Foxes  vs  Azure Herons', cx, 248);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px ' + FONT;
    ctx.fillText('Five-a-side under the lights · two minutes on the clock · first to three wins', cx, 292);
    ctx.font = 'bold 22px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('Press ENTER or click to kick off', cx, 348);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '19px ' + FONT;
    ctx.fillText('Move: WASD or arrow keys · Sprint: Shift (watch stamina)', cx, 408);
    ctx.fillText('Shoot: hold SPACE, release to strike · Pass: X or click toward a teammate', cx, 438);
    ctx.fillText('The gold ring marks your player — it switches to the Fox nearest the ball.', cx, 468);
    ctx.font = '16px ' + FONT;
    ctx.fillText('A complete match: kickoff, goals, celebrations, full time, and a rematch.', cx, 516);
  }

  drawFulltime(ctx, world) {
    ctx.fillStyle = 'rgba(4, 12, 7, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const cx = VIEW.width / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillText('FULL TIME', cx, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 72px ' + FONT;
    ctx.fillText(world.scoreText(), cx, 224);
    const result =
      world.scoreHome > world.scoreAway
        ? 'Ember Foxes win the sunset derby!'
        : world.scoreAway > world.scoreHome
          ? 'Azure Herons take the sunset derby!'
          : 'Dead level — a draw under the lights.';
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillStyle = world.scoreHome === world.scoreAway ? PALETTE.text : PALETTE.gold;
    ctx.fillText(result, cx, 292);
    ctx.font = '20px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Shots on target  FOX ${world.shotsOnTarget.home} · HER ${world.shotsOnTarget.away}`, cx, 344);
    ctx.fillText(`Passes completed  FOX ${world.passes.home} · HER ${world.passes.away}`, cx, 376);
    if (world.goalScorer) ctx.fillText(`Last goal: ${world.goalScorer}`, cx, 408);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 24px ' + FONT;
    ctx.fillText('Press R or click for a rematch', cx, 462);
  }
}

/** A rounded rectangle path (no Path2D.roundRect dependency). */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
