import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Projects from '../chapters/Projects';

import { getProjects } from '../api';

/**
 * The case-study modal is the template every future overlay will copy, so its
 * three non-obvious behaviours are pinned here: it portals out of #content
 * (which is a stacking context), it locks background scroll, and it releases
 * that lock on close. See docs/portfolio-architecture.md §7.
 */

/** Data now arrives on a microtask even in demo mode, so wait for the cards. */
const openFirstCard = async () => {
  const cards = await screen.findAllByRole('button', { name: /^Open case study:/ });
  fireEvent.click(cards[0]);
};

describe('Projects case-study modal', () => {
  it('renders one card per project and no dialog initially', async () => {
    render(<Projects />);
    expect(await screen.findAllByRole('button', { name: /^Open case study:/ })).toHaveLength(
      getProjects().length
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the matching case study when a card is clicked', async () => {
    render(<Projects />);
    await openFirstCard();

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-label', getProjects()[0].title);
    expect(screen.getByText(getProjects()[0].problem)).toBeInTheDocument();
  });

  it('portals the modal outside #content so it is not trapped in that stacking context', async () => {
    const { container } = render(<Projects />);
    await openFirstCard();

    const dialog = screen.getByRole('dialog');
    expect(document.body).toContainElement(dialog);
    expect(container).not.toContainElement(dialog);
  });

  it('locks background scroll while open', async () => {
    render(<Projects />);
    expect(document.body.style.overflow).toBe('');

    await openFirstCard();
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('closes on Escape and releases the scroll lock', async () => {
    render(<Projects />);
    await openFirstCard();
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    // The lock is released synchronously with the state change, before the
    // exit animation finishes — that ordering is the point.
    expect(document.body.style.overflow).toBe('');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it('closes when the close button is pressed', async () => {
    render(<Projects />);
    await openFirstCard();

    fireEvent.click(screen.getByRole('button', { name: 'Close case study' }));

    expect(document.body.style.overflow).toBe('');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), {
      timeout: 3000,
    });
  });

  it('ignores keys other than Escape', async () => {
    render(<Projects />);
    await openFirstCard();

    fireEvent.keyDown(document, { key: 'a' });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
  });
});
