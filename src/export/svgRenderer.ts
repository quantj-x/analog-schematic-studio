import {
  Cell,
  ConnectivityGraph,
  ExportConfig,
  MosfetDisplayMode,
  Point,
  ProjectSettings,
  Rect,
  SelectionItem,
  SymbolPrimitive,
} from '../model/types';
import { createDefaultProjectSettings } from '../model/projectFactory';
import {
  filterPrimitivesForStyle,
  getComponentDefinition,
  resolveComponentGeometry,
  resolveInstanceSymbolStyle,
} from '../library/symbols';
import {
  DEFAULT_SCHEMATIC_INK,
  RAZAVI_SERIF_FONT,
} from '../library/razaviTypography';
import { renderLatexToSvgMarkup } from '../latex/latexEngine';
import {
  computeAnnotationLayout,
  formatDisplayAnnotation,
} from '../layout/annotationLayoutEngine';
import {
  resolveInstanceColors,
  resolveNetLabelColor,
  resolveWireColor,
} from '../styles/colorThemes';
import {
  getInstanceWorldBounds,
  instanceSvgTransform,
  unionRects,
} from '../geometry/geometryEngine';

export interface SvgRenderOptions {
  padding?: number;
  background?: string | 'transparent';
  showWireCrossHops?: boolean;
  showNetNamesOnWires?: boolean;
  showDeviceSizing?: boolean;
  displayMode?: MosfetDisplayMode;
  includeLabels?: boolean;
  includeComponentNames?: boolean;
  includePinNames?: boolean;
  includeAnnotations?: boolean;
  includeGrid?: boolean;
  monochrome?: boolean;
  settings?: ProjectSettings;
  viewBoxOverride?: Rect;
  selectionFilter?: SelectionItem[];
  exportArea?: 'entire' | 'selection' | 'page';
}

const SUBTLE_INK = '#475569';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderPrimitiveSvg(p: SymbolPrimitive, strokeColor: string): string {
  const sw = p.kind !== 'text' ? p.strokeWidth ?? 1.65 : 1.65;
  switch (p.kind) {
    case 'line':
      return `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${strokeColor}" stroke-width="${sw}" stroke-linecap="round"${
        p.dashed ? ' stroke-dasharray="4 3"' : ''
      } />`;
    case 'polyline': {
      const pts = p.points.map((pt) => `${pt.x},${pt.y}`).join(' ');
      return `<polyline points="${pts}" fill="${p.fill ?? 'none'}" stroke="${strokeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`;
    }
    case 'polygon': {
      const pts = p.points.map((pt) => `${pt.x},${pt.y}`).join(' ');
      const fill = p.fill === 'currentColor' ? strokeColor : p.fill ?? '#FFFFFF';
      return `<polygon points="${pts}" fill="${fill}" stroke="${strokeColor}" stroke-width="${sw}" stroke-linejoin="round" />`;
    }
    case 'rect':
      return `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}"${
        p.rx ? ` rx="${p.rx}"` : ''
      } fill="${p.fill ?? '#FFFFFF'}" stroke="${strokeColor}" stroke-width="${sw}" />`;
    case 'circle': {
      const fill = p.fill === 'currentColor' ? strokeColor : p.fill ?? '#FFFFFF';
      return `<circle cx="${p.cx}" cy="${p.cy}" r="${p.r}" fill="${fill}" stroke="${strokeColor}" stroke-width="${sw}" />`;
    }
    case 'path':
      return `<path d="${p.d}" fill="${p.fill ?? 'none'}" stroke="${strokeColor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" />`;
    case 'text':
      return `<text x="${p.x}" y="${p.y}" fill="${strokeColor}" font-family="${RAZAVI_SERIF_FONT}" font-size="${
        p.fontSize ?? 11
      }" font-weight="${p.fontWeight ?? 'normal'}" font-style="${
        p.text.length <= 2 ? 'italic' : 'normal'
      }" text-anchor="${p.textAnchor ?? 'middle'}">${escapeXml(p.text)}</text>`;
  }
}

