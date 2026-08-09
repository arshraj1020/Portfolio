import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import './loader.css';

/** Complete black, then one point of light — before content fades up. */
export default function Loader() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 1600);
    return () => clearTimeout(t);
  }, []);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="loader"
          aria-hidden
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: 'easeInOut' }}
        >
          <motion.span
            className="loader__dot"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: [0, 1, 1.4], opacity: [0, 1, 0.9] }}
            transition={{ duration: 1.4, times: [0, 0.5, 1], ease: 'easeInOut' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
