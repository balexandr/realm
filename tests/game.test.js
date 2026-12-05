import { describe, it, expect } from 'vitest';
import {
  EPOCH, MARK, CROWN,
  getTodayKey, getPuzzleNumber, cellKey, formatTime, cycleCells, addDays, msUntilNextEtMidnight,
  getCrownPositions, isSolved, contentFingerprint, parseSavedState, buildShareText,
} from '../src/utils/game';
import { toLeaderboardScore } from '../src/utils/leaderboardScore';

// 4x4, regions from the How to Play example. Unique solution: cols [1,3,0,2].
const puzzle = {
  size: 4,
  regions: [
    0, 0, 1, 1,
    2, 0, 0, 1,
    2, 2, 3, 1,
    2, 3, 3, 3,
  ],
};
const crownsAt = (cols) => cols.map((c, r) => ({ r, c }));

describe('getTodayKey', () => {
  it('uses America/New_York, not UTC', () => {
    // 03:00 UTC on Dec 5 is still Dec 4 in ET.
    expect(getTodayKey(new Date('2026-12-05T03:00:00Z'))).toBe('2026-12-04');
    expect(getTodayKey(new Date('2026-12-05T05:00:00Z'))).toBe('2026-12-05');
  });
  it('handles daylight saving time (EDT is UTC-4)', () => {
    expect(getTodayKey(new Date('2026-07-01T03:59:00Z'))).toBe('2026-06-30');
    expect(getTodayKey(new Date('2026-07-01T04:00:00Z'))).toBe('2026-07-01');
  });
});

describe('getPuzzleNumber', () => {
  it('is 1 on the epoch and counts days after', () => {
    expect(getPuzzleNumber(EPOCH)).toBe(1);
    expect(getPuzzleNumber('2026-08-22')).toBe(2);
    expect(getPuzzleNumber('2027-08-21')).toBe(366);
  });
  it('is not shifted by DST changes', () => {
    // 2026-11-01 is the fall-back date; 72 days after epoch.
    expect(getPuzzleNumber('2026-11-02')).toBe(74);
  });
});

describe('formatTime', () => {
  it('pads minutes and seconds', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(65)).toBe('01:05');
    expect(formatTime(3599)).toBe('59:59');
    expect(formatTime(6000)).toBe('100:00');
  });
});

describe('cycleCells', () => {
  it('cycles empty -> mark -> crown -> empty', () => {
    let cells = {};
    cells = cycleCells(cells, 1, 2);
    expect(cells).toEqual({ '1,2': MARK });
    cells = cycleCells(cells, 1, 2);
    expect(cells).toEqual({ '1,2': CROWN });
    cells = cycleCells(cells, 1, 2);
    expect(cells).toEqual({});
  });
  it('does not mutate the input', () => {
    const cells = { '0,0': MARK };
    cycleCells(cells, 0, 0);
    expect(cells).toEqual({ '0,0': MARK });
  });
});

describe('getCrownPositions', () => {
  it('returns only crowns, ignoring marks', () => {
    const cells = { [cellKey(0, 1)]: CROWN, [cellKey(2, 3)]: MARK, [cellKey(3, 0)]: CROWN };
    expect(getCrownPositions(cells)).toEqual([{ r: 0, c: 1 }, { r: 3, c: 0 }]);
  });
});

describe('isSolved', () => {
  it('accepts the valid solution', () => {
    expect(isSolved(puzzle, crownsAt([1, 3, 0, 2]))).toBe(true);
  });
  it('rejects too few crowns', () => {
    expect(isSolved(puzzle, crownsAt([1, 3, 0]))).toBe(false);
  });
  it('rejects a repeated column', () => {
    expect(isSolved(puzzle, crownsAt([1, 3, 0, 0]))).toBe(false);
  });
  it('rejects a repeated row', () => {
    expect(isSolved(puzzle, [{ r: 0, c: 0 }, { r: 0, c: 2 }, { r: 2, c: 1 }, { r: 3, c: 3 }])).toBe(false);
  });
  it('rejects two crowns in one region', () => {
    // cols [2,0,3,1]: row/col-unique, no diagonal touch, but (0,2) and (2,3) are both region 1.
    expect(isSolved(puzzle, crownsAt([2, 0, 3, 1]))).toBe(false);
  });
  it('rejects diagonally touching crowns even if rows/cols/regions are unique', () => {
    const p = { size: 2, regions: [0, 1, 1, 1] };
    // (0,0) region 0 and (1,1) region 1: unique everything, but diagonal.
    expect(isSolved(p, crownsAt([0, 1]))).toBe(false);
  });
});

