# Examples

Each example is a real file in [`docs/snippets`](https://github.com/cafreeman/signalis/tree/main/docs/snippets) that is type-checked against the packages in CI.

## Stopwatch

Derived formatting, plus an effect whose cleanup function owns a timer. `untrack` reads the elapsed time without making the effect depend on it.

<<< @/snippets/stopwatch.ts

## Todo list with a store

Nested state in a store, a derived count that reads it directly, and changes made through `update`.

<<< @/snippets/todos.ts

## Async data with a resource

A resource driven by a signal: changing `userId` fetches the next user, and a `null` id skips the fetch.

<<< @/snippets/user-resource.ts

## React: state, derived values, and effects

<<< @/snippets/react-counter.tsx

## React: shared state

<<< @/snippets/react-shared-state.tsx
