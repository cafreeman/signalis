import { Reaction } from './reaction.js';

/**
 * Options for {@link when}.
 */
export interface WhenOptions {
  /**
   * Stop after the first time the predicate is true, so the callback runs at most once.
   */
  final?: boolean;
}

/**
 * Run `fn` whenever `predicate` evaluates to true.
 *
 * The predicate is evaluated immediately and tracked like an effect. Whenever a change makes it re-evaluate, `fn` runs if the result is `true`, so without `final` it runs on every such re-evaluation, not only the first transition to true. With `{ final: true }` the
 * subscription is disposed as soon as it fires, which makes `when` a one-shot "wait until".
 * An error thrown on the first evaluation is thrown from `when`; later ones go to the handler
 * installed with {@link setErrorHandler}.
 *
 * @example
 * ```ts
 * const ready = createSignal(false);
 *
 * when(() => ready.value, () => console.log('ready!'), { final: true });
 *
 * ready.value = true; // logs "ready!" once, then the subscription ends
 * ```
 *
 * @param predicate - Evaluated reactively; `fn` runs when it returns `true`.
 * @param fn - The callback.
 * @param options - See {@link WhenOptions}.
 * @returns A function that disposes the subscription.
 */
export function when(predicate: () => boolean, fn: () => void, options?: WhenOptions): () => void {
  let reaction: Reaction;

  if (options && options.final) {
    reaction = new Reaction(function (this: Reaction) {
      let cond = false;

      this.trap(() => {
        cond = predicate();
      });

      if (cond) {
        // Dispose first, so the callback runs at most once even if it throws
        this.dispose();
        fn();
      }
    });
  } else {
    reaction = new Reaction(function (this: Reaction) {
      let cond = false;

      this.trap(() => {
        cond = predicate();
      });

      if (cond) {
        fn();
      }
    });
  }
  reaction._source = 'when';

  try {
    reaction.compute();
  } catch (error) {
    reaction.dispose();
    throw error;
  }

  return reaction.dispose.bind(reaction);
}
