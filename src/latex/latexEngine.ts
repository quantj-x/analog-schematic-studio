/**
 * Pure Vector LaTeX Math-to-SVG Engine
 *
 * Parses standard LaTeX schematic label expressions into a clean mathematical AST,
 * measures exact vector dimensions for Annotation Layout Engine collision detection,
 * and outputs 100% native vector SVG (<text>, <tspan>, <line>) so canvas, SVG,
 * high-PPI PNG, and Vector PDF renders stay razor-sharp without foreignObject or bitmaps.
 *
 * Supported constructs:
 * - Subscripts & superscripts: V_{DD}, V_{in}, C_{cell}, g_{m,n}, V^{2}, V_{th,n}^{2}
 * - Greek letters: \alpha, \beta, \gamma, \delta, \Delta, \epsilon, \theta, \lambda,
 *   \mu, \pi, \rho, \sigma, \Sigma, \tau, \phi, \Phi, \psi, \omega, \Omega, \eta, \kappa
 * - Math operators: \pm, \mp, \times, \cdot, \div, \approx, \leq, \geq, \neq, \infty, \to, \rightarrow, \propto, \partial
 * - Styles: \mathrm{...}, \text{...}, \mathbf{...}, \mathit{...}
 * - Accents: \bar{Q}, \overline{EN}, \overline{BL}
 * - Fractions: \frac{W}{L}
 * - Multi-line expressions separated by `\\` or `\n`
 * - Seamless auto-formatting for classic plain designators (M1, VDD, VIN, C_S)
 */

import { RAZAVI_SERIF_FONT } from '../library/razaviTypography';

export type LatexNode =
  | { kind: 'text'; value: string; style: 'italic' | 'roman' | 'bold' }
  | { kind: 'symbol'; value: string; italic?: boolean }
  | { kind: 'script'; base: LatexNode; sub?: LatexNode; sup?: LatexNode }
  | { kind: 'overline'; body: LatexNode }
  | { kind: 'frac'; num: LatexNode; den: LatexNode }
  | { kind: 'group'; children: LatexNode[] };

export interface LatexLineLayout {
  nodes: LatexNode[];
  width: number;
  ascent: number;
  descent: number;
}

export interface LatexBoxMetrics {
  width: number;
  height: number;
  ascent: number;
  descent: number;
  lines: LatexLineLayout[];
}

const GREEK_AND_SYMBOLS: Record<string, { char: string; italic?: boolean }> = {
  // Lowercase Greek (italic in math typesetting)
  alpha: { char: '\u03B1', italic: true },
  beta: { char: '\u03B2', italic: true },
  gamma: { char: '\u03B3', italic: true },
  delta: { char: '\u03B4', italic: true },
  epsilon: { char: '\u03B5', italic: true },
  varepsilon: { char: '\u03B5', italic: true },
  zeta: { char: '\u03B6', italic: true },
  eta: { char: '\u03B7', italic: true },
  theta: { char: '\u03B8', italic: true },
  kappa: { char: '\u03BA', italic: true },
  lambda: { char: '\u03BB', italic: true },
  mu: { char: '\u03BC', italic: true },
  nu: { char: '\u03BD', italic: true },
  xi: { char: '\u03BE', italic: true },
  pi: { char: '\u03C0', italic: true },
  rho: { char: '\u03C1', italic: true },
  sigma: { char: '\u03C3', italic: true },
  tau: { char: '\u03C4', italic: true },
  phi: { char: '\u03D5', italic: true },
  varphi: { char: '\u03C6', italic: true },
  chi: { char: '\u03C7', italic: true },
  psi: { char: '\u03C8', italic: true },
  omega: { char: '\u03C9', italic: true },
  // Uppercase Greek (roman upright)
  Gamma: { char: '\u0393', italic: false },
  Delta: { char: '\u0394', italic: false },
  Theta: { char: '\u0398', italic: false },
  Lambda: { char: '\u039B', italic: false },
  Pi: { char: '\u03A0', italic: false },
  Sigma: { char: '\u03A3', italic: false },
  Phi: { char: '\u03A6', italic: false },
  Psi: { char: '\u03A8', italic: false },
  Omega: { char: '\u03A9', italic: false },
  // Operators & relations
  pm: { char: '\u00B1', italic: false },
  mp: { char: '\u2213', italic: false },
  times: { char: '\u00D7', italic: false },
  cdot: { char: '\u00B7', italic: false },
  div: { char: '\u00F7', italic: false },
  approx: { char: '\u2248', italic: false },
  leq: { char: '\u2264', italic: false },
  le: { char: '\u2264', italic: false },
  geq: { char: '\u2265', italic: false },
  ge: { char: '\u2265', italic: false },
  neq: { char: '\u2260', italic: false },
  ne: { char: '\u2260', italic: false },
  infty: { char: '\u221E', italic: false },
  to: { char: '\u2192', italic: false },
  rightarrow: { char: '\u2192', italic: false },
  leftarrow: { char: '\u2190', italic: false },
  propto: { char: '\u221D', italic: false },
  partial: { char: '\u2202', italic: false },
  circ: { char: '\u2218', italic: false },
  degree: { char: '\u00B0', italic: false },
  ohm: { char: '\u03A9', italic: false },
};

