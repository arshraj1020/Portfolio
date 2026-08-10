import { useCallback, useEffect, useState } from 'react';
import { FiArrowLeft, FiCheck, FiSearch, FiX } from 'react-icons/fi';
import {
  createDemoBooking,
  getAvailability,
  getAvailableDates,
  getSearchOptions,
  searchLawyers,
  type AvailabilityDate,
  type BookingConfirmation,
  type City,
  type ConsultationSlot,
  type Lawyer,
  type Specialization,
} from '../api';
import './playground.css';

type Status = 'idle' | 'loading' | 'success' | 'error';
type View = 'search' | 'profile' | 'confirmed';

interface Props {
  onClose: () => void;
}

const { specializations, locations, experienceLevels } = getSearchOptions();

const experienceLabel = (years: number) => (years === 0 ? 'Any experience' : `${years}+ years`);

/**
 * VakilConnect — interactive demo.
 *
 * A recruiter can search, filter, open a profile, pick a slot, and submit a
 * booking. The filtering, validation, and booking rules are real code running
 * against a sample dataset; nothing is persisted and no appointment is created.
 *
 * All data access goes through `src/api`. This component has no idea whether
 * the responses come from a local dataset or a Spring Boot service.
 */
export default function VakilConnectPlayground({ onClose }: Props) {
  const [view, setView] = useState<View>('search');

  // --- search -------------------------------------------------------------
  const [specialization, setSpecialization] = useState<Specialization | 'Any'>('Any');
  const [location, setLocation] = useState<City | 'Any'>('Any');
  const [minExperience, setMinExperience] = useState(0);
  const [text, setText] = useState('');

  const [status, setStatus] = useState<Status>('idle');
  const [results, setResults] = useState<Lawyer[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // --- booking ------------------------------------------------------------
  const [lawyer, setLawyer] = useState<Lawyer | null>(null);
  const [dates, setDates] = useState<AvailabilityDate[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<ConsultationSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingConfirmation | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const runSearch = useCallback(async () => {
    setStatus('loading');
    setSearchError(null);
    try {
      const found = await searchLawyers({
        specialization,
        location,
        minExperience,
        text,
      });
      setResults(found);
      setStatus('success');
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Search failed.');
      setStatus('error');
    }
  }, [specialization, location, minExperience, text]);

  // Populate the initial roster so the demo is not an empty box on open.
  useEffect(() => {
    void runSearch();
    // Intentionally runs once — subsequent searches are user-initiated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openProfile = async (candidate: Lawyer) => {
    setLawyer(candidate);
    setView('profile');
    setSelectedDate(null);
    setSelectedSlot(null);
    setSlots([]);
    setBookingError(null);
    const available = await getAvailableDates(candidate.id);
    setDates(available);
  };

  const chooseDate = async (date: string) => {
    if (!lawyer) return;
    setSelectedDate(date);
    setSelectedSlot(null);
    setBookingError(null);
    setSlots(await getAvailability(lawyer.id, date));
  };

  const submitBooking = async () => {
    setBookingError(null);

    // Validation lives in the API layer so the rules survive the move to a real
    // backend. The UI only surfaces what comes back.
    setSubmitting(true);
    try {
      const confirmation = await createDemoBooking({
        lawyerId: lawyer?.id ?? '',
        date: selectedDate ?? '',
        slotId: selectedSlot ?? '',
      });
      setBooking(confirmation);
      setView('confirmed');
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const restart = () => {
    setBooking(null);
    setLawyer(null);
    setSelectedDate(null);
    setSelectedSlot(null);
    setView('search');
  };

  return (
    <div className="pg">
      <header className="pg__bar">
        <div className="pg__id">
          <span className="pg__badge">Interactive Demo</span>
          <h2 className="pg__title">VakilConnect</h2>
        </div>
        <button type="button" className="pg__close" onClick={onClose} aria-label="Close demo">
          <FiX />
        </button>
      </header>

      <p className="pg__notice" role="note">
        Demo environment — sample data. Every advocate below is fictional, and no
        booking made here is real.
      </p>

      {view === 'search' && (
        <div className="pg__body">
          <form
            className="pg__filters"
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
          >
            <div className="pg__field">
              <label htmlFor="pg-spec">Specialization</label>
              <select
                id="pg-spec"
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value as Specialization | 'Any')}
              >
                <option value="Any">Any specialization</option>
                {specializations.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="pg__field">
              <label htmlFor="pg-loc">Location</label>
              <select
                id="pg-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value as City | 'Any')}
              >
                <option value="Any">Any location</option>
                {locations.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="pg__field">
              <label htmlFor="pg-exp">Experience</label>
              <select
                id="pg-exp"
                value={minExperience}
                onChange={(e) => setMinExperience(Number(e.target.value))}
              >
                {experienceLevels.map((y) => (
                  <option key={y} value={y}>
                    {experienceLabel(y)}
                  </option>
                ))}
              </select>
            </div>

            <div className="pg__field pg__field--grow">
              <label htmlFor="pg-text">Name or practice area</label>
              <input
                id="pg-text"
                type="search"
                value={text}
                placeholder="e.g. bail, custody, Alpha"
                onChange={(e) => setText(e.target.value)}
              />
            </div>

            <button type="submit" className="pg__primary" disabled={status === 'loading'}>
              <FiSearch /> Search lawyers
            </button>
          </form>

          <div className="pg__results" aria-live="polite" aria-busy={status === 'loading'}>
            {status === 'loading' && <p className="pg__state coord">Searching…</p>}

            {status === 'error' && (
              <div className="pg__state pg__state--error">
                <p>{searchError}</p>
                <button type="button" className="pg__ghost" onClick={() => void runSearch()}>
                  Try again
                </button>
              </div>
            )}

            {status === 'success' && results.length === 0 && (
              <div className="pg__state">
                <p className="pg__empty-title">No advocates match those filters.</p>
                <p className="coord">Try widening the location or lowering the experience filter.</p>
              </div>
            )}

            {status === 'success' && results.length > 0 && (
              <>
                <p className="coord pg__count">
                  {results.length} sample {results.length === 1 ? 'advocate' : 'advocates'}
                </p>
                <ul className="pg__grid">
                  {results.map((l) => (
                    <li key={l.id} className="lw">
                      <div className="lw__head">
                        <h3 className="lw__name">{l.name}</h3>
                        <span className="lw__rating" aria-label={`Rated ${l.rating} out of 5`}>
                          ★ {l.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="lw__spec">{l.specialization}</p>
                      <p className="coord lw__meta">
                        {l.location} · {l.experienceYears} yrs · ₹{l.fee.toLocaleString('en-IN')}
                      </p>
                      <p className={`lw__avail ${l.acceptingClients ? 'is-open' : 'is-closed'}`}>
                        {l.acceptingClients ? 'Accepting clients' : 'Not accepting clients'}
                      </p>
                      <button
                        type="button"
                        className="pg__ghost"
                        onClick={() => void openProfile(l)}
                      >
                        View profile
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}

      {view === 'profile' && lawyer && (
        <div className="pg__body">
          <button type="button" className="pg__back" onClick={() => setView('search')}>
            <FiArrowLeft /> Back to results
          </button>

          <div className="pg__profile">
            <div>
              <h3 className="pg__pname">{lawyer.name}</h3>
              <p className="pg__pspec">
                {lawyer.specialization} · {lawyer.location}
              </p>
              <p className="coord pg__pmeta">
                {lawyer.experienceYears} years · ★ {lawyer.rating.toFixed(1)} · ₹
                {lawyer.fee.toLocaleString('en-IN')} per consultation
              </p>
              <p className="pg__bio">{lawyer.bio}</p>

              <h4 className="pg__label">Practice areas</h4>
              <div className="pg__chips">
                {lawyer.practiceAreas.map((a) => (
                  <span key={a} className="chip">
                    {a}
                  </span>
                ))}
              </div>

              <h4 className="pg__label">Education</h4>
              <ul className="pg__list">
                {lawyer.education.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>

              <h4 className="pg__label">Languages</h4>
              <p className="pg__bio">{lawyer.languages.join(', ')}</p>
            </div>

            <div className="pg__booking">
              <h4 className="pg__label">Select a date</h4>
              {dates.length === 0 ? (
                <p className="pg__state coord">
                  {lawyer.acceptingClients
                    ? 'No dates offered.'
                    : 'This advocate is not accepting new clients.'}
                </p>
              ) : (
                <div className="pg__dates" role="group" aria-label="Available dates">
                  {dates.map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      className="pg__date"
                      aria-pressed={selectedDate === d.date}
                      onClick={() => void chooseDate(d.date)}
                    >
                      <span className="coord">{d.weekday}</span>
                      <span className="pg__datenum">{d.label}</span>
                      <span className="coord">{d.slotCount} slots</span>
                    </button>
                  ))}
                </div>
              )}

              {selectedDate && (
                <>
                  <h4 className="pg__label">Select a time</h4>
                  <div className="pg__slots" role="group" aria-label="Available time slots">
                    {slots.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className="pg__slot"
                        disabled={!s.available}
                        aria-pressed={selectedSlot === s.id}
                        onClick={() => {
                          setSelectedSlot(s.id);
                          setBookingError(null);
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {bookingError && (
                <p className="pg__error" role="alert">
                  {bookingError}
                </p>
              )}

              {dates.length > 0 && (
                <button
                  type="button"
                  className="pg__primary pg__primary--full"
                  onClick={() => void submitBooking()}
                  disabled={submitting}
                >
                  {submitting ? 'Booking…' : 'Book consultation'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'confirmed' && booking && (
        <div className="pg__body">
          <div className="pg__confirm" role="status">
            <span className="pg__tick" aria-hidden>
              <FiCheck />
            </span>
            <h3 className="pg__pname">Demo booking confirmed</h3>
            <p className="coord pg__confirm-note">
              Nothing was saved and no email was sent. This confirmation exists only
              in your browser.
            </p>

            <dl className="pg__receipt">
              <div>
                <dt className="coord">Lawyer</dt>
                <dd>{booking.lawyerName}</dd>
              </div>
              <div>
                <dt className="coord">Specialization</dt>
                <dd>{booking.specialization}</dd>
              </div>
              <div>
                <dt className="coord">Date</dt>
                <dd>{booking.dateLabel}</dd>
              </div>
              <div>
                <dt className="coord">Time</dt>
                <dd>{booking.timeLabel}</dd>
              </div>
              <div>
                <dt className="coord">Booking ID</dt>
                <dd>{booking.bookingId}</dd>
              </div>
            </dl>

            <div className="pg__confirm-actions">
              <button type="button" className="pg__ghost" onClick={restart}>
                Book another
              </button>
              <button type="button" className="pg__primary" onClick={onClose}>
                Close demo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
