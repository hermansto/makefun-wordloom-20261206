// The shift's rules, apart from drawing and input: a shift is five registers, each with a price
// and a tray; a word is rung up only when it is real, spellable from the tray and worth the price
// exactly. Every function here takes the state and returns what changed, so the screenshots can
// replay the same rules from a seed without a browser event.
import { ROUNDS, ROUND_SECONDS } from './config.js';
import { answersFor, judgeWord, makeShift, wordValue } from './puzzle.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './render.js';

const HINT_COST = 15;
const MAX_WORD = 8;

export function newState(best = 0) {
  return {
    screen: SCREEN_TITLE,
    best,
    score: 0,
    round: 0,
    registers: [],
    target: 0,
    tray: [],
    trayTotal: 0,
    typed: '',
    typedValue: 0,
    found: [],
    roundWords: [],
    roundPoints: 0,
    receipt: [],
    timeLeft: ROUND_SECONDS,
    message: '',
    messageColor: null,
    hotIndex: -1,
    usedTiles: [],
    hintWord: null,
  };
}

export function openShift(state, seed) {
  state.registers = makeShift(seed);
  state.score = 0;
  state.receipt = [];
  state.round = 0;
  openRegister(state, 0);
  return state;
}

export function openRegister(state, round) {
  const register = state.registers[round];
  state.round = round;
  state.target = register.target;
  state.tray = register.tray.slice();
  state.trayTotal = register.tray.reduce((sum, letter) => sum + wordValue(letter), 0);
  state.typed = '';
  state.typedValue = 0;
  state.found = [];
  state.roundWords = [];
  state.roundPoints = 0;
  state.timeLeft = ROUND_SECONDS;
  state.message = '';
  state.hintWord = null;
  state.screen = SCREEN_PLAY;
  return state;
}

function retally(state) {
  state.typedValue = wordValue(state.typed);
  state.hotIndex = state.typed.length ? state.tray.indexOf(state.typed[state.typed.length - 1]) : -1;
  state.usedTiles = [];
  const counts = Object.create(null);
  for (const letter of state.typed) counts[letter] = (counts[letter] || 0) + 1;
  state.tray.forEach((letter, index) => {
    if (counts[letter]) {
      counts[letter] -= 1;
      state.usedTiles.push(index);
    }
  });
}

export function typeLetter(state, letter) {
  if (state.screen !== SCREEN_PLAY || state.typed.length >= MAX_WORD) return state;
  const available = state.tray.filter((tile) => tile === letter).length;
  const alreadyUsed = [...state.typed].filter((tile) => tile === letter).length;
  if (alreadyUsed >= available) {
    state.message = `${letter.toUpperCase()} ISN’T IN THE TRAY`;
    state.messageColor = null;
    return state;
  }
  state.typed += letter;
  state.message = '';
  retally(state);
  return state;
}

export function rubOut(state) {
  if (state.screen !== SCREEN_PLAY) return state;
  state.typed = state.typed.slice(0, -1);
  state.message = '';
  retally(state);
  return state;
}

export function ringUp(state) {
  if (state.screen !== SCREEN_PLAY) return state;
  const register = state.registers[state.round];
  const verdict = judgeWord(state.typed, register, new Set(state.found));
  if (!verdict.ok) {
    state.message = verdict.reason;
    state.messageColor = null;
    return state;
  }
  const points = verdict.points + (verdict.word.length >= 6 ? 20 : 0);
  state.score += points;
  state.roundPoints += points;
  state.found.push(verdict.word);
  state.roundWords.push(verdict.word);
  state.receipt.push({ word: verdict.word, letters: verdict.word.length, points, amount: verdict.amount });
  state.typed = '';
  retally(state);
  const remaining = answersFor(register).filter((word) => !state.found.includes(word));
  state.message = remaining.length ? `RUNG UP +${points}` : 'REGISTER CLEARED — EVERY EXACT WORD FOUND';
  state.messageColor = 'mint';
  return state;
}

export function hint(state) {
  if (state.screen !== SCREEN_PLAY) return state;
  const register = state.registers[state.round];
  const open = answersFor(register).filter((word) => !state.found.includes(word));
  if (!open.length) {
    state.message = 'NOTHING LEFT IN THIS REGISTER';
    return state;
  }
  const word = open[0];
  state.score = Math.max(0, state.score - HINT_COST);
  state.typed = word[0];
  retally(state);
  state.hintWord = word;
  state.message = `HINT ${word[0].toUpperCase()}${' _'.repeat(word.length - 1)} — ${word.length} LETTERS (−${HINT_COST})`;
  state.messageColor = 'muted';
  return state;
}

export function tick(state, seconds) {
  if (state.screen !== SCREEN_PLAY) return state;
  state.timeLeft -= seconds;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.screen = SCREEN_SUMMARY;
    state.message = '';
  }
  return state;
}

export function advance(state) {
  if (state.screen === SCREEN_TITLE) return openShift(state, (Math.random() * 4294967296) >>> 0);
  if (state.screen === SCREEN_SUMMARY) {
    if (state.round + 1 < ROUNDS) return openRegister(state, state.round + 1);
    state.screen = SCREEN_OVER;
    state.best = Math.max(state.best, state.score);
    return state;
  }
  if (state.screen === SCREEN_OVER) return openShift(state, (Math.random() * 4294967296) >>> 0);
  return state;
}
