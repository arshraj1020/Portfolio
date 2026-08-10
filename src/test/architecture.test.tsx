import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import ArchitectureViewer from '../architecture/ArchitectureViewer';
import {
  ARCHITECTURE_PROJECT_IDS,
  getArchitecture,
  getArchitectureProjects,
  hasArchitecture,
  resolveViewNodes,
} from '../api';
import { setReducedMotion } from './setup';

const noop = () => {};

/** The viewer now fetches its document, so wait for it before querying. */
const renderViewer = async () => {
  const utils = render(<ArchitectureViewer onClose={noop} />);
  await screen.findByRole('tablist');
  return utils;
};
const tab = (name: RegExp) => screen.getByRole('tab', { name });

describe('architecture data', () => {
  const projects = getArchitectureProjects();

  it('exposes at least one project with views', () => {
    expect(projects.length).toBeGreaterThan(0);
    for (const p of projects) {
      expect(p.views.length).toBeGreaterThan(0);
      expect(p.nodes.length).toBeGreaterThan(0);
    }
  });

  it('reports architecture availability so the UI can hide dead entry points', () => {
    expect(hasArchitecture('vakilconnect')).toBe(true);
    expect(hasArchitecture('does-not-exist')).toBe(false);
    expect(hasArchitecture(undefined)).toBe(false);
  });

  it('resolves every node id referenced by every view', () => {
    for (const project of projects) {
      for (const view of project.views) {
        const layers = resolveViewNodes(project, view);
        expect(layers.flat()).toHaveLength(view.layers.flat().length);
        for (const id of view.aside?.nodeIds ?? []) {
          expect(project.nodes.some((n) => n.id === id)).toBe(true);
        }
      }
    }
  });

  it('points every edge at nodes that exist', () => {
    for (const project of projects) {
      const ids = new Set(project.nodes.map((n) => n.id));
      for (const edge of project.edges) {
        expect(ids.has(edge.from)).toBe(true);
        expect(ids.has(edge.to)).toBe(true);
      }
    }
  });

  it('gives every node an explicit implemented/planned status', () => {
    for (const project of projects) {
      for (const node of project.nodes) {
        expect(['implemented', 'planned']).toContain(node.status);
        expect(node.responsibility).toBeTruthy();
        expect(node.detail).toBeTruthy();
      }
    }
  });

  it('cites a source for every project so claims stay checkable', () => {
    for (const project of projects) {
      expect(project.source).toBeTruthy();
    }
  });

  it('records VakilConnect with the stack the repository actually uses', () => {
    const vc = getArchitecture('vakilconnect')!;
    const tech = vc.nodes.flatMap((n) => n.technology ?? []).join(' ');

    expect(tech).toContain('PostgreSQL 16');
    expect(tech).toContain('Flyway');
    // The résumé claims Docker; the repository lists "No Docker or CI" under
    // known limitations. The diagram must not contradict the repository.
    expect(tech).not.toContain('Docker');
    expect(tech).not.toContain('MySQL');
  });

  it('marks the unbuilt services as planned, not implemented', () => {
    const vc = getArchitecture('vakilconnect')!;
    expect(vc.nodes.find((n) => n.id === 'ai-layer')!.status).toBe('planned');
    expect(vc.nodes.find((n) => n.id === 'object-storage')!.status).toBe('planned');
    expect(vc.nodes.find((n) => n.id === 'postgres')!.status).toBe('implemented');
  });
});

