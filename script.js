// =============================================================
// Tetris - Step 3: Foundation (tetromino definitions + grid/state model)
// This file lays the groundwork only. Game loop, rendering, mechanics,
// and input handling are implemented in later steps (Steps 4-6).
// =============================================================

// ---- Board constants ----
const COLS = 10;
const ROWS = 20;
// Board canvas is 300x600, so each block is 30px square.
const BLOCK = 30;

// ---- DOM elements ----
const boardCanvas = document.getElementById('board');
const boardCtx = boardCanvas.getContext('2d');

const nextCanvas = document.getElementById('next');
const nextCtx = nextCanvas.getContext('2d');

const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');

const startBtn = document.getElementById('startBtn');
const pauseBtn = document.getElementById('pauseBtn');

// ---- Tetromino definitions ----
// Each piece has a spawn-rotation matrix (2D array) and a color.
// In the matrix, 1 marks a filled cell; 0 is empty.
// Color palette: I=cyan, O=yellow, T=purple, S=green, Z=red, J=blue, L=orange.
const TETROMINOES = {
  I: {
    color: '#00f0f0', // cyan
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  O: {
    color: '#f0f000', // yellow
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  T: {
    color: '#a000f0', // purple
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  S: {
    color: '#00f000', // green
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
  },
  Z: {
    color: '#f00000', // red
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
  },
  J: {
    color: '#0000f0', // blue
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  L: {
    color: '#f0a000', // orange
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
};

const PIECE_TYPES = Object.keys(TETROMINOES);

// ---- Board grid ----
// 2D array of ROWS x COLS. 0 = empty cell; non-zero = a settled block's color.
let grid = createGrid();

// ---- Game state ----
let current = null; // active piece: { type, matrix, color, x, y }
let next = null;    // upcoming piece: { type, matrix, color, x, y }

let score = 0;
let level = 1;
let lines = 0;

let running = false;
let paused = false;
let gameOver = false;

// ---- Helper functions ----

// Returns an empty ROWS x COLS grid filled with 0.
function createGrid() {
  const newGrid = [];
  for (let r = 0; r < ROWS; r++) {
    newGrid.push(new Array(COLS).fill(0));
  }
  return newGrid;
}

// Deep-copies a matrix so each piece instance owns its own rotation state.
function cloneMatrix(matrix) {
  return matrix.map((row) => row.slice());
}

// Creates and returns a random piece with its own matrix + color.
// Spawns horizontally centered near the top of the board.
function randomPiece() {
  const type = PIECE_TYPES[Math.floor(Math.random() * PIECE_TYPES.length)];
  const def = TETROMINOES[type];
  const matrix = cloneMatrix(def.matrix);
  return {
    type,
    matrix,
    color: def.color,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
  };
}

// Clears the grid, resets stats, and spawns the first + next pieces.
function resetGame() {
  grid = createGrid();
  score = 0;
  level = 1;
  lines = 0;
  running = false;
  paused = false;
  gameOver = false;

  current = randomPiece();
  next = randomPiece();

  // Reflect reset stats in the UI (updateStats is hoisted; defined in Step 5).
  updateStats();
}

// ---- Rendering (Step 4) ----

// Draws a single crisp block at grid coordinates (x, y) using the given color.
// Adds a darker border and a soft top-left highlight so blocks read as 3D-ish
// neon tiles matching the mockup. `size` is the pixel size of one block.
function drawCell(ctx, x, y, color, size) {
  const px = x * size;
  const py = y * size;
  const inset = Math.max(1, Math.floor(size * 0.06));

  // Solid fill.
  ctx.fillStyle = color;
  ctx.fillRect(px + inset, py + inset, size - inset * 2, size - inset * 2);

  // Subtle top/left highlight for a beveled look.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(px + inset, py + inset, size - inset * 2, Math.max(1, Math.floor(size * 0.14)));
  ctx.fillRect(px + inset, py + inset, Math.max(1, Math.floor(size * 0.14)), size - inset * 2);

  // Darker border outline to separate adjacent blocks.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + inset + 0.5, py + inset + 0.5, size - inset * 2 - 1, size - inset * 2 - 1);
}

// Paints a faint grid background so the empty board has visible cells.
function drawGridBackground(ctx) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK + 0.5, 0);
    ctx.lineTo(c * BLOCK + 0.5, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 0; r <= ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK + 0.5);
    ctx.lineTo(COLS * BLOCK, r * BLOCK + 0.5);
    ctx.stroke();
  }
}

// Renders the settled grid + the active piece onto the board canvas.
function draw() {
  // Clear the board.
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);

  // Subtle grid background.
  drawGridBackground(boardCtx);

  // Paint every settled (non-zero) cell using its stored color.
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = grid[r][c];
      if (cell) {
        drawCell(boardCtx, c, r, cell, BLOCK);
      }
    }
  }

  // Paint the active piece at its current position.
  if (current) {
    const m = current.matrix;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (m[r][c]) {
          drawCell(boardCtx, current.x + c, current.y + r, current.color, BLOCK);
        }
      }
    }
  }

  // Game-over overlay: a translucent dark layer with a message, drawn on top
  // of the board so no HTML changes are needed.
  if (gameOver) {
    drawGameOverOverlay();
  }
}

