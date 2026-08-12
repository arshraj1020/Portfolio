import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../App';
import {
  getCoreCompetencies,
  getEngineeringHighlights,
  getFeaturedProjects,
  getRecruiterLinks,
  getProfile,
  getSkills,
} from '../api';
import { setReducedMotion } from './setup';

vi.mock('../three/Scene', () => ({ default: () => null }));

const trigger = () => screen.getByRole('button', { name: /recruiter mode/i });

/** Enter the mode and wait for the lazy chunk. */
async function enterRecruiterMode() {
  fireEvent.click(trigger());
  await screen.findByRole('heading', { name: getProfile().name, level: 1 });
}

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('recruiter selectors', () => {
  it('derives competencies with real project evidence, never a rating', () => {
    const comps = getCoreCompetencies();
    expect(comps.length).toBeGreaterThan(0);

    for (const c of comps) {
      expect(c.skills.length).toBeGreaterThan(0);
      expect(c.evidence.length).toBeGreaterThan(0);
      // No numeric self-assessment anywhere in the shape.
      expect(c).not.toHaveProperty('level');
      expect(c).not.toHaveProperty('rating');
    }
  });

  it('leads with Backend, matching the target role', () => {
    expect(getCoreCompetencies()[0].group).toBe('Backend');
  });

  it('omits skill groups no project can back up', () => {
    const shown = new Set(getCoreCompetencies().map((c) => c.group));
    // "Tools" has no matching entry in any project stack, so it must not appear.
    expect(getSkills().some((s) => s.group === 'Tools')).toBe(true);
    expect(shown.has('Tools')).toBe(false);
  });

  it('reuses the curated project order rather than inventing a ranking', () => {
    expect(getFeaturedProjects()).toEqual(
      expect.arrayContaining([expect.objectContaining({ title: 'VakilConnect' })])
    );
    expect(getFeaturedProjects()).toHaveLength(3);
  });

  it('picks engineering highlights across categories', () => {
    const highlights = getEngineeringHighlights();
    expect(highlights).toHaveLength(3);
    expect(new Set(highlights.map((h) => h.category)).size).toBe(3);
  });

  it('offers only links that are actually configured, and no résumé', () => {
    const links = getRecruiterLinks();
    const labels = links.map((l) => l.label);

    expect(labels).toContain('GitHub');
    expect(labels).toContain('Email');
    // No résumé PDF exists in the repository, so no résumé button may exist.
    expect(labels).not.toContain('Resume');

    for (const link of links) {
      expect(link.href).toBeTruthy();
      expect(link.href).not.toContain('undefined');
    }
  });
});

