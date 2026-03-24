// ============================================================
//  Block Drop — core game logic
// ============================================================

const GRID_SIZE = 8;

// Block colours – each piece type gets its own vivid hue
const COLORS = [
  '#e94560', // red-pink
  '#f5a623', // orange
  '#f7e233', // yellow
  '#4ecdc4', // teal
  '#44cf6c', // green
  '#8a5cf5', // purple
  '#3b82f6', // blue
  '#f472b6', // pink
  '#fb923c', // amber
  '#34d399', // emerald
];

// All piece shapes — defined as arrays of [row, col] offsets from (0,0)
const PIECE_DEFS = [
  // ── Singles / Doubles ──
  { cells: [[0,0]],                              name:'dot'     },
  { cells: [[0,0],[0,1]],                        name:'h2'      },
  { cells: [[0,0],[1,0]],                        name:'v2'      },
  // ── Straights ──
  { cells: [[0,0],[0,1],[0,2]],                  name:'h3'      },
  { cells: [[0,0],[1,0],[2,0]],                  name:'v3'      },
  { cells: [[0,0],[0,1],[0,2],[0,3]],            name:'h4'      },
  { cells: [[0,0],[1,0],[2,0],[3,0]],            name:'v4'      },
  { cells: [[0,0],[0,1],[0,2],[0,3],[0,4]],      name:'h5'      },
  { cells: [[0,0],[1,0],[2,0],[3,0],[4,0]],      name:'v5'      },
  // ── Squares ──
  { cells: [[0,0],[0,1],[1,0],[1,1]],            name:'sq2'     },
  { cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]], name:'sq3' },
  // ── L-shapes ──
  { cells: [[0,0],[1,0],[2,0],[2,1]],            name:'L'       },
  { cells: [[0,0],[1,0],[2,0],[2,-1]],           name:'J'       },
  { cells: [[0,0],[0,1],[1,0],[2,0]],            name:'Ld'      },
  { cells: [[0,0],[1,0],[1,1],[1,2]],            name:'Lr'      },
  { cells: [[0,0],[0,1],[0,2],[1,0]],            name:'Lu'      },
  { cells: [[0,2],[1,0],[1,1],[1,2]],            name:'Lru'     },
  { cells: [[0,0],[0,1],[0,2],[2,2],[1,2]],      name:'bigL'    },
  // ── T / S / Z ──
  { cells: [[0,0],[0,1],[0,2],[1,1]],            name:'T'       },
  { cells: [[0,1],[1,0],[1,1],[2,0]],            name:'S'       },
  { cells: [[0,0],[1,0],[1,1],[2,1]],            name:'Z'       },
  // ── Corners ──
  { cells: [[0,0],[1,0],[1,1]],                  name:'cornerTL'},
  { cells: [[0,1],[1,0],[1,1]],                  name:'cornerTR'},
  { cells: [[0,0],[0,1],[1,1]],                  name:'cornerBL'},
  { cells: [[0,0],[0,1],[1,0]],                  name:'cornerBR'},
  // ── Diagonals / stairs ──
  { cells: [[0,0],[1,1],[2,2]],                  name:'diag3'   },
  { cells: [[0,2],[1,1],[2,0]],                  name:'diag3r'  },
];

// ============================================================
//  State
// ============================================================
let grid = [];        // 8×8 array; 0 = empty, string = color
let score = 0;
let bestScore = 0;
let pieces = [];      // array of 3 piece objects (or null if used)
let dragState = null; // { pieceIdx, piece, startX, startY, el }

// ============================================================
//  Init
// ============================================================
function init() {
  bestScore = parseInt(localStorage.getItem('blockdrop_best') || '0', 10);
  document.getElementById('best-score').textContent = bestScore;
  resetGrid();
  score = 0;
  updateScore(0);
  spawnPieces();
  renderGrid();
  document.getElementById('game-over-overlay').classList.add('hidden');
}

function resetGrid() {
  grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

// ============================================================
//  Score
// ============================================================
function updateScore(delta) {
  score += delta;
  const el = document.getElementById('score');
  el.textContent = score;
  if (delta > 0) {
    el.classList.remove('score-pop');
    void el.offsetWidth;
    el.classList.add('score-pop');
  }
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('blockdrop_best', bestScore);
    document.getElementById('best-score').textContent = bestScore;
  }
}

// ============================================================
//  Piece spawning
// ============================================================
function randomPiece() {
  const def = PIECE_DEFS[Math.floor(Math.random() * PIECE_DEFS.length)];
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  // Normalise so min row and min col are 0
  const minR = Math.min(...def.cells.map(c => c[0]));
  const minC = Math.min(...def.cells.map(c => c[1]));
  return {
    cells: def.cells.map(([r,c]) => [r - minR, c - minC]),
    color,
    name: def.name,
  };
}

function spawnPieces() {
  pieces = [randomPiece(), randomPiece(), randomPiece()];
  renderPieceSlots();
}

