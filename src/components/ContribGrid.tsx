import { motion } from 'framer-motion';
import './contribgrid.css';

const WEEKS = 52;
const DAYS = 7;

/* One shared set of variants. Staggering through the parent means a SINGLE
   IntersectionObserver for the whole grid — an earlier version gave each of
   the 364 cells its own `whileInView`, which is 364 observers on one screen. */
const gridV = { hidden: {}, show: { transition: { staggerChildren: 0.012 } } };
const colV = { hidden: {}, show: { transition: { staggerChildren: 0.004 } } };
const cellV = {
  hidden: { opacity: 0, scale: 0.4 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.3 } },
};

const SHADES = ['#12181d', '#173a3f', '#1f6b6f', '#3fa0a3', '#6fd0cf'];

interface Props {
  /**
   * 52 weeks x 7 days of contribution levels (0-4). `null` means "not loaded".
   *
   * This component previously GENERATED this data with a seeded random number
   * generator and labelled it to screen readers as a real year of GitHub
   * activity. It doesn't any more. If there is no real data, it renders an
   * empty grid and says so.
   */
  weeks?: number[][] | null;
}

const emptyGrid = () => Array.from({ length: WEEKS }, () => Array<number>(DAYS).fill(0));

/** A GitHub-style contribution heatmap. Renders only data it is given. */
export default function ContribGrid({ weeks = null }: Props) {
  const hasData = weeks !== null && weeks.length > 0;
  const cells = hasData ? weeks : emptyGrid();

  return (
    <div className="contrib">
      <motion.div
        className="contrib__grid"
        role="img"
        aria-label={
          hasData
            ? 'GitHub contribution activity over the past year'
            : 'Contribution activity unavailable — GitHub provides no public REST endpoint for it'
        }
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
                style={{ background: SHADES[lvl] ?? SHADES[0] }}
                variants={cellV}
              />
            ))}
          </motion.div>
        ))}
      </motion.div>

      {hasData ? (
        <div className="contrib__legend coord" aria-hidden>
          less
          {SHADES.map((s, i) => (
            <span key={i} className="contrib__cell" style={{ background: s }} />
          ))}
          more
        </div>
      ) : (
        <p className="contrib__legend coord">
          GitHub publishes no REST endpoint for contribution activity — it exists only in the
          authenticated GraphQL API and in the profile page HTML. This portfolio uses neither,
          so the grid is empty rather than approximated.
        </p>
      )}
    </div>
  );
}
