# Using it with React

`@signalis/react` adds four things to everything in `@signalis/core`: [`reactor`](/api/react/functions/reactor), [`useSignal`](/api/react/functions/useSignal), [`useDerived`](/api/react/functions/useDerived), and [`useSignalEffect`](/api/react/functions/useSignalEffect).

<<< @/snippets/react-counter.tsx

## `reactor` is what makes components reactive

Reading `.value` only subscribes a component if it is wrapped with `reactor`. A component without it renders the current value once and never hears about changes. Wrap each component where you define it; wrapping twice returns the same component.

## Component state and shared state

[`useSignal`](/api/react/functions/useSignal) creates a signal that lives as long as the component, like `useState`. A signal created at module level is shared by everything that reads it, with no context or provider:

<<< @/snippets/react-shared-state.tsx

## Hooks and dependencies

[`useDerived`](/api/react/functions/useDerived) and [`useSignalEffect`](/api/react/functions/useSignalEffect) track signals on their own, so their optional `deps` array is only for non-reactive inputs such as props. When a dep changes, the derived or effect is recreated.

## Rendering safety

Reads made during a render are collected and only subscribed once that render commits. A render that React abandons, whether to Suspense, an error boundary, or a concurrent restart, leaves nothing subscribed behind. Strict Mode's extra mount and unmount cycle is handled too.
