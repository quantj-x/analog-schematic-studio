# Technical Architecture & Reference Research Report

## 1. Reference Project Audit (`analog-canvas-main`)

Before authoring **Analog Schematic Studio**, a read-only architectural audit was conducted on the local reference repository (`analog-canvas-main`). No files in `analog-canvas-main` were modified, and no source code, symbol path coordinates, font binaries, or UI assets were copied.

### 1.1 Licensing & Intellectual Property Assessment

- **Repository License**: `analog-canvas-main` is licensed under **GNU AGPL-3.0-only** (`LICENSE.md`), a strong network copyleft license requiring public web deployments of modified/derivative works to distribute full Corresponding Source under AGPL-3.0.
- **Visual Reference Copyright**: `analog-canvas-main`'s `packages/symbols/src/razavi-catalog.generated.ts` is mechanically generated from vector extracts of copyrighted textbooks/papers in `fixtures/visual-reference/`.
- **Clean-Room Strategy Adopted**: Because **Analog Schematic Studio** is an independent product intended for public deployment under permissive licensing (**MIT**), 100% of our code, JSON schema, UI design, and mathematical vector symbol definitions are independently authored using standard IEEE/IEC electronic schematic drafting conventions and permissive MIT/ISC npm dependencies (`react`, `zustand`, `lucide-react`, `jspdf`, `svg2pdf.js`, `vite`, `vitest`).
  > *Note on IP Review*: As noted in project engineering guidelines, having an AI inspect reference source code before writing an independent implementation does not automatically establish a legal clean-room defense. Before commercial/public release, conduct an independent code and asset IP review.

### 1.2 Answers to the 14 Architectural Research Questions

| # | Question | Reference Finding (`analog-canvas-main`) | Analog Schematic Studio Independent Design |
| --- | --- | --- | --- |
| 1 | Frontend tech stack | React 19, TypeScript 7, pure DOM `<svg>`, Vite, plain CSS, no Redux/Zustand (custom React reducers + imperative rAF runtimes). | React 19, TypeScript 5.7, pure DOM `<svg>`, Vite 6, **Zustand 5** bridging pure TypeScript engines, plain restrained EDA CSS. |
| 2 | Zoom, Pan, Selection, Drag | SVG `viewBox` camera, `getScreenCTM().inverse()` screen↔world conversion, mouse wheel zoom + middle-drag pan, directional marquee box select, pointer-captured drag. | Explicit `ViewportState { panX, panY, zoom }` SVG `viewBox` camera, cursor-anchored wheel zoom, middle-drag / `Space+Drag` pan, single/multi/marquee box select, direct drag & modal Move. |
| 3 | Component definition & rendering | Separated `@icm/model` (`SymbolDefinition`, `Instance`), `@icm/devices`, `@icm/symbols`, and `@icm/render-svg` string renderer with `translate -> scale -> rotate` transforms. | Single clean `ComponentDefinition` in `src/library/symbols.ts` combining vector primitives, grid-aligned pins, electrical metadata (`deviceClass`, `spicePinOrder`), and dynamic geometry builders (2/3/4-input gates). |
| 4 | MOSFET pin management | Canonical 4-pin (`D, G, S, B`) model with 3-terminal visual variant hiding `B` while tracking bulk defaults (`VSS`/`VDD`). | Distinct 3T (`nmos`/`pmos`, preserving `implicitBulkNet` in metadata for future SPICE export) and 4T (`nmos4`/`pmos4` with explicit `B` pin); exact coordinate transforms under all 4 rotations & H/V mirrors. |
| 5 | Wire-to-Pin connection | Routes persist explicit `{ kind: "terminal", instanceId, pinName }` or `{ kind: "junction", junctionId }` endpoints. | `Wire` stores ordered orthogonal `points[]` plus explicit `startPin`, `endPin`, `startJunctionId`, `endJunctionId`. Pin snap attaches endpoints deterministically. |
| 6 | Crossing vs electrical connection | Segment interior crossings NEVER connect; only explicit `Junction` vertices or shared endpoints join nets. | Enforced strictly in `ConnectivityEngine`: interior intersections are recorded in `graph.crossings[]` and NEVER unioned unless an explicit `Junction` exists there. |
| 7 | Net & Junction maintenance | Persisted Base Nets + derived Logical Nets via Disjoint-Set over scoped labels/supplies; junction dots derived when branch count `>= 3`. | Pure Disjoint-Set (`computeConnectivity`) unions explicit pin/wire/junction links, pin-to-pin abutments, shared endpoints, and matching `NetLabel`/Supply/Port names; derives junction dots and electrical diagnostics cleanly. |
| 8 | Wire update on component move | Partitions routes into rigid internal vs rubber-banded boundary routes; stretches endpoints orthogonally. | `updateWiresForTransformedInstances` translates rigid internal wires by `(dx, dy)` and orthogonally rubber-bands boundary wires (`stretchWireEndpoint`) on Move, Rotate, Mirror, and Align. |
| 9 | Undo / Redo | Bounded immutable snapshots with structural sharing through a central transaction engine. | Bounded immutable snapshot stack (`HistoryEngine`, depth 100) storing deep-cloned `Cell` snapshots with action labels for atomic multi-step Undo/Redo. |
| 10 | Save / Load / Recovery | Versioned `.icproj.json` schema with upgrade chain + IndexedDB crash recovery. | Readable, strictly validated `schemaVersion: 1` JSON format (`projectSerializer.ts`) embedding refreshed `nets[]`, plus debounced `localStorage` auto-save and JSON import/export. |
| 11 | SVG / PNG / PDF export | Standalone formal SVG -> browser canvas PNG / `jsPDF` + `svg2pdf.js` vector PDF. | Pure `renderFormalSchematicSvg` (zero editor chrome, strict valid XML) -> direct SVG download, 3× high-DPI offscreen canvas PNG, and lazy-loaded `jsPDF` + `svg2pdf.js` true vector PDF. |
| 12 | Worth adopting | Pure SVG canvas, topology-separate connectivity, explicit-junction-only crossing rule, Virtuoso verb-first/noun-first commands, immutable snapshot history. | Adopted cleanly across dedicated pure TypeScript modules with full unit test coverage. |
| 13 | Overly complex for v1 (excluded) | Cloudflare Worker/DO cloud sync, Gallery/Accounts, MCP/AI Agent relay, ngspice WASM/PDK simulator, MathJax/CodeMirror, Desktop/PowerPoint wrappers, 90-version legacy migration chain. | Intentionally excluded from v1 to prioritize core schematic accuracy, speed, and maintainability. |
| 14 | Future SPICE / Spectre extension | 3-stage pipeline: Schematic -> Dialect-Neutral `NetlistIR` -> SPICE/Spectre printers. | Built-in `extractNetlistIR(cell, graph, getDef)` hook already extracts ordered SPICE terminals (`D G S B` with implicit 3T bulk resolution), models, and parameters directly from `ConnectivityGraph`. |

