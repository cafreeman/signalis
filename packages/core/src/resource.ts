import { createEffect } from './effect.js';
import { createSignal, type Signal } from './signal.js';
import type { ReactiveValue } from './types.js';
import { untrack } from './untrack.js';

type Fetcher<ValueType> = () => Promise<ValueType>;
type FetcherWithSource<SourceType, ValueType> = (source: SourceType) => Promise<ValueType>;

/**
 * An async value with built-in loading and error state, created by {@link createResource} without
 * a source. It starts fetching immediately and again whenever you call {@link Resource.refetch}.
 *
 * @typeParam ValueType - What the fetcher resolves to.
 */
export class Resource<ValueType> {
  private fetcher: Fetcher<ValueType>;
  /** `true` while a fetch is in flight. */
  loading = createSignal(false);
  /** The error from the latest fetch that rejected. */
  error: Signal<unknown> = createSignal();

  /** The value before the latest fetch started. A fetch never throws away the previous result. */
  last?: ValueType | undefined;
  /** The signal that holds the latest resolved value, or `undefined` before the first one. */
  current = createSignal<ValueType | undefined>(undefined);

  constructor(fetcher: Fetcher<ValueType>) {
    this.fetcher = fetcher;
    this.fetch();
  }

  /** The latest resolved value (reads {@link Resource.current}, so it is reactive). */
  get value() {
    return this.current.value;
  }

  private async fetch() {
    this.loading.value = true;

    try {
      // We always want to go ahead and update the previous state, so that we always end up
      // with both the previous result (if any) *and* the new value *or* error, and never
      // end up just throwing away data.
      this.last = untrack(() => this.current.value);
      this.current.value = await this.fetcher();
    } catch (err: unknown) {
      this.error.value = err;
    } finally {
      this.loading.value = false;
    }
  }

  /** Run the fetcher again. */
  refetch() {
    this.fetch();
  }
}

/**
 * An async value that refetches whenever its source changes, created by {@link createResource}
 * with a source.
 *
 * @typeParam ValueType - What the fetcher resolves to.
 * @typeParam SourceType - The type the source signal or derived holds.
 */
export class ResourceWithSource<ValueType, SourceType> {
  private fetcher: FetcherWithSource<SourceType, ValueType>;
  /** `true` while a fetch is in flight. */
  loading = createSignal(false);
  /** The error from the latest fetch that rejected. */
  error: Signal<unknown> = createSignal();

  /** The value before the latest fetch started. A fetch never throws away the previous result. */
  last?: ValueType | undefined;
  /** The signal that holds the latest resolved value, or `undefined` before the first one. */
  current = createSignal<ValueType | undefined>(undefined);

  constructor(
    source: ReactiveValue<SourceType>,
    fetcher: FetcherWithSource<SourceType, ValueType>,
  ) {
    this.fetcher = fetcher;
    createEffect(() => {
      const value = source.value;
      if (value === false || value === null || value === undefined) {
        return;
      }
      this.fetch(value);
    });
  }

  private async fetch(source: SourceType) {
    this.loading.value = true;

    try {
      // We always want to go ahead and update the previous state, so that we always end up
      // with both the previous result (if any) *and* the new value *or* error, and never
      // end up just throwing away data.
      // We suspend tracking here so that we don't add the resource's value as a dependency to the
      // effect that calls `fetch`
      this.last = untrack(() => this.current.value);
      this.current.value = await this.fetcher(source);
    } catch (err) {
      this.error.value = err;
    } finally {
      this.loading.value = false;
    }
  }

  /** The latest resolved value (reads {@link ResourceWithSource.current}, so it is reactive). */
  get value() {
    return this.current.value;
  }
}

/**
 * Create an async {@link Resource} that runs `fetcher` immediately: a value fetched by a promise-returning function, with `loading`
 * and `error` state kept in signals.
 *
 * With one argument, the fetcher runs immediately and again on `refetch()`. With a reactive
 * `source` (a signal or derived), the fetcher runs with the source's value each time it changes,
 * and is skipped while the source is `false`, `null`, or `undefined`.
 *
 * While a refetch is in flight the previous value stays available as `current`, and `last` keeps
 * the value from before the latest fetch.
 *
 * @example
 * ```ts
 * const userId = createSignal<number | null>(1);
 *
 * const user = createResource(userId, (id) => fetch(`/api/users/${id}`).then((r) => r.json()));
 *
 * createEffect(() => {
 *   if (user.loading.value) console.log('loading…');
 *   else if (user.error.value) console.log('failed', user.error.value);
 *   else console.log('loaded', user.value);
 * });
 * ```
 *
 * @param fetcher - Returns a promise for the value.
 * @returns The resource.
 */
export function createResource<ValueType>(fetcher: Fetcher<ValueType>): Resource<ValueType>;
/**
 * Create a {@link ResourceWithSource} that fetches whenever `source` changes.
 *
 * @param source - A signal or derived whose value is passed to the fetcher. The fetcher is skipped
 * while it is `false`, `null`, or `undefined`.
 * @param fetcher - Receives the source's value and returns a promise for the resource's value.
 * @returns The resource.
 */
export function createResource<SourceType, ValueType>(
  source: ReactiveValue<SourceType>,
  fetcher: FetcherWithSource<SourceType, ValueType>,
): ResourceWithSource<ValueType, SourceType>;
export function createResource<SourceType, ValueType>(
  sourceOrFetcher: ReactiveValue<SourceType> | Fetcher<ValueType>,
  fetcher?: FetcherWithSource<SourceType, ValueType>,
): ResourceWithSource<ValueType, SourceType> | Resource<ValueType> {
  if (typeof sourceOrFetcher === 'function') {
    return new Resource<ValueType>(sourceOrFetcher);
  } else {
    if (!fetcher || !(typeof fetcher === 'function')) {
      throw new Error('You must pass a fetcher function when creating a Resource.');
    }
    return new ResourceWithSource<ValueType, SourceType>(sourceOrFetcher, fetcher);
  }
}