export function computeCellContentBounds(
  cell: Cell,
  selectionFilter?: SelectionItem[],
): Rect {
  const rects: Rect[] = [];
  const hasSel = selectionFilter && selectionFilter.length > 0;
  const selInstIds = hasSel
    ? new Set(selectionFilter.filter((s) => s.kind === 'instance').map((s) => s.id))
    : null;
  const selWireIds = hasSel
    ? new Set(selectionFilter.filter((s) => s.kind === 'wire').map((s) => s.id))
    : null;
  const selLabelIds = hasSel
    ? new Set(selectionFilter.filter((s) => s.kind === 'label').map((s) => s.id))
    : null;

  for (const inst of cell.instances) {
    if (selInstIds && !selInstIds.has(inst.id)) continue;
    const def = getComponentDefinition(inst.componentId);
    if (!def) continue;
    const wb = getInstanceWorldBounds(inst, def);
    rects.push({
      x: wb.x - 42,
      y: wb.y - 28,
      width: wb.width + 110,
      height: wb.height + 56,
    });
  }

  for (const wire of cell.wires) {
    if (selWireIds && !selWireIds.has(wire.id)) continue;
    if (wire.points.length === 0) continue;
    const xs = wire.points.map((p) => p.x);
    const ys = wire.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    rects.push({
      x: minX - 8,
      y: minY - 8,
      width: Math.max(...xs) - minX + 16,
      height: Math.max(...ys) - minY + 16,
    });
  }

  for (const label of cell.labels) {
    if (selLabelIds && !selLabelIds.has(label.id)) continue;
    const approxW = Math.max(36, label.name.length * 8 + 16);
    rects.push({
      x: label.position.x - approxW / 2,
      y: label.position.y - 24,
      width: approxW,
      height: 36,
    });
  }

  return unionRects(rects) ?? { x: -200, y: -150, width: 400, height: 300 };
}

/** Resolve exact export viewBox and physical dimensions in millimeters. */
export function resolveExportGeometry(
  cell: Cell,
  config: Pick<ExportConfig, 'area' | 'ppi'>,
  selection?: SelectionItem[],
): {
  viewBox: Rect;
  physicalWidthMm: number;
  physicalHeightMm: number;
  pixelWidth: number;
  pixelHeight: number;
} {
  const padding = 32;
  let viewBox: Rect;
  let physicalWidthMm: number;
  let physicalHeightMm: number;

  if (config.area === 'page') {
    physicalWidthMm = cell.page.physicalWidthMm || 297;
    physicalHeightMm = cell.page.physicalHeightMm || 210;
    if (cell.page.preset !== 'free') {
      viewBox = { x: 0, y: 0, width: cell.page.width, height: cell.page.height };
    } else {
      // Fit entire circuit centered inside target page aspect ratio
      const content = computeCellContentBounds(cell);
      const targetRatio = physicalWidthMm / physicalHeightMm;
      const cw = content.width + padding * 2;
      const ch = content.height + padding * 2;
      let vbW = cw;
      let vbH = ch;
      if (cw / ch > targetRatio) {
        vbH = cw / targetRatio;
      } else {
        vbW = ch * targetRatio;
      }
      const cx = content.x + content.width / 2;
      const cy = content.y + content.height / 2;
      viewBox = {
        x: Math.floor(cx - vbW / 2),
        y: Math.floor(cy - vbH / 2),
        width: Math.ceil(vbW),
        height: Math.ceil(vbH),
      };
    }
  } else {
    const content = computeCellContentBounds(
      cell,
      config.area === 'selection' ? selection : undefined,
    );
    viewBox = {
      x: Math.floor(content.x - padding),
      y: Math.floor(content.y - padding),
      width: Math.ceil(content.width + padding * 2),
      height: Math.ceil(content.height + padding * 2),
    };
    // 4 schematic logical units = 1 mm (~20mm tall MOSFET on printed page)
    physicalWidthMm = viewBox.width / 4;
    physicalHeightMm = viewBox.height / 4;
  }

  const ppi = Math.max(36, Math.min(4800, config.ppi || 300));
  const pixelWidth = Math.max(1, Math.round((physicalWidthMm / 25.4) * ppi));
  const pixelHeight = Math.max(1, Math.round((physicalHeightMm / 25.4) * ppi));

  return {
    viewBox,
    physicalWidthMm,
    physicalHeightMm,
    pixelWidth,
    pixelHeight,
  };
}

