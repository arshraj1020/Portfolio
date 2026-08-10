import { lazy, Suspense } from 'react';
import { useLenis } from './hooks/useLenis';
import { useScrollDriver } from './hooks/useScrollProgress';
import { usePointerTracking } from './hooks/usePointer';

import Loader from './components/Loader';
import ProgressRail from './components/ProgressRail';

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

export default function App() {
  useLenis();
  useScrollDriver();
  usePointerTracking();

  return (
    <>
      <Loader />

      <Suspense fallback={null}>
        <Scene />
      </Suspense>

      <ProgressRail />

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
    </>
  );
}
