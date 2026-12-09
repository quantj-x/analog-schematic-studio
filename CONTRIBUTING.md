# Contributing to Analog Schematic Studio

Contributions are welcome — especially new standard analog/mixed-signal symbols, subcircuit templates, layout improvements, and test cases.

## Local Development

```bash
npm install
npm run dev        # Start local dev server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # Run full Vitest suite
npm run build      # Verify production bundle
```

## Engineering & Symbol Standards

1. **20-Unit Grid Alignment**: Every pin on every symbol must sit strictly on an integer multiple of `20` logical units (`|x % 20| === 0`, `|y % 20| === 0`). Verified by `src/library/symbols.test.ts`.
2. **Faithful Internal Subcircuits**: Only set `subcircuitTemplateId` on a functional block if `src/library/subcircuitTemplates.ts` implements an electrically accurate, zero-floating-pin schematic for that specific block. Never fall back silently to an unrelated circuit.
3. **Zero Overlap on Examples**: All built-in examples in `src/examples/exampleCircuits.ts` must pass `src/examples/exampleCircuits.test.ts` with zero electrical errors, zero floating pins, zero label collisions, and strict XML validity.
4. **Original Assets Only**: Do not submit copied copyrighted textbook figures, proprietary EDA symbols, or incompatible-license source code.
5. **Tests Required**: Run `npm run typecheck && npm test && npm run build` before opening a pull request.
