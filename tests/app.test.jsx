// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup, act } from '@testing-library/react';
import puzzles from '../src/data/puzzles.json';
import { contentFingerprint, CROWN } from '../src/utils/game';

vi.mock('../src/lib/history', () => ({ recordHistory: vi.fn() }));
vi.mock('../src/utils/shareAll', () => ({
  recordTodayShare: vi.fn(),
  getCompletedTodayCount: () => 0,
  buildShareAllText: () => '',
  nextUnfinished: () => null,
  TOTAL_GAMES: 10,
}));
vi.mock('../src/utils/leaderboard', () => ({
  fetchTodayBoard: vi.fn(() => Promise.resolve({ rows: [], config: null })),
  findMyRow: () => null,
  wouldQualify: () => false,
  submitScore: vi.fn(),
  getSavedInitials: () => '',
  saveInitials: vi.fn(),
  LEADERBOARD_SIZE: 3,
}));

const { recordHistory } = await import('../src/lib/history');
const { recordTodayShare } = await import('../src/utils/shareAll');
const { fetchTodayBoard } = await import('../src/utils/leaderboard');
const { default: App } = await import('../src/App');

const DAY = '2026-12-04';
const solvedSave = (extra) => ({
  dateKey: DAY,
  fingerprint: contentFingerprint(puzzles[DAY]),
  cells: Object.fromEntries(puzzles[DAY].solution.map((c, r) => [`${r},${c}`, CROWN])),
  gameStatus: 'won',
  elapsedSeconds: 75,
  ...extra,
});

function mount() {
  render(<App />);
  act(() => { vi.advanceTimersByTime(2500); });
}

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('realm-how-to-play-seen', '1');
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-04T17:00:00Z'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('win side effects', () => {
  it('run exactly once for a new win, and not again on reload', () => {
    localStorage.setItem('realm-game-state', JSON.stringify(solvedSave({ winHandled: false })));
    mount();
    expect(recordHistory).toHaveBeenCalledTimes(1);
    expect(recordTodayShare).toHaveBeenCalledTimes(1);
    expect(recordTodayShare).toHaveBeenCalledWith('realm', DAY, 'Realm #106 🏰 01:15');
    expect(fetchTodayBoard).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem('realm-stats')).gamesPlayed).toBe(1);
    expect(JSON.parse(localStorage.getItem('realm-game-state')).winHandled).toBe(true);

    cleanup();
    vi.clearAllMocks();
    mount();
    expect(recordHistory).not.toHaveBeenCalled();
    expect(recordTodayShare).not.toHaveBeenCalled();
    expect(fetchTodayBoard).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('realm-stats')).gamesPlayed).toBe(1);
  });

  it('do not rerun for a save from before the winHandled flag', () => {
    localStorage.setItem('realm-game-state', JSON.stringify(solvedSave({})));
    mount();
    expect(recordHistory).not.toHaveBeenCalled();
    expect(fetchTodayBoard).not.toHaveBeenCalled();
  });
});

describe('stats display', () => {
  it('shows best time instead of a win % that could never drop below 100', () => {
    localStorage.setItem('realm-game-state', JSON.stringify(solvedSave({ winHandled: false })));
    render(<App />);
    // The result card waits WIN_SHEET_DELAY before it appears.
    act(() => { vi.advanceTimersByTime(1500); });
    const text = document.body.textContent;
    expect(text).not.toMatch(/Win %|Win rate/);
    expect(text).toMatch(/Best time/);
  });
});
