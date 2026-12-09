/**
 * Razavi Textbook Typography & Color Palette Utilities
 *
 * Parses classic analog schematic designators (M1 -> M + subscript 1,
 * VDD -> V + subscript DD, VIN -> V + subscript in, R_L -> R + subscript L)
 * and provides a curated publication-safe color palette.
 */

export interface ColorSwatch {
  name: string;
  hex: string;
}

export const DEFAULT_SCHEMATIC_INK = '#111827';

export const SCHEMATIC_COLOR_PALETTE: ColorSwatch[] = [
  { name: 'Ink Black', hex: '#111827' },
  { name: 'Cobalt Blue', hex: '#1D4ED8' },
  { name: 'Crimson Red', hex: '#DC2626' },
  { name: 'Emerald Green', hex: '#059669' },
  { name: 'Royal Purple', hex: '#7C3AED' },
  { name: 'Amber Orange', hex: '#D97706' },
  { name: 'Deep Teal', hex: '#0F766E' },
  { name: 'Rose Magenta', hex: '#BE185D' },
  { name: 'Slate Gray', hex: '#475569' },
];

export const RAZAVI_SERIF_FONT =
  "'STIX Two Text', 'Cambria Math', 'Times New Roman', Georgia, serif";

export interface FormattedSymbolLabel {
  base: string;
  subscript?: string;
  italicBase: boolean;
}

/**
 * Split a circuit reference designator or node name into textbook base + subscript:
 * - "M1" -> italic "M" + sub "1"
 * - "R_L" / "C_L" -> italic "R" + sub "L"
 * - "VDD" / "VSS" -> italic "V" + sub "DD" / "SS"
 * - "VIN" / "VOUT" -> italic "V" + sub "in" / "out"
 * - "Q", "QB", "BL", "BLB", "CLK" -> clean textbook variable
 */
export function parseRazaviLabel(raw: string): FormattedSymbolLabel {
  const s = raw.trim();
  if (!s) return { base: '', italicBase: false };

  // Explicit underscore notation: e.g. R_L, C_1, V_bias, M_n1
  const underscoreMatch = /^([A-Za-z]+)_([A-Za-z0-9+-]+)$/.exec(s);
  if (underscoreMatch) {
    return {
      base: underscoreMatch[1],
      subscript: underscoreMatch[2],
      italicBase: underscoreMatch[1].length <= 2,
    };
  }

  // Canonical supply & signal voltages (VDD, VSS, VIN, VOUT, VCM, VBIAS)
  if (/^V(DD|SS|CC|EE|IN|OUT|CM|BIAS|REF|TH|GS|DS|B)[0-9]*$/i.test(s)) {
    const sub = s.slice(1);
    const formattedSub =
      sub.toUpperCase() === 'IN'
        ? 'in'
        : sub.toUpperCase() === 'OUT'
          ? 'out'
          : sub;
    return { base: 'V', subscript: formattedSub, italicBase: true };
  }

  // Classic numbered designator: M1, M12, R1, C2, L1, D1, Q1, I1, V1, A1, U1, T1
  const numMatch = /^([A-Za-z])([0-9]+[A-Za-z]?)$/.exec(s);
  if (numMatch) {
    return {
      base: numMatch[1],
      subscript: numMatch[2],
      italicBase: true,
    };
  }

  // Multi-letter prefix + number: SW1, TG1, OP1, CLK1
  const multiNumMatch = /^([A-Za-z]{2,4})([0-9]+)$/.exec(s);
  if (multiNumMatch) {
    return {
      base: multiNumMatch[1],
      subscript: multiNumMatch[2],
      italicBase: false,
    };
  }

  // Short single/two-letter signal variable (A, B, Y, Q, QB, I, V)
  return {
    base: s,
    italicBase: s.length <= 2 && /^[A-Za-z]+$/.test(s),
  };
}
