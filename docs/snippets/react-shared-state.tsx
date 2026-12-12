import { createSignal, reactor } from '@signalis/react';

// State created outside a component is shared by everything that reads it
export const theme = createSignal<'light' | 'dark'>('light');

export const ThemeToggle = reactor(function ThemeToggle() {
  return (
    <button onClick={() => (theme.value = theme.value === 'light' ? 'dark' : 'light')}>
      Theme: {theme.value}
    </button>
  );
});

export const Page = reactor(function Page() {
  return <main className={theme.value}>Same signal, re-rendered on its own.</main>;
});
