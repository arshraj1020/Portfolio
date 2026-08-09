import { useEffect, useRef, useState } from 'react';

/**
 * A tiny external store for normalized scroll progress [0..1].
 * The R3F canvas reads it every frame without triggering React renders;
 * DOM components can subscribe when they need a value.
 */
class ScrollStore {
  progress = 0; // 0..1 across the whole page
  velocity = 0;
  private last = 0;
  private listeners = new Set<() => void>();

  update() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const next = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    this.velocity = next - this.last;
    this.last = next;
    this.progress = next;
    this.listeners.forEach((l) => l());
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
}

export const scrollStore = new ScrollStore();

/** Mount once near the root. Keeps the store in sync with scroll + resize. */
export function useScrollDriver() {
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          scrollStore.update();
          ticking = false;
        });
        ticking = true;
      }
    };
    scrollStore.update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // Page height keeps changing after mount (fonts swapping in, lazy images
    // landing). Without this the progress rail reads against a stale
    // scrollHeight and never reaches 100%.
    const ro = new ResizeObserver(onScroll);
    ro.observe(document.body);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      ro.disconnect();
    };
  }, []);
}

/** React-facing subscription for components that render on progress. */
export function useProgress() {
  const [p, setP] = useState(scrollStore.progress);
  const raf = useRef(0);
  useEffect(() => {
    const unsubscribe = scrollStore.subscribe(() => {
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => setP(scrollStore.progress));
    });
    return () => {
      cancelAnimationFrame(raf.current);
      unsubscribe();
    };
  }, []);
  return p;
}
