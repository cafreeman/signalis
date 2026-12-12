import { createDerived, createEffect, createSignal, untrack } from '@signalis/core';

const elapsedMs = createSignal(0);
const isRunning = createSignal(false);

// Formats the elapsed time as MM:SS.mmm
const formatted = createDerived(() => {
  const ms = elapsedMs.value;
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  const millis = ms % 1000;

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
});

createEffect(() => console.log(formatted.value));

// The interval only exists while `isRunning` is true. Every time the effect re-runs, or is disposed,
// the cleanup function it returned runs first.
createEffect(() => {
  if (!isRunning.value) return;

  const startedAt = Date.now() - untrack(() => elapsedMs.value);
  const id = setInterval(() => {
    elapsedMs.value = Date.now() - startedAt;
  }, 10);

  return () => clearInterval(id);
});

export const start = () => (isRunning.value = true);
export const stop = () => (isRunning.value = false);
export const reset = () => {
  isRunning.value = false;
  elapsedMs.value = 0;
};
