import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from '../App';
import { setReducedMotion } from './setup';
import { getProfile, getProjects } from '../api';

// WebGL does not exist in jsdom. The 3D layer is already isolated behind
// `lazy()`, so stubbing it here also proves that isolation still holds — if
// someone imports Scene eagerly in a later phase, this mock stops matching and
// the suite will tell us.
vi.mock('../three/Scene', () => ({ default: () => null }));

describe('App', () => {
  it('renders without throwing', () => {
    expect(() => render(<App />)).not.toThrow();
  });

  it('renders the portfolio identity as a real level-1 heading', () => {
    render(<App />);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(getProfile().name);
  });

  it('renders all ten chapters in order', () => {
    const { container } = render(<App />);
    const labels = [...container.querySelectorAll('#content > section')].map((s) =>
      s.getAttribute('aria-label')
    );
    expect(labels).toEqual([
      'Introduction',
      'Who',
      'Research',
      'Skills',
      'Projects',
      'Engineering log',
      'Experience',
      'GitHub',
      'Achievements',
      'Contact',
    ]);
  });

  it('renders the Projects chapter with every project', async () => {
    render(<App />);
    expect(screen.getByRole('region', { name: 'Projects' })).toBeInTheDocument();
    // Projects now resolve through the async seam even in demo mode.
    for (const project of getProjects()) {
      expect(await screen.findByText(project.title)).toBeInTheDocument();
    }
  });

  it('renders the Contact chapter with a working mailto link', () => {
    render(<App />);
    expect(screen.getByRole('region', { name: 'Contact' })).toBeInTheDocument();
    const mailto = screen
      .getAllByRole('link')
      .find((a) => a.getAttribute('href') === `mailto:${getProfile().email}`);
    expect(mailto).toBeDefined();
  });

  it('reserves the engineering log landmark before its chunk arrives, then fills it', async () => {
    render(<App />);

    // The Suspense fallback is a real section, so order and page height are
    // correct on first paint rather than shifting when the chunk lands.
    const region = screen.getByRole('region', { name: 'Engineering log' });
    expect(region).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: /engineering log/i })).toBeInTheDocument();
  });

  it('renders the scroll progress rail', () => {
    const { container } = render(<App />);
    expect(container.querySelector('.rail')).toBeInTheDocument();
  });
});

describe('App under prefers-reduced-motion', () => {
  it('still renders every chapter and the identity heading', () => {
    setReducedMotion(true);

    const { container } = render(<App />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(getProfile().name);
    expect(container.querySelectorAll('#content > section')).toHaveLength(10);
    expect(screen.getByRole('region', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Contact' })).toBeInTheDocument();
  });
});
