# Core concepts

## The graph

Signalis keeps a graph of three kinds of node:

- **Signals** are writable values, the sources of the graph.
- **Derived values** are lazy, cached computations of other nodes.
- **Reactions** are side effects at the leaves. [`createEffect`](/api/core/functions/createEffect) and [`when`](/api/core/functions/when) are built on them.

Whenever a derived or an effect runs, every signal and derived it reads becomes one of its _sources_. This is automatic and is redone on every run, so a computation only depends on what it read most recently:

```ts
const useNickname = createSignal(true);
const nickname = createSignal('Ada');
const fullName = createSignal('Ada Lovelace');

// Depends on `nickname` while `useNickname` is true, and on `fullName` otherwise
const label = createDerived(() => (useNickname.value ? nickname.value : fullName.value));
```

## Push, then pull

Updates move through the graph in two phases.

1. **Push.** Writing a signal marks the nodes that read it as _dirty_, and the nodes below those as _stale_ ("a source might have changed"). No user code runs during this step, and each edge is only walked once per update.
2. **Pull.** A derived recomputes when something reads it. A stale derived first checks its sources, in order, and recomputes only if one of them actually produced a new value. If none did, it keeps its cached value and nothing below it re-runs.

Effects are the exception to laziness: once the write that dirtied them has finished propagating, they are checked and re-run, which is what pulls fresh values through the deriveds they read.

Two consequences are worth knowing:

- A derived that nothing reads costs nothing, however often its sources change.
- A derived that recomputes to the same value (compared with `===`) does not re-run its effects.

## Equality

A signal ignores a write when the new value is `===` the current one. [`createSignal`](/api/core/functions/createSignal) takes a custom `isEqual` function, or `false` to notify on every write. Objects are compared by reference by default, so write a new object, or use a [store](/api/core/functions/createStore), to change one.

## Batching

By default each write runs its effects immediately. Inside [`batch`](/api/core/functions/batch), effects are held back until the outermost batch ends, so none of them sees a half-applied set of writes, and each runs once. Reading a derived inside a batch always reflects the writes made so far. The order in which effects run after a batch is unspecified.

## Untracked reads

[`untrack`](/api/core/functions/untrack) runs a function without subscribing the current computation to anything it reads. Use it to read a value you need but don't want to react to.

## Cleanup and disposal

An effect can return a cleanup function. It runs when the effect is disposed, and the function [`createEffect`](/api/core/functions/createEffect) returns is the disposer. Disposing twice is safe. A derived has a `dispose()` too, but it is rarely needed: a derived with no readers holds nothing, and one that is read again after disposal simply resubscribes.

## Stores

A [store](/api/core/functions/createStore) wraps a plain object or array in a proxy with one signal per property, created lazily when a property is first read. Nested objects are wrapped as you reach them. Stores can't be assigned to directly; [`update`](/api/core/functions/update) hands you a draft you can mutate freely, and batches all the writes.

## Resources

A [resource](/api/core/functions/createResource) wraps a promise-returning function and exposes `loading`, `error`, and the latest value as signals. With a source, it refetches whenever the source changes. The previous value stays available while the next one loads.
