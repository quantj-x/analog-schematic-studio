export type ShortcutAction =
  | 'instance'
  | 'wire'
  | 'cycle-wire-mode'
  | 'move'
  | 'copy'
  | 'properties'
  | 'rotate'
  | 'mirror-x'
  | 'mirror-y'
  | 'label'
  | 'junction'
  | 'descend-cell'
  | 'return-parent'
  | 'delete'
  | 'cancel'
  | 'undo'
  | 'redo'
  | 'save'
  | 'export-dialog'
  | 'fit-screen'
  | 'fit-selection'
  | 'toggle-grid'
  | 'toggle-publication'
  | 'flip-wire-corner'
  | 'help';

export interface ShortcutBinding {
  action: ShortcutAction;
  /** Primary display key label */
  display: string;
  label: string;
  category: 'Virtuoso Commands' | 'Transform & Edit' | 'View & Project';
  description: string;
}

export const DEFAULT_SHORTCUT_REFERENCE: ShortcutBinding[] = [
  {
    action: 'instance',
    display: 'I',
    label: 'Instance',
    category: 'Virtuoso Commands',
    description: 'Open Quick Component Picker & enter Instance placement mode',
  },
  {
    action: 'wire',
    display: 'W',
    label: 'Wire',
    category: 'Virtuoso Commands',
    description: 'Enter Wire routing mode (Space / "/" flips corner, Shift+W switches mode)',
  },
  {
    action: 'cycle-wire-mode',
    display: 'Shift + W',
    label: 'Wire Mode',
    category: 'Virtuoso Commands',
    description: 'Cycle wire routing mode: Orthogonal → 45° → Straight Line',
  },
  {
    action: 'move',
    display: 'M',
    label: 'Move',
    category: 'Virtuoso Commands',
    description: 'Move selected objects (or click an object to move) with wire rubber-banding',
  },
  {
    action: 'copy',
    display: 'C',
    label: 'Copy',
    category: 'Virtuoso Commands',
    description: 'Copy selected objects (or click an object to copy) with auto-named instances',
  },
  {
    action: 'properties',
    display: 'Q',
    label: 'Properties',
    category: 'Virtuoso Commands',
    description: 'Open and focus Properties Editor for the selected device or net',
  },
  {
    action: 'label',
    display: 'L',
    label: 'Net Label',
    category: 'Virtuoso Commands',
    description: 'Place an electrical Net Label on a wire or pin',
  },
  {
    action: 'junction',
    display: 'J',
    label: 'Junction',
    category: 'Virtuoso Commands',
    description: 'Place or remove an explicit Junction at a wire crossing or tap',
  },
  {
    action: 'descend-cell',
    display: 'E',
    label: 'Open Subcircuit',
    category: 'Virtuoso Commands',
    description: 'Descend into the editable transistor-level cell of a hierarchical block',
  },
  {
    action: 'return-parent',
    display: 'Shift + E',
    label: 'Return to Top Cell',
    category: 'Virtuoso Commands',
    description: 'Return from a subcircuit cell back to the parent schematic',
  },
  {
    action: 'rotate',
    display: 'R',
    label: 'Rotate',
    category: 'Transform & Edit',
    description: 'Rotate 90° clockwise (active placement, selection, or click target)',
  },
  {
    action: 'mirror-x',
    display: 'Shift + R',
    label: 'Flip Horizontal',
    category: 'Transform & Edit',
    description: 'Mirror selected or placing component horizontally',
  },
  {
    action: 'mirror-y',
    display: 'Shift + V',
    label: 'Flip Vertical',
    category: 'Transform & Edit',
    description: 'Mirror selected or placing component vertically',
  },
  {
    action: 'delete',
    display: 'Delete',
    label: 'Delete',
    category: 'Transform & Edit',
    description: 'Delete selected objects (or pop last wire vertex while routing)',
  },
  {
    action: 'cancel',
    display: 'Esc',
    label: 'Cancel',
    category: 'Transform & Edit',
    description: 'Cancel active command, clear armed verb, and return to Select mode',
  },
  {
    action: 'undo',
    display: 'Ctrl/Cmd + Z',
    label: 'Undo',
    category: 'Transform & Edit',
    description: 'Undo the last editing transaction',
  },
  {
    action: 'redo',
    display: 'Ctrl/Cmd + Y',
    label: 'Redo',
    category: 'Transform & Edit',
    description: 'Redo the previously undone transaction (also Ctrl/Cmd + Shift + Z)',
  },
  {
    action: 'save',
    display: 'Ctrl/Cmd + S',
    label: 'Save Project',
    category: 'View & Project',
    description: 'Save project to local workspace storage',
  },
  {
    action: 'export-dialog',
    display: 'Ctrl/Cmd + E',
    label: 'Export Studio',
    category: 'View & Project',
    description: 'Open high-resolution PNG (150–2400 PPI), SVG & PDF Export dialog',
  },
  {
    action: 'toggle-publication',
    display: 'Shift + P',
    label: 'Publication Mode',
    category: 'View & Project',
    description: 'Toggle clean Publication Mode (hides grid, pins, and editing chrome)',
  },
  {
    action: 'fit-screen',
    display: 'F',
    label: 'Fit to Screen',
    category: 'View & Project',
    description: 'Zoom and pan to fit the entire schematic',
  },
  {
    action: 'fit-selection',
    display: 'Shift + F',
    label: 'Fit Selection',
    category: 'View & Project',
    description: 'Zoom and pan to fit currently selected objects',
  },
  {
    action: 'toggle-grid',
    display: 'G',
    label: 'Toggle Grid',
    category: 'View & Project',
    description: 'Show or hide schematic drafting grid',
  },
  {
    action: 'help',
    display: '?',
    label: 'Shortcut Help',
    category: 'View & Project',
    description: 'Open keyboard shortcut reference dialog',
  },
];

