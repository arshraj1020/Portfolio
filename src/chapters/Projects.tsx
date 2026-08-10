import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FiArrowUpRight, FiGithub, FiLayers, FiPlay, FiX } from 'react-icons/fi';
import Reveal from '../components/Reveal';
import Overlay from '../components/Overlay';
import { EmptyState, ErrorState, Loading } from '../components/DataState';
import { fetchProjects, useResource, type PlaygroundId } from '../api';
// Manifest only — importing the architecture accessors here would drag the
// whole dataset onto the critical path.
import { hasArchitecture } from '../api/architecture-manifest';
import { getLenis } from '../hooks/useLenis';
import './projects.css';

// Lazily loaded: the demo is a self-contained application that most visitors
// will never open, so it must not sit in the initial bundle.
const VakilConnectPlayground = lazy(
  () => import('../playground/VakilConnectPlayground')
);
const ArchitectureViewer = lazy(() => import('../architecture/ArchitectureViewer'));

/** Each project is an object in the world; selecting one unfolds its case study. */
export default function Projects() {
  // Demo mode resolves immediately; API mode fetches GET /api/projects. The
  // component cannot tell which, and must not try.
  const { state, reload } = useResource(fetchProjects, []);
  const projects = state.status === 'success' ? state.data : [];

  const [open, setOpen] = useState<number | null>(null);
  const [playground, setPlayground] = useState<PlaygroundId | null>(null);
  // Held until the case study has finished animating out. Two elements with
  // aria-modal="true" must never be in the accessibility tree at once, and the
  // exit animation would otherwise overlap the demo opening.
  const [pendingPlayground, setPendingPlayground] = useState<PlaygroundId | null>(null);
  const [architecture, setArchitecture] = useState<string | null>(null);
  const [pendingArchitecture, setPendingArchitecture] = useState<string | null>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => setOpen(null), []);

  const openAt = (i: number) => {
    lastFocused.current = document.activeElement as HTMLElement | null;
    setOpen(i);
  };

  // Escape to close + lock background scroll (native AND Lenis) while open.
  useEffect(() => {
    if (open === null) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);

    const lenis = getLenis();
    lenis?.stop();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into the dialog so keyboard users aren't stranded behind it.
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 0);

    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      lenis?.start();
      lastFocused.current?.focus?.();
    };
  }, [open, close]);

  const active = open === null ? null : projects[open];

  return (
    <section id="projects" className="projects chapter" aria-label="Projects">
      <Reveal><p className="eyebrow">004 — Built things</p></Reveal>
      <Reveal delay={0.05}>
        <h2 className="projects__head">Selected work</h2>
      </Reveal>

      {state.status === 'loading' && <Loading label="projects" />}
      {state.status === 'error' && (
        <ErrorState label="the projects" error={state.error} onRetry={reload} />
      )}
      {state.status === 'success' && projects.length === 0 && <EmptyState label="projects" />}

      <div className="projects__list">
        {projects.map((p, i) => (
          <motion.button
            key={p.title}
            type="button"
            className={`objcard objcard--${p.form}`}
            onClick={() => openAt(i)}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-12%' }}
            transition={{ duration: 0.8, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -6 }}
            aria-label={`Open case study: ${p.title}`}
          >
            <span className="objcard__idx coord">{String(i + 1).padStart(2, '0')}</span>
            <span className="objcard__kind coord">{p.kind}</span>
            <span className="objcard__title">{p.title}</span>
            <span className="objcard__stack">
              {p.stack.slice(0, 4).map((s) => <span key={s} className="chip">{s}</span>)}
            </span>
            <span className="objcard__cue">Explore <FiArrowUpRight aria-hidden /></span>
          </motion.button>
        ))}
      </div>

      {/* Portalled to <body>: #content has z-index 2, which would otherwise trap
          the overlay beneath the progress rail (z-index 40). */}
      {createPortal(
        <AnimatePresence
          onExitComplete={() => {
            if (pendingPlayground) {
              setPlayground(pendingPlayground);
              setPendingPlayground(null);
            }
            if (pendingArchitecture) {
              setArchitecture(pendingArchitecture);
              setPendingArchitecture(null);
            }
          }}
        >
          {active && (
            <motion.div
              className="proj-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={close}
              role="dialog"
              aria-modal="true"
              aria-label={active.title}
            >
              <motion.article
                className="proj-detail"
                /* This element is the scroll container (max-height + overflow-y).
                   `lenis.stop()` makes Lenis call preventDefault() on EVERY wheel
                   and touchmove in the document, which cancels native scrolling
                   here too. Lenis checks the composed path for this attribute and
                   returns *before* that preventDefault, so marking the container
                   is what lets it scroll while the page stays locked. */
                data-lenis-prevent
                initial={{ y: 40, opacity: 0, scale: 0.98 }}
                animate={{ y: 0, opacity: 1, scale: 1 }}
                exit={{ y: 20, opacity: 0 }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  ref={closeRef}
                  type="button"
                  className="proj-detail__close"
                  onClick={close}
                  aria-label="Close case study"
                >
                  <FiX />
                </button>

                <p className="coord">{active.kind} · {active.period}</p>
                <h3 className="proj-detail__title">{active.title}</h3>

                <div className="proj-detail__grid">
                  <div>
                    <h4 className="proj-detail__label">The problem</h4>
                    <p className="proj-detail__text">{active.problem}</p>
                    <h4 className="proj-detail__label">The approach</h4>
                    <p className="proj-detail__text">{active.solution}</p>
                  </div>
                  <div>
                    <h4 className="proj-detail__label">What it does</h4>
                    <ul className="proj-detail__points">
                      {active.highlights.map((h) => <li key={h}>{h}</li>)}
                    </ul>
                    <h4 className="proj-detail__label">Stack</h4>
                    <div className="proj-detail__stack">
                      {active.stack.map((s) => <span key={s} className="chip">{s}</span>)}
                    </div>
                  </div>
                </div>

                <div className="proj-detail__actions">
                  {active.playground && (
                    <button
                      type="button"
                      className="proj-detail__demo"
                      onClick={() => {
                        // Swap rather than stack: nested dialogs make Escape
                        // ambiguous and focus management fragile. The demo opens
                        // once this modal's exit completes.
                        setPendingPlayground(active.playground!);
                        close();
                      }}
                    >
                      <FiPlay /> Open interactive demo
                    </button>
                  )}

                  {hasArchitecture(active.architecture) && (
                    <button
                      type="button"
                      className="proj-detail__arch"
                      onClick={() => {
                        setPendingArchitecture(active.architecture!);
                        close();
                      }}
                    >
                      <FiLayers /> Explore architecture
                    </button>
                  )}

                  {active.github && (
                    <a className="proj-detail__link" href={active.github} target="_blank" rel="noreferrer">
                      <FiGithub /> View on GitHub <FiArrowUpRight />
                    </a>
                  )}
                </div>
              </motion.article>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      <Overlay
        open={playground === 'vakilconnect'}
        onClose={() => setPlayground(null)}
        label="VakilConnect interactive demo"
      >
        <Suspense fallback={<p className="pg__state coord">Loading demo…</p>}>
          <VakilConnectPlayground onClose={() => setPlayground(null)} />
        </Suspense>
      </Overlay>

      <Overlay
        open={architecture !== null}
        onClose={() => setArchitecture(null)}
        label="Architecture viewer"
      >
        <Suspense fallback={<p className="arc__panelempty coord">Loading architecture…</p>}>
          <ArchitectureViewer
            projectId={architecture ?? undefined}
            onClose={() => setArchitecture(null)}
          />
        </Suspense>
      </Overlay>
    </section>
  );
}
