import { motion } from 'framer-motion';
import Reveal from '../components/Reveal';
import { getExperience } from '../api';
import './experience.css';

/** Each role is a memory: a world phrase, then the work, before dissolving on. */
export default function Experience() {
  const experience = getExperience();

  return (
    <section className="exp chapter" aria-label="Experience">
      <Reveal><p className="eyebrow">006 — Rooms I’ve worked in</p></Reveal>
      <Reveal delay={0.05}>
        <h2 className="exp__head">Experience</h2>
      </Reveal>

      <div className="exp__stream">
        {experience.map((e, i) => (
          <motion.article
            key={e.org}
            className="memory"
            initial={{ opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-18%' }}
            transition={{ duration: 0.9, delay: i * 0.05, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="memory__world">— {e.world}</p>
            <div className="memory__head">
              <div>
                <h3 className="memory__role">{e.role}</h3>
                <p className="memory__org">{e.org} · {e.place}</p>
              </div>
              <span className="memory__period coord">{e.period}</span>
            </div>
            <p className="memory__summary">{e.summary}</p>
            <ul className="memory__points">
              {e.points.map((pt) => <li key={pt}>{pt}</li>)}
            </ul>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
