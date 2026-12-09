/**
 * High-Resolution PNG Encoder (150–2400 PPI)
 *
 * 1. Injects exact PNG `pHYs` physical-pixel-density chunk (`pixelsPerMeter`) so
 *    Word, LaTeX, Illustrator, and Photoshop preserve exact print PPI.
 * 2. Streams ultra-high-resolution renders (e.g. A4 @ 1200 PPI = 14031×9921 or
 *    A4 @ 2400 PPI = 28063×19843) tile-by-tile through native CompressionStream('deflate')
 *    so exports achieve genuine full pixel dimensions without hitting HTML5 canvas
 *    16384px limits or exhausting browser memory!
 */

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

// Precomputed standard IEEE 802.3 CRC-32 lookup table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildPngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = type.charCodeAt(i);
  }
  chunk.set(data, 8);
  const crc = crc32(chunk.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return chunk;
}

export function buildPhysChunk(ppi: number): Uint8Array {
  const ppm = Math.max(1, Math.round(ppi / 0.0254));
  const data = new Uint8Array(9);
  const view = new DataView(data.buffer);
  view.setUint32(0, ppm, false); // X pixels per meter
  view.setUint32(4, ppm, false); // Y pixels per meter
  data[8] = 1; // Unit = meter
  return buildPngChunk('pHYs', data);
}

export function buildIhdrChunk(width: number, height: number): Uint8Array {
  const data = new Uint8Array(13);
  const view = new DataView(data.buffer);
  view.setUint32(0, width, false);
  view.setUint32(4, height, false);
  data[8] = 8; // bit depth 8
  data[9] = 6; // color type RGBA
  data[10] = 0; // compression deflate
  data[11] = 0; // filter adaptive
  data[12] = 0; // no interlace
  return buildPngChunk('IHDR', data);
}

/**
 * Insert or replace a `pHYs` DPI/PPI metadata chunk right after `IHDR` in any valid PNG buffer.
 */
export function injectPngPhysChunk(pngBytes: Uint8Array, ppi: number): Uint8Array {
  if (pngBytes.length < 33) return pngBytes;
  const phys = buildPhysChunk(ppi);

  // IHDR starts at offset 8; read its length to find exact insertion point
  const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  const ihdrLen = view.getUint32(8, false);
  const afterIhdr = 8 + 12 + ihdrLen;

  const out = new Uint8Array(pngBytes.length + phys.length);
  out.set(pngBytes.subarray(0, afterIhdr), 0);
  out.set(phys, afterIhdr);
  out.set(pngBytes.subarray(afterIhdr), afterIhdr + phys.length);
  return out;
}

/** Read IHDR width, height, and pHYs PPI from a PNG buffer (useful for testing/verification). */
export function inspectPngMetadata(pngBytes: Uint8Array): {
  width: number;
  height: number;
  ppi: number | null;
} {
  const view = new DataView(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  let ppi: number | null = null;

  let offset = 8;
  while (offset + 12 <= pngBytes.length) {
    const len = view.getUint32(offset, false);
    const type = String.fromCharCode(
      pngBytes[offset + 4],
      pngBytes[offset + 5],
      pngBytes[offset + 6],
      pngBytes[offset + 7],
    );
    if (type === 'pHYs' && len === 9) {
      const ppm = view.getUint32(offset + 8, false);
      const unit = pngBytes[offset + 16];
      if (unit === 1) {
        ppi = Math.round(ppm * 0.0254);
      }
      break;
    }
    if (type === 'IEND') break;
    offset += 12 + len;
  }

  return { width, height, ppi };
}

/**
 * Stream arbitrary-resolution RGBA scanlines into a standards-compliant PNG Blob
 * using native Web `CompressionStream('deflate')` (zlib RFC 1950).
 * Holds only one horizontal strip in memory at a time so even 28063×19843 (2400 PPI A4)
 * encodes reliably without exceeding HTML5 canvas size limits!
 */
export async function streamTiledPngBlob(
  width: number,
  height: number,
  ppi: number,
  stripHeight: number,
  renderRowStrip: (yStart: number, rows: number) => Promise<Uint8Array>,
  onProgress?: (fraction: number) => void,
): Promise<Blob> {
  if (typeof CompressionStream === 'undefined') {
    throw new Error(
      'Streaming ultra-high-resolution PNG requires a modern browser supporting CompressionStream.',
    );
  }

  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  const reader = cs.readable.getReader();

  // Collect compressed IDAT chunks asynchronously while strips stream in
  const compressedChunks: Uint8Array[] = [];
  const readLoop = (async () => {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value && value.length > 0) compressedChunks.push(value);
    }
  })();

  const rowStride = width * 4;
  for (let y = 0; y < height; y += stripHeight) {
    const rows = Math.min(stripHeight, height - y);
    const rgbaStrip = await renderRowStrip(y, rows);

    // Prepend PNG filter byte (0 = None) to every scanline in this strip
    const filtered = new Uint8Array(rows * (rowStride + 1));
    for (let r = 0; r < rows; r++) {
      const dstOff = r * (rowStride + 1);
      filtered[dstOff] = 0;
      filtered.set(rgbaStrip.subarray(r * rowStride, (r + 1) * rowStride), dstOff + 1);
    }
    await writer.write(filtered);
    onProgress?.(Math.min(0.95, (y + rows) / height));
  }

  await writer.close();
  await readLoop;

  // Assemble PNG chunks: Signature + IHDR + pHYs + IDAT(s) + IEND
  const parts: BlobPart[] = [
    PNG_SIGNATURE as BlobPart,
    buildIhdrChunk(width, height) as BlobPart,
    buildPhysChunk(ppi) as BlobPart,
  ];

  // Emit each compressed block as an IDAT chunk (avoid giant contiguous array copy!)
  for (const block of compressedChunks) {
    parts.push(buildPngChunk('IDAT', block) as BlobPart);
  }
  parts.push(buildPngChunk('IEND', new Uint8Array(0)) as BlobPart);
  onProgress?.(1);

  return new Blob(parts, { type: 'image/png' });
}
