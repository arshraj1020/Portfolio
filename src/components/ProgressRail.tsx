import { useProgress } from '../hooks/useScrollProgress';
import './progressrail.css';

const chapters = ['Intro', 'Engineer', 'Research', 'Skills', 'Work', 'Log', 'Experience', 'GitHub', 'Numbers', 'Contact'];

/** A quiet film-strip rail marking progress through the chapters. */
export default function ProgressRail() {
  const p = useProgress();
  return (
    <nav className="rail" aria-label="Reading progress" aria-hidden>
      <span className="rail__label coord">{String(Math.round(p * 100)).padStart(2, '0')}</span>
      <div className="rail__track">
        <div className="rail__fill" style={{ height: `${p * 100}%` }} />
        {chapters.map((c, i) => (
          <span
            key={c}
            className="rail__tick"
            style={{ top: `${(i / (chapters.length - 1)) * 100}%` }}
          />
        ))}
      </div>
    </nav>
  );
}