describe('architecture viewer', () => {
  it('renders with the project title and status', async () => {
    await renderViewer();
    expect(screen.getByRole('heading', { name: 'VakilConnect' })).toBeInTheDocument();
    expect(screen.getByText(/release candidate/i)).toBeInTheDocument();
  });

  it('offers every view as a tab, with the first selected', async () => {
    await renderViewer();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['System', 'Authentication', 'Booking']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
  });

  it('renders the system view including its side channels', async () => {
    await renderViewer();
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Next.js 15 Frontend')).toBeInTheDocument();
    expect(within(panel).getByText('Spring Boot 3.5 API')).toBeInTheDocument();
    expect(within(panel).getByText('PostgreSQL 16')).toBeInTheDocument();
    expect(within(panel).getByText('FastAPI AI layer')).toBeInTheDocument();
  });

  it('switches to the authentication view', async () => {
    await renderViewer();
    fireEvent.click(tab(/authentication/i));

    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('JwtAuthenticationFilter')).toBeInTheDocument();
    expect(within(panel).getByText('Edge middleware')).toBeInTheDocument();
    expect(within(panel).getByText('Role authorization')).toBeInTheDocument();
    expect(tab(/authentication/i)).toHaveAttribute('aria-selected', 'true');
  });

  it('switches to the booking view', async () => {
    await renderViewer();
    fireEvent.click(tab(/booking/i));

    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Controller')).toBeInTheDocument();
    expect(within(panel).getByText('Service')).toBeInTheDocument();
    expect(within(panel).getByText('Repository')).toBeInTheDocument();
    expect(within(panel).getByText('Partial unique index')).toBeInTheDocument();
  });

  it('shows implemented and planned status on the nodes themselves', async () => {
    await renderViewer();
    const panel = screen.getByRole('tabpanel');

    const postgres = within(panel).getByText('PostgreSQL 16').closest('button')!;
    expect(within(postgres).getByText('Implemented')).toBeInTheDocument();

    const ai = within(panel).getByText('FastAPI AI layer').closest('button')!;
    expect(within(ai).getByText('Planned')).toBeInTheDocument();
    expect(ai.className).toContain('is-planned');
  });

  it('opens the detail panel when a node is selected', async () => {
    await renderViewer();
    const node = screen.getByText('Spring Boot 3.5 API').closest('button')!;
    fireEvent.click(node);

    const panel = screen.getByRole('complementary', { name: /component detail/i });
    expect(within(panel).getByRole('heading', { name: 'Spring Boot 3.5 API' })).toBeInTheDocument();
    expect(within(panel).getByText(/Auth, RBAC, lawyers/i)).toBeInTheDocument();
    expect(within(panel).getByText(/com\/arshraj\/vakilconnect/)).toBeInTheDocument();
    expect(node).toHaveAttribute('aria-pressed', 'true');
  });

  it('explains a planned node without implying it exists', async () => {
    await renderViewer();
    fireEvent.click(screen.getByText('FastAPI AI layer').closest('button')!);

    const panel = screen.getByRole('complementary', { name: /component detail/i });
    expect(within(panel).getByText('Planned')).toBeInTheDocument();
    expect(within(panel).getByText(/not built/i)).toBeInTheDocument();
  });

  it('closes the detail panel on Escape and returns focus to the node', async () => {
    await renderViewer();
    const node = screen.getByText('PostgreSQL 16').closest('button')!;
    fireEvent.click(node);
    expect(screen.getByRole('heading', { name: 'PostgreSQL 16' })).toBeInTheDocument();

    fireEvent.keyDown(node, { key: 'Escape' });

    expect(screen.queryByRole('heading', { name: 'PostgreSQL 16' })).not.toBeInTheDocument();
    expect(screen.getByText(/select a component/i)).toBeInTheDocument();
    expect(document.activeElement).toBe(node);
  });

  it('closes the detail panel from its own control', async () => {
    await renderViewer();
    fireEvent.click(screen.getByText('PostgreSQL 16').closest('button')!);
    fireEvent.click(screen.getByRole('button', { name: /close component detail/i }));
    expect(screen.getByText(/select a component/i)).toBeInTheDocument();
  });

  it('toggles a node off when clicked twice', async () => {
    await renderViewer();
    const node = screen.getByText('PostgreSQL 16').closest('button')!;
    fireEvent.click(node);
    fireEvent.click(node);
    expect(node).toHaveAttribute('aria-pressed', 'false');
  });

  it('exposes every node as a real keyboard-reachable button', async () => {
    await renderViewer();
    const panel = screen.getByRole('tabpanel');
    const nodes = within(panel).getAllByRole('button');
    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.tagName).toBe('BUTTON');
      expect(node).toHaveAttribute('type', 'button');
      expect(node).toHaveAttribute('aria-pressed');
    }
  });

  it('clears the selection when the view changes', async () => {
    await renderViewer();
    fireEvent.click(screen.getByText('PostgreSQL 16').closest('button')!);
    fireEvent.click(tab(/booking/i));
    expect(screen.getByText(/select a component/i)).toBeInTheDocument();
  });

  it('cites its source in the footer', async () => {
    await renderViewer();
    expect(screen.getByText(/Repository README/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /repository/i })).toHaveAttribute(
      'href',
      'https://github.com/arshraj1020/vakil-connect'
    );
  });

  it('renders identically under reduced motion', async () => {
    setReducedMotion(true);
    await renderViewer();

    expect(screen.getByRole('heading', { name: 'VakilConnect' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    fireEvent.click(screen.getByText('PostgreSQL 16').closest('button')!);
    expect(
      within(screen.getByRole('complementary', { name: /component detail/i })).getByRole(
        'heading',
        { name: 'PostgreSQL 16' }
      )
    ).toBeInTheDocument();
  });

  it('hides the project selector while only one project has architecture', async () => {
    await renderViewer();
    const selector = screen.queryByRole('group', { name: /choose a project/i });
    expect(getArchitectureProjects()).toHaveLength(1);
    expect(selector).not.toBeInTheDocument();
  });
});

describe('architecture manifest', () => {
  it('agrees with the data in both directions, so the button can never lie', () => {
    const dataIds = getArchitectureProjects().map((p) => p.projectId).sort();
    const manifestIds = [...ARCHITECTURE_PROJECT_IDS].sort();
    expect(manifestIds).toEqual(dataIds);
  });
});
