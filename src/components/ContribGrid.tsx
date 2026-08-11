import { motion } from 'framer-motion';
import type { Contributions, ContributionDay } from '../api';
import './contribgrid.css';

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
   * The real calendar, or `null` when it could not be retrieved.
   *
   * This component once GENERATED its data with a seeded random number
   * generator and described it to screen readers as a real year of activity.
   * It doesn't any more, and it never will: given null it renders an empty
   * grid and says plainly that it has no data.
   */
  contributions?: Contributions | null;
  /** Why there is no data. Shown instead of the legend. */
  unavailableReason?: string;
}

const EMPTY_WEEKS = 53;
const emptyGrid = (): ContributionDay[][] =>
  Array.from({ length: EMPTY_WEEKS }, () =>
    Array.from({ length: DAYS }, () => ({ date: '', count: 0, level: 0 }))
  );

/**
 * Chunks the flat day list into calendar weeks.
 *
 * GitHub's window does not start on a Sunday, so the first column is padded to
 * keep every row a fixed weekday — the same reason the real graph has a ragged
 * first column. Padding uses `count: -1` so a placeholder can never be mistaken
 * for a real quiet day when the totals are read back.
 */
function toWeeks(days: ContributionDay[]): ContributionDay[][] {
  if (days.length === 0) return [];

  const weeks: ContributionDay[][] = [];
  const first = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  let current: ContributionDay[] = Array.from({ length: first }, () => ({
    date: '',
    count: -1,
    level: 0,
  }));

  for (const day of days) {
    current.push(day);
    if (current.length === DAYS) {
      weeks.push(current);
      current = [];
    }
  }
  if (current.length > 0) weeks.push(current);
  return weeks;
}

const formatDay = (day: ContributionDay) => {
  const date = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return `${day.count} contribution${day.count === 1 ? '' : 's'} on ${date}`;
};

/** A GitHub-style contribution heatmap. Renders only data it is given. */
export default function ContribGrid({ contributions = null, unavailableReason }: Props) {
  const hasData = contributions !== null && contributions.days.length > 0;
  const weeks = hasData ? toWeeks(contributions.days) : emptyGrid();

  return (
    <div className="contrib">
      <motion.div
        className="contrib__grid"
        role="img"
        aria-label={
          hasData
            ? `${contributions.totalContributions} GitHub contributions in the past year`
            : 'Contribution activity unavailable'
        }
        variants={gridV}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-8%' }}
      >
        {weeks.map((week, w) => (
          <motion.div className="contrib__col" key={w} variants={colV}>
            {week.map((day, d) => (
              <motion.span
                key={day.date || `pad-${w}-${d}`}
                className="contrib__cell"
                style={{
                  background: SHADES[day.level] ?? SHADES[0],
                  // Padding cells hold the grid square without pretending to
                  // be days that exist.
                  visibility: day.count < 0 ? 'hidden' : undefined,
                }}
                variants={cellV}
                /* Native title: one attribute, no tooltip state, no listeners
                   on 364 elements. */
                title={day.count >= 0 && day.date ? formatDay(day) : undefined}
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
        <p className="contrib__legend contrib__legend--note coord">
          {unavailableReason ??
            'Contribution activity could not be loaded.'}
        </p>
      )}
    </div>
  );
}
