import { useState, useCallback, useEffect } from 'react';
import { parseStats, applyWin, resetStaleStreak } from '../utils/stats';

const STATS_KEY = 'realm-stats';

function loadStats() {
  try { return parseStats(localStorage.getItem(STATS_KEY)); } catch { return parseStats(null); }
}

function saveStats(stats) {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(stats)); } catch {}
}

// dateKey is today's ET date; a streak broken by a missed day shows (and
// is saved) as 0 as soon as stats load or the day rolls over.
export function useStats(dateKey) {
  const [stats, setStats] = useState(() => {
    const loaded = loadStats();
    const fresh = resetStaleStreak(loaded, dateKey);
    if (fresh !== loaded) saveStats(fresh);
    return fresh;
  });

  useEffect(() => {
    setStats((prev) => {
      const next = resetStaleStreak(prev, dateKey);
      if (next !== prev) saveStats(next);
      return next;
    });
  }, [dateKey]);

  const recordGame = useCallback((winDateKey, elapsedSeconds) => {
    setStats((prev) => {
      const next = applyWin(prev, winDateKey, elapsedSeconds);
      if (next !== prev) saveStats(next);
      return next;
    });
  }, []);

  return { stats, recordGame };
}
