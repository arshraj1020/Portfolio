import { describe, it, expect } from 'vitest';
import {
  createDemoBooking,
  DemoApiError,
  getAvailability,
  getAvailableDates,
  getLawyer,
  getSearchOptions,
  searchLawyers,
} from '../api';

describe('VakilConnect demo API — search', () => {
  it('returns the whole roster when no filters are applied', async () => {
    const all = await searchLawyers();
    expect(all.length).toBeGreaterThanOrEqual(6);
  });

  it('filters by specialization', async () => {
    const results = await searchLawyers({ specialization: 'Criminal Law' });
    expect(results.length).toBeGreaterThan(0);
    for (const lawyer of results) {
      expect(lawyer.specialization).toBe('Criminal Law');
    }
  });

  it('filters by location', async () => {
    const results = await searchLawyers({ location: 'Bhopal' });
    expect(results.length).toBeGreaterThan(0);
    for (const lawyer of results) {
      expect(lawyer.location).toBe('Bhopal');
    }
  });

  it('filters by minimum experience', async () => {
    const results = await searchLawyers({ minExperience: 10 });
    expect(results.length).toBeGreaterThan(0);
    for (const lawyer of results) {
      expect(lawyer.experienceYears).toBeGreaterThanOrEqual(10);
    }
  });

  it('combines filters rather than treating them as alternatives', async () => {
    const results = await searchLawyers({ specialization: 'Criminal Law', location: 'Delhi' });
    for (const lawyer of results) {
      expect(lawyer.specialization).toBe('Criminal Law');
      expect(lawyer.location).toBe('Delhi');
    }
  });

  it('matches free text against name and practice areas', async () => {
    const byArea = await searchLawyers({ text: 'custody' });
    expect(byArea.length).toBeGreaterThan(0);

    const byName = await searchLawyers({ text: 'alpha' });
    expect(byName.map((l) => l.name)).toContain('Adv. Demo Alpha');
  });

  it('returns an empty array — not an error — when nothing matches', async () => {
    const results = await searchLawyers({ specialization: 'Cyber Law', location: 'Ranchi' });
    expect(results).toEqual([]);
  });

  it('ranks stronger profiles first', async () => {
    const results = await searchLawyers();
    for (let i = 1; i < results.length; i++) {
      expect(results[i - 1].rating).toBeGreaterThanOrEqual(results[i].rating);
    }
  });

  it('derives filter options from the dataset', () => {
    const { specializations, locations, experienceLevels } = getSearchOptions();
    expect(specializations.length).toBeGreaterThan(1);
    expect(locations.length).toBeGreaterThan(1);
    expect(experienceLevels).toContain(0);
  });
});

describe('VakilConnect demo API — availability', () => {
  it('offers upcoming dates with slot counts', async () => {
    const dates = await getAvailableDates('lw-alpha');
    expect(dates.length).toBeGreaterThan(0);
    for (const d of dates) {
      expect(d.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(d.label).toBeTruthy();
      expect(d.weekday).toBeTruthy();
    }
  });

  it('only offers future dates', async () => {
    const dates = await getAvailableDates('lw-alpha');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (const d of dates) {
      expect(new Date(`${d.date}T00:00:00`).getTime()).toBeGreaterThan(today.getTime());
    }
  });

  it('returns stable slots for the same lawyer and date', async () => {
    const [first] = await getAvailableDates('lw-alpha');
    const a = await getAvailability('lw-alpha', first.date);
    const b = await getAvailability('lw-alpha', first.date);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it('offers nothing for a lawyer not accepting clients', async () => {
    expect(await getAvailableDates('lw-hotel')).toEqual([]);
    expect(await getAvailability('lw-hotel', '2026-08-12')).toEqual([]);
  });

  it('rejects an unknown lawyer with a 404-shaped error', async () => {
    await expect(getLawyer('nope')).rejects.toBeInstanceOf(DemoApiError);
    await expect(getLawyer('nope')).rejects.toMatchObject({ status: 404 });
  });
});

describe('VakilConnect demo API — booking', () => {
  const firstBookableSlot = async (lawyerId = 'lw-alpha') => {
    const [day] = await getAvailableDates(lawyerId);
    const slots = await getAvailability(lawyerId, day.date);
    return { date: day.date, slot: slots.find((s) => s.available)! };
  };

  it('rejects a booking with no lawyer, date, or slot', async () => {
    await expect(createDemoBooking({ lawyerId: '', date: '', slotId: '' })).rejects.toThrow(
      /select a lawyer/i
    );
    await expect(
      createDemoBooking({ lawyerId: 'lw-alpha', date: '', slotId: '' })
    ).rejects.toThrow(/select a date/i);
    await expect(
      createDemoBooking({ lawyerId: 'lw-alpha', date: '2026-08-12', slotId: '' })
    ).rejects.toThrow(/time slot/i);
  });

  it('rejects a slot that is not available', async () => {
    const [day] = await getAvailableDates('lw-alpha');
    const slots = await getAvailability('lw-alpha', day.date);
    const taken = slots.find((s) => !s.available);
    if (taken) {
      await expect(
        createDemoBooking({ lawyerId: 'lw-alpha', date: day.date, slotId: taken.id })
      ).rejects.toMatchObject({ status: 409 });
    }
  });

  it('confirms a valid booking with a DEMO-prefixed reference', async () => {
    const { date, slot } = await firstBookableSlot();
    const confirmation = await createDemoBooking({
      lawyerId: 'lw-alpha',
      date,
      slotId: slot.id,
    });

    expect(confirmation.bookingId).toMatch(/^DEMO-[A-Z2-9]{6}$/);
    expect(confirmation.lawyerName).toBe('Adv. Demo Alpha');
    expect(confirmation.timeLabel).toBe(slot.label);
    expect(confirmation.isDemo).toBe(true);
  });
});

describe('demo data is never presented as live data', () => {
  it('marks every lawyer record as demo', async () => {
    for (const lawyer of await searchLawyers()) {
      expect(lawyer.isDemo).toBe(true);
    }
  });

  it('uses unmistakably fictional identities', async () => {
    for (const lawyer of await searchLawyers()) {
      expect(lawyer.name).toMatch(/^Adv\. Demo /);
      expect(lawyer.bio.toLowerCase()).toContain('sample profile');
    }
  });

  it('never issues a booking reference that could pass for real', async () => {
    const [day] = await getAvailableDates('lw-bravo');
    const slots = await getAvailability('lw-bravo', day.date);
    const slot = slots.find((s) => s.available)!;
    const confirmation = await createDemoBooking({
      lawyerId: 'lw-bravo',
      date: day.date,
      slotId: slot.id,
    });
    expect(confirmation.bookingId.startsWith('DEMO-')).toBe(true);
  });
});
