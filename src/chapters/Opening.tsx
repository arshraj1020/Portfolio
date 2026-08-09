import { motion, useReducedMotion } from 'framer-motion';
import { FiArrowDown, FiGithub } from 'react-icons/fi';
import { getProfile } from '../api';
import { getLenis } from '../hooks/useLenis';
import './opening.css';

/**
 * The hero states the identity in real type. The particle field carries the
 * same name behind it as atmosphere, but the reader should not have to wait
 * for an animation — or decode a cloud of points — to learn who this is and
 * what he builds.
 */
export default function Opening() {
  const profile = getProfile();
  const reduce = useReducedMotion();

  // Lenis owns the scroll position, so a bare hash jump would fight it.
  const goTo = (selector: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    const target = document.querySelector(selector);
    if (!target) return;
    event.preventDefault();
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(target as HTMLElement);
    else target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  const rise = (delay: number) => ({
    initial: reduce ? { opacity: 0 } : { opacity: 0, y: 14 },
    animate: reduce ? { opacity: 1 } : { opacity: 1, y: 0 },
    transition: {
      delay: reduce ? 0 : delay,
      duration: reduce ? 0.3 : 1.1,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  });

  return (
    <section className="opening chapter" aria-label="Introduction">
      <div className="opening__inner">
        <motion.p className="eyebrow opening__eyebrow" {...rise(0.9)}>
          Portfolio · {new Date().getFullYear()}
        </motion.p>

        <motion.h1 className="opening__name" {...rise(1.05)}>
          {profile.name}
        </motion.h1>

        <motion.p className="opening__role" {...rise(1.2)}>
          Backend&nbsp;/ AI Engineer
        </motion.p>

        <motion.p className="opening__tag" {...rise(1.35)}>
          I build backend systems, AI applications, and computer-vision pipelines.
        </motion.p>

        <motion.div className="opening__actions" {...rise(1.5)}>
          <a className="btn btn--solid" href="#projects" onClick={goTo('#projects')}>
            View projects
          </a>
          <a
            className="btn btn--ghost"
            href={profile.socials.github}
            target="_blank"
            rel="noreferrer"
          >
            <FiGithub aria-hidden /> GitHub
          </a>
        </motion.div>
      </div>

      <motion.a
        className="opening__cue"
        href="#engineer"
        onClick={goTo('#engineer')}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: reduce ? 0 : 2, duration: 1.2 }}
        aria-label="Scroll to the next section"
      >
        <span className="coord">scroll</span>
        <FiArrowDown aria-hidden />
      </motion.a>
    </section>
  );
}
