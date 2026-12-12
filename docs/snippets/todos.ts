import { createDerived, createEffect, createStore, update } from '@signalis/core';

interface Todo {
  id: number;
  text: string;
  done: boolean;
}

const todos = createStore<{ items: Todo[] }>({ items: [] });

// Derived values read store properties directly: no `.value`
const remaining = createDerived(() => todos.items.filter((todo) => !todo.done).length);

createEffect(() => console.log(`${remaining.value} left`));

let nextId = 1;

export function addTodo(text: string) {
  update(todos, (draft) => {
    draft.items.push({ id: nextId++, text, done: false });
  });
}

export function toggleTodo(id: number) {
  update(todos, (draft) => {
    const todo = draft.items.find((item) => item.id === id);
    if (todo) todo.done = !todo.done;
  });
}