// ============================================================
//  Grid rendering
// ============================================================
function renderGrid() {
  const gridEl = document.getElementById('grid');
  gridEl.innerHTML = '';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      if (grid[r][c]) {
        cell.classList.add('filled');
        cell.style.background = grid[r][c];
        cell.style.boxShadow = `inset 0 2px 0 rgba(255,255,255,0.25), inset 0 -2px 0 rgba(0,0,0,0.25)`;
      }
      gridEl.appendChild(cell);
    }
  }
}

function cellEl(r, c) {
  return document.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
}

// ============================================================
//  Piece slot rendering
// ============================================================
function renderPieceSlots() {
  for (let i = 0; i < 3; i++) {
    const slot = document.getElementById(`slot-${i}`);
    slot.innerHTML = '';
    slot.classList.remove('used');

    const p = pieces[i];
    if (!p) { slot.classList.add('used'); continue; }

    const maxR = Math.max(...p.cells.map(c => c[0]));
    const maxC = Math.max(...p.cells.map(c => c[1]));
    const rows = maxR + 1;
    const cols = maxC + 1;

    const preview = document.createElement('div');
    preview.className = 'piece-preview';
    preview.style.gridTemplateColumns = `repeat(${cols}, 18px)`;
    preview.style.gridTemplateRows    = `repeat(${rows}, 18px)`;

    const set = new Set(p.cells.map(([r,c]) => `${r},${c}`));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const mc = document.createElement('div');
        mc.className = 'mini-cell';
        if (set.has(`${r},${c}`)) {
          mc.style.background = p.color;
          mc.style.boxShadow = `inset 0 2px 0 rgba(255,255,255,0.3), inset 0 -2px 0 rgba(0,0,0,0.25)`;
        } else {
          mc.style.background = 'transparent';
        }
        preview.appendChild(mc);
      }
    }
    slot.appendChild(preview);

    // Attach drag listeners
    slot.addEventListener('pointerdown', onPointerDown);
  }
}

// ============================================================
//  Drag & Drop — Pointer Events
// ============================================================
function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  e.preventDefault();

  const slotEl = e.currentTarget;
  const idx = parseInt(slotEl.id.split('-')[1], 10);
  if (!pieces[idx]) return;

  const piece = pieces[idx];

  // Create floating drag element
  const dragEl = document.createElement('div');
  dragEl.id = 'drag-piece';

  const cs = getComputedStyle(document.documentElement).getPropertyValue('--cell-size').trim();
  const cellPx = parseInt(cs) || 48;

  const maxR = Math.max(...piece.cells.map(c => c[0]));
  const maxC = Math.max(...piece.cells.map(c => c[1]));
  const rows = maxR + 1;
  const cols = maxC + 1;

  dragEl.style.gridTemplateColumns = `repeat(${cols}, ${cellPx}px)`;
  dragEl.style.gridTemplateRows    = `repeat(${rows}, ${cellPx}px)`;

  const set = new Set(piece.cells.map(([r,c]) => `${r},${c}`));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dc = document.createElement('div');
      dc.className = 'drag-cell';
      if (set.has(`${r},${c}`)) {
        dc.style.background = piece.color;
        dc.style.boxShadow = `inset 0 3px 0 rgba(255,255,255,0.3), inset 0 -3px 0 rgba(0,0,0,0.3)`;
      } else {
        dc.style.background = 'transparent';
      }
      dragEl.appendChild(dc);
    }
  }
  document.body.appendChild(dragEl);

  dragState = { pieceIdx: idx, piece, el: dragEl, cellPx, rows, cols };

  moveDragEl(e.clientX, e.clientY);

  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerCancel);
}

function onPointerMove(e) {
  if (!dragState) return;
  moveDragEl(e.clientX, e.clientY);
  showGhost(e.clientX, e.clientY);
}

function onPointerUp(e) {
  if (!dragState) return;
  tryDrop(e.clientX, e.clientY);
  cleanupDrag();
}

function onPointerCancel() {
  clearGhost();
  cleanupDrag();
}

function moveDragEl(x, y) {
  const el = dragState.el;
  // Offset upward so finger doesn't hide the piece
  const offsetY = dragState.rows * dragState.cellPx * 0.5 + 30;
  el.style.left = `${x}px`;
  el.style.top  = `${y - offsetY}px`;
}

function cleanupDrag() {
  if (dragState && dragState.el) dragState.el.remove();
  dragState = null;
  document.removeEventListener('pointermove', onPointerMove);
  document.removeEventListener('pointerup', onPointerUp);
  document.removeEventListener('pointercancel', onPointerCancel);
  clearGhost();
}

// ============================================================
//  Ghost preview on the grid
// ============================================================
let ghostCells = [];

function clearGhost() {
  ghostCells.forEach(([r,c]) => {
    const el = cellEl(r, c);
    if (el) el.classList.remove('ghost', 'ghost-invalid');
  });
  ghostCells = [];
}

