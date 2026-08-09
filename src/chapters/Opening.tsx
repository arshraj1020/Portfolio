import { motion } from 'framer-motion';
import { getProfile } from '../api';
import './opening.css';

/**
 * The name itself is assembled by particles in the 3D layer.
 * This DOM chapter is deliberately sparse: a first breath, then a cue to scroll.
 */
export default function Opening() {
  const profile = getProfile();

  return (
    <section className="opening chapter" aria-label="Introduction">
      <div className="opening__inner">
        <motion.p
          className="eyebrow opening__eyebrow"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4, duration: 1.6 }}
        >
          Portfolio · {new Date().getFullYear()}
        </motion.p>

        {/* Accessible name for SEO/screen readers; visually the particles carry it. */}
        <h1 className="opening__sr">{profile.name}</h1>

        <motion.p
          className="opening__tag"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.0, duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {profile.tagline}
        </motion.p>
      </div>

      <motion.div
        className="opening__cue"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.6, duration: 1.4 }}
      >
        <span className="coord">scroll to begin</span>
        <span className="opening__line" />
      </motion.div>
    </section>
  );
}
