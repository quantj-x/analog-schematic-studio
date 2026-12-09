import {
  Cell,
  ConnectivityGraph,
  ExportConfig,
  ProjectSettings,
  Rect,
  SelectionItem,
} from '../model/types';
import {
  renderFormalSchematicSvg,
  resolveExportGeometry,
  SvgRenderOptions,
} from './svgRenderer';
import {
  injectPngPhysChunk,
  streamTiledPngBlob,
} from './highResPngEncoder';
import { downloadTextFile } from '../serializer/projectSerializer';
import { createDefaultProjectSettings } from '../model/projectFactory';

function sanitizeFilename(name: string, ext: string): string {
  const base = (name || 'schematic')
    .trim()
    .replace(/[^A-Za-z0-9_\-. ]+/g, '_')
    .replace(/\s+/g, '_');
  return `${base || 'schematic'}.${ext}`;
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildSvgRenderOptionsFromConfig(
  config: ExportConfig,
  settings: ProjectSettings,
  selection?: SelectionItem[],
  viewBoxOverride?: Rect,
): SvgRenderOptions {
  const bg =
    config.background === 'transparent'
      ? 'transparent'
      : config.background === 'custom'
        ? config.customBackgroundColor || '#FFFFFF'
        : '#FFFFFF';

  return {
    background: bg,
    settings,
    displayMode: settings.displayMode,
    showWireCrossHops: settings.showWireCrossHops,
    includeLabels: config.includeLabels,
    includeComponentNames: config.includeComponentNames,
    includePinNames: config.includePinNames,
    includeAnnotations: config.includeAnnotations,
    includeGrid: config.includeGrid,
    monochrome: config.publicationMode && config.monochrome,
    exportArea: config.area,
    selectionFilter: selection,
    viewBoxOverride,
  };
}

/** Export schematic as standalone vector SVG file. */
export function exportSchematicToSvg(
  cell: Cell,
  graph: ConnectivityGraph,
  projectName: string,
  options?: SvgRenderOptions,
): string {
  const { svg } = renderFormalSchematicSvg(cell, graph, options);
  downloadTextFile(sanitizeFilename(projectName, 'svg'), svg, 'image/svg+xml;charset=utf-8');
  return svg;
}

async function decodeSvgToImage(svg: string): Promise<HTMLImageElement> {
  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode SVG for rasterization.'));
    el.src = dataUrl;
  });
}

/**
 * Render formal SVG to exact pixel dimensions & exact PPI metadata.
 * Automatically switches to tiled streaming PNG encoding when output dimensions
 * exceed single-canvas limits (e.g. full A4 at 1200–2400 PPI!).
 */
export async function renderSchematicToHighResPngBlob(
  cell: Cell,
  graph: ConnectivityGraph,
  config: ExportConfig,
  settings: ProjectSettings,
  selection?: SelectionItem[],
  onProgress?: (fraction: number) => void,
): Promise<{ blob: Blob; pixelWidth: number; pixelHeight: number }> {
  const geom = resolveExportGeometry(cell, config, selection);
  const { viewBox, pixelWidth, pixelHeight } = geom;
  const ppi = config.ppi || 300;
  const bg =
    config.background === 'transparent'
      ? 'transparent'
      : config.background === 'custom'
        ? config.customBackgroundColor || '#FFFFFF'
        : '#FFFFFF';

  const SINGLE_CANVAS_MAX_SIDE = 12000;
  const SINGLE_CANVAS_MAX_PIXELS = 80_000_000;

  if (
    pixelWidth <= SINGLE_CANVAS_MAX_SIDE &&
    pixelHeight <= SINGLE_CANVAS_MAX_SIDE &&
    pixelWidth * pixelHeight <= SINGLE_CANVAS_MAX_PIXELS
  ) {
    onProgress?.(0.2);
    const opts = buildSvgRenderOptionsFromConfig(config, settings, selection, viewBox);
    const { svg } = renderFormalSchematicSvg(cell, graph, opts);
    const img = await decodeSvgToImage(svg);
    onProgress?.(0.6);

    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context.');
    if (bg !== 'transparent') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, pixelWidth, pixelHeight);
    }
    ctx.drawImage(img, 0, 0, pixelWidth, pixelHeight);

    const rawBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))), 'image/png');
    });
    const rawBytes = new Uint8Array(await rawBlob.arrayBuffer());
    const withPhys = injectPngPhysChunk(rawBytes, ppi);
    onProgress?.(1);
    return {
      blob: new Blob([withPhys as BlobPart], { type: 'image/png' }),
      pixelWidth,
      pixelHeight,
    };
  }

  // Ultra-high-resolution tiled streaming path (supports full 1200 PPI & 2400 PPI A4!)
  const tileMaxW = 4096;
  const stripH = Math.max(64, Math.min(256, Math.floor(8_000_000 / Math.max(1, pixelWidth))));
  const tileCanvas = document.createElement('canvas');
  const unitsPerPxX = viewBox.width / pixelWidth;
  const unitsPerPxY = viewBox.height / pixelHeight;

  const blob = await streamTiledPngBlob(
    pixelWidth,
    pixelHeight,
    ppi,
    stripH,
    async (yStart, rows) => {
      const stripRgba = new Uint8Array(pixelWidth * rows * 4);
      const tileWorldY = viewBox.y + yStart * unitsPerPxY;
      const tileWorldH = rows * unitsPerPxY;

      for (let xStart = 0; xStart < pixelWidth; xStart += tileMaxW) {
        const cols = Math.min(tileMaxW, pixelWidth - xStart);
        const tileWorldX = viewBox.x + xStart * unitsPerPxX;
        const tileWorldW = cols * unitsPerPxX;

        const tileVb: Rect = {
          x: tileWorldX,
          y: tileWorldY,
          width: tileWorldW,
          height: tileWorldH,
        };
        const opts = buildSvgRenderOptionsFromConfig(config, settings, selection, tileVb);
        const { svg } = renderFormalSchematicSvg(cell, graph, opts);
        const img = await decodeSvgToImage(svg);

        tileCanvas.width = cols;
        tileCanvas.height = rows;
        const ctx = tileCanvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Could not acquire tile 2D canvas context.');
        ctx.clearRect(0, 0, cols, rows);
        if (bg !== 'transparent') {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, cols, rows);
        }
        ctx.drawImage(img, 0, 0, cols, rows);
        const imgData = ctx.getImageData(0, 0, cols, rows).data;

        for (let r = 0; r < rows; r++) {
          const srcOff = r * cols * 4;
          const dstOff = (r * pixelWidth + xStart) * 4;
          stripRgba.set(imgData.subarray(srcOff, srcOff + cols * 4), dstOff);
        }
      }
      return stripRgba;
    },
    onProgress,
  );

  return { blob, pixelWidth, pixelHeight };
}

