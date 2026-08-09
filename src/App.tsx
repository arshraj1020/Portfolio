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
        <Experience />
        <GitHub />
        <Achievements />
        <Contact />
      </main>
    </>
  );
}
