import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import * as THREE from 'three';
import ParticleField from './ParticleField';

/**
 * The persistent film camera + particle universe, fixed behind all content.
 *
 * NOTE: R3F renders its own wrapper <div> with INLINE styles
 * (position:relative; width:100%; height:100%; pointer-events:auto).
 * Inline styles beat any stylesheet rule, so the layout must be passed
 * through the `style` prop — R3F spreads it after its defaults.
 */
export default function Scene() {
  return (
    <Canvas
      id="scene-canvas"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 0,
        pointerEvents: 'none',
      }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0.2, 7.5], fov: 42 }}
      onCreated={({ gl }) => {
        gl.setClearColor(new THREE.Color('#060708'), 1);
      }}
    >
      {/* Scene fog is kept for any future material that opts into it, but note
          it does NOT affect the particle field: a raw ShaderMaterial ignores
          scene fog unless the fog chunks are compiled into it. Depth
          attenuation for the particles is done explicitly in the vertex
          shader via uFogNear / uFogFar. */}
      <fog attach="fog" args={['#060708', 6, 16]} />
      <Suspense fallback={null}>
        <ParticleField />
      </Suspense>
    </Canvas>
  );
}
