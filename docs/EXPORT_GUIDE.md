# Publication Mode, Themes & High-Resolution Export Guide

**Analog Schematic Studio** is built for **clean, high-resolution output** suited to academic papers, theses, technical reports, and lecture slides.

---

## 1. Publication Mode & Color Themes

### Global Color Themes (`View → Global Color Theme` or Properties Panel)
- **Classic Black** *(Default)*: Pure Razavi textbook monochrome ink (`#111827`).
- **Scientific Blue**: Deep academic navy devices (`#1E3A8A`) with cobalt net labels and dark slate wires.
- **Soft Color**: Subtle functional category palette (slate transistors, teal passives, blue amplifiers, violet logic/latches, burgundy supplies).
- **Custom Theme**: User-defined default colors independently configurable for **Devices**, **Wires**, **Net Labels**, **Pin Names**, and **Annotations**.

Individual instances, wires, labels, and pin names can also override theme colors at any time without losing theme defaults elsewhere.

### Canvas Surfaces & Page Presets
- **Canvas Surfaces**: `White Paper`, `Light Drafting Grid`, and `Dark Canvas` (automatically adapts default stroke visibility while keeping exports clean).
- **Page Presets**: `Free Canvas`, `A4 (297 × 210 mm)`, `A3 (420 × 297 mm)`, `US Letter (279 × 216 mm)`, and `Custom (mm)` in `Landscape` or `Portrait`.

### Publication Mode (`Shift + P` or Toolbar `Pub` Button)
Entering **Publication Mode** immediately switches the viewport into a clean paper preview:
- Hides drafting grid, open pin circles, dangling wire markers, selection frames, command banners, and both sidebars.
- Supports toggling **Monochrome (B&W)** vs. **Preserved Color** independently.
- Press `Esc` or click the unobtrusive floating pill to return to editing.

---

## 2. Publication Export Studio (`Ctrl/Cmd + E`)

Click the blue **Export** button in the toolbar (or press `Ctrl+E`) to open the **Publication Export Studio** with a live vector preview and exact output telemetry:

| Format | Key Capabilities |
|---|---|
| **PNG (High-Res)** | `150`, `300`, `600`, `1200`, `2400`, or `Custom PPI (72–2400)`; injects exact PNG `pHYs` DPI metadata chunk so Word/LaTeX/Illustrator honor physical print dimensions automatically. |
| **SVG (Vector)** | Strict XML-validated standalone vector SVG with pure-vector LaTeX `<text>` + `<line>` primitives, zero `<foreignObject>`, and optional transparent/custom background. |
| **PDF (Vector)** | True vector PDF generated via `jsPDF` + `svg2pdf.js` at exact physical millimeters (`72 pt/in`), with WinAnsi-safe minus sign normalization. |

### Exact A4 Landscape Pixel Dimensions (`297 × 210 mm`)

| Resolution | Exact Pixel Dimensions | Megapixels | Encoding Pipeline |
|---|---|---|---|
| **150 PPI** | `1,754 × 1,240 px` | `2.2 MP` | Direct Canvas + `pHYs` |
| **300 PPI** | `3,508 × 2,480 px` | `8.7 MP` | Direct Canvas + `pHYs` |
| **600 PPI** | `7,016 × 4,961 px` | `34.8 MP` | Direct Canvas + `pHYs` |
| **1200 PPI** | `14,031 × 9,921 px` | `139.2 MP` | **Tiled Streaming PNG** + `pHYs` |
| **2400 PPI** | `28,063 × 19,843 px` | `556.9 MP` | **Tiled Streaming PNG** + `pHYs` |

> **Browser Memory & Tiled Streaming Note**: Standard browser `<canvas>` buffers cap out near 16,384 px per side. To enable authentic **1200 PPI** and **2400 PPI** full-page PNG exports, [`src/export/highResPngEncoder.ts`](../src/export/highResPngEncoder.ts) automatically activates a **Tiled Streaming PNG Encoder** using horizontal `viewBox` strips (`≤ 4096 px` tile width) streamed directly through the Web `CompressionStream('deflate')` API into multi-chunk `IDAT` frames with exact `IHDR` and `pHYs` headers. For exports exceeding 100 MP, the Export Studio displays an advisory banner regarding browser generation time.

---

## 3. Before vs. After Upgrade Summary

| Area | Before (v1 Baseline) | After (v2 Professional Upgrade) |
|---|---|---|
| **Symbol Catalog** | 48 symbols across 6 categories | **99 deduplicated built-in symbols across 11 categories** (with 1-click `Arrows \| ○ / Plain` MOSFET convention switcher & per-instance `symbolStyle` override), Favorites, Recents, Custom Symbol Studio, and **22 verified editable Hierarchical Subcircuits** (`E` / `Shift+E`) |
| **MOSFET Display** | Binary sizing toggle | **3-tier Display Modes** (`Minimal` Razavi default, `Annotated W/L = ...`, `Full Properties`) with per-device override |
| **Label & Text Layout** | Fixed static anchor offsets (could touch nearby wires) | **Annotation Layout Engine** with 5-obstacle collision avoidance + manual drag (`labelOffset`) preservation (**0 collisions** verified across all 8 examples) |
| **Typography & Math** | Basic single-subscript parser | **Pure-Vector LaTeX Engine** (`\Delta V_{th}`, `g_{m,n}`, `V_{\mathrm{CORE}}`, `\overline{\phi}`, `\frac{W}{L}`, multi-line `\\`) + double-click inline live editor |
| **Wire Routing** | Orthogonal 90° only | **3 routing modes** (`90° Orthogonal`, `45° Octilinear`, `Straight Line`) with `Shift+W` + arbitrary-angle Crossing vs. Junction topology |
| **Esc Cancel Safety** | 2-step wire cancel; local drag un-cancellable via Esc | **Unified 1-step `Esc` cancellation** across every mode, modal, armed verb, wire draft, and in-flight drag (`cancelNonce` snapshot restoration) |
| **Color & Publication** | Single stroke override only | Independent Device/Wire/Label/Pin colors + **4 Global Themes** + **3 Canvas Surfaces** + **A4/A3/Letter/Custom Pages** + **Publication Mode** |
| **Image & Print Export** | Fixed 3× PNG quick button | **Publication Export Studio** with live vector preview, SVG, Vector PDF, and **150–2400 PPI PNG** with exact `pHYs` DPI metadata & tiled streaming encoder |
