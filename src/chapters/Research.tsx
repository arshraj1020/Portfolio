import Reveal from '../components/Reveal';
import { motion } from 'framer-motion';
import './research.css';

// NOTE: still hardcoded here rather than in the content source. Moving it is
// tracked as debt in docs/portfolio-architecture.md §3.5 — it needs a diagram
// type of its own rather than being forced into the Project shape.
const pipeline = [
  { k: 'INPUT', label: 'Human demonstration', note: 'raw RGB video' },
  { k: 'DETECT', label: 'YOLOv8 · OpenCV', note: 'objects + segmentation' },
  { k: 'TRACK', label: 'Trajectory extraction', note: 'motion over time' },
  { k: 'ENCODE', label: 'PVI · ViViT · VideoMAE', note: 'action representation' },
  { k: 'ACT', label: 'Robot imitation', note: 'replicated task' },
];

/** Entering the lab: the imitation-learning pipeline drawn as a live diagram. */
export default function Research() {
  return (
    <section className="research chapter" aria-label="Research">
      <Reveal><p className="eyebrow">002 — Inside the lab</p></Reveal>
      <Reveal delay={0.05}>
        <h2 className="research__head">Research</h2>
      </Reveal>
      <Reveal delay={0.1}>
        <p className="research__lead">
          One thread runs through the work: turning messy real-world video into
          something a machine can act on. Detection and tracking give you objects,
          trajectories give you intent, and action recognition turns a human
          demonstration into an instruction a robot can follow.
        </p>
      </Reveal>
      <Reveal delay={0.125}>
        <p className="research__where coord">
          IIT Mandi · May – Jul 2026 · full role and outcomes in Experience
        </p>
      </Reveal>

      <div className="pipeline" role="list" aria-label="Robot imitation learning pipeline">
        {pipeline.map((stage, i) => (
          <motion.div
            key={stage.k}
            role="listitem"
            className="pipe"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-15%' }}
            transition={{ duration: 0.7, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }}
          >
            <span className="pipe__k coord">{stage.k}</span>
            <span className="pipe__label">{stage.label}</span>
            <span className="pipe__note">{stage.note}</span>
            {i < pipeline.length - 1 && <span className="pipe__arrow" aria-hidden />}
          </motion.div>
        ))}
      </div>

      {/* These two paragraphs used to restate the Experience bullets almost
          word for word — the same work appeared three times on one page. Each
          now answers a question the diagram and the Experience entry do not:
          why the representation is hard, and why several architectures were
          benchmarked rather than one chosen. */}
      <div className="research__threads">
        <Reveal className="thread">
          <h3 className="thread__h">Why the representation is the hard part</h3>
          <p className="thread__p">
            A robot cannot act on pixels. The pipeline exists to compress a
            demonstration down to the part that carries the action — which object
            moved, along what path — and Pixel Variance Images are one way of
            holding that without keeping the whole video.
          </p>
        </Reveal>
        <Reveal delay={0.1} className="thread">
          <h3 className="thread__h">Why benchmark instead of choosing</h3>
          <p className="thread__p">
            Transformer and CNN architectures make different bets about time.
            Running ViViT, VideoMAE, EfficientNet and VGG against the same
            segmentation task was the only way to find out which bet the data
            actually rewarded.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
