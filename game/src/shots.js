// The screenshot scenes behind ?shot=start|play|end. Each one plays the real match
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the ball, shoot in range, pass upfield), so the frame is what a real game looks
// like and the same seed always gives the same frame.

import { MATCH_SECONDS, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 19;
const END_MATCH_SECONDS = 26;
const SAMPLE = STEP;

/** Steer the controlled Fox toward the ball; shoot in range, pass upfield sometimes. */
function autopilotControl(world) {
  const controlled = world.controlled;
  const ball = world.ball;
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const dist = Math.hypot(dx, dy);
  const control = { x: 0, y: 0, sprint: false, shoot: false, pass: false, power: 0.8, aimY: PITCH.centerY };
  if (dist > 12) {
    control.x = dx / dist;
    control.y = dy / dist;
    control.sprint = dist > 160;
  }
  const nearBall = dist < 34;
  const distGoal = Math.hypot(PITCH.right - ball.x, PITCH.centerY - ball.y);
  if (nearBall && distGoal < 260 && controlled.shootTimer <= 0) {
    control.shoot = true;
    control.power = Math.min(1, Math.max(0.5, 1 - distGoal / 520));
    control.aimY = PITCH.centerY + (world.rng() < 0.5 ? -52 : 52);
  } else if (nearBall && world.rng() < 0.02 && controlled.passTimer <= 0) {
    control.pass = true;
    control.passX = PITCH.right;
    control.passY = PITCH.centerY + (world.rng() - 0.5) * 300;
  }
  return control;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, { x: 0, y: 0 }, 0.5);
    world.screen = SCREEN_TITLE;
    return SCREEN_TITLE;
  }
  world.screen = SCREEN_PLAY;
  world.kickoff('home');
  world.screen = SCREEN_PLAY;
  if (name === 'end') {
    // A short match so the sim really reaches full time.
    world.clock = END_MATCH_SECONDS;
  }
  const limit = name === 'end' ? END_MATCH_SECONDS + 8 : PLAY_SECONDS;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    world.step(SAMPLE, autopilotControl(world), 0.9);
    if (world.screen === SCREEN_FULLTIME) break;
    if (world.events & EVENT_FULLTIME) break;
  }
  // The end scene must show the full-time screen; if the sim somehow did not finish,
  // run the clock out with the ball parked.
  if (name === 'end' && world.screen !== SCREEN_FULLTIME) {
    world.clock = 0.05;
    for (let i = 0; i < 120; i += 1) {
      world.step(SAMPLE, autopilotControl(world), 0.9);
      if (world.screen === SCREEN_FULLTIME) break;
    }
  }
  return world.screen;
}

/** The match length the dossier lists, so the shot scenes stay honest about it. */
export { MATCH_SECONDS };
