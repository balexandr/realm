// Pure stats logic for the realm-stats save. No React, no storage.
import { addDays } from './game';

export function getDefaultStats() {
  return {
    gamesPlayed: 0,
    gamesWon: 0,
    currentStreak: 0,
    maxStreak: 0,
    bestTime: null,
    totalTime: 0,
    lastCompletedDate: null,
  };
}

const isCount = (v) => Number.isInteger(v) && v >= 0;
const FIELD_VALID = {
  gamesPlayed: isCount,
  gamesWon: isCount,
  currentStreak: isCount,
  maxStreak: isCount,
  bestTime: (v) => v === null || isCount(v),
  totalTime: isCount,
  lastCompletedDate: (v) => v === null || (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)),
};

// Raw saved string -> stats. Missing or malformed fields fall back to
// their defaults, so a corrupt save can never crash the stats screen.
export function parseStats(raw) {
  const stats = getDefaultStats();
  if (!raw) return stats;
  let saved;
  try { saved = JSON.parse(raw); } catch { return stats; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return stats;
  for (const [field, valid] of Object.entries(FIELD_VALID)) {
    if (field in saved && valid(saved[field])) stats[field] = saved[field];
  }
  return stats;
}

// A streak only survives if the last solve was today or yesterday (ET).
// Otherwise the current streak is really 0; maxStreak is never touched.
// Returns the same object when nothing changes.
export function resetStaleStreak(stats, todayKey) {
  const last = stats.lastCompletedDate;
  if (stats.currentStreak === 0) return stats;
  if (last === todayKey || last === addDays(todayKey, -1)) return stats;
  return { ...stats, currentStreak: 0 };
}

export function isConsecutiveDay(dateA, dateB) {
  if (!dateA || !dateB) return false;
  const diff = Math.abs(new Date(dateB) - new Date(dateA));
  return diff >= 86400000 && diff < 172800000;
}

// Applies a solve on dateKey. Returns prev unchanged if that date is
// already recorded, so repeat calls (page reloads) never double count.
export function applyWin(prev, dateKey, elapsedSeconds) {
  if (prev.lastCompletedDate === dateKey) return prev;
  const currentStreak = isConsecutiveDay(prev.lastCompletedDate, dateKey) || prev.gamesPlayed === 0
    ? prev.currentStreak + 1
    : 1;
  return {
    ...prev,
    gamesPlayed: prev.gamesPlayed + 1,
    gamesWon: prev.gamesWon + 1,
    totalTime: prev.totalTime + elapsedSeconds,
    lastCompletedDate: dateKey,
    bestTime: prev.bestTime === null || elapsedSeconds < prev.bestTime ? elapsedSeconds : prev.bestTime,
    currentStreak,
    maxStreak: Math.max(prev.maxStreak, currentStreak),
  };
}
