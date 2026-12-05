import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import puzzles from '../data/puzzles.json';
import {
  getTodayKey,
  msUntilNextEtMidnight,
  getPuzzleNumber,
  contentFingerprint,
  parseSavedState,
  cycleCells,
  getCrownPositions,
  isSolved,
  buildShareText,
} from '../utils/game';

const STORAGE_KEY = 'realm-game-state';

function loadState(dateKey, puzzle) {
  try { return parseSavedState(localStorage.getItem(STORAGE_KEY), dateKey, puzzle); } catch { return null; }
}

function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

// Today's ET date, kept current while the tab stays open: re-checked at
// the next ET midnight and whenever the tab becomes visible again.
function useTodayKey() {
  const [dateKey, setDateKey] = useState(getTodayKey);

  useEffect(() => {
    const refresh = () => setDateKey(getTodayKey());
    // +1s so the check lands safely after midnight.
    const t = setTimeout(refresh, msUntilNextEtMidnight() + 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [dateKey]);

  return dateKey;
}

export function useGameState() {
  const dateKey = useTodayKey();
  const puzzle = puzzles[dateKey] || null;
  const puzzleNumber = getPuzzleNumber(dateKey);
  const fingerprint = puzzle ? contentFingerprint(puzzle) : null;

  // cellKey -> MARK (✕, scratch note) | CROWN
  const [cells, setCells] = useState({});
  const [gameStatus, setGameStatus] = useState('playing');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  // Set once the win's side effects (stats, share-all, history,
  // leaderboard prompt) have run, so a reload never repeats them.
  const [winHandled, setWinHandled] = useState(false);
  // Which date the state above belongs to. Until it matches dateKey
  // (first load, or the day rolled over) nothing renders or saves.
  const [loadedFor, setLoadedFor] = useState(null);
  const initialized = loadedFor === dateKey;

  const elapsedRef = useRef(0);

  // Timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      elapsedRef.current += 1;
      setElapsedSeconds(elapsedRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  // Load today's save, or start fresh (also on a midnight rollover).
  useEffect(() => {
    const saved = puzzle ? loadState(dateKey, puzzle) : null;
    const status = saved ? saved.gameStatus : 'playing';
    const savedCells = saved ? saved.cells : {};
    setCells(savedCells);
    setGameStatus(status);
    setWinHandled(saved ? saved.winHandled : false);
    elapsedRef.current = saved ? saved.elapsedSeconds : 0;
    setElapsedSeconds(elapsedRef.current);
    setTimerRunning(status === 'playing' && Object.keys(savedCells).length > 0);
    setLoadedFor(dateKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateKey]);

  // Persist
  useEffect(() => {
    if (!initialized || !puzzle) return;
    saveState({ dateKey, fingerprint, cells, gameStatus, elapsedSeconds, winHandled });
  }, [cells, gameStatus, elapsedSeconds, winHandled, initialized, dateKey, fingerprint, puzzle]);

  // Checked continuously: no submit button.
  const won = useMemo(
    () => !!puzzle && isSolved(puzzle, getCrownPositions(cells)),
    [puzzle, cells],
  );

  useEffect(() => {
    if (initialized && won && gameStatus === 'playing') {
      setGameStatus('won');
      setTimerRunning(false);
    }
  }, [initialized, won, gameStatus]);

  // Free retry forever: no fail state, no guess penalty (GAME_DESIGN.md).
  const cycleCell = useCallback((r, c) => {
    if (gameStatus !== 'playing') return;
    setTimerRunning(true);
    setCells((prev) => cycleCells(prev, r, c));
  }, [gameStatus]);

  // Clears every ✕ and crown without touching the clock.
  const resetBoard = useCallback(() => {
    if (gameStatus !== 'playing') return;
    setCells({});
  }, [gameStatus]);

  const markWinHandled = useCallback(() => setWinHandled(true), []);

  const generateShareText = useCallback(() => {
    if (!puzzle || gameStatus !== 'won') return '';
    return buildShareText(puzzleNumber, elapsedSeconds);
  }, [puzzle, gameStatus, elapsedSeconds, puzzleNumber]);

  return {
    puzzle,
    dateKey,
    puzzleNumber,
    initialized,
    cells,
    cycleCell,
    resetBoard,
    gameStatus,
    elapsedSeconds,
    timerRunning,
    winHandled,
    markWinHandled,
    generateShareText,
  };
}
