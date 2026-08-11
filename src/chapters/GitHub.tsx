import { motion } from 'framer-motion';
import { FiArrowUpRight } from 'react-icons/fi';
import Reveal from '../components/Reveal';
import { fetchGitHubSnapshot, getProfile, useResource } from '../api';
import type { ContributionStatus, GitHubSnapshot } from '../api';
import { ErrorState, Loading } from '../components/DataState';
import ContribGrid from '../components/ContribGrid';
import './github.css';

/**
 * GitHub showcase.
 *
 * In API mode every number on this screen came from GitHub within the last
 * cache window, fetched by the backend. In demo mode the repository list is
 * local and every volatile number is `—`.
 *
 * WHAT IS NOT HERE, AND WHY
 *
 *  - followers / following. Vanity metrics. They were previously rendered as
 *    two of the three headline statistics, which gave the most prominent
 *    position on the section to the least informative fact about the work.
 *
 * WHAT IS NOW HERE
 *
 * The contribution graph IS real. It comes from GitHub's authenticated
 * GraphQL API via the backend — the only source that is neither scraping nor
 * guesswork. When the backend has no token configured, GraphQL is unavailable
 * and the grid says so instead of drawing a convincing year.
 *
 * The browser never talks to api.github.com. It talks to our backend, which is
 * the only place a token could live without being public.
 */

/** Presentation only — a colour is not a fact, so a default is honest. */
const LANGUAGE_COLORS: Record<string, string> = {
  Java: '#C88A3A',
  Python: '#4B8BBE',
  JavaScript: '#E8C34A',
  TypeScript: '#5A9BD5',
  HTML: '#C36B4A',
  CSS: '#7A6BC4',
  'Jupyter Notebook': '#C88A3A',
  Shell: '#7FA05A',
};
const colorFor = (language: string | null) =>
  (language && LANGUAGE_COLORS[language]) || 'var(--line-strong)';

/**
 * Why the calendar is missing, said accurately.
 *
 * One generic sentence used to cover every cause, and it named the wrong one:
 * it told a reader with a perfectly good token that a token was needed. The
 * backend now reports which case it is, so each says something true.
 */
const CONTRIBUTION_NOTE: Record<Exclude<ContributionStatus, 'OK'>, string> = {
  NO_TOKEN:
    'Contribution activity comes from GitHub\u2019s authenticated GraphQL API. The backend has no token configured, so there is nothing to show here \u2014 rather than a year of squares that means nothing.',
  AUTH_FAILED:
    'GitHub rejected the configured token, so the contribution calendar could not be read. Everything else on this page came from the public API and is current.',
  RATE_LIMITED:
    'GitHub\u2019s rate limit is exhausted for now. The contribution calendar will return on its own shortly.',
  UNAVAILABLE:
    'GitHub could not be reached for the contribution calendar. Everything else on this page loaded normally.',
};

export default function GitHub() {
  const { state, reload } = useResource(fetchGitHubSnapshot, []);
  const profile = getProfile();

  return (
    <section className="gh chapter" aria-label="GitHub">
      <Reveal><p className="eyebrow">007 — The coding journey</p></Reveal>
      <div className="gh__top">
        <Reveal delay={0.05}>
          <div className="gh__id">
            <img className="gh__avatar" src="/portrait-dillywala.jpg" alt="Arsh Raj" loading="lazy" />
            <h2 className="gh__head">
              github / {state.status === 'success' ? state.data.username : 'arshraj1020'}
            </h2>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <a className="gh__visit" href={profile.socials.github} target="_blank" rel="noreferrer">
            Open profile <FiArrowUpRight />
          </a>
        </Reveal>
      </div>

      {state.status === 'loading' && <Loading label="GitHub activity" />}

      {/* A GitHub outage is not a portfolio outage: the section says so, offers
          a retry, and the rest of the page is untouched. */}
      {state.status === 'error' && (
        <ErrorState label="GitHub activity" error={state.error} onRetry={reload} />
      )}

      {state.status === 'success' && (
        <GitHubBody snapshot={state.data} />
      )}
    </section>
  );
}

