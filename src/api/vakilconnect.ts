import { demoLawyers } from '../data/vakilconnect-demo';
import {
  DemoApiError,
  type AvailabilityDate,
  type BookingConfirmation,
  type BookingRequest,
  type ConsultationSlot,
  type Lawyer,
  type LawyerSearchQuery,
} from './vakilconnect-types';

/**
 * VakilConnect demo API.
 *
 * Every function here is async even though the data is local. That is not
 * decoration: lawyer search, availability, and booking are inherently
 * server-side operations, so the contract is written the way a real
 * `GET /api/demo/vakilconnect/lawyers` would behave. When the Spring Boot
 * endpoints exist, only the bodies of these functions change.
 *
 * There are NO artificial delays. The promises resolve on the next microtask,
 * so the UI's loading state is driven by real pending state rather than a
 * timer pretending to be a network.
 */

const ok = <T>(value: T): Promise<T> => Promise.resolve(value);

/** Deterministic 32-bit hash. Same lawyer + day always yields the same slots. */
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SLOT_TIMES = ['10:00 AM', '11:30 AM', '2:00 PM', '4:30 PM', '6:00 PM'];
const DAYS_OFFERED = 5;

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function buildSlots(lawyerId: string, date: string): ConsultationSlot[] {
  return SLOT_TIMES.map((label, i) => ({
    id: `${date}::${i}`,
    label,
    // Deterministic per lawyer, day, and slot — so re-rendering never reshuffles
    // what the user is looking at.
    available: hash(`${lawyerId}|${date}|${i}`) % 10 > 3,
  }));
}

/** Search the demo roster. Filtering is real; nothing is pre-baked. */
export function searchLawyers(query: LawyerSearchQuery = {}): Promise<Lawyer[]> {
  const { specialization, location, minExperience, text } = query;
  const needle = text?.trim().toLowerCase() ?? '';

  const results = demoLawyers.filter((lawyer) => {
    if (specialization && specialization !== 'Any' && lawyer.specialization !== specialization) {
      return false;
    }
    if (location && location !== 'Any' && lawyer.location !== location) {
      return false;
    }
    if (typeof minExperience === 'number' && lawyer.experienceYears < minExperience) {
      return false;
    }
    if (needle) {
      const haystack = [lawyer.name, lawyer.specialization, ...lawyer.practiceAreas]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
    return true;
  });

  // Strongest first, which is what a real ranking would approximate.
  return ok(
    [...results].sort(
      (a, b) => b.rating - a.rating || b.experienceYears - a.experienceYears
    )
  );
}

export function getLawyer(id: string): Promise<Lawyer> {
  const lawyer = demoLawyers.find((l) => l.id === id);
  if (!lawyer) {
    return Promise.reject(new DemoApiError(`No lawyer with id "${id}"`, 404));
  }
  return ok(lawyer);
}

/** The next few days offered for consultation, starting tomorrow. */
export function getAvailableDates(lawyerId: string): Promise<AvailabilityDate[]> {
  const lawyer = demoLawyers.find((l) => l.id === lawyerId);
  if (!lawyer) {
    return Promise.reject(new DemoApiError(`No lawyer with id "${lawyerId}"`, 404));
  }
  if (!lawyer.acceptingClients) return ok([]);

  const dates: AvailabilityDate[] = [];
  for (let offset = 1; offset <= DAYS_OFFERED; offset++) {
    const day = new Date();
    day.setDate(day.getDate() + offset);
    const date = isoDate(day);
    dates.push({
      date,
      label: day.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      weekday: day.toLocaleDateString('en-GB', { weekday: 'short' }),
      slotCount: buildSlots(lawyerId, date).filter((s) => s.available).length,
    });
  }
  return ok(dates);
}

export function getAvailability(lawyerId: string, date: string): Promise<ConsultationSlot[]> {
  const lawyer = demoLawyers.find((l) => l.id === lawyerId);
  if (!lawyer) {
    return Promise.reject(new DemoApiError(`No lawyer with id "${lawyerId}"`, 404));
  }
  if (!lawyer.acceptingClients) return ok([]);
  return ok(buildSlots(lawyerId, date));
}

function bookingReference(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `DEMO-${out}`;
}

/**
 * Record a demo booking.
 *
 * Nothing is persisted, no email is sent, and no appointment exists anywhere.
 * The reference is always prefixed `DEMO-`. Validation is real, and mirrors
 * what the server would reject.
 */
export function createDemoBooking(request: BookingRequest): Promise<BookingConfirmation> {
  const { lawyerId, date, slotId } = request;

  if (!lawyerId) return Promise.reject(new DemoApiError('Select a lawyer to continue.'));
  if (!date) return Promise.reject(new DemoApiError('Select a date for your consultation.'));
  if (!slotId) return Promise.reject(new DemoApiError('Select a time slot to continue.'));

  const lawyer = demoLawyers.find((l) => l.id === lawyerId);
  if (!lawyer) return Promise.reject(new DemoApiError(`No lawyer with id "${lawyerId}"`, 404));
  if (!lawyer.acceptingClients) {
    return Promise.reject(new DemoApiError(`${lawyer.name} is not accepting new clients.`, 409));
  }

  const slot = buildSlots(lawyerId, date).find((s) => s.id === slotId);
  if (!slot) return Promise.reject(new DemoApiError('That time slot is no longer offered.', 404));
  if (!slot.available) {
    return Promise.reject(new DemoApiError('That time slot has already been taken.', 409));
  }

  const day = new Date(`${date}T00:00:00`);

  return ok({
    bookingId: bookingReference(),
    lawyerName: lawyer.name,
    specialization: lawyer.specialization,
    dateLabel: day.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    timeLabel: slot.label,
    isDemo: true as const,
  });
}

/** Filter options for the search form, derived from the dataset. */
export function getSearchOptions(): {
  specializations: string[];
  locations: string[];
  experienceLevels: number[];
} {
  return {
    specializations: [...new Set(demoLawyers.map((l) => l.specialization))].sort(),
    locations: [...new Set(demoLawyers.map((l) => l.location))].sort(),
    experienceLevels: [0, 3, 5, 10],
  };
}
