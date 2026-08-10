import Reveal from '../components/Reveal';
import Counter from '../components/Counter';
import { getAchievements, getCertifications, getEducation } from '../api';
import './achievements.css';

/** Numbers that count physically; then the credentials that back them. */
export default function Achievements() {
  const achievements = getAchievements();
  const education = getEducation();
  const certifications = getCertifications();

  return (
    <section className="ach chapter" aria-label="Achievements">
      <Reveal><p className="eyebrow">008 — What adds up</p></Reveal>

      <div className="ach__nums">
        {achievements.map((a, i) => (
          <Reveal key={a.label} delay={i * 0.06} className="ach__num">
            <span className="ach__val"><Counter value={a.value} suffix={a.suffix} /></span>
            <span className="ach__label">{a.label}</span>
          </Reveal>
        ))}
      </div>

      <hr className="rule ach__rule" />

      <div className="ach__cols">
        <div>
          <h3 className="coord ach__sub">Education</h3>
          {education.map((e) => (
            <Reveal key={e.school} className="ach__item">
              <div className="ach__itemhead">
                <span className="ach__school">{e.school}</span>
                <span className="coord">{e.period}</span>
              </div>
              <span className="ach__deg">{e.degree}</span>
              {/* `place` must render even when `detail` is empty — otherwise
                  schools without a CGPA line lose their location entirely. */}
              <span className="ach__detail">
                {[e.detail, e.place].filter(Boolean).join(' · ')}
              </span>
            </Reveal>
          ))}
        </div>
        <div>
          <h3 className="coord ach__sub">Certifications</h3>
          {certifications.map((c) => (
            <Reveal key={c.name} className="ach__item">
              <span className="ach__school">{c.name}</span>
              <span className="ach__detail">{c.by}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
