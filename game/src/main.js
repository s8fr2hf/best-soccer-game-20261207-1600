// Boot, the frame loop and the screens. The human plays the Ember Foxes: WASD or arrows
// to move, Shift to sprint, Space to shoot (hold to charge), X or a mouse click to pass.
// ?shot=start|play|end&seed=N stages a deterministic screenshot scene instead of the
// title screen; without it the game opens on the title screen.

import { PITCH, STEP, VIEW } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { makeRng } from './random.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE, World } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shotName = params.get('shot');

const world = new World(seed);
const renderer = new Renderer(canvas, makeRng(seed * 7919 + 13));
const input = new Input(canvas);
const sounds = new SoundBank();

let screen = SCREEN_TITLE;
let accumulator = 0;
let lastTime = performance.now();
let switchTimer = 0;
let chargeStart = 0;
let charging = false;
let announced = '';

if (shotName) {
  screen = stageShot(shotName, world);
  world.screen = screen;
} else {
  world.screen = SCREEN_TITLE;
}

function resize() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = Math.round(VIEW.width * scale);
  canvas.height = Math.round(VIEW.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  if (text === announced) return;
  announced = text;
  status.textContent = text;
}

/** Read the human's intent for this frame: movement, sprint, shot charge, pass. */
function readControl() {
  const move = input.moveVector();
  const control = {
    x: move.x,
    y: move.y,
    sprint: input.down('ShiftLeft') || input.down('ShiftRight'),
    shoot: false,
    pass: false,
    power: 0.8,
    aimY: PITCH.centerY,
    passX: 0,
    passY: 0,
  };
  // Hold Space to charge a shot; releasing strikes toward the goal.
  if (input.down('Space') && !charging && world.ballNear(world.controlled)) {
    charging = true;
    chargeStart = performance.now();
  }
  if (charging && !input.down('Space')) {
    charging = false;
    const held = Math.min(1, (performance.now() - chargeStart) / 600);
    control.shoot = true;
    control.power = 0.35 + 0.65 * held;
    control.aimY = input.mouseY > 0 ? PITCH.centerY + (input.mouseY * (VIEW.height / canvas.height) - PITCH.centerY) * 0.6 : PITCH.centerY;
  }
  if (input.wasPressed('KeyX')) {
    control.pass = true;
    control.passX = PITCH.right;
    control.passY = PITCH.centerY;
  }
  if (input.clicked) {
    sounds.unlock();
    sounds.resume();
    control.pass = true;
    control.passX = input.clicked.x * (VIEW.width / canvas.width);
    control.passY = input.clicked.y * (VIEW.height / canvas.height);
  }
  return control;
}

function onEvents(events) {
  if (events & EVENT_GOAL_HOME) {
    sounds.cheer(2.2);
    sounds.horn();
    announce(`Goal! Ember Foxes ${world.scoreHome}, Azure Herons ${world.scoreAway}.`);
  } else if (events & EVENT_GOAL_AWAY) {
    sounds.cheer(1.6);
    sounds.whistle(1);
    announce(`Goal for the Herons. Ember Foxes ${world.scoreHome}, Azure Herons ${world.scoreAway}.`);
  }
  if (events & EVENT_FULLTIME) {
    sounds.whistle(3);
    announce(`Full time. Ember Foxes ${world.scoreHome}, Azure Herons ${world.scoreAway}.`);
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;

  // Title and full-time keys.
  if (screen === SCREEN_TITLE && (input.wasPressed('Enter') || input.clicked)) {
    sounds.unlock();
    sounds.resume();
    sounds.whistle(1);
    world.screen = SCREEN_PLAY;
    world.kickoff('home');
    screen = SCREEN_PLAY;
    announce('Kickoff. Ember Foxes against Azure Herons.');
  } else if (screen === SCREEN_FULLTIME && (input.wasPressed('KeyR') || input.clicked)) {
    sounds.unlock();
    sounds.resume();
    world.reset();
    world.screen = SCREEN_PLAY;
    world.kickoff('home');
    screen = SCREEN_PLAY;
    announce('Rematch. Kickoff.');
  }

  if (screen === SCREEN_PLAY) {
    // The gold ring follows the Fox nearest the ball when play is loose.
    switchTimer -= dt;
    if (switchTimer <= 0) {
      world.switchControl();
      switchTimer = 0.4;
    }
    while (accumulator >= STEP) {
      accumulator -= STEP;
      const events = world.step(STEP, readControl(), 0.5);
      onEvents(events);
      if (world.screen === SCREEN_FULLTIME) {
        screen = SCREEN_FULLTIME;
        break;
      }
    }
  } else {
    accumulator = 0;
  }

  renderer.draw(world, now / 1000);
  input.endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
