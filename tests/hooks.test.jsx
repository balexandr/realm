// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import puzzles from '../src/data/puzzles.json';
import { useGameState } from '../src/hooks/useGameState';
import { useStats } from '../src/hooks/useStats';
import { contentFingerprint, CROWN, MARK } from '../src/utils/game';

const DAY1 = '2026-12-04';
const DAY2 = '2026-12-05';
// 23:59:50 ET on DAY1 (EST, UTC-5).
const BEFORE_MIDNIGHT = new Date('2026-12-05T04:59:50Z');

const solvedCells = (dateKey) => Object.fromEntries(
  puzzles[dateKey].solution.map((c, r) => [`${r},${c}`, CROWN]),
);
const saveFor = (dateKey, extra = {}) => ({
  dateKey,
  fingerprint: contentFingerprint(puzzles[dateKey]),
  cells: {},
  gameStatus: 'playing',
  elapsedSeconds: 0,
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(BEFORE_MIDNIGHT);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useGameState', () => {
  it('starts a fresh board when midnight ET passes with the tab open', () => {
    localStorage.setItem('realm-game-state', JSON.stringify(saveFor(DAY1, {
      cells: solvedCells(DAY1), gameStatus: 'won', elapsedSeconds: 95, winHandled: true,
    })));
    const { result } = renderHook(() => useGameState());
    expect(result.current.dateKey).toBe(DAY1);
    expect(result.current.gameStatus).toBe('won');

    act(() => { vi.advanceTimersByTime(15000); });

    expect(result.current.dateKey).toBe(DAY2);
    expect(result.current.puzzle).toBe(puzzles[DAY2]);
    expect(result.current.initialized).toBe(true);
    expect(result.current.gameStatus).toBe('playing');
    expect(result.current.cells).toEqual({});
    expect(result.current.elapsedSeconds).toBe(0);
    expect(result.current.timerRunning).toBe(false);
    expect(result.current.winHandled).toBe(false);
    const stored = JSON.parse(localStorage.getItem('realm-game-state'));
    expect(stored).toMatchObject({ dateKey: DAY2, cells: {}, gameStatus: 'playing', elapsedSeconds: 0 });
  });

  it('resets a mid-solve board and stops its timer at midnight', () => {
    localStorage.setItem('realm-game-state', JSON.stringify(saveFor(DAY1, {
      cells: { '0,0': MARK }, elapsedSeconds: 40,
    })));
    const { result } = renderHook(() => useGameState());
    expect(result.current.timerRunning).toBe(true);
    act(() => { vi.advanceTimersByTime(15000); });
    expect(result.current.dateKey).toBe(DAY2);
    expect(result.current.cells).toEqual({});
    expect(result.current.timerRunning).toBe(false);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(result.current.elapsedSeconds).toBe(0);
  });

  it('falls back to a fresh game on a corrupt save', () => {
    localStorage.setItem('realm-game-state', JSON.stringify(saveFor(DAY1, { cells: 'garbage' })));
    const { result } = renderHook(() => useGameState());
    expect(result.current.initialized).toBe(true);
    expect(result.current.cells).toEqual({});
    expect(result.current.gameStatus).toBe('playing');
  });

  it('persists winHandled so a reload knows the win was already processed', () => {
    const { result, unmount } = renderHook(() => useGameState());
    const { solution } = puzzles[DAY1];
    act(() => {
      solution.forEach((c, r) => {
        result.current.cycleCell(r, c);
        result.current.cycleCell(r, c);
      });
    });
    expect(result.current.gameStatus).toBe('won');
    expect(result.current.winHandled).toBe(false);
    act(() => { result.current.markWinHandled(); });
    unmount();

    const reloaded = renderHook(() => useGameState()).result;
    expect(reloaded.current.gameStatus).toBe('won');
    expect(reloaded.current.winHandled).toBe(true);
  });
});

describe('useStats', () => {
  it('shows and saves a stale streak as 0, keeping maxStreak', () => {
    localStorage.setItem('realm-stats', JSON.stringify({
      gamesPlayed: 5, gamesWon: 5, currentStreak: 3, maxStreak: 4,
      bestTime: 50, totalTime: 400, lastCompletedDate: '2026-12-01',
    }));
    const { result } = renderHook(() => useStats(DAY1));
    expect(result.current.stats.currentStreak).toBe(0);
    expect(result.current.stats.maxStreak).toBe(4);
    expect(JSON.parse(localStorage.getItem('realm-stats')).currentStreak).toBe(0);
  });

  it('keeps a streak whose last win was yesterday, and drops it when the day rolls over', () => {
    localStorage.setItem('realm-stats', JSON.stringify({
      gamesPlayed: 2, gamesWon: 2, currentStreak: 2, maxStreak: 2,
      bestTime: 50, totalTime: 100, lastCompletedDate: '2026-12-03',
    }));
    const { result, rerender } = renderHook(({ day }) => useStats(day), { initialProps: { day: DAY1 } });
    expect(result.current.stats.currentStreak).toBe(2);
    rerender({ day: DAY2 });
    expect(result.current.stats.currentStreak).toBe(0);
    expect(result.current.stats.maxStreak).toBe(2);
  });

  it('survives corrupt stats', () => {
    localStorage.setItem('realm-stats', '{"gamesPlayed":"lots"');
    const { result } = renderHook(() => useStats(DAY1));
    expect(result.current.stats.gamesPlayed).toBe(0);
  });
});
