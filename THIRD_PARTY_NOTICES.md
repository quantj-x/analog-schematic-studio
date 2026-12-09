# Third-Party Notices

**Analog Schematic Studio** is released under the MIT License (`LICENSE`).
The production web bundle includes or lazy-loads the following open-source packages:

| Package | License | Role |
|---|---|---|
| `react`, `react-dom`, `scheduler` | MIT | UI component runtime |
| `zustand` | MIT | Client state management |
| `lucide-react` | ISC | Toolbar & inspector icons |
| `jspdf` | MIT | Client-side PDF generation (lazy-loaded on PDF export) |
| `svg2pdf.js` | MIT | Vector SVG-to-PDF conversion (lazy-loaded on PDF export) |
| `fflate` | MIT | Deflate/inflate compression used by `jspdf` |
| `canvg`, `html2canvas`, `rgbcolor`, `stackblur-canvas`, `svg-pathdata`, `svgpath` | MIT | Optional `jspdf` modules (lazy-loaded) |
| `dompurify` | Apache-2.0 OR MPL-2.0 | Optional HTML sanitization dependency of `jspdf` |
| `core-js`, `regenerator-runtime`, `@babel/runtime` | MIT | Runtime helpers bundled by transitive dependencies |

All third-party licenses remain the property of their respective authors. Full license texts are installed under `node_modules/<package>/` during build.
