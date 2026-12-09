import {
  ComponentCategory,
  ComponentDefinition,
  CustomSymbolSpec,
  PinDefinition,
  PmosSymbolStyle,
  Point,
  Rect,
  SymbolPrimitive,
} from '../model/types';
import {
  AMPLIFIER_SYMBOLS,
  BUILDING_BLOCK_SYMBOLS,
  COMPARATOR_SYMBOLS,
  DRAM_RESEARCH_SYMBOLS,
  LATCH_AND_SEQUENTIAL_SYMBOLS,
  SWITCH_SYMBOLS,
} from './analogBlocks';

export interface CategoryMeta {
  id: ComponentCategory;
  label: string;
}

export const COMPONENT_CATEGORIES: CategoryMeta[] = [
  { id: 'transistors', label: 'Transistors' },
  { id: 'passives', label: 'Passive & Diodes' },
  { id: 'logic', label: 'Logic Gates' },
  { id: 'amplifiers', label: 'Amplifiers' },
  { id: 'comparators', label: 'Comparators' },
  { id: 'building_blocks', label: 'Analog Blocks' },
  { id: 'switches', label: 'Switches & T-Gates' },
  { id: 'latches', label: 'Latches & Flip-Flops' },
  { id: 'dram', label: 'DRAM Circuits' },
  { id: 'sources', label: 'Sources & Power' },
  { id: 'other', label: 'Ports & Annotations' },
];

const MOSFET_PARAMS_3T = (defaultModel: string, defaultW: string, defaultBulk: string) => [
  { key: 'model', label: 'Model Name', type: 'string' as const, defaultValue: defaultModel, placeholder: defaultModel },
  { key: 'w', label: 'Width (W)', type: 'string' as const, defaultValue: defaultW, placeholder: '1u' },
  { key: 'l', label: 'Length (L)', type: 'string' as const, defaultValue: '0.18u', placeholder: '0.18u' },
  { key: 'm', label: 'Multiplier (M)', type: 'string' as const, defaultValue: '1', placeholder: '1' },
  { key: 'nf', label: 'Fingers (nf)', type: 'string' as const, defaultValue: '1', placeholder: '1' },
  { key: 'implicitBulk', label: 'Implicit Bulk Net', type: 'string' as const, defaultValue: defaultBulk, placeholder: defaultBulk },
];

const MOSFET_PARAMS_4T = (defaultModel: string, defaultW: string) => [
  { key: 'model', label: 'Model Name', type: 'string' as const, defaultValue: defaultModel, placeholder: defaultModel },
  { key: 'w', label: 'Width (W)', type: 'string' as const, defaultValue: defaultW, placeholder: '1u' },
  { key: 'l', label: 'Length (L)', type: 'string' as const, defaultValue: '0.18u', placeholder: '0.18u' },
  { key: 'm', label: 'Multiplier (M)', type: 'string' as const, defaultValue: '1', placeholder: '1' },
  { key: 'nf', label: 'Fingers (nf)', type: 'string' as const, defaultValue: '1', placeholder: '1' },
];

function parseGateInputs(params: Record<string, string>): 2 | 3 | 4 {
  const n = Number(params.inputs);
  if (n === 3) return 3;
  if (n === 4) return 4;
  return 2;
}

function gateInputYs(count: 2 | 3 | 4): number[] {
  if (count === 3) return [-20, 0, 20];
  if (count === 4) return [-40, -20, 20, 40];
  return [-20, 20];
}

const INPUT_NAMES = ['A', 'B', 'C', 'D'];

function buildAndFamilyGeometry(
  inverted: boolean,
  params: Record<string, string>,
): { pins: PinDefinition[]; primitives: SymbolPrimitive[]; bounds: Rect; labelAnchor: Point } {
  const count = parseGateInputs(params);
  const ys = gateInputYs(count);
  const bodyHalfH = count === 4 ? 44 : 26;
  const bodyLeft = -24;
  const arcCenterX = -4;
  const arcRx = 24;
  const noseX = arcCenterX + arcRx;
  const bubbleR = 4.5;

  const pins: PinDefinition[] = ys.map((y, idx) => ({
    name: INPUT_NAMES[idx],
    position: { x: -40, y },
    direction: 'west',
  }));
  pins.push({ name: 'Y', position: { x: 40, y: 0 }, direction: 'east' });

  const primitives: SymbolPrimitive[] = [
    {
      kind: 'path',
      d: `M ${bodyLeft} ${-bodyHalfH} L ${arcCenterX} ${-bodyHalfH} A ${arcRx} ${bodyHalfH} 0 0 1 ${arcCenterX} ${bodyHalfH} L ${bodyLeft} ${bodyHalfH} Z`,
      fill: '#FFFFFF',
    },
    ...ys.map(
      (y): SymbolPrimitive => ({
        kind: 'line',
        x1: -40,
        y1: y,
        x2: bodyLeft,
        y2: y,
      }),
    ),
  ];

  if (inverted) {
    primitives.push(
      { kind: 'circle', cx: noseX + bubbleR, cy: 0, r: bubbleR, fill: '#FFFFFF' },
      { kind: 'line', x1: noseX + bubbleR * 2, y1: 0, x2: 40, y2: 0 },
    );
  } else {
    primitives.push({ kind: 'line', x1: noseX, y1: 0, x2: 40, y2: 0 });
  }

  return {
    pins,
    primitives,
    bounds: { x: -40, y: -bodyHalfH, width: 80, height: bodyHalfH * 2 },
    labelAnchor: { x: 0, y: -bodyHalfH - 8 },
  };
}

function buildOrFamilyGeometry(
  variant: 'or' | 'nor' | 'xor' | 'xnor',
  params: Record<string, string>,
): { pins: PinDefinition[]; primitives: SymbolPrimitive[]; bounds: Rect; labelAnchor: Point } {
  const count = parseGateInputs(params);
  const ys = gateInputYs(count);
  const bodyHalfH = count === 4 ? 44 : 26;
  const isXor = variant === 'xor' || variant === 'xnor';
  const isInverted = variant === 'nor' || variant === 'xnor';
  const backX = isXor ? -22 : -26;
  const backCtrlX = backX + 14;
  const noseX = 20;
  const bubbleR = 4.5;

  const pins: PinDefinition[] = ys.map((y, idx) => ({
    name: INPUT_NAMES[idx],
    position: { x: -40, y },
    direction: 'west',
  }));
  pins.push({ name: 'Y', position: { x: 40, y: 0 }, direction: 'east' });

  const curveXAtY = (x0: number, xc: number, y: number): number => {
    const t = (y + bodyHalfH) / (2 * bodyHalfH);
    const omt = 1 - t;
    return omt * omt * x0 + 2 * omt * t * xc + t * t * x0;
  };

  const leadEndBaseX = isXor ? backX - 6 : backX;
  const leadEndCtrlX = isXor ? backCtrlX - 6 : backCtrlX;

  const primitives: SymbolPrimitive[] = [
    {
      kind: 'path',
      d: `M ${backX} ${-bodyHalfH} Q ${backCtrlX} 0 ${backX} ${bodyHalfH} L -4 ${bodyHalfH} Q 10 ${bodyHalfH} ${noseX} 0 Q 10 ${-bodyHalfH} -4 ${-bodyHalfH} Z`,
      fill: '#FFFFFF',
    },
    ...ys.map(
      (y): SymbolPrimitive => ({
        kind: 'line',
        x1: -40,
        y1: y,
        x2: Number(curveXAtY(leadEndBaseX, leadEndCtrlX, y).toFixed(2)),
        y2: y,
      }),
    ),
  ];

  if (isXor) {
    primitives.push({
      kind: 'path',
      d: `M ${backX - 6} ${-bodyHalfH} Q ${backCtrlX - 6} 0 ${backX - 6} ${bodyHalfH}`,
      fill: 'none',
    });
  }

  if (isInverted) {
    primitives.push(
      { kind: 'circle', cx: noseX + bubbleR, cy: 0, r: bubbleR, fill: '#FFFFFF' },
      { kind: 'line', x1: noseX + bubbleR * 2, y1: 0, x2: 40, y2: 0 },
    );
  } else {
    primitives.push({ kind: 'line', x1: noseX, y1: 0, x2: 40, y2: 0 });
  }

  return {
    pins,
    primitives,
    bounds: { x: -40, y: -bodyHalfH, width: 80, height: bodyHalfH * 2 },
    labelAnchor: { x: 0, y: -bodyHalfH - 8 },
  };
}

const GATE_PARAMS = (defaultModel: string) => [
  { key: 'inputs', label: 'Inputs', type: 'select' as const, options: ['2', '3', '4'], defaultValue: '2' },
  { key: 'model', label: 'Cell / Model', type: 'string' as const, defaultValue: defaultModel },
];

