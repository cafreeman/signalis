# Error handling

A throw in user code never leaves the reactive graph half-updated. Where the error _surfaces_ depends on who asked for the work:

| What threw                                                  | Where the error goes                                                                    |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A derived's function, when it is read                       | Thrown from that read, and again on each read until a source changes.                   |
| An effect, on its first run                                 | Thrown from [`createEffect`](/api/core/functions/createEffect); the effect is disposed. |
| The first check of [`when`](/api/core/functions/when)       | Thrown from `when`; the subscription is disposed.                                       |
| The callback passed to [`batch`](/api/core/functions/batch) | Thrown from `batch`, after the batched effects have run.                                |
| An effect, when it re-runs because a source changed         | The [error handler](/api/core/functions/setErrorHandler), or an uncaught error.         |
| An effect's cleanup function, when the disposer is called   | Thrown from the disposer, after the effect has been unsubscribed.                       |

A write never throws because an effect it triggered did: that effect has no caller to throw to.

## Handling errors from effects

Install a handler with [`setErrorHandler`](/api/core/functions/setErrorHandler). It receives the error and an [`ErrorInfo`](/api/core/interfaces/ErrorInfo) saying whether it came from an `effect`, a `when`, or a bare `reaction`.

```ts
import { setErrorHandler } from '@signalis/core';

const restore = setErrorHandler((error, { source }) => {
  reportToMonitoring(error, { source });
});

// later, put back whatever handler was installed before
restore();
```

With no handler installed, the error is reported on a later task (through `reportError` where it exists), so it shows up as an uncaught error without interrupting the rest of the update.

## Derived values that throw

A derived caches its error as its result, so a failing derived behaves like any other value: its observers are notified when it starts or stops failing, and it recovers as soon as a source it read changes. A derived that throws a _promise_ (the Suspense convention for "not ready yet") recomputes once that promise settles.
