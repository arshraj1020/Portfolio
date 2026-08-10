import { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FiPlus } from 'react-icons/fi';
import Reveal from '../components/Reveal';
import {
  fetchEngineeringEntries,
  useResource,
  type EngineeringCategory,
  type EngineeringEntry,
} from '../api';
import { EmptyState, ErrorState, Loading } from '../components/DataState';
import './engineeringlog.css';

type Filter = EngineeringCategory | 'All';

/**
 * Engineering log.
 *
 * A notebook, not a blog: numbered rows, a rule between each, and the whole
 * thing readable at a glance. Every entry is a real defect from this
 * repository — the log exists to show the reasoning, so the expanded body is
 * ordered Problem → Context → Investigation → Decision → Result, with the
 * trade-off last and visually secondary.
 *
 * Disclosure rather than a modal: these are short, several may be worth
 * comparing side by side, and a dialog per entry would be six clicks to read
 * three of them.
 */
export default function EngineeringLog() {
  const { state, reload } = useResource(fetchEngineeringEntries, []);
  const entries = useMemo(
    () => (state.status === 'success' ? state.data : []),
    [state]
  );

  // Categories are derived from the entries actually returned rather than
  // fetched separately: it avoids a second round trip and guarantees a filter
  // can never reference a category with nothing behind it.
  const categories = useMemo(() => {
    const order: EngineeringCategory[] = [
      'Architecture', 'Backend', 'Frontend', 'AI', 'Performance', 'Security',
    ];
    return order.filter((c) => entries.some((e) => e.category === c));
  }, [entries]);

  const reduce = useReducedMotion();

  const [filter, setFilter] = useState<Filter>('All');
  const [expanded, setExpanded] = useState<string[]>([]);

  const visible = useMemo(
    () => (filter === 'All' ? entries : entries.filter((e) => e.category === filter)),
    [entries, filter]
  );

  const toggle = (id: string) =>
    setExpanded((open) => (open.includes(id) ? open.filter((x) => x !== id) : [...open, id]));

  const filters: Filter[] = ['All', ...categories];

  return (
    <section id="engineering" className="log chapter" aria-label="Engineering log">
      <Reveal>
        <p className="eyebrow">005 — How it actually went</p>
      </Reveal>
      <Reveal delay={0.05}>
        <h2 className="log__head">Engineering log</h2>
      </Reveal>
      <Reveal delay={0.1}>
        <p className="log__lead">
          Real defects from building this site, written down while the reasoning was
          still fresh. Each one is a problem that looked like something else first.
        </p>
      </Reveal>

      {state.status === 'loading' && <Loading label="the log" />}
      {state.status === 'error' && (
        <ErrorState label="the engineering log" error={state.error} onRetry={reload} />
      )}
      {state.status === 'success' && entries.length === 0 && <EmptyState label="entries" />}

      {state.status === 'success' && entries.length > 0 && (
      <>
      <div className="log__filters" role="group" aria-label="Filter by category">
        {filters.map((c) => (
          <button
            key={c}
            type="button"
            className="log__filter"
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
          >
            {c}
            <span className="log__count coord">
              {c === 'All' ? entries.length : entries.filter((e) => e.category === c).length}
            </span>
          </button>
        ))}
      </div>

      <ol className="log__list">
        {visible.map((entry, i) => (
          <LogRow
            key={entry.id}
            entry={entry}
            index={entries.indexOf(entry) + 1}
            delay={i}
            open={expanded.includes(entry.id)}
            onToggle={() => toggle(entry.id)}
            reduce={reduce ?? false}
          />
        ))}
      </ol>
      </>
      )}
    </section>
  );
}

interface RowProps {
  entry: EngineeringEntry;
  index: number;
  delay: number;
  open: boolean;
  onToggle: () => void;
  reduce: boolean;
}

function LogRow({ entry, index, delay, open, onToggle, reduce }: RowProps) {
  const panelId = `log-panel-${entry.id}`;
  const buttonId = `log-button-${entry.id}`;

  return (
    <motion.li
      className="log__entry"
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10%' }}
      transition={{ duration: reduce ? 0.2 : 0.6, delay: reduce ? 0 : delay * 0.04 }}
    >
      {/* A plain <button> so Enter and Space work without any custom key
          handling, with aria-expanded / aria-controls doing the announcing. */}
      <button
        type="button"
        id={buttonId}
        className="log__trigger"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="log__index coord">{String(index).padStart(2, '0')}</span>
        <span className="log__meta coord">{entry.category}</span>
        <span className="log__title">{entry.title}</span>
        <span className="log__summary">{entry.summary}</span>
        <span className={`log__toggle ${open ? 'is-open' : ''}`} aria-hidden>
          <FiPlus />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={buttonId}
            className="log__body"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={reduce ? {} : { height: 'auto', opacity: 1 }}
            exit={reduce ? {} : { height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.35, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="log__bodyinner">
              <Field label="Problem" text={entry.problem} />
              <Field label="Context" text={entry.context} />
              <Field label="Investigation" text={entry.investigation} />
              <Field label="Decision" text={entry.decision} />
              <Field label="Result" text={entry.result} accent />
              <Field label="Trade-off" text={entry.tradeoffs} secondary />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function Field({
  label,
  text,
  accent,
  secondary,
}: {
  label: string;
  text: string;
  accent?: boolean;
  secondary?: boolean;
}) {
  return (
    <div className={`log__field ${accent ? 'is-accent' : ''} ${secondary ? 'is-secondary' : ''}`}>
      <h3 className="log__label">{label}</h3>
      <p className="log__text">{text}</p>
    </div>
  );
}
