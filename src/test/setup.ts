import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

/**
 * jsdom implements neither the observer APIs nor matchMedia, and this app
 * depends on all three (Lenis, framer-motion viewport animations, and the
 * scroll store's ResizeObserver). Stub them once here rather than in every
 * test file.
 *
 * These stubs are deliberately dumb: IntersectionObserver reports "visible"
 * immediately so that `whileInView` content renders. That is what we want for
 * regression tests — we are asserting that content exists and behaves, not
 * that the browser's intersection maths is correct.
 */

let reducedMotion = false;

/** Flip `prefers-reduced-motion` for a single test. Reset automatically. */
export function setReducedMotion(value: boolean) {
  reducedMotion = value;
}

// Deliberately plain functions, not vi.fn(): `restoreMocks: true` resets mock
// implementations between tests, which would silently strip these stubs and
// leave matchMedia returning undefined.
const noop = () => {};

window.matchMedia = (query: string): MediaQueryList =>
  ({
    matches: query.includes('prefers-reduced-motion') ? reducedMotion : false,
    media: query,
    onchange: null,
    addListener: noop,
    removeListener: noop,
    addEventListener: noop,
    removeEventListener: noop,
    dispatchEvent: () => false,
  }) as MediaQueryList;

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '';
  readonly thresholds: readonly number[] = [];
  private callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, intersectionRatio: 1, target } as IntersectionObserverEntry],
      this
    );
  }
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

class MockResizeObserver implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

window.IntersectionObserver = MockIntersectionObserver;
window.ResizeObserver = MockResizeObserver;
window.scrollTo = noop;

afterEach(() => {
  cleanup();
  reducedMotion = false;
  // The modal locks body scroll; make sure a failing test cannot leak that
  // state into the next one.
  document.body.style.overflow = '';
});
