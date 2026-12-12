# Installation

Signalis needs Node 22.12 or newer for tooling, and works in any modern browser or JavaScript runtime. Everything is published as ES modules with TypeScript types included.

::: code-group

```sh [pnpm]
pnpm add @signalis/core
# or, for React (it re-exports @signalis/core)
pnpm add @signalis/react
```

```sh [npm]
npm install @signalis/core
# or, for React (it re-exports @signalis/core)
npm install @signalis/react
```

```sh [yarn]
yarn add @signalis/core
# or, for React (it re-exports @signalis/core)
yarn add @signalis/react
```

:::

`@signalis/react` has peer dependencies on `react` and `react-dom` 19.1 or newer.

::: tip One import is enough in React apps
`@signalis/react` re-exports everything from `@signalis/core`, so a React app can import `createSignal`, `createStore`, `reactor`, and the rest from the one package.
:::
