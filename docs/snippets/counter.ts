import { createDerived, createEffect, createSignal } from '@signalis/core';

const count = createSignal(0);
const doubled = createDerived(() => count.value * 2);

createEffect(() => {
  console.log(`count: ${count.value}, doubled: ${doubled.value}`);
}); // logs "count: 0, doubled: 0"

count.value = 5; // logs "count: 5, doubled: 10"
