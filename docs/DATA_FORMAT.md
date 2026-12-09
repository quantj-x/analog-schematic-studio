# Project JSON Data Format (Schema v2 & v1 Compatibility)

**Analog Schematic Studio** persists complete schematics—including hierarchical subcircuit cells, LaTeX annotations, color overrides, themes, page presets, and custom symbols—as clean, human-readable JSON (`format: "analog-schematic-studio"`, `schemaVersion: 2`).

---

## 1. Top-Level Structure (`Project`)

```json
{
  "schemaVersion": 2,
  "format": "analog-schematic-studio",
  "id": "proj_...",
  "name": "CMOS Differential Pair",
  "description": "...",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-12-07T00:00:00.000Z",
  "activeCellId": "ex_cmos_diff_pair_cell",
  "cells": [ /* Cell[] — top cell plus any hierarchical subcircuit cells */ ],
  "customSymbols": [ /* CustomSymbolSpec[] — user-created/imported symbols */ ],
  "settings": {
    "showPinMarkers": true,
    "showPinNames": false,
    "showNetNamesOnWires": false,
    "showWireCrossHops": false,
    "showDeviceSizing": false,
    "displayMode": "minimal",
    "wireCornerMode": "horizontal-first",
    "wireRoutingMode": "orthogonal",
    "colorTheme": "classic-black",
    "customTheme": {
      "device": "#111827",
      "wire": "#111827",
      "label": "#1D4ED8",
      "pinLabel": "#475569",
      "annotation": "#111827"
    },
    "canvasTheme": "white-paper",
    "publicationMode": false,
    "publicationMonochrome": false,
    "pmosStyle": "arrow"
  }
}
```

---

## 2. Cell, Page, Instance, Wire & Label Extensions (v2)

- **`cell.page` (`PageSettings`)**:
  - `preset`: `'free' | 'A4' | 'A3' | 'Letter' | 'custom'`
  - `orientation`: `'landscape' | 'portrait'`
  - `physicalWidthMm`, `physicalHeightMm`: physical export millimeters (e.g., `297 × 210` for A4 Landscape)
  - `width`, `height`, `gridSize`, `showGrid`, `snapToGrid`
- **`ComponentInstance`**:
  - Identity & transform: `id`, `name` (supports raw LaTeX), `componentId`, `position`, `rotation` (`0 | 90 | 180 | 270`), `mirrorX`, `mirrorY`
  - Electrical data: `parameters` (`w`, `l`, `m`, `nf`, `model`, `value`, `netName`, `text`, etc.), `customParameters[]`
  - Visual & layout v2 fields: `displayMode?` (`'minimal' | 'annotated' | 'full'`), `color?`, `labelColor?`, `pinLabelColor?`, `labelFontSize?`, `textAlign?`, `labelOffset?` (`{ x, y }`), `subcircuitCellId?`
- **`Wire`**:
  - `id`, `points[]`, `routingMode?` (`'orthogonal' | 'octilinear' | 'straight'`), `startPin?`, `endPin?`, `startJunctionId?`, `endJunctionId?`, `color?`
- **`NetLabel`**:
  - `id`, `name` (raw LaTeX preserved verbatim, e.g., `"\\Delta V_{th}"`), `position`, `rotation`, `wireId?`, `color?`, `fontSize?`, `textAlign?`, `labelOffset?`

---

## 3. Lossless Schema `v1 → v2` Backward Compatibility

Implemented in [`src/serializer/projectSerializer.ts`](../src/serializer/projectSerializer.ts) and verified by **Test I** in `projectSerializer.test.ts`:

- Every pre-upgrade **Schema v1** `.json` file (such as `examples/legacy-v1-cmos-inverter.json`) opens seamlessly with zero data loss.
- Missing v2 fields (`displayMode`, `wireRoutingMode`, `colorTheme`, `canvasTheme`, `pmosStyle`, `page.preset`, `customSymbols`) are deterministically populated from sensible defaults (`showDeviceSizing === true` maps to `displayMode: 'annotated'`; otherwise `'minimal'`; `pmosStyle` defaults to `'arrow'`).
- Electrical connectivity (`cell.nets`) is always recomputed authoritatively on load so imported schematics immediately have verified net integrity.
