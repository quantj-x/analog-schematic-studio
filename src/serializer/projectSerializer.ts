import {
  CanvasThemeId,
  Cell,
  ColorThemeId,
  ComponentInstance,
  CURRENT_SCHEMA_VERSION,
  CustomSymbolSpec,
  DEFAULT_GRID_SIZE,
  Junction,
  MosfetDisplayMode,
  NetLabel,
  PageOrientation,
  PagePreset,
  PmosSymbolStyle,
  Project,
  PROJECT_FORMAT,
  Rotation,
  TextAlign,
  Wire,
  WireRoutingMode,
} from '../model/types';
import {
  buildPageSettings,
  createDefaultProjectSettings,
} from '../model/projectFactory';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import {
  getComponentDefinition,
  resolveLegacySymbolAlias,
  syncCustomSymbols,
} from '../library/symbols';

export const AUTOSAVE_STORAGE_KEY = 'analog-schematic-studio:autosave:v1';

export interface ParseProjectResult {
  ok: true;
  project: Project;
  migratedFromVersion?: number;
}

export interface ParseProjectError {
  ok: false;
  error: string;
}

/**
 * Serialize a Project into formatted, schema-versioned JSON (Schema v2).
 * Always refreshes derived `nets` on every cell so saved files contain
 * complete structural electrical connectivity data.
 */