export type CustomKeyMap = Partial<Record<ShortcutAction, string>>;

export interface KeyEventLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/**
 * Returns true if the event target is a text input, textarea, select, or contentEditable
 * where single-letter canvas shortcuts (C, M, I, W, Q, R, etc.) must NOT fire.
 */
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean; getAttribute?: (n: string) => string | null };
  if (el.isContentEditable) return true;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (typeof el.getAttribute === 'function' && el.getAttribute('role') === 'textbox') return true;
  return false;
}

/**
 * Pure Virtuoso Shortcut Resolver.
 * Maps a keyboard event + context into a canonical ShortcutAction (or null).
 */
export function resolveShortcutAction(
  event: KeyEventLike,
  options: { isEditingText: boolean; customBindings?: CustomKeyMap } = { isEditingText: false },
): ShortcutAction | null {
  const primaryMod = Boolean(event.ctrlKey || event.metaKey);
  const shift = Boolean(event.shiftKey);
  const alt = Boolean(event.altKey);
  const rawKey = event.key;
  const key = rawKey.toLowerCase();

  // Escape always cancels (even from modal or after finishing input)
  if (rawKey === 'Escape') {
    return 'cancel';
  }

  // Primary modifier shortcuts (Ctrl/Cmd + S/E/Z/Y)
  if (primaryMod && !alt) {
    if (key === 's') return 'save';
    if (key === 'e') return 'export-dialog';
    if (!options.isEditingText) {
      if (key === 'z' && !shift) return 'undo';
      if (key === 'y' || (key === 'z' && shift)) return 'redo';
    }
    return null;
  }

  // Block all unmodified / shift-only canvas shortcuts while typing in an input field!
  if (options.isEditingText || alt) {
    return null;
  }

  // Check optional user-customized single-key overrides first
  if (options.customBindings && !shift) {
    for (const [action, boundKey] of Object.entries(options.customBindings)) {
      if (boundKey && boundKey.toLowerCase() === key) {
        return action as ShortcutAction;
      }
    }
  }

  if (shift) {
    if (key === 'r') return 'mirror-x';
    if (key === 'v') return 'mirror-y';
    if (key === 'f') return 'fit-selection';
    if (key === 'w') return 'cycle-wire-mode';
    if (key === 'e') return 'return-parent';
    if (key === 'p') return 'toggle-publication';
    if (rawKey === '?') return 'help';
    return null;
  }

  switch (key) {
    case 'i':
      return 'instance';
    case 'w':
      return 'wire';
    case 'm':
      return 'move';
    case 'c':
      return 'copy';
    case 'q':
      return 'properties';
    case 'r':
      return 'rotate';
    case 'l':
      return 'label';
    case 'j':
      return 'junction';
    case 'e':
      return 'descend-cell';
    case 'f':
      return 'fit-screen';
    case 'g':
      return 'toggle-grid';
    case 'delete':
    case 'backspace':
      return 'delete';
    case ' ':
    case '/':
      return 'flip-wire-corner';
    case '?':
      return 'help';
    default:
      return null;
  }
}
