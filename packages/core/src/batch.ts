import { batchStart, batchEnd } from './state.js';

/**
 * Run `cb`, holding back effects until it finishes, so that several writes are seen as one change.
 *
 * Without a batch, each write to a signal runs the effects that depend on it immediately. Inside a
 * batch they wait until the outermost batch ends, so no effect ever observes a half-applied set of
 * writes. Batches nest, and effects still run if `cb` throws. The order in which effects run after
 * a batch is unspecified.
 *
 * @example
 * ```ts
 * const first = createSignal('Ada');
 * const last = createSignal('Lovelace');
 *
 * createEffect(() => console.log(`${first.value} ${last.value}`)); // "Ada Lovelace"
 *
 * batch(() => {
 *   first.value = 'Grace';
 *   last.value = 'Hopper';
 * }); // logs once: "Grace Hopper"
 * ```
 *
 * @param cb - The function to run.
 */
export function batch(cb: () => void): void {
  batchStart();
  try {
    cb();
  } finally {
    // We end the batch in a `finally` so that an exception thrown from `cb` can never
    // leave the system stuck inside a never-ending batch, which would hold back
    // the effects of every later write forever
    batchEnd();
  }
}
