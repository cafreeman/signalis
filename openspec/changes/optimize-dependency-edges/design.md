# Design

## Context

- **Recording reads.** `markDependency` compares each read with the running computation's previous sources in order: while they match, it only advances an index, and from the first mismatch on, it pushes reads into a new context. It doesn't check whether this run already read the source, so a repeated read either advances past a stale slot or pushes a duplicate.
- **Linking.** `reconcileSources` unlinks the old sources from the divergence index on, writes the new ones in, and pushes the computation onto each new source's `_observers`.
- **Unlinking.** `unlinkObservers` calls `spliceWhenKnown` for each source, which finds the computation in `_observers` with `findIndex` (allocating a closure) and then swaps the last entry into its slot and pops. Swap-and-pop is what makes observer order, and therefore effect order, depend on unlink history.
- **Order is pinned by a test.** `effect.spec.ts` "effects and derived computations run in a stable order through a branching graph" records the current order. The batch spec already says effect order after a batch is unspecified. The new `effects` spec extends that to all writes.
- **Precedent.** `optimize-graph-hot-paths` rejected linked-list edges (slower for computations with many dependencies) and dropped a change whose micro-benchmark gain didn't survive the full benchmark. Both rules apply here.

## Goals / Non-Goals

**Goals:**

- One edge per source per run, in the common case.
- Constant-time edge removal if the back-index bookkeeping passes its benchmark gate; otherwise keep the existing removal behavior and its known-issue test.
- Values, recompute counts and effect counts unchanged. The order test in `effect.spec.ts` keeps passing unchanged as a regression guard.

**Non-Goals:**