/** Detect whether a string contains explicit LaTeX syntax. */
export function hasLatexSyntax(raw: string): boolean {
  return /[\\_^$]/.test(raw);
}

/**
 * Convert plain Razavi shorthand (like M1, VDD, VIN, VOUT) into canonical LaTeX
 * when the user did not write explicit LaTeX commands, while leaving arbitrary
 * multi-word prose sentences as clean upright text.
 */
export function normalizeToLatexExpression(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  // Strip optional surrounding $...$
  if (s.length >= 2 && s.startsWith('$') && s.endsWith('$')) {
    return s.slice(1, -1).trim();
  }
  if (hasLatexSyntax(s)) {
    return s;
  }

  // Canonical analog supply/voltage shorthand (VDD, VSS, VIN, VOUT, VCM, VBIAS, VREF, VCORE)
  if (/^V(DD|SS|CC|EE|IN|OUT|CM|BIAS|REF|TH|GS|DS|CORE|BL|BLB|B)[0-9]*$/i.test(s)) {
    const sub = s.slice(1);
    const nice =
      sub.toUpperCase() === 'IN'
        ? 'in'
        : sub.toUpperCase() === 'OUT'
          ? 'out'
          : sub;
    return `V_{\\mathrm{${nice}}}`;
  }

  // Single-letter + digits designator: M1, R2, C1, L1, Q1, A1, D1
  const singleNum = /^([A-Za-z])([0-9]+[A-Za-z]?)$/.exec(s);
  if (singleNum) {
    return `${singleNum[1]}_{${singleNum[2]}}`;
  }

  // Multi-letter short designator + digits: TG1, SW1, FF1, OP1
  const multiNum = /^([A-Za-z]{2,4})([0-9]+)$/.exec(s);
  if (multiNum) {
    return `\\mathrm{${multiNum[1]}}_{${multiNum[2]}}`;
  }

  // Single variable or 2-letter signal like Q, QB, A, B, Y
  if (/^[A-Za-z]{1,2}$/.test(s)) {
    return s;
  }

  // Otherwise render cleanly as roman prose text
  return `\\mathrm{${s}}`;
}

class LatexParser {
  private pos = 0;
  private src: string;
  private defaultStyle: 'italic' | 'roman' | 'bold';

  constructor(src: string, defaultStyle: 'italic' | 'roman' | 'bold' = 'italic') {
    this.src = src;
    this.defaultStyle = defaultStyle;
  }

  parseSequence(stopAtBrace = false): LatexNode[] {
    const out: LatexNode[] = [];
    while (this.pos < this.src.length) {
      const ch = this.src[this.pos];
      if (stopAtBrace && ch === '}') {
        this.pos += 1;
        break;
      }
      const atom = this.parseAtom();
      if (!atom) continue;

      // Attach trailing subscripts (_) and superscripts (^) in any order
      let sub: LatexNode | undefined;
      let sup: LatexNode | undefined;
      while (this.pos < this.src.length) {
        this.skipSpacesIfScript();
        const next = this.src[this.pos];
        if (next === '_' && !sub) {
          this.pos += 1;
          sub = this.parseScriptArg();
        } else if (next === '^' && !sup) {
          this.pos += 1;
          sup = this.parseScriptArg();
        } else {
          break;
        }
      }
      if (sub || sup) {
        out.push({ kind: 'script', base: atom, sub, sup });
      } else {
        out.push(atom);
      }
    }
    return out;
  }

