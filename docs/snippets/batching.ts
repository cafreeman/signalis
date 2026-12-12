import { batch, createEffect, createSignal } from '@signalis/core';

const first = createSignal('Ada');
const last = createSignal('Lovelace');

createEffect(() => console.log(`${first.value} ${last.value}`)); // logs "Ada Lovelace"

first.value = 'Grace'; // logs "Grace Lovelace"

batch(() => {
  first.value = 'Margaret';
  last.value = 'Hamilton';
}); // logs once: "Margaret Hamilton"
