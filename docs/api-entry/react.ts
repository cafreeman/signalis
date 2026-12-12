/**
 * React bindings. Everything from `@signalis/core` is re-exported from this package too (see the [core reference](/api/core/)), so a React app needs only this one import.
 *
 * ```sh
 * pnpm add @signalis/react
 * ```
 *
 * @packageDocumentation
 */

// Entry point for the generated `@signalis/react` API reference. `@signalis/react` also re-exports
// everything in `@signalis/core`; those are documented once, under core, so they are left out here.
export { reactor } from '../../packages/react/src/reactor.js';
export { useDerived } from '../../packages/react/src/useDerived.js';
export { useSignal } from '../../packages/react/src/useSignal.js';
export { useSignalEffect } from '../../packages/react/src/useSignalEffect.js';
