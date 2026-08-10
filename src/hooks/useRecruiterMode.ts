import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { getLenis } from './useLenis';

const HASH = '#recruiter';

/**
 * Recruiter Mode is a view swap, not a dialog.
 *
 * State lives in the URL hash so a shared link opens straight into it, refresh
 * keeps you there, and the browser Back button leaves it — all without adding
 * a router for one boolean.
 *
 * Scroll position is captured on entry and restored on exit. Swapping the view
 * changes the document height, so the browser cannot preserve it for us.
 */
export function useRecruiterMode(triggerRef: RefObject<HTMLElement>) {
  const [active, setActive] = useState(
    () => typeof window !== 'undefined' && window.location.hash === HASH
  );
  const savedScroll = useRef(0);
  const pendingTarget = useRef<string | null>(null);

  // Back/forward must move between the two views.
  useEffect(() => {
    const onPop = () => setActive(window.location.hash === HASH);
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('hashchange', onPop);
    };
  }, []);

  /**
   * Dim the 3D field while recruiter mode is up. This uses the `--veil` token
   * added in the visual-polish phase rather than touching ParticleField or the
   * shaders — the field keeps its identity but stops competing with dense text.
   */
  useEffect(() => {
    if (active) document.body.setAttribute('data-mode', 'recruiter');
    else document.body.removeAttribute('data-mode');
    return () => document.body.removeAttribute('data-mode');
  }, [active]);

  const enter = useCallback(() => {
    savedScroll.current = window.scrollY;
    if (window.location.hash !== HASH) window.history.pushState(null, '', HASH);
    setActive(true);
  }, []);

  const exit = useCallback((scrollTo?: string) => {
    pendingTarget.current = scrollTo ?? null;
    if (window.location.hash === HASH) {
      // Back rather than pushState, so leaving does not stack history entries.
      window.history.back();
    } else {
      setActive(false);
    }
  }, []);

  // Restore scroll and focus after the portfolio is back in the document.
  useEffect(() => {
    if (active) return;

    const target = pendingTarget.current;
    pendingTarget.current = null;

    const restore = () => {
      const lenis = getLenis();
      if (target) {
        const el = document.querySelector(target);
        if (el) {
          if (lenis) lenis.scrollTo(el as HTMLElement, { immediate: true });
          else (el as HTMLElement).scrollIntoView();
          return;
        }
      }
      if (lenis) lenis.scrollTo(savedScroll.current, { immediate: true });
      else window.scrollTo(0, savedScroll.current);
    };

    // One frame so the portfolio has laid out and the document is tall again.
    const raf = requestAnimationFrame(() => {
      restore();
      // Read the ref HERE, not at entry: the trigger is unmounted while the
      // mode is active, so a node captured on the way in is detached by the
      // time we come back and focusing it would silently do nothing.
      triggerRef.current?.focus?.();
    });
    return () => cancelAnimationFrame(raf);
  }, [active, triggerRef]);

  // Escape leaves the mode — but only when nothing is layered above it. The
  // demo and architecture overlays own Escape while they are open, and both
  // listen on `document`, where stopPropagation between sibling listeners
  // would not help.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"]')) return;
      exit();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active, exit]);

  return { active, enter, exit };
}
