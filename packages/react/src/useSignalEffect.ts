import { createEffect } from '@signalis/core';
import type { DependencyList } from 'react';
import { useEffect } from 'react';
import { EMPTY } from './empty.js';

/**
 * Run a reactive effect (see `createEffect` in `@signalis/core`) for the lifetime of the component.
 * The effect starts after the component mounts, re-runs when the signals it read change, and is
 * disposed on unmount.
 *
 * `deps` works like the dependency array of `useEffect` and is for non-reactive inputs such as
 * props: when one changes, the effect is disposed and started again.
 *
 * @example
 * ```tsx
 * const count = createSignal(0);
 *
 * function Title({ prefix }: { prefix: string }) {
 *   useSignalEffect(() => {
 *     document.title = `${prefix}: ${count.value}`;
 *   }, [prefix]);
 *   return null;
 * }
 * ```
 *
 * @param fn - The effect body. May return a cleanup function.
 * @param deps - Non-reactive values `fn` closes over. Defaults to none.
 */
export function useSignalEffect(fn: () => void | (() => void), deps: DependencyList = EMPTY): void {
  useEffect(() => {
    return createEffect(fn);
  }, deps);
}