function showGhost(x, y) {
  clearGhost();
  if (!dragState) return;

  const [r, c] = clientXYToGridRC(x, y);
  if (r === null) return;

  const { piece } = dragState;
  const valid = canPlace(piece, r, c);

  piece.cells.forEach(([dr, dc]) => {
    const gr = r + dr, gc = c + dc;
    if (gr < 0 || gr >= GRID_SIZE || gc < 0 || gc >= GRID_SIZE) return;
    const el = cellEl(gr, gc);
    if (!el) return;
    ghostCells.push([gr, gc]);
    if (valid) {
      el.classList.add('ghost');
      el.style.background = dragState.piece.color;
    } else {
      el.classList.add('ghost-invalid');
    }
  });
}

function clientXYToGridRC(x, y) {
  // Offset upward same as drag
  const offsetY = dragState ? dragState.rows * dragState.cellPx * 0.5 + 30 : 0;
  const adjustedY = y - offsetY;

  const gridEl = document.getElementById('grid');
  const rect = gridEl.getBoundingClientRect();

  const relX = x - rect.left;
  const relY = adjustedY - rect.top;

  const cs = getComputedStyle(document.documentElement).getPropertyValue('--cell-size').trim();
  const cellPx = parseInt(cs) || 48;
  const gap = 3;
  const step = cellPx + gap;

  const col = Math.floor(relX / step);
  const row = Math.floor(relY / step);

  if (col < 0 || col >= GRID_SIZE || row < 0 || row >= GRID_SIZE) return [null, null];
  return [row, col];
}

// ============================================================
//  Placement logic
// ============================================================
function canPlace(piece, baseR, baseC) {
  return piece.cells.every(([dr, dc]) => {
    const r = baseR + dr, c = baseC + dc;
    return r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && !grid[r][c];
  });
}

function tryDrop(x, y) {
  if (!dragState) return;
  const [r, c] = clientXYToGridRC(x, y);
  if (r === null) return;

  const { pieceIdx, piece } = dragState;
  if (!canPlace(piece, r, c)) return;

  // Place piece
  piece.cells.forEach(([dr, dc]) => {
    grid[r + dr][c + dc] = piece.color;
  });
  updateScore(piece.cells.length);

  // Mark slot used
  pieces[pieceIdx] = null;

  // Clear lines
  clearLines();

  // Re-render
  renderGrid();
  renderPieceSlots();

  // If all 3 pieces used, spawn new set
  if (pieces.every(p => p === null)) {
    spawnPieces();
  }

  // Check game over
  if (!hasAnyValidMove()) {
    setTimeout(showGameOver, 400);
  }
}

// ============================================================
//  Line clearing
// ============================================================
function clearLines() {
  const rowsToClear = [];
  const colsToClear = [];

  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every(c => c !== 0)) rowsToClear.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    if (grid.every(row => row[c] !== 0)) colsToClear.push(c);
  }

  const linesCleared = rowsToClear.length + colsToClear.length;
  if (linesCleared === 0) return;

  // Animate cells before clearing
  const toClearSet = new Set();
  rowsToClear.forEach(r => {
    for (let c = 0; c < GRID_SIZE; c++) toClearSet.add(`${r},${c}`);
  });
  colsToClear.forEach(c => {
    for (let r = 0; r < GRID_SIZE; r++) toClearSet.add(`${r},${c}`);
  });

  toClearSet.forEach(key => {
    const [r,c] = key.split(',').map(Number);
    const el = cellEl(r, c);
    if (el) el.classList.add('clearing');
  });

  // Scoring: 10 per cell + bonus per line
  const cellsCleared = toClearSet.size;
  let bonus = 0;
  if (linesCleared === 1) bonus = 20;
  else if (linesCleared === 2) bonus = 60;
  else if (linesCleared === 3) bonus = 120;
  else if (linesCleared >= 4) bonus = 200 + (linesCleared - 4) * 50;

  updateScore(cellsCleared * 10 + bonus);

  // Show combo label
  if (linesCleared >= 2) showCombo(linesCleared);

  // Actually clear from grid after animation
  setTimeout(() => {
    toClearSet.forEach(key => {
      const [r,c] = key.split(',').map(Number);
      grid[r][c] = 0;
    });
    renderGrid();
  }, 350);
}

function showCombo(lines) {
  const el = document.getElementById('combo-display');
  const labels = ['','','Double!','Triple!','Quad!','Penta!','Hexa!','Ultra!'];
  el.textContent = (labels[lines] || `×${lines} Combo!`);
  el.classList.remove('hidden');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add('hidden'), 1200);
}

// ============================================================
//  Game-over detection
// ============================================================
function hasAnyValidMove() {
  return pieces.some(p => {
    if (!p) return false;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (canPlace(p, r, c)) return true;
      }
    }
    return false;
  });
}

function showGameOver() {
  document.getElementById('final-score').textContent = score;
  document.getElementById('final-best').textContent  = bestScore;
  document.getElementById('game-over-overlay').classList.remove('hidden');
}

// ============================================================
//  Restart
// ============================================================
document.getElementById('restart-btn').addEventListener('click', init);

// ============================================================
//  Keyboard shortcut — R to restart
// ============================================================
document.addEventListener('keydown', e => {
  if (e.key === 'r' || e.key === 'R') init();
});

// ============================================================
//  Start
// ============================================================
init();