  private skipSpacesIfScript(): void {
    let probe = this.pos;
    while (probe < this.src.length && this.src[probe] === ' ') probe += 1;
    if (probe < this.src.length && (this.src[probe] === '_' || this.src[probe] === '^')) {
      this.pos = probe;
    }
  }

  private parseScriptArg(): LatexNode {
    while (this.pos < this.src.length && this.src[this.pos] === ' ') this.pos += 1;
    if (this.pos >= this.src.length) {
      return { kind: 'text', value: '', style: 'roman' };
    }
    if (this.src[this.pos] === '{') {
      this.pos += 1;
      const children = this.parseSequence(true);
      return children.length === 1 ? children[0] : { kind: 'group', children };
    }
    const atom = this.parseAtom();
    return atom ?? { kind: 'text', value: '', style: 'roman' };
  }

  private parseGroupArg(styleOverride?: 'italic' | 'roman' | 'bold'): LatexNode {
    while (this.pos < this.src.length && this.src[this.pos] === ' ') this.pos += 1;
    const prevStyle = this.defaultStyle;
    if (styleOverride) this.defaultStyle = styleOverride;
    let res: LatexNode;
    if (this.src[this.pos] === '{') {
      this.pos += 1;
      const children = this.parseSequence(true);
      res = children.length === 1 ? children[0] : { kind: 'group', children };
    } else {
      res = this.parseAtom() ?? { kind: 'text', value: '', style: 'roman' };
    }
    this.defaultStyle = prevStyle;
    return res;
  }

  private parseAtom(): LatexNode | null {
    if (this.pos >= this.src.length) return null;
    const ch = this.src[this.pos];

    if (ch === '{') {
      this.pos += 1;
      const children = this.parseSequence(true);
      return children.length === 1 ? children[0] : { kind: 'group', children };
    }

    if (ch === '}') {
      // Unmatched closing brace — skip safely
      this.pos += 1;
      return null;
    }

    if (ch === '\\') {
      this.pos += 1;
      if (this.pos >= this.src.length) return null;

      // Single-char escaped symbols (\, \; \  \_ \%)
      const next = this.src[this.pos];
      if (!/[A-Za-z]/.test(next)) {
        this.pos += 1;
        if (next === ',' || next === ';' || next === ' ') {
          return { kind: 'symbol', value: ' ', italic: false };
        }
        return { kind: 'symbol', value: next, italic: false };
      }

      const start = this.pos;
      while (this.pos < this.src.length && /[A-Za-z]/.test(this.src[this.pos])) {
        this.pos += 1;
      }
      const cmd = this.src.slice(start, this.pos);

      if (cmd === 'mathrm' || cmd === 'text' || cmd === 'operatorname') {
        return this.parseGroupArg('roman');
      }
      if (cmd === 'mathbf' || cmd === 'textbf') {
        return this.parseGroupArg('bold');
      }
      if (cmd === 'mathit' || cmd === 'textit') {
        return this.parseGroupArg('italic');
      }
      if (cmd === 'bar' || cmd === 'overline') {
        const body = this.parseGroupArg();
        return { kind: 'overline', body };
      }
      if (cmd === 'frac') {
        const num = this.parseGroupArg();
        const den = this.parseGroupArg();
        return { kind: 'frac', num, den };
      }

      const sym = GREEK_AND_SYMBOLS[cmd];
      if (sym) {
        return { kind: 'symbol', value: sym.char, italic: sym.italic };
      }

      // Unknown safe command -> render literal name in roman
      return { kind: 'text', value: cmd, style: 'roman' };
    }

    // Consume plain character(s)
    this.pos += 1;
    if (/[A-Za-z]/.test(ch)) {
      return {
        kind: 'text',
        value: ch,
        style: this.defaultStyle,
      };
    }
    if (ch === '-') {
      return {
        kind: 'symbol',
        value: this.defaultStyle === 'roman' ? '-' : '\u2212',
        italic: false,
      };
    }
    return {
      kind: 'text',
      value: ch,
      style: 'roman',
    };
  }
}

