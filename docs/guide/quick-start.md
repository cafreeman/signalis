# Quick start

## Signals, derived values, and effects

A **signal** holds a value, a **derived** value is computed from other values, and an **effect** runs a side effect whenever the values it read change. Nothing is subscribed by hand: reading `.value` inside a derived or an effect is what links them.

<<< @/snippets/counter.ts

## Batching writes

Each write runs the effects that depend on it. Wrap several writes in [`batch`](/api/core/functions/batch) to run those effects once, after all of them.

<<< @/snippets/batching.ts

## Stores for nested state

For objects and arrays, [`createStore`](/api/core/functions/createStore) tracks each property separately, so changing one field only re-runs what read that field. There is no `.value`; read properties directly, and change them with [`update`](/api/core/functions/update).

<<< @/snippets/todos.ts

## React

Wrap a component with [`reactor`](/api/react/functions/reactor), and it re-renders when the signals it read while rendering change.

<<< @/snippets/react-counter.tsx

Continue with [core concepts](/guide/core-concepts), or see complete [examples](/examples/).
