import { motion } from 'framer-motion';
import { FiArrowUpRight } from 'react-icons/fi';
import Reveal from '../components/Reveal';
import { getGitHubProfile, getProfile } from '../api';
import ContribGrid from '../components/ContribGrid';
import './github.css';

/**
 * GitHub showcase.
 *
 * Repository names and descriptions are stable and shown directly. Everything
 * that changes over time — counts, language shares, last-updated timestamps,
 * the contribution graph — is nullable and renders an explicit "pending"
 * state until the live integration supplies it. Nothing here is a stand-in
 * number.
 */
export default function GitHub() {
  const github = getGitHubProfile();
  const profile = getProfile();

  const stats: Array<[number | null, string]> = [
    [github.repoCount, 'repositories'],
    [github.followers, 'followers'],
    [github.following, 'following'],
  ];

  const hasLanguageShares = github.languages.every((l) => l.share !== null);

  return (
    <section className="gh chapter" aria-label="GitHub">
      <Reveal><p className="eyebrow">006 — The coding journey</p></Reveal>
      <div className="gh__top">
        <Reveal delay={0.05}>
          <div className="gh__id">
            <img className="gh__avatar" src="/portrait-dillywala.jpg" alt="Arsh Raj" loading="lazy" />
            <h2 className="gh__head">github / {github.handle}</h2>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <a className="gh__visit" href={profile.socials.github} target="_blank" rel="noreferrer">
            Open profile <FiArrowUpRight />
          </a>
        </Reveal>
      </div>

      <div className="gh__stats">
        {stats.map(([value, label]) => (
          <Reveal key={label} className="gh__stat">
            <span className="gh__statv">{value ?? '—'}</span>
            <span className="coord">{label}</span>
          </Reveal>
        ))}
      </div>

      <Reveal delay={0.05}>
        <ContribGrid weeks={github.contributions} />
      </Reveal>

      <div className="gh__body">
        <div className="gh__langs">
          <h3 className="coord gh__subtitle">Languages</h3>

          {/* The proportional bar needs real percentages. Without them it would
              be decoration masquerading as data, so it is simply not rendered. */}
          {hasLanguageShares && (
            <div className="langbar" role="img" aria-label="Language distribution">
              {github.languages.map((l) => (
                <motion.span
                  key={l.name}
                  className="langbar__seg"
                  style={{ background: l.color }}
                  initial={{ width: 0 }}
                  whileInView={{ width: `${l.share}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                  title={`${l.name} ${l.share}%`}
                />
              ))}
            </div>
          )}

          <ul className="langlist">
            {github.languages.map((l) => (
              <li key={l.name}>
                <span className="dot" style={{ background: l.color }} /> {l.name}
                {l.share !== null && <span className="coord"> {l.share}%</span>}
              </li>
            ))}
          </ul>
        </div>

        <div className="gh__repos">
          <h3 className="coord gh__subtitle">Pinned &amp; recent</h3>
          <div className="repos">
            {github.repos.map((r, i) => (
              <motion.a
                key={r.name}
                className="repo"
                href={r.url}
                target="_blank"
                rel="noreferrer"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-8%' }}
                transition={{ duration: 0.6, delay: (i % 4) * 0.06 }}
                whileHover={{ y: -4 }}
              >
                <span className="repo__name">{r.name}</span>
                <span className="repo__desc">{r.desc}</span>
                <span className="repo__meta">
                  <span className="dot" style={{ background: r.color }} /> {r.lang}
                  {r.stars !== null && <span className="coord">★ {r.stars}</span>}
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
    </section>
  );
}