---

## 2. Layered Software Architecture

**Analog Schematic Studio** separates pure domain engines (zero React/DOM dependencies) from UI presentation:

```text
┌──────────────────────────────────────────────────────────────────────┐
│                       Application Shell (App.tsx)                    │
│  TopToolbar │ LeftSidebar │ SchematicCanvas │ RightSidebar │ Status  │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ Zustand Store (src/store/editorStore.ts)
       ┌───────────────────────┼───────────────────────┐
       ▼                       ▼                       ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────────┐
│ Geometry     │       │ Wire Engine  │       │ Connectivity     │
│ Engine       │       │ (routing,    │       │ Engine (Union-   │
│ (coords,     │       │ T-splits,    │       │ Find, Nets,      │
│ snap, xform) │       │ rubber-band) │       │ Crossings, IR)   │
└──────────────┘       └──────────────┘       └──────────────────┘
       ▼                       ▼                       ▼
┌──────────────┐       ┌──────────────┐       ┌──────────────────┐
│ Symbol       │       │ History &    │       │ Shortcut Manager │
│ Library      │       │ Serializer   │       │ & Export Engine  │
│ (25+ devices)│       │ (JSON v1)    │       │ (SVG/PNG/PDF)    │
└──────────────┘       └──────────────┘       └──────────────────┘
```

### Key Architectural Invariants

1. **Circuit Data Separate from Rendering**: `Project`, `Cell`, `ComponentInstance`, `Wire`, `Junction`, `NetLabel`, and `Net` live in `src/model/types.ts` with zero SVG or UI references.
2. **Coordinate Precision**: Every component symbol places its pins strictly on `20`-unit grid multiples (`localToWorld` eliminates IEEE-754 `-0`). Rotation and horizontal/vertical mirror transforms share one canonical matrix order (`translate -> scale -> rotate`) between the geometry engine and SVG output.
3. **Formal Export Parity**: Editor overlays (grid dots, open-pin squares, selection boxes, snap reticles) exist only inside `SchematicCanvas.tsx`. `renderFormalSchematicSvg` renders pure, strictly valid XML schematic geometry for SVG, PNG, and Vector PDF export.

---

## 3. Future Extension Points

The architecture deliberately keeps clean boundaries for future roadmap items without adding v1 complexity:

- **SPICE / Spectre / NanoSpice Export**: Extend `extractNetlistIR()` in `src/connectivity/connectivityEngine.ts` with dialect printers (`.spi`, `.scs`) and parameter mapping tables.
- **Hierarchical Subcircuits**: `Project.cells[]` already supports multiple `Cell` sheets and `in_port` / `out_port` terminal ports ready for generated block symbols.
- **AI Agent / MCP Integration**: Because every mutation executes through deterministic pure engines + Zustand actions on a versioned JSON model, an external MCP/command bridge can dispatch typed edits and inspect `ConnectivityGraph` without touching DOM state.
- **Customizable Shortcuts**: `resolveShortcutAction()` in `src/shortcuts/shortcutManager.ts` already accepts a `customBindings` map for user keymap overrides.
