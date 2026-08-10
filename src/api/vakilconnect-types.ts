/**
 * VakilConnect interactive demo — domain contract.
 *
 * These types describe the shape a real VakilConnect REST API would return.
 * They live beside the rest of the API contract, separate from the portfolio
 * content types, because they model an application rather than a résumé.
 *
 * Everything served against this contract today is SAMPLE DATA. The `isDemo`
 * markers are part of the type, not a UI decoration — it should be impossible
 * to render a booking or a lawyer without knowing it came from the demo source.
 */

export type Specialization =
  | 'Criminal Law'
  | 'Family Law'
  | 'Corporate Law'
  | 'Property Law'
  | 'Cyber Law'
  | 'Labour Law';

export type City = 'Bhopal' | 'Ranchi' | 'Delhi' | 'Mumbai' | 'Bengaluru';

export interface Lawyer {
  id: string;
  /** Always a clearly fictional demo identity. Never a real person. */
  name: string;
  specialization: Specialization;
  location: City;
  experienceYears: number;
  rating: number;
  /** Consultation fee in INR. */
  fee: number;
  languages: string[];
  education: string[];
  practiceAreas: string[];
  bio: string;
  acceptingClients: boolean;
  /** Marks the record as sample data. Always true while there is no backend. */
  isDemo: true;
}

/** Filters map 1:1 onto query parameters of `GET /api/demo/vakilconnect/lawyers`. */
export interface LawyerSearchQuery {
  specialization?: Specialization | 'Any';
  location?: City | 'Any';
  /** Minimum years of experience. */
  minExperience?: number;
  /** Free-text match against name and practice areas. */
  text?: string;
}

export interface ConsultationSlot {
  id: string;
  /** Human-readable time, e.g. "4:30 PM". */
  label: string;
  available: boolean;
}

export interface AvailabilityDate {
  /** ISO date, e.g. "2026-08-12". */
  date: string;
  /** Human-readable, e.g. "12 Aug 2026". */
  label: string;
  /** Short weekday, e.g. "Wed". */
  weekday: string;
  slotCount: number;
}

export interface BookingRequest {
  lawyerId: string;
  date: string;
  slotId: string;
}

export interface BookingConfirmation {
  /** Always prefixed `DEMO-` so a confirmation can never be mistaken for real. */
  bookingId: string;
  lawyerName: string;
  specialization: Specialization;
  dateLabel: string;
  timeLabel: string;
  isDemo: true;
}

/** Thrown for validation and lookup failures, mirroring a 4xx API response. */
export class DemoApiError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'DemoApiError';
    this.status = status;
  }
}
