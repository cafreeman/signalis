import { resumeTracking, suspendTracking } from './state.js';

/**
 * Run `cb` and return its result without subscribing the surrounding effect or derived to anything
 * `cb` reads.
 *
 * @example
 * ```ts
 * const a = createSignal(1);
 * const b = createSignal(2);
 *
 * createEffect(() => {
 *   // re-runs when `a` changes, but not when `b` does
 *   console.log(a.value + untrack(() => b.value));
 * });
 * ```
 *
 * @param cb - The function to run without tracking.
 * @returns Whatever `cb` returns.
 */
export function untrack<T>(cb: () => T): T {
  suspendTracking();

  try {
    const result = cb();
    return result;
  } finally {
    resumeTracking();
  }
}
