import { useEffect } from 'react';

/** Normalized pointer in [-1..1], smoothed. Shared with the 3D scene. */
export const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

export function usePointerTracking() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, []);
}

/** Call each frame to ease the smoothed pointer toward the target. */
export function easePointer(lerp = 0.06) {
  pointer.x += (pointer.tx - pointer.x) * lerp;
  pointer.y += (pointer.ty - pointer.y) * lerp;
}