describe('recruiter mode', () => {
  it('renders a subtle trigger in the portfolio chrome', () => {
    render(<App />);
    expect(trigger()).toBeInTheDocument();
    expect(trigger().tagName).toBe('BUTTON');
  });

  it('opens on click and shows the identity immediately', async () => {
    render(<App />);
    await enterRecruiterMode();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(getProfile().name);
    expect(screen.getByText(getProfile().headline)).toBeInTheDocument();
    // Recruiter Mode must show the SAME positioning sentence as the hero, so
    // this reads the canonical source rather than repeating the wording.
    expect(screen.getByText(getProfile().tagline, { exact: false })).toBeInTheDocument();
  });

  it('replaces the portfolio rather than layering over it', async () => {
    const { container } = render(<App />);
    expect(container.querySelector('#content')).toBeInTheDocument();

    await enterRecruiterMode();

    expect(container.querySelector('#content')).not.toBeInTheDocument();
    expect(container.querySelector('#recruiter-mode')).toBeInTheDocument();
  });

  it('introduces no dialog, no aria-modal and no scroll lock', async () => {
    render(<App />);
    await enterRecruiterMode();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.querySelector('[aria-modal]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('renders every derived competency group with its evidence', async () => {
    render(<App />);
    await enterRecruiterMode();

    for (const c of getCoreCompetencies()) {
      expect(screen.getByRole('heading', { name: c.group })).toBeInTheDocument();
      for (const title of c.evidence) {
        expect(screen.getAllByText(new RegExp(title.slice(0, 20), 'i')).length).toBeGreaterThan(0);
      }
    }
  });

  it('renders the featured projects with stack and a highlight', async () => {
    render(<App />);
    await enterRecruiterMode();

    for (const p of getFeaturedProjects()) {
      expect(screen.getByRole('heading', { name: p.title })).toBeInTheDocument();
      expect(screen.getByText(p.highlights[0])).toBeInTheDocument();
    }
  });

  it('renders engineering highlights from the log data', async () => {
    render(<App />);
    await enterRecruiterMode();

    for (const h of getEngineeringHighlights()) {
      expect(screen.getByText(h.title)).toBeInTheDocument();
      expect(screen.getByText(h.summary)).toBeInTheDocument();
    }
  });

  it('points external links at the configured destinations', async () => {
    render(<App />);
    await enterRecruiterMode();

    const profile = getProfile();
    const github = screen.getByRole('link', { name: /github/i });
    expect(github).toHaveAttribute('href', profile.socials.github);
    expect(github).toHaveAttribute('rel', 'noreferrer');

    expect(screen.getByRole('link', { name: /linkedin/i })).toHaveAttribute(
      'href',
      profile.socials.linkedin
    );
    expect(
      screen.getAllByRole('link', { name: new RegExp(profile.email, 'i') })[0]
    ).toHaveAttribute('href', `mailto:${profile.email}`);
  });

  it('opens the existing architecture viewer without rebuilding it', async () => {
    render(<App />);
    await enterRecruiterMode();

    fireEvent.click(screen.getByRole('button', { name: /explore architecture/i }));

    await screen.findByRole('heading', { name: 'VakilConnect', level: 2 });
    const dialog = screen.getByRole('dialog', { name: /architecture viewer/i });
    expect(within(dialog).getAllByRole('tab')).toHaveLength(3);
  });

  it('opens the existing playground without rebuilding it', async () => {
    render(<App />);
    await enterRecruiterMode();

    fireEvent.click(screen.getByRole('button', { name: /try the demo/i }));

    expect(await screen.findByText('Interactive Demo')).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: /vakilconnect interactive demo/i })
    ).toBeInTheDocument();
  });

  it('returns to the portfolio from the back control', async () => {
    render(<App />);
    await enterRecruiterMode();

    fireEvent.click(screen.getAllByRole('button', { name: /back to.*portfolio/i })[0]);

    await waitFor(() => expect(screen.getByRole('region', { name: 'Projects' })).toBeInTheDocument());
    expect(document.querySelector('#recruiter-mode')).toBeNull();
  });

  it('exits on Escape when nothing is layered above it', async () => {
    render(<App />);
    await enterRecruiterMode();

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(document.querySelector('#recruiter-mode')).toBeNull());
  });

  it('does not exit on Escape while an overlay is open', async () => {
    render(<App />);
    await enterRecruiterMode();
    fireEvent.click(screen.getByRole('button', { name: /try the demo/i }));
    await screen.findByText('Interactive Demo');

    fireEvent.keyDown(document, { key: 'Escape' });

    // The overlay consumes it; recruiter mode stays.
    expect(document.querySelector('#recruiter-mode')).toBeInTheDocument();
  });

  it('moves focus to the heading on entry', async () => {
    render(<App />);
    await enterRecruiterMode();

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }))
    );
  });

  it('restores focus to the trigger on exit', async () => {
    render(<App />);
    await enterRecruiterMode();

    fireEvent.click(screen.getAllByRole('button', { name: /back to.*portfolio/i })[0]);

    await waitFor(() => expect(document.activeElement).toBe(trigger()));
  });

  it('dims the 3D field via the veil token while active', async () => {
    render(<App />);
    expect(document.body.getAttribute('data-mode')).toBeNull();

    await enterRecruiterMode();
    expect(document.body.getAttribute('data-mode')).toBe('recruiter');

    fireEvent.click(screen.getAllByRole('button', { name: /back to.*portfolio/i })[0]);
    await waitFor(() => expect(document.body.getAttribute('data-mode')).toBeNull());
  });

  it('reflects the mode in the URL so a link can open straight into it', async () => {
    render(<App />);
    await enterRecruiterMode();
    expect(window.location.hash).toBe('#recruiter');
  });

  it('renders fully under reduced motion', async () => {
    setReducedMotion(true);
    render(<App />);
    await enterRecruiterMode();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(getProfile().name);
    expect(screen.getByRole('heading', { name: 'Backend' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try the demo/i })).toBeInTheDocument();
  });
});
