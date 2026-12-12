import type { Derived } from './derived.js';
import type { Reaction } from './reaction.js';
import { batchCount, DIRTY, markDependency, markUpdates, runReactions } from './state.js';

type Equality<T> = (oldValue: T, newValue: T) => boolean;

function baseEquality<T>(oldValue: T, newValue: T) {
  return oldValue === newValue;
}

function neverEqual(): boolean {
  return false;
}

const SignalTag = Symbol('Signal');

/**
 * The implementation behind {@link Signal}. Use {@link createSignal} rather than constructing one.
 *
 * @internal
 */
export class _Signal<T> {
  readonly type = SignalTag;
  private _value: T;
  private _isEqual: Equality<T>;

  /**
   * @internal
   */
  _observers: Array<Derived<unknown> | Reaction> | null = null;

  constructor(value: T, isEqual: Equality<T> | false = baseEquality) {
    this._value = value;

    if (isEqual === false) {
      this._isEqual = neverEqual;
    } else {
      this._isEqual = isEqual;
    }
  }

  // A signal always holds its current value, so there's nothing to validate. Computations call this
  // on each of their sources without checking whether the source is a signal or a derived.
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  validate() {}

  /**
   * Always true: a signal's value is current by definition (see `hasInvalidatedSource`).
   *
   * @internal
   */
  _isClean(): boolean {
    return true;
  }

  /**
   * The signal's current value.
   *
   * Reading `value` inside a derived, an effect, or a reactor component subscribes that
   * computation to this signal. Assigning a new value notifies every subscriber, unless the signal's
   * equality check says the new value equals the old one. Writes made inside {@link batch} are
   * delivered together when the outermost batch ends.
   */
  get value() {
    markDependency(this);
    return this._value;
  }

  // A write that changes the value marks every observer DIRTY, then validates whatever reactions
  // are scheduled. Inside a batch the reactions stay scheduled until the outermost batch ends
  // (`batchEnd`), so no effect observes a half-applied set of writes
  set value(newValue: T) {
    if (!this._isEqual(this._value, newValue)) {
      this._value = newValue;
      markUpdates(this, DIRTY);
      if (batchCount() === 0) {
        runReactions();
      }
    }
  }
}

// Define the public interface to Signal to expressly exclude `_isEqual`: forbidding other types
// from (even implicitly) depending on it very much simplifies the types throughout the rest of the
// system, because it eliminates a variance hazard. Additionally, doing this with `export interface`
// extending the underlying type makes it impossible for external callers to construct this
// directly, whether with the actual `new` operator *or* by trying to define an implementation of
// `Signal` matching the interface (since it has private fields).
// eslint-disable-next-line @typescript-eslint/no-empty-interface
/**
 * A box around a value that tells everything reading it when it changes. Read and write it through
 * `.value`. Create one with {@link createSignal}.
 *
 * @typeParam T - The type of the value the signal holds.
 */
export interface Signal<T> extends Omit<_Signal<T>, '_isEqual'> {}

/**
 * Create a {@link Signal} with no initial value. It starts as `null` and notifies on every write.
 *
 * @returns The new signal.
 */
export function createSignal(): Signal<unknown>;
/**
 * Create a {@link Signal}, the writable source of truth that the rest of the system reacts to.
 *
 * By default a write is ignored when the new value is `===` to the current one. Pass a custom
 * `isEqual` function to compare differently, or `false` to treat every write as a change, even
 * when the value is the same.
 *
 * @example
 * ```ts
 * import { createSignal, createEffect } from '@signalis/core';
 *
 * const count = createSignal(0);
 *
 * createEffect(() => console.log(`count is ${count.value}`)); // logs "count is 0"
 *
 * count.value = 1; // logs "count is 1"
 * count.value = 1; // nothing: the value didn't change
 * ```
 *
 * @example
 * Custom equality: only notify when the id changes.
 * ```ts
 * const user = createSignal({ id: 1, name: 'Ada' }, (a, b) => a.id === b.id);
 * ```
 *
 * @param value - The initial value.
 * @param isEqual - Decides whether a write is a change. Return `true` to treat the two values as
 * equal (and skip notifying). Pass `false` to always notify.
 * @returns A new signal holding `value`.
 */
export function createSignal<T>(value: T, isEqual?: Equality<T> | false): Signal<T>;
export function createSignal<T>(
  value?: T | null | undefined,
  isEqual?: Equality<T> | false,
): Signal<T> | Signal<unknown> {
  if (arguments.length === 0) {
    return new _Signal(null, neverEqual);
  }
  if (value == null) {
    return new _Signal(value);
  } else {
    return new _Signal(value, isEqual);
  }
}

/**
 * Type guard that returns `true` when `v` is a {@link Signal}.
 *
 * @param v - The value to check.
 */
export function isSignal(v: any): v is Signal<unknown> {
  return v.type === SignalTag;
}
