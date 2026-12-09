# Analog Schematic Studio

An open-source, browser-based **Analog CMOS Circuit Schematic Editor** combining **Cadence Virtuoso** drafting shortcuts (`I`, `W`, `Shift+W`, `M`, `C`, `Q`, `R`, `E`, `Shift+E`, `Esc`) with the clean visual conventions of classic analog CMOS textbooks. Runs 100% locally in the browser—no account, no backend, and no schematic data ever leaves your device.

---

## Key Capabilities

- **Unified 20-Unit Symbol Library — 99 Built-in Symbols (11 Categories)**:
  - **Transistors (10)**: Canonical, zero-duplicate `NMOS` & `PMOS` (3T/4T), Depletion NMOS/PMOS, NPN/PNP BJTs, and N/P JFETs — with a 1-click **MOSFET Symbol Convention** switcher (`Arrows (Analog)` vs `○ / Plain (Digital)` vs `Arrow + bubble`) in the Transistors panel, `View` menu, and Properties inspector, plus optional per-instance `MOSFET Symbol Style` overrides.
  - **Passives & Diodes (12)**, **Logic Gates (14)**, **Amplifiers (11)**, **Comparators (4)**, **Analog Building Blocks (11)**, **Switches & Transmission Gates (8)**, **Latches & Flip-Flops (10)**, **DRAM Circuits — BLSA, OCSA, Precharge, EQ, 1T1C (5)**, **Sources & Power (9)**, and **Ports, Text & LaTeX Math (5)**.
  - **Favorites**, **Recently Used**, **Custom Symbol Studio** (create or import/export grid-aligned symbol JSON), and **22 Editable Hierarchical Subcircuits** (`E` to descend into faithful transistor/gate-level internals, `Shift+E` to return).
- **Three MOSFET Display Modes**:
  - **Minimal (Default)**: Clean device names ($M_1, M_2$) without sizing clutter.
  - **Annotated (`W/L = ...`)**: Displays canonical sizing (`W/L = 2u/0.18u`) alongside each device.
  - **Full Properties**: Shows sizing, multiplier, fingers, model name, and custom parameters.
- **Annotation Layout Engine**:
  - Automatically places component names, Net Labels, and optional Pin Names clear of wires, component bodies, pins, junctions, and sibling labels, while preserving manual drag offsets (`labelOffset`).
- **Pure Vector LaTeX Labels & Inline Editing**:
  - Native SVG vector rendering for subscripts/superscripts (`V_{DD}`, `C_{cell}`, `g_{m,n}`), Greek letters (`\Delta V_{th}`, `\phi`, `\omega_0`), roman/bold text (`V_{\mathrm{CORE}}`), active-low overlines (`\overline{BL}`, `\overline{\phi}`), fractions (`\frac{W}{L}`), and multi-line labels (`\\`).
  - Double-click any label on the canvas for inline editing with live vector preview.
- **Three Wire Routing Modes & True Electrical Connectivity**:
  - **Orthogonal (90°)**, **45° Octilinear**, and **Straight Line** (`Shift+W`) with strict Crossing vs. Junction semantics at any angle, automatic T-junction splitting, and rubber-band wire updates on move.
  - **Single-step `Esc` Cancel & Coalesced Undo**: `Esc` safely cancels any uncommitted wire, placement, drag, modal, or Publication Mode; bursts of property edits coalesce cleanly into a single undo step.
- **Color Themes, Canvas Surfaces, Page Presets & Publication Mode**:
  - Independent Component, Wire, Label, and Pin colors + **4 Global Themes** (`Classic Black`, `Scientific Blue`, `Soft Color`, `Custom`) + **3 Canvas Surfaces** (`White Paper`, `Light Drafting Grid`, `Dark Canvas`) + **Page Presets** (`Free`, `A4`, `A3`, `Letter`, `Custom mm`).
  - **Publication Mode (`Shift+P`)** hides grid, pin circles, sidebars, and editing chrome (with Monochrome B&W or Preserved Color toggle).
- **Publication Export Studio (`Ctrl+E`)**:
  - Live preview with exact millimeter & pixel readouts for **Vector SVG**, **Vector PDF**, and **150 / 300 / 600 / 1200 / 2400 / Custom PPI PNG** with embedded `pHYs` DPI metadata and automatic tiled streaming PNG encoding for ultra-high-resolution outputs.
- **Local-First Persistence & Crash Recovery**:
  - Schema v2 JSON format with lossless automatic migration from Schema v1 files (`examples/legacy-v1-cmos-inverter.json`), browser autosave, `WelcomeModal` quick-start guide, `AboutModal` privacy/license notice, and `ErrorBoundary` autosave JSON recovery.

---

## Quick Start

```bash
npm install
npm run dev        # Start local development server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # Run full Vitest automated suite
npm run build      # Build static production bundle (dist/)
```

---

## Documentation

- [`docs/SYMBOL_GEOMETRY_SPEC.md`](./docs/SYMBOL_GEOMETRY_SPEC.md) — Unified 20-unit symbol geometry, MOSFET conventions, circular pin grammar & Annotation Layout Engine
- [`docs/COMPONENT_LIBRARY.md`](./docs/COMPONENT_LIBRARY.md) — Complete 99-symbol catalog, 22 hierarchical subcircuits & Custom Symbol Studio
- [`docs/WIRE_ROUTING_AND_CONNECTIVITY.md`](./docs/WIRE_ROUTING_AND_CONNECTIVITY.md) — 90° / 45° / Straight routing, Crossing vs. Junction topology & rubber-banding
- [`docs/LATEX_LABELS.md`](./docs/LATEX_LABELS.md) — Pure-vector LaTeX syntax guide & inline editing
- [`docs/EXPORT_GUIDE.md`](./docs/EXPORT_GUIDE.md) — Publication Mode, Color Themes & High-Res 150–2400 PPI PNG / SVG / PDF export
- [`docs/SHORTCUTS.md`](./docs/SHORTCUTS.md) — Cadence Virtuoso keyboard shortcuts & `Esc` behavior
- [`docs/DATA_FORMAT.md`](./docs/DATA_FORMAT.md) — Schema v2 project JSON specification & `v1 → v2` migration
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — Layered architecture & SPICE netlist extensibility
- [`docs/TEST_REPORT.md`](./docs/TEST_REPORT.md) — Verification & acceptance test report
- [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) — Static deployment guide (Cloudflare Pages with `public/_headers`, GitHub Pages, Vercel, Netlify)
- [`CHANGELOG.md`](./CHANGELOG.md) · [`CONTRIBUTING.md`](./CONTRIBUTING.md) · [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)

---

## License & Provenance

Released under the **MIT License** ([`LICENSE`](./LICENSE)). All source code, symbol definitions, pure-vector LaTeX engine, connectivity/wire engines, and documentation were authored independently for Analog Schematic Studio; third-party runtime packages are attributed in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md). Drawing conventions follow standard analog-IC textbook practice and no third-party figures are reproduced.
