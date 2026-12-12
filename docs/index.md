---
layout: home

hero:
  name: Signalis
  text: Reactivity you can hold in your head
  tagline: Small, fast, composable primitives for reactive programs, with first-class React bindings.
  image:
    src: /logo.svg
    alt: Signalis
  actions:
    - theme: brand
      text: Get started
      link: /guide/
    - theme: alt
      text: API reference
      link: /api/
    - theme: alt
      text: GitHub
      link: https://github.com/cafreeman/signalis

features:
  - icon: ⚡
    title: Push-pull and lazy
    details: Writes push cheap "might be stale" marks down the graph. Derived values only recompute when something reads them, and only if a source really changed.
    link: /guide/core-concepts
    linkText: How it works
  - icon: 🧩
    title: A handful of primitives
    details: Signals, derived values, effects, resources, and stores compose into anything. Dependencies are tracked automatically, with nothing to subscribe or unsubscribe by hand.
    link: /api/core/
    linkText: Core API
  - icon: 🛡️
    title: Safe when code throws
    details: An error in a derived, an effect, or a batch never leaves the graph half-updated. Errors reach the code that asked for the work, or one global handler.
    link: /guide/error-handling
    linkText: Error handling
  - icon: ⚛️
    title: Made for React
    details: Wrap a component with reactor and it re-renders when the signals it read change. Concurrent rendering and Strict Mode safe.
    link: /guide/react
    linkText: React guide
---

## A taste

<<< @/snippets/counter.ts

## Where the docs come from

The [API reference](/api/) is generated from the TSDoc comments in the source on every build, so it is always the API that ships. The code samples in the guide and examples are real files that are type-checked against the packages, so they can't drift either.
