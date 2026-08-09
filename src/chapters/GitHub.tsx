import { motion } from 'framer-motion';
import { FiArrowUpRight } from 'react-icons/fi';
import Reveal from '../components/Reveal';
import { github, profile } from '../data/content';
import ContribGrid from '../components/ContribGrid';
import './github.css';

/** A hand-built GitHub-inspired showcase — authentic data, custom motion. */
export default function GitHub() {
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
        {[
          [github.repoCount, 'repositories'],
          [github.followers, 'followers'],
          [github.following, 'following'],
        ].map(([v, l]) => (
          <Reveal key={l as string} className="gh__stat">
            <span className="gh__statv">{v}</span>
            <span className="coord">{l}</span>
          </Reveal>
        ))}
      </div>

      <Reveal delay={0.05}>
        <ContribGrid />
      </Reveal>

      <div className="gh__body">
        <div className="gh__langs">
          <h3 className="coord gh__subtitle">Languages</h3>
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
          <ul className="langlist">
            {github.languages.map((l) => (
              <li key={l.name}>
                <span className="dot" style={{ background: l.color }} /> {l.name}
                <span className="coord"> {l.share}%</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="gh__repos">
          <h3 className="coord gh__subtitle">Pinned & recent</h3>
          <div className="repos">
            {github.repos.map((r, i) => (
              <motion.a
                key={r.name}
                className="repo"
                href={`${profile.socials.github}/${r.name}`}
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
                  <span className="coord repo__upd">updated {r.updated}</span>
                </span>
              </motion.a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
