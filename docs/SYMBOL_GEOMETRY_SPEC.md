# Symbol Geometry & Visual Design Specification

**Analog Schematic Studio** implements a unified **Symbol Geometry System** calibrated for publication-grade CMOS analog circuit schematics inspired by classic analog IC textbooks (such as Behzad Razavi's *Design of Analog CMOS Integrated Circuits*) while keeping Cadence Virtuoso drafting speed and precision.

---

## 1. Unified Grid & Coordinate Rules

- **Base Grid Pitch**: `20` logical world units (configurable to `10` fine or `40` coarse).
- **Strict Pin Alignment**: Every pin across all **99 built-in symbols** and every generated Custom Symbol sits strictly on an integer multiple of `20` units (`|pin.x % 20| === 0`, `|pin.y % 20| === 0`). Verified automatically by `src/library/symbols.test.ts`.
- **MOSFET Drawing Conventions**: Uses single canonical `nmos`, `pmos`, `nmos4`, `pmos4`, `dep_nmos`, and `dep_pmos` symbols with zero library duplication. Switch project-wide between classic analog source arrows (`pmosStyle: 'arrow'`), digital gate-bubble PMOS / arrowless NMOS (`'bubble'`), or both (`'both'`) via the Transistors sidebar pill (`Arrows | ○ / Plain`), `View → MOSFET Symbol Convention`, or Properties panel — and optionally override `symbolStyle` on any individual MOSFET instance. Pin coordinates (`G`, `S`, `D`, `B`) never change between conventions.
- **Origin Symmetry**:
  - Two-terminal vertical passives (`R`, `C`, `L`, Diodes, Sources) center symmetrically at `(0, 0)` with pins at `(0, -40)` and `(0, +40)` (total height `80` units).
  - MOSFETs and BJTs share a unified `64 × 80` body footprint (`G/B` at `(-40, 0)`, top terminal `D/S/C` at `(20, -40)`, bottom terminal `S/D/E` at `(20, +40)`). Stacking a PMOS above an NMOS aligns their drains (`x = 20`) and gates (`x = -40`) cleanly along a single vertical axis.
  - 4-terminal MOSFETs (`NMOS4`, `PMOS4`) expose the Bulk (`B`) pin strictly on grid at `(40, 0)` without distorting channel proportions.
  - Amplifiers & Comparators share a calibrated triangular aspect ratio (`bounds: x = -40..40, y = -40..40`, differential inputs at `(-40, -20)` and `(-40, +20)`, output at `(40, 0)`).
  - Hierarchical functional blocks (Analog Building Blocks, Latches, DRAM Circuits) use uniform rounded rectangular blocks (`halfW = 40..60`, `halfH = 40..60`) with `20`-unit pin stubs and internal crisp pin labels.

---

## 2. Stroke Weight & Circular Endpoint Grammar

| Element | Stroke / Radius | Visual Role |
|---|---|---|
| Component Body / Leads | `1.65 px` (plates/channels `1.8–2.2 px`) | Crisp primary schematic silhouette |
| Signal Wires | `1.55 px` (`2.2 px` selected/highlighted) | Clean separation from heavy device plates |
| Open Unconnected Pin | Hollow Circle (`r = 3.2 px`, fill = canvas surface, stroke `#64748B`) | Clearly signals unconnected terminal in Edit Mode (hidden in Publication Mode & exports) |
| Connected Pin (selected) | Solid Teal Circle (`r = 2.9 px`, fill `#0D9488`) | Visual verification of electrical attachment during selection |
| Electrical Junction Dot | Solid Filled Circle (`r = 3.2 px`, fill = ink) | Explicit 4-way or T-junction electrical connection |
| Dangling Wire Endpoint | Hollow Amber Circle (`r = 2.9 px`, stroke `#D97706`) | Highlights unfinished wire ends in Edit Mode (hidden in Publication Mode & exports) |
| Highlighted Net Pin | Vivid Emerald Circle (`r = 4.3 px`, white border) | Active net tracing from Net Explorer |

---

## 3. Three MOSFET Display Modes

To prevent Virtuoso-style text clutter while retaining full SPICE-ready electrical parameters, every schematic supports **3 global display modes** (with optional per-instance override in the Properties Inspector):

1. **Minimal Mode (Default — Razavi Textbook Style)**
   - Shows only the crisp italic serif device identifier (e.g., $M_1$, $M_2$, $R_1$, $C_L$).
   - Hides sizing parameters until requested so figures remain publication-clean.
2. **Annotated Mode (`W/L = ...`)**
   - Displays concise sizing directly beneath the device name in canonical format: `W/L = 2u/0.18u` (or passive values such as `10k`, `100f`).
3. **Full Properties Mode**
   - Displays full engineering parameters: `W/L = 2u/0.18u, M=2, nf=4, NMOS` plus any user-defined custom parameters (`ad`, `sa`, etc.).

---

## 4. Annotation Layout Engine & Collision Avoidance

Implemented in [`src/layout/annotationLayoutEngine.ts`](../src/layout/annotationLayoutEngine.ts) and shared identically between the interactive SVG canvas and standalone SVG/PNG/PDF exports:

- Computes exact vector glyph bounding boxes directly from the pure-vector LaTeX engine (`measureLatexExpression`).
- Evaluates candidate placements around each component body, Net Label anchor, and optional Pin Name against **5 obstacle classes**:
  1. Wire segments (`penalty = 1000` — labels never cover wires)
  2. Component bodies (`penalty = 900`)
  3. Junction dots (`penalty = 850`)
  4. Previously placed labels (`penalty = 700`)
  5. Pin endpoints (`penalty = 350`)
- **Manual Override Preservation**: Dragging any component label or Net Label directly on the canvas stores an explicit `labelOffset: { x, y }`, which the layout engine preserves verbatim across edits, saves, and exports (with a one-click **Reset Auto Position** button in the Properties Inspector).