export function serializeProject(project: Project): string {
  syncCustomSymbols(project.customSymbols ?? []);
  const enriched: Project = {
    ...project,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    format: PROJECT_FORMAT,
    updatedAt: new Date().toISOString(),
    cells: project.cells.map((cell) => {
      const graph = computeConnectivity(cell, getComponentDefinition);
      return {
        ...cell,
        nets: graph.nets,
      };
    }),
  };
  return JSON.stringify(enriched, null, 2);
}

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isFiniteNum(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function parseRotation(val: unknown): Rotation {
  if (val === 0 || val === 90 || val === 180 || val === 270) return val;
  return 0;
}

function parseDisplayMode(val: unknown): MosfetDisplayMode | undefined {
  if (val === 'minimal' || val === 'annotated' || val === 'full') return val;
  return undefined;
}

function parsePmosStyle(val: unknown): PmosSymbolStyle | undefined {
  if (val === 'arrow' || val === 'bubble' || val === 'both') return val;
  return undefined;
}

function parseWireRoutingMode(val: unknown): WireRoutingMode | undefined {
  if (val === 'orthogonal' || val === 'straight' || val === 'octilinear') return val;
  return undefined;
}

function parseTextAlign(val: unknown): TextAlign | undefined {
  if (val === 'left' || val === 'center' || val === 'right') return val;
  return undefined;
}

function parsePointOpt(val: unknown): { x: number; y: number } | undefined {
  if (isObject(val) && isFiniteNum(val.x) && isFiniteNum(val.y)) {
    return { x: val.x, y: val.y };
  }
  return undefined;
}

function parseColorTheme(val: unknown): ColorThemeId {
  if (
    val === 'classic-black' ||
    val === 'scientific-blue' ||
    val === 'soft-color' ||
    val === 'custom'
  ) {
    return val;
  }
  return 'classic-black';
}

function parseCanvasTheme(val: unknown): CanvasThemeId {
  if (val === 'white-paper' || val === 'light-grid' || val === 'dark-canvas') {
    return val;
  }
  return 'white-paper';
}

function parsePagePreset(val: unknown): PagePreset {
  if (val === 'free' || val === 'A4' || val === 'A3' || val === 'Letter' || val === 'custom') {
    return val;
  }
  return 'free';
}

function parsePageOrientation(val: unknown): PageOrientation {
  return val === 'portrait' ? 'portrait' : 'landscape';
}

function validateCell(raw: unknown, idx: number): Cell | string {
  if (!isObject(raw)) return `Cell[${idx}] must be an object`;
  if (typeof raw.id !== 'string' || !raw.id) return `Cell[${idx}].id is required`;
  if (typeof raw.name !== 'string' || !raw.name) return `Cell[${idx}].name is required`;

  const rawPage = isObject(raw.page) ? raw.page : {};
  const preset = parsePagePreset(rawPage.preset);
  const orientation = parsePageOrientation(rawPage.orientation);
  const physW = isFiniteNum(rawPage.physicalWidthMm) && rawPage.physicalWidthMm > 10
    ? rawPage.physicalWidthMm
    : 297;
  const physH = isFiniteNum(rawPage.physicalHeightMm) && rawPage.physicalHeightMm > 10
    ? rawPage.physicalHeightMm
    : 210;

  const page = buildPageSettings(preset, orientation, physW, physH, {
    width: isFiniteNum(rawPage.width) ? rawPage.width : 2400,
    height: isFiniteNum(rawPage.height) ? rawPage.height : 1600,
    gridSize:
      isFiniteNum(rawPage.gridSize) && rawPage.gridSize > 0
        ? rawPage.gridSize
        : DEFAULT_GRID_SIZE,
    showGrid: typeof rawPage.showGrid === 'boolean' ? rawPage.showGrid : true,
    snapToGrid: typeof rawPage.snapToGrid === 'boolean' ? rawPage.snapToGrid : true,
  });

  const rawVp = isObject(raw.viewport) ? raw.viewport : {};
  const viewport = {
    panX: isFiniteNum(rawVp.panX) ? rawVp.panX : -480,
    panY: isFiniteNum(rawVp.panY) ? rawVp.panY : -320,
    zoom: isFiniteNum(rawVp.zoom) && rawVp.zoom > 0 ? rawVp.zoom : 1,
  };

  if (!Array.isArray(raw.instances)) return `Cell[${idx}].instances must be an array`;
  const instances: ComponentInstance[] = [];
  for (let i = 0; i < raw.instances.length; i++) {
    const item = raw.instances[i];
    if (!isObject(item) || typeof item.id !== 'string' || typeof item.componentId !== 'string') {
      return `Cell[${idx}].instances[${i}] is malformed`;
    }
    if (!isObject(item.position) || !isFiniteNum(item.position.x) || !isFiniteNum(item.position.y)) {
      return `Cell[${idx}].instances[${i}].position is invalid`;
    }
    const parameters: Record<string, string> = {};
    if (isObject(item.parameters)) {
      for (const [k, v] of Object.entries(item.parameters)) {
        parameters[k] = String(v ?? '');
      }
    }
    const customParameters = Array.isArray(item.customParameters)
      ? item.customParameters
          .filter((cp): cp is Record<string, unknown> => isObject(cp) && typeof cp.key === 'string')
          .map((cp) => ({ key: String(cp.key), value: String(cp.value ?? '') }))
      : [];

    const legacyAlias = resolveLegacySymbolAlias(item.componentId);
    const canonicalComponentId = legacyAlias?.componentId ?? item.componentId;
    const symbolStyle = parsePmosStyle(item.symbolStyle) ?? legacyAlias?.symbolStyle;

    instances.push({
      id: item.id,
      name: typeof item.name === 'string' ? item.name : item.id,
      componentId: canonicalComponentId,
      position: { x: item.position.x, y: item.position.y },
      rotation: parseRotation(item.rotation),
      mirrorX: Boolean(item.mirrorX),
      mirrorY: Boolean(item.mirrorY),
      parameters,
      customParameters,
      showParameters:
        typeof item.showParameters === 'boolean' ? item.showParameters : undefined,
      displayMode: parseDisplayMode(item.displayMode),
      symbolStyle,
      color: typeof item.color === 'string' && item.color.trim() ? item.color : undefined,
      labelColor:
        typeof item.labelColor === 'string' && item.labelColor.trim()
          ? item.labelColor
          : undefined,
      pinLabelColor:
        typeof item.pinLabelColor === 'string' && item.pinLabelColor.trim()
          ? item.pinLabelColor
          : undefined,
      labelFontSize:
        isFiniteNum(item.labelFontSize) && item.labelFontSize > 4
          ? item.labelFontSize
          : undefined,
      textAlign: parseTextAlign(item.textAlign),
      labelOffset: parsePointOpt(item.labelOffset),
      subcircuitCellId:
        typeof item.subcircuitCellId === 'string' && item.subcircuitCellId
          ? item.subcircuitCellId
          : undefined,
    });
  }

  if (!Array.isArray(raw.wires)) return `Cell[${idx}].wires must be an array`;
  const wires: Wire[] = [];
  for (let i = 0; i < raw.wires.length; i++) {
    const item = raw.wires[i];
    if (!isObject(item) || typeof item.id !== 'string' || !Array.isArray(item.points)) {
      return `Cell[${idx}].wires[${i}] is malformed`;
    }
    const points = item.points.map((pt) => {
      if (!isObject(pt) || !isFiniteNum(pt.x) || !isFiniteNum(pt.y)) return null;
      return { x: pt.x, y: pt.y };
    });
    if (points.some((p) => p === null) || points.length < 2) {
      return `Cell[${idx}].wires[${i}].points must contain >= 2 valid coordinates`;
    }
    const parsePinRef = (r: unknown) =>
      isObject(r) && typeof r.instanceId === 'string' && typeof r.pinName === 'string'
        ? { instanceId: r.instanceId, pinName: r.pinName }
        : undefined;

    wires.push({
      id: item.id,
      points: points as Array<{ x: number; y: number }>,
      routingMode: parseWireRoutingMode(item.routingMode),
      startPin: parsePinRef(item.startPin),
      endPin: parsePinRef(item.endPin),
      startJunctionId: typeof item.startJunctionId === 'string' ? item.startJunctionId : undefined,
      endJunctionId: typeof item.endJunctionId === 'string' ? item.endJunctionId : undefined,
      color: typeof item.color === 'string' && item.color.trim() ? item.color : undefined,
    });
  }

  const junctions: Junction[] = Array.isArray(raw.junctions)
    ? raw.junctions
        .filter(
          (j): j is Record<string, unknown> =>
            isObject(j) &&
            typeof j.id === 'string' &&
            isObject(j.position) &&
            isFiniteNum(j.position.x) &&
            isFiniteNum(j.position.y),
        )
        .map((j) => ({
          id: String(j.id),
          position: {
            x: (j.position as { x: number }).x,
            y: (j.position as { y: number }).y,
          },
          explicit: j.explicit !== false,
        }))
    : [];

  const labels: NetLabel[] = Array.isArray(raw.labels)
    ? raw.labels
        .filter(
          (l): l is Record<string, unknown> =>
            isObject(l) &&
            typeof l.id === 'string' &&
            typeof l.name === 'string' &&
            isObject(l.position) &&
            isFiniteNum(l.position.x) &&
            isFiniteNum(l.position.y),
        )
        .map((l) => ({
          id: String(l.id),
          name: String(l.name),
          position: {
            x: (l.position as { x: number }).x,
            y: (l.position as { y: number }).y,
          },
          rotation: parseRotation(l.rotation),
          wireId: typeof l.wireId === 'string' ? l.wireId : undefined,
          color: typeof l.color === 'string' && l.color.trim() ? l.color : undefined,
          fontSize: isFiniteNum(l.fontSize) && l.fontSize > 4 ? l.fontSize : undefined,
          textAlign: parseTextAlign(l.textAlign),
          labelOffset: parsePointOpt(l.labelOffset),
        }))
    : [];

  const cellBase: Cell = {
    id: raw.id,
    name: raw.name,
    page,
    viewport,
    instances,
    wires,
    junctions,
    labels,
    nets: [],
  };
  const graph = computeConnectivity(cellBase, getComponentDefinition);
  cellBase.nets = graph.nets;
  return cellBase;
}

/**
 * Parse, validate, and migrate Schema v1 or v2 JSON project files cleanly.
 * Guarantees 100% backward compatibility with every v1 project file!
 */
export function parseProjectJson(
  jsonText: string,
): ParseProjectResult | ParseProjectError {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!isObject(raw)) {
    return { ok: false, error: 'Project file root must be a JSON object.' };
  }

  if (raw.format !== PROJECT_FORMAT) {
    return {
      ok: false,
      error: `Unrecognized project format "${String(raw.format ?? '')}". Expected "${PROJECT_FORMAT}".`,
    };
  }

  if (!isFiniteNum(raw.schemaVersion)) {
    return { ok: false, error: 'Missing numeric schemaVersion field.' };
  }
  if (raw.schemaVersion > CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Project schemaVersion ${raw.schemaVersion} is newer than supported version ${CURRENT_SCHEMA_VERSION}.`,
    };
  }
  if (raw.schemaVersion < 1) {
    return { ok: false, error: `Unsupported schemaVersion ${raw.schemaVersion}.` };
  }

  // Register any custom symbols before computing cell connectivity
  const customSymbols: CustomSymbolSpec[] = Array.isArray(raw.customSymbols)
    ? (raw.customSymbols.filter(
        (cs): cs is Record<string, unknown> =>
          isObject(cs) && typeof cs.id === 'string' && typeof cs.displayName === 'string',
      ) as unknown as CustomSymbolSpec[])
    : [];
  syncCustomSymbols(customSymbols);

  if (!Array.isArray(raw.cells) || raw.cells.length === 0) {
    return { ok: false, error: 'Project must contain at least one Cell.' };
  }

  const cells: Cell[] = [];
  for (let i = 0; i < raw.cells.length; i++) {
    const validated = validateCell(raw.cells[i], i);
    if (typeof validated === 'string') {
      return { ok: false, error: validated };
    }
    cells.push(validated);
  }

  const activeCellId =
    typeof raw.activeCellId === 'string' && cells.some((c) => c.id === raw.activeCellId)
      ? raw.activeCellId
      : cells[0].id;

  const defaults = createDefaultProjectSettings();
  const rawSettings = isObject(raw.settings) ? raw.settings : {};
  const rawCustomTheme = isObject(rawSettings.customTheme) ? rawSettings.customTheme : {};

  // Seamless v1 -> v2 migration for displayMode from legacy showDeviceSizing
  const legacyShowSizing =
    typeof rawSettings.showDeviceSizing === 'boolean' ? rawSettings.showDeviceSizing : false;
  const displayMode: MosfetDisplayMode =
    parseDisplayMode(rawSettings.displayMode) ?? (legacyShowSizing ? 'annotated' : 'minimal');

  const project: Project = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    format: PROJECT_FORMAT,
    id: typeof raw.id === 'string' && raw.id ? raw.id : `proj_${Date.now()}`,
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Imported Schematic',
    description: typeof raw.description === 'string' ? raw.description : '',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    activeCellId,
    cells,
    customSymbols,
    settings: {
      showPinMarkers:
        typeof rawSettings.showPinMarkers === 'boolean'
          ? rawSettings.showPinMarkers
          : defaults.showPinMarkers,
      showPinNames:
        typeof rawSettings.showPinNames === 'boolean'
          ? rawSettings.showPinNames
          : defaults.showPinNames,
      showNetNamesOnWires:
        typeof rawSettings.showNetNamesOnWires === 'boolean'
          ? rawSettings.showNetNamesOnWires
          : defaults.showNetNamesOnWires,
      showWireCrossHops:
        typeof rawSettings.showWireCrossHops === 'boolean'
          ? rawSettings.showWireCrossHops
          : defaults.showWireCrossHops,
      showDeviceSizing: displayMode !== 'minimal',
      displayMode,
      wireRoutingMode:
        parseWireRoutingMode(rawSettings.wireRoutingMode) ?? defaults.wireRoutingMode,
      wireCornerMode:
        rawSettings.wireCornerMode === 'vertical-first'
          ? 'vertical-first'
          : 'horizontal-first',
      colorTheme: parseColorTheme(rawSettings.colorTheme),
      customTheme: {
        device:
          typeof rawCustomTheme.device === 'string'
            ? rawCustomTheme.device
            : defaults.customTheme.device,
        wire:
          typeof rawCustomTheme.wire === 'string'
            ? rawCustomTheme.wire
            : defaults.customTheme.wire,
        label:
          typeof rawCustomTheme.label === 'string'
            ? rawCustomTheme.label
            : defaults.customTheme.label,
        pinLabel:
          typeof rawCustomTheme.pinLabel === 'string'
            ? rawCustomTheme.pinLabel
            : defaults.customTheme.pinLabel,
        annotation:
          typeof rawCustomTheme.annotation === 'string'
            ? rawCustomTheme.annotation
            : defaults.customTheme.annotation,
      },
      canvasTheme: parseCanvasTheme(rawSettings.canvasTheme),
      publicationMode:
        typeof rawSettings.publicationMode === 'boolean'
          ? rawSettings.publicationMode
          : false,
      publicationMonochrome:
        typeof rawSettings.publicationMonochrome === 'boolean'
          ? rawSettings.publicationMonochrome
          : false,
      pmosStyle:
        rawSettings.pmosStyle === 'bubble' || rawSettings.pmosStyle === 'both'
          ? rawSettings.pmosStyle
          : 'arrow',
    },
  };

  return {
    ok: true,
    project,
    migratedFromVersion: raw.schemaVersion < CURRENT_SCHEMA_VERSION ? raw.schemaVersion : undefined,
  };
}

export function saveProjectToStorage(project: Project): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(AUTOSAVE_STORAGE_KEY, serializeProject(project));
    return true;
  } catch {
    return false;
  }
}

/** Unreadable autosaves are preserved here instead of being silently overwritten. */
export const AUTOSAVE_RECOVERY_KEY = 'analog-schematic-studio:autosave-recovery:v1';

export function loadProjectFromStorage(): Project | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = parseProjectJson(raw);
    if (parsed.ok) return parsed.project;
    // Keep the unreadable data so the user can still download and inspect it.
    window.localStorage.setItem(AUTOSAVE_RECOVERY_KEY, raw);
    return null;
  } catch {
    return null;
  }
}

/** Raw text of the autosaved project (or a preserved unreadable autosave), for recovery UIs. */
export function readRawAutosave(): string | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return (
      window.localStorage.getItem(AUTOSAVE_STORAGE_KEY) ??
      window.localStorage.getItem(AUTOSAVE_RECOVERY_KEY)
    );
  } catch {
    return null;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
