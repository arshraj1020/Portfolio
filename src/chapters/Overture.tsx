import Reveal from '../components/Reveal';
import { profile } from '../data/content';
import './overture.css';

/** After the name assembles, the human behind it is revealed through a mask. */
export default function Overture() {
  return (
    <section className="overture chapter" aria-label="Who">
      <div className="overture__grid">
        <div className="overture__text">
          <Reveal><p className="eyebrow">001 — The engineer</p></Reveal>
          <Reveal delay={0.05}>
            <h2 className="overture__head">
              I build systems that <em>see</em>, <em>hear</em>, and <em>learn</em>.
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="overture__body">
              I’m Arsh — a computer-science student working across computer vision,
              deep learning, and full-stack engineering. My work runs from robots that
              learn tasks by watching people, to models that pull clean speech out of noise.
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
