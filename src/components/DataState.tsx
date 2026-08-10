import type { ApiRequestError } from '../api';
import './datastate.css';

interface Props {
  label: string;
  error?: ApiRequestError | null;
  onRetry?: () => void;
}

/**
 * Loading and error presentation shared by every remote-backed section.
 *
 * The error copy comes from ApiRequestError.userMessage — never the backend's
 * own message, a status line or a stack trace. The error CODE is shown in
 * monospace because it is the one piece a developer needs and it is safe: it
 * is our own vocabulary (PROJECT_NOT_FOUND, NETWORK_ERROR), not internals.
 */
export function Loading({ label }: { label: string }) {
  return (
    <p className="dstate coord" role="status" aria-live="polite">
      Loading {label}…
    </p>
  );
}

export function ErrorState({ label, error, onRetry }: Props) {
  return (
    <div className="dstate dstate--error" role="alert">
      <p className="dstate__msg">
        Could not load {label}. {error?.userMessage ?? 'Something went wrong.'}
      </p>
      {error && <p className="coord dstate__code">{error.code}</p>}
      {onRetry && (
        <button type="button" className="dstate__retry" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ label }: { label: string }) {
  return (
    <p className="dstate coord" role="status">
      No {label} to show.
    </p>
  );
}