/** Parse a LaTeX expression (supports multi-line `\\` or `\n`) into structured lines. */
export function parseLatexLines(raw: string): LatexNode[][] {
  const normalized = normalizeToLatexExpression(raw);
  if (!normalized) return [[]];
  // Split lines on explicit LaTeX `\\` or newline
  const rawLines = normalized.split(/(?:\\\\|\r?\n)/);
  return rawLines.map((line) => {
    const parser = new LatexParser(line.trim(), 'italic');
    return parser.parseSequence(false);
  });
}

/** Approximate glyph width factor in serif math typography (conservative for collision avoidance). */
function estimateStringWidth(str: string, fontSize: number, style: 'italic' | 'roman' | 'bold'): number {
  let units = 0;
  for (const ch of str) {
    if (ch === ' ') units += 0.28;
    else if (/[ilI1.,;:!|']/.test(ch)) units += 0.34;
    else if (/[mwMW\u03A9\u0394]/.test(ch)) units += 0.84;
    else if (/[A-Z]/.test(ch)) units += 0.68;
    else if (/[0-9]/.test(ch)) units += 0.54;
    else if (/[+\-=\u2212\u00B1\u00D7]/.test(ch)) units += 0.62;
    else units += 0.52;
  }
  const styleFactor = style === 'bold' ? 1.06 : 1.0;
  return units * fontSize * styleFactor;
}

interface NodeMetrics {
  width: number;
  ascent: number;
  descent: number;
}

export function measureLatexNode(node: LatexNode, fontSize: number): NodeMetrics {
  switch (node.kind) {
    case 'text':
      return {
        width: estimateStringWidth(node.value, fontSize, node.style),
        ascent: fontSize * 0.78,
        descent: fontSize * 0.24,
      };
    case 'symbol':
      return {
        width: estimateStringWidth(node.value, fontSize, node.italic ? 'italic' : 'roman'),
        ascent: fontSize * 0.78,
        descent: fontSize * 0.24,
      };
    case 'group': {
      let width = 0;
      let ascent = fontSize * 0.72;
      let descent = fontSize * 0.2;
      for (const child of node.children) {
        const m = measureLatexNode(child, fontSize);
        width += m.width;
        ascent = Math.max(ascent, m.ascent);
        descent = Math.max(descent, m.descent);
      }
      return { width, ascent, descent };
    }
    case 'script': {
      const baseM = measureLatexNode(node.base, fontSize);
      const scriptSize = fontSize * 0.7;
      const subM = node.sub ? measureLatexNode(node.sub, scriptSize) : null;
      const supM = node.sup ? measureLatexNode(node.sup, scriptSize) : null;
      const scriptW = Math.max(subM?.width ?? 0, supM?.width ?? 0);
      return {
        width: baseM.width + scriptW + (scriptW > 0 ? fontSize * 0.04 : 0),
        ascent: Math.max(baseM.ascent, supM ? fontSize * 0.42 + supM.ascent : 0),
        descent: Math.max(baseM.descent, subM ? fontSize * 0.28 + subM.descent : 0),
      };
    }
    case 'overline': {
      const bodyM = measureLatexNode(node.body, fontSize);
      return {
        width: bodyM.width,
        ascent: bodyM.ascent + fontSize * 0.22,
        descent: bodyM.descent,
      };
    }
    case 'frac': {
      const subSize = fontSize * 0.78;
      const numM = measureLatexNode(node.num, subSize);
      const denM = measureLatexNode(node.den, subSize);
      return {
        width: Math.max(numM.width, denM.width) + fontSize * 0.2,
        ascent: fontSize * 0.35 + numM.ascent + numM.descent,
        descent: fontSize * 0.1 + denM.ascent + denM.descent,
      };
    }
  }
}

export function measureLatexExpression(raw: string, fontSize = 13.5): LatexBoxMetrics {
  const parsedLines = parseLatexLines(raw);
  const lines: LatexLineLayout[] = parsedLines.map((nodes) => {
    let width = 0;
    let ascent = fontSize * 0.78;
    let descent = fontSize * 0.24;
    for (const n of nodes) {
      const m = measureLatexNode(n, fontSize);
      width += m.width;
      ascent = Math.max(ascent, m.ascent);
      descent = Math.max(descent, m.descent);
    }
    return { nodes, width, ascent, descent };
  });

  const maxWidth = lines.reduce((acc, l) => Math.max(acc, l.width), 0);
  const lineGap = fontSize * 0.28;
  let totalHeight = 0;
  for (let i = 0; i < lines.length; i++) {
    totalHeight += lines[i].ascent + lines[i].descent;
    if (i < lines.length - 1) totalHeight += lineGap;
  }

  return {
    width: maxWidth,
    height: totalHeight,
    ascent: lines[0]?.ascent ?? fontSize * 0.78,
    descent: lines[lines.length - 1]?.descent ?? fontSize * 0.24,
    lines,
  };
}

/** Positioned vector primitives ready for BOTH React SVG and standalone SVG/PNG/PDF export! */
export type RenderedLatexPrimitive =
  | {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      fontSize: number;
      fontStyle: 'italic' | 'normal';
      fontWeight: 'normal' | 'bold';
    }
  | {
      kind: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      strokeWidth: number;
    };

function layoutNodePrimitives(
  node: LatexNode,
  x: number,
  baselineY: number,
  fontSize: number,
  out: RenderedLatexPrimitive[],
): number {
  switch (node.kind) {
    case 'text': {
      const m = measureLatexNode(node, fontSize);
      if (node.value) {
        out.push({
          kind: 'text',
          x,
          y: baselineY,
          text: node.value,
          fontSize,
          fontStyle: node.style === 'italic' ? 'italic' : 'normal',
          fontWeight: node.style === 'bold' ? 'bold' : 'normal',
        });
      }
      return m.width;
    }
    case 'symbol': {
      const m = measureLatexNode(node, fontSize);
      out.push({
        kind: 'text',
        x,
        y: baselineY,
        text: node.value,
        fontSize,
        fontStyle: node.italic ? 'italic' : 'normal',
        fontWeight: 'normal',
      });
      return m.width;
    }
    case 'group': {
      let cursor = x;
      for (const child of node.children) {
        cursor += layoutNodePrimitives(child, cursor, baselineY, fontSize, out);
      }
      return cursor - x;
    }
    case 'script': {
      const baseW = layoutNodePrimitives(node.base, x, baselineY, fontSize, out);
      const scriptSize = Math.round(fontSize * 0.7 * 10) / 10;
      const scriptX = x + baseW + fontSize * 0.03;
      let subW = 0;
      let supW = 0;
      if (node.sub) {
        subW = layoutNodePrimitives(
          node.sub,
          scriptX,
          baselineY + fontSize * 0.28,
          scriptSize,
          out,
        );
      }
      if (node.sup) {
        supW = layoutNodePrimitives(
          node.sup,
          scriptX,
          baselineY - fontSize * 0.4,
          scriptSize,
          out,
        );
      }
      return baseW + Math.max(subW, supW) + fontSize * 0.04;
    }
    case 'overline': {
      const bodyM = measureLatexNode(node.body, fontSize);
      const bodyW = layoutNodePrimitives(node.body, x, baselineY, fontSize, out);
      const barY = baselineY - bodyM.ascent - fontSize * 0.1;
      out.push({
        kind: 'line',
        x1: x + 0.5,
        y1: barY,
        x2: x + bodyW - 0.5,
        y2: barY,
        strokeWidth: Math.max(0.85, fontSize * 0.075),
      });
      return bodyW;
    }
    case 'frac': {
      const subSize = Math.round(fontSize * 0.78 * 10) / 10;
      const numM = measureLatexNode(node.num, subSize);
      const denM = measureLatexNode(node.den, subSize);
      const fracW = Math.max(numM.width, denM.width) + fontSize * 0.2;
      const barY = baselineY - fontSize * 0.28;
      // Numerator centered above bar
      layoutNodePrimitives(
        node.num,
        x + (fracW - numM.width) / 2,
        barY - numM.descent - fontSize * 0.1,
        subSize,
        out,
      );
      // Fraction bar
      out.push({
        kind: 'line',
        x1: x + 1,
        y1: barY,
        x2: x + fracW - 1,
        y2: barY,
        strokeWidth: Math.max(0.85, fontSize * 0.075),
      });
      // Denominator centered below bar
      layoutNodePrimitives(
        node.den,
        x + (fracW - denM.width) / 2,
        barY + denM.ascent + fontSize * 0.12,
        subSize,
        out,
      );
      return fracW;
    }
  }
}

/**
 * Lay out a full LaTeX expression into exact vector primitives positioned relative to
 * anchor (x, y) with horizontal textAnchor ('start' | 'middle' | 'end').
 */
export function layoutLatexPrimitives(
  raw: string,
  x: number,
  y: number,
  fontSize = 13.5,
  textAnchor: 'start' | 'middle' | 'end' = 'middle',
): { primitives: RenderedLatexPrimitive[]; metrics: LatexBoxMetrics } {
  const metrics = measureLatexExpression(raw, fontSize);
  const primitives: RenderedLatexPrimitive[] = [];
  const lineGap = fontSize * 0.28;

  // Coalesce adjacent text runs with identical fontSize/style/weight to keep SVG DOM lean!
  let currBaselineY = y;
  for (let i = 0; i < metrics.lines.length; i++) {
    const line = metrics.lines[i];
    if (i > 0) {
      currBaselineY += metrics.lines[i - 1].descent + lineGap + line.ascent;
    }
    const startX =
      textAnchor === 'middle'
        ? x - line.width / 2
        : textAnchor === 'end'
          ? x - line.width
          : x;

    let cursorX = startX;
    const rawLinePrims: RenderedLatexPrimitive[] = [];
    for (const node of line.nodes) {
      cursorX += layoutNodePrimitives(node, cursorX, currBaselineY, fontSize, rawLinePrims);
    }

    // Merge consecutive text primitives on the same baseline with identical style
    for (const prim of rawLinePrims) {
      const prev = primitives[primitives.length - 1];
      if (
        prim.kind === 'text' &&
        prev &&
        prev.kind === 'text' &&
        Math.abs(prev.y - prim.y) < 0.05 &&
        prev.fontSize === prim.fontSize &&
        prev.fontStyle === prim.fontStyle &&
        prev.fontWeight === prim.fontWeight
      ) {
        prev.text += prim.text;
      } else {
        primitives.push(prim);
      }
    }
  }

  return { primitives, metrics };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Render a LaTeX expression directly to strict, self-contained vector SVG markup. */
export function renderLatexToSvgMarkup(
  raw: string,
  x: number,
  y: number,
  color: string,
  fontSize = 13.5,
  textAnchor: 'start' | 'middle' | 'end' = 'middle',
): string {
  const { primitives } = layoutLatexPrimitives(raw, x, y, fontSize, textAnchor);
  if (primitives.length === 0) return '';
  const parts: string[] = [];
  for (const p of primitives) {
    if (p.kind === 'text') {
      parts.push(
        `<text x="${Number(p.x.toFixed(2))}" y="${Number(p.y.toFixed(2))}" fill="${color}" font-family="${RAZAVI_SERIF_FONT}" font-size="${p.fontSize}" font-style="${p.fontStyle}" font-weight="${p.fontWeight}" text-anchor="start">${escapeXml(
          p.text,
        )}</text>`,
      );
    } else {
      parts.push(
        `<line x1="${Number(p.x1.toFixed(2))}" y1="${Number(p.y1.toFixed(2))}" x2="${Number(
          p.x2.toFixed(2),
        )}" y2="${Number(p.y2.toFixed(2))}" stroke="${color}" stroke-width="${Number(
          p.strokeWidth.toFixed(2),
        )}" stroke-linecap="round" />`,
      );
    }
  }
  return parts.join('');
}
