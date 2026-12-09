/**
 * Analog Schematic Studio — Core Circuit Data Model (Schema v2)
 *
 * Strictly separates electrical circuit structure (instances, pins, wires,
 * junctions, labels, derived nets, hierarchy) from visual styling and export.
 * Fully backward-compatible with Schema v1 project files via serializer migration.
 */

export const PROJECT_FORMAT = 'analog-schematic-studio' as const;
export const CURRENT_SCHEMA_VERSION = 2 as const;
export const DEFAULT_GRID_SIZE = 20;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Rotation = 0 | 90 | 180 | 270;

export type PinDirection = 'north' | 'south' | 'east' | 'west';

export type ComponentCategory =
  | 'transistors'
  | 'passives'
  | 'logic'
  | 'amplifiers'
  | 'comparators'
  | 'building_blocks'
  | 'switches'
  | 'latches'
  | 'dram'
  | 'sources'
  | 'other';

export type DeviceClass =
  | 'mos'
  | 'bjt'
  | 'jfet'
  | 'amplifier'
  | 'comparator'
  | 'building_block'
  | 'latch'
  | 'dram'
  | 'resistor'
  | 'capacitor'
  | 'inductor'
  | 'transformer'
  | 'diode'
  | 'switch'
  | 'vsource'
  | 'isource'
  | 'controlled_source'
  | 'clock'
  | 'gate'
  | 'supply'
  | 'port'
  | 'annotation';

export type MosfetDisplayMode = 'minimal' | 'annotated' | 'full';

export type WireRoutingMode = 'orthogonal' | 'straight' | 'octilinear';

export type ColorThemeId = 'classic-black' | 'scientific-blue' | 'soft-color' | 'custom';

export type CanvasThemeId = 'white-paper' | 'light-grid' | 'dark-canvas';

export type PagePreset = 'free' | 'A4' | 'A3' | 'Letter' | 'custom';

export type PageOrientation = 'landscape' | 'portrait';

export type TextAlign = 'left' | 'center' | 'right';

export interface CustomThemePalette {
  device: string;
  wire: string;
  label: string;
  pinLabel: string;
  annotation: string;
}

export interface PinDefinition {
  name: string;
  /** Local symbol coordinates on grid multiples (e.g. -40, 0) */
  position: Point;
  /** Outward direction pointing away from the symbol body */
  direction: PinDirection;
  /** Optional short label rendered near pin (e.g. D, G, S, B, IN+, IN-, EN) */
  label?: string;
}

/**
 * Optional rendering variant used by symbols that support several drawing conventions.
 * - 'pmos-bubble'   : drawn when MOSFET style is 'bubble' or 'both' (gate inversion circle)
 * - 'pmos-nobubble' : drawn only when MOSFET style is 'arrow' (gate lead extension replacing the bubble)
 * - 'pmos-arrow'    : drawn when MOSFET style is 'arrow' or 'both' (PMOS source polarity arrow)
 * - 'nmos-arrow'    : drawn when MOSFET style is 'arrow' or 'both' (NMOS source polarity arrow; hidden in digital 'bubble' style)
 * Pins never depend on the variant, so connectivity is identical in every style.
 */
export type SymbolStyleVariant = 'pmos-bubble' | 'pmos-nobubble' | 'pmos-arrow' | 'nmos-arrow';

/** PMOS drawing convention: analog source arrow (Razavi), digital gate bubble, or both. */
export type PmosSymbolStyle = 'arrow' | 'bubble' | 'both';

export type SymbolPrimitive = { styleVariant?: SymbolStyleVariant } & (
  | {
      kind: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      strokeWidth?: number;
      dashed?: boolean;
    }
  | {
      kind: 'polyline';
      points: Point[];
      strokeWidth?: number;
      fill?: string;
    }
  | {
      kind: 'polygon';
      points: Point[];
      strokeWidth?: number;
      fill?: string;
    }
  | {
      kind: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      strokeWidth?: number;
      fill?: string;
      rx?: number;
    }
  | {
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      strokeWidth?: number;
      fill?: string;
    }
  | {
      kind: 'path';
      d: string;
      strokeWidth?: number;
      fill?: string;
    }
  | {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      fontSize?: number;
      fontWeight?: 'normal' | 'bold';
      textAnchor?: 'start' | 'middle' | 'end';
      /** Keep upright regardless of component rotation/mirror */
      upright?: boolean;
    }
);

export interface ParameterFieldSchema {
  key: string;
  label: string;
  type: 'string' | 'number' | 'select' | 'boolean';
  options?: string[];
  placeholder?: string;
  defaultValue: string;
}

