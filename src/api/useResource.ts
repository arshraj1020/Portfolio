import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiRequestError } from './http';

/**
 * The one hook components use to read remote data.
 *
 * Deliberately ~60 lines rather than a data library: this app needs request
 * cancellation, a discriminated state and a retry, and nothing else. Adding
 * React Query for four call sites would be a larger dependency than the
 * problem.
 *
 * What it guarantees:
 *  - exactly one request per dependency change, not one per render
 *  - the in-flight request is aborted when deps change or the component
 *    unmounts, so a slow earlier response can never overwrite a newer one
 *  - an aborted request is never reported as an error
 */

export type ResourceState<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: ApiRequestError };

export interface Resource<T> {
  state: ResourceState<T>;
  reload: () => void;
}

const LOADING = { status: 'loading', data: null, error: null } as const;

export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: readonly unknown[]
): Resource<T> {
  const [state, setState] = useState<ResourceState<T>>(LOADING);
  const [attempt, setAttempt] = useState(0);

  // Held in a ref so changing the loader identity between renders does not
  // retrigger the effect — the dependency array is the single source of truth
  // for when a refetch happens.
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setState(LOADING);

    loadRef
      .current(controller.signal)
      .then((data) => {
        if (!active) return;
        setState({ status: 'success', data, error: null });
      })
      .catch((err: unknown) => {
        // Superseded or unmounted — not a failure, and the newer request owns
        // the state now.
        if (!active || controller.signal.aborted) return;
        setState({
          status: 'error',
          data: null,
          error:
            err instanceof ApiRequestError
              ? err
              : new ApiRequestError(0, 'UNEXPECTED', 'Something went wrong'),
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
    // `deps` is the caller's declared dependency list, spread so each entry is
    // compared individually. The linter cannot see through the spread; the
    // contract is documented on the parameter instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { state, reload };
}
