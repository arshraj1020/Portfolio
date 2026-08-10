import { motion } from 'framer-motion';
import { FiGithub, FiLinkedin, FiMail, FiCode, FiInstagram } from 'react-icons/fi';
import { getProfile } from '../api';
import './contact.css';

/** The universe dissolves (particles scatter in the 3D layer). One point remains. */
export default function Contact() {
  const profile = getProfile();
  const links = [
    { icon: <FiMail />, label: profile.email, href: `mailto:${profile.email}`, primary: true },
    { icon: <FiGithub />, label: 'github.com/arshraj1020', href: profile.socials.github },
    { icon: <FiLinkedin />, label: 'in/arsh-raj', href: profile.socials.linkedin },
    { icon: <FiCode />, label: 'leetcode/arshraj1020', href: profile.socials.leetcode },
    { icon: <FiInstagram />, label: '@__arsh_raj', href: profile.socials.instagram },
  ];

  return (
    <section className="contact chapter" aria-label="Contact">
      <div className="contact__bg" aria-hidden>
        <img src="/portrait-fountain.jpg" alt="" loading="lazy" />
      </div>
      <div className="contact__point" aria-hidden />
      <motion.p
        className="eyebrow"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1 }}
      >
        009 — The one point that remains
      </motion.p>

      <motion.h2
        className="contact__head"
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      >
        Let’s build something<br />that learns.
      </motion.h2>

      <p className="contact__sub">
        Open to research collaborations, AI/ML roles, and interesting problems in
        vision and learning. The fastest way to reach me is email.
      </p>

      <a className="contact__primary" href={`mailto:${profile.email}`}>
        <FiMail /> {profile.email}
      </a>

      <ul className="contact__links">
        {links.filter((l) => !l.primary).map((l) => (
          <li key={l.href}>
            <a href={l.href} target="_blank" rel="noreferrer">
              {l.icon} <span>{l.label}</span>
            </a>
          </li>
        ))}
      </ul>

      <footer className="contact__footer coord">
        <span>Arsh Raj · {profile.location}</span>
        <span>Built with React · Three.js · WebGL</span>
      </footer>
    </section>
  );
}
