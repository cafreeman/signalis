import { createSignal, type Signal } from '@signalis/core';
import { useState } from 'react';

/**
 * Create a `Signal` that lives as long as the component. The same signal is
 * returned on every render, so it keeps its state like `useState` does, but writing to it does not
 * itself re-render anything: components wrapped with {@link reactor} re-render when they read it.
 *
 * Pass a function to compute the initial value lazily, once.
 *
 * @example
 * ```tsx
 * const Counter = reactor(function Counter() {
 *   const count = useSignal(0);
 *   return <button onClick={() => count.value++}>{count.value}</button>;
 * });
 * ```
 *
 * @returns The signal.
 */
export function useSignal(): Signal<unknown>;
export function useSignal(value: null | undefined): Signal<unknown>;
/**
 * Create a signal whose initial value comes from `initializer`, which runs once, on the first render.
 *
 * @param initializer - Returns the initial value.
 * @returns The signal.
 */
export function useSignal<T>(initializer: () => T): Signal<T>;
/**
 * Create a signal holding `value`.
 *
 * @param value - The initial value.
 * @returns The signal.
 */
// Exclude<T, Function> prevents functions from matching this overload - they should match the initializer overload above
export function useSignal<T extends {}>(value: Exclude<T, Function>): Signal<T>;
export function useSignal<T>(
  valueOrInitializer?: T | (() => T) | null | undefined,
): Signal<T> | Signal<unknown> {
  // We use `useState`'s lazy initializer instead of `useMemo` because React
  // only guarantees that the initializer runs exactly once per component
  // instance, whereas React is allowed to discard a memo at any time, which
  // would silently replace the signal (and lose whatever state it held)
  const [signal] = useState(() => {
    // Handle no arguments
    if (valueOrInitializer === undefined) {
      return createSignal();
    }

    // Detect function initializer pattern
    if (typeof valueOrInitializer === 'function') {
      // Call initializer to get value
      return createSignal((valueOrInitializer as () => T)());
    }

    // Direct value
    return createSignal(valueOrInitializer as T);
  });

  return signal;
}
