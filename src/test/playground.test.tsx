import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import VakilConnectPlayground from '../playground/VakilConnectPlayground';

const noop = () => {};

/** Wait for the initial roster to land, then return the results region. */
async function renderPlayground() {
  const utils = render(<VakilConnectPlayground onClose={noop} />);
  await screen.findByText(/sample advocates?$/);
  return utils;
}

const search = () => fireEvent.click(screen.getByRole('button', { name: /search lawyers/i }));

describe('VakilConnect playground', () => {
  it('renders and labels itself as a demo in more than one place', async () => {
    await renderPlayground();

    expect(screen.getByText('Interactive Demo')).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(/demo environment — sample data/i);
    expect(screen.getByRole('note')).toHaveTextContent(/fictional/i);
  });

  it('shows the roster on open without requiring a search first', async () => {
    await renderPlayground();
    expect(screen.getByText('Adv. Demo Alpha')).toBeInTheDocument();
  });

  it('filters by specialization', async () => {
    await renderPlayground();

    fireEvent.change(screen.getByLabelText('Specialization'), {
      target: { value: 'Family Law' },
    });
    search();

    await waitFor(() => {
      expect(screen.getByText('Adv. Demo Bravo')).toBeInTheDocument();
    });
    expect(screen.queryByText('Adv. Demo Charlie')).not.toBeInTheDocument();
  });

  it('filters by location', async () => {
    await renderPlayground();

    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Mumbai' } });
    search();

    await waitFor(() => {
      expect(screen.getByText('Adv. Demo Charlie')).toBeInTheDocument();
    });
    expect(screen.queryByText('Adv. Demo Alpha')).not.toBeInTheDocument();
  });

  it('filters by minimum experience', async () => {
    await renderPlayground();

    fireEvent.change(screen.getByLabelText('Experience'), { target: { value: '10' } });
    search();

    await waitFor(() => {
      expect(screen.queryByText('Adv. Demo Hotel')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Adv. Demo Charlie')).toBeInTheDocument();
  });

  it('shows a helpful empty state when nothing matches', async () => {
    await renderPlayground();

    fireEvent.change(screen.getByLabelText('Specialization'), { target: { value: 'Cyber Law' } });
    fireEvent.change(screen.getByLabelText('Location'), { target: { value: 'Ranchi' } });
    search();

    expect(await screen.findByText(/no advocates match those filters/i)).toBeInTheDocument();
  });

  it('opens a lawyer profile with credentials and practice areas', async () => {
    await renderPlayground();

    const card = screen.getByText('Adv. Demo Alpha').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /view profile/i }));

    expect(await screen.findByText(/bail applications/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Adv. Demo Alpha' })).toBeInTheDocument();
    expect(screen.getByText(/sample profile/i)).toBeInTheDocument();
  });

  it('renders availability dates and reveals slots once a date is chosen', async () => {
    await renderPlayground();

    const card = screen.getByText('Adv. Demo Alpha').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /view profile/i }));

    const dateGroup = await screen.findByRole('group', { name: /available dates/i });
    const dateButtons = within(dateGroup).getAllByRole('button');
    expect(dateButtons.length).toBeGreaterThan(0);

    fireEvent.click(dateButtons[0]);

    const slotGroup = await screen.findByRole('group', { name: /available time slots/i });
    expect(within(slotGroup).getAllByRole('button').length).toBeGreaterThan(0);
  });

  it('blocks booking until a date and slot are chosen, and says why', async () => {
    await renderPlayground();

    const card = screen.getByText('Adv. Demo Alpha').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /view profile/i }));
    await screen.findByRole('group', { name: /available dates/i });

    fireEvent.click(screen.getByRole('button', { name: /book consultation/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/select a date/i);
    expect(screen.queryByText(/demo booking confirmed/i)).not.toBeInTheDocument();
  });

  it('completes a booking and shows a DEMO-prefixed confirmation', async () => {
    await renderPlayground();

    const card = screen.getByText('Adv. Demo Alpha').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /view profile/i }));

    const dateGroup = await screen.findByRole('group', { name: /available dates/i });
    fireEvent.click(within(dateGroup).getAllByRole('button')[0]);

    const slotGroup = await screen.findByRole('group', { name: /available time slots/i });
    const openSlot = within(slotGroup)
      .getAllByRole('button')
      .find((b) => !(b as HTMLButtonElement).disabled)!;
    fireEvent.click(openSlot);

    fireEvent.click(screen.getByRole('button', { name: /book consultation/i }));

    expect(await screen.findByText(/demo booking confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/^DEMO-[A-Z2-9]{6}$/)).toBeInTheDocument();
    expect(screen.getByText(/nothing was saved and no email was sent/i)).toBeInTheDocument();
  });

  it('lets the user start over after booking', async () => {
    await renderPlayground();

    const card = screen.getByText('Adv. Demo Alpha').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /view profile/i }));
    const dateGroup = await screen.findByRole('group', { name: /available dates/i });
    fireEvent.click(within(dateGroup).getAllByRole('button')[0]);
    const slotGroup = await screen.findByRole('group', { name: /available time slots/i });
    fireEvent.click(
      within(slotGroup).getAllByRole('button').find((b) => !(b as HTMLButtonElement).disabled)!
    );
    fireEvent.click(screen.getByRole('button', { name: /book consultation/i }));
    await screen.findByText(/demo booking confirmed/i);

    fireEvent.click(screen.getByRole('button', { name: /book another/i }));

    expect(await screen.findByRole('button', { name: /search lawyers/i })).toBeInTheDocument();
  });

  it('can navigate back from a profile to the results', async () => {
    await renderPlayground();

    const card = screen.getByText('Adv. Demo Alpha').closest('li')!;
    fireEvent.click(within(card).getByRole('button', { name: /view profile/i }));
    await screen.findByRole('group', { name: /available dates/i });

    fireEvent.click(screen.getByRole('button', { name: /back to results/i }));

    expect(await screen.findByRole('button', { name: /search lawyers/i })).toBeInTheDocument();
  });

  it('never displays a lawyer whose name is not visibly fictional', async () => {
    await renderPlayground();
    for (const heading of screen.getAllByRole('heading', { level: 3 })) {
      expect(heading.textContent).toMatch(/^Adv\. Demo /);
    }
  });
});
