import { describe, expect, it } from 'vitest';
import {
  buildIhdrChunk,
  buildPngChunk,
  injectPngPhysChunk,
  inspectPngMetadata,
  streamTiledPngBlob,
} from './highResPngEncoder';
import { resolveExportGeometry } from './svgRenderer';
import { createEmptyProject, buildPageSettings } from '../model/projectFactory';

describe('HighResPngEncoder & Exact PPI Geometry (Test H)', () => {
  it('calculates exact A4 Landscape pixel sizes for 300, 600, 1200, and 2400 PPI', () => {
    const project = createEmptyProject('A4 Test');
    const cell = project.cells[0];
    cell.page = buildPageSettings('A4', 'landscape');

    const g300 = resolveExportGeometry(cell, { area: 'page', ppi: 300 });
    expect(g300.pixelWidth).toBe(3508);
    expect(g300.pixelHeight).toBe(2480);

    const g600 = resolveExportGeometry(cell, { area: 'page', ppi: 600 });
    expect(g600.pixelWidth).toBe(7016);
    expect(g600.pixelHeight).toBe(4961);

    const g1200 = resolveExportGeometry(cell, { area: 'page', ppi: 1200 });
    expect(g1200.pixelWidth).toBe(14031);
    expect(g1200.pixelHeight).toBe(9921);

    const g2400 = resolveExportGeometry(cell, { area: 'page', ppi: 2400 });
    expect(g2400.pixelWidth).toBe(28063);
    expect(g2400.pixelHeight).toBe(19843);
  });

  it('injects exact pHYs PPI chunk into PNG binary without corrupting IHDR', () => {
    const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = buildIhdrChunk(1200, 800);
    const iend = buildPngChunk('IEND', new Uint8Array(0));
    const minimal = new Uint8Array(sig.length + ihdr.length + iend.length);
    minimal.set(sig, 0);
    minimal.set(ihdr, sig.length);
    minimal.set(iend, sig.length + ihdr.length);

    const withPhys = injectPngPhysChunk(minimal, 600);
    const meta = inspectPngMetadata(withPhys);
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(800);
    expect(meta.ppi).toBe(600);
  });

  it('streams tiled PNG blob with valid IHDR dimensions and exact 1200 PPI metadata', async () => {
    if (typeof CompressionStream === 'undefined') return;
    const blob = await streamTiledPngBlob(
      64,
      48,
      1200,
      16,
      async (_y, rows) => new Uint8Array(64 * rows * 4).fill(255),
    );
    const buf = await new Promise<Uint8Array>((resolve, reject) => {
      if (typeof blob.arrayBuffer === 'function') {
        blob.arrayBuffer().then((ab) => resolve(new Uint8Array(ab)), reject);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    const meta = inspectPngMetadata(buf);
    expect(meta.width).toBe(64);
    expect(meta.height).toBe(48);
    expect(meta.ppi).toBe(1200);
  });
});