export interface ComponentDefinition {
  id: string;
  displayName: string;
  shortName: string;
  category: ComponentCategory;
  deviceClass: DeviceClass;
  referencePrefix: string;
  description: string;
  /** Search keywords for fast filtering */
  keywords?: string[];
  /** Canonical SPICE/Spectre terminal ordering (e.g. ['D', 'G', 'S', 'B'] for MOSFET) */
  spicePinOrder: string[];
  /** For 3-terminal MOSFETs without explicit B pin, default implicit bulk net */
  implicitBulkNet?: string;
  /** Whether this component defines a global/named supply net (VDD/VSS/GND) */
  isSupply?: boolean;
  /** Whether this component is a named port (Input/Output/Bidir Port) */
  isPort?: boolean;
  /** Non-electrical symbol (e.g. Text / Math annotation) */
  isAnnotation?: boolean;
  /** Optional built-in hierarchical subcircuit template ID for descending into transistor-level view */
  subcircuitTemplateId?: string;
  /** True if user-created/imported custom symbol */
  isCustom?: boolean;
  /** Local bounding box in schematic units */
  bounds: Rect;
  /** Default label placement relative to symbol origin */
  labelAnchor: Point;
  /** Static pins (or base pins before parameter-driven expansion, e.g. 2/3/4-input gates) */
  pins: PinDefinition[];
  /** Static vector primitives */
  primitives: SymbolPrimitive[];
  /** Configurable parameter schema for the Properties Panel */
  parameterSchema: ParameterFieldSchema[];
  /** Default parameter map applied on instantiation */
  defaultParameters: Record<string, string>;
  /** Dynamic symbol builder for parameterized components (e.g. multi-input logic gates) */
  resolveGeometry?: (params: Record<string, string>) => {
    pins: PinDefinition[];
    primitives: SymbolPrimitive[];
    bounds: Rect;
    labelAnchor: Point;
  };
}

export interface CustomParameter {
  key: string;
  value: string;
}

export interface ComponentInstance {
  id: string;
  /** Reference designator / instance name (supports LaTeX, e.g. M_1, C_{cell}) */
  name: string;
  /** References ComponentDefinition.id */
  componentId: string;
  position: Point;
  rotation: Rotation;
  mirrorX: boolean;
  mirrorY: boolean;
  /** Standard device parameters (model, w, l, m, nf, value, netName, inputs, etc.) */
  parameters: Record<string, string>;
  /** Arbitrary user-defined key/value parameters */
  customParameters: CustomParameter[];
  /** Legacy v1 boolean toggle kept for full backward compatibility */
  showParameters?: boolean;
  /** Per-instance MOSFET/device display override (overrides global displayMode when set) */
  displayMode?: MosfetDisplayMode;
  /** Optional per-instance MOSFET symbol style override (undefined = inherit project pmosStyle) */
  symbolStyle?: PmosSymbolStyle;
  /** Optional custom symbol stroke color */
  color?: string;
  /** Optional independent component label color */
  labelColor?: string;
  /** Optional independent pin label color */
  pinLabelColor?: string;
  /** Optional font size override for component label */
  labelFontSize?: number;
  /** Optional alignment override for text/math annotations */
  textAlign?: TextAlign;
  /** User-adjusted manual offset for component label (preserved by Annotation Layout Engine) */
  labelOffset?: Point;
  /** Linked child Cell ID when descended into an editable hierarchical subcircuit */
  subcircuitCellId?: string;
}

export interface PinRef {
  instanceId: string;
  pinName: string;
}

export interface Wire {
  id: string;
  /** Ordered vertices in schematic world coordinates (length >= 2) */
  points: Point[];
  /** Routing style used to author this wire (defaults to 'orthogonal' for v1 files) */
  routingMode?: WireRoutingMode;
  /** Explicit pin connection at points[0], if attached to a component pin */
  startPin?: PinRef;
  /** Explicit pin connection at points[points.length - 1], if attached to a component pin */
  endPin?: PinRef;
  /** Explicit junction ID at points[0], if attached to a junction */
  startJunctionId?: string;
  /** Explicit junction ID at points[points.length - 1], if attached to a junction */
  endJunctionId?: string;
  /** Optional custom wire color */
  color?: string;
}

export interface Junction {
  id: string;
  position: Point;
  /** True when user explicitly placed a junction at a 4-way crossing or tap */
  explicit: boolean;
}

export interface NetLabel {
  id: string;
  /** Net name (supports LaTeX notation like V_{DD}, V_{BLB}, \overline{EN}) */
  name: string;
  position: Point;
  rotation: Rotation;
  /** Optional explicit wire attachment reference */
  wireId?: string;
  /** Optional custom label color */
  color?: string;
  /** Optional font size override */
  fontSize?: number;
  /** Optional text alignment */
  textAlign?: TextAlign;
  /** User-adjusted manual offset from anchor point */
  labelOffset?: Point;
}

