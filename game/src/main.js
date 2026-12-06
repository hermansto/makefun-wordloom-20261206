// Boot and the frame loop: read the keyboard and mouse, tick the clock in fixed steps, paint.
// ?seed=N deals a fixed shift. ?shot=start|play|end stages a scene from that shift instead of
// running the loop, paints it twice and sets window.__shotReady for the screenshot.
import { ROUND_SECONDS } from './config.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './render.js';
import { advance, hint, newState, openShift, ringUp, rubOut, tick, typeLetter } from './shift.js';
import { answersFor } from './puzzle.js';
import { createInput, ACTION_CONFIRM, ACTION_BACK, ACTION_HINT } from './input.js';
const BEST_KEY = 'wordloom.best';
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Math.random() * 4294967296) >>> 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage off (private windows): the best shift lasts this visit only.
  }
}

let state = newState(readBest());

function say(message) {
  status.textContent = message;
}

// ---- screenshots: the real rules, played forward from a seed, then one frame painted ----

function stageShot(name) {
  openShift(state, seed);
  if (name === 'start') {
    state.screen = SCREEN_TITLE;
    return;
  }
  if (name === 'end') {
    // Two registers paid in full, then a third part-paid: a shift that ends with a real receipt.
    autoPay(0);
    state.screen = SCREEN_SUMMARY;
    advance(state);
    autoPay(1);
    state.screen = SCREEN_SUMMARY;
    advance(state);
    autoPay(2, 0.5);
    state.timeLeft = 0;
    state.screen = SCREEN_SUMMARY;
    return;
  }
  autoPay(0, 0.55);
  // Then leave a word half-typed, part-paid, as a player mid-guess: a real prefix of a real answer.
  const open = answersFor(state.registers[0]).filter((word) => !state.found.includes(word));
  const shown = open.sort((a, b) => b.length - a.length)[0] || open[0];
  if (shown) {
    for (const letter of shown.slice(0, Math.max(1, shown.length - 1))) typeLetter(state, letter);
  }
  state.message = '';
  state.timeLeft = ROUND_SECONDS - 31;
}

/** Ring up a share of a register's answers, as a careful player would, without a browser event. */
function autoPay(round, share = 1) {
  const answers = answersFor(state.registers[round]);
  const take = Math.max(1, Math.round(answers.length * share));
  for (const word of answers.slice(0, take)) {
    state.typed = '';
    for (const letter of word) typeLetter(state, letter);
    ringUp(state);
  }
}

function runShot(name) {
  stageShot(name);
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// ---- the game ----

function runGame() {
  const input = createInput((letter) => {
    typeLetter(state, letter);
    if (state.screen === SCREEN_PLAY) say(`${state.typed.toUpperCase() || '—'} · ${state.typedValue}¢ of ${state.target}¢`);
  });

  // Click: a tray tile adds its letter, anywhere else confirms (starts a screen or rings up).
  canvas.addEventListener('pointerdown', (event) => {
    const index = renderer.tileAt(state, event.clientX, event.clientY);
    if (index >= 0 && state.screen === SCREEN_PLAY) {
      typeLetter(state, state.tray[index]);
      say(`${state.typed.toUpperCase()} · ${state.typedValue}¢ of ${state.target}¢`);
    } else {
      input.press(ACTION_CONFIRM);
    }
  });

  let accumulator = 0;
  let last = performance.now();

  function handle() {
    const actions = input.take();
    if (actions & ACTION_BACK) rubOut(state);
    if (actions & ACTION_HINT) hint(state);
    if (actions & ACTION_CONFIRM) {
      if (state.screen === SCREEN_PLAY) {
        ringUp(state);
        say(state.message);
      } else {
        advance(state);
        if (state.screen === SCREEN_PLAY) say(`Register ${state.round + 1}. Price ${state.target} cents.`);
        else if (state.screen === SCREEN_OVER) saveBest(state.best);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    handle();
    if (state.screen === SCREEN_PLAY) {
      while (accumulator >= 0.25) {
        tick(state, 0.25);
        accumulator -= 0.25;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state);
  }

  say('Wordloom. Press Space to open the first register.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