// Renders the "GAME OVER" message over a translucent dark layer on the board.
function drawGameOverOverlay() {
  const w = boardCanvas.width;
  const h = boardCanvas.height;

  boardCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  boardCtx.fillRect(0, 0, w, h);

  boardCtx.textAlign = 'center';
  boardCtx.textBaseline = 'middle';

  boardCtx.fillStyle = '#ff3b6b';
  boardCtx.font = 'bold 26px sans-serif';
  boardCtx.fillText('GAME OVER', w / 2, h / 2 - 12);

  boardCtx.fillStyle = '#ffffff';
  boardCtx.font = '14px sans-serif';
  boardCtx.fillText('Press START', w / 2, h / 2 + 18);

  // Reset alignment defaults so other canvas drawing is unaffected.
  boardCtx.textAlign = 'start';
  boardCtx.textBaseline = 'alphabetic';
}

// Renders the next-piece preview, centered and scaled to fit the 120x120 canvas.
function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!next) return;

  const m = next.matrix;

  // Find the tight bounding box of filled cells so we can center nicely
  // (the spawn matrices include padding rows/cols).
  let minR = m.length, maxR = -1, minC = m[0].length, maxC = -1;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (m[r][c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  if (maxR < 0) return; // empty (shouldn't happen)

  const pieceCols = maxC - minC + 1;
  const pieceRows = maxR - minR + 1;

  // Scale a block so the piece comfortably fits with padding.
  const padding = 12;
  const maxBlockW = (nextCanvas.width - padding * 2) / pieceCols;
  const maxBlockH = (nextCanvas.height - padding * 2) / pieceRows;
  const size = Math.floor(Math.min(maxBlockW, maxBlockH));

  // Center the piece within the canvas.
  const offsetX = (nextCanvas.width - pieceCols * size) / 2;
  const offsetY = (nextCanvas.height - pieceRows * size) / 2;

  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      if (m[r][c]) {
        const gx = offsetX / size + (c - minC);
        const gy = offsetY / size + (r - minR);
        drawCell(nextCtx, gx, gy, next.color, size);
      }
    }
  }
}

// ---- Game loop (Step 4) ----

// Gravity timing: starts ~1000ms, shrinks ~80ms per level, floored at 100ms.
function getDropInterval() {
  return Math.max(100, 1000 - (level - 1) * 80);
}

let lastTime = 0;
let dropAccumulator = 0;

// requestAnimationFrame-based loop. Advances pieces only while running and
// not paused/over. Always redraws so the canvas reflects the current state.
function gameLoop(time = 0) {
  const delta = time - lastTime;
  lastTime = time;

  if (running && !paused && !gameOver) {
    dropAccumulator += delta;
    if (dropAccumulator >= getDropInterval()) {
      dropAccumulator = 0;
      // Real gravity: drop() (defined below) moves the piece down or locks it.
      if (typeof drop === 'function') {
        drop();
      }
    }
  }

  draw();
  drawNext();

  requestAnimationFrame(gameLoop);
}

// ---- Mechanics (Step 5) ----

// Writes the current score/level/lines into their DOM spans.
function updateStats() {
  scoreEl.textContent = String(score);
  levelEl.textContent = String(level);
  linesEl.textContent = String(lines);
}

// Returns true if placing `matrix` at board position (x, y) would overlap a
// filled grid cell or fall outside the left/right/bottom bounds. Cells above
// the top of the board (negative row indices) are allowed so pieces can spawn
// and rotate near the ceiling.
function collides(matrix, x, y) {
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (!matrix[r][c]) continue;

      const gx = x + c;
      const gy = y + r;

      // Out of bounds on the sides or the bottom.
      if (gx < 0 || gx >= COLS || gy >= ROWS) {
        return true;
      }

      // Above the top is allowed (no collision possible there yet).
      if (gy < 0) continue;

      // Overlaps an already-settled block.
      if (grid[gy][gx]) {
        return true;
      }
    }
  }
  return false;
}

// Moves the current piece horizontally: dir = -1 (left) or +1 (right).
function move(dir) {
  if (!current) return;
  if (!collides(current.matrix, current.x + dir, current.y)) {
    current.x += dir;
  }
}

// Moves the current piece down one row; locks it in place if it can't move.
function drop() {
  if (!current) return;
  if (!collides(current.matrix, current.x, current.y + 1)) {
    current.y += 1;
  } else {
    lockPiece();
  }
}

// Soft drop is a single manual downward step (same behavior as gravity).
function softDrop() {
  drop();
}

// Drops the piece straight down until it would collide, then locks it.
function hardDrop() {
  if (!current) return;
  while (!collides(current.matrix, current.x, current.y + 1)) {
    current.y += 1;
  }
  lockPiece();
}

// Rotates a matrix 90 degrees clockwise, returning a new matrix.
function rotateMatrixCW(matrix) {
  const rows = matrix.length;
  const cols = matrix[0].length;
  const rotated = [];
  for (let c = 0; c < cols; c++) {
    const newRow = new Array(rows);
    for (let r = 0; r < rows; r++) {
      newRow[r] = matrix[rows - 1 - r][c];
    }
    rotated.push(newRow);
  }
  return rotated;
}

