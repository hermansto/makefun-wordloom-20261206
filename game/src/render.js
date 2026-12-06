// Drawing only: state in, pixels out. The 1280x720 stage is scaled to fit the window.
// Panels, letter tiles, the register's change gauge and the receipt tape are painted here.
import { W, H, COLORS, FONT, MONO, ROUNDS, ROUND_SECONDS, VALUE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

const TILE = 50;
const TILE_GAP = 8;
const TRAY_X = 76;
const TRAY_Y = 196;
const TRAY_W = 480;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / W, height / H);
    view.x = (width - W * view.scale) / 2;
    view.y = (height - H * view.scale) / 2;
  }

  function font(size, family = FONT, weight = 'normal') {
    ctx.font = `${weight} ${size}px ${family}`;
  }

  function text(value, x, y, size, color, align = 'left', family = FONT, weight = 'normal') {
    font(size, family, weight);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function panel(x, y, w, h, fill = COLORS.panel) {
    ctx.fillStyle = fill;
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,232,203,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function backdrop() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.night;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const glow = ctx.createRadialGradient(W / 2, 120, 40, W / 2, 120, 780);
    glow.addColorStop(0, 'rgba(120,185,209,0.20)');
    glow.addColorStop(1, 'rgba(16,27,39,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  /** One letter tile: cream face, the letter, and its coin value in the corner. */
  function tile(letter, x, y, size = TILE, opts = {}) {
    const lift = opts.lift || 0;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(x + 3, y + 6 + lift, size, size, 12);
    ctx.fill();
    ctx.fillStyle = opts.dim ? '#c9bda1' : COLORS.tile;
    roundRect(x, y + lift, size, size, 12);
    ctx.fill();
    ctx.strokeStyle = opts.hot ? COLORS.gold : 'rgba(38,51,68,0.35)';
    ctx.lineWidth = opts.hot ? 4 : 2;
    ctx.stroke();
    text(letter.toUpperCase(), x + size / 2, y + lift + size * 0.66, Math.round(size * 0.52), COLORS.tileInk, 'center', FONT, 'bold');
    text(String(VALUE[letter.toUpperCase()] || 0), x + size - 9, y + lift + size - 10, Math.round(size * 0.2), '#7c6a4a', 'right', MONO);
  }

  function coin(value) {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    text(`${value}¢`, 0, 5, 15, '#3a2a0f', 'center', MONO, 'bold');
  }

  function header(state) {
    text('WORDLOOM', 48, 58, 34, COLORS.ink, 'left', FONT, 'bold');
    text('exact change, one word at a time', 250, 56, 17, COLORS.muted, 'left');
    text(`REGISTER ${state.round + 1} / ${ROUNDS}`, W - 48, 42, 16, COLORS.muted, 'right', MONO);
    text(`${state.score} pts`, W - 48, 72, 30, COLORS.gold, 'right', MONO, 'bold');
    const barX = 700, barY = 40, barW = 300, barH = 10;
    ctx.fillStyle = 'rgba(245,232,203,0.15)';
    roundRect(barX, barY, barW, barH, 5);
    ctx.fill();
    const left = Math.max(0, state.timeLeft) / ROUND_SECONDS;
    ctx.fillStyle = left < 0.25 ? COLORS.coral : COLORS.mint;
    roundRect(barX, barY, Math.max(4, barW * left), barH, 5);
    ctx.fill();
    text(`${Math.ceil(Math.max(0, state.timeLeft))}s`, barX + barW + 12, barY + 11, 18, COLORS.muted, 'left', MONO);
  }

  let trayLayout = { startX: 0, y: TRAY_Y, tile: TILE, gap: TILE_GAP, n: 0 };

  function trayArea(state) {
    panel(48, 108, 560, 300, COLORS.panel);
    text('THE TRAY', 76, 148, 18, COLORS.muted, 'left', MONO);
    text('Every tile is a coin. Spend them exactly.', 76, 176, 17, COLORS.muted);
    const n = state.tray.length;
    const startX = TRAY_X + (TRAY_W - (n * (TILE + TILE_GAP) - TILE_GAP)) / 2;
    trayLayout = { startX, y: TRAY_Y, tile: TILE, gap: TILE_GAP, n };
    state.tray.forEach((letter, index) => {
      const hot = state.hotIndex === index;
      tile(letter, startX + index * (TILE + TILE_GAP), TRAY_Y, TILE, { hot, lift: hot ? -5 : 0, dim: state.usedTiles.includes(index) });
    });
    text(`tray total ${state.trayTotal}¢`, 76, 316, 18, COLORS.muted, 'left', MONO);
    text('click a tile or type its letter', 588, 316, 17, COLORS.muted, 'right');
    text('longer words pay the most', 588, 344, 17, COLORS.muted, 'right');
  }

  function registerArea(state) {
    panel(636, 108, 596, 300, COLORS.panel);
    text('EXACT CHANGE DUE', 668, 148, 18, COLORS.muted, 'left', MONO);
    text(`paid ${state.found.length}`, 1200, 148, 16, COLORS.muted, 'right', MONO);
    text(`${state.target}¢`, 668, 240, 84, COLORS.gold, 'left', MONO, 'bold');
    // the word being typed, and what it is worth against the price
    const word = state.typed ? state.typed.toUpperCase().split('').join(' ') : 'TYPE A WORD';
    const clear = state.typedValue === state.target;
    text(word, 900, 214, state.typed ? 40 : 26, state.typed ? (clear ? COLORS.mint : COLORS.ink) : 'rgba(245,232,203,0.30)', 'left', MONO, 'bold');
    text(`${state.typedValue}¢`, 900, 244, 26, clear ? COLORS.mint : COLORS.muted, 'left', MONO);
    text(`of ${state.target}¢`, 1000, 244, 26, COLORS.muted, 'left', MONO);
    // the gauge: typed amount against the price
    const gx = 668, gy = 274, gw = 520;
    ctx.fillStyle = 'rgba(245,232,203,0.14)';
    roundRect(gx, gy, gw, 14, 7);
    ctx.fill();
    const ratio = Math.min(1, state.typedValue / Math.max(1, state.target));
    ctx.fillStyle = clear ? COLORS.mint : state.typedValue > state.target ? COLORS.coral : COLORS.blue;
    roundRect(gx, gy, Math.max(6, gw * ratio), 14, 7);
    ctx.fill();
    text(state.message || 'exact words only — no change given', gx, gy + 46, 18, state.message ? COLORS.coral : COLORS.muted, 'left', MONO, 'bold');
  }

  function receiptArea(state) {
    panel(48, 428, 1184, 244, '#f3e5c4');
    text('RECEIPT', 76, 466, 20, COLORS.tileInk, 'left', MONO, 'bold');
    text('word', 76, 496, 14, '#8b7a58', 'left', MONO);
    text('letters', 320, 496, 14, '#8b7a58', 'left', MONO);
    text('paid', 1130, 496, 14, '#8b7a58', 'right', MONO);
    ctx.strokeStyle = 'rgba(38,51,68,0.2)';
    ctx.beginPath();
    ctx.moveTo(76, 506);
    ctx.lineTo(1204, 506);
    ctx.stroke();
    const rows = state.receipt.slice(-5);
    if (!rows.length) {
      text('Nothing rung up yet — spell a word that makes the target exactly.', 76, 552, 20, '#8b7a58');
    }
    rows.forEach((row, index) => {
      const y = 546 + index * 30;
      text(row.word.toUpperCase(), 76, y, 24, COLORS.tileInk, 'left', MONO, 'bold');
      text(`${row.letters} letters`, 320, y, 20, '#6b5c40', 'left', MONO);
      text(`${row.amount}¢ exact`, 640, y, 20, '#6b5c40', 'left', MONO);
      text(`+${row.points}`, 1130, y, 24, '#2f6b52', 'right', MONO, 'bold');
    });
    text(`SHIFT TOTAL ${state.score} pts`, 1204, 452, 18, COLORS.tileInk, 'right', MONO, 'bold');
  }

  function footer() {
    text('TYPE letters  ·  BACKSPACE rub out  ·  ENTER ring it up  ·  H hint (−15)', W / 2, 704, 16, COLORS.muted, 'center', MONO);
  }

  function drawTitle(state) {
    backdrop();
    text('WORDLOOM', W / 2, 120, 92, COLORS.ink, 'center', FONT, 'bold');
    text('a word game of exact change', W / 2, 158, 26, COLORS.gold, 'center');
    panel(120, 190, 1040, 420);
    const lines = [
      ['HOW TO PLAY', 20, COLORS.mint, MONO],
      ['Each register shows a price. Your tray holds eight letter tiles, and every tile is a coin:', 20, COLORS.ink, FONT],
      ['A E I O U N R S T L = 1¢    D G = 2¢    B C M P = 3¢    K = 5¢', 20, COLORS.ink, FONT],
      ['F H V W Y = 4¢    J X = 8¢    Q Z = 10¢', 20, COLORS.ink, FONT],
      ['Spell a real word whose tiles add up to the price — exactly. No change given.', 20, COLORS.ink, FONT],
      ['Many words can pay the same price; the tray decides which ones you can afford.', 20, COLORS.ink, FONT],
      ['Points = 10 a letter, +20 for six letters or more. Five registers, 75 seconds each.', 20, COLORS.ink, FONT],
    ];
    lines.forEach(([line, size, color, face], index) => {
      text(line, 164, index === 0 ? 226 : 258 + (index - 1) * 30, size, color, 'left', face, index === 0 ? 'bold' : 'normal');
    });
    // a paid example and a near miss side by side: the near miss teaches "no change" fastest
    text('PAYS', 164, 466, 15, COLORS.mint, 'left', MONO);
    ['c', 'a', 't'].forEach((letter, index) => tile(letter, 232 + index * 54, 438, 44));
    text('= 5¢', 404, 468, 26, COLORS.gold, 'left', MONO, 'bold');
    text('3 + 1 + 1', 470, 468, 18, COLORS.muted, 'left', MONO);
    text('NO CHANGE', 700, 466, 15, COLORS.coral, 'left', MONO);
    ['c', 'a', 'r'].forEach((letter, index) => tile(letter, 820 + index * 54, 438, 44));
    text('= 6¢', 992, 468, 26, COLORS.muted, 'left', MONO, 'bold');
    text('too much', 1054, 468, 18, COLORS.coral, 'left', MONO);
    text('TYPE letters · BACKSPACE rub out · ENTER ring it up · H hint (−15)', W / 2, 512, 17, COLORS.muted, 'center', MONO);
    text('PRESS SPACE OR CLICK TO OPEN THE FIRST REGISTER', W / 2, 556, 20, COLORS.gold, 'center', MONO, 'bold');
    text(`best shift ${state.best} pts`, W / 2, 588, 16, COLORS.muted, 'center', MONO);
  }

  function drawPlay(state) {
    backdrop();
    header(state);
    trayArea(state);
    registerArea(state);
    receiptArea(state);
    footer();
  }

  function drawSummary(state) {
    backdrop();
    header(state);
    panel(280, 160, 720, 400);
    text(`REGISTER ${state.round + 1} CLOSED`, W / 2, 230, 34, COLORS.ink, 'center', MONO, 'bold');
    text(state.roundWords.length ? `You rang up ${state.roundWords.length} exact ${state.roundWords.length === 1 ? 'word' : 'words'}.` : 'The register closed with nothing rung up.', W / 2, 286, 24, COLORS.muted, 'center');
    text(`+${state.roundPoints} pts`, W / 2, 360, 64, COLORS.gold, 'center', MONO, 'bold');
    text(`shift total ${state.score} pts`, W / 2, 404, 22, COLORS.muted, 'center', MONO);
    text(state.round + 1 < ROUNDS ? 'PRESS SPACE FOR THE NEXT REGISTER' : 'PRESS SPACE TO COUNT THE SHIFT', W / 2, 500, 20, COLORS.mint, 'center', MONO, 'bold');
  }

  function drawOver(state) {
    backdrop();
    panel(240, 110, 800, 500);
    text('SHIFT CLOSED', W / 2, 190, 46, COLORS.ink, 'center', MONO, 'bold');
    text(`${state.score} pts`, W / 2, 282, 88, COLORS.gold, 'center', MONO, 'bold');
    text(`best shift ${state.best} pts`, W / 2, 324, 22, COLORS.muted, 'center', MONO);
    const words = state.receipt.map((row) => row.word.toUpperCase());
    const line = words.length ? words.join(' · ') : 'no words rung up';
    text('words you paid with', W / 2, 392, 16, COLORS.muted, 'center', MONO);
    text(line.slice(0, 70), W / 2, 424, 22, COLORS.ink, 'center', MONO);
    if (line.length > 70) text(line.slice(70, 140), W / 2, 454, 22, COLORS.ink, 'center', MONO);
    text('PRESS SPACE OR CLICK TO OPEN A NEW SHIFT', W / 2, 552, 20, COLORS.mint, 'center', MONO, 'bold');
  }

  function toStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = canvas.width / Math.max(1, rect.width);
    const x = (clientX - rect.left) * ratio;
    const y = (clientY - rect.top) * ratio;
    return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
  }

  /** Which tray tile, if any, a stage point falls on. */
  function tileAt(state, point) {
    const { startX, y, tile, gap } = trayLayout;
    if (point.y < y - 8 || point.y > y + tile + 8) return -1;
    for (let index = 0; index < state.tray.length; index += 1) {
      const left = startX + index * (tile + gap);
      if (point.x >= left && point.x <= left + tile) return index;
    }
    return -1;
  }

  function draw(state) {
    resizeIfNeeded();
    if (state.screen === SCREEN_TITLE) drawTitle(state);
    else if (state.screen === SCREEN_PLAY) drawPlay(state);
    else if (state.screen === SCREEN_SUMMARY) drawSummary(state);
    else drawOver(state);
  }

  let lastWidth = 0;
  let lastHeight = 0;
  function resizeIfNeeded() {
    if (window.innerWidth !== lastWidth || window.innerHeight !== lastHeight) {
      lastWidth = window.innerWidth;
      lastHeight = window.innerHeight;
      resize();
    }
  }

  resize();
  lastWidth = window.innerWidth;
  lastHeight = window.innerHeight;
  return { draw, tileAt: (state, clientX, clientY) => tileAt(state, toStage(clientX, clientY)) };
}
