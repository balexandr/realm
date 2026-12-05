// Integrity checks over the shipped puzzle file, using a brute-force
// solver independent of the generator's.
import { describe, it, expect } from 'vitest';
import puzzles from '../src/data/puzzles.json';
import { EPOCH, isSolved } from '../src/utils/game';
import { difficultyForDate, generatePuzzle } from '../scripts/generate-puzzles.mjs';

// First date generated under the "every region is one connected shape" rule.
const CONTIGUOUS_FROM = '2027-02-17';

const dates = Object.keys(puzzles).sort();

function addDays(dateKey, n) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// All valid placements (row -> col), stopping once `limit` are found.
function solve({ size, regions }, limit = 2) {
  const found = [];
  const perm = [];
  const colUsed = new Set();
  const regUsed = new Set();
  (function place(r) {
    if (found.length >= limit) return;
    if (r === size) { found.push([...perm]); return; }
    for (let c = 0; c < size; c++) {
      const reg = regions[r * size + c];
      if (colUsed.has(c) || regUsed.has(reg)) continue;
      if (r > 0 && Math.abs(perm[r - 1] - c) === 1) continue;
      perm.push(c); colUsed.add(c); regUsed.add(reg);
      place(r + 1);
      perm.pop(); colUsed.delete(c); regUsed.delete(reg);
    }
  })(0);
  return found;
}

function isContiguous({ size, regions }) {
  for (let g = 0; g < size; g++) {
    const start = regions.indexOf(g);
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) {
      const i = stack.pop();
      const r = Math.floor(i / size), c = i % size;
      const next = [];
      if (r > 0) next.push(i - size);
      if (r < size - 1) next.push(i + size);
      if (c > 0) next.push(i - 1);
      if (c < size - 1) next.push(i + 1);
      for (const n of next) if (regions[n] === g && !seen.has(n)) { seen.add(n); stack.push(n); }
    }
    if (seen.size !== regions.filter((x) => x === g).length) return false;
  }
  return true;
}

describe('puzzles.json', () => {
  it('starts at EPOCH with no missing days', () => {
    expect(dates[0]).toBe(EPOCH);
    dates.forEach((d, i) => expect(d).toBe(addDays(EPOCH, i)));
  });

  it('covers today or later (no gap for players)', () => {
    expect(dates.at(-1) >= new Date().toISOString().slice(0, 10)).toBe(true);
  });

  it.each(dates)('%s is well formed and uniquely solvable', (date) => {
    const p = puzzles[date];
    const { size, regions, solution } = p;

    expect(size).toBe(difficultyForDate(date).size);
    expect(regions).toHaveLength(size * size);
    for (let g = 0; g < size; g++) expect(regions).toContain(g);
    expect(regions.every((g) => Number.isInteger(g) && g >= 0 && g < size)).toBe(true);
    expect([...solution].sort((a, b) => a - b)).toEqual([...Array(size).keys()]);

    const solutions = solve(p);
    expect(solutions).toEqual([solution]);
    expect(isSolved(p, solution.map((c, r) => ({ r, c })))).toBe(true);

    if (date >= CONTIGUOUS_FROM) expect(isContiguous(p)).toBe(true);
  });

  it('has no repeated layouts', () => {
    const layouts = new Set(dates.map((d) => puzzles[d].regions.join(',')));
    expect(layouts.size).toBe(dates.length);
  });
});

describe('generate-puzzles.mjs', () => {
  // The generator's purple was swapped for slate after these were made.
  // That only changes the unused `palette` field, which ships as is.
  const withNewPalette = (p) => ({ ...p, palette: p.palette.map((c) => (c === '#a855f7' ? '#cbd5e1' : c)) });

  it(`regenerates every date from ${CONTIGUOUS_FROM} on exactly (palette aside)`, () => {
    for (const d of dates.filter((x) => x >= CONTIGUOUS_FROM)) {
      expect(generatePuzzle(d), d).toEqual(withNewPalette(puzzles[d]));
    }
  });
});
