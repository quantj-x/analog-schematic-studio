# Wire Routing & Electrical Connectivity Guide

**Analog Schematic Studio** combines clean schematic drafting with a strict topological **Connectivity Engine** (`src/connectivity/connectivityEngine.ts`) and generalized **Wire Engine** (`src/wire/wireEngine.ts`) supporting three routing modes without sacrificing electrical accuracy.

---

## 1. Three Wire Routing Modes

Switch modes anytime from the **Top Toolbar segmented switcher (`90° | 45° | Line`)**, the **Wire menu**, the **Canvas HUD**, or by pressing **`Shift + W`**:

| Mode | Shortcut / Button | Routing Behavior | Typical Use Case |
|---|---|---|---|
| **Orthogonal (90°)** *(Default)* | `90°` / `Shift+W` | Strict Manhattan horizontal/vertical legs (`Space` or `/` flips H-First ↔ V-First corner) | Standard Razavi & Virtuoso CMOS schematics |
| **45° Octilinear** | `45°` / `Shift+W` | Combines 0°, 90°, and exact 45° diagonal legs (`Space` flips diagonal-first vs axis-first) | Compact cross-coupled latches, differential bridges, sense amplifiers |
| **Straight Line** | `Line` / `Shift+W` | Direct arbitrary-angle straight segment from vertex to vertex | Cross-coupled diagonals, bridge rectifiers, textbook conceptual arrows |

---

## 2. Crossing vs. Electrical Connection Rules (All Angles)

A core rule of analog IC schematics is that **two wires crossing visually NEVER connect automatically**:

- **Non-Connecting Crossing**: When two wire segments cross strictly in their interiors (whether 90°, 45°, or arbitrary-angle straight lines), `getGeneralStrictCrossing()` records a crossing point. Both wires remain **electrically isolated** in separate nets. Optional visual bridge hops can be toggled via `View → Crossing Bridge Hops`.
- **Automatic T-Junction**: Starting or terminating a wire directly on the interior of an existing wire automatically splits the target wire and inserts an explicit **Junction** (`explicit: true`) with a solid junction dot.
- **Manual Crossing Junction (`J`)**: Press **`J`** to enter Junction Mode. All non-connecting crossings highlight with amber rings; clicking any crossing splits both wires (at any angle) and inserts an explicit Junction merging them into one electrical net. Clicking an existing Junction removes it and seamlessly merges collinear segments back into unbroken wires.
- **Pin-to-Pin & Net Label Merging**:
  - Direct touching pins or wire endpoints at identical world coordinates connect automatically.
  - Placing identical **Net Labels** (e.g., `V_{in}`, `SAP`, `\phi`) or global supply symbols (`V_{DD}`, `GND`) merges disconnected wire islands into a single logical net.

---

## 3. Rubber-Band Wire Maintenance on Component Move

When moving a component (`M` or direct drag), `updateWiresForTransformedInstances()` preserves electrical topology:

- Wires with **both** ends inside the moved selection translate rigidly together.
- Wires with **one** end attached to a moved pin dynamically stretch while preserving their routing geometry (orthogonal wires remain strictly orthogonal; straight/octilinear wires update cleanly to the new pin position).
- Pressing **`Esc`** mid-move or mid-drag immediately restores the pre-move cell snapshot (`restoreTransientCell`) with zero corrupted wire segments or orphan junctions.
