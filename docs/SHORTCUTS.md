# Cadence Virtuoso Keyboard Shortcuts Reference

Single-key canvas shortcuts automatically pause while typing in any `<input>`, `<textarea>`, `<select>`, or inline LaTeX editor so you can type values like `M1`, `C_L`, or `\Delta V_{th}` freely without triggering commands.

---

## 1. Core Virtuoso Commands

| Shortcut | Command | Behavior |
|---|---|---|
| **`I`** | **Add Instance** | Open Quick Component Picker (98+ symbols) & enter Instance Placement mode |
| **`W`** | **Wire** | Enter Wire routing mode (`Space` / `/` flips corner; `Enter` or double-click finishes) |
| **`Shift + W`** | **Cycle Wire Mode** | Cycle routing mode: **Orthogonal (90°) → 45° Octilinear → Straight Line** |
| **`M`** | **Move** | Move selected objects (or pick object to move) with automatic rubber-band wire updates |
| **`C`** | **Copy** | Stamp copies of selected objects (or pick object) with auto-incremented names (`M1 → M2`) |
| **`Q`** | **Properties** | Open and focus the Properties Inspector for the selected device, wire, or label |
| **`L`** | **Net Label** | Place a LaTeX-enabled electrical Net Label on a wire or pin |
| **`J`** | **Junction** | Toggle an explicit Junction dot at any wire crossing (90°, 45°, or diagonal) |
| **`E`** | **Open Subcircuit** | Descend into the editable transistor-level cell of a selected hierarchical block |
| **`Shift + E`** | **Return to Parent** | Return from a subcircuit cell back to the parent schematic |

---

## 2. Transform, Edit & Bulletproof `Esc` Cancel

| Shortcut | Command | Behavior |
|---|---|---|
| **`R`** | **Rotate 90° CW** | Rotate placing ghost, current selection, or arm single-click Rotate mode |
| **`Shift + R`** | **Flip Horizontal** | Mirror selected or placing component horizontally |
| **`Shift + V`** | **Flip Vertical** | Mirror selected or placing component vertically |
| **`Delete` / `Backspace`** | **Delete** | Delete selected objects (or undo last wire vertex while actively drawing a wire) |
| **`Esc`** | **Cancel / Select** | **Universal Safe Cancel**: immediately aborts any active modal, wire draft, placement, move (restoring original position & wires), copy, in-flight drag, marquee select, armed verb, inline LaTeX edit, or Publication Mode and returns cleanly to **Select Mode** |
| **`Ctrl/Cmd + Z`** | **Undo** | Undo last editing transaction |
| **`Ctrl/Cmd + Y`** *(or `Ctrl+Shift+Z`)* | **Redo** | Redo previously undone transaction |

---

## 3. View, Publication & Project

| Shortcut | Command | Behavior |
|---|---|---|
| **`F`** | **Fit to Screen** | Zoom and center the active schematic |
| **`Shift + F`** | **Fit Selection** | Zoom and center currently selected objects |
| **`G`** | **Toggle Grid** | Show or hide the schematic drafting grid |
| **`Shift + P`** | **Publication Mode** | Toggle clean textbook/paper Publication Mode (hides grid, pins, chrome, sidebars) |
| **`Ctrl/Cmd + S`** | **Save Project** | Save immediately to local workspace storage |
| **`Ctrl/Cmd + E`** | **Export Studio** | Open Publication Export Studio (150–2400 PPI PNG, Vector SVG, Vector PDF) |
| **`?`** | **Shortcut Help** | Open keyboard shortcut reference modal |
| **`Space + Drag`** *(or Middle-Drag)* | **Pan Canvas** | Smoothly pan the schematic viewport |
| **Double-Click Label** | **Inline LaTeX Edit** | Edit component name, Net Label, supply, or annotation inline with live LaTeX preview |
