import { useState, useEffect, useRef } from 'react';
import { useGameState } from './hooks/useGameState';
import { useStats } from './hooks/useStats';
import RealmGrid from './components/RealmGrid';
import WinScreen from './components/WinScreen';
import HowToPlay from './components/HowToPlay';
import StatsScreen from './components/StatsScreen';
import LeaderboardPanel from './components/LeaderboardPanel';
import styles from './App.module.css';
import { GameLogo } from './components/GameLogo';
import { NoodleLogoIcon } from './components/NoodleLogo';
import { recordTodayShare, getCompletedTodayCount, buildShareAllText, TOTAL_GAMES } from './utils/shareAll';
import { toLeaderboardScore } from './utils/leaderboardScore';
import { fetchTodayBoard, findMyRow, wouldQualify } from './utils/leaderboard';
import { IconCheckmark, IconShare, IconCastle, IconClose, IconCrown, IconLeaderboard } from './components/Icons';
import { recordHistory } from './lib/history';
import { shareText } from './utils/shareText';
import { formatTime, CROWN } from './utils/game';
import Presence from './components/Presence';
import { haptic } from './utils/haptics';
import BugReport from './components/BugReport';
import { useShareAllCard } from './utils/useShareAllCard';

// Win sheet waits so the board's solve celebration plays first.
const WIN_SHEET_DELAY = 900;

const HOW_TO_PLAY_KEY = 'realm-how-to-play-seen';