- Switching to linked-list edges.
- Guaranteeing no duplicates in every nesting pattern (see Decision 1).
- Shrinking per-node memory elsewhere (`Derived`'s field count). That needs a creation and heap benchmark first.

## Decisions

### 1. A read stamp per run

Every run of a computation (`Derived#compute`, `Reaction#compute`, `Reaction#trap`) gets a fresh run id from a global counter. It's saved and restored together with the running computation and context, so an outer computation gets its own id back after a nested one finishes. A source records the id of the last run that read it. `markDependency` returns early when the source's stamp equals the current run id, before the index comparison, and stamps it otherwise.

- **The check has to come before the index comparison.** Otherwise the second read compares itself with the next previous source, finds a mismatch, and starts a new context every run: worse than today.
- **Nested runs:** if a nested computation reads the same source between two reads by the outer one, it overwrites the stamp, and the outer computation's second read links a duplicate. That's exactly today's behavior, and every path already handles duplicates correctly, so this is a missed optimization, not a hazard.
- **Untracked reads** return before stamping, as they return before recording today.
- **Alternative rejected: a `Set` per run.** It allocates on every run.
- **Alternative rejected: checking only the previous source.** It catches only back-to-back repeats.
- **Prototype:** a prototype of the stamp alone passed the full suite (including the order test) and reduced the duplicate-read test from 3 edges to 1.

### 2. Back-indexed edges

Each computation keeps `_sourceSlots`, parallel to `_sources`: for source `i`, the computation's position in that source's `_observers`. Each source keeps `_observerSlots`, parallel to `_observers`: for observer `j`, that source's position in the observer's `_sources`.

- **Removing** the edge to source `i` reads the position from `_sourceSlots[i]`, moves the source's last observer into that position, updates that moved observer's `_sourceSlots` entry through `_observerSlots`, and pops both arrays. No scan, no closure.
- **Order is preserved.** Removal is still swap-and-pop on `_observers`, so without duplicates the resulting observer order is the same as today's. With duplicates, the slot that's removed can differ from the first match `findIndex` returns, which is why the `effects` spec states order is unspecified.
- **`reconcileSources`** writes both slot arrays wherever it writes `_sources` or pushes onto `_observers`, including the partial path that keeps leading sources.
- **Alternative rejected: linked-list edges.** Measured slower in `optimize-graph-hot-paths`.
- **Alternative rejected: a `Map` from observer to position per source.** It allocates and hashes on every link.

### 3. Land and measure them separately

Decision 1 is measured on its own before Decision 2. Decision 2 is kept only if the full benchmark shows no scenario regressing outside its run-to-run spread, the same rule `optimize-graph-hot-paths` used. The fan-out cost it fixes isn't in the benchmark's graphs, so its gain is shown by the known-issue test (element reads) and a fan-out timing script, while the benchmark guards against regressions.

If Decision 2 is rejected, revert its slot bookkeeping and slot-specific assertions, retain the general behavioral guards, and leave the linear-unlink test as an expected failure. Record the rejection and measurements here. Promote only the duplicate-read test and describe only common-case read deduplication in the changeset; do not claim constant-time removal or delete a known-issues file that still contains the unlink case. Completing this change then means the measured read-stamp optimization is finished, not that both initially proposed optimizations shipped.

## Risks / Trade-offs

- **[Slot bookkeeping goes out of sync]** A wrong slot corrupts the graph silently. → Add a test-only invariant check that walks a graph and verifies every slot pairs up, and run it after the dynamic-dependency, dispose, deferred-collection and error tests. Keep the `assert` in the removal path.
- **[Per-edge memory and link cost]** Two numbers per edge, and one more write on each link. → The Decision 3 benchmark gate. Drop Decision 2 if it fails.
- **[Effect order changes in code with duplicate edges]** → Allowed by the new spec. The order test in `effect.spec.ts` must pass unchanged.
- **[Run-id counter overflow]** → A plain number increments safely for longer than any process will run (2^53).

## Migration Plan

No API change. Ship as a `patch` changeset for `@signalis/core` describing only retained work: common-case read deduplication, plus constant-time removal only if Decision 2 survives its gate. The release wording must not promise deduplication across nested reads that overwrite the source stamp. Each retained decision lands as its own commit, so either can be reverted alone. Delete the known-issues file only after every case in it has been fixed and promoted; rejecting Decision 2 leaves its case open.

## Measurements and decisions (implementation)

Measured on a 4-core Linux container, Node 22.23. Two harnesses, both interleaving variants in separate processes and comparing means of per-process medians with Welch's t (|t| > 2.9 counts as meaningful):

- `pnpm bench --framework signalis` (the official six scenarios), 5 interleaved rounds of 10 samples per variant.
- A 21-scenario micro suite (scratch script, not committed): hot read path, untracked reads, 100-source computations, wide fan-out, deep chains (50 and 1,000), diamonds, repeated reads (3x, a 1,000-item loop, direct plus derived, nested), conditional dependencies on sources with 1, 100 and 3,000 observers, branch switching, effect churn (with and without a 1,000-observer source), derived create/dispose, node allocation, whole-graph creation and batched writes. 10 rounds per variant, 20 to 30 rounds for the noisy creation scenarios. An A/A run of the baseline against itself showed no scenario outside the spread.

### Decision 1 (read stamp): retained, with one change

The first version followed Decision 1 literally: a global current run id, saved and restored around every run. It regressed the deep chain by 15 to 21%, wide fan-out by 7% and the single-signal hot path by 7%. Two changes removed every regression:

- The stamp is checked after the index comparison, not before it. A read that matches the previous run's source at the current index is recorded without consulting the stamp; only a read that would start a new context checks it first. This still avoids the failure mode above (a repeated read never starts a context), and when the previous run already held a duplicate, advancing past it keeps the sources exactly as they were.
- The run id lives on the computation (`_runId`), not in global state. Restoring the running computation after a nested run restores its id too, so runs save and restore nothing extra. This costs one number per computation in addition to the stamp per source.

With both, no micro or official scenario regresses; repeated-read scenarios are 11 to 43% faster and untracked reads 35% faster.

### Reconciliation: an additional, measured improvement

While tuning Decision 2, splitting `reconcileSources` into a small inlinable check plus out-of-line relink and drop paths, and shrinking `_sources` with `pop` instead of assigning `length`, measured faster on its own: 19 to 31% on conditional-dependency and branch-switching scenarios, 7 to 14% on diamonds, batches and the hot path, and 2 to 10% on the official scenarios, with no regression. It landed as its own commit.

### Decision 2 (back-indexed slots): rejected

Slot arrays made dropping a dependency on a 3,000-observer source about 10x faster (19.6 ms to 1.9 ms) and effect churn on a 1,000-observer source 7x faster, and they passed every invariant test. They failed the gate against the same build without slots:

- Deep chain of 1,000 deriveds: 14 to 25% slower, in every run, even though that path never touches a slot. A chain of 50 showed no difference, and declaring the slot fields without allocating the arrays showed no difference, so the cost is the extra per-edge memory on large graphs. Pre-sizing the slot arrays made it worse (holey arrays).
- Branch switching across ten effects: 12 to 15% slower (the extra writes per relinked edge).
- Official `large web app` and `deep`: 9 to 20% slower than the build without slots (high variance, not significant on their own).

So the slot bookkeeping is reverted. The unlink case stays an expected failure in `packages/core/tests/known-issues.spec.ts`, and the changeset does not claim constant-time removal. The edge-consistency tests in `packages/core/tests/edges.spec.ts` stay as general guards; their slot checks are inactive because no slot arrays exist. A future attempt would need a representation that adds no per-edge memory to computations with few observers, for example back-indices only on sources whose observer count crosses a threshold.