/** Legacy convenience wrapper for 1-click toolbar PNG export (300 PPI crisp PNG). */
export async function exportSchematicToPng(
  cell: Cell,
  graph: ConnectivityGraph,
  projectName: string,
  ppi = 300,
  settings?: ProjectSettings,
): Promise<{ pixelWidth: number; pixelHeight: number }> {
  const effectiveSettings = settings;
  const config: ExportConfig = {
    format: 'png',
    ppi,
    background: 'white',
    customBackgroundColor: '#FFFFFF',
    area: 'entire',
    includeLabels: true,
    includeComponentNames: true,
    includePinNames: effectiveSettings?.showPinNames ?? false,
    includeAnnotations: true,
    includeGrid: false,
    publicationMode: effectiveSettings?.publicationMode ?? false,
    monochrome: effectiveSettings?.publicationMonochrome ?? false,
  };
  const { blob, pixelWidth, pixelHeight } = await renderSchematicToHighResPngBlob(
    cell,
    graph,
    config,
    effectiveSettings ?? createDefaultProjectSettings(),
  );
  downloadBlob(sanitizeFilename(projectName, 'png'), blob);
  return { pixelWidth, pixelHeight };
}

/** Export schematic as true vector PDF using lazy-loaded jsPDF + svg2pdf.js. */
export async function exportSchematicToPdf(
  cell: Cell,
  graph: ConnectivityGraph,
  projectName: string,
  options?: SvgRenderOptions,
  physicalMm?: { widthMm: number; heightMm: number },
): Promise<void> {
  const { svg, width, height } = renderFormalSchematicSvg(cell, graph, {
    ...options,
    background: options?.background === 'transparent' ? '#FFFFFF' : options?.background ?? '#FFFFFF',
  });

  // Exact PDF points (72 pt / inch = 2.83465 pt / mm)
  const ptW = physicalMm
    ? Math.max(150, Math.round(physicalMm.widthMm * 2.83464567))
    : Math.max(200, Math.round(width * 0.75));
  const ptH = physicalMm
    ? Math.max(120, Math.round(physicalMm.heightMm * 2.83464567))
    : Math.max(160, Math.round(height * 0.75));
  const orientation = ptW >= ptH ? 'landscape' : 'portrait';

  const [{ jsPDF }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const doc = new jsPDF({
    orientation,
    unit: 'pt',
    format: [ptW, ptH],
  });

  // Ensure standard WinAnsi PDF fonts render minus signs cleanly (avoid Unicode U+2212 glyph miss in jsPDF built-in Times)
  const pdfSafeSvg = svg.replace(/\u2212/g, '-');
  const parser = new DOMParser();
  const svgDoc = parser.parseFromString(pdfSafeSvg, 'image/svg+xml');
  const svgElement = svgDoc.documentElement as unknown as SVGElement;

  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-99999px';
  host.style.top = '-99999px';
  host.style.visibility = 'hidden';
  host.appendChild(svgElement);
  document.body.appendChild(host);

  try {
    await (
      doc as unknown as { svg: (el: Element, opts: Record<string, unknown>) => Promise<void> }
    ).svg(svgElement, {
      x: 0,
      y: 0,
      width: ptW,
      height: ptH,
    });
    doc.save(sanitizeFilename(projectName, 'pdf'));
  } finally {
    document.body.removeChild(host);
  }
}

/** Unified entry point executed by the Export Studio Modal. */
export async function executeConfiguredExport(
  cell: Cell,
  graph: ConnectivityGraph,
  projectName: string,
  config: ExportConfig,
  settings: ProjectSettings,
  selection?: SelectionItem[],
  onProgress?: (fraction: number) => void,
): Promise<{ pixelWidth?: number; pixelHeight?: number }> {
  const geom = resolveExportGeometry(cell, config, selection);
  const opts = buildSvgRenderOptionsFromConfig(config, settings, selection, geom.viewBox);

  if (config.format === 'svg') {
    exportSchematicToSvg(cell, graph, projectName, opts);
    onProgress?.(1);
    return {};
  }

  if (config.format === 'pdf') {
    onProgress?.(0.3);
    await exportSchematicToPdf(cell, graph, projectName, opts, {
      widthMm: geom.physicalWidthMm,
      heightMm: geom.physicalHeightMm,
    });
    onProgress?.(1);
    return {};
  }

  // High-Res PNG
  const { blob, pixelWidth, pixelHeight } = await renderSchematicToHighResPngBlob(
    cell,
    graph,
    config,
    settings,
    selection,
    onProgress,
  );
  downloadBlob(sanitizeFilename(`${projectName}_${config.ppi}ppi`, 'png'), blob);
  return { pixelWidth, pixelHeight };
}