describe('contentFingerprint / parseSavedState', () => {
  const fp = contentFingerprint(puzzle);
  const day = '2026-12-04';
  const save = { dateKey: day, fingerprint: fp, cells: { '0,1': CROWN, '2,2': MARK }, gameStatus: 'playing', elapsedSeconds: 12, winHandled: false };
  const parse = (obj) => parseSavedState(JSON.stringify(obj), day, puzzle);
  const solvedCells = { '0,1': CROWN, '1,3': CROWN, '2,0': CROWN, '3,2': CROWN };

  it('fingerprint changes when the layout changes', () => {
    expect(fp).toBe('4:0011200122312333');
    expect(contentFingerprint({ ...puzzle, regions: [...puzzle.regions].reverse() })).not.toBe(fp);
  });
  it('restores a matching save', () => {
    expect(parse(save)).toEqual(save);
  });
  it('rejects a save from another day', () => {
    expect(parseSavedState(JSON.stringify(save), '2026-12-05', puzzle)).toBeNull();
  });
  it('rejects a save for an edited puzzle', () => {
    expect(parse({ ...save, fingerprint: 'other' })).toBeNull();
  });
  it('rejects missing or corrupt JSON', () => {
    expect(parseSavedState(null, day, puzzle)).toBeNull();
    expect(parseSavedState('{not json', day, puzzle)).toBeNull();
    expect(parseSavedState('null', day, puzzle)).toBeNull();
    expect(parseSavedState('42', day, puzzle)).toBeNull();
    expect(parseSavedState(JSON.stringify(save), day, null)).toBeNull();
  });
  it('rejects malformed fields instead of crashing later', () => {
    expect(parse({ ...save, cells: 'oops' })).toBeNull();
    expect(parse({ ...save, cells: [CROWN] })).toBeNull();
    expect(parse({ ...save, cells: { '0,1': 3 } })).toBeNull();
    expect(parse({ ...save, cells: { '9,9': CROWN } })).toBeNull();
    expect(parse({ ...save, cells: { abc: CROWN } })).toBeNull();
    expect(parse({ ...save, gameStatus: 'lost' })).toBeNull();
    expect(parse({ ...save, elapsedSeconds: -1 })).toBeNull();
    expect(parse({ ...save, elapsedSeconds: '12' })).toBeNull();
    expect(parse({ ...save, gameStatus: 'won' })).toBeNull(); // won, but board not solved
  });
  it('fills defaults for missing optional fields', () => {
    expect(parse({ dateKey: day, fingerprint: fp })).toEqual({
      dateKey: day, fingerprint: fp, cells: {}, gameStatus: 'playing', elapsedSeconds: 0, winHandled: false,
    });
  });
  it('treats an old won save (no winHandled flag) as already handled', () => {
    const old = { dateKey: day, fingerprint: fp, cells: solvedCells, gameStatus: 'won', elapsedSeconds: 30 };
    expect(parse(old).winHandled).toBe(true);
    expect(parse({ ...old, winHandled: false }).winHandled).toBe(false);
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('msUntilNextEtMidnight', () => {
  const HOUR = 3600000;
  it('counts to midnight ET in winter (EST, UTC-5)', () => {
    // 2026-12-04 22:00 ET = 2026-12-05 03:00Z; next reset 05:00Z.
    expect(msUntilNextEtMidnight(new Date('2026-12-05T03:00:00Z'))).toBe(2 * HOUR);
  });
  it('counts to midnight ET in summer (EDT, UTC-4)', () => {
    expect(msUntilNextEtMidnight(new Date('2026-07-01T03:00:00Z'))).toBe(1 * HOUR);
  });
  it('is a full day right at midnight ET', () => {
    expect(msUntilNextEtMidnight(new Date('2026-12-05T05:00:00Z'))).toBe(24 * HOUR);
  });
  it('handles the DST change days (23h and 25h days)', () => {
    // Spring forward 2027-03-14: midnight EST 05:00Z -> next midnight EDT 04:00Z.
    expect(msUntilNextEtMidnight(new Date('2027-03-14T05:00:00Z'))).toBe(23 * HOUR);
    // Fall back 2026-11-01: midnight EDT 04:00Z -> next midnight EST 05:00Z.
    expect(msUntilNextEtMidnight(new Date('2026-11-01T04:00:00Z'))).toBe(25 * HOUR);
  });
  it('does not depend on the viewer time zone (instant in, instant out)', () => {
    // Noon in Tokyo on Dec 5 = 03:00Z = 22:00 ET Dec 4: 2h left, not 12h.
    expect(msUntilNextEtMidnight(new Date('2026-12-05T12:00:00+09:00'))).toBe(2 * HOUR);
  });
});

describe('share text', () => {
  it('matches the suite format with no link', () => {
    expect(buildShareText(42, 125)).toBe('Realm #42 🏰 02:05');
  });
  it('leaderboard score is raw seconds with the same display', () => {
    expect(toLeaderboardScore(125)).toEqual({ score: 125, tiebreak: null, scoreDisplay: '02:05' });
  });
});
