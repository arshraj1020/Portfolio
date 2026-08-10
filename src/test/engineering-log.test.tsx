import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import EngineeringLog from '../chapters/EngineeringLog';
import { getEngineeringCategories, getEngineeringEntries } from '../api';
import { setReducedMotion } from './setup';

const entries = getEngineeringEntries();

/** Entries now arrive on a microtask; wait for the filter group to appear. */
async function renderLog() {
  const utils = render(<EngineeringLog />);
  await screen.findByRole('group', { name: /filter by category/i });
  return utils;
}
const rows = () => screen.getAllByRole('button', { expanded: undefined }).filter((b) => b.id.startsWith('log-button-'));
const rowFor = (title: string) => screen.getByRole('button', { name: new RegExp(title.slice(0, 30), 'i') });
const filterBtn = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`, 'i') });

describe('engineering log data', () => {
  it('gives every entry a one-line summary distinct from its problem', () => {
    for (const entry of entries) {
      expect(entry.summary).toBeTruthy();
      expect(entry.summary).not.toBe(entry.problem);
      expect(entry.summary.length).toBeLessThan(140);
    }
  });

  it('derives categories from the data rather than a hardcoded list', () => {
    const used = new Set(entries.map((e) => e.category));
    expect(new Set(getEngineeringCategories())).toEqual(used);
  });
});

describe('engineering log', () => {
  it('renders as a labelled section with a heading', async () => {
    await renderLog();
    expect(screen.getByRole('region', { name: /engineering log/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /engineering log/i })).toBeInTheDocument();
  });

  it('renders one row per entry, from the data source', async () => {
    await renderLog();
    expect(rows()).toHaveLength(entries.length);
    for (const entry of entries) {
      expect(screen.getByText(entry.title)).toBeInTheDocument();
      expect(screen.getByText(entry.summary)).toBeInTheDocument();
    }
  });

  it('keeps every entry collapsed until asked', async () => {
    await renderLog();
    for (const row of rows()) {
      expect(row).toHaveAttribute('aria-expanded', 'false');
    }
    expect(screen.queryByText(entries[0].investigation)).not.toBeInTheDocument();
  });

  it('offers All plus every category present in the data', async () => {
    await renderLog();
    const group = screen.getByRole('group', { name: /filter by category/i });
    const labels = within(group)
      .getAllByRole('button')
      .map((b) => b.textContent?.replace(/\d+$/, '').trim());
    expect(labels).toEqual(['All', ...getEngineeringCategories()]);
  });

  it('filters to a single category', async () => {
    await renderLog();
    const performance = entries.filter((e) => e.category === 'Performance');

    fireEvent.click(filterBtn('Performance'));

    expect(rows()).toHaveLength(performance.length);
    for (const entry of performance) {
      expect(screen.getByText(entry.title)).toBeInTheDocument();
    }
    const other = entries.find((e) => e.category !== 'Performance')!;
    expect(screen.queryByText(other.title)).not.toBeInTheDocument();
  });

  it('restores everything when All is chosen again', async () => {
    await renderLog();
    fireEvent.click(filterBtn('Architecture'));
    expect(rows().length).toBeLessThan(entries.length);

    fireEvent.click(filterBtn('All'));
    expect(rows()).toHaveLength(entries.length);
  });

  it('marks the active filter with aria-pressed', async () => {
    await renderLog();
    expect(filterBtn('All')).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(filterBtn('Frontend'));

    expect(filterBtn('Frontend')).toHaveAttribute('aria-pressed', 'true');
    expect(filterBtn('All')).toHaveAttribute('aria-pressed', 'false');
  });

  it('expands an entry and reveals the full reasoning', async () => {
    await renderLog();
    const entry = entries[0];
    const row = rowFor(entry.title);

    fireEvent.click(row);

    expect(row).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByRole('region', { name: new RegExp(entry.title.slice(0, 30), 'i') });
    expect(within(panel).getByText(entry.problem)).toBeInTheDocument();
    expect(within(panel).getByText(entry.investigation)).toBeInTheDocument();
    expect(within(panel).getByText(entry.decision)).toBeInTheDocument();
    expect(within(panel).getByText(entry.result)).toBeInTheDocument();
    expect(within(panel).getByText(entry.tradeoffs)).toBeInTheDocument();
  });

  it('orders the expanded body problem-first with the trade-off last', async () => {
    await renderLog();
    fireEvent.click(rowFor(entries[0].title));

    const panel = screen.getByRole('region', {
      name: new RegExp(entries[0].title.slice(0, 30), 'i'),
    });
    const labels = within(panel)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(labels).toEqual([
      'Problem',
      'Context',
      'Investigation',
      'Decision',
      'Result',
      'Trade-off',
    ]);
  });

  it('collapses again on a second activation', async () => {
    await renderLog();
    const row = rowFor(entries[0].title);

    fireEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'false');
  });

  it('allows several entries open at once', async () => {
    await renderLog();
    fireEvent.click(rowFor(entries[0].title));
    fireEvent.click(rowFor(entries[1].title));

    expect(rowFor(entries[0].title)).toHaveAttribute('aria-expanded', 'true');
    expect(rowFor(entries[1].title)).toHaveAttribute('aria-expanded', 'true');
  });

  it('wires aria-controls to the panel it actually reveals', async () => {
    await renderLog();
    const row = rowFor(entries[0].title);
    fireEvent.click(row);

    const panelId = row.getAttribute('aria-controls')!;
    const panel = document.getElementById(panelId);
    expect(panel).toBeInTheDocument();
    expect(panel).toHaveAttribute('aria-labelledby', row.id);
  });

  it('toggles from the keyboard using native button semantics', async () => {
    await renderLog();
    const row = rowFor(entries[0].title);

    row.focus();
    expect(document.activeElement).toBe(row);

    // A real <button> fires click for both Enter and Space, so no custom key
    // handling exists to get wrong. Assert the element type that guarantees it.
    expect(row.tagName).toBe('BUTTON');
    expect(row).toHaveAttribute('type', 'button');

    fireEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');
  });

  it('renders and expands correctly under reduced motion', async () => {
    setReducedMotion(true);
    await renderLog();

    expect(rows()).toHaveLength(entries.length);

    const row = rowFor(entries[0].title);
    fireEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(entries[0].result)).toBeInTheDocument();
  });

  it('keeps an expanded entry open when the filter still includes it', async () => {
    await renderLog();
    const perf = entries.find((e) => e.category === 'Performance')!;

    fireEvent.click(rowFor(perf.title));
    fireEvent.click(filterBtn('Performance'));

    expect(rowFor(perf.title)).toHaveAttribute('aria-expanded', 'true');
  });
});
