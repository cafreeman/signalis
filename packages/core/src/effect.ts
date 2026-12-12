import { Reaction } from './reaction.js';

/**
 * Run `fn` now and again whenever any signal or derived it read changes.
 *
 * Dependencies are tracked automatically on every run, so an effect only subscribes to what it
 * actually read last time. `fn` may return a cleanup function, which is called when the effect is
 * disposed.
 *
 * If `fn` throws on its first run, the error is thrown from `createEffect` and no effect is left
 * running. If it throws on a later run, the error goes to the handler installed with
 * {@link setErrorHandler} instead, because there is no caller to throw to.
 *
 * @example
 * ```ts
 * const count = createSignal(0);
 *
 * const dispose = createEffect(() => {
 *   const id = setInterval(() => console.log(count.value), 1000);
 *   return () => clearInterval(id); // cleanup
 * });
 *
 * dispose(); // stop the effect and run its cleanup
 * ```
 *
 * @param fn - The effect body. May return a cleanup function.
 * @returns A function that disposes the effect.
 */
export function createEffect(fn: () => void | (() => void)): () => void {
  const effect = new Reaction(function (this: Reaction) {
    return this.trap(fn);
  });
  effect._source = 'effect';

  try {
    effect.compute();
  } catch (error) {
    // The caller gets the error and no disposer, so nothing else could ever stop this effect
    effect.dispose();
    throw error;
  }

  return effect.dispose.bind(effect);
}
