// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the random pattern. ?shot=start|play|mid|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_ALL_TARGETS, EVENT_BUMPER, EVENT_DRAIN, EVENT_FLIPPER, EVENT_JACKPOT,
  EVENT_LANE, EVENT_LAUNCH, EVENT_MULTIBALL, EVENT_OVER, EVENT_RAMP, EVENT_SAVE,
  EVENT_SKILL, EVENT_SLING, EVENT_SPINNER, EVENT_TARGET, MODE_OVER, MODE_PLAY,
  MODE_PLUNGER, MODE_TITLE, createWorld, startGame, step,
} from './world.js';
import { ACTION_CONFIRM, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Exposed for headless play-tests: window.__world is the live game state.
window.__world = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each drain.
  function announce(message) {
    status.textContent = message;
  }

  function playEvents(events) {
    if (events & EVENT_FLIPPER) audio.flipper();
    if (events & EVENT_BUMPER) audio.bumper();
    if (events & EVENT_SLING) audio.sling();
    if (events & EVENT_LANE) audio.lane();
    if (events & EVENT_SPINNER) audio.spinner();
    if (events & EVENT_RAMP) audio.ramp();
    if (events & EVENT_TARGET) audio.target();
    if (events & EVENT_LAUNCH) audio.launch();
    if (events & EVENT_SKILL) audio.skill();
    if (events & EVENT_DRAIN) audio.drain();
    if (events & EVENT_SAVE) audio.save();
    if (events & EVENT_MULTIBALL) audio.multiball();
    if (events & (EVENT_JACKPOT | EVENT_ALL_TARGETS)) audio.jackpot();
    if (events & EVENT_OVER) audio.gameOver();
  }

  function beginGame() {
    audio.unlock();
    input.clearPlunger();
    startGame(world);
    screen = SCREEN_PLAY;
    announce('Playing. Ball 1. Hold Space to charge the plunger, release to launch.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    announce(`Game over. Score ${world.score}. Best ${world.best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) audio.unlock();
    if ((actions & ACTION_CONFIRM) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) beginGame();
    else if ((actions & ACTION_RESTART) && (screen === SCREEN_OVER || screen === SCREEN_PLAY)) beginGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function stepGame() {
    if (screen === SCREEN_TITLE) {
      step(world, STEP, { left: false, right: false, charge: false, release: false }, true);
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    const events = step(world, STEP, input.control(), false);
    playEvents(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DRAIN) announce(`Ball drained. ${world.ballsLeft} ball${world.ballsLeft === 1 ? '' : 's'} left. Score ${world.score}.`);
    else if (events & EVENT_SAVE) announce('Ball saved!');
    else if (events & EVENT_MULTIBALL) announce('Multiball! The ramp is a jackpot!');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepGame();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen);
  }

  // Leaving the tab pauses a running game rather than letting the ball drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  // P pauses; Space on the pause screen resumes (handled by the confirm branch above).
  window.addEventListener('keydown', (event) => {
    if ((event.code === 'KeyP' || event.code === 'Escape') && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if ((event.code === 'KeyP' || event.code === 'Escape') && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  });

  announce('Comet Lane Pinball. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
