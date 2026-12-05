import { IconClose, IconCrown } from './Icons';
import Tutorial from './Tutorial';
import styles from './HowToPlay.module.css';

// 4x4 solved example: one crown per row/column/region, none touching.
const COLORS = ['#f43f5e', '#3b82f6', '#22c55e', '#eab308'];
const REGIONS = [
  0, 0, 1, 1,
  2, 0, 0, 1,
  2, 2, 3, 1,
  2, 3, 3, 3,
];
const CROWN_COL = [1, 3, 0, 2]; // by row

function Cell({ region, children, className = '', style }) {
  return (
    <span className={`${styles.cell} ${className}`} style={{ '--c': COLORS[region], ...style }}>
      {children}
    </span>
  );
}

function OneEach() {
  return (
    <div className={styles.grid4}>
      {REGIONS.map((region, i) => {
        const r = Math.floor(i / 4);
        const crown = CROWN_COL[r] === i % 4;
        return (
          <Cell key={i} region={region}>
            {crown && <span className={styles.popCrown} style={{ '--d': `${r * 0.45}s` }}><IconCrown size={18} /></span>}
          </Cell>
        );
      })}
    </div>
  );
}

function NoTouching() {
  return (
    <div className={styles.grid3}>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <Cell key={i} region={i < 3 ? 1 : i < 6 ? 2 : 3} className={i === 0 || i === 4 ? styles.clash : ''} />
      ))}
      <span className={`${styles.crownAt} ${styles.fixedCrown}`}><IconCrown size={20} /></span>
      <span className={`${styles.crownAt} ${styles.movingCrown}`}><IconCrown size={20} /></span>
      <span className={styles.clashX}><IconClose size={14} /></span>
    </div>
  );
}

function TapToMark() {
  return (
    <div className={styles.tapWrap}>
      <Cell region={1} className={styles.bigCell}>
        <span className={styles.tapX}><IconClose size={26} /></span>
        <span className={styles.tapCrown}><IconCrown size={36} /></span>
      </Cell>
      <span className={styles.finger} />
    </div>
  );
}

export default function HowToPlay({ onClose }) {
  const cards = [
    { demo: <OneEach />, title: 'One crown each', text: 'One per row, column, and color.' },
    { demo: <NoTouching />, title: 'No touching', text: 'Not even at the corners.' },
    { demo: <TapToMark />, title: 'Tap to mark', text: 'Once for ✕, twice for a crown. It solves itself.' },
  ];
  return <Tutorial cards={cards} onClose={onClose} />;
}
