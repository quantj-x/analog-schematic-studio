export interface HistoryEntry<T> {
  label: string;
  snapshot: T;
  timestamp: number;
  /** Consecutive edits sharing this key (within COALESCE_WINDOW_MS) merge into one undo step. */
  coalesceKey?: string;
}

/** Typing "0.36u" into a property field should be ONE undo step, not five. */
export const COALESCE_WINDOW_MS = 1200;

export interface HistoryState<T> {
  past: HistoryEntry<T>[];
  future: HistoryEntry<T>[];
  maxDepth: number;
}

export function cloneSnapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createHistoryState<T>(maxDepth = 100): HistoryState<T> {
  return {
    past: [],
    future: [],
    maxDepth,
  };
}

/**
 * Push the previous state onto the undo stack before applying a new edit.
 * Clears the redo stack.
 *
 * When `coalesceKey` matches the most recent entry and that entry is younger than
 * COALESCE_WINDOW_MS (and there is nothing to redo), the existing entry is kept:
 * its snapshot already holds the state from before the burst of edits started.
 */
export function pushHistory<T>(
  history: HistoryState<T>,
  previousSnapshot: T,
  label: string,
  coalesceKey?: string,
  now: number = Date.now(),
): HistoryState<T> {
  const last = history.past[history.past.length - 1];
  if (
    coalesceKey &&
    last &&
    last.coalesceKey === coalesceKey &&
    history.future.length === 0 &&
    now - last.timestamp <= COALESCE_WINDOW_MS
  ) {
    const refreshed = { ...last, timestamp: now };
    return {
      past: [...history.past.slice(0, -1), refreshed],
      future: [],
      maxDepth: history.maxDepth,
    };
  }

  const nextPast = [
    ...history.past,
    {
      label,
      snapshot: cloneSnapshot(previousSnapshot),
      timestamp: now,
      coalesceKey,
    },
  ];
  const trimmed =
    nextPast.length > history.maxDepth
      ? nextPast.slice(nextPast.length - history.maxDepth)
      : nextPast;

  return {
    past: trimmed,
    future: [],
    maxDepth: history.maxDepth,
  };
}

export function undoHistory<T>(
  history: HistoryState<T>,
  currentSnapshot: T,
): { history: HistoryState<T>; snapshot: T; label: string } | null {
  if (history.past.length === 0) return null;
  const previous = history.past[history.past.length - 1];
  const nextPast = history.past.slice(0, -1);
  const nextFuture = [
    ...history.future,
    {
      label: previous.label,
      snapshot: cloneSnapshot(currentSnapshot),
      timestamp: Date.now(),
    },
  ];
  return {
    history: {
      past: nextPast,
      future: nextFuture,
      maxDepth: history.maxDepth,
    },
    snapshot: cloneSnapshot(previous.snapshot),
    label: previous.label,
  };
}

export function redoHistory<T>(
  history: HistoryState<T>,
  currentSnapshot: T,
): { history: HistoryState<T>; snapshot: T; label: string } | null {
  if (history.future.length === 0) return null;
  const nextEntry = history.future[history.future.length - 1];
  const nextFuture = history.future.slice(0, -1);
  const nextPast = [
    ...history.past,
    {
      label: nextEntry.label,
      snapshot: cloneSnapshot(currentSnapshot),
      timestamp: Date.now(),
    },
  ];
  return {
    history: {
      past: nextPast,
      future: nextFuture,
      maxDepth: history.maxDepth,
    },
    snapshot: cloneSnapshot(nextEntry.snapshot),
    label: nextEntry.label,
  };
}
