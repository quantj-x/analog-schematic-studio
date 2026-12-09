# Pure Vector LaTeX Label & Math Formula Guide

**Analog Schematic Studio** includes a native, zero-dependency **Pure Vector LaTeX-to-SVG Engine** (`src/latex/latexEngine.ts`) that renders mathematical typography directly into SVG `<text>` and `<line>` vector primitives.

Because it never relies on HTML `<foreignObject>` or rasterized bitmaps, every LaTeX label stays **100% vector-sharp** on the interactive canvas, in exported **SVG**, in **Vector PDF**, and in **150–2400 PPI PNG** exports, and provides exact bounding-box metrics to the **Annotation Layout Engine** to prevent wire/component overlap.

---

## 1. Where LaTeX Works

LaTeX expressions work seamlessly in:
- **Net Labels** (`L`) — e.g., `V_{DD}`, `V_{BLB}`, `C_{cell}`, `\overline{\phi}`
- **Supply & Port Symbols** (`VDD`, `VSS`, `IN`, `OUT`, `IO`) — e.g., `V_{\mathrm{CORE}}`, `V_{in+}`, `V_{in-}`, `V_{out}`
- **Component Names** — e.g., `M_1`, `M_{p1}`, `C_L`, `R_D`
- **LaTeX Math Formula & Text Annotations** (`LaTeX` / `TEXT` symbols) — e.g., `\Delta V_{th}`, `g_{m,n} = \frac{2 I_D}{V_{ov}}`

---

## 2. Supported LaTeX Syntax

| Feature | Example Input | Rendered Output |
|---|---|---|
| Subscripts | `V_{DD}`, `V_{in}`, `C_{cell}`, `C_{BL}`, `g_{m,n}` | $V_{DD}$, $V_{in}$, $C_{cell}$, $C_{BL}$, $g_{m,n}$ |
| Superscripts & Combined | `V^{2}`, `V_{th,n}^{2}` | $V^{2}$, $V_{th,n}^{2}$ |
| Upright Roman / Bold | `V_{\mathrm{CORE}}`, `\text{clk}`, `\mathbf{I}_D` | $V_{\mathrm{CORE}}$, $\text{clk}$, $\mathbf{I}_D$ |
| Greek Letters | `\Delta V_{th}`, `\phi`, `\omega_0`, `\mu_n C_{ox}`, `\lambda`, `\Omega` | $\Delta V_{th}$, $\phi$, $\omega_0$, $\mu_n C_{ox}$, $\lambda$, $\Omega$ |
| Operators & Relations | `\pm`, `\times`, `\cdot`, `\approx`, `\leq`, `\geq`, `\neq`, `\infty`, `\to`, `\propto` | $\pm, \times, \cdot, \approx, \leq, \geq, \neq, \infty, \to, \propto$ |
| Active-Low Overline / Bar | `\overline{BL}`, `\overline{\phi}`, `\bar{Q}` | $\overline{BL}$, $\overline{\phi}$, $\bar{Q}$ |
| Fractions | `\frac{W}{L}`, `\frac{g_m}{I_D}` | $\frac{W}{L}$, $\frac{g_m}{I_D}$ |
| Multi-line Labels | `M_1 \\ \mathrm{Input\ Pair}` | Two stacked centered lines |
| Plain Shorthand Auto-Style | `M1`, `VDD`, `VIN`, `VOUT` | Automatically typeset as italic serif + subscript |

---

## 3. Editing & Persistence

- **Double-Click Inline Editing**: Double-click any component name, Net Label, supply/port label, or Text/LaTeX annotation on the canvas to open the floating inline editor with a **live pure-vector LaTeX preview**. Press `Enter` to commit or `Esc` to cancel.
- **Properties Inspector Editing**: Selecting any device or Net Label also shows a dedicated LaTeX input box with live rendered vector preview, independent color swatches, font size, alignment, and manual position reset.
- **Lossless JSON Storage**: Raw LaTeX source strings (e.g., `"\\Delta V_{th}"`, `"V_{\\mathrm{CORE}}"`) are stored verbatim in the Schema v2 project JSON so formulas remain fully editable across save/reopen cycles.