function buildWirePathD(points: Point[], crossings: Point[], enableHops: boolean): string {
  if (points.length < 2) return '';
  if (!enableHops || crossings.length === 0) {
    return points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
  }

  const R = 4.5;
  const cmds: string[] = [`M ${points[0].x} ${points[0].y}`];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const isHoriz = Math.abs(a.y - b.y) <= 0.5 && Math.abs(a.x - b.x) > R * 2.5;
    if (!isHoriz) {
      cmds.push(`L ${b.x} ${b.y}`);
      continue;
    }
    const dir = b.x > a.x ? 1 : -1;
    const minX = Math.min(a.x, b.x);
    const maxX = Math.max(a.x, b.x);
    const hits = crossings
      .filter((c) => Math.abs(c.y - a.y) <= 0.5 && c.x > minX + R + 1 && c.x < maxX - R - 1)
      .sort((u, v) => (u.x - v.x) * dir);

    for (const c of hits) {
      const startX = c.x - dir * R;
      const endX = c.x + dir * R;
      const sweep = dir > 0 ? 1 : 0;
      cmds.push(`L ${startX} ${a.y}`);
      cmds.push(`A ${R} ${R} 0 0 ${sweep} ${endX} ${a.y}`);
    }
    cmds.push(`L ${b.x} ${b.y}`);
  }
  return cmds.join(' ');
}

/**
 * Render a standalone, publication-grade formal SVG document for export (SVG / PNG / PDF).
 * Uses the exact Annotation Layout Engine & Vector LaTeX Engine so exported figures match
 * the Razavi textbook style, collision-free layout, and custom themes 1:1.
 */