const CORE_BUILTIN_SYMBOLS: ComponentDefinition[] = [
  // =========================================================================
  // 1. TRANSISTORS (12 — MOSFET 3T/4T + Gate-Bubble PMOS, Depletion MOS, BJT, JFET)
  // =========================================================================
  {
    id: 'nmos',
    displayName: 'NMOS (3-Terminal)',
    shortName: 'NMOS',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: '3-terminal N-channel MOSFET (Razavi textbook style, outward source arrow, implicit bulk VSS)',
    keywords: ['mosfet', 'nfet', 'transistor', 'cmos'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    implicitBulkNet: 'VSS',
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'D', position: { x: 20, y: -40 }, direction: 'north', label: 'D' },
      { name: 'S', position: { x: 20, y: 40 }, direction: 'south', label: 'S' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -8, y2: 0 },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 20, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
      {
        kind: 'polygon',
        points: [
          { x: 16, y: 16 },
          { x: 7, y: 12 },
          { x: 7, y: 20 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: MOSFET_PARAMS_3T('NMOS', '1u', 'VSS'),
    defaultParameters: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VSS' },
  },
  {
    id: 'pmos',
    displayName: 'PMOS (3-Terminal)',
    shortName: 'PMOS',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: '3-terminal P-channel MOSFET (source on top; analog source arrow or digital gate bubble per project PMOS style)',
    keywords: ['mosfet', 'pfet', 'transistor', 'cmos'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    implicitBulkNet: 'VDD',
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'S', position: { x: 20, y: -40 }, direction: 'north', label: 'S' },
      { name: 'D', position: { x: 20, y: 40 }, direction: 'south', label: 'D' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -17, y2: 0 },
      { kind: 'line', x1: -17, y1: 0, x2: -8, y2: 0, styleVariant: 'pmos-nobubble' },
      { kind: 'circle', cx: -12.5, cy: 0, r: 4.5, fill: '#FFFFFF', styleVariant: 'pmos-bubble' },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 20, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      {
        kind: 'polygon',
        points: [
          { x: 4, y: -16 },
          { x: 13, y: -20 },
          { x: 13, y: -12 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
        styleVariant: 'pmos-arrow',
      },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
    ],
    parameterSchema: MOSFET_PARAMS_3T('PMOS', '2u', 'VDD'),
    defaultParameters: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VDD' },
  },
  {
    id: 'pmos_bubble',
    displayName: 'PMOS (3-Terminal, Gate Bubble)',
    shortName: 'PMOS ○',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: '3-terminal P-channel MOSFET denoted by a gate inversion circle (bubble) without source arrow',
    keywords: ['pmos', 'pfet', 'bubble', 'circle', 'digital', 'cmos', 'mosfet', 'transistor'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    implicitBulkNet: 'VDD',
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'S', position: { x: 20, y: -40 }, direction: 'north', label: 'S' },
      { name: 'D', position: { x: 20, y: 40 }, direction: 'south', label: 'D' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -17, y2: 0 },
      { kind: 'circle', cx: -12.5, cy: 0, r: 4.5, fill: '#FFFFFF' },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 20, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
    ],
    parameterSchema: MOSFET_PARAMS_3T('PMOS', '2u', 'VDD'),
    defaultParameters: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VDD' },
  },
  {
    id: 'nmos4',
    displayName: 'NMOS (4-Terminal)',
    shortName: 'NMOS4',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: '4-terminal enhancement N-channel MOSFET with explicit Bulk (B) terminal',
    keywords: ['mosfet', '4-terminal', 'bulk', 'body'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    bounds: { x: -40, y: -40, width: 80, height: 80 },
    labelAnchor: { x: 26, y: -20 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'D', position: { x: 20, y: -40 }, direction: 'north', label: 'D' },
      { name: 'S', position: { x: 20, y: 40 }, direction: 'south', label: 'S' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -8, y2: 0 },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: -10, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -5, x2: 0, y2: 5, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: 10, x2: 0, y2: 20, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
      { kind: 'line', x1: 0, y1: 0, x2: 40, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: 2, y: 0 },
          { x: 11, y: -4 },
          { x: 11, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: MOSFET_PARAMS_4T('NMOS', '1u'),
    defaultParameters: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' },
  },
  {
    id: 'pmos4',
    displayName: 'PMOS (4-Terminal)',
    shortName: 'PMOS4',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: '4-terminal enhancement P-channel MOSFET with explicit Bulk (B); optional digital gate bubble',
    keywords: ['mosfet', '4-terminal', 'bulk', 'body'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    bounds: { x: -40, y: -40, width: 80, height: 80 },
    labelAnchor: { x: 26, y: -20 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'S', position: { x: 20, y: -40 }, direction: 'north', label: 'S' },
      { name: 'D', position: { x: 20, y: 40 }, direction: 'south', label: 'D' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -17, y2: 0 },
      { kind: 'line', x1: -17, y1: 0, x2: -8, y2: 0, styleVariant: 'pmos-nobubble' },
      { kind: 'circle', cx: -12.5, cy: 0, r: 4.5, fill: '#FFFFFF', styleVariant: 'pmos-bubble' },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: -10, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -5, x2: 0, y2: 5, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: 10, x2: 0, y2: 20, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
      { kind: 'line', x1: 0, y1: 0, x2: 40, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: 15, y: 0 },
          { x: 6, y: -4 },
          { x: 6, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: MOSFET_PARAMS_4T('PMOS', '2u'),
    defaultParameters: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' },
  },
  {
    id: 'pmos4_bubble',
    displayName: 'PMOS (4-Terminal, Gate Bubble)',
    shortName: 'PMOS4 ○',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: '4-terminal enhancement P-channel MOSFET with gate inversion circle (bubble) and explicit Bulk (B)',
    keywords: ['pmos', 'pmos4', 'pfet', 'bubble', 'circle', '4-terminal', 'bulk', 'body', 'mosfet'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    bounds: { x: -40, y: -40, width: 80, height: 80 },
    labelAnchor: { x: 26, y: -20 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'S', position: { x: 20, y: -40 }, direction: 'north', label: 'S' },
      { name: 'D', position: { x: 20, y: 40 }, direction: 'south', label: 'D' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -17, y2: 0 },
      { kind: 'circle', cx: -12.5, cy: 0, r: 4.5, fill: '#FFFFFF' },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: -10, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -5, x2: 0, y2: 5, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: 10, x2: 0, y2: 20, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
      { kind: 'line', x1: 0, y1: 0, x2: 40, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: 15, y: 0 },
          { x: 6, y: -4 },
          { x: 6, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: MOSFET_PARAMS_4T('PMOS', '2u'),
    defaultParameters: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' },
  },
  {
    id: 'dep_nmos',
    displayName: 'Depletion NMOS',
    shortName: 'DNMOS',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: 'Depletion-mode N-channel MOSFET (thick continuous channel bar)',
    keywords: ['depletion', 'nmos', 'native', 'mosfet'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    implicitBulkNet: 'VSS',
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'D', position: { x: 20, y: -40 }, direction: 'north', label: 'D' },
      { name: 'S', position: { x: 20, y: 40 }, direction: 'south', label: 'S' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -8, y2: 0 },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      // Thick shaded depletion channel bar
      { kind: 'rect', x: -2, y: -20, width: 4.5, height: 40, fill: 'currentColor', strokeWidth: 0.8 },
      { kind: 'line', x1: 2.5, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 2.5, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
      {
        kind: 'polygon',
        points: [
          { x: 16, y: 16 },
          { x: 7, y: 12 },
          { x: 7, y: 20 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: MOSFET_PARAMS_3T('DNMOS', '1u', 'VSS'),
    defaultParameters: { model: 'DNMOS', w: '1u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VSS' },
  },
  {
    id: 'dep_pmos',
    displayName: 'Depletion PMOS',
    shortName: 'DPMOS',
    category: 'transistors',
    deviceClass: 'mos',
    referencePrefix: 'M',
    description: 'Depletion-mode P-channel MOSFET (thick continuous channel bar; arrow or bubble per PMOS style)',
    keywords: ['depletion', 'pmos', 'native', 'mosfet'],
    spicePinOrder: ['D', 'G', 'S', 'B'],
    implicitBulkNet: 'VDD',
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'S', position: { x: 20, y: -40 }, direction: 'north', label: 'S' },
      { name: 'D', position: { x: 20, y: 40 }, direction: 'south', label: 'D' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -17, y2: 0 },
      { kind: 'line', x1: -17, y1: 0, x2: -8, y2: 0, styleVariant: 'pmos-nobubble' },
      { kind: 'circle', cx: -12.5, cy: 0, r: 4.5, fill: '#FFFFFF', styleVariant: 'pmos-bubble' },
      { kind: 'line', x1: -8, y1: -18, x2: -8, y2: 18, strokeWidth: 1.8 },
      { kind: 'rect', x: -2, y: -20, width: 4.5, height: 40, fill: 'currentColor', strokeWidth: 0.8 },
      { kind: 'line', x1: 2.5, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      {
        kind: 'polygon',
        points: [
          { x: 5, y: -16 },
          { x: 14, y: -20 },
          { x: 14, y: -12 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
        styleVariant: 'pmos-arrow',
      },
      { kind: 'line', x1: 2.5, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
    ],
    parameterSchema: MOSFET_PARAMS_3T('DPMOS', '2u', 'VDD'),
    defaultParameters: { model: 'DPMOS', w: '2u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VDD' },
  },
  {
    id: 'npn',
    displayName: 'NPN BJT',
    shortName: 'NPN',
    category: 'transistors',
    deviceClass: 'bjt',
    referencePrefix: 'Q',
    description: 'NPN bipolar junction transistor (Collector top, Emitter bottom with outward arrow)',
    keywords: ['bjt', 'bipolar', 'npn', 'bandgap'],
    spicePinOrder: ['C', 'B', 'E'],
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'B', position: { x: -40, y: 0 }, direction: 'west', label: 'B' },
      { name: 'C', position: { x: 20, y: -40 }, direction: 'north', label: 'C' },
      { name: 'E', position: { x: 20, y: 40 }, direction: 'south', label: 'E' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -4, y2: 0 },
      { kind: 'line', x1: -4, y1: -18, x2: -4, y2: 18, strokeWidth: 2.2 },
      { kind: 'line', x1: -4, y1: -7, x2: 20, y2: -22 },
      { kind: 'line', x1: 20, y1: -22, x2: 20, y2: -40 },
      { kind: 'line', x1: -4, y1: 7, x2: 20, y2: 22 },
      { kind: 'line', x1: 20, y1: 22, x2: 20, y2: 40 },
      {
        kind: 'polygon',
        points: [
          { x: 15, y: 19 },
          { x: 5.5, y: 17.5 },
          { x: 9.5, y: 11.2 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: [
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: 'NPN' },
      { key: 'area', label: 'Area', type: 'string', defaultValue: '1' },
    ],
    defaultParameters: { model: 'NPN', area: '1' },
  },
  {
    id: 'pnp',
    displayName: 'PNP BJT',
    shortName: 'PNP',
    category: 'transistors',
    deviceClass: 'bjt',
    referencePrefix: 'Q',
    description: 'PNP bipolar junction transistor (Emitter top with inward arrow, Collector bottom)',
    keywords: ['bjt', 'bipolar', 'pnp', 'bandgap'],
    spicePinOrder: ['C', 'B', 'E'],
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'B', position: { x: -40, y: 0 }, direction: 'west', label: 'B' },
      { name: 'E', position: { x: 20, y: -40 }, direction: 'north', label: 'E' },
      { name: 'C', position: { x: 20, y: 40 }, direction: 'south', label: 'C' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -4, y2: 0 },
      { kind: 'line', x1: -4, y1: -18, x2: -4, y2: 18, strokeWidth: 2.2 },
      { kind: 'line', x1: -4, y1: -7, x2: 20, y2: -22 },
      { kind: 'line', x1: 20, y1: -22, x2: 20, y2: -40 },
      {
        kind: 'polygon',
        points: [
          { x: 1, y: -10 },
          { x: 10.5, y: -11.5 },
          { x: 6.5, y: -17.8 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
      { kind: 'line', x1: -4, y1: 7, x2: 20, y2: 22 },
      { kind: 'line', x1: 20, y1: 22, x2: 20, y2: 40 },
    ],
    parameterSchema: [
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: 'PNP' },
      { key: 'area', label: 'Area', type: 'string', defaultValue: '1' },
    ],
    defaultParameters: { model: 'PNP', area: '1' },
  },
  {
    id: 'jfet_n',
    displayName: 'JFET (N-Channel)',
    shortName: 'NJFET',
    category: 'transistors',
    deviceClass: 'jfet',
    referencePrefix: 'J',
    description: 'N-channel Junction Field-Effect Transistor (gate arrow pointing into channel)',
    keywords: ['jfet', 'njfet', 'fet'],
    spicePinOrder: ['D', 'G', 'S'],
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'D', position: { x: 20, y: -40 }, direction: 'north', label: 'D' },
      { name: 'S', position: { x: 20, y: 40 }, direction: 'south', label: 'S' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: 0, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -1, y: 0 },
          { x: -10, y: -4 },
          { x: -10, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 20, strokeWidth: 2.0 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
    ],
    parameterSchema: [
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: 'NJFET' },
      { key: 'area', label: 'Area', type: 'string', defaultValue: '1' },
    ],
    defaultParameters: { model: 'NJFET', area: '1' },
  },
  {
    id: 'jfet_p',
    displayName: 'JFET (P-Channel)',
    shortName: 'PJFET',
    category: 'transistors',
    deviceClass: 'jfet',
    referencePrefix: 'J',
    description: 'P-channel Junction Field-Effect Transistor (gate arrow pointing away from channel)',
    keywords: ['jfet', 'pjfet', 'fet'],
    spicePinOrder: ['D', 'G', 'S'],
    bounds: { x: -40, y: -40, width: 64, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'G', position: { x: -40, y: 0 }, direction: 'west', label: 'G' },
      { name: 'S', position: { x: 20, y: -40 }, direction: 'north', label: 'S' },
      { name: 'D', position: { x: 20, y: 40 }, direction: 'south', label: 'D' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: 0, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -11, y: 0 },
          { x: -2, y: -4 },
          { x: -2, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 20, strokeWidth: 2.0 },
      { kind: 'line', x1: 0, y1: -16, x2: 20, y2: -16 },
      { kind: 'line', x1: 20, y1: -16, x2: 20, y2: -40 },
      { kind: 'line', x1: 0, y1: 16, x2: 20, y2: 16 },
      { kind: 'line', x1: 20, y1: 16, x2: 20, y2: 40 },
    ],
    parameterSchema: [
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: 'PJFET' },
      { key: 'area', label: 'Area', type: 'string', defaultValue: '1' },
    ],
    defaultParameters: { model: 'PJFET', area: '1' },
  },

  // =========================================================================
  // 2. PASSIVE COMPONENTS & DIODES (12)
  // =========================================================================
  {
    id: 'resistor',
    displayName: 'Resistor',
    shortName: 'RES',
    category: 'passives',
    deviceClass: 'resistor',
    referencePrefix: 'R',
    description: 'Linear two-terminal resistor (IEEE zigzag symbol)',
    keywords: ['resistor', 'ohm', 'load'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -12, y: -40, width: 24, height: 80 },
    labelAnchor: { x: 16, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -21 },
      {
        kind: 'polyline',
        points: [
          { x: 0, y: -21 },
          { x: 7, y: -17.5 },
          { x: -7, y: -10.5 },
          { x: 7, y: -3.5 },
          { x: -7, y: 3.5 },
          { x: 7, y: 10.5 },
          { x: -7, y: 17.5 },
          { x: 0, y: 21 },
        ],
        fill: 'none',
      },
      { kind: 'line', x1: 0, y1: 21, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'value', label: 'Resistance', type: 'string', defaultValue: '10k', placeholder: '10k' },
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: '', placeholder: 'Optional' },
    ],
    defaultParameters: { value: '10k', model: '' },
  },
  {
    id: 'var_resistor',
    displayName: 'Variable Resistor',
    shortName: 'VRES',
    category: 'passives',
    deviceClass: 'resistor',
    referencePrefix: 'R',
    description: 'Two-terminal tunable variable resistor with diagonal arrow',
    keywords: ['variable resistor', 'rheostat', 'tunable'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -16, y: -40, width: 32, height: 80 },
    labelAnchor: { x: 20, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -21 },
      {
        kind: 'polyline',
        points: [
          { x: 0, y: -21 },
          { x: 7, y: -17.5 },
          { x: -7, y: -10.5 },
          { x: 7, y: -3.5 },
          { x: -7, y: 3.5 },
          { x: 7, y: 10.5 },
          { x: -7, y: 17.5 },
          { x: 0, y: 21 },
        ],
        fill: 'none',
      },
      { kind: 'line', x1: 0, y1: 21, x2: 0, y2: 40 },
      { kind: 'line', x1: -14, y1: 12, x2: 14, y2: -14, strokeWidth: 1.4 },
      {
        kind: 'polygon',
        points: [
          { x: 15, y: -15 },
          { x: 8, y: -13 },
          { x: 12.5, y: -8.5 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: [{ key: 'value', label: 'Resistance', type: 'string', defaultValue: '10k' }],
    defaultParameters: { value: '10k' },
  },
  {
    id: 'potentiometer',
    displayName: 'Potentiometer',
    shortName: 'POT',
    category: 'passives',
    deviceClass: 'resistor',
    referencePrefix: 'R',
    description: '3-terminal potentiometer resistor divider with wiper terminal (W)',
    keywords: ['potentiometer', 'pot', 'wiper', 'divider'],
    spicePinOrder: ['P', 'N', 'W'],
    bounds: { x: -14, y: -40, width: 54, height: 80 },
    labelAnchor: { x: -18, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north', label: 'P' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south', label: 'N' },
      { name: 'W', position: { x: 40, y: 0 }, direction: 'east', label: 'W' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -21 },
      {
        kind: 'polyline',
        points: [
          { x: 0, y: -21 },
          { x: 7, y: -17.5 },
          { x: -7, y: -10.5 },
          { x: 7, y: -3.5 },
          { x: -7, y: 3.5 },
          { x: 7, y: 10.5 },
          { x: -7, y: 17.5 },
          { x: 0, y: 21 },
        ],
        fill: 'none',
      },
      { kind: 'line', x1: 0, y1: 21, x2: 0, y2: 40 },
      { kind: 'line', x1: 9, y1: 0, x2: 40, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: 7, y: 0 },
          { x: 15, y: -4 },
          { x: 15, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: [
      { key: 'value', label: 'Total Resistance', type: 'string', defaultValue: '10k' },
      { key: 'ratio', label: 'Wiper Ratio', type: 'string', defaultValue: '0.5' },
    ],
    defaultParameters: { value: '10k', ratio: '0.5' },
  },
  {
    id: 'capacitor',
    displayName: 'Capacitor',
    shortName: 'CAP',
    category: 'passives',
    deviceClass: 'capacitor',
    referencePrefix: 'C',
    description: 'Linear two-terminal parallel-plate capacitor',
    keywords: ['capacitor', 'cap', 'mim', 'mom'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -18, y: -40, width: 36, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -4.5 },
      { kind: 'line', x1: -15, y1: -4.5, x2: 15, y2: -4.5, strokeWidth: 2.0 },
      { kind: 'line', x1: -15, y1: 4.5, x2: 15, y2: 4.5, strokeWidth: 2.0 },
      { kind: 'line', x1: 0, y1: 4.5, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'value', label: 'Capacitance', type: 'string', defaultValue: '1p', placeholder: '1p' },
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: '', placeholder: 'Optional' },
    ],
    defaultParameters: { value: '1p', model: '' },
  },
  {
    id: 'pol_capacitor',
    displayName: 'Polarized Capacitor',
    shortName: 'CPOL',
    category: 'passives',
    deviceClass: 'capacitor',
    referencePrefix: 'C',
    description: 'Polarized electrolytic capacitor (straight + plate and curved − plate)',
    keywords: ['polarized', 'electrolytic', 'capacitor'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -18, y: -40, width: 36, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north', label: '+' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south', label: '-' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -5 },
      { kind: 'line', x1: -15, y1: -5, x2: 15, y2: -5, strokeWidth: 2.0 },
      // Plus sign near top plate
      { kind: 'line', x1: 7, y1: -13, x2: 13, y2: -13, strokeWidth: 1.3 },
      { kind: 'line', x1: 10, y1: -16, x2: 10, y2: -10, strokeWidth: 1.3 },
      // Curved bottom plate
      { kind: 'path', d: 'M -15 8 Q 0 1 15 8', fill: 'none', strokeWidth: 2.0 },
      { kind: 'line', x1: 0, y1: 4.5, x2: 0, y2: 40 },
    ],
    parameterSchema: [{ key: 'value', label: 'Capacitance', type: 'string', defaultValue: '10u' }],
    defaultParameters: { value: '10u' },
  },
  {
    id: 'var_capacitor',
    displayName: 'Variable Capacitor',
    shortName: 'VCAP',
    category: 'passives',
    deviceClass: 'capacitor',
    referencePrefix: 'C',
    description: 'Variable capacitor / MOS varactor with tuning arrow',
    keywords: ['varactor', 'variable capacitor', 'vco', 'tuning'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -18, y: -40, width: 36, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -4.5 },
      { kind: 'line', x1: -15, y1: -4.5, x2: 15, y2: -4.5, strokeWidth: 2.0 },
      { kind: 'line', x1: -15, y1: 4.5, x2: 15, y2: 4.5, strokeWidth: 2.0 },
      { kind: 'line', x1: 0, y1: 4.5, x2: 0, y2: 40 },
      { kind: 'line', x1: -14, y1: 16, x2: 14, y2: -16, strokeWidth: 1.4 },
      {
        kind: 'polygon',
        points: [
          { x: 15, y: -17 },
          { x: 8, y: -14 },
          { x: 13, y: -10 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
    ],
    parameterSchema: [{ key: 'value', label: 'Capacitance', type: 'string', defaultValue: '500f' }],
    defaultParameters: { value: '500f' },
  },
  {
    id: 'inductor',
    displayName: 'Inductor',
    shortName: 'IND',
    category: 'passives',
    deviceClass: 'inductor',
    referencePrefix: 'L',
    description: 'Linear two-terminal inductor (4-turn coil)',
    keywords: ['inductor', 'coil', 'rf', 'tank'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -12, y: -40, width: 24, height: 80 },
    labelAnchor: { x: 18, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -24 },
      {
        kind: 'path',
        d: 'M 0 -24 A 6 6 0 0 1 0 -12 A 6 6 0 0 1 0 0 A 6 6 0 0 1 0 12 A 6 6 0 0 1 0 24',
        fill: 'none',
      },
      { kind: 'line', x1: 0, y1: 24, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'value', label: 'Inductance', type: 'string', defaultValue: '1n', placeholder: '1n' },
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: '', placeholder: 'Optional' },
    ],
    defaultParameters: { value: '1n', model: '' },
  },
  {
    id: 'transformer',
    displayName: 'Transformer',
    shortName: 'XFMR',
    category: 'passives',
    deviceClass: 'transformer',
    referencePrefix: 'T',
    description: 'Magnetically coupled 4-terminal transformer with polarity dots',
    keywords: ['transformer', 'balun', 'coupled', 'inductor'],
    spicePinOrder: ['P1', 'P2', 'S1', 'S2'],
    bounds: { x: -40, y: -28, width: 80, height: 56 },
    labelAnchor: { x: 0, y: -32 },
    pins: [
      { name: 'P1', position: { x: -40, y: -20 }, direction: 'west' },
      { name: 'P2', position: { x: -40, y: 20 }, direction: 'west' },
      { name: 'S1', position: { x: 40, y: -20 }, direction: 'east' },
      { name: 'S2', position: { x: 40, y: 20 }, direction: 'east' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: -20, x2: -16, y2: -20 },
      { kind: 'line', x1: -40, y1: 20, x2: -16, y2: 20 },
      {
        kind: 'path',
        d: 'M -16 -20 A 6.6 6.6 0 0 1 -16 -6.7 A 6.6 6.6 0 0 1 -16 6.7 A 6.6 6.6 0 0 1 -16 20',
        fill: 'none',
      },
      { kind: 'line', x1: -3, y1: -22, x2: -3, y2: 22, strokeWidth: 1.5 },
      { kind: 'line', x1: 3, y1: -22, x2: 3, y2: 22, strokeWidth: 1.5 },
      { kind: 'line', x1: 16, y1: -20, x2: 40, y2: -20 },
      { kind: 'line', x1: 16, y1: 20, x2: 40, y2: 20 },
      {
        kind: 'path',
        d: 'M 16 -20 A 6.6 6.6 0 0 0 16 -6.7 A 6.6 6.6 0 0 0 16 6.7 A 6.6 6.6 0 0 0 16 20',
        fill: 'none',
      },
      { kind: 'circle', cx: -22, cy: -13, r: 2.2, fill: 'currentColor', strokeWidth: 0.5 },
      { kind: 'circle', cx: 22, cy: -13, r: 2.2, fill: 'currentColor', strokeWidth: 0.5 },
    ],
    parameterSchema: [
      { key: 'k', label: 'Coupling (k)', type: 'string', defaultValue: '0.8' },
      { key: 'turns', label: 'Turns Ratio', type: 'string', defaultValue: '1:1' },
    ],
    defaultParameters: { k: '0.8', turns: '1:1' },
  },
  {
    id: 'diode',
    displayName: 'Diode',
    shortName: 'DIO',
    category: 'passives',
    deviceClass: 'diode',
    referencePrefix: 'D',
    description: 'PN junction diode (Anode left, Cathode right)',
    keywords: ['diode', 'pn', 'rectifier'],
    spicePinOrder: ['A', 'K'],
    bounds: { x: -40, y: -16, width: 80, height: 32 },
    labelAnchor: { x: 0, y: -18 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'K', position: { x: 40, y: 0 }, direction: 'east', label: 'K' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -10, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -10, y: -11 },
          { x: -10, y: 11 },
          { x: 10, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: 10, y1: -12, x2: 10, y2: 12, strokeWidth: 2.0 },
      { kind: 'line', x1: 10, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: 'DMOD' },
      { key: 'area', label: 'Area', type: 'string', defaultValue: '1' },
    ],
    defaultParameters: { model: 'DMOD', area: '1' },
  },
  {
    id: 'zener',
    displayName: 'Zener Diode',
    shortName: 'ZENER',
    category: 'passives',
    deviceClass: 'diode',
    referencePrefix: 'D',
    description: 'Zener breakdown voltage reference diode',
    keywords: ['zener', 'diode', 'reference'],
    spicePinOrder: ['A', 'K'],
    bounds: { x: -40, y: -16, width: 80, height: 32 },
    labelAnchor: { x: 0, y: -18 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'K', position: { x: 40, y: 0 }, direction: 'east', label: 'K' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -10, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -10, y: -11 },
          { x: -10, y: 11 },
          { x: 10, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      {
        kind: 'polyline',
        points: [
          { x: 6, y: -13 },
          { x: 10, y: -11 },
          { x: 10, y: 11 },
          { x: 14, y: 13 },
        ],
        fill: 'none',
        strokeWidth: 1.9,
      },
      { kind: 'line', x1: 10, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [
      { key: 'vz', label: 'Zener Voltage', type: 'string', defaultValue: '3.3V' },
      { key: 'model', label: 'Model Name', type: 'string', defaultValue: 'DZENER' },
    ],
    defaultParameters: { vz: '3.3V', model: 'DZENER' },
  },
  {
    id: 'schottky',
    displayName: 'Schottky Diode',
    shortName: 'SCHOT',
    category: 'passives',
    deviceClass: 'diode',
    referencePrefix: 'D',
    description: 'Low-barrier Schottky diode',
    keywords: ['schottky', 'diode', 'fast'],
    spicePinOrder: ['A', 'K'],
    bounds: { x: -40, y: -16, width: 80, height: 32 },
    labelAnchor: { x: 0, y: -18 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'K', position: { x: 40, y: 0 }, direction: 'east', label: 'K' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -10, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -10, y: -11 },
          { x: -10, y: 11 },
          { x: 10, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      {
        kind: 'polyline',
        points: [
          { x: 14, y: -8 },
          { x: 14, y: -12 },
          { x: 10, y: -12 },
          { x: 10, y: 12 },
          { x: 6, y: 12 },
          { x: 6, y: 8 },
        ],
        fill: 'none',
        strokeWidth: 1.8,
      },
      { kind: 'line', x1: 10, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [{ key: 'model', label: 'Model Name', type: 'string', defaultValue: 'DSCHOT' }],
    defaultParameters: { model: 'DSCHOT' },
  },
  {
    id: 'led',
    displayName: 'LED (Light-Emitting Diode)',
    shortName: 'LED',
    category: 'passives',
    deviceClass: 'diode',
    referencePrefix: 'D',
    description: 'Light-emitting diode with photon emission arrows',
    keywords: ['led', 'diode', 'light', 'optical'],
    spicePinOrder: ['A', 'K'],
    bounds: { x: -40, y: -24, width: 80, height: 40 },
    labelAnchor: { x: 0, y: 24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'K', position: { x: 40, y: 0 }, direction: 'east', label: 'K' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -10, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -10, y: -11 },
          { x: -10, y: 11 },
          { x: 10, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: 10, y1: -12, x2: 10, y2: 12, strokeWidth: 2.0 },
      { kind: 'line', x1: 10, y1: 0, x2: 40, y2: 0 },
      // Two parallel emission arrows
      { kind: 'line', x1: 1, y1: -13, x2: 10, y2: -22, strokeWidth: 1.2 },
      { kind: 'polygon', points: [{ x: 11, y: -23 }, { x: 6, y: -21 }, { x: 9, y: -18 }], fill: 'currentColor', strokeWidth: 0.6 },
      { kind: 'line', x1: 8, y1: -12, x2: 17, y2: -21, strokeWidth: 1.2 },
      { kind: 'polygon', points: [{ x: 18, y: -22 }, { x: 13, y: -20 }, { x: 16, y: -17 }], fill: 'currentColor', strokeWidth: 0.6 },
    ],
    parameterSchema: [
      { key: 'vf', label: 'Forward Voltage', type: 'string', defaultValue: '2.0V' },
      { key: 'model', label: 'Model', type: 'string', defaultValue: 'LED' },
    ],
    defaultParameters: { vf: '2.0V', model: 'LED' },
  },

  // =========================================================================
  // 3. LOGIC GATES (14 — ANSI/IEEE Standard)
  // =========================================================================
  {
    id: 'inv',
    displayName: 'Inverter (INV)',
    shortName: 'INV',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'CMOS Logic Inverter symbol',
    keywords: ['not', 'inverter', 'inv'],
    spicePinOrder: ['A', 'Y'],
    bounds: { x: -40, y: -20, width: 80, height: 40 },
    labelAnchor: { x: 0, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -17 },
          { x: -20, y: 17 },
          { x: 14, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'circle', cx: 18.5, cy: 0, r: 4.5, fill: '#FFFFFF' },
      { kind: 'line', x1: 23, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'INV_X1' }],
    defaultParameters: { model: 'INV_X1' },
  },
  {
    id: 'buf',
    displayName: 'Buffer (BUF)',
    shortName: 'BUF',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Non-inverting digital buffer symbol',
    keywords: ['buffer', 'driver', 'buf'],
    spicePinOrder: ['A', 'Y'],
    bounds: { x: -40, y: -20, width: 80, height: 40 },
    labelAnchor: { x: 0, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -17 },
          { x: -20, y: 17 },
          { x: 18, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: 18, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'BUF_X1' }],
    defaultParameters: { model: 'BUF_X1' },
  },
  {
    id: 'tri_buf',
    displayName: 'Tri-State Buffer',
    shortName: 'TBUF',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Tri-state bus driver buffer with Enable (EN) control',
    keywords: ['tri-state', 'tristate', 'buffer', 'bus'],
    spicePinOrder: ['A', 'EN', 'Y'],
    bounds: { x: -40, y: -40, width: 80, height: 60 },
    labelAnchor: { x: 24, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east' },
      { name: 'EN', position: { x: 0, y: -40 }, direction: 'north', label: 'EN' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -17 },
          { x: -20, y: 17 },
          { x: 18, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: 18, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -8 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'TBUF_X1' }],
    defaultParameters: { model: 'TBUF_X1' },
  },
  {
    id: 'tri_inv',
    displayName: 'Tri-State Inverter',
    shortName: 'TINV',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Tri-state / clocked inverter with Enable (EN) pin',
    keywords: ['tri-state', 'clocked inverter', 'tinv'],
    spicePinOrder: ['A', 'EN', 'Y'],
    bounds: { x: -40, y: -40, width: 80, height: 60 },
    labelAnchor: { x: 24, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east' },
      { name: 'EN', position: { x: 0, y: -40 }, direction: 'north', label: 'EN' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -17 },
          { x: -20, y: 17 },
          { x: 14, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'circle', cx: 18.5, cy: 0, r: 4.5, fill: '#FFFFFF' },
      { kind: 'line', x1: 23, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -7 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'TINV_X1' }],
    defaultParameters: { model: 'TINV_X1' },
  },
  {
    id: 'schmitt_buf',
    displayName: 'Schmitt Trigger',
    shortName: 'SCHM',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Non-inverting Schmitt Trigger buffer with hysteresis loop',
    keywords: ['schmitt', 'trigger', 'hysteresis'],
    spicePinOrder: ['A', 'Y'],
    bounds: { x: -40, y: -20, width: 80, height: 40 },
    labelAnchor: { x: 0, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -17 },
          { x: -20, y: 17 },
          { x: 18, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      {
        kind: 'polyline',
        points: [
          { x: -16, y: 5 },
          { x: -10, y: 5 },
          { x: -8, y: -5 },
          { x: -2, y: -5 },
        ],
        fill: 'none',
        strokeWidth: 1.2,
      },
      {
        kind: 'polyline',
        points: [
          { x: -11, y: 5 },
          { x: -6, y: 5 },
          { x: -4, y: -5 },
        ],
        fill: 'none',
        strokeWidth: 1.2,
      },
      { kind: 'line', x1: 18, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'SCHMITT_X1' }],
    defaultParameters: { model: 'SCHMITT_X1' },
  },
  {
    id: 'schmitt_inv',
    displayName: 'Schmitt Inverter',
    shortName: 'SINV',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Inverting Schmitt-trigger gate with internal hysteresis symbol',
    keywords: ['schmitt', 'inverter', 'hysteresis'],
    spicePinOrder: ['A', 'Y'],
    bounds: { x: -40, y: -20, width: 80, height: 40 },
    labelAnchor: { x: 0, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -17 },
          { x: -20, y: 17 },
          { x: 14, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      {
        kind: 'polyline',
        points: [
          { x: -16, y: 5 },
          { x: -10, y: 5 },
          { x: -8, y: -5 },
          { x: -2, y: -5 },
        ],
        fill: 'none',
        strokeWidth: 1.2,
      },
      {
        kind: 'polyline',
        points: [
          { x: -11, y: 5 },
          { x: -6, y: 5 },
          { x: -4, y: -5 },
        ],
        fill: 'none',
        strokeWidth: 1.2,
      },
      { kind: 'circle', cx: 18.5, cy: 0, r: 4.5, fill: '#FFFFFF' },
      { kind: 'line', x1: 23, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'SINV_X1' }],
    defaultParameters: { model: 'SINV_X1' },
  },
  {
    id: 'and',
    displayName: 'AND Gate',
    shortName: 'AND',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Multi-input AND logic gate (2, 3, or 4 inputs)',
    spicePinOrder: ['A', 'B', 'Y'],
    ...buildAndFamilyGeometry(false, { inputs: '2' }),
    resolveGeometry: (params) => buildAndFamilyGeometry(false, params),
    parameterSchema: GATE_PARAMS('AND2_X1'),
    defaultParameters: { inputs: '2', model: 'AND2_X1' },
  },
  {
    id: 'nand',
    displayName: 'NAND Gate',
    shortName: 'NAND',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Multi-input NAND logic gate (2, 3, or 4 inputs)',
    spicePinOrder: ['A', 'B', 'Y'],
    ...buildAndFamilyGeometry(true, { inputs: '2' }),
    resolveGeometry: (params) => buildAndFamilyGeometry(true, params),
    parameterSchema: GATE_PARAMS('NAND2_X1'),
    defaultParameters: { inputs: '2', model: 'NAND2_X1' },
  },
  {
    id: 'or',
    displayName: 'OR Gate',
    shortName: 'OR',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Multi-input OR logic gate (2, 3, or 4 inputs)',
    spicePinOrder: ['A', 'B', 'Y'],
    ...buildOrFamilyGeometry('or', { inputs: '2' }),
    resolveGeometry: (params) => buildOrFamilyGeometry('or', params),
    parameterSchema: GATE_PARAMS('OR2_X1'),
    defaultParameters: { inputs: '2', model: 'OR2_X1' },
  },
  {
    id: 'nor',
    displayName: 'NOR Gate',
    shortName: 'NOR',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Multi-input NOR logic gate (2, 3, or 4 inputs)',
    spicePinOrder: ['A', 'B', 'Y'],
    ...buildOrFamilyGeometry('nor', { inputs: '2' }),
    resolveGeometry: (params) => buildOrFamilyGeometry('nor', params),
    parameterSchema: GATE_PARAMS('NOR2_X1'),
    defaultParameters: { inputs: '2', model: 'NOR2_X1' },
  },
  {
    id: 'xor',
    displayName: 'XOR Gate',
    shortName: 'XOR',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Multi-input Exclusive-OR logic gate (2, 3, or 4 inputs)',
    spicePinOrder: ['A', 'B', 'Y'],
    ...buildOrFamilyGeometry('xor', { inputs: '2' }),
    resolveGeometry: (params) => buildOrFamilyGeometry('xor', params),
    parameterSchema: GATE_PARAMS('XOR2_X1'),
    defaultParameters: { inputs: '2', model: 'XOR2_X1' },
  },
  {
    id: 'xnor',
    displayName: 'XNOR Gate',
    shortName: 'XNOR',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: 'Multi-input Exclusive-NOR logic gate (2, 3, or 4 inputs)',
    spicePinOrder: ['A', 'B', 'Y'],
    ...buildOrFamilyGeometry('xnor', { inputs: '2' }),
    resolveGeometry: (params) => buildOrFamilyGeometry('xnor', params),
    parameterSchema: GATE_PARAMS('XNOR2_X1'),
    defaultParameters: { inputs: '2', model: 'XNOR2_X1' },
  },
  {
    id: 'mux2',
    displayName: 'Multiplexer (2:1)',
    shortName: 'MUX',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: '2-to-1 analog/digital multiplexer with select input S',
    keywords: ['mux', 'multiplexer', 'selector'],
    spicePinOrder: ['D0', 'D1', 'S', 'Y'],
    bounds: { x: -40, y: -34, width: 80, height: 74 },
    labelAnchor: { x: 0, y: -38 },
    pins: [
      { name: 'D0', position: { x: -40, y: -20 }, direction: 'west', label: '0' },
      { name: 'D1', position: { x: -40, y: 20 }, direction: 'west', label: '1' },
      { name: 'S', position: { x: 0, y: 40 }, direction: 'south', label: 'S' },
      { name: 'Y', position: { x: 40, y: 0 }, direction: 'east', label: 'Y' },
    ],
    primitives: [
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -32 },
          { x: 20, y: -18 },
          { x: 20, y: 18 },
          { x: -20, y: 32 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: -40, y1: -20, x2: -20, y2: -20 },
      { kind: 'line', x1: -40, y1: 20, x2: -20, y2: 20 },
      { kind: 'line', x1: 20, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: 25, x2: 0, y2: 40 },
      { kind: 'text', x: -12, y: -16, text: '0', fontSize: 10 },
      { kind: 'text', x: -12, y: 24, text: '1', fontSize: 10 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'MUX2_X1' }],
    defaultParameters: { model: 'MUX2_X1' },
  },
  {
    id: 'demux2',
    displayName: 'Demultiplexer (1:2)',
    shortName: 'DEMUX',
    category: 'logic',
    deviceClass: 'gate',
    referencePrefix: 'U',
    description: '1-to-2 demultiplexer with select input S',
    keywords: ['demux', 'demultiplexer', 'decoder'],
    spicePinOrder: ['A', 'S', 'Y0', 'Y1'],
    bounds: { x: -40, y: -34, width: 80, height: 74 },
    labelAnchor: { x: 0, y: -38 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'S', position: { x: 0, y: 40 }, direction: 'south', label: 'S' },
      { name: 'Y0', position: { x: 40, y: -20 }, direction: 'east', label: '0' },
      { name: 'Y1', position: { x: 40, y: 20 }, direction: 'east', label: '1' },
    ],
    primitives: [
      {
        kind: 'polygon',
        points: [
          { x: -20, y: -18 },
          { x: 20, y: -32 },
          { x: 20, y: 32 },
          { x: -20, y: 18 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      { kind: 'line', x1: 20, y1: -20, x2: 40, y2: -20 },
      { kind: 'line', x1: 20, y1: 20, x2: 40, y2: 20 },
      { kind: 'line', x1: 0, y1: 25, x2: 0, y2: 40 },
      { kind: 'text', x: 11, y: -16, text: '0', fontSize: 10 },
      { kind: 'text', x: 11, y: 24, text: '1', fontSize: 10 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'DEMUX2_X1' }],
    defaultParameters: { model: 'DEMUX2_X1' },
  },

  // =========================================================================
  // 4. SOURCES, CONTROLLED SOURCES & POWER (9)
  // =========================================================================
  {
    id: 'vsource',
    displayName: 'Voltage Source',
    shortName: 'VDC',
    category: 'sources',
    deviceClass: 'vsource',
    referencePrefix: 'V',
    description: 'Independent DC/AC voltage source',
    keywords: ['voltage', 'vdc', 'supply', 'source'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -20, y: -40, width: 40, height: 80 },
    labelAnchor: { x: 24, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north', label: '+' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south', label: '-' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -18 },
      { kind: 'circle', cx: 0, cy: 0, r: 18, fill: '#FFFFFF' },
      { kind: 'line', x1: -4.5, y1: -7.5, x2: 4.5, y2: -7.5, strokeWidth: 1.4 },
      { kind: 'line', x1: 0, y1: -12, x2: 0, y2: -3, strokeWidth: 1.4 },
      { kind: 'line', x1: -4.5, y1: 8.5, x2: 4.5, y2: 8.5, strokeWidth: 1.4 },
      { kind: 'line', x1: 0, y1: 18, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'value', label: 'DC Voltage', type: 'string', defaultValue: '1.8', placeholder: '1.8' },
      { key: 'ac', label: 'AC Magnitude', type: 'string', defaultValue: '', placeholder: 'Optional' },
    ],
    defaultParameters: { value: '1.8', ac: '' },
  },
  {
    id: 'ac_source',
    displayName: 'AC / Sine Source',
    shortName: 'VAC',
    category: 'sources',
    deviceClass: 'vsource',
    referencePrefix: 'V',
    description: 'Sinusoidal small-signal AC voltage source',
    keywords: ['ac', 'sine', 'small signal', 'source'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -20, y: -40, width: 40, height: 80 },
    labelAnchor: { x: 24, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -18 },
      { kind: 'circle', cx: 0, cy: 0, r: 18, fill: '#FFFFFF' },
      { kind: 'path', d: 'M -10 0 Q -5 -10 0 0 Q 5 10 10 0', fill: 'none', strokeWidth: 1.6 },
      { kind: 'line', x1: 0, y1: 18, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'value', label: 'Amplitude', type: 'string', defaultValue: '1m' },
      { key: 'freq', label: 'Frequency', type: 'string', defaultValue: '1G' },
    ],
    defaultParameters: { value: '1m', freq: '1G' },
  },
  {
    id: 'isource',
    displayName: 'Current Source',
    shortName: 'IDC',
    category: 'sources',
    deviceClass: 'isource',
    referencePrefix: 'I',
    description: 'Independent DC/AC current source',
    keywords: ['current', 'idc', 'tail', 'bias'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -20, y: -40, width: 40, height: 80 },
    labelAnchor: { x: 24, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -18 },
      { kind: 'circle', cx: 0, cy: 0, r: 18, fill: '#FFFFFF' },
      { kind: 'line', x1: 0, y1: -11, x2: 0, y2: 9, strokeWidth: 1.5 },
      {
        kind: 'polygon',
        points: [
          { x: 0, y: 12 },
          { x: -4, y: 4 },
          { x: 4, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
      { kind: 'line', x1: 0, y1: 18, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'value', label: 'DC Current', type: 'string', defaultValue: '100u', placeholder: '100u' },
    ],
    defaultParameters: { value: '100u' },
  },
  {
    id: 'vcvs',
    displayName: 'Controlled Voltage (VCVS)',
    shortName: 'VCVS',
    category: 'sources',
    deviceClass: 'controlled_source',
    referencePrefix: 'E',
    description: 'Razavi diamond dependent voltage source (e.g., A_v V_{in})',
    keywords: ['vcvs', 'dependent', 'diamond', 'small signal'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -22, y: -40, width: 44, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north', label: '+' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south', label: '-' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -20 },
      {
        kind: 'polygon',
        points: [
          { x: 0, y: -20 },
          { x: 20, y: 0 },
          { x: 0, y: 20 },
          { x: -20, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: -4, y1: -7, x2: 4, y2: -7, strokeWidth: 1.4 },
      { kind: 'line', x1: 0, y1: -11, x2: 0, y2: -3, strokeWidth: 1.4 },
      { kind: 'line', x1: -4, y1: 8, x2: 4, y2: 8, strokeWidth: 1.4 },
      { kind: 'line', x1: 0, y1: 20, x2: 0, y2: 40 },
    ],
    parameterSchema: [{ key: 'value', label: 'Expression', type: 'string', defaultValue: 'A_v V_{in}' }],
    defaultParameters: { value: 'A_v V_{in}' },
  },
  {
    id: 'vccs',
    displayName: 'Controlled Current (VCCS)',
    shortName: 'VCCS',
    category: 'sources',
    deviceClass: 'controlled_source',
    referencePrefix: 'G',
    description: 'Razavi diamond dependent current source (small-signal g_m V_{gs})',
    keywords: ['vccs', 'dependent', 'gm', 'diamond', 'small signal'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -22, y: -40, width: 44, height: 80 },
    labelAnchor: { x: 26, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -20 },
      {
        kind: 'polygon',
        points: [
          { x: 0, y: -20 },
          { x: 20, y: 0 },
          { x: 0, y: 20 },
          { x: -20, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: 0, y1: -10, x2: 0, y2: 8, strokeWidth: 1.5 },
      {
        kind: 'polygon',
        points: [
          { x: 0, y: 12 },
          { x: -4, y: 4 },
          { x: 4, y: 4 },
        ],
        fill: 'currentColor',
        strokeWidth: 0.8,
      },
      { kind: 'line', x1: 0, y1: 20, x2: 0, y2: 40 },
    ],
    parameterSchema: [{ key: 'value', label: 'Expression', type: 'string', defaultValue: 'g_m V_{gs}' }],
    defaultParameters: { value: 'g_m V_{gs}' },
  },
  {
    id: 'clock',
    displayName: 'Clock Source',
    shortName: 'CLK',
    category: 'sources',
    deviceClass: 'clock',
    referencePrefix: 'VCLK',
    description: 'Periodic clock pulse generator',
    keywords: ['clock', 'pulse', 'clk'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -20, y: -40, width: 40, height: 80 },
    labelAnchor: { x: 24, y: 4 },
    pins: [
      { name: 'P', position: { x: 0, y: -40 }, direction: 'north' },
      { name: 'N', position: { x: 0, y: 40 }, direction: 'south' },
    ],
    primitives: [
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -18 },
      { kind: 'circle', cx: 0, cy: 0, r: 18, fill: '#FFFFFF' },
      {
        kind: 'polyline',
        points: [
          { x: -10, y: 5 },
          { x: -10, y: -5 },
          { x: -3, y: -5 },
          { x: -3, y: 5 },
          { x: 4, y: 5 },
          { x: 4, y: -5 },
          { x: 10, y: -5 },
          { x: 10, y: 5 },
        ],
        fill: 'none',
        strokeWidth: 1.4,
      },
      { kind: 'line', x1: 0, y1: 18, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'freq', label: 'Frequency', type: 'string', defaultValue: '100M' },
      { key: 'vhigh', label: 'Vhigh', type: 'string', defaultValue: '1.8' },
      { key: 'vlow', label: 'Vlow', type: 'string', defaultValue: '0' },
    ],
    defaultParameters: { freq: '100M', vhigh: '1.8', vlow: '0' },
  },
  {
    id: 'gnd',
    displayName: 'Ground (GND)',
    shortName: 'GND',
    category: 'sources',
    deviceClass: 'supply',
    referencePrefix: 'GND',
    description: 'Global reference ground (node 0 / GND)',
    keywords: ['ground', 'gnd', 'earth', '0'],
    spicePinOrder: ['GND'],
    isSupply: true,
    bounds: { x: -16, y: -20, width: 32, height: 34 },
    labelAnchor: { x: 0, y: 24 },
    pins: [{ name: 'GND', position: { x: 0, y: -20 }, direction: 'north' }],
    primitives: [
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 0 },
      { kind: 'line', x1: -14, y1: 0, x2: 14, y2: 0, strokeWidth: 1.8 },
      { kind: 'line', x1: -9, y1: 5.5, x2: 9, y2: 5.5, strokeWidth: 1.6 },
      { kind: 'line', x1: -4, y1: 11, x2: 4, y2: 11, strokeWidth: 1.6 },
    ],
    parameterSchema: [{ key: 'netName', label: 'Net Name', type: 'string', defaultValue: 'GND' }],
    defaultParameters: { netName: 'GND' },
  },
  {
    id: 'vdd',
    displayName: 'VDD Supply',
    shortName: 'VDD',
    category: 'sources',
    deviceClass: 'supply',
    referencePrefix: 'VDD',
    description: 'Positive supply rail symbol (supports LaTeX like V_{DD}, V_{\\mathrm{CORE}})',
    keywords: ['vdd', 'power', 'supply', 'vcore'],
    spicePinOrder: ['VDD'],
    isSupply: true,
    bounds: { x: -18, y: -20, width: 36, height: 40 },
    labelAnchor: { x: 0, y: -8 },
    pins: [{ name: 'VDD', position: { x: 0, y: 20 }, direction: 'south' }],
    primitives: [
      { kind: 'line', x1: 0, y1: 20, x2: 0, y2: 0 },
      { kind: 'line', x1: -14, y1: 0, x2: 14, y2: 0, strokeWidth: 2.2 },
    ],
    parameterSchema: [{ key: 'netName', label: 'Supply Net (LaTeX)', type: 'string', defaultValue: 'V_{DD}' }],
    defaultParameters: { netName: 'V_{DD}' },
  },
  {
    id: 'vss',
    displayName: 'VSS Supply',
    shortName: 'VSS',
    category: 'sources',
    deviceClass: 'supply',
    referencePrefix: 'VSS',
    description: 'Negative / lower supply rail symbol (supports LaTeX like V_{SS})',
    keywords: ['vss', 'negative', 'supply'],
    spicePinOrder: ['VSS'],
    isSupply: true,
    bounds: { x: -18, y: -20, width: 36, height: 40 },
    labelAnchor: { x: 0, y: 15 },
    pins: [{ name: 'VSS', position: { x: 0, y: -20 }, direction: 'north' }],
    primitives: [
      { kind: 'line', x1: 0, y1: -20, x2: 0, y2: 0 },
      { kind: 'line', x1: -14, y1: 0, x2: 14, y2: 0, strokeWidth: 2.2 },
    ],
    parameterSchema: [{ key: 'netName', label: 'Supply Net (LaTeX)', type: 'string', defaultValue: 'V_{SS}' }],
    defaultParameters: { netName: 'V_{SS}' },
  },

  // =========================================================================
  // 5. PORTS & ANNOTATIONS (5)
  // =========================================================================
  {
    id: 'in_port',
    displayName: 'Input Port',
    shortName: 'IN',
    category: 'other',
    deviceClass: 'port',
    referencePrefix: 'IN',
    description: 'Cell schematic input terminal port (supports LaTeX names like V_{in})',
    keywords: ['port', 'input', 'terminal', 'pin'],
    spicePinOrder: ['P'],
    isPort: true,
    bounds: { x: -28, y: -12, width: 48, height: 24 },
    labelAnchor: { x: -34, y: 4 },
    pins: [{ name: 'P', position: { x: 20, y: 0 }, direction: 'east' }],
    primitives: [
      {
        kind: 'polygon',
        points: [
          { x: -24, y: -8 },
          { x: 2, y: -8 },
          { x: 11, y: 0 },
          { x: 2, y: 8 },
          { x: -24, y: 8 },
        ],
        fill: '#FFFFFF',
      },
      { kind: 'line', x1: 11, y1: 0, x2: 20, y2: 0 },
    ],
    parameterSchema: [{ key: 'netName', label: 'Port Name (LaTeX)', type: 'string', defaultValue: 'V_{in}' }],
    defaultParameters: { netName: 'V_{in}' },
  },
  {
    id: 'out_port',
    displayName: 'Output Port',
    shortName: 'OUT',
    category: 'other',
    deviceClass: 'port',
    referencePrefix: 'OUT',
    description: 'Cell schematic output terminal port (supports LaTeX names like V_{out})',
    keywords: ['port', 'output', 'terminal', 'pin'],
    spicePinOrder: ['P'],
    isPort: true,
    bounds: { x: -20, y: -12, width: 48, height: 24 },
    labelAnchor: { x: 34, y: 4 },
    pins: [{ name: 'P', position: { x: -20, y: 0 }, direction: 'west' }],
    primitives: [
      { kind: 'line', x1: -20, y1: 0, x2: -11, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -11, y: -8 },
          { x: 15, y: -8 },
          { x: 24, y: 0 },
          { x: 15, y: 8 },
          { x: -11, y: 8 },
        ],
        fill: '#FFFFFF',
      },
    ],
    parameterSchema: [{ key: 'netName', label: 'Port Name (LaTeX)', type: 'string', defaultValue: 'V_{out}' }],
    defaultParameters: { netName: 'V_{out}' },
  },
  {
    id: 'bidir_port',
    displayName: 'Bidir I/O Port',
    shortName: 'IO',
    category: 'other',
    deviceClass: 'port',
    referencePrefix: 'IO',
    description: 'Bidirectional schematic I/O port (e.g., BL, \\overline{BL})',
    keywords: ['port', 'bidir', 'io', 'bitline'],
    spicePinOrder: ['P'],
    isPort: true,
    bounds: { x: -20, y: -12, width: 52, height: 24 },
    labelAnchor: { x: 36, y: 4 },
    pins: [{ name: 'P', position: { x: -20, y: 0 }, direction: 'west' }],
    primitives: [
      { kind: 'line', x1: -20, y1: 0, x2: -12, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -12, y: 0 },
          { x: -2, y: -8 },
          { x: 18, y: -8 },
          { x: 28, y: 0 },
          { x: 18, y: 8 },
          { x: -2, y: 8 },
        ],
        fill: '#FFFFFF',
      },
    ],
    parameterSchema: [{ key: 'netName', label: 'Port Name (LaTeX)', type: 'string', defaultValue: 'BL' }],
    defaultParameters: { netName: 'BL' },
  },
  {
    id: 'text',
    displayName: 'Text Annotation',
    shortName: 'TEXT',
    category: 'other',
    deviceClass: 'annotation',
    referencePrefix: 'TXT',
    description: 'Plain or LaTeX schematic comment / figure title',
    keywords: ['text', 'note', 'title', 'comment'],
    spicePinOrder: [],
    isAnnotation: true,
    bounds: { x: -30, y: -12, width: 60, height: 24 },
    labelAnchor: { x: 0, y: 0 },
    pins: [],
    primitives: [],
    parameterSchema: [
      { key: 'text', label: 'Text / LaTeX', type: 'string', defaultValue: 'Note', placeholder: 'Note or V_{DD}' },
      { key: 'fontSize', label: 'Font Size', type: 'select', options: ['11', '13', '15', '18', '22'], defaultValue: '14' },
    ],
    defaultParameters: { text: 'Note', fontSize: '14' },
  },
  {
    id: 'math_text',
    displayName: 'LaTeX Math Formula',
    shortName: 'LaTeX',
    category: 'other',
    deviceClass: 'annotation',
    referencePrefix: 'EQ',
    description: 'Vector LaTeX mathematical expression (e.g., \\Delta V_{th}, g_{m,n}, V_{\\mathrm{CORE}})',
    keywords: ['latex', 'math', 'formula', 'equation', 'greek', 'delta'],
    spicePinOrder: [],
    isAnnotation: true,
    bounds: { x: -36, y: -14, width: 72, height: 28 },
    labelAnchor: { x: 0, y: 0 },
    pins: [],
    primitives: [],
    parameterSchema: [
      { key: 'text', label: 'LaTeX Expression', type: 'string', defaultValue: '\\Delta V_{th}', placeholder: '\\Delta V_{th}' },
      { key: 'fontSize', label: 'Font Size', type: 'select', options: ['11', '13', '15', '18', '22'], defaultValue: '14' },
    ],
    defaultParameters: { text: '\\Delta V_{th}', fontSize: '14' },
  },
];

export const BUILTIN_COMPONENT_LIBRARY: ComponentDefinition[] = [
  ...CORE_BUILTIN_SYMBOLS,
  ...AMPLIFIER_SYMBOLS,
  ...COMPARATOR_SYMBOLS,
  ...BUILDING_BLOCK_SYMBOLS,
  ...SWITCH_SYMBOLS,
  ...LATCH_AND_SEQUENTIAL_SYMBOLS,
  ...DRAM_RESEARCH_SYMBOLS,
];

let customDefinitions: ComponentDefinition[] = [];
const BUILTIN_MAP = new Map<string, ComponentDefinition>(
  BUILTIN_COMPONENT_LIBRARY.map((c) => [c.id, c]),
);
let CUSTOM_MAP = new Map<string, ComponentDefinition>();

export function customSpecToDefinition(spec: CustomSymbolSpec): ComponentDefinition {
  return {
    id: spec.id,
    displayName: spec.displayName,
    shortName: spec.shortName,
    category: spec.category,
    deviceClass: 'building_block',
    referencePrefix: spec.referencePrefix || 'X',
    description: spec.description || 'Custom user symbol',
    keywords: ['custom', spec.shortName.toLowerCase()],
    spicePinOrder: spec.pins.map((p) => p.name),
    isCustom: true,
    bounds: spec.bounds,
    labelAnchor: spec.labelAnchor,
    pins: spec.pins,
    primitives: spec.primitives,
    parameterSchema: [
      { key: 'model', label: 'Model / Cell', type: 'string', defaultValue: spec.shortName },
    ],
    defaultParameters: { model: spec.shortName },
  };
}

/** Sync active project's customSymbols into the runtime resolver map. */
export function syncCustomSymbols(specs: CustomSymbolSpec[] = []): void {
  customDefinitions = specs.map(customSpecToDefinition);
  CUSTOM_MAP = new Map(customDefinitions.map((d) => [d.id, d]));
}

export function getAllComponentDefinitions(): ComponentDefinition[] {
  return [...BUILTIN_COMPONENT_LIBRARY, ...customDefinitions];
}

// Keep backwards-compatible export name used by existing tests & modules
export const COMPONENT_LIBRARY: ComponentDefinition[] = BUILTIN_COMPONENT_LIBRARY;

export function getComponentDefinition(componentId: string): ComponentDefinition | undefined {
  return CUSTOM_MAP.get(componentId) ?? BUILTIN_MAP.get(componentId);
}

export function resolveComponentGeometry(
  def: ComponentDefinition,
  parameters: Record<string, string>,
): { pins: PinDefinition[]; primitives: SymbolPrimitive[]; bounds: Rect; labelAnchor: Point } {
  if (def.resolveGeometry) {
    return def.resolveGeometry(parameters);
  }
  return {
    pins: def.pins,
    primitives: def.primitives,
    bounds: def.bounds,
    labelAnchor: def.labelAnchor,
  };
}

/**
 * Select the primitives to draw for the active drawing convention.
 * Variants never affect pins or bounds, so connectivity and layout stay identical.
 */
export function filterPrimitivesForStyle(
  primitives: SymbolPrimitive[],
  pmosStyle: PmosSymbolStyle = 'arrow',
): SymbolPrimitive[] {
  if (!primitives.some((p) => p.styleVariant)) return primitives;
  return primitives.filter((p) => {
    switch (p.styleVariant) {
      case 'pmos-bubble':
        return pmosStyle === 'bubble' || pmosStyle === 'both';
      case 'pmos-nobubble':
        return pmosStyle === 'arrow';
      case 'pmos-arrow':
        return pmosStyle === 'arrow' || pmosStyle === 'both';
      default:
        return true;
    }
  });
}

export function formatInstanceParamSummary(
  def: ComponentDefinition,
  parameters: Record<string, string>,
): string {
  if (def.deviceClass === 'mos') {
    const w = parameters.w?.trim();
    const l = parameters.l?.trim();
    const m = parameters.m?.trim();
    const nf = parameters.nf?.trim();
    const parts: string[] = [];
    if (w && l) parts.push(`W/L = ${w}/${l}`);
    else if (w) parts.push(`W = ${w}`);
    if (m && m !== '1') parts.push(`m=${m}`);
    if (nf && nf !== '1') parts.push(`nf=${nf}`);
    return parts.join(', ');
  }
  if (def.deviceClass === 'resistor' || def.deviceClass === 'capacitor' || def.deviceClass === 'inductor') {
    return parameters.value?.trim() || '';
  }
  if (def.deviceClass === 'vsource' || def.deviceClass === 'isource' || def.deviceClass === 'controlled_source') {
    return parameters.value?.trim() || '';
  }
  if (def.deviceClass === 'clock') {
    return parameters.freq?.trim() || '';
  }
  return '';
}

export function shouldShowInstanceParams(
  def: ComponentDefinition,
  showParameters: boolean | undefined,
  globalShowDeviceSizing: boolean,
): boolean {
  if (showParameters === true) return true;
  if (showParameters === false) return false;
  if (def.deviceClass === 'controlled_source') return true;
  return globalShowDeviceSizing;
}

export function searchComponents(query: string): ComponentDefinition[] {
  const all = getAllComponentDefinitions();
  const q = query.trim().toLowerCase();
  if (!q) return all;
  return all.filter(
    (c) =>
      c.displayName.toLowerCase().includes(q) ||
      c.shortName.toLowerCase().includes(q) ||
      c.id.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      (c.keywords?.some((kw) => kw.toLowerCase().includes(q)) ?? false),
  );
}
