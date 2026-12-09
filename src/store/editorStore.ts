import { create } from 'zustand';
import {
  ArmedVerb,
  CanvasThemeId,
  Cell,
  ColorThemeId,
  ComponentInstance,
  ConnectivityGraph,
  CustomParameter,
  CustomSymbolSpec,
  CustomThemePalette,
  EditorMode,
  Junction,
  MosfetDisplayMode,
  NetLabel,
  PageOrientation,
  PagePreset,
  PmosSymbolStyle,
  Point,
  Project,
  Rect,
  Rotation,
  SelectionItem,
  TextAlign,
  ViewportState,
  Wire,
  WireRoutingMode,
} from '../model/types';
import { buildPageSettings, createEmptyProject } from '../model/projectFactory';
import { createId, generateCopiedInstanceName, generateInstanceName } from '../model/id';
import {
  getComponentDefinition,
  hasMosStyleVariants,
  resolveLegacySymbolAlias,
  syncCustomSymbols,
} from '../library/symbols';
import { createSubcircuitCellFromTemplate } from '../library/subcircuitTemplates';
import {
  fitViewportToBounds,
  getInstanceWorldBounds,
  MAX_ZOOM,
  MIN_ZOOM,
  rotateClockwise,
  snapPoint,
  unionRects,
} from '../geometry/geometryEngine';
import {
  addWireWithTopology,
  buildRoutedPath,
  CornerMode,
  dragWireSegment,
  findWireContainingPoint,
  simplifyOrthogonalPolyline,
  toggleJunctionAtPoint,
  updateWiresForTransformedInstances,
} from '../wire/wireEngine';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import {
  cloneSnapshot,
  createHistoryState,
  HistoryState,
  pushHistory,
  redoHistory,
  undoHistory,
} from '../history/historyEngine';
import {
  downloadTextFile,
  loadProjectFromStorage,
  parseProjectJson,
  saveProjectToStorage,
  serializeProject,
} from '../serializer/projectSerializer';
import { computeCellContentBounds } from '../export/svgRenderer';
import {
  EXAMPLE_CIRCUITS,
} from '../examples/exampleCircuits';

export type AlignKind =
  | 'left'
  | 'center-x'
  | 'right'
  | 'top'
  | 'center-y'
  | 'bottom'
  | 'distribute-h'
  | 'distribute-v';

export interface MoveSession {
  anchorWorld: Point;
  items: SelectionItem[];
  originCell: Cell;
}

export interface CopySession {
  anchorWorld: Point;
  instances: ComponentInstance[];
  wires: Wire[];
  junctions: Junction[];
  labels: NetLabel[];
  rotationSteps: number;
  mirrorX: boolean;
  mirrorY: boolean;
}

const FAVORITES_KEY = 'analog-schematic-studio:favorites:v1';
const RECENTS_KEY = 'analog-schematic-studio:recents:v1';
const WELCOME_SEEN_KEY = 'analog-schematic-studio:welcome-seen:v1';

