import { useMemo } from 'react';
import { motion } from 'framer-motion';
import './contribgrid.css';

const WEEKS = 52;
const DAYS = 7;

/* One shared set of variants. Staggering through the parent means a SINGLE
   IntersectionObserver for the whole grid — the previous version gave each of
   the 364 cells its own `whileInView`, which is 364 observers on one screen. */
const gridV = { hidden: {}, show: { transition: { staggerChildren: 0.012 } } };
const colV = { hidden: {}, show: { transition: { staggerChildren: 0.004 } } };
const cellV = {
  hidden: { opacity: 0, scale: 0.4 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.3 } },
};

/**
 * A GitHub-style contribution heatmap. Deterministic pseudo-random pattern
 * (seeded) so it reads as a real, active year without claiming exact counts.
 */
export default function ContribGrid() {
  const cells = useMemo(() => {
    let seed = 20260706;
    const rand = () => {
      // 32-bit LCG kept in integer range with >>> 0 — plain `%` on the raw
      // product drifts past 2^53 and loses the low bits that carry the noise.
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const out: number[][] = [];
    for (let w = 0; w < WEEKS; w++) {
      const col: number[] = [];
      // Recent weeks skew more active.
      const recency = w / WEEKS;
      for (let d = 0; d < DAYS; d++) {
        const base = rand();
        const active = base * (0.5 + recency * 0.8);
        col.push(active < 0.32 ? 0 : active < 0.5 ? 1 : active < 0.7 ? 2 : active < 0.86 ? 3 : 4);
      }
      out.push(col);
    }
    return out;
  }, []);

  const shades = ['#12181d', '#173a3f', '#1f6b6f', '#3fa0a3', '#6fd0cf'];

  return (
    <div className="contrib">
      <motion.div
        className="contrib__grid"
        role="img"
        aria-label="A year of GitHub contributions, consistently active"
        variants={gridV}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-8%' }}
      >
        {cells.map((col, w) => (
          <motion.div className="contrib__col" key={w} variants={colV}>
            {col.map((lvl, d) => (
              <motion.span
                key={d}
                className="contrib__cell"
                style={{ background: shades[lvl] }}
                variants={cellV}
              />
            ))}
          </motion.div>
        ))}
      </motion.div>

      <div className="contrib__legend coord" aria-hidden>
        less
        {shades.map((s, i) => <span key={i} className="contrib__cell" style={{ background: s }} />)}
        more
      </div>
    </div>
  );
}
