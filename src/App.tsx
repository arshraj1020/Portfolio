import { lazy, Suspense, useRef } from 'react';
import { FiUser } from 'react-icons/fi';
import { useLenis } from './hooks/useLenis';
import { useScrollDriver } from './hooks/useScrollProgress';
import { usePointerTracking } from './hooks/usePointer';
import { useRecruiterMode } from './hooks/useRecruiterMode';

import Loader from './components/Loader';
import ProgressRail from './components/ProgressRail';
import './components/recruitertoggle.css';

import Opening from './chapters/Opening';
import Overture from './chapters/Overture';
import Research from './chapters/Research';
import Skills from './chapters/Skills';
import Projects from './chapters/Projects';
import Experience from './chapters/Experience';
import GitHub from './chapters/GitHub';
import Achievements from './chapters/Achievements';
import Contact from './chapters/Contact';

// The 3D scene is heavy — load it lazily so first paint stays instant.
const Scene = lazy(() => import('./three/Scene'));

// The engineering log carries ~12 KB of prose. Measured eagerly it cost 5.9 KB
// gzip on the critical path — more than the entire architecture viewer — for a
// chapter two thirds of the way down the page. The fallback is a real <section>
// with the same class, so the page height and the landmark order are correct
// before the chunk arrives and nothing shifts when it does.
const EngineeringLog = lazy(() => import('./chapters/EngineeringLog'));

// Most visitors never switch modes, so it stays off the critical path.
const RecruiterMode = lazy(() => import('./recruiter/RecruiterMode'));

export default function App() {
  useLenis();
  useScrollDriver();
  usePointerTracking();

  const triggerRef = useRef<HTMLButtonElement>(null);
  const { active: recruiter, enter, exit } = useRecruiterMode(triggerRef);

  return (
    <>
      <Loader />

      <Suspense fallback={null}>
        <Scene />
      </Suspense>

      {/* Portfolio chrome is hidden in recruiter mode — the rail tracks chapter
          progress that no longer applies. */}
      {!recruiter && <ProgressRail />}

      {!recruiter && (
        <button
          ref={triggerRef}
          type="button"
          className="modetoggle"
          onClick={() => enter()}
        >
          <FiUser aria-hidden />
          Recruiter mode
        </button>
      )}

      {recruiter ? (
        <Suspense fallback={<main className="rec" aria-busy="true" />}>
          <RecruiterMode onExit={() => exit()} onExitTo={(sel) => exit(sel)} />
        </Suspense>
      ) : (
        <main id="content">
          <Opening />
          <Overture />
          <Research />
          <Skills />
          <Projects />
          <Suspense fallback={<section className="log chapter" aria-label="Engineering log" />}>
            <EngineeringLog />
          </Suspense>
          <Experience />
          <GitHub />
          <Achievements />
          <Contact />
        </main>
      )}
    </>
  );
}
