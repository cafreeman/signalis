import { describe, expect, test } from 'vitest';
import { createDerived, type Derived } from '../src/derived';
import { createEffect } from '../src/effect';
import { Reaction } from '../src/reaction';
import { createSignal, type Signal } from '../src/signal';
import type { ReactiveFunction, ReactiveValue } from '../src/types';

type Node = Signal<unknown> | Derived<unknown> | Reaction;

interface Slotted {
  _sources?: Array<ReactiveValue> | null;
  _sourceSlots?: Array<number> | null;
  _observers?: Array<ReactiveFunction> | null;
  _observerSlots?: Array<number> | null;
}

function count<T>(array: ReadonlyArray<T> | null | undefined, item: T): number {
  let n = 0;
  for (const v of array ?? []) {
    if (v === item) {
      n++;
    }
  }
  return n;
}

// Walk the graph reachable from `roots` (both up and down) and check that every edge pairs up:
// a computation lists a source exactly as many times as the source lists the computation. When the
// nodes carry back-index slot arrays, also check that every slot points at its partner entry.
function expectEdgesConsistent(...roots: Array<Node>): void {
  const seen = new Set<Node>();
  const queue: Array<Node> = [...roots];

  while (queue.length > 0) {
    const node = queue.pop()!;
    if (seen.has(node)) {
      continue;
    }
    seen.add(node);
    const n = node as unknown as Slotted;

    const sources = n._sources ?? [];
    for (let i = 0; i < sources.length; i++) {
      const source = sources[i] as unknown as Slotted & Node;
      queue.push(source);
      expect(count(source._observers, node as ReactiveFunction)).toBe(
        count(sources, source as ReactiveValue),
      );

      if (n._sourceSlots) {
        const slot = n._sourceSlots[i]!;
        expect(source._observers![slot]).toBe(node);
        expect(source._observerSlots![slot]).toBe(i);
      }
    }
    if (n._sourceSlots) {
      expect(n._sourceSlots.length).toBe(sources.length);
    }

    const observers = n._observers ?? [];
    for (let j = 0; j < observers.length; j++) {
      const observer = observers[j] as unknown as Slotted & Node;
      queue.push(observer);
      expect(count(observer._sources, node as ReactiveValue)).toBe(
        count(observers, observer as ReactiveFunction),
      );

      if (n._observerSlots) {
        const slot = n._observerSlots[j]!;
        expect(observer._sources![slot]).toBe(node);
        expect(observer._sourceSlots![slot]).toBe(j);
      }
    }
    if (n._observerSlots) {
      expect(n._observerSlots.length).toBe(observers.length);
    }
  }
}

