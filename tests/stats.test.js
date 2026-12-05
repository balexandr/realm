import { describe, it, expect } from 'vitest';
import { getDefaultStats, parseStats, isConsecutiveDay, applyWin, resetStaleStreak } from '../src/utils/stats';

describe('parseStats', () => {
  it('returns defaults for missing or corrupt data', () => {
    expect(parseStats(null)).toEqual(getDefaultStats());
    expect(parseStats('{bad')).toEqual(getDefaultStats());
    expect(parseStats('null')).toEqual(getDefaultStats());
  });
  it('drops malformed fields and keeps valid ones', () => {
    expect(parseStats('[1,2]')).toEqual(getDefaultStats());
    expect(parseStats(JSON.stringify({
      gamesPlayed: 'x', gamesWon: -1, currentStreak: 2.5, maxStreak: 7,
      bestTime: '10', totalTime: 300, lastCompletedDate: 'yesterday',
    }))).toEqual({ ...getDefaultStats(), maxStreak: 7, totalTime: 300 });
  });
  it('fills fields missing from an older save', () => {
    expect(parseStats('{"gamesPlayed":3}')).toEqual({ ...getDefaultStats(), gamesPlayed: 3 });
  });
});

describe('isConsecutiveDay', () => {
  it('is true only for dates exactly one day apart', () => {
    expect(isConsecutiveDay('2026-12-03', '2026-12-04')).toBe(true);
    expect(isConsecutiveDay('2026-12-03', '2026-12-05')).toBe(false);
    expect(isConsecutiveDay('2026-12-04', '2026-12-04')).toBe(false);
    expect(isConsecutiveDay(null, '2026-12-04')).toBe(false);
  });
  it('works across month and year boundaries', () => {
    expect(isConsecutiveDay('2026-12-31', '2027-01-01')).toBe(true);
    expect(isConsecutiveDay('2027-02-28', '2027-03-01')).toBe(true);
  });
});

describe('applyWin', () => {
  it('records a first win', () => {
    expect(applyWin(getDefaultStats(), '2026-12-04', 90)).toEqual({
      gamesPlayed: 1, gamesWon: 1, currentStreak: 1, maxStreak: 1,
      bestTime: 90, totalTime: 90, lastCompletedDate: '2026-12-04',
    });
  });
  it('ignores a second record for the same date', () => {
    const once = applyWin(getDefaultStats(), '2026-12-04', 90);
    expect(applyWin(once, '2026-12-04', 10)).toBe(once);
  });
  it('extends the streak on consecutive days and keeps the best time', () => {
    let s = applyWin(getDefaultStats(), '2026-12-02', 90);
    s = applyWin(s, '2026-12-03', 120);
    s = applyWin(s, '2026-12-04', 60);
    expect(s).toMatchObject({ currentStreak: 3, maxStreak: 3, bestTime: 60, totalTime: 270, gamesPlayed: 3 });
  });
  it('resets the streak after a missed day but keeps max', () => {
    let s = applyWin(getDefaultStats(), '2026-12-01', 90);
    s = applyWin(s, '2026-12-02', 90);
    s = applyWin(s, '2026-12-04', 90);
    expect(s).toMatchObject({ currentStreak: 1, maxStreak: 2 });
  });
  it('does not mutate the previous stats', () => {
    const prev = getDefaultStats();
    applyWin(prev, '2026-12-04', 90);
    expect(prev).toEqual(getDefaultStats());
  });
});

describe('resetStaleStreak', () => {
  const base = { ...getDefaultStats(), gamesPlayed: 5, gamesWon: 5, currentStreak: 4, maxStreak: 6 };
  it('keeps the streak if the last win was today or yesterday', () => {
    const today = { ...base, lastCompletedDate: '2026-12-04' };
    const yesterday = { ...base, lastCompletedDate: '2026-12-03' };
    expect(resetStaleStreak(today, '2026-12-04')).toBe(today);
    expect(resetStaleStreak(yesterday, '2026-12-04')).toBe(yesterday);
  });
  it('zeroes a broken streak but never touches maxStreak', () => {
    const stale = { ...base, lastCompletedDate: '2026-12-01' };
    expect(resetStaleStreak(stale, '2026-12-04')).toEqual({ ...stale, currentStreak: 0 });
  });
  it('handles the year boundary', () => {
    const s = { ...base, lastCompletedDate: '2026-12-31' };
    expect(resetStaleStreak(s, '2027-01-01')).toBe(s);
    expect(resetStaleStreak(s, '2027-01-02').currentStreak).toBe(0);
  });
  it('returns the same object when the streak is already 0', () => {
    const s = { ...base, currentStreak: 0, lastCompletedDate: '2026-01-01' };
    expect(resetStaleStreak(s, '2026-12-04')).toBe(s);
  });
});
