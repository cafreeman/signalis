import {
  batchCount,
  CLEAN,
  DIRTY,
  getContextIndex,
  getCurrentContext,
  getRunningComputation,
  type NOTCLEAN,
  runReactions,
  scheduleReaction,
  setContextIndex,
  setCurrentContext,
  setRunningComputation,
  STALE,
  type STATUS,
} from './state.js';
import { type ErrorSource, reportEffectError } from './error.js';
import type { Context, ReactiveValue } from './types.js';
import { hasInvalidatedSource, reconcileSources, unlinkObservers } from './utils.js';

const ReactionTag = Symbol('Reaction');

/**
 * The low-level building block under {@link createEffect} and {@link when}: a side effect at the
 * leaves of the reactive graph. Most code should use those instead; framework bindings use
 * `Reaction` directly.
 *
 * @remarks
 * Its sources are whatever is read inside `trap`. When one changes, the reaction is scheduled and
 * runs the function it was constructed with.
 */
// Reaction
//
// A side effect at the leaves of the graph. Its sources are whatever is read inside `trap` (or,
// for `createEffect`, inside the effect callback, which runs in a `trap`). When a source changes,
// the reaction is marked and scheduled, and `runReactions` validates it: if a source really did
// change, `compute` runs the reaction's function (see "How updates flow through the graph" in
// `state.ts`).
export class Reaction {
  readonly type = ReactionTag;
  private _initialized = false;
  /**
   * @internal
   */
  _sources: Array<ReactiveValue> | null = null;

  private _fn: () => void | (() => void);

  private _cleanupFn?: () => void;
  private _isCollecting = false;
  private _hasPendingSources = false;
  private _pendingContext: Context | null = null;
  private _pendingContextIndex = 0;

  /**
   * @internal
   */
  status: STATUS = CLEAN;

  /** Whether {@link Reaction.dispose} has been called. */
  isDisposed = false;

  /**
   * Which construct to name when this reaction's error is reported to the error handler.
   *
   * @internal
   */
  _source: ErrorSource = 'reaction';

  /**
   * Whether this reaction is waiting in the queue that `runReactions` drains (see
   * `scheduleReaction`).
   *
   * @internal
   */
  _isScheduled = false;

  constructor(fn: () => void | (() => void), cleanup?: () => void) {
    this._fn = fn;

    if (cleanup) {
      this._cleanupFn = cleanup;
      this._initialized = true;
    }
  }

  /**
   * Run `trapFn`, subscribing this reaction to every signal and derived it reads, and replacing the
   * subscriptions from the previous run. Returns whatever `trapFn` returns.
   */
  trap(trapFn: () => void | (() => void)) {
    if (this.isDisposed) {
      return;
    }
    const prevContext = getCurrentContext();
    const prevContextIndex = getContextIndex();
    const prevComputation = getRunningComputation();

    setCurrentContext(null);
    setContextIndex(0);
    setRunningComputation(this);

    try {
      const cleanupFn = trapFn();

      if (this._isCollecting) {
        this._pendingContext = getCurrentContext();
        this._pendingContextIndex = getContextIndex();
        this._hasPendingSources = true;
      } else {
        reconcileSources(this);
      }

      return cleanupFn;
    } catch (error) {
      // Keep the sources read before the throw, so the reaction runs again when any of them changes.
      // A collecting render records nothing: one that suspended or errored must leave no observers
      if (!this._isCollecting) {
        reconcileSources(this);
      }
      throw error;
    } finally {
      setCurrentContext(prevContext);
      setContextIndex(prevContextIndex);
      setRunningComputation(prevComputation);
    }
  }

  validate() {
    if (this.isDisposed) {
      return;
    }
    // A reaction that runs here was scheduled by a change, so nobody is waiting on it to throw: the
    // error goes to the error handler instead. `runReactions` never sees a throw, and the reaction
    // always settles CLEAN, so a later change can schedule it again
    try {
      if (this.status === STALE) {
        const { _sources: sources } = this;
        if (sources) {
          for (let i = 0; i < sources.length; i++) {
            sources[i]?.validate();
            // Have to recast here because `validate` might end up changing the status to something
            // besides STALE
            if ((this.status as STATUS) === DIRTY) {
              // As soon as we find a single DIRTY source, we know that we need to re-compute, so we
              // immediately bail
              break;
            }
          }
        }
      }

      if (this.status === DIRTY) {
        this.compute();
      }
    } catch (error) {
      reportEffectError(error, this._source);
    } finally {
      // Settling CLEAN has to come after `compute`: while it runs the reaction stays DIRTY, so a
      // write to one of its own sources doesn't schedule it again
      this.status = CLEAN;
    }
  }

  compute(): void | (() => void) {
    if (this.isDisposed) {
      return;
    }
    const prevContext = getCurrentContext();
    const prevContextIndex = getContextIndex();
    const prevComputation = getRunningComputation();

    setCurrentContext(null);
    setContextIndex(0);
    setRunningComputation(this);

    try {
      if (this._initialized) {
        this._fn();
      } else {
        // If this is our first compute, we check to see if the callback returns a cleanup function
        // and save it if so, then mark the instance as initialized so we don't check any further
        const cleanupFn = this._fn();
        if (cleanupFn) {
          this._cleanupFn = cleanupFn;
        }
        this._initialized = true;
      }
    } finally {
      setCurrentContext(prevContext);
      setContextIndex(prevContextIndex);
      setRunningComputation(prevComputation);
    }
  }

  /**
   * @internal
   */
  markUpdate(status: NOTCLEAN) {
    // CLEAN < STALE < DIRTY. Reactions have no observers, so marking one just raises its status and
    // queues it for `runReactions`, which validates it: a STALE reaction checks its sources and
    // runs only if one of them actually changed, and a DIRTY one runs unconditionally.
    if (this.status < status) {
      scheduleReaction(this);

      this.status = status;
    }
  }

  /**
   * @internal
   */
  _beginSourceCollection() {
    this._isCollecting = true;
    this._hasPendingSources = false;
  }

  /**
   * @internal
   */
  _commitSourceCollection() {
    if (!this._isCollecting) {
      return;
    }

    this._isCollecting = false;

    if (this._hasPendingSources) {
      reconcileSources(this, this._pendingContext, this._pendingContextIndex);
      this._hasPendingSources = false;

      // A source we just linked may have been invalidated since we read it, and it won't tell us,
      // because it already left CLEAN before we were its observer. Marking ourselves STALE queues
      // us to check our sources and run if one of them changed. Nothing else is going to drain the
      // queue until the next write, so we run it now, unless a batch will run it when it ends
      if (hasInvalidatedSource(this, this._pendingContextIndex)) {
        this.markUpdate(STALE);

        if (batchCount() === 0) {
          runReactions();
        }
      }
    }
  }

  /**
   * Unsubscribe from every source and run the cleanup function, if any. Safe to call twice.
   */
  dispose() {
    // A second dispose must not unlink again or run the cleanup again
    if (this.isDisposed) {
      return;
    }
    // Pass 0 as the start index so we unlink from *all* of our sources, no
    // matter what computation (if any) is running when dispose is called
    unlinkObservers(this, 0);
    this.isDisposed = true;
    this._isCollecting = false;
    this._hasPendingSources = false;
    if (this._cleanupFn) {
      this._cleanupFn();
    }
  }
}

/**
 * Type guard that returns `true` when `v` is a {@link Reaction}.
 *
 * @param v - The value to check.
 */
export function isReaction(v: any): v is Reaction {
  return v.type === ReactionTag;
}
