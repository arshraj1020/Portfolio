import { motion } from 'framer-motion';
import Reveal from '../components/Reveal';
import { getSkillGroups, getSkillsByGroup } from '../api';
import './skills.css';

/** No bars, no percentages. Each tool is named by what it does in the work. */
export default function Skills() {
  // Derived from the data rather than hardcoded, so adding a skill in a new
  // group cannot silently drop it from the page.
  const groups = getSkillGroups();

  return (
    <section className="skills chapter" aria-label="Skills">
      <Reveal><p className="eyebrow">003 — Instruments</p></Reveal>
      <Reveal delay={0.05}>
        <h2 className="skills__head">The toolkit, by what it does.</h2>
      </Reveal>

      <div className="skills__cols">
        {groups.map((g) => (
          <div className="skills__group" key={g}>
            <h3 className="skills__gtitle coord">{g}</h3>
            <ul className="skills__list">
              {getSkillsByGroup(g).map((s, i) => (
                <motion.li
                  key={s.name}
                  className="skill"
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: '-10%' }}
                  transition={{ duration: 0.5, delay: i * 0.05 }}
                >
                  <span className="skill__name">{s.name}</span>
                  <span className="skill__does">{s.does}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
