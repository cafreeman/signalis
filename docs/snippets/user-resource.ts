import { createEffect, createResource, createSignal } from '@signalis/core';

interface User {
  id: number;
  name: string;
}

const userId = createSignal<number | null>(1);

// Fetches whenever `userId` changes, and skips the fetch while it is `null`
const user = createResource(userId, async (id): Promise<User> => {
  const response = await fetch(`/api/users/${id}`);
  if (!response.ok) throw new Error(`Request failed with ${response.status}`);
  return response.json();
});

createEffect(() => {
  if (user.loading.value) {
    console.log('Loading…');
  } else if (user.error.value) {
    console.log('Failed:', user.error.value);
  } else {
    console.log('Loaded:', user.value?.name);
  }
});

userId.value = 2; // fetches the next user; the previous one stays in `user.value` until it arrives