describe('dependency edges', () => {
  test('reading the same signal several times in one computation links it once', () => {
    const s = createSignal(1);
    const d = createDerived(() => s.value + s.value + s.value);

    expect(d.value).toBe(3);
    expect(d._sources).toHaveLength(1);
    expect(s._observers).toHaveLength(1);

    s.value = 2;
    expect(d.value).toBe(6);
    expect(d._sources).toHaveLength(1);
    expect(s._observers).toHaveLength(1);
    expectEdgesConsistent(s, d);
  });

  test('repeated reads interleaved with other reads keep one edge per source', () => {
    const a = createSignal(1);
    const b = createSignal(2);
    const d = createDerived(() => a.value + b.value + a.value + b.value);

    expect(d.value).toBe(6);
    expect(d._sources).toEqual([a, b]);

    a.value = 3;
    expect(d.value).toBe(10);
    expect(d._sources).toEqual([a, b]);
    expect(a._observers).toHaveLength(1);
    expect(b._observers).toHaveLength(1);
    expectEdgesConsistent(a, b, d);
  });

  // The read stamp remembers only the last run that read a source, so a nested computation that
  // reads the same source between two reads by the outer one overwrites it, and the outer one's
  // second read links a duplicate edge. That's allowed: this asserts only values and run counts
  test('a nested read of the same source keeps values and run counts correct', () => {
    const s = createSignal(1);
    let innerRuns = 0;
    let outerRuns = 0;
    const inner = createDerived(() => {
      innerRuns++;
      return s.value * 10;
    });
    const outer = createDerived(() => {
      outerRuns++;
      return s.value + inner.value + s.value;
    });

    expect(outer.value).toBe(12);
    expect(innerRuns).toBe(1);
    expect(outerRuns).toBe(1);

    s.value = 2;
    expect(outer.value).toBe(24);
    expect(innerRuns).toBe(2);
    expect(outerRuns).toBe(2);

    outer.value;
    expect(outerRuns).toBe(2);
    expectEdgesConsistent(s, inner, outer);

    outer.dispose();
    inner.dispose();
    expect(s._observers).toHaveLength(0);
  });

  test('an outer computation keeps deduplicating after a nested run that reads other sources', () => {
    const s = createSignal(1);
    const t = createSignal(5);
    const inner = createDerived(() => t.value);
    const outer = createDerived(() => s.value + inner.value + s.value);

    expect(outer.value).toBe(7);
    expect(outer._sources).toEqual([s, inner]);
    expect(s._observers).toHaveLength(1);
  });

  test('an effect reading a signal several times runs once per write', () => {
    const s = createSignal(1);
    let runs = 0;
    createEffect(() => {
      runs++;
      for (let i = 0; i < 10; i++) {
        s.value;
      }
    });

    s.value = 2;
    expect(runs).toBe(2);
    expect(s._observers).toHaveLength(1);
  });

  test('dynamic dependencies keep edges consistent as they change', () => {
    const toggle = createSignal(true);
    const a = createSignal(1);
    const b = createSignal(2);
    const c = createSignal(3);
    const others = [a, b, c].map((s) => createDerived(() => s.value));
    for (const o of others) {
      o.value;
    }

    const d = createDerived(() => (toggle.value ? a.value + b.value : c.value + a.value + c.value));
    expect(d.value).toBe(3);
    expectEdgesConsistent(toggle, a, b, c, d, ...others);

    toggle.value = false;
    expect(d.value).toBe(7);
    expect(b._observers).toHaveLength(1);
    expectEdgesConsistent(toggle, a, b, c, d, ...others);

    toggle.value = true;
    expect(d.value).toBe(3);
    expect(c._observers).toHaveLength(1);
    expectEdgesConsistent(toggle, a, b, c, d, ...others);
  });

  test('partial reconciliation keeps the unchanged leading sources and edges consistent', () => {
    const first = createSignal(1);
    const toggle = createSignal(true);
    const a = createSignal(10);
    const b = createSignal(20);
    const d = createDerived(() => first.value + (toggle.value ? a.value : b.value + a.value));

    expect(d.value).toBe(11);
    expect(d._sources).toEqual([first, toggle, a]);

    toggle.value = false;
    expect(d.value).toBe(31);
    expect(d._sources).toEqual([first, toggle, b, a]);
    expectEdgesConsistent(first, toggle, a, b, d);

    toggle.value = true;
    expect(d.value).toBe(11);
    expect(d._sources).toEqual([first, toggle, a]);
    expect(b._observers).toHaveLength(0);
    expectEdgesConsistent(first, toggle, a, b, d);
  });

  test('shared sources stay consistent when many computations drop them in any order', () => {
    const shared = createSignal(0);
    const toggles = Array.from({ length: 20 }, () => createSignal(true));
    const ds = toggles.map((t, i) => createDerived(() => (t.value ? shared.value + i : i)));
    for (const d of ds) {
      d.value;
    }
    expect(shared._observers).toHaveLength(20);

    for (const i of [3, 19, 0, 7, 12, 1, 18, 5]) {
      toggles[i]!.value = false;
      ds[i]!.value;
      expectEdgesConsistent(shared, ...ds);
    }
    expect(shared._observers).toHaveLength(12);

    for (const i of [19, 3, 5]) {
      toggles[i]!.value = true;
      ds[i]!.value;
      expectEdgesConsistent(shared, ...ds);
    }
    expect(shared._observers).toHaveLength(15);

    shared.value = 100;
    expect(ds.map((d) => d.value)).toEqual(
      ds.map((_, i) => ([0, 1, 7, 12, 18].includes(i) ? i : 100 + i)),
    );
  });

  test('Derived#dispose unlinks every edge and a later read relinks them', () => {
    const a = createSignal(1);
    const b = createSignal(2);
    const keep = createDerived(() => a.value + b.value);
    keep.value;
    const d = createDerived(() => a.value + b.value + a.value);
    expect(d.value).toBe(4);

    d.dispose();
    expect(a._observers).toEqual([keep]);
    expect(b._observers).toEqual([keep]);
    expectEdgesConsistent(a, b, keep, d);

    expect(d.value).toBe(4);
    expect(a._observers).toHaveLength(2);
    expectEdgesConsistent(a, b, keep, d);
  });

  test('Reaction#dispose unlinks every edge', () => {
    const a = createSignal(1);
    const b = createSignal(2);
    const keep = createDerived(() => a.value);
    keep.value;
    const reaction = new Reaction(() => {
      reaction.trap(() => {
        a.value;
        b.value;
        keep.value;
      });
    });
    reaction.compute();
    expect(reaction._sources).toEqual([a, b, keep]);
    expectEdgesConsistent(a, b, keep, reaction);

    reaction.dispose();
    expect(a._observers).toEqual([keep]);
    expect(b._observers).toHaveLength(0);
    expect(keep._observers).toHaveLength(0);
    expectEdgesConsistent(a, b, keep);
  });

  test('deferred source collection links edges consistently', () => {
    const a = createSignal(1);
    const b = createSignal(2);
    const d = createDerived(() => a.value + b.value + a.value);

    d._beginSourceCollection();
    expect(d.value).toBe(4);
    expect(a._observers ?? []).toHaveLength(0);
    d._commitSourceCollection();
    expect(d._sources).toEqual([a, b]);
    expectEdgesConsistent(a, b, d);

    const reaction = new Reaction(() => {});
    reaction._beginSourceCollection();
    reaction.trap(() => {
      b.value;
      a.value;
      b.value;
    });
    reaction._commitSourceCollection();
    expect(reaction._sources).toEqual([b, a]);
    expectEdgesConsistent(a, b, d, reaction);

    reaction.dispose();
    d.dispose();
    expect(a._observers).toHaveLength(0);
    expect(b._observers).toHaveLength(0);
  });

  test('a derived that throws keeps consistent edges to the sources it read', () => {
    const a = createSignal(1);
    const fail = createSignal(false);
    const b = createSignal(2);
    const d = createDerived(() => {
      const x = a.value + a.value;
      if (fail.value) {
        throw new Error('boom');
      }
      return x + b.value;
    });

    expect(d.value).toBe(4);
    expectEdgesConsistent(a, fail, b, d);

    fail.value = true;
    expect(() => d.value).toThrow('boom');
    expect(d._sources).toEqual([a, fail]);
    expect(b._observers).toHaveLength(0);
    expectEdgesConsistent(a, fail, b, d);

    fail.value = false;
    expect(d.value).toBe(4);
    expect(d._sources).toEqual([a, fail, b]);
    expectEdgesConsistent(a, fail, b, d);
  });
});
