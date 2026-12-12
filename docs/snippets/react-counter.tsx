import { reactor, useDerived, useSignal, useSignalEffect } from '@signalis/react';

// `reactor` makes the component re-render when a signal it read during render changes
export const Counter = reactor(function Counter() {
  const count = useSignal(0);
  const doubled = useDerived(() => count.value * 2);

  useSignalEffect(() => {
    document.title = `Count: ${count.value}`;
  });

  return (
    <button onClick={() => count.value++}>
      {count.value} (doubled: {doubled.value})
    </button>
  );
});
