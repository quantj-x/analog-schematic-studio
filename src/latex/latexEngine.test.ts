import { describe, expect, it } from 'vitest';
import {
  layoutLatexPrimitives,
  measureLatexExpression,
  parseLatexLines,
  renderLatexToSvgMarkup,
} from './latexEngine';

describe('Vector LaTeX Engine (Test G)', () => {
  it('parses and renders all required Test G schematic LaTeX expressions into strict vector SVG', () => {
    const expressions = [
      'V_{DD}',
      'V_{in}',
      'C_{cell}',
      '\\Delta V_{th}',
      'g_{m,n}',
      'V_{\\mathrm{CORE}}',
      'V^{2}',
      '\\alpha + \\beta \\pm \\gamma \\times \\lambda',
      '\\overline{BL}',
      '\\frac{W}{L}',
    ];

    for (const expr of expressions) {
      const lines = parseLatexLines(expr);
      expect(lines.length).toBeGreaterThan(0);
      const metrics = measureLatexExpression(expr, 13.5);
      expect(metrics.width).toBeGreaterThan(0);
      expect(metrics.height).toBeGreaterThan(0);

      const svgMarkup = renderLatexToSvgMarkup(expr, 100, 100, '#111827', 13.5, 'middle');
      expect(svgMarkup).toContain('<text ');
      // Validate strict XML parsing
      const doc = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${svgMarkup}</svg>`,
        'image/svg+xml',
      );
      expect(doc.querySelector('parsererror'), `XML error for ${expr}`).toBeNull();
    }
  });

  it('renders Greek letters, roman upright styles, subscripts, superscripts, and overlines accurately', () => {
    const deltaVth = layoutLatexPrimitives('\\Delta V_{th}', 0, 0, 14, 'start');
    const texts = deltaVth.primitives
      .filter((p) => p.kind === 'text')
      .map((p) => (p.kind === 'text' ? p.text : ''));
    expect(texts.join('')).toContain('\u0394'); // Δ
    expect(texts.join('')).toContain('V');
    expect(texts.join('')).toContain('th');

    const vCore = layoutLatexPrimitives('V_{\\mathrm{CORE}}', 0, 0, 14, 'start');
    const coreRun = vCore.primitives.find(
      (p) => p.kind === 'text' && p.text.includes('CORE'),
    );
    expect(coreRun && coreRun.kind === 'text' ? coreRun.fontStyle : '').toBe('normal');

    const overlineBl = layoutLatexPrimitives('\\overline{BL}', 0, 0, 14, 'middle');
    expect(overlineBl.primitives.some((p) => p.kind === 'line')).toBe(true);

    const multiLine = measureLatexExpression('M_1\\\\W/L = 2u/0.18u', 13.5);
    expect(multiLine.lines).toHaveLength(2);
    expect(multiLine.height).toBeGreaterThan(22);
  });
});