export interface Net {
  id: string;
  name: string;
  isNamed: boolean;
  isGlobal: boolean;
  pinRefs: PinRef[];
  wireIds: string[];
  junctionIds: string[];
  labelIds: string[];
}

export interface ConnectivityDiagnostic {
  severity: 'info' | 'warning' | 'error';
  code: 'FLOATING_PIN' | 'SINGLE_PIN_NET' | 'SHORTED_SUPPLIES' | 'DUPLICATE_INSTANCE_NAME';
  message: string;
  location?: Point;
  entityIds?: string[];
}

export interface ConnectivityGraph {
  nets: Net[];
  /** Lookup key: `${instanceId}:${pinName}` -> netId */
  pinToNet: Record<string, string>;
  /** Lookup wireId -> netId */
  wireToNet: Record<string, string>;
  /** Lookup junctionId -> netId */
  junctionToNet: Record<string, string>;
  /** Lookup labelId -> netId */
  labelToNet: Record<string, string>;
  /** Points where a visual junction dot should be drawn (explicit junctions + 3-way joins) */
  junctionDotPoints: Point[];
  /** Non-connecting wire crossing intersections (for diagnostics / optional display) */
  crossings: Point[];
  /** Electrical diagnostics */
  diagnostics: ConnectivityDiagnostic[];
}

export interface PageSettings {
  width: number;
  height: number;
  gridSize: number;
  showGrid: boolean;
  snapToGrid: boolean;
  /** Drawing sheet preset ('free' | 'A4' | 'A3' | 'Letter' | 'custom') */
  preset: PagePreset;
  /** Page orientation when preset !== 'free' */
  orientation: PageOrientation;
  /** Physical width in millimeters (used for exact PPI PNG/PDF export) */
  physicalWidthMm: number;
  /** Physical height in millimeters */
  physicalHeightMm: number;
}

export interface ViewportState {
  /** World-space origin X at top-left of viewport */
  panX: number;
  /** World-space origin Y at top-left of viewport */
  panY: number;
  /** Scale factor: CSS pixels per world unit (1.0 = 100%) */
  zoom: number;
}

export interface Cell {
  id: string;
  name: string;
  page: PageSettings;
  viewport: ViewportState;
  instances: ComponentInstance[];
  wires: Wire[];
  junctions: Junction[];
  labels: NetLabel[];
  /** Persisted snapshot of resolved electrical nets for interchange & future netlist export */
  nets: Net[];
}

export interface ProjectSettings {
  showPinMarkers: boolean;
  showPinNames: boolean;
  showNetNamesOnWires: boolean;
  showWireCrossHops: boolean;
  /** Legacy boolean kept in sync with displayMode !== 'minimal' for v1 compatibility */
  showDeviceSizing: boolean;
  /** Global MOSFET/device annotation mode: minimal (default) | annotated (W/L=...) | full */
  displayMode: MosfetDisplayMode;
  wireRoutingMode: WireRoutingMode;
  wireCornerMode: 'horizontal-first' | 'vertical-first';
  colorTheme: ColorThemeId;
  customTheme: CustomThemePalette;
  canvasTheme: CanvasThemeId;
  publicationMode: boolean;
  publicationMonochrome: boolean;
  /** PMOS symbol convention (default 'arrow' = analog textbook style). Optional for older files. */
  pmosStyle?: PmosSymbolStyle;
}

export interface CustomSymbolSpec {
  id: string;
  displayName: string;
  shortName: string;
  category: ComponentCategory;
  referencePrefix: string;
  description: string;
  bounds: Rect;
  labelAnchor: Point;
  pins: PinDefinition[];
  primitives: SymbolPrimitive[];
}

export interface Project {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  format: typeof PROJECT_FORMAT;
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  activeCellId: string;
  cells: Cell[];
  settings: ProjectSettings;
  /** Optional user-defined custom symbols stored self-contained in the project */
  customSymbols?: CustomSymbolSpec[];
}

export type SelectionItem =
  | { kind: 'instance'; id: string }
  | { kind: 'wire'; id: string }
  | { kind: 'junction'; id: string }
  | { kind: 'label'; id: string };

export type EditorMode =
  | 'select'
  | 'wire'
  | 'place-instance'
  | 'place-label'
  | 'place-junction'
  | 'move'
  | 'copy';

export type ArmedVerb = 'move' | 'copy' | 'rotate' | 'delete' | null;

export interface ExportConfig {
  format: 'png' | 'svg' | 'pdf';
  ppi: number;
  background: 'white' | 'transparent' | 'custom';
  customBackgroundColor: string;
  area: 'entire' | 'selection' | 'page';
  includeLabels: boolean;
  includeComponentNames: boolean;
  includePinNames: boolean;
  includeAnnotations: boolean;
  includeGrid: boolean;
  publicationMode: boolean;
  monochrome: boolean;
}
