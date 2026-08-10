import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Projects from '../chapters/Projects';
import { getProjects, hasArchitecture } from '../api';

/**
 * The entry point must be driven by the data, not by a project name — a
 * project without architecture data shows no button at all rather than one
 * that opens an empty diagram.
 */

const openCaseStudy = async (title: string) =>
  fireEvent.click(await screen.findByRole('button', { name: `Open case study: ${title}` }));

const launchArchitecture = async () => {
  await openCaseStudy('VakilConnect');
  fireEvent.click(screen.getByRole('button', { name: /explore architecture/i }));
  await screen.findByRole('heading', { name: 'VakilConnect', level: 2 });
  return screen.getByRole('dialog', { name: /architecture viewer/i });
};

describe('launching the architecture viewer', () => {
  it('shows the entry point only for projects that have architecture data', async () => {
    render(<Projects />);

    await openCaseStudy('VakilConnect');
    expect(screen.getByRole('button', { name: /explore architecture/i })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    const without = getProjects().find((p) => !hasArchitecture(p.architecture))!;
    await openCaseStudy(without.title);
    expect(
      screen.queryByRole('button', { name: /explore architecture/i })
    ).not.toBeInTheDocument();
  });

  it('lazy-loads the viewer and replaces the case study with it', async () => {
    render(<Projects />);
    const dialog = await launchArchitecture();

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(within(dialog).getAllByRole('tab')).toHaveLength(3);
  });

  it('portals the viewer to the body and locks background scroll', async () => {
    const { container } = render(<Projects />);
    const dialog = await launchArchitecture();

    expect(document.body).toContainElement(dialog);
    expect(container).not.toContainElement(dialog);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('Escape closes the detail panel first, and only then the viewer', async () => {
    render(<Projects />);
    const dialog = await launchArchitecture();

    // Scope to the diagram: once selected, the node label also appears as the
    // detail panel's heading.
    const diagram = within(dialog).getByRole('tabpanel');
    const node = within(diagram).getByText('PostgreSQL 16').closest('button')!;

    fireEvent.click(node);
    expect(within(dialog).getByRole('heading', { name: 'PostgreSQL 16' })).toBeInTheDocument();

    // First Escape: clears the selection, viewer stays open.
    fireEvent.keyDown(node, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: /architecture viewer/i })).toBeInTheDocument();
    expect(within(dialog).getByText(/select a component/i)).toBeInTheDocument();

    // Second Escape: closes the viewer.
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: /architecture viewer/i })
      ).not.toBeInTheDocument()
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('closes from the viewer’s own control', async () => {
    render(<Projects />);
    const dialog = await launchArchitecture();

    fireEvent.click(within(dialog).getByRole('button', { name: /close architecture viewer/i }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: /architecture viewer/i })
      ).not.toBeInTheDocument()
    );
    expect(document.body.style.overflow).toBe('');
  });
});
