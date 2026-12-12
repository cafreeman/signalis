# Introduction

Signalis is a small reactivity library, influenced by [`@preact/signals`](https://preactjs.com/guide/v10/signals/), [SolidJS](https://www.solidjs.com/), and [Reactively](https://github.com/modderme123/reactively). It has two packages:

| Package                                                            | What it is                                                                             |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| [`@signalis/core`](https://www.npmjs.com/package/@signalis/core)   | The reactivity engine, with no dependencies and no framework assumptions.              |
| [`@signalis/react`](https://www.npmjs.com/package/@signalis/react) | React bindings. It also re-exports all of `@signalis/core`, so one import covers both. |

## The primitives

| Primitive                                                                                                          | Use it for                                                                      |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| [`createSignal`](/api/core/functions/createSignal)                                                                 | A writable value that notifies whatever read it.                                |
| [`createDerived`](/api/core/functions/createDerived)                                                               | A lazy, cached value computed from other values.                                |
| [`createEffect`](/api/core/functions/createEffect)                                                                 | A side effect that re-runs when what it read changes.                           |
| [`createResource`](/api/core/functions/createResource)                                                             | An async value with `loading` and `error` state, optionally driven by a source. |
| [`createStore`](/api/core/functions/createStore)                                                                   | A deeply reactive object or array, changed through `update`.                    |
| [`batch`](/api/core/functions/batch), [`untrack`](/api/core/functions/untrack), [`when`](/api/core/functions/when) | Control over when effects run and what they track.                              |

## Where to go next

1. [Install it](/guide/installation) and run the [quick start](/guide/quick-start).
2. Read [core concepts](/guide/core-concepts) to learn the model.
3. Browse the [examples](/examples/) or the generated [API reference](/api/).