function shouldShowWelcomeOnStartup(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(WELCOME_SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}

function markWelcomeSeen(): void {
  try {
    window.localStorage?.setItem(WELCOME_SEEN_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

function loadStringArray(key: string, fallback: string[]): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return fallback;
    const seen = new Set<string>();
    const normalized: string[] = [];
    for (const item of parsed) {
      if (typeof item !== 'string') continue;
      const canonical = resolveLegacySymbolAlias(item)?.componentId ?? item;
      if (!seen.has(canonical)) {
        seen.add(canonical);
        normalized.push(canonical);
      }
    }
    return normalized;
  } catch {
    return fallback;
  }
}

function saveStringArray(key: string, items: string[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // ignore quota errors
  }
}

export interface EditorStore {
  project: Project;
  connectivity: ConnectivityGraph;
  history: HistoryState<Cell>;
  selection: SelectionItem[];
  mode: EditorMode;
  armedVerb: ArmedVerb;
  /** Breadcrumb stack of parent Cell IDs for hierarchical subcircuit editing */
  cellStack: string[];

  placingComponentId: string | null;
  placingRotation: Rotation;
  placingMirrorX: boolean;
  placingMirrorY: boolean;
  placingLabelName: string;

  wireDraft: Point[];
  moveSession: MoveSession | null;
  copySession: CopySession | null;

  cursorWorld: Point;
  rightPanelOpen: boolean;
  rightPanelTab: 'properties' | 'nets';
  propertiesFocusNonce: number;
  cancelNonce: number;
  quickInsertOpen: boolean;
  shortcutHelpOpen: boolean;
  exportModalOpen: boolean;
  customSymbolModalOpen: boolean;
  aboutOpen: boolean;
  welcomeOpen: boolean;
  highlightedNetId: string | null;

  favoriteComponentIds: string[];
  recentComponentIds: string[];

  isDirty: boolean;
  lastSavedAt: string | null;
  toastMessage: string | null;

  getActiveCell: () => Cell;

  // Project management
  newProject: (name?: string) => void;
  openProjectFromJson: (jsonText: string) => { ok: true } | { ok: false; error: string };
  loadExampleById: (exampleId: string) => void;
  saveProjectNow: () => void;
  exportProjectAsJson: () => void;
  setProjectName: (name: string) => void;

  // Hierarchy navigation
  descendIntoInstance: (instanceId?: string) => void;
  returnToParentCell: () => void;
  switchToCell: (cellId: string) => void;

  // Custom symbols & Library favorites/recents
  addCustomSymbol: (spec: CustomSymbolSpec) => void;
  deleteCustomSymbol: (id: string) => void;
  toggleFavoriteComponent: (componentId: string) => void;
  recordRecentComponent: (componentId: string) => void;

  // Viewport, Page, Themes & Display
  setViewport: (vp: ViewportState) => void;
  zoomBy: (factor: number, canvasWidth: number, canvasHeight: number) => void;
  fitToScreen: (canvasWidth: number, canvasHeight: number) => void;
  fitToSelection: (canvasWidth: number, canvasHeight: number) => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  setGridSize: (gridSize: number) => void;
  setPageConfig: (
    preset: PagePreset,
    orientation: PageOrientation,
    customWidthMm?: number,
    customHeightMm?: number,
  ) => void;
  togglePinMarkers: () => void;
  togglePinNames: () => void;
  toggleWireCrossHops: () => void;
  toggleNetNamesOnWires: () => void;
  toggleDeviceSizing: () => void;
  setDisplayMode: (mode: MosfetDisplayMode) => void;
  setWireRoutingMode: (mode: WireRoutingMode) => void;
  cycleWireRoutingMode: () => void;
  setColorTheme: (theme: ColorThemeId) => void;
  setCustomTheme: (patch: Partial<CustomThemePalette>) => void;
  setCanvasTheme: (theme: CanvasThemeId) => void;
  setPmosStyle: (style: PmosSymbolStyle) => void;
  togglePublicationMode: () => void;
  togglePublicationMonochrome: () => void;
  setCursorWorld: (pt: Point) => void;

  // Selection
  setSelection: (items: SelectionItem[]) => void;
  toggleSelectionItem: (item: SelectionItem) => void;
  clearSelection: () => void;
  selectAll: () => void;

  // Virtuoso modes & modals
  setMode: (mode: EditorMode) => void;
  openQuickInsert: () => void;
  closeQuickInsert: () => void;
  openShortcutHelp: () => void;
  closeShortcutHelp: () => void;
  openExportModal: () => void;
  closeExportModal: () => void;
  openCustomSymbolModal: () => void;
  closeCustomSymbolModal: () => void;
  openAbout: () => void;
  closeAbout: () => void;
  openWelcome: () => void;
  /** Close the welcome guide; remember the choice so it is not shown again on this device. */
  closeWelcome: () => void;
  startPlaceInstance: (componentId: string) => void;
  placeInstanceAt: (worldPoint: Point) => ComponentInstance | null;
  startPlaceLabel: (defaultName?: string) => void;
  setPlacingLabelName: (name: string) => void;
  placeLabelAt: (worldPoint: Point) => NetLabel;
  startPlaceJunction: () => void;
  toggleJunctionAt: (worldPoint: Point) => void;

  // Wire routing
  startWireMode: () => void;
  addWirePoint: (worldPoint: Point, autoFinish?: boolean) => void;
  finishWireDraft: () => void;
  popWireDraftPoint: () => void;
  flipWireCornerMode: () => void;
  commitWireSegmentDrag: (
    wireId: string,
    segmentIndex: number,
    targetWorld: Point,
    preDragCell: Cell,
  ) => void;
  previewWireSegmentDrag: (
    wireId: string,
    segmentIndex: number,
    targetWorld: Point,
    baseCell: Cell,
  ) => void;

  // Move & Copy (Virtuoso M / C)
  triggerMoveCommand: () => void;
  startMoveSessionWith: (items: SelectionItem[], anchorWorld: Point) => void;
  commitMoveDelta: (items: SelectionItem[], dx: number, dy: number, baseCell?: Cell) => void;
  previewMoveDelta: (items: SelectionItem[], dx: number, dy: number, baseCell: Cell) => void;
  restoreTransientCell: (baseCell: Cell) => void;

  triggerCopyCommand: () => void;
  startCopySessionWith: (items: SelectionItem[], anchorWorld: Point) => void;
  stampCopyAt: (worldPoint: Point) => void;

  // Transforms, alignment, deletion
  triggerRotateCommand: () => void;
  rotateItemDirectly: (item: SelectionItem) => void;
  mirrorSelection: (axis: 'x' | 'y') => void;
  alignSelection: (align: AlignKind) => void;
  deleteSelection: () => void;
  deleteItemDirectly: (item: SelectionItem) => void;

  // Properties & inspector
  openPropertiesPanel: () => void;
  setRightPanelOpen: (open: boolean) => void;
  setRightPanelTab: (tab: 'properties' | 'nets') => void;
  setHighlightedNetId: (netId: string | null) => void;
  updateInstanceProperties: (
    instanceId: string,
    patch: {
      name?: string;
      position?: Point;
      rotation?: Rotation;
      mirrorX?: boolean;
      mirrorY?: boolean;
      parameters?: Record<string, string>;
      customParameters?: CustomParameter[];
      showParameters?: boolean;
      displayMode?: MosfetDisplayMode | undefined;
      symbolStyle?: PmosSymbolStyle | undefined;
      color?: string;
      labelColor?: string;
      pinLabelColor?: string;
      labelFontSize?: number;
      textAlign?: TextAlign;
      labelOffset?: Point | undefined;
    },
  ) => void;
  updateLabelProperties: (
    labelId: string,
    patch: {
      name?: string;
      position?: Point;
      rotation?: Rotation;
      color?: string;
      fontSize?: number;
      textAlign?: TextAlign;
      labelOffset?: Point | undefined;
    },
  ) => void;
  updateWireProperties: (wireId: string, patch: { color?: string }) => void;
  setSelectionColor: (color: string | undefined) => void;
  setSelectionSymbolStyle: (style: PmosSymbolStyle | undefined) => void;

  // History & Cancel
  undo: () => void;
  redo: () => void;
  cancelCurrentCommand: () => void;
  showToast: (message: string) => void;
  clearToast: () => void;
}

function getActiveCellFromProject(project: Project): Cell {
  return project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];
}

function replaceActiveCell(project: Project, nextCell: Cell): Project {
  return {
    ...project,
    updatedAt: new Date().toISOString(),
    cells: project.cells.map((c) => (c.id === nextCell.id ? nextCell : c)),
  };
}

function computeMoveOnCell(
  baseCell: Cell,
  items: SelectionItem[],
  dx: number,
  dy: number,
): Cell {
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return baseCell;
  const instIds = new Set(items.filter((i) => i.kind === 'instance').map((i) => i.id));
  const wireIds = new Set(items.filter((i) => i.kind === 'wire').map((i) => i.id));
  const juncIds = new Set(items.filter((i) => i.kind === 'junction').map((i) => i.id));
  const labelIds = new Set(items.filter((i) => i.kind === 'label').map((i) => i.id));

  const nextInstances = baseCell.instances.map((inst) =>
    instIds.has(inst.id)
      ? { ...inst, position: { x: inst.position.x + dx, y: inst.position.y + dy } }
      : inst,
  );

  let { wires: nextWires, junctions: nextJunctions } = updateWiresForTransformedInstances(
    baseCell.instances,
    nextInstances,
    baseCell.wires,
    baseCell.junctions,
    getComponentDefinition,
    { movedIds: instIds, dx, dy },
  );

  if (wireIds.size > 0) {
    nextWires = nextWires.map((w) => {
      if (!wireIds.has(w.id)) return w;
      const startMoved = w.startPin && instIds.has(w.startPin.instanceId);
      const endMoved = w.endPin && instIds.has(w.endPin.instanceId);
      if (startMoved && endMoved) return w;
      return {
        ...w,
        startPin: undefined,
        endPin: undefined,
        points: w.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
      };
    });
  }

  if (juncIds.size > 0) {
    nextJunctions = nextJunctions.map((j) =>
      juncIds.has(j.id)
        ? { ...j, position: { x: j.position.x + dx, y: j.position.y + dy } }
        : j,
    );
  }

  const nextLabels = baseCell.labels.map((l) =>
    labelIds.has(l.id)
      ? { ...l, position: { x: l.position.x + dx, y: l.position.y + dy } }
      : l,
  );

  return {
    ...baseCell,
    instances: nextInstances,
    wires: nextWires,
    junctions: nextJunctions,
    labels: nextLabels,
  };
}

function selectionCentroid(cell: Cell, items: SelectionItem[]): Point {
  const pts: Point[] = [];
  for (const item of items) {
    if (item.kind === 'instance') {
      const inst = cell.instances.find((i) => i.id === item.id);
      if (inst) pts.push(inst.position);
    } else if (item.kind === 'label') {
      const lbl = cell.labels.find((l) => l.id === item.id);
      if (lbl) pts.push(lbl.position);
    } else if (item.kind === 'junction') {
      const j = cell.junctions.find((x) => x.id === item.id);
      if (j) pts.push(j.position);
    } else if (item.kind === 'wire') {
      const w = cell.wires.find((x) => x.id === item.id);
      if (w && w.points.length > 0) pts.push(w.points[0]);
    }
  }
  if (pts.length === 0) return { x: 0, y: 0 };
  const avgX = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const avgY = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return snapPoint({ x: avgX, y: avgY }, cell.page.gridSize);
}

function buildCopySession(cell: Cell, items: SelectionItem[], anchorWorld: Point): CopySession {
  const instIds = new Set(items.filter((i) => i.kind === 'instance').map((i) => i.id));
  const wireIds = new Set(items.filter((i) => i.kind === 'wire').map((i) => i.id));
  const juncIds = new Set(items.filter((i) => i.kind === 'junction').map((i) => i.id));
  const labelIds = new Set(items.filter((i) => i.kind === 'label').map((i) => i.id));

  const instances = cloneSnapshot(cell.instances.filter((i) => instIds.has(i.id)));
  const wires = cloneSnapshot(
    cell.wires.filter(
      (w) =>
        wireIds.has(w.id) ||
        (w.startPin &&
          w.endPin &&
          instIds.has(w.startPin.instanceId) &&
          instIds.has(w.endPin.instanceId)),
    ),
  );
  const junctions = cloneSnapshot(cell.junctions.filter((j) => juncIds.has(j.id)));
  const labels = cloneSnapshot(cell.labels.filter((l) => labelIds.has(l.id)));

  return {
    anchorWorld,
    instances,
    wires,
    junctions,
    labels,
    rotationSteps: 0,
    mirrorX: false,
    mirrorY: false,
  };
}

function selectionBounds(cell: Cell, items: SelectionItem[]): Rect | null {
  const rects: Rect[] = [];
  for (const item of items) {
    if (item.kind === 'instance') {
      const inst = cell.instances.find((i) => i.id === item.id);
      const def = inst ? getComponentDefinition(inst.componentId) : undefined;
      if (inst && def) rects.push(getInstanceWorldBounds(inst, def));
    } else if (item.kind === 'wire') {
      const w = cell.wires.find((x) => x.id === item.id);
      if (w && w.points.length > 0) {
        const xs = w.points.map((p) => p.x);
        const ys = w.points.map((p) => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        rects.push({ x: minX, y: minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY });
      }
    } else if (item.kind === 'label') {
      const l = cell.labels.find((x) => x.id === item.id);
      if (l) rects.push({ x: l.position.x - 20, y: l.position.y - 16, width: 40, height: 24 });
    } else if (item.kind === 'junction') {
      const j = cell.junctions.find((x) => x.id === item.id);
      if (j) rects.push({ x: j.position.x - 6, y: j.position.y - 6, width: 12, height: 12 });
    }
  }
  return unionRects(rects);
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAutoSave(project: Project, onSaved: (ts: string) => void): void {
  if (typeof window === 'undefined') return;
  if (autosaveTimer) clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    if (saveProjectToStorage(project)) {
      onSaved(new Date().toISOString());
    }
  }, 450);
}

const initialProject = loadProjectFromStorage() ?? createEmptyProject('Untitled Schematic');
syncCustomSymbols(initialProject.customSymbols ?? []);
const initialCell = getActiveCellFromProject(initialProject);
const initialConnectivity = computeConnectivity(initialCell, getComponentDefinition);

export const useEditorStore = create<EditorStore>((set, get) => {
  const commitCellEdit = (
    nextCell: Cell,
    label: string,
    extraPatch: Partial<EditorStore> = {},
    previousCellOverride?: Cell,
    coalesceKey?: string,
  ) => {
    const state = get();
    const prevCell = previousCellOverride ?? getActiveCellFromProject(state.project);
    const graph = computeConnectivity(nextCell, getComponentDefinition);
    const finalizedCell: Cell = { ...nextCell, nets: graph.nets };
    const nextProject = replaceActiveCell(state.project, finalizedCell);
    const nextHistory = pushHistory(state.history, prevCell, label, coalesceKey);

    set({
      project: nextProject,
      connectivity: graph,
      history: nextHistory,
      isDirty: true,
      ...extraPatch,
    });

    scheduleAutoSave(nextProject, (ts) => {
      set({ lastSavedAt: ts });
    });
  };

  const applyCellWithoutHistory = (nextCell: Cell, extraPatch: Partial<EditorStore> = {}) => {
    const state = get();
    const graph = computeConnectivity(nextCell, getComponentDefinition);
    const finalizedCell: Cell = { ...nextCell, nets: graph.nets };
    const nextProject = replaceActiveCell(state.project, finalizedCell);
    set({
      project: nextProject,
      connectivity: graph,
      ...extraPatch,
    });
  };

  const updateProjectSettings = (
    patch: Partial<Project['settings']>,
    toast?: string,
  ) => {
    const state = get();
    const nextProject: Project = {
      ...state.project,
      updatedAt: new Date().toISOString(),
      settings: {
        ...state.project.settings,
        ...patch,
      },
    };
    set({ project: nextProject, isDirty: true });
    scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
    if (toast) showToast(toast);
  };

  const showToast = (message: string) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage: message });
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 2400);
  };

  return {
    project: initialProject,
    connectivity: initialConnectivity,
    history: createHistoryState<Cell>(100),
    selection: [],
    mode: 'select',
    armedVerb: null,
    cellStack: [],

    placingComponentId: null,
    placingRotation: 0,
    placingMirrorX: false,
    placingMirrorY: false,
    placingLabelName: 'V_{DD}',

    wireDraft: [],
    moveSession: null,
    copySession: null,

    cursorWorld: { x: 0, y: 0 },
    rightPanelOpen: true,
    rightPanelTab: 'properties',
    propertiesFocusNonce: 0,
    cancelNonce: 0,
    quickInsertOpen: false,
    shortcutHelpOpen: false,
    exportModalOpen: false,
    customSymbolModalOpen: false,
    aboutOpen: false,
    welcomeOpen: shouldShowWelcomeOnStartup(),
    highlightedNetId: null,

    favoriteComponentIds: loadStringArray(FAVORITES_KEY, [
      'nmos',
      'pmos',
      'resistor',
      'capacitor',
      'opamp',
      'tgate',
      'vdd',
      'gnd',
    ]),
    recentComponentIds: loadStringArray(RECENTS_KEY, []),

    isDirty: false,
    lastSavedAt: null,
    toastMessage: null,

    getActiveCell: () => getActiveCellFromProject(get().project),

    newProject: (name = 'Untitled Schematic') => {
      const proj = createEmptyProject(name);
      syncCustomSymbols([]);
      const cell = getActiveCellFromProject(proj);
      const graph = computeConnectivity(cell, getComponentDefinition);
      set({
        project: proj,
        connectivity: graph,
        history: createHistoryState<Cell>(100),
        selection: [],
        mode: 'select',
        armedVerb: null,
        cellStack: [],
        placingComponentId: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
        highlightedNetId: null,
        isDirty: false,
      });
      saveProjectToStorage(proj);
      showToast('Created new schematic project');
    },

    openProjectFromJson: (jsonText) => {
      const parsed = parseProjectJson(jsonText);
      if (!parsed.ok) {
        showToast(`Open failed: ${parsed.error}`);
        return parsed;
      }
      syncCustomSymbols(parsed.project.customSymbols ?? []);
      const cell = getActiveCellFromProject(parsed.project);
      const graph = computeConnectivity(cell, getComponentDefinition);
      set({
        project: parsed.project,
        connectivity: graph,
        history: createHistoryState<Cell>(100),
        selection: [],
        mode: 'select',
        armedVerb: null,
        cellStack: [],
        placingComponentId: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
        highlightedNetId: null,
        isDirty: false,
      });
      saveProjectToStorage(parsed.project);
      showToast(
        parsed.migratedFromVersion
          ? `Opened "${parsed.project.name}" (migrated from v${parsed.migratedFromVersion})`
          : `Opened "${parsed.project.name}"`,
      );
      return { ok: true };
    },

    loadExampleById: (exampleId) => {
      const entry = EXAMPLE_CIRCUITS.find((e) => e.id === exampleId);
      if (!entry) return;
      const proj = entry.create();
      syncCustomSymbols(proj.customSymbols ?? []);
      const cell = getActiveCellFromProject(proj);
      const graph = computeConnectivity(cell, getComponentDefinition);
      set({
        project: proj,
        connectivity: graph,
        history: createHistoryState<Cell>(100),
        selection: [],
        mode: 'select',
        armedVerb: null,
        cellStack: [],
        placingComponentId: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
        highlightedNetId: null,
        isDirty: false,
      });
      saveProjectToStorage(proj);
      showToast(`Loaded example: ${entry.name}`);
    },

    saveProjectNow: () => {
      const state = get();
      const ok = saveProjectToStorage(state.project);
      const now = new Date().toISOString();
      set({ isDirty: false, lastSavedAt: now });
      showToast(ok ? `Saved "${state.project.name}"` : 'Unable to access browser storage');
    },

    exportProjectAsJson: () => {
      const state = get();
      const json = serializeProject(state.project);
      const safeName = state.project.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      downloadTextFile(
        `${safeName || 'schematic'}.analog.json`,
        json,
        'application/json;charset=utf-8',
      );
      saveProjectToStorage(state.project);
      set({ isDirty: false, lastSavedAt: new Date().toISOString() });
      showToast(`Exported ${safeName || 'schematic'}.analog.json`);
    },

    setProjectName: (name) => {
      const state = get();
      const nextProject = { ...state.project, name, updatedAt: new Date().toISOString() };
      set({ project: nextProject, isDirty: true });
      scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
    },

    // =========================================================================
    // HIERARCHICAL SUBCIRCUIT CELL NAVIGATION
    // =========================================================================
    descendIntoInstance: (instanceId) => {
      const state = get();
      const cell = state.getActiveCell();
      const targetId =
        instanceId ??
        state.selection.find((s) => s.kind === 'instance')?.id;
      if (!targetId) {
        showToast('Select a hierarchical block (e.g. BLSA, T-Gate, Latch) to open its internal circuit');
        return;
      }
      const inst = cell.instances.find((i) => i.id === targetId);
      const def = inst ? getComponentDefinition(inst.componentId) : undefined;
      if (!inst || !def) return;

      if (!inst.subcircuitCellId && !def.subcircuitTemplateId) {
        showToast(`${inst.name}: no internal schematic is defined for this symbol`);
        return;
      }

      let nextProject = state.project;
      let childCellId = inst.subcircuitCellId;

      if (!childCellId || !nextProject.cells.some((c) => c.id === childCellId)) {
        const createdCell = def.subcircuitTemplateId
          ? createSubcircuitCellFromTemplate(def.subcircuitTemplateId, inst.name)
          : null;
        if (!createdCell) {
          showToast(`${inst.name}: no internal schematic is defined for this symbol`);
          return;
        }
        childCellId = createdCell.id;
        const updatedParent: Cell = {
          ...cell,
          instances: cell.instances.map((i) =>
            i.id === inst.id ? { ...i, subcircuitCellId: childCellId } : i,
          ),
        };
        nextProject = {
          ...nextProject,
          activeCellId: childCellId,
          cells: [
            ...nextProject.cells.map((c) => (c.id === updatedParent.id ? updatedParent : c)),
            createdCell,
          ],
        };
      } else {
        nextProject = {
          ...nextProject,
          activeCellId: childCellId,
        };
      }

      const targetCell = getActiveCellFromProject(nextProject);
      const graph = computeConnectivity(targetCell, getComponentDefinition);
      set({
        project: nextProject,
        connectivity: graph,
        history: createHistoryState<Cell>(100),
        cellStack: [...state.cellStack, cell.id],
        selection: [],
        mode: 'select',
        armedVerb: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
        isDirty: true,
      });
      scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
      showToast(`Opened subcircuit: ${targetCell.name} (Shift+E to return)`);
    },

    returnToParentCell: () => {
      const state = get();
      if (state.cellStack.length === 0) return;
      const parentId = state.cellStack[state.cellStack.length - 1];
      const nextStack = state.cellStack.slice(0, -1);
      const nextProject = { ...state.project, activeCellId: parentId };
      const parentCell = getActiveCellFromProject(nextProject);
      const graph = computeConnectivity(parentCell, getComponentDefinition);
      set({
        project: nextProject,
        connectivity: graph,
        history: createHistoryState<Cell>(100),
        cellStack: nextStack,
        selection: [],
        mode: 'select',
        armedVerb: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      });
      showToast(`Returned to ${parentCell.name}`);
    },

    switchToCell: (cellId) => {
      const state = get();
      if (!state.project.cells.some((c) => c.id === cellId)) return;
      const idx = state.cellStack.indexOf(cellId);
      const nextStack = idx >= 0 ? state.cellStack.slice(0, idx) : [];
      const nextProject = { ...state.project, activeCellId: cellId };
      const targetCell = getActiveCellFromProject(nextProject);
      const graph = computeConnectivity(targetCell, getComponentDefinition);
      set({
        project: nextProject,
        connectivity: graph,
        history: createHistoryState<Cell>(100),
        cellStack: nextStack,
        selection: [],
        mode: 'select',
        armedVerb: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      });
    },

    // =========================================================================
    // CUSTOM SYMBOLS, FAVORITES & RECENTLY USED
    // =========================================================================
    addCustomSymbol: (spec) => {
      const state = get();
      const existing = state.project.customSymbols ?? [];
      const nextCustom = [...existing.filter((s) => s.id !== spec.id), spec];
      syncCustomSymbols(nextCustom);
      const nextProject: Project = {
        ...state.project,
        customSymbols: nextCustom,
        updatedAt: new Date().toISOString(),
      };
      set({ project: nextProject, isDirty: true, customSymbolModalOpen: false });
      scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
      showToast(`Added custom symbol "${spec.displayName}"`);
    },

    deleteCustomSymbol: (id) => {
      const state = get();
      const nextCustom = (state.project.customSymbols ?? []).filter((s) => s.id !== id);
      syncCustomSymbols(nextCustom);
      const nextProject: Project = {
        ...state.project,
        customSymbols: nextCustom,
        updatedAt: new Date().toISOString(),
      };
      set({ project: nextProject, isDirty: true });
      scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
    },

    toggleFavoriteComponent: (componentId) => {
      const curr = get().favoriteComponentIds;
      const next = curr.includes(componentId)
        ? curr.filter((id) => id !== componentId)
        : [componentId, ...curr];
      saveStringArray(FAVORITES_KEY, next);
      set({ favoriteComponentIds: next });
    },

    recordRecentComponent: (componentId) => {
      const curr = get().recentComponentIds;
      const next = [componentId, ...curr.filter((id) => id !== componentId)].slice(0, 8);
      saveStringArray(RECENTS_KEY, next);
      set({ recentComponentIds: next });
    },

    // =========================================================================
    // VIEWPORT, PAGE, THEMES & DISPLAY MODES
    // =========================================================================
    setViewport: (vp) => {
      const cell = get().getActiveCell();
      const clamped: ViewportState = {
        panX: vp.panX,
        panY: vp.panY,
        zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, vp.zoom)),
      };
      const nextProject = replaceActiveCell(get().project, { ...cell, viewport: clamped });
      set({ project: nextProject });
    },

    zoomBy: (factor, canvasWidth, canvasHeight) => {
      const cell = get().getActiveCell();
      const vp = cell.viewport;
      const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, vp.zoom * factor));
      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      const worldCenterX = vp.panX + cx / vp.zoom;
      const worldCenterY = vp.panY + cy / vp.zoom;
      get().setViewport({
        zoom: newZoom,
        panX: worldCenterX - cx / newZoom,
        panY: worldCenterY - cy / newZoom,
      });
    },

    fitToScreen: (canvasWidth, canvasHeight) => {
      const cell = get().getActiveCell();
      const bounds =
        cell.instances.length === 0 && cell.wires.length === 0 && cell.page.preset !== 'free'
          ? { x: 0, y: 0, width: cell.page.width, height: cell.page.height }
          : computeCellContentBounds(cell);
      const vp = fitViewportToBounds(bounds, canvasWidth, canvasHeight, 64);
      get().setViewport(vp);
    },

    fitToSelection: (canvasWidth, canvasHeight) => {
      const state = get();
      const cell = state.getActiveCell();
      if (state.selection.length === 0) {
        get().fitToScreen(canvasWidth, canvasHeight);
        return;
      }
      const bounds = selectionBounds(cell, state.selection);
      if (!bounds) {
        get().fitToScreen(canvasWidth, canvasHeight);
        return;
      }
      const padded: Rect = {
        x: bounds.x - 40,
        y: bounds.y - 40,
        width: bounds.width + 80,
        height: bounds.height + 80,
      };
      get().setViewport(fitViewportToBounds(padded, canvasWidth, canvasHeight, 64));
    },

    toggleGrid: () => {
      const cell = get().getActiveCell();
      applyCellWithoutHistory({
        ...cell,
        page: { ...cell.page, showGrid: !cell.page.showGrid },
      });
    },

    toggleSnap: () => {
      const cell = get().getActiveCell();
      applyCellWithoutHistory({
        ...cell,
        page: { ...cell.page, snapToGrid: !cell.page.snapToGrid },
      });
    },

    setGridSize: (gridSize) => {
      const cell = get().getActiveCell();
      applyCellWithoutHistory({
        ...cell,
        page: { ...cell.page, gridSize },
      });
    },

    setPageConfig: (preset, orientation, customWidthMm, customHeightMm) => {
      const cell = get().getActiveCell();
      const nextPage = buildPageSettings(
        preset,
        orientation,
        customWidthMm ?? cell.page.physicalWidthMm,
        customHeightMm ?? cell.page.physicalHeightMm,
        cell.page,
      );
      applyCellWithoutHistory({ ...cell, page: nextPage }, { isDirty: true });
      scheduleAutoSave(get().project, (ts) => set({ lastSavedAt: ts }));
      showToast(
        preset === 'free'
          ? 'Canvas: Free Unlimited Sheet'
          : `Page: ${preset} ${orientation === 'landscape' ? 'Landscape' : 'Portrait'} (${Math.round(nextPage.physicalWidthMm)}×${Math.round(nextPage.physicalHeightMm)} mm)`,
      );
    },

    togglePinMarkers: () =>
      updateProjectSettings({ showPinMarkers: !get().project.settings.showPinMarkers }),

    togglePinNames: () => {
      const next = !get().project.settings.showPinNames;
      updateProjectSettings(
        { showPinNames: next },
        next ? 'Pin Names visible' : 'Pin Names hidden',
      );
    },

    toggleWireCrossHops: () =>
      updateProjectSettings({ showWireCrossHops: !get().project.settings.showWireCrossHops }),

    toggleNetNamesOnWires: () =>
      updateProjectSettings({ showNetNamesOnWires: !get().project.settings.showNetNamesOnWires }),

    toggleDeviceSizing: () => {
      const curr = get().project.settings.displayMode;
      const nextMode: MosfetDisplayMode =
        curr === 'minimal' ? 'annotated' : curr === 'annotated' ? 'full' : 'minimal';
      get().setDisplayMode(nextMode);
    },

    setDisplayMode: (displayMode) => {
      const labels: Record<MosfetDisplayMode, string> = {
        minimal: 'Display: Minimal (Razavi Name-Only)',
        annotated: 'Display: Annotated (W/L = ...)',
        full: 'Display: Full Device Properties',
      };
      updateProjectSettings(
        { displayMode, showDeviceSizing: displayMode !== 'minimal' },
        labels[displayMode],
      );
    },

    setWireRoutingMode: (wireRoutingMode) => {
      const labels: Record<WireRoutingMode, string> = {
        orthogonal: 'Wire Mode: Orthogonal (90°)',
        octilinear: 'Wire Mode: 45° Diagonal',
        straight: 'Wire Mode: Straight Line (Free Angle)',
      };
      updateProjectSettings({ wireRoutingMode }, labels[wireRoutingMode]);
    },

    cycleWireRoutingMode: () => {
      const curr = get().project.settings.wireRoutingMode;
      const next: WireRoutingMode =
        curr === 'orthogonal' ? 'octilinear' : curr === 'octilinear' ? 'straight' : 'orthogonal';
      get().setWireRoutingMode(next);
    },

    setColorTheme: (colorTheme) =>
      updateProjectSettings({ colorTheme }, `Theme: ${colorTheme}`),

    setCustomTheme: (patch) =>
      updateProjectSettings({
        colorTheme: 'custom',
        customTheme: { ...get().project.settings.customTheme, ...patch },
      }),

    setCanvasTheme: (canvasTheme) =>
      updateProjectSettings({ canvasTheme }, `Canvas: ${canvasTheme}`),

    setPmosStyle: (pmosStyle) =>
      updateProjectSettings(
        { pmosStyle },
        pmosStyle === 'arrow'
          ? 'MOSFET style: source arrows (analog)'
          : pmosStyle === 'bubble'
            ? 'MOSFET style: bubble PMOS / plain NMOS (digital)'
            : 'MOSFET style: arrow + bubble',
      ),

    togglePublicationMode: () => {
      const next = !get().project.settings.publicationMode;
      updateProjectSettings(
        { publicationMode: next },
        next ? 'Publication Mode ON (Clean figure preview)' : 'Publication Mode OFF',
      );
    },

    togglePublicationMonochrome: () => {
      const next = !get().project.settings.publicationMonochrome;
      updateProjectSettings(
        { publicationMonochrome: next },
        next ? 'Publication Monochrome (B&W)' : 'Publication Color Preserved',
      );
    },

    setCursorWorld: (pt) => set({ cursorWorld: pt }),

    // =========================================================================
    // SELECTION & MODES
    // =========================================================================
    setSelection: (items) => set({ selection: items }),

    toggleSelectionItem: (item) => {
      const curr = get().selection;
      const exists = curr.some((s) => s.kind === item.kind && s.id === item.id);
      set({
        selection: exists
          ? curr.filter((s) => !(s.kind === item.kind && s.id === item.id))
          : [...curr, item],
      });
    },

    clearSelection: () => set({ selection: [] }),

    selectAll: () => {
      const cell = get().getActiveCell();
      const items: SelectionItem[] = [
        ...cell.instances.map((i): SelectionItem => ({ kind: 'instance', id: i.id })),
        ...cell.wires.map((w): SelectionItem => ({ kind: 'wire', id: w.id })),
        ...cell.junctions.map((j): SelectionItem => ({ kind: 'junction', id: j.id })),
        ...cell.labels.map((l): SelectionItem => ({ kind: 'label', id: l.id })),
      ];
      set({ selection: items });
    },

    setMode: (mode) =>
      set({
        mode,
        armedVerb: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      }),

    openQuickInsert: () =>
      set({
        quickInsertOpen: true,
        wireDraft: [],
        moveSession: null,
        copySession: null,
        armedVerb: null,
      }),

    closeQuickInsert: () => set({ quickInsertOpen: false }),
    openShortcutHelp: () => set({ shortcutHelpOpen: true }),
    closeShortcutHelp: () => set({ shortcutHelpOpen: false }),
    openExportModal: () => set({ exportModalOpen: true }),
    closeExportModal: () => set({ exportModalOpen: false }),
    openCustomSymbolModal: () => set({ customSymbolModalOpen: true }),
    closeCustomSymbolModal: () => set({ customSymbolModalOpen: false }),
    openAbout: () => set({ aboutOpen: true }),
    closeAbout: () => set({ aboutOpen: false }),
    openWelcome: () => set({ welcomeOpen: true }),
    closeWelcome: () => {
      markWelcomeSeen();
      set({ welcomeOpen: false });
    },

    startPlaceInstance: (componentId) => {
      get().recordRecentComponent(componentId);
      set({
        mode: 'place-instance',
        armedVerb: null,
        placingComponentId: componentId,
        placingRotation: 0,
        placingMirrorX: false,
        placingMirrorY: false,
        quickInsertOpen: false,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      });
    },

    placeInstanceAt: (worldPoint) => {
      const state = get();
      const compId = state.placingComponentId;
      if (!compId) return null;
      const def = getComponentDefinition(compId);
      if (!def) return null;

      const cell = state.getActiveCell();
      const pos = cell.page.snapToGrid
        ? snapPoint(worldPoint, cell.page.gridSize)
        : { ...worldPoint };
      const name = generateInstanceName(def.referencePrefix, cell.instances);
      const newInst: ComponentInstance = {
        id: createId('inst'),
        name,
        componentId: def.id,
        position: pos,
        rotation: state.placingRotation,
        mirrorX: state.placingMirrorX,
        mirrorY: state.placingMirrorY,
        parameters: { ...def.defaultParameters },
        customParameters: [],
      };

      const nextCell: Cell = {
        ...cell,
        instances: [...cell.instances, newInst],
      };
      commitCellEdit(nextCell, `Place ${name}`, {
        selection: [{ kind: 'instance', id: newInst.id }],
      });
      return newInst;
    },

    startPlaceLabel: (defaultName) =>
      set((s) => ({
        mode: 'place-label',
        armedVerb: null,
        placingComponentId: null,
        placingLabelName: defaultName ?? s.placingLabelName,
        placingRotation: 0,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      })),

    setPlacingLabelName: (name) => set({ placingLabelName: name }),

    placeLabelAt: (worldPoint) => {
      const state = get();
      const cell = state.getActiveCell();
      const pos = cell.page.snapToGrid
        ? snapPoint(worldPoint, cell.page.gridSize)
        : { ...worldPoint };
      const attachedWire = findWireContainingPoint(cell.wires, pos, 2);
      const labelName = state.placingLabelName.trim() || 'V_{DD}';

      const newLabel: NetLabel = {
        id: createId('lbl'),
        name: labelName,
        position: pos,
        rotation: state.placingRotation,
        wireId: attachedWire?.id,
      };
      const nextCell: Cell = {
        ...cell,
        labels: [...cell.labels, newLabel],
      };
      commitCellEdit(nextCell, `Place Label ${labelName}`, {
        selection: [{ kind: 'label', id: newLabel.id }],
      });
      return newLabel;
    },

    startPlaceJunction: () =>
      set({
        mode: 'place-junction',
        armedVerb: null,
        placingComponentId: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      }),

    toggleJunctionAt: (worldPoint) => {
      const state = get();
      const cell = state.getActiveCell();
      const pos = cell.page.snapToGrid
        ? snapPoint(worldPoint, cell.page.gridSize)
        : { ...worldPoint };
      const res = toggleJunctionAtPoint(cell, pos, 10);
      commitCellEdit(
        {
          ...cell,
          wires: res.wires,
          junctions: res.junctions,
        },
        res.action === 'added' ? 'Add Junction' : 'Remove Junction',
      );
      showToast(res.action === 'added' ? 'Junction connected' : 'Junction removed');
    },

    // =========================================================================
    // WIRE ROUTING (Orthogonal, 45°, Straight Line)
    // =========================================================================
    startWireMode: () =>
      set({
        mode: 'wire',
        armedVerb: null,
        placingComponentId: null,
        wireDraft: [],
        moveSession: null,
        copySession: null,
      }),

    addWirePoint: (worldPoint, autoFinish = false) => {
      const state = get();
      const cell = state.getActiveCell();
      const routingMode = state.project.settings.wireRoutingMode;
      const cornerMode: CornerMode = state.project.settings.wireCornerMode;

      if (state.wireDraft.length === 0) {
        set({ wireDraft: [{ ...worldPoint }] });
        return;
      }

      const last = state.wireDraft[state.wireDraft.length - 1];
      const leg = buildRoutedPath(last, worldPoint, routingMode, cornerMode);
      const combined = simplifyOrthogonalPolyline([
        ...state.wireDraft,
        ...leg.slice(1),
      ]);

      if (autoFinish && combined.length >= 2) {
        const res = addWireWithTopology(cell, combined, getComponentDefinition, routingMode);
        if (res) {
          commitCellEdit(
            {
              ...cell,
              wires: res.wires,
              junctions: res.junctions,
            },
            'Draw Wire',
            { wireDraft: [], selection: [{ kind: 'wire', id: res.createdWire.id }] },
          );
        } else {
          set({ wireDraft: [] });
        }
      } else {
        set({ wireDraft: combined });
      }
    },

    finishWireDraft: () => {
      const state = get();
      if (state.wireDraft.length < 2) {
        set({ wireDraft: [] });
        return;
      }
      const cell = state.getActiveCell();
      const res = addWireWithTopology(
        cell,
        state.wireDraft,
        getComponentDefinition,
        state.project.settings.wireRoutingMode,
      );
      if (res) {
        commitCellEdit(
          {
            ...cell,
            wires: res.wires,
            junctions: res.junctions,
          },
          'Draw Wire',
          { wireDraft: [], selection: [{ kind: 'wire', id: res.createdWire.id }] },
        );
      } else {
        set({ wireDraft: [] });
      }
    },

    popWireDraftPoint: () => {
      const draft = get().wireDraft;
      if (draft.length <= 1) {
        set({ wireDraft: [] });
      } else {
        set({ wireDraft: draft.slice(0, -1) });
      }
    },

    flipWireCornerMode: () => {
      const proj = get().project;
      const next: CornerMode =
        proj.settings.wireCornerMode === 'horizontal-first'
          ? 'vertical-first'
          : 'horizontal-first';
      set({
        project: {
          ...proj,
          settings: { ...proj.settings, wireCornerMode: next },
        },
      });
    },

    previewWireSegmentDrag: (wireId, segmentIndex, targetWorld, baseCell) => {
      const gridSize = baseCell.page.snapToGrid ? baseCell.page.gridSize : 1;
      const nextWires = baseCell.wires.map((w) =>
        w.id === wireId ? dragWireSegment(w, segmentIndex, targetWorld, gridSize) : w,
      );
      applyCellWithoutHistory({ ...baseCell, wires: nextWires });
    },

    commitWireSegmentDrag: (wireId, segmentIndex, targetWorld, preDragCell) => {
      const gridSize = preDragCell.page.snapToGrid ? preDragCell.page.gridSize : 1;
      const nextWires = preDragCell.wires.map((w) =>
        w.id === wireId ? dragWireSegment(w, segmentIndex, targetWorld, gridSize) : w,
      );
      commitCellEdit({ ...preDragCell, wires: nextWires }, 'Adjust Wire', {}, preDragCell);
    },

    restoreTransientCell: (baseCell) => {
      applyCellWithoutHistory(baseCell);
    },

    // =========================================================================
    // MOVE & COPY (Virtuoso M / C)
    // =========================================================================
    triggerMoveCommand: () => {
      const state = get();
      const cell = state.getActiveCell();
      if (state.selection.length > 0) {
        const anchor = selectionCentroid(cell, state.selection);
        set({
          mode: 'move',
          armedVerb: null,
          wireDraft: [],
          copySession: null,
          placingComponentId: null,
          moveSession: {
            anchorWorld: anchor,
            items: [...state.selection],
            originCell: cloneSnapshot(cell),
          },
        });
      } else {
        set({
          mode: 'move',
          armedVerb: 'move',
          wireDraft: [],
          copySession: null,
          moveSession: null,
          placingComponentId: null,
        });
      }
    },

    startMoveSessionWith: (items, anchorWorld) => {
      const cell = get().getActiveCell();
      set({
        mode: 'move',
        armedVerb: null,
        selection: items,
        moveSession: { anchorWorld, items, originCell: cloneSnapshot(cell) },
      });
    },

    previewMoveDelta: (items, dx, dy, baseCell) => {
      const moved = computeMoveOnCell(baseCell, items, dx, dy);
      applyCellWithoutHistory(moved);
    },

    commitMoveDelta: (items, dx, dy, baseCellOverride) => {
      const state = get();
      const baseCell = baseCellOverride ?? state.getActiveCell();
      if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
        set({ mode: 'select', moveSession: null, armedVerb: null });
        return;
      }
      const nextCell = computeMoveOnCell(baseCell, items, dx, dy);
      commitCellEdit(
        nextCell,
        items.length === 1 ? 'Move Object' : `Move ${items.length} Objects`,
        { mode: 'select', moveSession: null, armedVerb: null },
        baseCell,
      );
    },

    triggerCopyCommand: () => {
      const state = get();
      const cell = state.getActiveCell();
      if (state.selection.length > 0) {
        const anchor = selectionCentroid(cell, state.selection);
        const session = buildCopySession(cell, state.selection, anchor);
        set({
          mode: 'copy',
          armedVerb: null,
          wireDraft: [],
          moveSession: null,
          placingComponentId: null,
          copySession: session,
        });
      } else {
        set({
          mode: 'copy',
          armedVerb: 'copy',
          wireDraft: [],
          moveSession: null,
          copySession: null,
          placingComponentId: null,
        });
      }
    },

    startCopySessionWith: (items, anchorWorld) => {
      const cell = get().getActiveCell();
      const session = buildCopySession(cell, items, anchorWorld);
      set({
        mode: 'copy',
        armedVerb: null,
        selection: items,
        copySession: session,
      });
    },

    stampCopyAt: (worldPoint) => {
      const state = get();
      const session = state.copySession;
      if (!session) return;
      const cell = state.getActiveCell();
      const target = cell.page.snapToGrid
        ? snapPoint(worldPoint, cell.page.gridSize)
        : { ...worldPoint };
      const dx = target.x - session.anchorWorld.x;
      const dy = target.y - session.anchorWorld.y;

      const idMap = new Map<string, string>();
      const workingInstances = [...cell.instances];
      const addedInstances: ComponentInstance[] = [];

      for (const src of session.instances) {
        const def = getComponentDefinition(src.componentId);
        const newId = createId('inst');
        idMap.set(src.id, newId);
        const newName = generateCopiedInstanceName(
          src.name,
          def?.referencePrefix ?? 'X',
          workingInstances,
        );
        let rot = src.rotation;
        for (let r = 0; r < session.rotationSteps; r++) {
          rot = rotateClockwise(
            rot,
            src.mirrorX !== session.mirrorX,
            src.mirrorY !== session.mirrorY,
          );
        }
        const copied: ComponentInstance = {
          ...cloneSnapshot(src),
          id: newId,
          name: newName,
          position: { x: src.position.x + dx, y: src.position.y + dy },
          rotation: rot,
          mirrorX: src.mirrorX !== session.mirrorX,
          mirrorY: src.mirrorY !== session.mirrorY,
        };
        workingInstances.push(copied);
        addedInstances.push(copied);
      }

      const juncIdMap = new Map<string, string>();
      const addedJunctions: Junction[] = session.junctions.map((j) => {
        const newId = createId('junc');
        juncIdMap.set(j.id, newId);
        return {
          ...j,
          id: newId,
          position: { x: j.position.x + dx, y: j.position.y + dy },
        };
      });

      const addedWires: Wire[] = session.wires.map((w) => ({
        id: createId('wire'),
        points: w.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
        routingMode: w.routingMode,
        color: w.color,
        startPin:
          w.startPin && idMap.has(w.startPin.instanceId)
            ? { instanceId: idMap.get(w.startPin.instanceId)!, pinName: w.startPin.pinName }
            : undefined,
        endPin:
          w.endPin && idMap.has(w.endPin.instanceId)
            ? { instanceId: idMap.get(w.endPin.instanceId)!, pinName: w.endPin.pinName }
            : undefined,
        startJunctionId:
          w.startJunctionId && juncIdMap.has(w.startJunctionId)
            ? juncIdMap.get(w.startJunctionId)
            : undefined,
        endJunctionId:
          w.endJunctionId && juncIdMap.has(w.endJunctionId)
            ? juncIdMap.get(w.endJunctionId)
            : undefined,
      }));

      const addedLabels: NetLabel[] = session.labels.map((l) => ({
        ...l,
        id: createId('lbl'),
        position: { x: l.position.x + dx, y: l.position.y + dy },
        wireId: undefined,
      }));

      const newSelection: SelectionItem[] = [
        ...addedInstances.map((i): SelectionItem => ({ kind: 'instance', id: i.id })),
        ...addedWires.map((w): SelectionItem => ({ kind: 'wire', id: w.id })),
        ...addedJunctions.map((j): SelectionItem => ({ kind: 'junction', id: j.id })),
        ...addedLabels.map((l): SelectionItem => ({ kind: 'label', id: l.id })),
      ];

      commitCellEdit(
        {
          ...cell,
          instances: workingInstances,
          wires: [...cell.wires, ...addedWires],
          junctions: [...cell.junctions, ...addedJunctions],
          labels: [...cell.labels, ...addedLabels],
        },
        `Copy ${addedInstances.length || newSelection.length} Object(s)`,
        { selection: newSelection },
      );
    },

    // =========================================================================
    // TRANSFORMS, ALIGNMENT & DELETION
    // =========================================================================
    triggerRotateCommand: () => {
      const state = get();
      if (state.mode === 'place-instance' || state.mode === 'place-label') {
        set({
          placingRotation: rotateClockwise(
            state.placingRotation,
            state.placingMirrorX,
            state.placingMirrorY,
          ),
        });
        return;
      }
      if (state.mode === 'copy' && state.copySession) {
        set({
          copySession: {
            ...state.copySession,
            rotationSteps: (state.copySession.rotationSteps + 1) % 4,
          },
        });
        return;
      }

      const instIds = new Set(
        state.selection.filter((s) => s.kind === 'instance').map((s) => s.id),
      );
      const labelIds = new Set(
        state.selection.filter((s) => s.kind === 'label').map((s) => s.id),
      );

      if (instIds.size === 0 && labelIds.size === 0) {
        set({ mode: 'select', armedVerb: 'rotate' });
        showToast('Rotate mode: click a component to rotate 90° (Esc to exit)');
        return;
      }

      const cell = state.getActiveCell();
      const nextInstances = cell.instances.map((inst) =>
        instIds.has(inst.id)
          ? {
              ...inst,
              rotation: rotateClockwise(inst.rotation, inst.mirrorX, inst.mirrorY),
            }
          : inst,
      );
      const nextLabels = cell.labels.map((lbl) =>
        labelIds.has(lbl.id)
          ? { ...lbl, rotation: rotateClockwise(lbl.rotation, false, false) }
          : lbl,
      );

      const wireRes = updateWiresForTransformedInstances(
        cell.instances,
        nextInstances,
        cell.wires,
        cell.junctions,
        getComponentDefinition,
      );

      commitCellEdit(
        {
          ...cell,
          instances: nextInstances,
          wires: wireRes.wires,
          junctions: wireRes.junctions,
          labels: nextLabels,
        },
        'Rotate 90°',
      );
    },

    rotateItemDirectly: (item) => {
      const cell = get().getActiveCell();
      if (item.kind === 'instance') {
        const nextInstances = cell.instances.map((inst) =>
          inst.id === item.id
            ? {
                ...inst,
                rotation: rotateClockwise(inst.rotation, inst.mirrorX, inst.mirrorY),
              }
            : inst,
        );
        const wireRes = updateWiresForTransformedInstances(
          cell.instances,
          nextInstances,
          cell.wires,
          cell.junctions,
          getComponentDefinition,
        );
        commitCellEdit(
          { ...cell, instances: nextInstances, wires: wireRes.wires, junctions: wireRes.junctions },
          'Rotate 90°',
          { selection: [item] },
        );
      } else if (item.kind === 'label') {
        const nextLabels = cell.labels.map((lbl) =>
          lbl.id === item.id
            ? { ...lbl, rotation: rotateClockwise(lbl.rotation, false, false) }
            : lbl,
        );
        commitCellEdit({ ...cell, labels: nextLabels }, 'Rotate Label', { selection: [item] });
      }
    },

    mirrorSelection: (axis) => {
      const state = get();
      if (state.mode === 'place-instance') {
        set(
          axis === 'x'
            ? { placingMirrorX: !state.placingMirrorX }
            : { placingMirrorY: !state.placingMirrorY },
        );
        return;
      }
      if (state.mode === 'copy' && state.copySession) {
        set({
          copySession: {
            ...state.copySession,
            mirrorX: axis === 'x' ? !state.copySession.mirrorX : state.copySession.mirrorX,
            mirrorY: axis === 'y' ? !state.copySession.mirrorY : state.copySession.mirrorY,
          },
        });
        return;
      }

      const instIds = new Set(
        state.selection.filter((s) => s.kind === 'instance').map((s) => s.id),
      );
      if (instIds.size === 0) return;

      const cell = state.getActiveCell();
      const nextInstances = cell.instances.map((inst) =>
        instIds.has(inst.id)
          ? {
              ...inst,
              mirrorX: axis === 'x' ? !inst.mirrorX : inst.mirrorX,
              mirrorY: axis === 'y' ? !inst.mirrorY : inst.mirrorY,
            }
          : inst,
      );
      const wireRes = updateWiresForTransformedInstances(
        cell.instances,
        nextInstances,
        cell.wires,
        cell.junctions,
        getComponentDefinition,
      );

      commitCellEdit(
        { ...cell, instances: nextInstances, wires: wireRes.wires, junctions: wireRes.junctions },
        axis === 'x' ? 'Flip Horizontal' : 'Flip Vertical',
      );
    },

    alignSelection: (align) => {
      const state = get();
      const cell = state.getActiveCell();
      const instIds = state.selection
        .filter((s) => s.kind === 'instance')
        .map((s) => s.id);
      if (instIds.length < 2) return;

      const selectedInsts = cell.instances.filter((i) => instIds.includes(i.id));
      const grid = cell.page.gridSize;
      const newPosById = new Map<string, Point>();

      if (align === 'left') {
        const minX = Math.min(...selectedInsts.map((i) => i.position.x));
        selectedInsts.forEach((i) => newPosById.set(i.id, { x: minX, y: i.position.y }));
      } else if (align === 'right') {
        const maxX = Math.max(...selectedInsts.map((i) => i.position.x));
        selectedInsts.forEach((i) => newPosById.set(i.id, { x: maxX, y: i.position.y }));
      } else if (align === 'center-x') {
        const avgX = selectedInsts.reduce((s, i) => s + i.position.x, 0) / selectedInsts.length;
        const snappedX = snapPoint({ x: avgX, y: 0 }, grid).x;
        selectedInsts.forEach((i) => newPosById.set(i.id, { x: snappedX, y: i.position.y }));
      } else if (align === 'top') {
        const minY = Math.min(...selectedInsts.map((i) => i.position.y));
        selectedInsts.forEach((i) => newPosById.set(i.id, { x: i.position.x, y: minY }));
      } else if (align === 'bottom') {
        const maxY = Math.max(...selectedInsts.map((i) => i.position.y));
        selectedInsts.forEach((i) => newPosById.set(i.id, { x: i.position.x, y: maxY }));
      } else if (align === 'center-y') {
        const avgY = selectedInsts.reduce((s, i) => s + i.position.y, 0) / selectedInsts.length;
        const snappedY = snapPoint({ x: 0, y: avgY }, grid).y;
        selectedInsts.forEach((i) => newPosById.set(i.id, { x: i.position.x, y: snappedY }));
      } else if (align === 'distribute-h' && selectedInsts.length >= 3) {
        const sorted = [...selectedInsts].sort((a, b) => a.position.x - b.position.x);
        const startX = sorted[0].position.x;
        const endX = sorted[sorted.length - 1].position.x;
        const step = (endX - startX) / (sorted.length - 1);
        sorted.forEach((inst, idx) => {
          const x = snapPoint({ x: startX + idx * step, y: 0 }, grid).x;
          newPosById.set(inst.id, { x, y: inst.position.y });
        });
      } else if (align === 'distribute-v' && selectedInsts.length >= 3) {
        const sorted = [...selectedInsts].sort((a, b) => a.position.y - b.position.y);
        const startY = sorted[0].position.y;
        const endY = sorted[sorted.length - 1].position.y;
        const step = (endY - startY) / (sorted.length - 1);
        sorted.forEach((inst, idx) => {
          const y = snapPoint({ x: 0, y: startY + idx * step }, grid).y;
          newPosById.set(inst.id, { x: inst.position.x, y });
        });
      } else {
        return;
      }

      const nextInstances = cell.instances.map((inst) =>
        newPosById.has(inst.id) ? { ...inst, position: newPosById.get(inst.id)! } : inst,
      );
      const wireRes = updateWiresForTransformedInstances(
        cell.instances,
        nextInstances,
        cell.wires,
        cell.junctions,
        getComponentDefinition,
      );

      commitCellEdit(
        { ...cell, instances: nextInstances, wires: wireRes.wires, junctions: wireRes.junctions },
        `Align (${align})`,
      );
    },

    deleteSelection: () => {
      const state = get();
      if (state.mode === 'wire' && state.wireDraft.length > 0) {
        state.popWireDraftPoint();
        return;
      }
      if (state.selection.length === 0) return;

      const cell = state.getActiveCell();
      const instIds = new Set(state.selection.filter((s) => s.kind === 'instance').map((s) => s.id));
      const wireIds = new Set(state.selection.filter((s) => s.kind === 'wire').map((s) => s.id));
      const juncIds = new Set(state.selection.filter((s) => s.kind === 'junction').map((s) => s.id));
      const labelIds = new Set(state.selection.filter((s) => s.kind === 'label').map((s) => s.id));

      const nextInstances = cell.instances.filter((i) => !instIds.has(i.id));
      const nextJunctions = cell.junctions.filter((j) => !juncIds.has(j.id));
      const nextWires = cell.wires
        .filter((w) => !wireIds.has(w.id))
        .map((w) => ({
          ...w,
          startPin: w.startPin && instIds.has(w.startPin.instanceId) ? undefined : w.startPin,
          endPin: w.endPin && instIds.has(w.endPin.instanceId) ? undefined : w.endPin,
          startJunctionId:
            w.startJunctionId && juncIds.has(w.startJunctionId) ? undefined : w.startJunctionId,
          endJunctionId:
            w.endJunctionId && juncIds.has(w.endJunctionId) ? undefined : w.endJunctionId,
        }));
      const nextLabels = cell.labels
        .filter((l) => !labelIds.has(l.id))
        .map((l) => (l.wireId && wireIds.has(l.wireId) ? { ...l, wireId: undefined } : l));

      commitCellEdit(
        {
          ...cell,
          instances: nextInstances,
          wires: nextWires,
          junctions: nextJunctions,
          labels: nextLabels,
        },
        `Delete ${state.selection.length} Object(s)`,
        { selection: [] },
      );
    },

    deleteItemDirectly: (item) => {
      set({ selection: [item] });
      get().deleteSelection();
    },

    // =========================================================================
    // PROPERTIES & STYLING
    // =========================================================================
    openPropertiesPanel: () =>
      set((s) => ({
        rightPanelOpen: true,
        rightPanelTab: 'properties',
        propertiesFocusNonce: s.propertiesFocusNonce + 1,
      })),

    setRightPanelOpen: (open) => set({ rightPanelOpen: open }),
    setRightPanelTab: (tab) => set({ rightPanelTab: tab }),
    setHighlightedNetId: (netId) => set({ highlightedNetId: netId }),

    updateInstanceProperties: (instanceId, patch) => {
      const cell = get().getActiveCell();
      const target = cell.instances.find((i) => i.id === instanceId);
      if (!target) return;

      const updated: ComponentInstance = {
        ...target,
        name: patch.name !== undefined ? patch.name : target.name,
        position: patch.position !== undefined ? { ...patch.position } : target.position,
        rotation: patch.rotation !== undefined ? patch.rotation : target.rotation,
        mirrorX: patch.mirrorX !== undefined ? patch.mirrorX : target.mirrorX,
        mirrorY: patch.mirrorY !== undefined ? patch.mirrorY : target.mirrorY,
        parameters: patch.parameters !== undefined ? { ...patch.parameters } : target.parameters,
        customParameters:
          patch.customParameters !== undefined
            ? patch.customParameters.map((cp) => ({ ...cp }))
            : target.customParameters,
        showParameters:
          'showParameters' in patch ? patch.showParameters : target.showParameters,
        displayMode: 'displayMode' in patch ? patch.displayMode : target.displayMode,
        symbolStyle: 'symbolStyle' in patch ? patch.symbolStyle : target.symbolStyle,
        color: 'color' in patch ? patch.color : target.color,
        labelColor: 'labelColor' in patch ? patch.labelColor : target.labelColor,
        pinLabelColor: 'pinLabelColor' in patch ? patch.pinLabelColor : target.pinLabelColor,
        labelFontSize: 'labelFontSize' in patch ? patch.labelFontSize : target.labelFontSize,
        textAlign: 'textAlign' in patch ? patch.textAlign : target.textAlign,
        labelOffset: 'labelOffset' in patch ? patch.labelOffset : target.labelOffset,
      };

      const nextInstances = cell.instances.map((i) => (i.id === instanceId ? updated : i));
      const wireRes = updateWiresForTransformedInstances(
        cell.instances,
        nextInstances,
        cell.wires,
        cell.junctions,
        getComponentDefinition,
      );

      commitCellEdit(
        {
          ...cell,
          instances: nextInstances,
          wires: wireRes.wires,
          junctions: wireRes.junctions,
        },
        `Edit ${updated.name}`,
        {},
        undefined,
        `inst:${instanceId}:${Object.keys(patch).sort().join(',')}:${
          patch.parameters ? Object.keys(patch.parameters).sort().join(',') : ''
        }`,
      );
    },

    updateLabelProperties: (labelId, patch) => {
      const cell = get().getActiveCell();
      const nextLabels = cell.labels.map((l) =>
        l.id === labelId
          ? {
              ...l,
              name: patch.name !== undefined ? patch.name : l.name,
              position: patch.position !== undefined ? { ...patch.position } : l.position,
              rotation: patch.rotation !== undefined ? patch.rotation : l.rotation,
              color: 'color' in patch ? patch.color : l.color,
              fontSize: 'fontSize' in patch ? patch.fontSize : l.fontSize,
              textAlign: 'textAlign' in patch ? patch.textAlign : l.textAlign,
              labelOffset: 'labelOffset' in patch ? patch.labelOffset : l.labelOffset,
            }
          : l,
      );
      commitCellEdit(
        { ...cell, labels: nextLabels },
        'Edit Net Label',
        {},
        undefined,
        `label:${labelId}:${Object.keys(patch).sort().join(',')}`,
      );
    },

    updateWireProperties: (wireId, patch) => {
      const cell = get().getActiveCell();
      const nextWires = cell.wires.map((w) =>
        w.id === wireId
          ? { ...w, color: 'color' in patch ? patch.color : w.color }
          : w,
      );
      commitCellEdit({ ...cell, wires: nextWires }, 'Style Wire', {}, undefined, `wire:${wireId}:color`);
    },

    setSelectionColor: (color) => {
      const state = get();
      if (state.selection.length === 0) return;
      const cell = state.getActiveCell();
      const instIds = new Set(
        state.selection.filter((s) => s.kind === 'instance').map((s) => s.id),
      );
      const wireIds = new Set(
        state.selection.filter((s) => s.kind === 'wire').map((s) => s.id),
      );
      const labelIds = new Set(
        state.selection.filter((s) => s.kind === 'label').map((s) => s.id),
      );

      const normalized = color && color !== '#111827' ? color : undefined;
      const nextInstances = cell.instances.map((inst) =>
        instIds.has(inst.id) ? { ...inst, color: normalized } : inst,
      );
      const nextWires = cell.wires.map((w) =>
        wireIds.has(w.id) ? { ...w, color: normalized } : w,
      );
      const nextLabels = cell.labels.map((l) =>
        labelIds.has(l.id) ? { ...l, color: normalized } : l,
      );

      commitCellEdit(
        {
          ...cell,
          instances: nextInstances,
          wires: nextWires,
          labels: nextLabels,
        },
        'Change Color',
      );
    },

    setSelectionSymbolStyle: (style) => {
      const state = get();
      const instIds = new Set(
        state.selection.filter((s) => s.kind === 'instance').map((s) => s.id),
      );
      if (instIds.size === 0) return;
      const cell = state.getActiveCell();
      let changed = false;
      const nextInstances = cell.instances.map((inst) => {
        if (!instIds.has(inst.id)) return inst;
        const def = getComponentDefinition(inst.componentId);
        if (!hasMosStyleVariants(def)) return inst;
        if (inst.symbolStyle === style) return inst;
        changed = true;
        return { ...inst, symbolStyle: style };
      });
      if (!changed) return;
      commitCellEdit({ ...cell, instances: nextInstances }, 'Change MOSFET Style');
    },

    // =========================================================================
    // HISTORY & BULLETPROOF ESC CANCELLATION
    // =========================================================================
    undo: () => {
      const state = get();
      const currCell = state.getActiveCell();
      const res = undoHistory(state.history, currCell);
      if (!res) return;
      const graph = computeConnectivity(res.snapshot, getComponentDefinition);
      const restoredCell: Cell = { ...res.snapshot, nets: graph.nets };
      const nextProject = replaceActiveCell(state.project, restoredCell);
      set({
        project: nextProject,
        connectivity: graph,
        history: res.history,
        selection: [],
        wireDraft: [],
        moveSession: null,
        copySession: null,
        isDirty: true,
      });
      scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
      showToast(`Undo: ${res.label}`);
    },

    redo: () => {
      const state = get();
      const currCell = state.getActiveCell();
      const res = redoHistory(state.history, currCell);
      if (!res) return;
      const graph = computeConnectivity(res.snapshot, getComponentDefinition);
      const restoredCell: Cell = { ...res.snapshot, nets: graph.nets };
      const nextProject = replaceActiveCell(state.project, restoredCell);
      set({
        project: nextProject,
        connectivity: graph,
        history: res.history,
        selection: [],
        wireDraft: [],
        moveSession: null,
        copySession: null,
        isDirty: true,
      });
      scheduleAutoSave(nextProject, (ts) => set({ lastSavedAt: ts }));
      showToast(`Redo: ${res.label}`);
    },

    cancelCurrentCommand: () => {
      const state = get();
      // Always bump cancelNonce so canvas immediately aborts any in-flight drag/marquee/segment-drag!
      const nextCancelNonce = state.cancelNonce + 1;

      if (state.quickInsertOpen) {
        set({ quickInsertOpen: false, cancelNonce: nextCancelNonce });
        return;
      }
      if (state.shortcutHelpOpen) {
        set({ shortcutHelpOpen: false, cancelNonce: nextCancelNonce });
        return;
      }
      if (state.exportModalOpen) {
        set({ exportModalOpen: false, cancelNonce: nextCancelNonce });
        return;
      }
      if (state.customSymbolModalOpen) {
        set({ customSymbolModalOpen: false, cancelNonce: nextCancelNonce });
        return;
      }
      if (state.aboutOpen) {
        set({ aboutOpen: false, cancelNonce: nextCancelNonce });
        return;
      }
      if (state.welcomeOpen) {
        markWelcomeSeen();
        set({ welcomeOpen: false, cancelNonce: nextCancelNonce });
        return;
      }
      if (state.wireDraft.length > 0) {
        set({
          wireDraft: [],
          mode: 'select',
          armedVerb: null,
          cancelNonce: nextCancelNonce,
        });
        return;
      }
      if (state.moveSession) {
        applyCellWithoutHistory(state.moveSession.originCell, {
          mode: 'select',
          armedVerb: null,
          moveSession: null,
          cancelNonce: nextCancelNonce,
        });
        return;
      }
      if (state.mode !== 'select' || state.armedVerb !== null || state.copySession) {
        set({
          mode: 'select',
          armedVerb: null,
          placingComponentId: null,
          wireDraft: [],
          moveSession: null,
          copySession: null,
          cancelNonce: nextCancelNonce,
        });
        return;
      }
      if (state.selection.length > 0 || state.highlightedNetId) {
        set({ selection: [], highlightedNetId: null, cancelNonce: nextCancelNonce });
      } else {
        set({ cancelNonce: nextCancelNonce });
      }
    },

    showToast,
    clearToast: () => set({ toastMessage: null }),
  };
});
