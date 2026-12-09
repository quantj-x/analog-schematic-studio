# Changelog

All notable changes to **Analog Schematic Studio** are documented in this file.

## [2.0.0] — 2026-12-09

### Added
- **99 deduplicated built-in symbols across 11 categories** on a unified 20-unit grid, with canonical `NMOS` / `PMOS` / `NMOS4` / `PMOS4` symbols supporting both analog source arrows and digital gate-bubble PMOS / arrowless NMOS via a 1-click Transistors sidebar switcher (`Arrows` / `○ / Plain`), global **MOSFET Symbol Convention** setting, and per-instance `symbolStyle` override.
- **Three MOSFET Display Modes**: `Minimal` (name only, default), `Annotated` (`W/L = ...`), and `Full Properties`, with per-instance overrides.
- **Annotation Layout Engine**: automatic 5-obstacle collision avoidance for component names, Net Labels, and optional Pin Names, while preserving manual drag offsets (`labelOffset`).
- **Pure Vector LaTeX Engine**: native SVG math rendering for subscripts/superscripts, Greek letters, operators, roman/bold text, overlines, fractions, and multi-line labels, plus double-click inline editing with live vector preview.
- **Three Wire Routing Modes**: `Orthogonal (90°)`, `45° Octilinear`, and `Straight Line` (`Shift+W`) with arbitrary-angle Crossing vs. Junction electrical semantics.
- **Editable Hierarchical Subcircuits**: 22 functional blocks linked to faithful, zero-floating-pin transistor/gate-level templates (`E` to descend, `Shift+E` to return); removed silent fallback fabrication for unmodeled blocks.
- **Color System, Canvas Surfaces & Publication Mode**: independent Device/Wire/Label/Pin colors, 4 global themes (`Classic Black`, `Scientific Blue`, `Soft Color`, `Custom`), 3 canvas surfaces (`White Paper`, `Light Drafting Grid`, `Dark Canvas`), physical page presets (`Free`, `A4`, `A3`, `Letter`, `Custom mm`), and clean `Publication Mode` (`Shift+P`).
- **Publication Export Studio (`Ctrl+E`)**: live preview, Vector SVG, Vector PDF (with WinAnsi-safe minus normalization), and 150–2400 PPI PNG with embedded `pHYs` DPI metadata and automatic tiled streaming PNG encoding for ultra-high-resolution pages.
- **Public-Release UX & Reliability**: first-run `WelcomeModal`, `AboutModal` (local-only privacy & third-party notices), `ErrorBoundary` with autosave JSON recovery download, compact `Palette` selection color popover (eliminating 1280px toolbar overflow), coalesced property-edit undo, `BrandMark` & favicon, Cloudflare Pages `_headers`, and GitHub Actions CI.
- **Schema v2 Project JSON** with lossless automatic migration from Schema v1 files (`examples/legacy-v1-cmos-inverter.json`).

## [1.0.0] — 2026-12-06

### Added
- Initial web-based analog CMOS schematic editor with Cadence Virtuoso shortcuts (`I`, `W`, `M`, `C`, `Q`, `R`, `Esc`, `Ctrl+Z/Y/S`), 48 core symbols, orthogonal wire routing, union-find electrical connectivity engine, JSON persistence, and SVG/PNG/PDF export.
