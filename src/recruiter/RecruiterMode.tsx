import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { FiArrowLeft, FiArrowUpRight, FiExternalLink, FiLayers, FiPlay } from 'react-icons/fi';
import Overlay from '../components/Overlay';
import { fetchRecruiterSummary, getProfile, hasArchitecture, useResource } from '../api';
import { ErrorState, Loading } from '../components/DataState';
import './recruiter.css';

const VakilConnectPlayground = lazy(() => import('../playground/VakilConnectPlayground'));
const ArchitectureViewer = lazy(() => import('../architecture/ArchitectureViewer'));

interface Props {
  /** Leave recruiter mode. Focus restoration is handled by the caller. */
  onExit: () => void;
  /** Leave recruiter mode and scroll the portfolio to a section. */
  onExitTo: (selector: string) => void;
}

/**
 * Recruiter Mode.
 *
 * NOT a dialog. No `aria-modal`, no focus trap, no scroll lock, no second
 * scroll container — it is a view swapped into the normal document flow, so
 * the page scrolls the way every other page does and browser find-in-page,
 * zoom and screen-reader browse mode all keep working.
 *
 * Every fact rendered here is derived from the same data the portfolio uses;
 * there is no second copy of the résumé, the projects or the log. The two
 * deep experiences — the demo and the architecture viewer — are the SAME lazy
 * components the Projects chapter mounts, not reimplementations.
 */
