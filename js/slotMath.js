/* ==========================================================================
   slotMath.js — pure game logic for the Game UI Lab slot (no DOM).
   3 reels × 3 rows, 5 fixed lines, a wild that substitutes, and a scatter
   that awards free spins. Symbols are drawn per cell from weighted odds.
   The numbers below were tuned with a 9,000,000-spin simulation to ~96% RTP
   (hit rate ~44%, free spins about 1 in 18 spins).
   ========================================================================== */

export const REELS = 3;
export const ROWS = 3;

// rows used by each line, one entry per reel
export const LINES = [
  [1, 1, 1], // middle
  [0, 0, 0], // top
  [2, 2, 2], // bottom
  [0, 1, 2], // diagonal down
  [2, 1, 0]  // diagonal up
];

// pay = multiplier of the LINE bet (total bet / 5) for three on a line
export const SYMBOLS = {
  wild:    { label: "Wild plane",   weight: 3,  pay: 60 },
  seven:   { label: "Seven",        weight: 5,  pay: 30 },
  gem:     { label: "Diamond",      weight: 8,  pay: 14 },
  balloon: { label: "Balloon",      weight: 12, pay: 8 },
  cloud:   { label: "Cloud",        weight: 16, pay: 4 },
  star:    { label: "Scatter star", weight: 5,  pay: 0 }
};

export const FREE_SPINS = 5;      // awarded for 3+ scatters anywhere (base game only)
export const SCATTER_NEEDED = 3;
export const BET_STEPS = [5, 10, 20, 50, 100];
export const START_BALANCE = 1000;

const NAMES = Object.keys(SYMBOLS);
const TOTAL_WEIGHT = NAMES.reduce((sum, n) => sum + SYMBOLS[n].weight, 0);

export function drawSymbol(rng = Math.random) {
  let r = rng() * TOTAL_WEIGHT;
  for (const n of NAMES) {
    r -= SYMBOLS[n].weight;
    if (r < 0) return n;
  }
  return NAMES[NAMES.length - 1];
}

/** grid[reel][row] */
export function spinGrid(rng = Math.random) {
  return Array.from({ length: REELS }, () => Array.from({ length: ROWS }, () => drawSymbol(rng)));
}

/** Evaluate a finished grid. Returns line wins, scatter count and total win. */
export function evaluate(grid, bet) {
  const lineBet = bet / LINES.length;
  const wins = [];
  LINES.forEach((rows, index) => {
    const syms = rows.map((row, reel) => grid[reel][row]);
    if (syms.includes("star")) return;                  // scatters never pay on lines
    const target = syms.find((s) => s !== "wild") || "wild";
    if (!syms.every((s) => s === target || s === "wild")) return;
    const amount = lineBet * SYMBOLS[target].pay;
    wins.push({ line: index, rows, symbol: target, amount });
  });
  const scatters = grid.flat().filter((s) => s === "star").length;
  const total = wins.reduce((sum, w) => sum + w.amount, 0);
  return { wins, scatters, total };
}

/** Anticipation: the last reel slows down when the first two already hold 2+ scatters. */
export function wantsAnticipation(grid) {
  return grid[0].concat(grid[1]).filter((s) => s === "star").length >= SCATTER_NEEDED - 1;
}
