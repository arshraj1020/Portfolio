import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Projects from '../chapters/Projects';

/**
 * Regression tests for the modal internal-scroll bug.
 *
 * WHAT THESE CAN AND CANNOT PROVE
 *
 * jsdom does not lay out or scroll: it has no viewport height, `scrollHeight`
 * is always 0, and dispatching a `wheel` event moves nothing. So there is no
 * honest way to assert "the wheel scrolls the modal" here, and a test that
 * claimed to would be theatre.
 *
 * What IS testable is the exact DOM contract the fix depends on. Lenis 1.0.42
 * walks `event.composedPath()` up to `document.documentElement` and returns
 * early — before its `preventDefault()` — if any element on that path has
 * `data-lenis-prevent`. These tests reproduce that walk from real content
 * inside the modal. If the attribute is dropped or moved off the scroll
 * container, the walk fails here exactly as it would in the browser.
 *
 * Real wheel / trackpad / touch behaviour still requires manual browser QA.
 */

const openCaseStudy = async (title: string) =>
  fireEvent.click(await screen.findByRole('button', { name: `Open case study: ${title}` }));

/** Reproduces Lenis's own check: does any ancestor opt out of Lenis? */
function lenisWouldSkip(start: Element | null): boolean {
  let node: Element | null = start;
  while (node && node !== document.documentElement) {
    if (node.hasAttribute('data-lenis-prevent')) return true;
    node = node.parentElement;
  }
  return false;
}

describe('project modal internal scrolling', () => {
  it('marks the scroll container so Lenis lets native scrolling through', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');

    const dialog = screen.getByRole('dialog');
    const scroller = dialog.querySelector('.proj-detail')!;
    expect(scroller).toHaveAttribute('data-lenis-prevent');
  });

  it('opts out from the perspective of content deep inside the modal', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');

    // A wheel event over body text composes a path through the scroll
    // container. That path is what Lenis inspects.
    const deepContent = screen.getByText(/Finding a lawyer in India/i);
    expect(lenisWouldSkip(deepContent)).toBe(true);
  });

  it('does not opt the whole page out — only the modal', async () => {
    const { container } = render(<Projects />);
    await screen.findAllByRole('button', { name: /^Open case study:/ });
    const cardOutsideModal = container.querySelector('.objcard')!;
    expect(lenisWouldSkip(cardOutsideModal)).toBe(false);
  });

  it('keeps the close button inside the same opted-out container', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');

    const close = screen.getByRole('button', { name: 'Close case study' });
    expect(lenisWouldSkip(close)).toBe(true);
    expect(close.closest('.proj-detail')).not.toBeNull();
  });

  it('still locks the background page while open', async () => {
    render(<Projects />);
    expect(document.body.style.overflow).toBe('');

    await openCaseStudy('VakilConnect');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('restores background scrolling after close', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.body.style.overflow).toBe('');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('survives a close/reopen cycle without leaking the lock or the attribute', async () => {
    render(<Projects />);

    await openCaseStudy('VakilConnect');
    fireEvent.click(screen.getByRole('button', { name: 'Close case study' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body.style.overflow).toBe('');

    await openCaseStudy('VakilConnect');
    expect(document.body.style.overflow).toBe('hidden');
    expect(screen.getByRole('dialog').querySelector('.proj-detail')).toHaveAttribute(
      'data-lenis-prevent'
    );
  });

  it('holds the same contract for the shared Overlay used by the demo', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');
    fireEvent.click(screen.getByRole('button', { name: /open interactive demo/i }));

    await screen.findByText('Interactive Demo');
    const dialog = screen.getByRole('dialog', { name: /vakilconnect interactive demo/i });
    const panel = dialog.querySelector('.overlay__panel')!;

    expect(panel).toHaveAttribute('data-lenis-prevent');
    expect(lenisWouldSkip(within(dialog).getByText('Interactive Demo'))).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('holds the same contract for the architecture viewer', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');
    fireEvent.click(screen.getByRole('button', { name: /explore architecture/i }));

    await screen.findByRole('heading', { name: 'VakilConnect', level: 2 });
    const dialog = screen.getByRole('dialog', { name: /architecture viewer/i });

    expect(dialog.querySelector('.overlay__panel')).toHaveAttribute('data-lenis-prevent');
    expect(document.body.style.overflow).toBe('hidden');
  });
});
