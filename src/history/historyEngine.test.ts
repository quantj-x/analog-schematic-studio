import { describe, expect, it } from 'vitest';
import {
  createHistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from './historyEngine';

describe('HistoryEngine', () => {
  it('supports multi-step undo/redo with deep snapshot isolation', () => {
    const s0 = { count: 0, items: ['a'] };
    let hist = createHistoryState<typeof s0>(10);

    // Step 1
    hist = pushHistory(hist, s0, 'Add b');
    const s1 = { count: 1, items: ['a', 'b'] };
    // Mutating original object must not mutate stored snapshot
    s0.items.push('MUTATED');

    // Step 2
    hist = pushHistory(hist, s1, 'Add c');
    const s2 = { count: 2, items: ['a', 'b', 'c'] };

    // Undo Step 2 -> s1
    const u1 = undoHistory(hist, s2)!;
    expect(u1.snapshot).toEqual({ count: 1, items: ['a', 'b'] });
    expect(u1.label).toBe('Add c');

    // Undo Step 1 -> s0 (unmutated!)
    const u2 = undoHistory(u1.history, u1.snapshot)!;
    expect(u2.snapshot).toEqual({ count: 0, items: ['a'] });
    expect(undoHistory(u2.history, u2.snapshot)).toBeNull();

    // Redo Step 1 -> s1
    const r1 = redoHistory(u2.history, u2.snapshot)!;
    expect(r1.snapshot).toEqual({ count: 1, items: ['a', 'b'] });

    // Redo Step 2 -> s2
    const r2 = redoHistory(r1.history, r1.snapshot)!;
    expect(r2.snapshot).toEqual({ count: 2, items: ['a', 'b', 'c'] });
    expect(redoHistory(r2.history, r2.snapshot)).toBeNull();
  });

  it('clears redo stack when a new edit is pushed after undo', () => {
    let hist = createHistoryState<number>(10);
    hist = pushHistory(hist, 1, 'to 2');
    const u = undoHistory(hist, 2)!;
    expect(u.history.future).toHaveLength(1);
    const branched = pushHistory(u.history, u.snapshot, 'to 99');
    expect(branched.future).toHaveLength(0);
  });

  it('coalesces a burst of same-field edits into one undo step, but not across fields or time', () => {
    let hist = createHistoryState<string>(50);
    // Typing "0.36u" one keystroke at a time into the L field of M1
    const t0 = 1_000_000;
    hist = pushHistory(hist, '0.18u', 'Edit M1', 'inst:m1:l', t0);
    hist = pushHistory(hist, '0', 'Edit M1', 'inst:m1:l', t0 + 150);
    hist = pushHistory(hist, '0.', 'Edit M1', 'inst:m1:l', t0 + 300);
    hist = pushHistory(hist, '0.3', 'Edit M1', 'inst:m1:l', t0 + 450);
    hist = pushHistory(hist, '0.36', 'Edit M1', 'inst:m1:l', t0 + 600);
    expect(hist.past).toHaveLength(1);
    // One undo restores the value from before the whole burst
    const u = undoHistory(hist, '0.36u')!;
    expect(u.snapshot).toBe('0.18u');

    // A different field starts a new step
    hist = pushHistory(hist, '0.36u', 'Edit M1', 'inst:m1:w', t0 + 700);
    expect(hist.past).toHaveLength(2);
    // Same field after the coalescing window starts a new step
    hist = pushHistory(hist, '2u', 'Edit M1', 'inst:m1:w', t0 + 700 + 5_000);
    expect(hist.past).toHaveLength(3);
    // Edits without a key never coalesce
    hist = pushHistory(hist, 'a', 'Move', undefined, t0 + 5_800);
    hist = pushHistory(hist, 'b', 'Move', undefined, t0 + 5_801);
    expect(hist.past).toHaveLength(5);
  });
});
