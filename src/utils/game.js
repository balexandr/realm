// Pure Realm game logic: dates, puzzle numbering, cell cycling, win
// checking, save validation, share text. No React, no storage, so it can
// be unit tested directly.

export const EPOCH = '2026-08-21';
const DAY_MS = 86400000;

// Cell states. Missing key = empty. MARK (✕) is a scratch note only and
// never affects win checking.
export const MARK = 1;
export const CROWN = 2;

// Today's date in ET as YYYY-MM-DD (the suite-wide daily reset).
export function getTodayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
}

// YYYY-MM-DD shifted by n calendar days.
export function addDays(dateKey, n) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function etHourMinute(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', hourCycle: 'h23', hour: '2-digit', minute: '2-digit',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { hour: get('hour'), minute: get('minute') };
}

// Milliseconds until the next puzzle (next midnight ET), whatever the
// viewer's own time zone. ET is UTC-5 or UTC-4 and US DST switches at
// 2am, so exactly one of those offsets lands on 00:00 ET.
export function msUntilNextEtMidnight(now = new Date()) {
  const [y, m, d] = addDays(getTodayKey(now), 1).split('-').map(Number);
  for (const offsetHours of [5, 4]) {
    const candidate = new Date(Date.UTC(y, m - 1, d, offsetHours));
    const { hour, minute } = etHourMinute(candidate);
    if (hour === 0 && minute === 0) return candidate - now;
  }
  throw new Error('Could not find next ET midnight');
}

export function getPuzzleNumber(dateKey) {
  return Math.floor((new Date(dateKey) - new Date(EPOCH)) / DAY_MS) + 1;
}

export function cellKey(r, c) {
  return `${r},${c}`;
}

export function formatTime(seconds) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
}

// Tap cycles empty -> ✕ -> crown -> empty. Returns a new cells object.
export function cycleCells(cells, r, c) {
  const key = cellKey(r, c);
  const nextState = ((cells[key] || 0) + 1) % 3;
  const next = { ...cells };
  if (nextState === 0) delete next[key];
  else next[key] = nextState;
  return next;
}

export function getCrownPositions(cells) {
  const out = [];
  for (const [key, state] of Object.entries(cells)) {
    if (state === CROWN) {
      const [r, c] = key.split(',').map(Number);
      out.push({ r, c });
    }
  }
  return out;
}

// The whole ruleset: one crown per row, column, and region, and no two
// crowns diagonally adjacent. Orthogonal adjacency is already impossible
// once one-per-row/col holds (see GAME_DESIGN.md).
export function isSolved(puzzle, crowns) {
  const { size, regions } = puzzle;
  if (crowns.length !== size) return false;

  const rows = new Set();
  const cols = new Set();
  const regs = new Set();
  for (const { r, c } of crowns) {
    rows.add(r);
    cols.add(c);
    regs.add(regions[r * size + c]);
  }
  if (rows.size !== size || cols.size !== size || regs.size !== size) return false;

  for (let i = 0; i < crowns.length; i++) {
    for (let j = i + 1; j < crowns.length; j++) {
      const a = crowns[i], b = crowns[j];
      if (Math.abs(a.r - b.r) === 1 && Math.abs(a.c - b.c) === 1) return false;
    }
  }
  return true;
}

// Cheap content fingerprint so a save from a puzzle that was edited after
// someone played it can never silently carry over.
export function contentFingerprint(puzzle) {
  return `${puzzle.size}:${puzzle.regions.join('')}`;
}

function isValidCells(cells, size) {
  if (!cells || typeof cells !== 'object' || Array.isArray(cells)) return false;
  return Object.entries(cells).every(([key, state]) => {
    const match = /^(\d+),(\d+)$/.exec(key);
    return match && Number(match[1]) < size && Number(match[2]) < size
      && (state === MARK || state === CROWN);
  });
}

// Parses a raw saved-state string. Returns it only if it belongs to this
// date and this exact puzzle and every field has a sane shape, else null
// (the caller then starts a fresh game). Missing optional fields get
// defaults.
export function parseSavedState(raw, dateKey, puzzle) {
  if (!raw || !puzzle) return null;
  let saved;
  try { saved = JSON.parse(raw); } catch { return null; }
  if (!saved || typeof saved !== 'object') return null;
  if (saved.dateKey !== dateKey) return null;
  if (saved.fingerprint !== contentFingerprint(puzzle)) return null;

  const cells = saved.cells ?? {};
  const gameStatus = saved.gameStatus ?? 'playing';
  const elapsedSeconds = saved.elapsedSeconds ?? 0;
  if (!isValidCells(cells, puzzle.size)) return null;
  if (gameStatus !== 'playing' && gameStatus !== 'won') return null;
  if (!Number.isInteger(elapsedSeconds) || elapsedSeconds < 0) return null;
  if (gameStatus === 'won' && !isSolved(puzzle, getCrownPositions(cells))) return null;

  return {
    ...saved,
    cells,
    gameStatus,
    elapsedSeconds,
    // Saves from before this flag existed already ran their win effects.
    winHandled: typeof saved.winHandled === 'boolean' ? saved.winHandled : gameStatus === 'won',
  };
}

export function buildShareText(puzzleNumber, elapsedSeconds) {
  return `Realm #${puzzleNumber} 🏰 ${formatTime(elapsedSeconds)}`;
}
