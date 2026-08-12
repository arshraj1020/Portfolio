import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Opening from '../chapters/Opening';
import { getProfile } from '../api';
import { setReducedMotion } from './setup';

/**
 * The hero's job is to state the identity in real type. The particle field
 * carries the same name as atmosphere, but the name must not depend on WebGL,
 * on an animation completing, or on the reader interpreting a point cloud.
 */
describe('hero', () => {
  it('renders the name as visible text, not a screen-reader-only node', () => {
    const { container } = render(<Opening />);

    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(getProfile().name);
    // The old markup hid the name with a clip-rect utility class.
    expect(container.querySelector('.opening__sr')).toBeNull();
    expect(h1).toHaveClass('opening__name');
  });

  it('states the role and what he builds', () => {
    render(<Opening />);
    expect(screen.getByText(/Backend\s*\/\s*AI Engineer/)).toBeInTheDocument();
    // Asserted against the canonical profile, not a copy of the wording.
    // There used to be three different positioning lines on this site; pinning
    // the literal here is what let them drift apart in the first place.
    expect(screen.getByText(getProfile().tagline)).toBeInTheDocument();
  });

  it('offers a primary and a secondary call to action', () => {
    render(<Opening />);

    const projects = screen.getByRole('link', { name: /view projects/i });
    expect(projects).toHaveAttribute('href', '#projects');

    const github = screen.getByRole('link', { name: /github/i });
    expect(github).toHaveAttribute('href', getProfile().socials.github);
    expect(github).toHaveAttribute('rel', 'noreferrer');
  });

  it('gives the scroll cue an accessible name and a real target', () => {
    render(<Opening />);
    const cue = screen.getByRole('link', { name: /scroll to the next section/i });
    expect(cue).toHaveAttribute('href', '#engineer');
  });

  it('renders the same identity under reduced motion', () => {
    setReducedMotion(true);
    render(<Opening />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(getProfile().name);
    expect(screen.getByRole('link', { name: /view projects/i })).toBeInTheDocument();
  });
});
