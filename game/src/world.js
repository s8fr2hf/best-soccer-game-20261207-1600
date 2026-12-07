// The match itself: players, the ball, the clock, goals and kickoffs, plus the AI that
// plays both teams. The home team is the player's team; the away team is always AI.
// Everything here runs on the fixed step, so a seeded run is fully reproducible.

import { BALL, FORMATION, MATCH_SECONDS, PITCH, PLAYER, STAMINA, TEAM_AWAY, TEAM_HOME, WIN_GOALS } from './config.js';
import { approach, clamp, length, makeRng, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_FULLTIME = 'fulltime';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_FULLTIME = 4;

const GOAL_BANNER_SECONDS = 2.2;
const KICKOFF_PAUSE = 0.9;

function makePlayer(team, formation, number) {
  return {
    team,
    number,
    role: formation.role,
    homeX: 0,
    homeY: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: STAMINA.max,
    tired: false,
    shootTimer: 0,
    passTimer: 0,
    decideTimer: 0,
    controlled: false,
  };
}

/** Place a team on its side of the pitch; `attackRight` flips the formation. */
function placeTeam(team, attackRight) {
  const players = FORMATION.map((slot, i) => makePlayer(team, slot, i + 1));
  for (const player of players) {
    const slot = FORMATION[player.number - 1];
    const fx = attackRight ? slot.x : 1 - slot.x;
    player.homeX = PITCH.left + fx * PITCH.width;
    player.homeY = PITCH.top + slot.y * PITCH.height;
    player.x = player.homeX;
    player.y = player.homeY;
  }
  return players;
}

export class World {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.home = placeTeam(TEAM_HOME, true);
    this.away = placeTeam(TEAM_AWAY, false);
    this.ball = { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: null };
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.clock = MATCH_SECONDS;
    this.screen = SCREEN_TITLE;
    this.banner = '';
    this.bannerTimer = 0;
    this.kickoffTimer = 0;
    this.crowd = 0.35;
    this.crowdTarget = 0.35;
    this.controlled = this.home[4];
    this.controlled.controlled = true;
    this.shotCharge = 0;
    this.charging = false;
    this.events = EVENT_NONE;
    this.goalScorer = '';
    this.lastGoalTeam = null;
    this.shotsOnTarget = { home: 0, away: 0 };
    this.passes = { home: 0, away: 0 };
    this.kickoffSide = 'home';
    this.time = 0;
  }

  allPlayers() {
    return [...this.home, ...this.away];
  }

  goalX(team) {
    // The goal a team attacks: home attacks the right-hand goal.
    return team.id === 'home' ? PITCH.right : PITCH.left;
  }

  ownGoalX(team) {
    return team.id === 'home' ? PITCH.left : PITCH.right;
  }

  /** The outfield player of `team` nearest the ball. */
  nearestToBall(team, outfieldOnly = true) {
    let best = null;
    let bestDist = Infinity;
    for (const player of team === 'home' ? this.home : this.away) {
      if (outfieldOnly && player.role === 'GK') continue;
      const d = length(player.x - this.ball.x, player.y - this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  /** Switch the controlled player to the home outfielder nearest the ball. */
  switchControl() {
    const next = this.nearestToBall('home');
    if (next && next !== this.controlled) {
      this.controlled.controlled = false;
      this.controlled = next;
      this.controlled.controlled = true;
    }
  }

  /** Put everyone back for a kickoff; `team` takes the ball at the centre spot. */
  kickoff(team) {
    this.kickoffSide = team;
    const place = (players, attackRight) => {
      for (const player of players) {
        const slot = FORMATION[player.number - 1];
        const fx = attackRight ? slot.x : 1 - slot.x;
        player.x = PITCH.left + fx * PITCH.width;
        player.y = PITCH.top + slot.y * PITCH.height;
        player.vx = 0;
        player.vy = 0;
      }
    };
    place(this.home, true);
    place(this.away, false);
    // The kickoff taker stands beside the ball.
    const taker = team === 'home' ? this.home[4] : this.away[4];
    taker.x = PITCH.centerX + (team === 'home' ? -22 : 22);
    taker.y = PITCH.centerY;
    this.ball.x = PITCH.centerX;
    this.ball.y = PITCH.centerY;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.ball.lastTouch = null;
    this.kickoffTimer = KICKOFF_PAUSE;
    this.switchControl();
  }

  /** A goal for `team`: score, banner, crowd, and a kickoff for the other side. */
  goal(team, scorer) {
    if (team === 'home') this.scoreHome += 1;
    else this.scoreAway += 1;
    this.goalScorer = scorer;
    this.lastGoalTeam = team;
    this.banner = team === 'home' ? 'GOAL! EMBER FOXES SCORE!' : 'GOAL! AZURE HERONS SCORE!';
    this.bannerTimer = GOAL_BANNER_SECONDS;
    this.crowdTarget = 1;
    this.events |= team === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
    if (this.scoreHome >= WIN_GOALS || this.scoreAway >= WIN_GOALS) {
      this.endMatch();
      return;
    }
    this.kickoff(team === 'home' ? 'away' : 'home');
  }

  endMatch() {
    this.screen = SCREEN_FULLTIME;
    this.banner = '';
    this.bannerTimer = 0;
    this.events |= EVENT_FULLTIME;
    this.crowdTarget = this.scoreHome === this.scoreAway ? 0.4 : 0.85;
  }

  /** Kick the ball from `player` toward (`tx`, `ty`) with `power` (0..1). */
  shoot(player, tx, ty, power) {
    const dx = tx - this.ball.x;
    const dy = ty - this.ball.y;
    const dist = Math.max(1, length(dx, dy));
    const speed = 460 + 580 * power;
    this.ball.vx = (dx / dist) * speed;
    this.ball.vy = (dy / dist) * speed;
    this.ball.vz = 40 + 140 * power;
    // A driven shot cannot be trapped for a beat: it flies too fast to nudge.
    this.ball.shotTimer = 0.22;
    this.ball.lastTouch = player;
    player.shootTimer = PLAYER.shootCooldown;
    const targetX = player.team.id === 'home' ? PITCH.right : PITCH.left;
    if (Math.abs(tx - targetX) < 4) this.shotsOnTarget[player.team.id] += 1;
  }

  /** Pass the ball from `player` toward the teammate best aligned with (`dx`, `dy`). */
  pass(player, dx, dy) {
    const team = player.team.id === 'home' ? this.home : this.away;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of team) {
      if (mate === player) continue;
      const mx = mate.x - player.x;
      const my = mate.y - player.y;
      const dist = length(mx, my);
      if (dist < 30) continue;
      const align = (mx * dx + my * dy) / (dist * Math.max(1, length(dx, dy)));
      const score = align * 2 - dist / 500;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return;
    const dist = length(best.x - this.ball.x, best.y - this.ball.y);
    const speed = clamp(300 + dist * 0.9, 320, 720);
    this.ball.vx = ((best.x - this.ball.x) / dist) * speed;
    this.ball.vy = ((best.y - this.ball.y) / dist) * speed;
    this.ball.vz = 0;
    this.ball.lastTouch = player;
    player.passTimer = PLAYER.passCooldown;
    this.passes[player.team.id] += 1;
  }

  /** Steer `player` toward (`tx`, `ty`) at up to `speed`, with stamina for sprinting.
   *  `speedScale` lets a carrier dribble a little slower than a free runner. */
  movePlayer(player, tx, ty, dt, sprint, speedScale = 1) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = length(dx, dy);
    let speed = PLAYER.walkSpeed * speedScale;
    if (sprint && player.stamina > 0 && dist > 8) {
      speed = PLAYER.sprintSpeed * speedScale;
      player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
    } else {
      player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
    }
    if (player.stamina < STAMINA.tiredBelow) player.tired = true;
    if (player.stamina > 60) player.tired = false;
    if (player.tired) speed *= 0.8;
    if (dist < 4) {
      player.vx = approach(player.vx, 0, PLAYER.accel * dt);
      player.vy = approach(player.vy, 0, PLAYER.accel * dt);
    } else {
      player.vx = approach(player.vx, (dx / dist) * speed, PLAYER.accel * dt);
      player.vy = approach(player.vy, (dy / dist) * speed, PLAYER.accel * dt);
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, PITCH.left - 26, PITCH.right + 26);
    player.y = clamp(player.y, PITCH.top - 20, PITCH.bottom + 20);
  }

  /** Where an outfield player should stand when the ball is elsewhere: formation anchor shifted toward the ball. */
  anchor(player) {
    const attackRight = player.team.id === 'home';
    const slot = FORMATION[player.number - 1];
    const fx = attackRight ? slot.x : 1 - slot.x;
    const ax = PITCH.left + fx * PITCH.width;
    const ay = PITCH.top + slot.y * PITCH.height;
    const pull = player.role === 'FW' ? 0.42 : player.role === 'MF' ? 0.3 : 0.18;
    return {
      x: ax + (this.ball.x - ax) * pull,
      y: ay + (this.ball.y - ay) * pull,
    };
  }

  /** The AI for one player: chase, press, support, or guard the goal. */
  aiPlayer(player, dt, aggression) {
    const ball = this.ball;
    const myTeam = player.team.id === 'home' ? this.home : this.away;
    const foeTeam = player.team.id === 'home' ? this.away : this.home;
    const goalX = this.goalX(player.team);
    const ownX = this.ownGoalX(player.team);
    const distBall = length(player.x - ball.x, player.y - ball.y);
    const nearestMine = this.nearestToBall(player.team.id);
    const nearestFoe = this.nearestToBall(player.team.id === 'home' ? 'away' : 'home');
    const mySideHasBall = ball.lastTouch && ball.lastTouch.team.id === player.team.id;

    if (player.role === 'GK') {
      // Track the ball along the goal line; rush out when a loose ball rolls close.
      const guardX = ownX + (player.team.id === 'home' ? 26 : -26);
      const guardY = clamp(ball.y, PITCH.centerY - PITCH.goalHalf + 10, PITCH.centerY + PITCH.goalHalf - 10);
      // Rush out only on a loose ball rolling close and toward this goal.
      const towardGoal = player.team.id === 'home' ? ball.vx < -80 : ball.vx > 80;
      const ballClose = distBall < 100 && towardGoal;
      if (ballClose) this.movePlayer(player, ball.x, ball.y, dt, true);
      else this.movePlayer(player, guardX, guardY, dt, false);
      if (distBall < PLAYER.radius + BALL.radius + 6 && player.shootTimer <= 0 && length(ball.vx, ball.vy) < 550) {
        // Smother it: clear upfield. A rocket is too fast to hold.
        const tx = PITCH.centerX + (player.team.id === 'home' ? 180 : -180);
        this.shoot(player, tx, PITCH.centerY + range(this.rng, -120, 120), 0.45);
      }
      return;
    }

    if (mySideHasBall && nearestMine === player) {
      // The carrier dribbles upfield; every half second it decides: shoot in range,
      // slip a pass, or keep carrying. Deciding rarely keeps shots dangerous.
      player.decideTimer -= dt;
      const distGoal = length(goalX - ball.x, PITCH.centerY - ball.y);
      if (player.decideTimer <= 0) {
        player.decideTimer = 0.45;
        if (distGoal < 260 && player.shootTimer <= 0 && this.rng() < 0.6) {
          const aimY = PITCH.centerY + range(this.rng, -PITCH.goalHalf + 14, PITCH.goalHalf - 14);
          this.shoot(player, goalX, aimY, clamp(1 - distGoal / 520, 0.5, 1));
        } else if (player.passTimer <= 0 && this.rng() < 0.3) {
          this.pass(player, goalX - ball.x, PITCH.centerY - ball.y);
        }
      }
      this.movePlayer(player, goalX, PITCH.centerY + (ball.y - PITCH.centerY) * 0.4, dt, distGoal > 380, 0.88);
      return;
    }

    if (!mySideHasBall && nearestMine === player) {
      // Press the ball carrier.
      this.movePlayer(player, ball.x, ball.y, dt, true);
      return;
    }

    if (mySideHasBall) {
      // Support: push up into space ahead of the ball.
      const anchor = this.anchor(player);
      const upfield = player.team.id === 'home' ? 90 : -90;
      this.movePlayer(player, anchor.x + upfield * 0.5, anchor.y, dt, false);
      return;
    }

    // Out of possession and not the presser: hold shape, shading toward the ball.
    const anchor = this.anchor(player);
    const nearestFoeDist = nearestFoe ? length(nearestFoe.x - ball.x, nearestFoe.y - ball.y) : 999;
    if (nearestFoeDist < 60 && distBall < 200) this.movePlayer(player, ball.x, ball.y, dt, false);
    else this.movePlayer(player, anchor.x, anchor.y, dt, false);
  }

  /** One fixed step of the match. `control` steers the home controlled player. */
  step(dt, control, aggression = 0.5) {
    this.time += dt;
    this.events = EVENT_NONE;
    if (this.screen !== SCREEN_PLAY) return this.events;
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = '';
    }
    this.crowd += (this.crowdTarget - this.crowd) * dt * 0.6;
    if (this.crowdTarget > 0.6) this.crowdTarget = Math.max(0.35, this.crowdTarget - dt * 0.25);

    if (this.kickoffTimer > 0) {
      this.kickoffTimer -= dt;
    } else {
      this.clock -= dt;
      if (this.clock <= 0) {
        this.clock = 0;
        this.endMatch();
        return this.events;
      }
    }

    // The human's player.
    const controlled = this.controlled;
    if (control) {
      if (control.x !== 0 || control.y !== 0) {
        // Dribbling costs speed: sprinting with the ball is slower than chasing.
        const dribbling = this.ballNear(controlled);
        const speed = (control.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (dribbling && control.sprint ? 0.88 : 1);
        controlled.vx = approach(controlled.vx, control.x * speed, PLAYER.accel * dt);
        controlled.vy = approach(controlled.vy, control.y * speed, PLAYER.accel * dt);
        if (control.sprint && controlled.stamina > 0) controlled.stamina = Math.max(0, controlled.stamina - STAMINA.sprintDrain * dt);
        else controlled.stamina = Math.min(STAMINA.max, controlled.stamina + STAMINA.regen * dt);
        controlled.tired = controlled.stamina < STAMINA.tiredBelow ? true : controlled.stamina > 60 ? false : controlled.tired;
      } else {
        controlled.vx = approach(controlled.vx, 0, PLAYER.accel * dt);
        controlled.vy = approach(controlled.vy, 0, PLAYER.accel * dt);
        controlled.stamina = Math.min(STAMINA.max, controlled.stamina + STAMINA.regen * dt);
      }
      controlled.x = clamp(controlled.x + controlled.vx * dt, PITCH.left - 26, PITCH.right + 26);
      controlled.y = clamp(controlled.y + controlled.vy * dt, PITCH.top - 20, PITCH.bottom + 20);
      if (control.shoot && controlled.shootTimer <= 0 && this.ballNear(controlled)) {
        const aimY = control.aimY ?? PITCH.centerY + range(this.rng, -50, 50);
        this.shoot(controlled, PITCH.right, aimY, control.power ?? 0.8);
      }
      if (control.pass && controlled.passTimer <= 0 && this.ballNear(controlled)) {
        const dx = control.passX - this.ball.x;
        const dy = control.passY - this.ball.y;
        if (length(dx, dy) > 10) this.pass(controlled, dx, dy);
      }
    }

    // Everyone else thinks for themselves.
    for (const player of this.allPlayers()) {
      if (player === controlled) continue;
      player.shootTimer = Math.max(0, player.shootTimer - dt);
      player.passTimer = Math.max(0, player.passTimer - dt);
      this.aiPlayer(player, dt, aggression);
    }
    controlled.shootTimer = Math.max(0, controlled.shootTimer - dt);
    controlled.passTimer = Math.max(0, controlled.passTimer - dt);

    this.stepBall(dt);
    return this.events;
  }

  ballNear(player) {
    return length(player.x - this.ball.x, player.y - this.ball.y) < PLAYER.radius + BALL.radius + 14;
  }

  /** Ball physics: friction, dribbling, walls, posts, and the goal mouths. */
  stepBall(dt) {
    const ball = this.ball;
    ball.shotTimer = Math.max(0, (ball.shotTimer ?? 0) - dt);
    // Dribbling: a player running into the ball nudges it along — unless the ball
    // is a fresh driven shot, which is too fast to trap.
    if (ball.shotTimer <= 0) {
      for (const player of this.allPlayers()) {
        const dx = ball.x - player.x;
        const dy = ball.y - player.y;
        const dist = length(dx, dy);
        if (dist < PLAYER.radius + BALL.radius + 2 && dist > 0.01) {
          const push = length(player.vx, player.vy);
          if (push > 40) {
            ball.vx = player.vx * PLAYER.dribblePush + (dx / dist) * 40;
            ball.vy = player.vy * PLAYER.dribblePush + (dy / dist) * 40;
            ball.lastTouch = player;
          } else if (length(ball.vx, ball.vy) < 60) {
            ball.vx = (dx / dist) * 30;
            ball.vy = (dy / dist) * 30;
          }
        }
      }
    }

    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // The ball can rise on a shot and fall back.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= 900 * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }

    // Goal mouths: crossing the line between the posts is a goal.
    const inMouth = Math.abs(ball.y - PITCH.centerY) < PITCH.goalHalf - BALL.radius;
    if (ball.x < PITCH.left - BALL.radius && inMouth && ball.z < 26) {
      this.goal('away', this.goalScorerName(ball.lastTouch));
      return;
    }
    if (ball.x > PITCH.right + BALL.radius && inMouth && ball.z < 26) {
      this.goal('home', this.goalScorerName(ball.lastTouch));
      return;
    }

    // Posts: the ball bounces off the four post points.
    for (const px of [PITCH.left, PITCH.right]) {
      for (const py of [PITCH.centerY - PITCH.goalHalf, PITCH.centerY + PITCH.goalHalf]) {
        const dx = ball.x - px;
        const dy = ball.y - py;
        const dist = length(dx, dy);
        const min = BALL.radius + PITCH.postRadius;
        if (dist < min && dist > 0.01 && ball.z < 24) {
          const nx = dx / dist;
          const ny = dy / dist;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= BALL.bounce;
            ball.vy *= BALL.bounce;
          }
          ball.x = px + nx * min;
          ball.y = py + ny * min;
        }
      }
    }

    // Walls: bounce everywhere except through an open goal mouth.
    if (ball.y < PITCH.top + BALL.radius) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * BALL.bounce;
    }
    if (ball.y > PITCH.bottom - BALL.radius) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * BALL.bounce;
    }
    const leftOpen = inMouth && ball.x < PITCH.left;
    const rightOpen = inMouth && ball.x > PITCH.right;
    if (ball.x < PITCH.left + BALL.radius && !leftOpen) {
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * BALL.bounce;
    }
    if (ball.x > PITCH.right - BALL.radius && !rightOpen) {
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * BALL.bounce;
    }
    // Behind the goal line, inside the net's depth, the ball stops dead.
    if (ball.x < PITCH.left - PITCH.goalDepth) ball.x = PITCH.left - PITCH.goalDepth;
    if (ball.x > PITCH.right + PITCH.goalDepth) ball.x = PITCH.right + PITCH.goalDepth;
    const speed = length(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) {
      ball.vx *= BALL.maxSpeed / speed;
      ball.vy *= BALL.maxSpeed / speed;
    }
  }

  goalScorerName(player) {
    if (!player) return 'a loose ball';
    return `#${player.number} ${player.team.name}`;
  }

  /** The clock as "M:SS". */
  clockText() {
    const total = Math.max(0, Math.ceil(this.clock));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  /** "FOX 2 - 1 HER" for the scoreboard. */
  scoreText() {
    return `${this.scoreHome} - ${this.scoreAway}`;
  }
}
