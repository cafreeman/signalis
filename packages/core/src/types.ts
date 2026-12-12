import type { Derived } from './derived.js';
import type { Reaction } from './reaction.js';
import type { Signal } from './signal.js';

/** A readable reactive source: a {@link Signal} or a {@link Derived}. */
export type ReactiveValue<T = unknown> = Signal<T> | Derived<T>;
export type ReactiveFunction<T = unknown> = Derived<T> | Reaction;

export type Context = Array<ReactiveValue>;
