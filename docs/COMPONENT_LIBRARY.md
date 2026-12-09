# Component Symbol Library Reference (101 Built-in Symbols + Custom Studio)

All built-in symbols live in [`src/library/symbols.ts`](../src/library/symbols.ts) and [`src/library/analogBlocks.ts`](../src/library/analogBlocks.ts) and adhere strictly to the **20-unit unified Symbol Geometry System** (`docs/SYMBOL_GEOMETRY_SPEC.md`).

---

## 1. Complete Categorized Catalog (11 Categories · 101 Symbols + Net Label)

| Category | Count | Symbols (Short Codes / Names) |
|---|---|---|
| **1. Transistors** | 12 | `NMOS` (3T), `PMOS` (3T, follows project PMOS convention — source arrow by default), **`PMOS ○`** (3T dedicated Gate-Bubble PMOS), `NMOS4` (4T), `PMOS4` (4T), **`PMOS4 ○`** (4T dedicated Gate-Bubble PMOS), `DNMOS` (Depletion NMOS), `DPMOS` (Depletion PMOS), `NPN`, `PNP`, `NJFET`, `PJFET` |
| **2. Passive & Diodes** | 12 | `RES`, `VRES` (Variable R), `POT` (Potentiometer), `CAP`, `CPOL` (Polarized C), `VCAP` (Varactor/Var C), `IND`, `XFMR` (Transformer), `DIODE`, `ZENER`, `SCHOTTKY`, `LED` |
| **3. Logic Gates** | 14 | `INV`, `BUF`, `TBUF` (Tri-State Buffer), `TINV` (Tri-State Inverter), `SBUF` (Schmitt Buffer), `SINV` (Schmitt Inverter), `AND` (2/3/4-in), `NAND` (2/3/4-in), `OR` (2/3/4-in), `NOR` (2/3/4-in), `XOR` (2/3/4-in), `XNOR` (2/3/4-in), `MUX2`, `DEMUX2` |
| **4. Amplifiers** | 11 | `OPAMP`, `FD-OP` (Fully-Diff Op-Amp), `INST-A` (Instrumentation Amp), `INV-A` (Inverting Amp), `NINV-A` (Non-Inverting Amp), `OTA`, `GM-AMP`, `V-AMP`, `BUF-A` (Unity Buffer), `MIXER`, `SUM` |
| **5. Comparators** | 4 | `COMP`, `D-COMP` (Diff Comparator), `R-COMP` (Regenerative Comparator), `L-COMP` (Latched Comparator) |
| **6. Analog Building Blocks** | 11 | `CS` (Common Source), `CG` (Common Gate), `CD` (Common Drain), `SF` (Source Follower), `DIFF` (Differential Pair), `CMIRR` (Current Mirror), `CASC` (Cascode), `FCASC` (Folded Cascode), `ALOAD` (Active Load), `CSRC` (Current Source Block), `CSNK` (Current Sink Block) |
| **7. Switches & T-Gates** | 8 | `NPASS` (NMOS Pass Transistor), `PPASS` (PMOS Pass Transistor), `TGATE` (Functional Transmission Gate), `TG-MOS` (Transistor-Level CMOS T-Gate), `SW` (Ideal Switch), `CSW` (Controlled Switch), `ASW` (Analog Switch), `SPDT` |
| **8. Latches & Sequential** | 10 | `XINV` (Cross-Coupled Inverter Latch), `CLATCH` (CMOS Latch), `SR` (SR Latch), `GSR` (Gated SR Latch), `DLATCH` (D Latch), `DFF`, `MS-FF` (Master-Slave FF), `SRL` (Set-Reset Latch), `RLATCH` (Regenerative Latch), `DL-DIFF` (Differential Latch) |
| **9. DRAM Circuits** | 5 | `BLSA` (Conventional BLSA), `OCSA` (Offset-Cancel Sense Amp), `PRECH` (Precharge Circuit), `EQ` (Equalization Circuit), `1T1C` (DRAM 1T1C Cell) |
| **10. Sources & Power** | 9 | `VDC`, `VAC`, `IDC`, `VCVS`, `VCCS`, `CLK`, `GND`, `VDD`, `VSS` |
| **11. Ports & Annotations** | 5 (+ Label) | `IN` Port, `OUT` Port, `IO` Bidir Port, `TEXT`, `LaTeX` Math Formula, plus `LABEL` (Net Label tool) |

---

## 2. Two Ways to Choose PMOS Style (Arrow vs. Gate Bubble)

1. **Pick directly from the library (per transistor)**:
   - Use **`PMOS`** / **`PMOS4`** for classic analog textbook source-arrow style (or follow the project setting).
   - Use **`PMOS ○`** (`pmos_bubble`) / **`PMOS4 ○`** (`pmos4_bubble`) whenever you want an explicit gate-inversion bubble symbol (with identical `D`, `G`, `S`, `B` pin geometry and electrical semantics—so you can even mix analog arrow PMOS and digital bubble PMOS on the same sheet).
2. **Switch globally across the schematic**:
   - Use **`View → PMOS Symbol Convention`** (or the Properties panel) to switch all `PMOS` / `PMOS4` / `DPMOS` instances between `Source arrow (analog textbook)`, `Gate bubble (digital)`, and `Arrow + bubble`.

---

## 3. Editable Hierarchical Subcircuit Cells (`E` / `Shift+E`)

**22 functional blocks** with a small blue corner indicator link to faithful, zero-floating-pin internal schematics in [`src/library/subcircuitTemplates.ts`](../src/library/subcircuitTemplates.ts):

- **Analog stages**: `CS` (Common Source), `CG` (Common Gate), `CD` / `SF` (Source Follower), `CASC` (Cascode), `DIFF` (Differential Pair), `CMIRR` (NMOS Current Mirror), `ALOAD` (PMOS Active Load), `CSRC` (PMOS Current Source), `CSNK` (NMOS Current Sink).
- **Switches & Latches**: `TGATE` / `TG-MOS` (NMOS+PMOS Transmission Gate), `XINV` (Cross-Coupled CMOS Latch), `SR` (Cross-Coupled NOR SR Latch), `SRL` (Cross-Coupled NAND Set-Reset Latch), `GSR` (4-NAND Gated SR Latch), `DLATCH` / `CLATCH` (Transmission-Gate Static CMOS D Latch).
- **DRAM Circuits**: `BLSA` (Conventional Voltage-Latched BLSA), `PRECH` / `EQ` (3-Transistor Equalization & Precharge), `1T1C` (Access NMOS + $C_{cell}$).

Blocks without a faithful internal template (`FCASC`, `OCSA`, `RLATCH`, `DL-DIFF`) intentionally omit `subcircuitTemplateId` instead of opening an unrelated fallback circuit.

---

## 4. Favorites, Recently Used & Custom Symbol Studio

- **Favorites & Recents**: Star any symbol in the Left Sidebar to pin it to the top **Favorites** shelf (persisted in `localStorage`), and click quick chips in **Recently Used**.
- **Custom Symbol Studio (`+` button)**: Design new grid-aligned schematic blocks (configuring Left/Right/Top/Bottom pin names with live preview) or import/export reusable `CustomSymbolSpec` JSON files saved inside `project.customSymbols`.