export default function RecruiterMode({ onExit, onExitTo }: Props) {
  // One request in API mode (GET /api/recruiter); assembled locally in demo
  // mode. Either way the component sees the same shape.
  const { state, reload } = useResource(fetchRecruiterSummary, []);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const [playground, setPlayground] = useState<string | null>(null);
  const [architecture, setArchitecture] = useState<string | null>(null);

  // Focus the heading so keyboard and screen-reader users start at the top of
  // the new view rather than wherever the trigger happened to be.
  //
  // Keyed to state.status, not to mount: the heading is remounted when the
  // request settles, so a mount-only effect would focus the placeholder
  // heading that is then replaced — leaving focus on <body>.
  useEffect(() => {
    headingRef.current?.focus();
  }, [state.status]);

  if (state.status !== 'success') {
    return (
      <main className="rec" id="recruiter-mode" aria-labelledby="rec-name">
        <div className="rec__inner">
          <button type="button" className="rec__back" onClick={onExit}>
            <FiArrowLeft aria-hidden /> Back to portfolio
          </button>
          <h1 className="rec__name" id="rec-name" tabIndex={-1} ref={headingRef}>
            Recruiter view
          </h1>
          {state.status === 'loading' ? (
            <Loading label="profile" />
          ) : (
            <ErrorState label="the profile" error={state.error} onRetry={reload} />
          )}
        </div>
      </main>
    );
  }

  const {
    name,
    headline,
    location,
    email,
    links,
    competencies,
    featuredProjects: projects,
    engineeringHighlights: highlights,
  } = state.data;

  const demoProject = projects.find((p) => p.playground);
  const archProject = projects.find((p) => hasArchitecture(p.architecture));

  return (
    <main className="rec" id="recruiter-mode" aria-labelledby="rec-name">
      <div className="rec__inner">
        <button type="button" className="rec__back" onClick={onExit}>
          <FiArrowLeft aria-hidden /> Back to portfolio
        </button>

        {/* ---------------- identity ---------------- */}
        <header className="rec__id">
          <p className="eyebrow">Recruiter view</p>
          <h1 className="rec__name" id="rec-name" tabIndex={-1} ref={headingRef}>
            {name}
          </h1>
          <p className="rec__role">{headline}</p>
          {/* Same sentence the hero shows.
              Read from the local profile rather than the summary: `tagline` is
              not on RecruiterSummary, and adding it would change the backend
              DTO contract. Profile has no endpoint and stays local in both
              modes by design, exactly as the hero and contact chapters use it. */}
          <p className="rec__pitch">
            {getProfile().tagline} Final-year B.Tech CSE (AI &amp; ML), based in {location}.
          </p>

          <nav className="rec__links" aria-label="Profile and contact links">
            {links.map((l) => (
              <a
                key={l.label}
                className="rec__link"
                href={l.href}
                {...(l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
              >
                {l.label}
                {l.external && <FiArrowUpRight aria-hidden />}
              </a>
            ))}
          </nav>
        </header>

        {/* ---------------- competencies ---------------- */}
        <section className="rec__block" aria-labelledby="rec-core">
          <h2 className="rec__h" id="rec-core">
            Core engineering
          </h2>
          <ul className="rec__comps">
            {competencies.map((c) => (
              <li className="rec__comp" key={c.group}>
                <h3 className="rec__compname">{c.group}</h3>
                <p className="rec__compskills">{c.skills.join(' · ')}</p>
                {/* Evidence, not a rating: which real projects use this. */}
                <p className="rec__evidence coord">Used in — {c.evidence.join(', ')}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------------- projects ---------------- */}
        <section className="rec__block" aria-labelledby="rec-projects">
          <h2 className="rec__h" id="rec-projects">
            Selected projects
          </h2>
          <ul className="rec__projects">
            {projects.map((p) => (
              <li className="rec__project" key={p.title}>
                <div className="rec__projhead">
                  <h3 className="rec__projname">{p.title}</h3>
                  <span className="coord">{p.kind}</span>
                </div>
                <p className="rec__projstack coord">{p.stack.join(' · ')}</p>
                <p className="rec__projhi">{p.highlights[0]}</p>
                <div className="rec__projlinks">
                  {p.github && (
                    <a href={p.github} target="_blank" rel="noreferrer" className="rec__small">
                      Code <FiExternalLink aria-hidden />
                    </a>
                  )}
                  {p.live && (
                    <a href={p.live} target="_blank" rel="noreferrer" className="rec__small">
                      Live <FiExternalLink aria-hidden />
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------------- proof ---------------- */}
        <section className="rec__block" aria-labelledby="rec-proof">
          <h2 className="rec__h" id="rec-proof">
            Engineering proof
          </h2>

          <div className="rec__proof">
            {archProject && (
              <div className="rec__card">
                <h3 className="rec__cardname">Architecture</h3>
                <p className="rec__cardtext">
                  How {archProject.title} is actually put together — system, authentication
                  and booking flows, with every component marked implemented or planned.
                </p>
                <button
                  type="button"
                  className="rec__action"
                  onClick={() => setArchitecture(archProject.architecture!)}
                >
                  <FiLayers aria-hidden /> Explore architecture
                </button>
              </div>
            )}

            {demoProject && (
              <div className="rec__card">
                <h3 className="rec__cardname">Interactive demo</h3>
                <p className="rec__cardtext">
                  Search, filter, open a profile and book a consultation against the{' '}
                  {demoProject.title} contract. Sample data, real interaction.
                </p>
                <button
                  type="button"
                  className="rec__action"
                  onClick={() => setPlayground(demoProject.playground!)}
                >
                  <FiPlay aria-hidden /> Try the demo
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ---------------- engineering log ---------------- */}
        <section className="rec__block" aria-labelledby="rec-log">
          <h2 className="rec__h" id="rec-log">
            How I debug
          </h2>
          <ul className="rec__highlights">
            {highlights.map((h) => (
              <li className="rec__highlight" key={h.id}>
                <span className="coord rec__hcat">{h.category}</span>
                <p className="rec__htitle">{h.title}</p>
                <p className="rec__hsummary">{h.summary}</p>
              </li>
            ))}
          </ul>
          <button type="button" className="rec__action" onClick={() => onExitTo('#engineering')}>
            View the full engineering log
          </button>
        </section>

        {/* ---------------- contact ---------------- */}
        <section className="rec__block rec__block--last" aria-labelledby="rec-contact">
          <h2 className="rec__h" id="rec-contact">
            Contact
          </h2>
          <a className="rec__email" href={`mailto:${email}`}>
            {email}
          </a>
          <p className="coord rec__note">
            Open to backend and AI/ML roles. Fastest response by email.
          </p>
          <button type="button" className="rec__back rec__back--foot" onClick={onExit}>
            <FiArrowLeft aria-hidden /> Back to the full portfolio
          </button>
        </section>
      </div>

      {/* The same components the Projects chapter mounts — same chunks, no copy. */}
      <Overlay
        open={playground !== null}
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
    </main>
  );
}