export function renderFormalSchematicSvg(
  cell: Cell,
  graph: ConnectivityGraph,
  options: SvgRenderOptions = {},
): { svg: string; width: number; height: number; viewBox: Rect } {
  const padding = options.padding ?? 32;
  const bg = options.background ?? '#FFFFFF';
  const settings = options.settings ?? createDefaultProjectSettings();
  const displayMode: MosfetDisplayMode =
    options.displayMode ??
    (options.showDeviceSizing === true
      ? 'annotated'
      : options.showDeviceSizing === false
        ? 'minimal'
        : settings.displayMode);
  const includeLabels = options.includeLabels !== false;
  const includeComponentNames = options.includeComponentNames !== false;
  const includePinNames = options.includePinNames ?? settings.showPinNames;
  const includeAnnotations = options.includeAnnotations !== false;
  const includeGrid = Boolean(options.includeGrid);
  const monochrome =
    options.monochrome ?? (settings.publicationMode && settings.publicationMonochrome);

  let viewBox: Rect;
  if (options.viewBoxOverride) {
    viewBox = options.viewBoxOverride;
  } else {
    const contentBounds = computeCellContentBounds(
      cell,
      options.exportArea === 'selection' ? options.selectionFilter : undefined,
    );
    viewBox = {
      x: Math.floor(contentBounds.x - padding),
      y: Math.floor(contentBounds.y - padding),
      width: Math.ceil(contentBounds.width + padding * 2),
      height: Math.ceil(contentBounds.height + padding * 2),
    };
  }

  const layout = computeAnnotationLayout(cell, graph, getComponentDefinition, {
    displayMode,
    showPinNames: includePinNames,
  });

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${viewBox.width}" height="${viewBox.height}" viewBox="${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}">`,
  );

  if (bg !== 'transparent') {
    parts.push(
      `<rect x="${viewBox.x}" y="${viewBox.y}" width="${viewBox.width}" height="${viewBox.height}" fill="${bg}" />`,
    );
  }

  // Optional crisp vector grid for draft exports
  if (includeGrid) {
    const gs = cell.page.gridSize || 20;
    const startX = Math.floor(viewBox.x / gs) * gs;
    const startY = Math.floor(viewBox.y / gs) * gs;
    parts.push('<g id="grid" opacity="0.45">');
    for (let x = startX; x <= viewBox.x + viewBox.width; x += gs) {
      parts.push(
        `<line x1="${x}" y1="${viewBox.y}" x2="${x}" y2="${viewBox.y + viewBox.height}" stroke="#CBD5E1" stroke-width="0.5" />`,
      );
    }
    for (let y = startY; y <= viewBox.y + viewBox.height; y += gs) {
      parts.push(
        `<line x1="${viewBox.x}" y1="${y}" x2="${viewBox.x + viewBox.width}" y2="${y}" stroke="#CBD5E1" stroke-width="0.5" />`,
      );
    }
    parts.push('</g>');
  }

  // Layer 1: Wires
  parts.push('<g id="wires">');
  for (const wire of cell.wires) {
    if (wire.points.length < 2) continue;
    const d = buildWirePathD(
      wire.points,
      graph.crossings,
      Boolean(options.showWireCrossHops ?? settings.showWireCrossHops),
    );
    const color = resolveWireColor(wire, settings, true, monochrome);
    parts.push(
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" />`,
    );
  }
  parts.push('</g>');

  // Layer 2: Component Symbols & Collision-Free LaTeX Labels
  parts.push('<g id="instances">');
  for (const inst of cell.instances) {
    const def = getComponentDefinition(inst.componentId);
    if (!def) continue;
    if (def.isAnnotation && !includeAnnotations) continue;

    const geo = resolveComponentGeometry(def, inst.parameters);
    const colors = resolveInstanceColors(inst, def, settings, true, monochrome);
    const transform = instanceSvgTransform(
      inst.position,
      inst.rotation,
      inst.mirrorX,
      inst.mirrorY,
    );

    if (geo.primitives.length > 0) {
      const style = resolveInstanceSymbolStyle(inst.symbolStyle, settings.pmosStyle);
      parts.push(`<g transform="${transform}">`);
      for (const prim of filterPrimitivesForStyle(geo.primitives, style)) {
        parts.push(renderPrimitiveSvg(prim, colors.stroke));
      }
      parts.push('</g>');
    }

    const placed = layout.instanceLabels[inst.id];
    if (!placed) continue;

    if (def.isAnnotation) {
      const text = inst.parameters.text || 'Note';
      const fontSize = inst.labelFontSize ?? (Number(inst.parameters.fontSize) || 14);
      parts.push(
        renderLatexToSvgMarkup(text, placed.x, placed.y, colors.label, fontSize, placed.textAnchor),
      );
    } else if (def.isSupply || def.isPort || includeComponentNames) {
      const displayName = def.isSupply
        ? inst.parameters.netName || def.defaultParameters.netName || def.shortName
        : def.isPort
          ? inst.parameters.netName || inst.name
          : inst.name;
      const fontSize = inst.labelFontSize ?? 13.5;
      parts.push(
        renderLatexToSvgMarkup(
          displayName,
          placed.x,
          placed.y,
          colors.label,
          fontSize,
          placed.textAnchor,
        ),
      );
      if (!def.isSupply && !def.isPort) {
        const summary = formatDisplayAnnotation(inst, def, displayMode);
        if (summary) {
          const subColor = monochrome ? SUBTLE_INK : inst.labelColor || inst.color || SUBTLE_INK;
          parts.push(
            `<text x="${placed.x}" y="${placed.y + 14}" fill="${subColor}" font-family="${RAZAVI_SERIF_FONT}" font-size="10.5" text-anchor="${placed.textAnchor}">${escapeXml(
              summary,
            )}</text>`,
          );
        }
      }
    }
  }
  parts.push('</g>');

  // Layer 2.5: Optional Pin Names
  if (includePinNames && layout.pinLabels.length > 0) {
    parts.push('<g id="pin-names">');
    for (const pl of layout.pinLabels) {
      const inst = cell.instances.find((i) => i.id === pl.instanceId);
      const def = inst ? getComponentDefinition(inst.componentId) : undefined;
      const pinColor =
        inst && def
          ? resolveInstanceColors(inst, def, settings, true, monochrome).pinLabel
          : SUBTLE_INK;
      parts.push(
        renderLatexToSvgMarkup(pl.text, pl.x, pl.y, pinColor, 9.5, pl.textAnchor),
      );
    }
    parts.push('</g>');
  }

  // Layer 3: Derived & Explicit Junction Dots
  const dotInk = monochrome ? DEFAULT_SCHEMATIC_INK : DEFAULT_SCHEMATIC_INK;
  parts.push('<g id="junctions">');
  for (const pt of graph.junctionDotPoints) {
    parts.push(`<circle cx="${pt.x}" cy="${pt.y}" r="3.2" fill="${dotInk}" />`);
  }
  parts.push('</g>');

  // Layer 4: Net Labels
  if (includeLabels) {
    parts.push('<g id="labels">');
    for (const label of cell.labels) {
      const placed = layout.netLabels[label.id];
      const color = resolveNetLabelColor(label, settings, true, monochrome);
      const lx = placed ? placed.x : label.position.x;
      const ly = placed ? placed.y : label.position.y - 8;
      const anchor = placed ? placed.textAnchor : 'middle';
      parts.push(`<circle cx="${label.position.x}" cy="${label.position.y}" r="2.2" fill="${color}" />`);
      parts.push(
        renderLatexToSvgMarkup(
          label.name,
          lx,
          ly,
          color,
          label.fontSize ?? 13,
          anchor,
        ),
      );
    }
    parts.push('</g>');
  }

  parts.push('</svg>');

  return {
    svg: parts.join('\n'),
    width: viewBox.width,
    height: viewBox.height,
    viewBox,
  };
}