// Rotates the current piece clockwise, attempting basic wall kicks if the
// rotated shape collides. Cancels the rotation if no offset works.
function rotate() {
  if (!current) return;

  const rotated = rotateMatrixCW(current.matrix);
  const kicks = [0, -1, 1, -2, 2];

  for (let i = 0; i < kicks.length; i++) {
    const kick = kicks[i];
    if (!collides(rotated, current.x + kick, current.y)) {
      current.matrix = rotated;
      current.x += kick;
      return;
    }
  }
  // No valid position found; leave the piece unrotated.
}

// Merges the current piece into the grid, clears completed lines, then spawns
// the next piece. Triggers game over if the new piece spawns into a collision.
function lockPiece() {
  if (!current) return;

  const m = current.matrix;
  for (let r = 0; r < m.length; r++) {
    for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const gx = current.x + c;
      const gy = current.y + r;
      if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
        grid[gy][gx] = current.color;
      }
    }
  }

  clearLines();

  // Advance to the next piece and queue a fresh one.
  current = next;
  next = randomPiece();
  current.x = Math.floor((COLS - current.matrix[0].length) / 2);
  current.y = 0;

  // If the freshly spawned piece already collides, the board is full.
  if (collides(current.matrix, current.x, current.y)) {
    gameOver = true;
    running = false;
    if (typeof showGameOver === 'function') {
      showGameOver();
    }
  }
}

// Detects full rows, removes them, and updates score/lines/level.
function clearLines() {
  let cleared = 0;

  for (let r = ROWS - 1; r >= 0; r--) {
    if (grid[r].every((cell) => cell !== 0)) {
      grid.splice(r, 1);
      grid.unshift(new Array(COLS).fill(0));
      cleared++;
      // Re-check the same index since rows shifted down into it.
      r++;
    }
  }

  if (cleared > 0) {
    const baseScores = { 1: 100, 2: 300, 3: 500, 4: 800 };
    score += (baseScores[cleared] || 0) * level;

    lines += cleared;
    level = Math.floor(lines / 10) + 1;

    updateStats();
  }
}

// ---- Controls & button states (Step 6) ----

// Updates Start/Pause button labels and enabled state to match game state.
// Start: "RESTART" while a game is active or after game over, else "START".
// Pause: "PAUSE"/"RESUME", and disabled whenever no game is in progress.
function updateButtons() {
  if (gameOver) {
    startBtn.textContent = 'RESTART';
  } else if (running) {
    startBtn.textContent = 'RESTART';
  } else {
    startBtn.textContent = 'START';
  }

  pauseBtn.textContent = paused ? 'RESUME' : 'PAUSE';
  // Pause only matters during an active (not over) game.
  pauseBtn.disabled = !running || gameOver;
}

// Sets the game-over flag/state that draw() reads to render the overlay.
// Referenced via `typeof showGameOver === 'function'` inside lockPiece().
function showGameOver() {
  gameOver = true;
  running = false;
  paused = false;
  updateButtons();
}

// Hides the game-over overlay by clearing the flag draw() reads.
function hideGameOver() {
  gameOver = false;
}

// Starts a brand-new game. resetGame() clears the board/stats and leaves the
// game not-running; this handler flips running on and refreshes UI. The rAF
// loop is already running and only advances when running===true, so we just
// set the flags rather than starting a second loop.
function startGame() {
  resetGame();
  hideGameOver();
  running = true;
  paused = false;
  gameOver = false;

  // Fresh drop interval for the first piece.
  dropAccumulator = 0;

  updateButtons();
}

// Toggles paused state during an active (not over) game. No-op otherwise.
function togglePause() {
  if (!running || gameOver) return;
  paused = !paused;
  updateButtons();
}

// Single keyboard listener: gameplay keys only act while running and not
// paused/over; the pause toggle works any time a game is running.
document.addEventListener('keydown', (e) => {
  const key = e.key;

  // Pause toggle works while a game is running (even when already paused).
  if (key === 'p' || key === 'P') {
    togglePause();
    return;
  }

  // All other controls require an active, unpaused game.
  if (!running || paused || gameOver) return;

  switch (key) {
    case 'ArrowLeft':
      move(-1);
      break;
    case 'ArrowRight':
      move(1);
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
      rotate();
      break;
    case ' ': // Space
    case 'Spacebar': // older browsers
      e.preventDefault(); // stop the page from scrolling
      hardDrop();
      break;
    default:
      break;
  }
});

startBtn.addEventListener('click', startGame);
pauseBtn.addEventListener('click', togglePause);

console.log('Tetris fully loaded (Step 6): controls + buttons ready.');

// ---- Startup (Step 4) ----
// Initialize state once on load so the board + next preview are visible, then
// kick off the animation loop. The loop only advances pieces when running===true
// (Step 6 button/keyboard handlers will flip that flag).
resetGame();
updateButtons();
draw();
drawNext();
requestAnimationFrame(gameLoop);
