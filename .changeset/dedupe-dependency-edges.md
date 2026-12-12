---
'@signalis/core': patch
---

Link each source once per computation run, and reconcile changed dependencies faster

- A derived or effect that reads the same signal or derived several times in one run now records one dependency edge for it instead of one per read, so marking, validating and unlinking no longer walk duplicates. A loop that reads a shared signal once per item no longer grows that signal's observer list with the loop. This covers the common case: when a nested derived reads the same source in between two reads by the outer computation, the outer one can still record a duplicate edge, which is harmless
- Computations whose dependencies change between runs (conditional reads, branch switching) update their dependency lists with less work
- Reading a signal or derived outside any computation is faster
- The order in which effects run after a write is now documented as unspecified, not only after a batch. Run counts are unchanged: an effect still runs once per write or batch
