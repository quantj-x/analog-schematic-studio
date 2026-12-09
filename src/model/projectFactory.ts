import {
  Cell,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_GRID_SIZE,
  PageOrientation,
  PagePreset,
  PageSettings,
  Project,
  PROJECT_FORMAT,
  ProjectSettings,
} from './types';
import { createId } from './id';

export const PAGE_PRESET_MM: Record<
  Exclude<PagePreset, 'free' | 'custom'>,
  { widthMm: number; heightMm: number }
> = {
  A4: { widthMm: 297, heightMm: 210 },
  A3: { widthMm: 420, heightMm: 297 },
  Letter: { widthMm: 279.4, heightMm: 215.9 },
};

/** Compute schematic logical dimensions (at ~4 units/mm -> A4 landscape ≈ 1188×840) and exact mm. */
export function buildPageSettings(
  preset: PagePreset = 'free',
  orientation: PageOrientation = 'landscape',
  customWidthMm = 297,
  customHeightMm = 210,
  prev?: Partial<PageSettings>,
): PageSettings {
  let baseW = customWidthMm;
  let baseH = customHeightMm;
  if (preset === 'A4' || preset === 'A3' || preset === 'Letter') {
    baseW = PAGE_PRESET_MM[preset].widthMm;
    baseH = PAGE_PRESET_MM[preset].heightMm;
  }
  const physicalWidthMm =
    orientation === 'landscape' ? Math.max(baseW, baseH) : Math.min(baseW, baseH);
  const physicalHeightMm =
    orientation === 'landscape' ? Math.min(baseW, baseH) : Math.max(baseW, baseH);

  // 4 logical units per mm gives crisp ~1188x840 for A4 Landscape (aligned cleanly to 20-grid!)
  const width =
    preset === 'free'
      ? prev?.width ?? 2400
      : Math.round((physicalWidthMm * 4) / 20) * 20;
  const height =
    preset === 'free'
      ? prev?.height ?? 1600
      : Math.round((physicalHeightMm * 4) / 20) * 20;

  return {
    width,
    height,
    gridSize: prev?.gridSize ?? DEFAULT_GRID_SIZE,
    showGrid: prev?.showGrid ?? true,
    snapToGrid: prev?.snapToGrid ?? true,
    preset,
    orientation,
    physicalWidthMm,
    physicalHeightMm,
  };
}

export function createDefaultProjectSettings(): ProjectSettings {
  return {
    showPinMarkers: true,
    showPinNames: false,
    showNetNamesOnWires: false,
    showWireCrossHops: false,
    showDeviceSizing: false,
    displayMode: 'minimal',
    wireRoutingMode: 'orthogonal',
    wireCornerMode: 'horizontal-first',
    colorTheme: 'classic-black',
    customTheme: {
      device: '#111827',
      wire: '#111827',
      label: '#111827',
      pinLabel: '#475569',
      annotation: '#111827',
    },
    canvasTheme: 'white-paper',
    publicationMode: false,
    publicationMonochrome: false,
    pmosStyle: 'arrow',
  };
}

export function createEmptyCell(name = 'top'): Cell {
  return {
    id: createId('cell'),
    name,
    page: buildPageSettings('free', 'landscape'),
    viewport: {
      panX: -480,
      panY: -320,
      zoom: 1,
    },
    instances: [],
    wires: [],
    junctions: [],
    labels: [],
    nets: [],
  };
}

export function createEmptyProject(name = 'Untitled Schematic'): Project {
  const now = new Date().toISOString();
  const topCell = createEmptyCell('top');
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    format: PROJECT_FORMAT,
    id: createId('proj'),
    name,
    description: '',
    createdAt: now,
    updatedAt: now,
    activeCellId: topCell.id,
    cells: [topCell],
    settings: createDefaultProjectSettings(),
    customSymbols: [],
  };
}