export default function App() {
  const {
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
  } = useGameState();

  const { stats, recordGame } = useStats(dateKey);

  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [winDismissed, setWinDismissed] = useState(false);
  const [shareAllCount, setShareAllCount] = useState(0);
  const [shareAllCopied, setShareAllCopied] = useState(false);
  const [checkLeaderboard, setCheckLeaderboard] = useState(false);
  const winEffectsFor = useRef(null);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    try {
      if (!localStorage.getItem(HOW_TO_PLAY_KEY)) setShowHowToPlay(true);
    } catch {}
  }, []);

  const dismissHowToPlay = () => {
    setShowHowToPlay(false);
    try { localStorage.setItem(HOW_TO_PLAY_KEY, '1'); } catch {}
  };

  // Win side effects run once per day: winHandled is saved with the game,
  // so a reload of a solved board never re-records or re-prompts. The ref
  // covers StrictMode's double effect run.
  useEffect(() => {
    if (gameStatus !== 'won' || winHandled || winEffectsFor.current === dateKey) return;
    winEffectsFor.current = dateKey;
    markWinHandled();
    recordGame(dateKey, elapsedSeconds);
    recordTodayShare('realm', dateKey, generateShareText());
    recordHistory('realm', 'won', toLeaderboardScore(elapsedSeconds).scoreDisplay);
    haptic('success');
    setCheckLeaderboard(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameStatus, winHandled, dateKey]);

  // Auto-opens the leaderboard (initials prompt included) a beat after
  // a qualifying win, instead of making the player click "today's
  // leaderboard" to find out they made the cut.
  useEffect(() => {
    if (!checkLeaderboard) return;
    const t = setTimeout(() => {
      setCheckLeaderboard(false);
      const pending = toLeaderboardScore(elapsedSeconds);
      fetchTodayBoard('realm', dateKey).then((board) => {
        if (!board.config) return;
        if (findMyRow('realm', board.rows)) return;
        if (wouldQualify(pending.score, board.rows, board.config)) {
          setShowLeaderboard(true);
        }
      });
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkLeaderboard]);

  // A new day (tab left open past midnight) gets its own win screen.
  useEffect(() => { setWinDismissed(false); }, [dateKey]);

  useEffect(() => {
    setShareAllCount(getCompletedTodayCount(dateKey));
  }, [gameStatus, dateKey]);

  const shareAllCard = useShareAllCard(dateKey, shareAllCount);
  const handleShareAll = async () => {
    if (await shareAllCard.share()) return;
    const text = buildShareAllText(dateKey);
    if (!text) return;
    if ((await shareText(text)) === 'shared') return;
    setShareAllCopied(true);
    setTimeout(() => setShareAllCopied(false), 2500);
  };

  const footer = (
    <footer className={styles.footer}>
      <a href="https://noodlegames.co" target="_blank" rel="noopener noreferrer" className={styles.footerLogo}>
        <NoodleLogoIcon size={18} /> NoodleGames
      </a>
      {shareAllCount > 0 && (
        <button
          className={`${styles.footerShareAll} ${shareAllCopied ? styles.copied : ''}`}
          onClick={handleShareAll}
        >
          {shareAllCopied
            ? <><IconCheckmark size={13} /> Copied</>
            : <><IconShare size={13} /> Share all completed ({shareAllCount}/{TOTAL_GAMES})</>}
        </button>
      )}
      <BugReport game="Realm" />
      <a href="https://noodlegames.co/privacy" target="_blank" rel="noopener noreferrer" className={styles.footerPrivacy}>Privacy Policy</a>
      <span className={styles.footerCopy}>© {currentYear} NoodleGames.co</span>
    </footer>
  );

  const Logo = () => (
    <h1 className={styles.logo}>
      <GameLogo />
      <span className={styles.logoText}>Realm</span>
    </h1>
  );

  if (!initialized) return null;

  if (!puzzle) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.headerLeft}><Logo /></div>
        </header>
        <div className={styles.noPuzzle}>
          <span className={styles.noPuzzleEmoji}><IconCastle size={44} /></span>
          <p>No puzzle for today yet.</p>
          <p className={styles.muted}>Check back tomorrow!</p>
        </div>
        {footer}
      </div>
    );
  }

  const crownsPlaced = Object.values(cells).filter((s) => s === CROWN).length;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Logo />
          {puzzleNumber > 0 && <span className={styles.puzzleNumber}>#{puzzleNumber}</span>}
        </div>
        <div className={styles.headerRight}>
          <button className={styles.iconButton} onClick={() => setShowLeaderboard(true)} aria-label="Leaderboard">
            <IconLeaderboard size={20} />
          </button>
          <button className={styles.iconButton} onClick={() => setShowStats(true)} aria-label="Statistics">
            <svg className={styles.statsIcon} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M4 20H20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <rect x="6" y="11" width="2.8" height="7" rx="1" fill="currentColor" />
              <rect x="10.6" y="7" width="2.8" height="11" rx="1" fill="currentColor" opacity="0.9" />
              <rect x="15.2" y="4" width="2.8" height="14" rx="1" fill="currentColor" opacity="0.8" />
            </svg>
          </button>
          <button className={styles.iconButton} onClick={() => setShowHowToPlay(true)} aria-label="How to play">?</button>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.statusBar}>
          <div className={styles.timerBlock}>
            <span className={styles.timerLabel}>Time</span>
            <span className={`${styles.timerValue} ${!timerRunning && gameStatus === 'playing' ? styles.timerPaused : ''}`}>
              {formatTime(elapsedSeconds)}
            </span>
          </div>
          <div className={styles.crownsBlock}>
            <span className={styles.crownsLabel}>Crowns</span>
            <span className={styles.crownsValue}>{crownsPlaced}/{puzzle.size}</span>
          </div>
          <button
            type="button"
            className={styles.resetButton}
            onClick={resetBoard}
            disabled={gameStatus !== 'playing' || Object.keys(cells).length === 0}
            aria-label="Reset board"
          >
            <svg className={styles.resetIcon} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M20 11A8 8 0 1 0 18.5 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              <path d="M20 5v6h-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Reset
          </button>
        </div>

        <RealmGrid
          puzzle={puzzle}
          cells={cells}
          onCycleCell={cycleCell}
          gameStatus={gameStatus}
        />

        {gameStatus === 'playing' && (
          <p className={styles.hint}>
            Tap a cell to cycle empty, <IconClose size={11} />, <IconCrown size={13} />. One crown per row, column, and region
          </p>
        )}
      </main>

      <Presence show={gameStatus === 'won' && !winDismissed} delay={WIN_SHEET_DELAY}>{() => (
        <WinScreen
          puzzle={puzzle}
          puzzleNumber={puzzleNumber}
          elapsedSeconds={elapsedSeconds}
          generateShareText={generateShareText}
          stats={stats}
          onDismiss={() => setWinDismissed(true)}
          onViewLeaderboard={() => setShowLeaderboard(true)}
        />
      )}</Presence>

      <Presence show={showHowToPlay}>{() => <HowToPlay onClose={dismissHowToPlay} />}</Presence>
      <Presence show={showStats}>{() => <StatsScreen stats={stats} onClose={() => setShowStats(false)} />}</Presence>
      <Presence show={showLeaderboard}>{() => (
        <LeaderboardPanel
          dateKey={dateKey}
          pendingScore={gameStatus === 'won' ? toLeaderboardScore(elapsedSeconds) : null}
          onClose={() => setShowLeaderboard(false)}
        />
      )}</Presence>

      {footer}
    </div>
  );
}
