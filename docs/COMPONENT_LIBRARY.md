# Component Symbol Library Reference (99 Built-in Symbols + Custom Studio)

All built-in symbols live in [`src/library/symbols.ts`](../src/library/symbols.ts) and [`src/library/analogBlocks.ts`](../src/library/analogBlocks.ts) and adhere strictly to the **20-unit unified Symbol Geometry System** (`docs/SYMBOL_GEOMETRY_SPEC.md`).

---

## 1. Complete Categorized Catalog (11 Categories · 99 Symbols + Net Label)

| Category | Count | Symbols (Short Codes / Names) |
|---|---|---|
| **1. Transistors** | 10 | `NMOS` (3T, source arrow or plain/no-arrow), `PMOS` (3T, source arrow or gate bubble), `NMOS4` (4T), `PMOS4` (4T, optional gate bubble), `DNMOS` (Depletion NMOS), `DPMOS` (Depletion PMOS), `NPN`, `PNP`, `NJFET`, `PJFET` |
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

## 2. MOSFET Symbol Style (Analog Source Arrows vs. Digital Plain NMOS / Bubble PMOS)

To keep the library clean and free of duplicate transistor entries, there is one canonical **`NMOS`**, **`PMOS`**, **`NMOS4`**, and **`PMOS4`** symbol with identical `D`, `G`, `S`, `B` pin coordinates across every convention:

1. **One-click project switch**:
   - Click **`Arrows`** or **`○ / Plain`** directly at the top of the **Transistors** section in the Left Sidebar, or choose **`View → MOSFET Symbol Convention`** (also in the right-hand Properties panel) to switch all inheriting `NMOS` / `PMOS` / `PMOS4` / `DNMOS` / `DPMOS` instances symmetrically between `Source arrows (analog textbook)`, `Bubble PMOS / plain NMOS (digital)`, and `Arrow + bubble`.
2. **Per-transistor override**:
   - Select any individual MOSFET (or multi-select several) and set **`MOSFET Symbol Style`** in the Properties panel to override the project convention on that specific transistor (e.g., mixing analog arrow transistors and digital bubble/plain pass transistors on the same schematic). Older saved files referencing `nmos_plain`, `pmos_bubble`, or `pmos4_bubble` migrate automatically on load.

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