function GitHubBody({ snapshot }: { snapshot: GitHubSnapshot }) {
  const { publicRepos, fetchedAt, languages, repositories, contributions } = snapshot;
  const status = snapshot.contributionsStatus;

  return (
    <>
      <div className="gh__stats">
        <Reveal className="gh__stat">
          <span className="gh__statv">{publicRepos ?? '—'}</span>
          <span className="coord">public repositories</span>
        </Reveal>
        <Reveal className="gh__stat" delay={0.05}>
          <span className="gh__statv">{repositories.length}</span>
          <span className="coord">shown below</span>
        </Reveal>
        <Reveal className="gh__stat" delay={0.1}>
          {/* Provenance, not decoration: it says how old the numbers beside it
              are, which is the only way a cached figure can be read honestly. */}
          <span className="gh__statv gh__statv--small">
            {fetchedAt ? new Date(fetchedAt).toLocaleString() : '—'}
          </span>
          <span className="coord">last synced with GitHub</span>
        </Reveal>
      </div>

      <Reveal delay={0.05}>
        <ContribGrid
          contributions={contributions}
          unavailableReason={
            status === 'OK' ? undefined : CONTRIBUTION_NOTE[status]
          }
        />
      </Reveal>

      {contributions && (
        <div className="gh__streaks">
          <Reveal className="gh__stat">
            <span className="gh__statv">{contributions.totalContributions}</span>
            <span className="coord">contributions in the past year</span>
          </Reveal>
          <Reveal className="gh__stat" delay={0.05}>
            <span className="gh__statv">{contributions.currentStreak}</span>
            <span className="coord">
              day{contributions.currentStreak === 1 ? '' : 's'} current streak
            </span>
          </Reveal>
          <Reveal className="gh__stat" delay={0.1}>
            <span className="gh__statv">{contributions.longestStreak}</span>
            <span className="coord">
              day{contributions.longestStreak === 1 ? '' : 's'} longest streak
            </span>
          </Reveal>
          <Reveal className="gh__stat" delay={0.15}>
            <span className="gh__statv">{contributions.activeDays}</span>
            <span className="coord">active days</span>
          </Reveal>
        </div>
      )}

      <div className="gh__body">
        <div className="gh__langs">
          <h3 className="coord gh__subtitle">Languages</h3>

          {languages.length > 0 ? (
            <>
              <div className="langbar" role="img" aria-label="Share of repositories by primary language">
                {languages.map((l) => (
                  <motion.span
                    key={l.name}
                    className="langbar__seg"
                    style={{ background: colorFor(l.name) }}
                    initial={{ width: 0 }}
                    whileInView={{ width: `${l.share}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                    title={`${l.name} — ${l.repoCount} repositories`}
                  />
                ))}
              </div>

              <ul className="langlist">
                {languages.map((l) => (
                  <li key={l.name}>
                    <span className="dot" style={{ background: colorFor(l.name) }} /> {l.name}
                    <span className="coord"> {l.share}%</span>
                  </li>
                ))}
              </ul>

              {/* The label matters more than the bar. This is a count of
                  repositories, NOT a percentage of code written — computing
                  that needs one extra GitHub request per repository, which the
                  rate limit will not support. Saying which one it is costs a
                  line; letting a reader assume the other would be a lie. */}
              <p className="coord gh__note">
                Share of public repositories by primary language — not a percentage of code
                written.
              </p>
            </>
          ) : (
            <p className="coord gh__note">
              Language breakdown is computed by the backend from the live GitHub API. Not
              available in demo mode.
            </p>
          )}
        </div>

        <div className="gh__repos">
          <h3 className="coord gh__subtitle">Recently updated</h3>
          <div className="repos">
            {repositories.map((r, i) => (
              <motion.a
                key={r.name}
                className="repo"
                href={r.htmlUrl}
                target="_blank"
                rel="noreferrer"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-8%' }}
                transition={{ duration: 0.6, delay: (i % 4) * 0.06 }}
                whileHover={{ y: -4 }}
              >
                <span className="repo__name">{r.name}</span>
                <span className="repo__desc">
                  {r.description ?? <span className="coord">No description on GitHub.</span>}
                </span>
                <span className="repo__meta">
                  {r.language && (
                    <>
                      <span className="dot" style={{ background: colorFor(r.language) }} />{' '}
                      {r.language}
                    </>
                  )}
                  {r.stars !== null && r.stars > 0 && <span className="coord">★ {r.stars}</span>}
                  {r.updatedAt !== null && (
                    <span className="coord repo__upd">
                      updated {new Date(r.updatedAt).toLocaleDateString()}
                    </span>
                  )}
                </span>
              </motion.a>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
