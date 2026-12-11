// Boot and the one loop: the game is turn-based, so a key press is a turn
// and the screen is painted after every turn. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { PLAYER } from './config.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;

  function announce(message) {
    status.textContent = message;
  }
  function paint() {
    renderer.draw(world.state, screen);
  }
  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce(`Playing. ${PLAYER.hp} HP. ${world.state.quest.title}.`);
    paint();
  }
  function endGame() {
    screen = SCREEN_OVER;
    announce(world.state.outcome === 'win' ? 'Quest complete. You made it home.' : 'Game over.');
    paint();
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      paint();
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      paint();
      return;
    }
    // Keys pressed on the title, pause or game-over screen are not turns:
    // drop them, or a mashed arrow would move the player the moment the
    // game starts or resumes.
    if (screen !== SCREEN_PLAY) { input.takeTurns(); return; }
    const turns = input.takeTurns();
    if (turns.length === 0) return;
    for (const turn of turns) {
      const event = world.step(turn);
      if (event & EVENT_WIN) { endGame(); return; }
      if (event & EVENT_OVER) { endGame(); return; }
      if (event & EVENT_HIT) announce('You are hurt.');
    }
    paint();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      paint();
    }
  });

  announce('When the Mountain Calls. Press Enter to climb.');
  paint();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
