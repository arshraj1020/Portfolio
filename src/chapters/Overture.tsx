import Reveal from '../components/Reveal';
import { getProfile } from '../api';
import './overture.css';

/** After the name assembles, the human behind it is revealed through a mask. */
export default function Overture() {
  const profile = getProfile();

  return (
    <section id="engineer" className="overture chapter" aria-label="Who">
      <div className="overture__grid">
        <div className="overture__text">
          <Reveal><p className="eyebrow">001 — The engineer</p></Reveal>
          <Reveal delay={0.05}>
            <h2 className="overture__head">
              I build systems that <em>hold up</em>, <em>see</em>, and <em>learn</em>.
            </h2>
          </Reveal>
          {/* The hero states the positioning. This section's job is the part a
              one-liner cannot carry: how the two halves of the work connect,
              and what is being built now. It must not restate the tagline. */}
          <Reveal delay={0.1}>
            <p className="overture__body">
              I came to software through AI and machine learning, and stayed for the
              part underneath it — schemas, authorization, migrations, the code that
              has to be right when nobody is watching. Computer vision taught me to
              distrust output I cannot trace; backend work is where that habit pays.
            </p>
          </Reveal>
          <Reveal delay={0.125}>
            <p className="overture__body overture__body--now">
              Currently building VakilConnect, a Spring Boot and PostgreSQL platform
              with role-based access and a Flyway-managed schema, and finishing a
              B.Tech in CSE (AI &amp; ML) at VIT Bhopal.
            </p>
          </Reveal>
          <Reveal delay={0.15}>
            <ul className="overture__roles">
              {profile.roles.map((r) => (
                <li key={r} className="overture__role">
                  <span className="coord">·</span> {r}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="overture__portrait">
          <figure className="portrait">
            <img src="/portrait-pillar.jpg" alt="Arsh Raj" loading="lazy" />
            <figcaption className="coord">Arsh Raj · {profile.location}</figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}
