import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useReducedMotion } from 'framer-motion';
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
      uSize: { value: mobile ? 1.8 : 2.4 },
      uReveal: { value: 0 },
      uIntensity: { value: 1 },
      uDrift: { value: 1 },
      // Depth range roughly matches the camera dolly (z 7.5 -> 6.2) so the far
      // half of the field falls away instead of reading as a flat wall.
      uFogNear: { value: 5.5 },
      uFogFar: { value: 15.0 },
      // Cooled from near-white. Additive blending already pushes dense areas
      // toward white; starting there guaranteed glare.
      uColorCore: { value: new THREE.Color('#c7dced') },
      uColorEdge: { value: new THREE.Color('#4d7f9c') },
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

  // Under reduced motion the field becomes a still image: no ambient drift, no
  // cursor parallax, no idle rotation. The scroll-driven morphs remain, because
  // they are how the composition changes between chapters rather than
  // decoration — but they are also driven by the reader, not by a timer.
  const reduce = useReducedMotion();
  const parallax = reduce ? 0 : 1;
  const baseIntensity = reduce ? 0.55 : 1;

  useEffect(() => {
    uniforms.uDrift.value = reduce ? 0 : 1;
  }, [reduce, uniforms]);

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

    // --- Choreography -----------------------------------------------------
    // The name is a HERO MOMENT, not a backdrop for the whole document.
    // It previously held its assembled shape from 15% all the way to 82%,
    // which parked a 10-unit-wide wall of text behind six content chapters.
    // Now it forms early, holds while the hero is on screen, and disperses
    // into a wide ambient field well before the reader reaches Research.
    const a = THREE.MathUtils.smoothstep(p, 0.02, 0.1);
    u.uMorphA.value += (a - u.uMorphA.value) * 0.09;

    const b = THREE.MathUtils.smoothstep(p, 0.16, 0.3);
    u.uMorphB.value += (b - u.uMorphB.value) * 0.09;

    // --- Presence ---------------------------------------------------------
    // Full strength over the hero, then dropped to atmosphere for the length
    // of the content, lifting slightly for the closing dissolve.
    const contentDim = THREE.MathUtils.lerp(1, 0.34, THREE.MathUtils.smoothstep(p, 0.1, 0.24));
    const closingLift = THREE.MathUtils.smoothstep(p, 0.85, 1) * 0.24;
    const target = (contentDim + closingLift) * baseIntensity;
    u.uIntensity.value += (target - u.uIntensity.value) * 0.06;

    u.uPointer.value.set(pointer.x * parallax, pointer.y * parallax);

    // Cinematic camera: gentle rotation + parallax, eased, never dizzying.
    const cam = state.camera;
    const targetX = pointer.x * 0.5 * parallax;
    const targetY = pointer.y * 0.35 * parallax + THREE.MathUtils.lerp(0.2, -0.6, p);
    cam.position.x += (targetX - cam.position.x) * 0.03;
    cam.position.y += (targetY - cam.position.y) * 0.03;
    cam.position.z = THREE.MathUtils.lerp(7.5, 6.2, THREE.MathUtils.smoothstep(p, 0, 0.15));
    cam.lookAt(0, 0, 0);

    if (points.current) {
      points.current.rotation.y =
        Math.sin(u.uTime.value * 0.05) * 0.15 * (1 - a) * parallax;
    }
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
