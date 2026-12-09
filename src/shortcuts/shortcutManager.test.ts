import { describe, expect, it } from 'vitest';
import { isEditableTarget, resolveShortcutAction } from './shortcutManager';

describe('Virtuoso ShortcutManager', () => {
  it('maps all required Cadence Virtuoso shortcuts accurately', () => {
    expect(resolveShortcutAction({ key: 'i' })).toBe('instance');
    expect(resolveShortcutAction({ key: 'w' })).toBe('wire');
    expect(resolveShortcutAction({ key: 'm' })).toBe('move');
    expect(resolveShortcutAction({ key: 'c' })).toBe('copy');
    expect(resolveShortcutAction({ key: 'q' })).toBe('properties');
    expect(resolveShortcutAction({ key: 'r' })).toBe('rotate');
    expect(resolveShortcutAction({ key: 'R', shiftKey: true })).toBe('mirror-x');
    expect(resolveShortcutAction({ key: 'V', shiftKey: true })).toBe('mirror-y');
    expect(resolveShortcutAction({ key: 'Delete' })).toBe('delete');
    expect(resolveShortcutAction({ key: 'Escape' })).toBe('cancel');
    expect(resolveShortcutAction({ key: 'z', ctrlKey: true })).toBe('undo');
    expect(resolveShortcutAction({ key: 'y', ctrlKey: true })).toBe('redo');
    expect(resolveShortcutAction({ key: 'z', metaKey: true, shiftKey: true })).toBe('redo');
    expect(resolveShortcutAction({ key: 's', ctrlKey: true })).toBe('save');
    expect(resolveShortcutAction({ key: 'f' })).toBe('fit-screen');
    expect(resolveShortcutAction({ key: 'F', shiftKey: true })).toBe('fit-selection');
  });

  it('prevents canvas shortcuts from firing when typing inside text inputs', () => {
    expect(resolveShortcutAction({ key: 'c' }, { isEditingText: true })).toBeNull();
    expect(resolveShortcutAction({ key: 'm' }, { isEditingText: true })).toBeNull();
    expect(resolveShortcutAction({ key: 'w' }, { isEditingText: true })).toBeNull();
    expect(resolveShortcutAction({ key: 'r' }, { isEditingText: true })).toBeNull();
    // Ctrl+S and Escape still work cleanly
    expect(resolveShortcutAction({ key: 's', ctrlKey: true }, { isEditingText: true })).toBe('save');
    expect(resolveShortcutAction({ key: 'Escape' }, { isEditingText: true })).toBe('cancel');

    const input = document.createElement('input');
    const div = document.createElement('div');
    expect(isEditableTarget(input)).toBe(true);
    expect(isEditableTarget(div)).toBe(false);
  });
});
