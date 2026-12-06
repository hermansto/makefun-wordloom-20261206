import { VALUE } from './config.js';
import { WORDBOOK } from './words.js';
import { pick, shuffle } from './random.js';

const WORD_SET = new Set(WORDBOOK);
const COMMON = 'eeeeeeeeaaaaaaaaiiiiiiiioooooooonnnnnnrrrrrrttttttllllssssuuuuddddgggbbccmmppffhhvvwwyykjxqz';
const TRAY_SIZE = 8;

export function wordValue(word) {
  let total = 0;
  for (const letter of word.toUpperCase()) total += VALUE[letter] || 0;
  return total;
}

export function fitsTray(word, tray) {
  const counts = Object.create(null);
  for (const letter of tray) counts[letter] = (counts[letter] || 0) + 1;
  for (const letter of word) {
    if (!counts[letter]) return false;
    counts[letter] -= 1;
  }
  return true;
}

export function answersFor(register) {
  return WORDBOOK.filter((word) => word.length >= 3 && wordValue(word) === register.target && fitsTray(word, register.tray));
}

const MIN_ANSWERS = 3;
const DEAL_ATTEMPTS = 400;

export function makeRegister(round, random) {
  const min = round < 2 ? 3 : round < 4 ? 4 : 5;
  const max = round < 2 ? 4 : round < 4 ? 5 : 6;
  const candidates = WORDBOOK.filter((word) => word.length >= min && word.length <= max);
  // A register with one payable word is a lookup, not a puzzle: keep dealing until the tray can pay
  // at least MIN_ANSWERS different words at that price.
  let register = null;
  for (let attempt = 0; attempt < DEAL_ATTEMPTS && !register; attempt += 1) {
    const answer = pick(random, candidates);
    const target = wordValue(answer);
    const tray = [...answer];
    while (tray.length < TRAY_SIZE) tray.push(pick(random, COMMON));
    shuffle(random, tray);
    const dealt = { target, tray, answerLength: answer.length };
    if (answersFor(dealt).length >= MIN_ANSWERS) register = dealt;
  }
  if (!register) throw new Error(`dealt no register worth ${MIN_ANSWERS} exact-change words`);
  return register;
}

export function judgeWord(raw, register, used) {
  const word = raw.toLowerCase();
  if (!/^[a-z]{3,8}$/.test(word)) return { ok: false, reason: 'USE 3–8 LETTERS' };
  if (!WORD_SET.has(word)) return { ok: false, reason: 'NOT IN THE WORDBOOK' };
  if (used.has(word)) return { ok: false, reason: 'ALREADY ON THE RECEIPT' };
  if (!fitsTray(word, register.tray)) return { ok: false, reason: 'THAT LETTER ISN’T IN THE TRAY' };
  const amount = wordValue(word);
  if (amount !== register.target) return { ok: false, reason: `${amount < register.target ? 'SHORT' : 'OVER'} BY ${Math.abs(register.target - amount)}¢` };
  return { ok: true, word, amount, points: word.length * 10 };
}

export function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeShift(seed = 1) {
  const random = makeRandom(seed);
  return Array.from({ length: 5 }, (_, round) => makeRegister(round, random));
}
