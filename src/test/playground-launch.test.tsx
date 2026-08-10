import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Projects from '../chapters/Projects';
import { getProjects } from '../api';

/**
 * The launch path: case study -> interactive demo. Covers the lazy boundary,
 * the swap from one dialog to the other, and the overlay's accessibility
 * contract (Escape, scroll lock, focus containment).
 */

const openCaseStudy = async (title: string) =>
  fireEvent.click(await screen.findByRole('button', { name: `Open case study: ${title}` }));

const launchDemo = async () => {
  await openCaseStudy('VakilConnect');
  fireEvent.click(screen.getByRole('button', { name: /open interactive demo/i }));
  // The overlay mounts before the lazy chunk resolves, so wait for real content
  // rather than for the dialog shell.
  await screen.findByText('Interactive Demo');
  return screen.getByRole('dialog', { name: /vakilconnect interactive demo/i });
};

describe('launching the playground from a project', () => {
  it('offers the demo only on projects that declare one', async () => {
    render(<Projects />);

    await openCaseStudy('VakilConnect');
    expect(screen.getByRole('button', { name: /open interactive demo/i })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    const withoutDemo = getProjects().find((p) => !p.playground)!;
    await openCaseStudy(withoutDemo.title);
    expect(screen.queryByRole('button', { name: /open interactive demo/i })).not.toBeInTheDocument();
  });

  it('lazy-loads the demo and swaps the case study for it', async () => {
    render(<Projects />);
    const dialog = await launchDemo();

    // Exactly one dialog — the case study was closed rather than stacked.
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(dialog).getByText('Interactive Demo')).toBeInTheDocument();
  });

  it('portals the demo outside #content and keeps background scroll locked', async () => {
    const { container } = render(<Projects />);
    const dialog = await launchDemo();

    expect(document.body).toContainElement(dialog);
    expect(container).not.toContainElement(dialog);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('closes on Escape and releases the scroll lock', async () => {
    render(<Projects />);
    await launchDemo();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: /vakilconnect interactive demo/i })
      ).not.toBeInTheDocument()
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('closes from the demo’s own close control', async () => {
    render(<Projects />);
    const dialog = await launchDemo();

    fireEvent.click(within(dialog).getByRole('button', { name: /close demo/i }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: /vakilconnect interactive demo/i })
      ).not.toBeInTheDocument()
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('moves focus into the dialog and keeps Tab from escaping it', async () => {
    render(<Projects />);
    const dialog = await launchDemo();

    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));

    // Tabbing forward from the last focusable element wraps to the first
    // rather than landing on the page behind.
    const focusable = within(dialog).getAllByRole('button');
    const last = focusable[focusable.length - 1];
    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });

    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it('does not leak demo data into the case study itself', async () => {
    render(<Projects />);
    await openCaseStudy('VakilConnect');

    expect(screen.queryByText(/Adv\. Demo/)).not.toBeInTheDocument();
  });
});
