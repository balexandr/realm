import { IconCrown, IconClose } from './Icons';
import styles from './RealmGrid.module.css';
import { cellKey, MARK, CROWN } from '../utils/game';

// Pathways' hue set for colored regions on a dark UI (GAME_DESIGN.md's
// "Shared Noodle Pattern Compliance"), with one off-palette hue replaced by slate #cbd5e1.
const REGION_COLORS = [
  '#f43f5e', '#3b82f6', '#22c55e', '#eab308', '#f97316',
  '#cbd5e1', '#06b6d4', '#ec4899', '#84cc16',
];

export default function RealmGrid({ puzzle, cells, onCycleCell, gameStatus }) {
  const { size, regions } = puzzle;
  const locked = gameStatus !== 'playing';

  const rows = [];
  for (let r = 0; r < size; r++) {
    const cols = [];
    for (let c = 0; c < size; c++) {
      const region = regions[r * size + c];
      const color = REGION_COLORS[region % REGION_COLORS.length];
      const state = cells[cellKey(r, c)] || 0;
      const label = state === CROWN ? 'crown placed' : state === MARK ? 'marked empty' : 'empty cell';
      cols.push(
        <button
          key={c}
          type="button"
          className={`${styles.cell} ${state === CROWN ? styles.crowned : ''}`}
          style={{ '--region-color': color, '--d': `${(r + c) * 35}ms` }}
          onClick={() => onCycleCell(r, c)}
          disabled={locked}
          data-row={r}
          data-col={c}
          aria-label={label}
        >
          {state === CROWN && <span className={styles.crown}><IconCrown size={20} /></span>}
          {state === MARK && <span className={styles.mark}><IconClose size={14} /></span>}
        </button>
      );
    }
    rows.push(
      <div key={r} className={styles.row}>
        {cols}
      </div>
    );
  }

  return (
    <div className={styles.boardFrame} data-board>
      <div className={`${styles.gridWrap} ${gameStatus === 'won' ? styles.won : ''}`} style={{ '--cols': size }}>
        {rows}
      </div>
    </div>
  );
}
