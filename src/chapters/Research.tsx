import Reveal from '../components/Reveal';
import { motion } from 'framer-motion';
import './research.css';

const pipeline = [
  { k: 'INPUT', label: 'Human demonstration', note: 'raw RGB video' },
  { k: 'DETECT', label: 'YOLOv8 · MediaPipe', note: 'objects + hand pose' },
  { k: 'TRACK', label: 'Trajectory segmentation', note: 'motion over time' },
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
          Two threads run through the work: teaching robots to imitate people from
          video, and teaching models to hear through noise. Both start with a messy
          real-world signal and end with something a machine can act on.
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

      <div className="research__threads">
        <Reveal className="thread">
          <h3 className="thread__h">Robot imitation learning</h3>
          <p className="thread__p">
            A framework that lets robots replicate human manipulation tasks from visual
            demonstrations — detection, hand-pose estimation, and trajectory segmentation
            feeding Pixel Variance Images for action recognition. Co-authored manuscript in
            preparation.
          </p>
        </Reveal>
        <Reveal delay={0.1} className="thread">
          <h3 className="thread__h">Speech enhancement · IIT Mandi</h3>
          <p className="thread__p">
            CNN, RNN, and Autoencoder architectures for speech denoising. Audio preprocessing
            via STFT and spectrograms; quality measured with SNR, PESQ, and other objective
            metrics.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
