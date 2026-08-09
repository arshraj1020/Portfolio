import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sampleText, sphereField, scatterField } from './sampleText';
import { particleVertex, particleFragment } from './particleShaders';
import { scrollStore } from '../hooks/useScrollProgress';
import { pointer, easePointer } from '../hooks/usePointer';

interface Props { count?: number; }

/**
 * One continuous particle system for the entire page.
 * Scroll progress drives: reveal -> assemble name -> hold -> dissolve.
 */
export default function ParticleField({ count = 6500 }: Props) {
  const points = useRef<THREE.Points>(null);
  const { size } = useThree();
  const mobile = size.width < 720;
  const N = mobile ? Math.floor(count * 0.5) : count;

  // The name is sampled from a <canvas> using the display font. On first render
  // 'Fraunces' usually hasn't loaded yet, so the glyphs would be sampled from
  // the Georgia fallback and the name would assemble in the wrong shape.
  // Re-sample once webfonts are ready.
  const [fontsReady, setFontsReady] = useState(() => !('fonts' in document));
  useEffect(() => {
    if (!('fonts' in document)) return;
    let alive = true;
    document.fonts.ready.then(() => { if (alive) setFontsReady(true); });
    return () => { alive = false; };
  }, []);

  const { geometry, uniforms } = useMemo(() => {
    const sphere = sphereField(N, 3.2);
    const name = sampleText('ARSH RAJ', N, {
      font: mobile
        ? `600 120px 'Fraunces', Georgia, serif`
        : `600 168px 'Fraunces', Georgia, serif`,
    });
    const scatter = scatterField(N, 9);
    const seeds = new Float32Array(N);
    for (let i = 0; i < N; i++) seeds[i] = Math.random();

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sphere, 3));
    g.setAttribute('aName', new THREE.BufferAttribute(name, 3));
    g.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    g.computeBoundingSphere();

    const u = {
      uTime: { value: 0 },
      uMorphA: { value: 0 },
      uMorphB: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uPointerStrength: { value: 0.18 },
      uSize: { value: mobile ? 2.4 : 3.0 },
      uReveal: { value: 0 },
      uColorCore: { value: new THREE.Color('#eaf4fb') },
      uColorEdge: { value: new THREE.Color('#5f9fc4') },
    };
    return { geometry: g, uniforms: u };
    // `fontsReady` is intentionally a dependency even though it is not read in
    // here. sampleText() measures glyphs off a 2D canvas, so the result depends
    // on which font is actually loaded at call time — an invisible input that
    // the linter cannot see. Removing it would leave the name permanently
    // sampled from the Georgia fallback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [N, mobile, fontsReady]);

  // Free the old GPU buffers when the geometry is rebuilt (breakpoint cross,
  // font load) and on unmount — otherwise every rebuild leaks VRAM.
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state, delta) => {
    easePointer();
    const p = scrollStore.progress;
    const u = uniforms;
    // Clamp delta: after a background tab or a long stall, delta can be huge
    // and the eased values would snap instead of settle.
    u.uTime.value += Math.min(delta, 0.1);

    // Reveal quickly in the first sliver of scroll (and a touch at load).
    const reveal = THREE.MathUtils.clamp(p / 0.04 + 0.15, 0, 1);
    u.uReveal.value += (reveal - u.uReveal.value) * 0.08;

    // Assemble the name across 3%..15% of the page.
    const a = THREE.MathUtils.smoothstep(p, 0.03, 0.15);
    u.uMorphA.value += (a - u.uMorphA.value) * 0.09;

    // Dissolve to scatter across 82%..100% (the contact chapter).
    const b = THREE.MathUtils.smoothstep(p, 0.82, 1.0);
    u.uMorphB.value += (b - u.uMorphB.value) * 0.09;

    u.uPointer.value.set(pointer.x, pointer.y);

    // Cinematic camera: gentle rotation + parallax, eased, never dizzying.
    const cam = state.camera;
    const targetX = pointer.x * 0.5;
    const targetY = pointer.y * 0.35 + THREE.MathUtils.lerp(0.2, -0.6, p);
    cam.position.x += (targetX - cam.position.x) * 0.03;
    cam.position.y += (targetY - cam.position.y) * 0.03;
    cam.position.z = THREE.MathUtils.lerp(7.5, 6.2, THREE.MathUtils.smoothstep(p, 0, 0.15));
    cam.lookAt(0, 0, 0);

    if (points.current) points.current.rotation.y = Math.sin(u.uTime.value * 0.05) * 0.15 * (1 - a);
  });

  return (
    <points ref={points} geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={particleVertex}
        fragmentShader={particleFragment}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
