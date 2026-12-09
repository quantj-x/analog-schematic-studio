/**
 * Analog Building Blocks, Amplifiers, Comparators, Switches, Latches & DRAM Symbols
 *
 * Follows the unified Analog Schematic Studio Symbol Design System:
 * - Grid pitch: 20 units (every pin strictly on multiples of 20)
 * - Standard stroke width: 1.65 (body), 1.8 (plates/channels), 1.35 (internal glyphs)
 * - Consistent visual weight across triangles, boxes, pass-gates, and schematic blocks
 */

import {
  ComponentCategory,
  ComponentDefinition,
  DeviceClass,
  PinDefinition,
  SymbolPrimitive,
} from '../model/types';

/** Helper to construct a crisp, consistent hierarchical functional block symbol on the 20-grid. */
function makeBlockSymbol(opts: {
  id: string;
  displayName: string;
  shortName: string;
  category: ComponentCategory;
  deviceClass: DeviceClass;
  referencePrefix: string;
  description: string;
  keywords?: string[];
  badgeText: string;
  subText?: string;
  leftPins: string[];
  rightPins: string[];
  topPins?: string[];
  bottomPins?: string[];
  halfW?: number;
  subcircuitTemplateId?: string;
  extraPrimitives?: SymbolPrimitive[];
}): ComponentDefinition {
  const halfW = opts.halfW ?? 40;
  const maxSide = Math.max(opts.leftPins.length, opts.rightPins.length, 1);
  const halfH = maxSide >= 4 ? 60 : maxSide === 3 ? 40 : 40;
  const pinXLeft = -(halfW + 20);
  const pinXRight = halfW + 20;
  const pinYTop = -(halfH + 20);
  const pinYBot = halfH + 20;

  const spreadYs = (count: number): number[] => {
    if (count === 1) return [0];
    if (count === 2) return [-20, 20];
    if (count === 3) return [-20, 0, 20];
    return [-40, -20, 20, 40];
  };
  const spreadXs = (count: number): number[] => {
    if (count === 1) return [0];
    if (count === 2) return [-20, 20];
    return [-20, 0, 20];
  };

  const pins: PinDefinition[] = [];
  const primitives: SymbolPrimitive[] = [
    {
      kind: 'rect',
      x: -halfW,
      y: -halfH,
      width: halfW * 2,
      height: halfH * 2,
      fill: '#FFFFFF',
      rx: 2,
    },
  ];

  const leftYs = spreadYs(opts.leftPins.length);
  opts.leftPins.forEach((name, i) => {
    const y = leftYs[i];
    pins.push({ name, position: { x: pinXLeft, y }, direction: 'west', label: name });
    primitives.push({ kind: 'line', x1: pinXLeft, y1: y, x2: -halfW, y2: y });
    primitives.push({
      kind: 'text',
      x: -halfW + 5,
      y: y + 3.5,
      text: name,
      fontSize: 9,
      textAnchor: 'start',
    });
  });

  const rightYs = spreadYs(opts.rightPins.length);
  opts.rightPins.forEach((name, i) => {
    const y = rightYs[i];
    pins.push({ name, position: { x: pinXRight, y }, direction: 'east', label: name });
    primitives.push({ kind: 'line', x1: halfW, y1: y, x2: pinXRight, y2: y });
    primitives.push({
      kind: 'text',
      x: halfW - 5,
      y: y + 3.5,
      text: name,
      fontSize: 9,
      textAnchor: 'end',
    });
  });

  if (opts.topPins && opts.topPins.length > 0) {
    const xs = spreadXs(opts.topPins.length);
    opts.topPins.forEach((name, i) => {
      const x = xs[i];
      pins.push({ name, position: { x, y: pinYTop }, direction: 'north', label: name });
      primitives.push({ kind: 'line', x1: x, y1: pinYTop, x2: x, y2: -halfH });
      primitives.push({
        kind: 'text',
        x,
        y: -halfH + 11,
        text: name,
        fontSize: 8.5,
        textAnchor: 'middle',
      });
    });
  }

  if (opts.bottomPins && opts.bottomPins.length > 0) {
    const xs = spreadXs(opts.bottomPins.length);
    opts.bottomPins.forEach((name, i) => {
      const x = xs[i];
      pins.push({ name, position: { x, y: pinYBot }, direction: 'south', label: name });
      primitives.push({ kind: 'line', x1: x, y1: halfH, x2: x, y2: pinYBot });
      primitives.push({
        kind: 'text',
        x,
        y: halfH - 5,
        text: name,
        fontSize: 8.5,
        textAnchor: 'middle',
      });
    });
  }

  primitives.push({
    kind: 'text',
    x: 0,
    y: opts.subText ? -2 : 4,
    text: opts.badgeText,
    fontSize: 10.5,
    fontWeight: 'bold',
    textAnchor: 'middle',
  });
  if (opts.subText) {
    primitives.push({
      kind: 'text',
      x: 0,
      y: 11,
      text: opts.subText,
      fontSize: 8.5,
      textAnchor: 'middle',
    });
  }
  if (opts.extraPrimitives) {
    primitives.push(...opts.extraPrimitives);
  }

  const topExtent = opts.topPins?.length ? pinYTop : -halfH;
  const botExtent = opts.bottomPins?.length ? pinYBot : halfH;

  return {
    id: opts.id,
    displayName: opts.displayName,
    shortName: opts.shortName,
    category: opts.category,
    deviceClass: opts.deviceClass,
    referencePrefix: opts.referencePrefix,
    description: opts.description,
    keywords: opts.keywords,
    spicePinOrder: pins.map((p) => p.name),
    subcircuitTemplateId: opts.subcircuitTemplateId,
    bounds: {
      x: pinXLeft,
      y: topExtent,
      width: pinXRight - pinXLeft,
      height: botExtent - topExtent,
    },
    labelAnchor: { x: 0, y: topExtent - 8 },
    pins,
    primitives,
    parameterSchema: [
      { key: 'model', label: 'Subcircuit / Cell', type: 'string', defaultValue: opts.shortName },
    ],
    defaultParameters: { model: opts.shortName },
  };
}

/** Shared classic Razavi amplifier triangle builder for consistent aspect ratio across all amps & comparators. */
function makeTriangleAmp(opts: {
  id: string;
  displayName: string;
  shortName: string;
  category: ComponentCategory;
  deviceClass: DeviceClass;
  referencePrefix: string;
  description: string;
  keywords?: string[];
  singleInput?: boolean;
  differentialOutput?: boolean;
  clockPin?: boolean;
  centerLabel?: string;
  hysteresisIcon?: boolean;
  invertedInputTop?: boolean;
  defaultParams: Record<string, string>;
}): ComponentDefinition {
  const pins: PinDefinition[] = [];
  const primitives: SymbolPrimitive[] = [
    {
      kind: 'polygon',
      points: [
        { x: -24, y: -34 },
        { x: -24, y: 34 },
        { x: 28, y: 0 },
      ],
      fill: '#FFFFFF',
    },
  ];

  if (opts.singleInput) {
    pins.push({ name: 'IN', position: { x: -40, y: 0 }, direction: 'west', label: 'IN' });
    primitives.push({ kind: 'line', x1: -40, y1: 0, x2: -24, y2: 0 });
  } else {
    const topPin = opts.invertedInputTop ? 'INN' : 'INP';
    const botPin = opts.invertedInputTop ? 'INP' : 'INN';
    pins.push(
      { name: topPin, position: { x: -40, y: -20 }, direction: 'west', label: opts.invertedInputTop ? 'IN−' : 'IN+' },
      { name: botPin, position: { x: -40, y: 20 }, direction: 'west', label: opts.invertedInputTop ? 'IN+' : 'IN−' },
    );
    primitives.push(
      { kind: 'line', x1: -40, y1: -20, x2: -24, y2: -20 },
      { kind: 'line', x1: -40, y1: 20, x2: -24, y2: 20 },
    );
    // Crisp vector '+' and '−' polarity markers
    const plusY = opts.invertedInputTop ? 18 : -18;
    const minusY = opts.invertedInputTop ? -18 : 18;
    primitives.push(
      { kind: 'line', x1: -19.5, y1: plusY, x2: -12.5, y2: plusY, strokeWidth: 1.35 },
      { kind: 'line', x1: -16, y1: plusY - 3.5, x2: -16, y2: plusY + 3.5, strokeWidth: 1.35 },
      { kind: 'line', x1: -19.5, y1: minusY, x2: -12.5, y2: minusY, strokeWidth: 1.35 },
    );
  }

  if (opts.differentialOutput) {
    pins.push(
      { name: 'OUTN', position: { x: 40, y: -20 }, direction: 'east', label: 'OUT−' },
      { name: 'OUTP', position: { x: 40, y: 20 }, direction: 'east', label: 'OUT+' },
    );
    primitives.push(
      { kind: 'line', x1: -2, y1: -20, x2: 40, y2: -20 },
      { kind: 'line', x1: -2, y1: 20, x2: 40, y2: 20 },
      { kind: 'line', x1: 6, y1: -11, x2: 12, y2: -11, strokeWidth: 1.3 },
      { kind: 'line', x1: 6, y1: 11, x2: 12, y2: 11, strokeWidth: 1.3 },
      { kind: 'line', x1: 9, y1: 8, x2: 9, y2: 14, strokeWidth: 1.3 },
    );
  } else {
    pins.push({ name: 'OUT', position: { x: 40, y: 0 }, direction: 'east', label: 'OUT' });
    primitives.push({ kind: 'line', x1: 28, y1: 0, x2: 40, y2: 0 });
  }

  if (opts.clockPin) {
    pins.push({ name: 'CLK', position: { x: 0, y: 40 }, direction: 'south', label: 'CLK' });
    primitives.push({ kind: 'line', x1: 0, y1: 18, x2: 0, y2: 40 });
  }

  if (opts.centerLabel) {
    primitives.push({
      kind: 'text',
      x: opts.singleInput ? -6 : -3,
      y: 4,
      text: opts.centerLabel,
      fontSize: opts.centerLabel.length > 3 ? 9.5 : 11,
      fontWeight: 'bold',
    });
  }

  if (opts.hysteresisIcon) {
    primitives.push(
      {
        kind: 'polyline',
        points: [
          { x: -10, y: 7 },
          { x: -3, y: 7 },
          { x: -1, y: -7 },
          { x: 7, y: -7 },
        ],
        fill: 'none',
        strokeWidth: 1.3,
      },
      {
        kind: 'polyline',
        points: [
          { x: -3, y: 7 },
          { x: 2, y: 7 },
          { x: 4, y: -7 },
        ],
        fill: 'none',
        strokeWidth: 1.3,
      },
    );
  }

  return {
    id: opts.id,
    displayName: opts.displayName,
    shortName: opts.shortName,
    category: opts.category,
    deviceClass: opts.deviceClass,
    referencePrefix: opts.referencePrefix,
    description: opts.description,
    keywords: opts.keywords,
    spicePinOrder: pins.map((p) => p.name),
    bounds: { x: -40, y: -36, width: 80, height: opts.clockPin ? 76 : 72 },
    labelAnchor: { x: 0, y: -40 },
    pins,
    primitives,
    parameterSchema: Object.entries(opts.defaultParams).map(([key, defVal]) => ({
      key,
      label: key.toUpperCase(),
      type: 'string',
      defaultValue: defVal,
    })),
    defaultParameters: opts.defaultParams,
  };
}

export const AMPLIFIER_SYMBOLS: ComponentDefinition[] = [
  makeTriangleAmp({
    id: 'opamp',
    displayName: 'Operational Amplifier',
    shortName: 'OPAMP',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'Single-ended operational amplifier (+ / − inputs, single output)',
    keywords: ['op-amp', 'opamp', 'amplifier', 'operational'],
    defaultParams: { gain: 'A0', model: 'OPAMP' },
  }),
  makeTriangleAmp({
    id: 'opamp_diff',
    displayName: 'Differential Amplifier',
    shortName: 'DIFFAMP',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'Fully-differential operational amplifier with differential inputs & outputs',
    keywords: ['diff', 'fully differential', 'opamp', 'amp'],
    differentialOutput: true,
    defaultParams: { gain: 'Ad', model: 'FD_OPAMP' },
  }),
  makeTriangleAmp({
    id: 'inst_amp',
    displayName: 'Instrumentation Amp',
    shortName: 'INA',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'High-CMRR instrumentation amplifier with gain label',
    keywords: ['instrumentation', 'ina', 'sensor', 'amplifier'],
    centerLabel: 'INA',
    defaultParams: { gain: '100', model: 'INA' },
  }),
  makeTriangleAmp({
    id: 'inv_amp',
    displayName: 'Inverting Amplifier',
    shortName: '−A',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'Single-input inverting voltage gain stage (−A)',
    keywords: ['inverting', 'gain', 'amplifier'],
    singleInput: true,
    centerLabel: '−A',
    defaultParams: { gain: '-10', model: 'INV_AMP' },
  }),
  makeTriangleAmp({
    id: 'noninv_amp',
    displayName: 'Non-Inverting Amp',
    shortName: '+A',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'Single-input non-inverting voltage gain stage (+A)',
    keywords: ['non-inverting', 'gain', 'amplifier'],
    singleInput: true,
    centerLabel: '+A',
    defaultParams: { gain: '10', model: 'NONINV_AMP' },
  }),
  makeTriangleAmp({
    id: 'ota',
    displayName: 'OTA (Op Transcond Amp)',
    shortName: 'OTA',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'G',
    description: 'Operational Transconductance Amplifier (Gm stage)',
    keywords: ['ota', 'gm', 'transconductance'],
    centerLabel: 'OTA',
    defaultParams: { gm: '1m', model: 'OTA' },
  }),
  makeTriangleAmp({
    id: 'gm_amp',
    displayName: 'Transconductance Amp',
    shortName: 'Gm',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'G',
    description: 'Linear transconductance amplifier (Iout = Gm · Vin)',
    keywords: ['gm', 'transconductance', 'v-to-i'],
    centerLabel: 'Gm',
    defaultParams: { gm: '500u', model: 'GM_CELL' },
  }),
  makeTriangleAmp({
    id: 'v_amp',
    displayName: 'Voltage Amplifier',
    shortName: 'Av',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'Single-ended voltage gain amplifier (Av)',
    keywords: ['voltage', 'av', 'gain', 'amp'],
    singleInput: true,
    centerLabel: 'Av',
    defaultParams: { av: '20', model: 'VAMP' },
  }),
  makeTriangleAmp({
    id: 'buf_amp',
    displayName: 'Buffer Amplifier (×1)',
    shortName: '×1',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'A',
    description: 'Unity-gain analog voltage buffer / follower (×1)',
    keywords: ['buffer', 'unity', 'follower', 'amp'],
    singleInput: true,
    centerLabel: '×1',
    defaultParams: { gain: '1', model: 'ANALOG_BUF' },
  }),
  {
    id: 'mixer',
    displayName: 'Mixer (RF / Gilbert)',
    shortName: 'MIXER',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'X',
    description: 'Analog/RF frequency mixer (circle with × multiplier symbol)',
    keywords: ['rf', 'gilbert', 'multiplier', 'mixer'],
    spicePinOrder: ['RF', 'LO', 'IF'],
    bounds: { x: -40, y: -20, width: 80, height: 60 },
    labelAnchor: { x: 0, y: -24 },
    pins: [
      { name: 'RF', position: { x: -40, y: 0 }, direction: 'west', label: 'RF' },
      { name: 'IF', position: { x: 40, y: 0 }, direction: 'east', label: 'IF' },
      { name: 'LO', position: { x: 0, y: 40 }, direction: 'south', label: 'LO' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -18, y2: 0 },
      { kind: 'line', x1: 18, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: 18, x2: 0, y2: 40 },
      { kind: 'circle', cx: 0, cy: 0, r: 18, fill: '#FFFFFF' },
      { kind: 'line', x1: -12.5, y1: -12.5, x2: 12.5, y2: 12.5, strokeWidth: 1.5 },
      { kind: 'line', x1: 12.5, y1: -12.5, x2: -12.5, y2: 12.5, strokeWidth: 1.5 },
    ],
    parameterSchema: [{ key: 'model', label: 'Model', type: 'string', defaultValue: 'MIXER' }],
    defaultParameters: { model: 'MIXER' },
  },
  {
    id: 'summer',
    displayName: 'Summing Junction',
    shortName: 'SUM',
    category: 'amplifiers',
    deviceClass: 'amplifier',
    referencePrefix: 'S',
    description: 'Feedback / PLL summing node (circle with + cross)',
    keywords: ['sum', 'adder', 'feedback', 'pll'],
    spicePinOrder: ['A', 'B', 'OUT'],
    bounds: { x: -40, y: -20, width: 80, height: 60 },
    labelAnchor: { x: 0, y: -24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'OUT', position: { x: 40, y: 0 }, direction: 'east', label: 'OUT' },
      { name: 'B', position: { x: 0, y: 40 }, direction: 'south', label: 'B' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -16, y2: 0 },
      { kind: 'line', x1: 16, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: 16, x2: 0, y2: 40 },
      { kind: 'circle', cx: 0, cy: 0, r: 16, fill: '#FFFFFF' },
      { kind: 'line', x1: -7, y1: 0, x2: 7, y2: 0, strokeWidth: 1.6 },
      { kind: 'line', x1: 0, y1: -7, x2: 0, y2: 7, strokeWidth: 1.6 },
    ],
    parameterSchema: [{ key: 'model', label: 'Function', type: 'string', defaultValue: 'SUM' }],
    defaultParameters: { model: 'SUM' },
  },
];

export const COMPARATOR_SYMBOLS: ComponentDefinition[] = [
  makeTriangleAmp({
    id: 'comparator',
    displayName: 'Comparator',
    shortName: 'COMP',
    category: 'comparators',
    deviceClass: 'comparator',
    referencePrefix: 'U',
    description: 'Continuous-time voltage comparator with hysteresis transfer icon',
    keywords: ['comparator', 'hysteresis', 'decision'],
    hysteresisIcon: true,
    defaultParams: { vhyst: '10m', model: 'COMP' },
  }),
  makeTriangleAmp({
    id: 'diff_comparator',
    displayName: 'Differential Comparator',
    shortName: 'DCOMP',
    category: 'comparators',
    deviceClass: 'comparator',
    referencePrefix: 'U',
    description: 'Fully-differential voltage comparator with complementary outputs',
    keywords: ['differential', 'comparator', 'adc'],
    differentialOutput: true,
    hysteresisIcon: true,
    defaultParams: { model: 'DIFF_COMP' },
  }),
  makeTriangleAmp({
    id: 'regen_comparator',
    displayName: 'Regenerative Comparator',
    shortName: 'RCOMP',
    category: 'comparators',
    deviceClass: 'comparator',
    referencePrefix: 'U',
    description: 'Clocked regenerative dynamic comparator (StrongARM style)',
    keywords: ['strongarm', 'regenerative', 'clocked', 'dynamic', 'comparator'],
    differentialOutput: true,
    clockPin: true,
    centerLabel: 'REG',
    defaultParams: { model: 'STRONGARM' },
  }),
  makeTriangleAmp({
    id: 'latch_comparator',
    displayName: 'Latch Comparator',
    shortName: 'LCOMP',
    category: 'comparators',
    deviceClass: 'comparator',
    referencePrefix: 'U',
    description: 'Clocked latched comparator with single-ended decision output',
    keywords: ['latch', 'comparator', 'clocked'],
    clockPin: true,
    hysteresisIcon: true,
    defaultParams: { model: 'LATCH_COMP' },
  }),
];

export const BUILDING_BLOCK_SYMBOLS: ComponentDefinition[] = [
  makeBlockSymbol({
    id: 'blk_cs',
    displayName: 'Common Source Stage',
    shortName: 'CS',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'Common-Source amplifier stage (hierarchical transistor-level template)',
    keywords: ['common source', 'cs', 'razavi', 'amplifier'],
    badgeText: 'CS',
    subText: 'Stage',
    leftPins: ['IN'],
    rightPins: ['OUT'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_cs',
  }),
  makeBlockSymbol({
    id: 'blk_cg',
    displayName: 'Common Gate Stage',
    shortName: 'CG',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'Common-Gate amplifier stage (hierarchical transistor-level template)',
    keywords: ['common gate', 'cg', 'razavi'],
    badgeText: 'CG',
    subText: 'Stage',
    leftPins: ['IN', 'VB'],
    rightPins: ['OUT'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_cg',
  }),
  makeBlockSymbol({
    id: 'blk_cd',
    displayName: 'Common Drain Stage',
    shortName: 'CD',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'Common-Drain amplifier block (editable internal MOSFET stage)',
    keywords: ['common drain', 'cd', 'follower'],
    badgeText: 'CD',
    subText: 'Stage',
    leftPins: ['IN'],
    rightPins: ['OUT'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_cd',
  }),
  makeBlockSymbol({
    id: 'blk_sf',
    displayName: 'Source Follower',
    shortName: 'SF',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'NMOS Source Follower buffer stage (editable internal circuit)',
    keywords: ['source follower', 'sf', 'buffer'],
    badgeText: 'SF',
    subText: 'Buffer',
    leftPins: ['IN'],
    rightPins: ['OUT'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_sf',
  }),
  makeBlockSymbol({
    id: 'blk_diff_pair',
    displayName: 'Differential Pair',
    shortName: 'DPAIR',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'CMOS Differential Pair with tail current source (editable internal circuit)',
    keywords: ['differential pair', 'diff pair', 'input stage', 'razavi'],
    badgeText: 'DIFF',
    subText: 'Pair',
    leftPins: ['INP', 'INN'],
    rightPins: ['OUTP', 'OUTN'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_diff_pair',
  }),
  makeBlockSymbol({
    id: 'blk_curr_mirror',
    displayName: 'Current Mirror',
    shortName: 'CMIR',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'Basic NMOS current mirror (editable 2-transistor subcircuit)',
    keywords: ['current mirror', 'bias', 'mirror'],
    badgeText: 'MIRROR',
    subText: '1 : N',
    leftPins: ['IREF'],
    rightPins: ['IOUT'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_curr_mirror',
  }),
  makeBlockSymbol({
    id: 'blk_cascode',
    displayName: 'Cascode Stage',
    shortName: 'CASC',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'Telescopic cascode gain stage (editable internal circuit)',
    keywords: ['cascode', 'telescopic', 'gain'],
    badgeText: 'CASC',
    subText: 'Stage',
    leftPins: ['IN', 'VB'],
    rightPins: ['OUT'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_cascode',
  }),
  makeBlockSymbol({
    id: 'blk_folded_cascode',
    displayName: 'Folded Cascode',
    shortName: 'FCASC',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'Folded-cascode operational transconductance stage',
    keywords: ['folded cascode', 'ota', 'opamp'],
    badgeText: 'FOLDED',
    subText: 'Cascode',
    leftPins: ['INP', 'INN'],
    rightPins: ['OUT'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
  }),
  makeBlockSymbol({
    id: 'blk_active_load',
    displayName: 'Active Load',
    shortName: 'ALOAD',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'PMOS current-mirror active load for differential amplifiers',
    keywords: ['active load', 'pmos load', 'mirror'],
    badgeText: 'ACTIVE',
    subText: 'Load',
    leftPins: ['D1'],
    rightPins: ['D2'],
    topPins: ['VDD'],
    subcircuitTemplateId: 'blk_active_load',
  }),
  makeBlockSymbol({
    id: 'blk_curr_source',
    displayName: 'Current Source Block',
    shortName: 'ISRC',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'PMOS transistor current source block (sourcing from VDD)',
    keywords: ['current source', 'pmos', 'bias'],
    badgeText: 'I_SRC',
    leftPins: ['VB'],
    rightPins: ['IOUT'],
    topPins: ['VDD'],
    subcircuitTemplateId: 'blk_curr_source',
  }),
  makeBlockSymbol({
    id: 'blk_curr_sink',
    displayName: 'Current Sink Block',
    shortName: 'ISINK',
    category: 'building_blocks',
    deviceClass: 'building_block',
    referencePrefix: 'X',
    description: 'NMOS tail current sink block (sinking to GND)',
    keywords: ['current sink', 'tail', 'nmos', 'bias'],
    badgeText: 'I_SINK',
    leftPins: ['VB'],
    rightPins: ['ISINK'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'blk_curr_sink',
  }),
];

export const SWITCH_SYMBOLS: ComponentDefinition[] = [
  {
    id: 'nmos_pass',
    displayName: 'NMOS Pass Transistor',
    shortName: 'NPASS',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'M',
    description: 'Horizontal NMOS pass-transistor switch (Signal A/B, Gate EN)',
    keywords: ['pass transistor', 'nmos switch', 'pass gate'],
    spicePinOrder: ['A', 'EN', 'B'],
    bounds: { x: -40, y: -40, width: 80, height: 60 },
    labelAnchor: { x: 0, y: 24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
      { name: 'EN', position: { x: 0, y: -40 }, direction: 'north', label: 'EN' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -16, y2: 0 },
      { kind: 'line', x1: -16, y1: 0, x2: -16, y2: -10 },
      { kind: 'line', x1: 40, y1: 0, x2: 16, y2: 0 },
      { kind: 'line', x1: 16, y1: 0, x2: 16, y2: -10 },
      { kind: 'line', x1: -20, y1: -10, x2: 20, y2: -10, strokeWidth: 1.8 },
      { kind: 'line', x1: -18, y1: -18, x2: 18, y2: -18, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -18, x2: 0, y2: -40 },
    ],
    parameterSchema: [
      { key: 'w', label: 'Width (W)', type: 'string', defaultValue: '2u' },
      { key: 'l', label: 'Length (L)', type: 'string', defaultValue: '0.18u' },
    ],
    defaultParameters: { w: '2u', l: '0.18u' },
  },
  {
    id: 'pmos_pass',
    displayName: 'PMOS Pass Transistor',
    shortName: 'PPASS',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'M',
    description: 'Horizontal PMOS pass-transistor switch with gate inversion bubble (ENB)',
    keywords: ['pass transistor', 'pmos switch', 'pass gate'],
    spicePinOrder: ['A', 'ENB', 'B'],
    bounds: { x: -40, y: -40, width: 80, height: 60 },
    labelAnchor: { x: 0, y: 24 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
      { name: 'ENB', position: { x: 0, y: -40 }, direction: 'north', label: 'ENB' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -16, y2: 0 },
      { kind: 'line', x1: -16, y1: 0, x2: -16, y2: -10 },
      { kind: 'line', x1: 40, y1: 0, x2: 16, y2: 0 },
      { kind: 'line', x1: 16, y1: 0, x2: 16, y2: -10 },
      { kind: 'line', x1: -20, y1: -10, x2: 20, y2: -10, strokeWidth: 1.8 },
      { kind: 'line', x1: -18, y1: -18, x2: 18, y2: -18, strokeWidth: 1.8 },
      { kind: 'circle', cx: 0, cy: -22.5, r: 4.5, fill: '#FFFFFF' },
      { kind: 'line', x1: 0, y1: -27, x2: 0, y2: -40 },
    ],
    parameterSchema: [
      { key: 'w', label: 'Width (W)', type: 'string', defaultValue: '4u' },
      { key: 'l', label: 'Length (L)', type: 'string', defaultValue: '0.18u' },
    ],
    defaultParameters: { w: '4u', l: '0.18u' },
  },
  {
    id: 'tgate',
    displayName: 'CMOS Transmission Gate',
    shortName: 'TGATE',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'TG',
    description: 'Functional CMOS transmission gate symbol (Signal A/B, complementary EN/ENB)',
    keywords: ['transmission gate', 'tgate', 'tg', 'cmos switch', 'pass gate'],
    spicePinOrder: ['A', 'B', 'EN', 'ENB'],
    subcircuitTemplateId: 'tgate_cmos',
    bounds: { x: -40, y: -40, width: 80, height: 80 },
    labelAnchor: { x: 26, y: -22 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
      { name: 'EN', position: { x: 0, y: -40 }, direction: 'north', label: 'EN' },
      { name: 'ENB', position: { x: 0, y: 40 }, direction: 'south', label: 'ENB' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -18, y2: 0 },
      { kind: 'line', x1: 18, y1: 0, x2: 40, y2: 0 },
      {
        kind: 'polygon',
        points: [
          { x: -18, y: -15 },
          { x: -18, y: 15 },
          { x: 12, y: 0 },
        ],
        fill: '#FFFFFF',
      },
      {
        kind: 'polygon',
        points: [
          { x: 18, y: -15 },
          { x: 18, y: 15 },
          { x: -12, y: 0 },
        ],
        fill: 'none',
      },
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -6 },
      { kind: 'circle', cx: 0, cy: 10.5, r: 4.2, fill: '#FFFFFF' },
      { kind: 'line', x1: 0, y1: 14.7, x2: 0, y2: 40 },
    ],
    parameterSchema: [
      { key: 'wn', label: 'NMOS W', type: 'string', defaultValue: '1u' },
      { key: 'wp', label: 'PMOS W', type: 'string', defaultValue: '2u' },
      { key: 'l', label: 'Length (L)', type: 'string', defaultValue: '0.18u' },
    ],
    defaultParameters: { wn: '1u', wp: '2u', l: '0.18u' },
  },
  {
    id: 'tgate_cmos',
    displayName: 'Transmission Gate (NMOS+PMOS)',
    shortName: 'TG-MOS',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'TG',
    description: 'Transistor-level CMOS transmission gate (parallel NMOS + PMOS; descend to edit internal cell)',
    keywords: ['transmission gate', 'nmos', 'pmos', 'transistor level', 'tgate'],
    spicePinOrder: ['A', 'B', 'EN', 'ENB'],
    subcircuitTemplateId: 'tgate_cmos',
    bounds: { x: -40, y: -40, width: 80, height: 80 },
    labelAnchor: { x: 26, y: -26 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
      { name: 'EN', position: { x: 0, y: -40 }, direction: 'north', label: 'EN' },
      { name: 'ENB', position: { x: 0, y: 40 }, direction: 'south', label: 'ENB' },
    ],
    primitives: [
      // Signal A & B rails splitting to top NMOS and bottom PMOS
      { kind: 'line', x1: -40, y1: 0, x2: -20, y2: 0 },
      { kind: 'line', x1: -20, y1: -12, x2: -20, y2: 12 },
      { kind: 'line', x1: 40, y1: 0, x2: 20, y2: 0 },
      { kind: 'line', x1: 20, y1: -12, x2: 20, y2: 12 },
      // Top NMOS channel + gate (EN)
      { kind: 'line', x1: -20, y1: -12, x2: -12, y2: -12 },
      { kind: 'line', x1: 20, y1: -12, x2: 12, y2: -12 },
      { kind: 'line', x1: -12, y1: -12, x2: -12, y2: -18 },
      { kind: 'line', x1: 12, y1: -12, x2: 12, y2: -18 },
      { kind: 'line', x1: -15, y1: -18, x2: 15, y2: -18, strokeWidth: 1.8 },
      { kind: 'line', x1: -13, y1: -24, x2: 13, y2: -24, strokeWidth: 1.8 },
      { kind: 'line', x1: 0, y1: -24, x2: 0, y2: -40 },
      // Bottom PMOS channel + gate bubble (ENB)
      { kind: 'line', x1: -20, y1: 12, x2: -12, y2: 12 },
      { kind: 'line', x1: 20, y1: 12, x2: 12, y2: 12 },
      { kind: 'line', x1: -12, y1: 12, x2: -12, y2: 18 },
      { kind: 'line', x1: 12, y1: 12, x2: 12, y2: 18 },
      { kind: 'line', x1: -15, y1: 18, x2: 15, y2: 18, strokeWidth: 1.8 },
      { kind: 'line', x1: -13, y1: 24, x2: 13, y2: 24, strokeWidth: 1.8 },
      { kind: 'circle', cx: 0, cy: 28, r: 3.8, fill: '#FFFFFF' },
      { kind: 'line', x1: 0, y1: 31.8, x2: 0, y2: 40 },
      // Internal split dots
      { kind: 'circle', cx: -20, cy: 0, r: 2.2, fill: 'currentColor', strokeWidth: 0.4 },
      { kind: 'circle', cx: 20, cy: 0, r: 2.2, fill: 'currentColor', strokeWidth: 0.4 },
    ],
    parameterSchema: [
      { key: 'wn', label: 'NMOS W', type: 'string', defaultValue: '1u' },
      { key: 'wp', label: 'PMOS W', type: 'string', defaultValue: '2u' },
      { key: 'l', label: 'Length (L)', type: 'string', defaultValue: '0.18u' },
    ],
    defaultParameters: { wn: '1u', wp: '2u', l: '0.18u' },
  },
  {
    id: 'switch',
    displayName: 'Ideal Switch (SPST)',
    shortName: 'SW',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'S',
    description: 'Ideal single-pole single-throw switch',
    keywords: ['switch', 'spst', 'ideal'],
    spicePinOrder: ['P', 'N'],
    bounds: { x: -40, y: -20, width: 80, height: 32 },
    labelAnchor: { x: 0, y: -22 },
    pins: [
      { name: 'P', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'N', position: { x: 40, y: 0 }, direction: 'east' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -15, y2: 0 },
      { kind: 'circle', cx: -12, cy: 0, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: -9.5, y1: -1.5, x2: 13, y2: -14, strokeWidth: 1.7 },
      { kind: 'circle', cx: 12, cy: 0, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: 15, y1: 0, x2: 40, y2: 0 },
    ],
    parameterSchema: [
      { key: 'control', label: 'Control Signal', type: 'string', defaultValue: 'CLK' },
      { key: 'ron', label: 'Ron', type: 'string', defaultValue: '10' },
    ],
    defaultParameters: { control: 'CLK', ron: '10' },
  },
  {
    id: 'ctrl_switch',
    displayName: 'Controlled Switch',
    shortName: 'CSW',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'S',
    description: 'Voltage-controlled ideal switch with explicit CTRL pin',
    keywords: ['controlled switch', 'clocked switch', 'switched cap'],
    spicePinOrder: ['P', 'N', 'CTRL'],
    bounds: { x: -40, y: -40, width: 80, height: 52 },
    labelAnchor: { x: 22, y: -24 },
    pins: [
      { name: 'P', position: { x: -40, y: 0 }, direction: 'west' },
      { name: 'N', position: { x: 40, y: 0 }, direction: 'east' },
      { name: 'CTRL', position: { x: 0, y: -40 }, direction: 'north', label: 'CTRL' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -15, y2: 0 },
      { kind: 'circle', cx: -12, cy: 0, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: -9.5, y1: -1.5, x2: 13, y2: -14, strokeWidth: 1.7 },
      { kind: 'circle', cx: 12, cy: 0, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: 15, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -8, dashed: true, strokeWidth: 1.3 },
    ],
    parameterSchema: [
      { key: 'ron', label: 'Ron', type: 'string', defaultValue: '10' },
      { key: 'vth', label: 'Vth', type: 'string', defaultValue: '0.9' },
    ],
    defaultParameters: { ron: '10', vth: '0.9' },
  },
  {
    id: 'analog_switch',
    displayName: 'Analog Switch',
    shortName: 'ASW',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'S',
    description: 'Boxed analog switch cell with control pin (EN)',
    keywords: ['analog switch', 'switched capacitor', 'sampler'],
    spicePinOrder: ['A', 'B', 'EN'],
    bounds: { x: -40, y: -40, width: 80, height: 60 },
    labelAnchor: { x: 0, y: 26 },
    pins: [
      { name: 'A', position: { x: -40, y: 0 }, direction: 'west', label: 'A' },
      { name: 'B', position: { x: 40, y: 0 }, direction: 'east', label: 'B' },
      { name: 'EN', position: { x: 0, y: -40 }, direction: 'north', label: 'EN' },
    ],
    primitives: [
      { kind: 'rect', x: -22, y: -16, width: 44, height: 32, fill: '#FFFFFF', rx: 2 },
      { kind: 'line', x1: -40, y1: 0, x2: -11, y2: 0 },
      { kind: 'circle', cx: -9, cy: 0, r: 2.5, fill: '#FFFFFF' },
      { kind: 'line', x1: -7, y1: -1.5, x2: 9, y2: -10, strokeWidth: 1.6 },
      { kind: 'circle', cx: 9, cy: 0, r: 2.5, fill: '#FFFFFF' },
      { kind: 'line', x1: 11, y1: 0, x2: 40, y2: 0 },
      { kind: 'line', x1: 0, y1: -40, x2: 0, y2: -16 },
    ],
    parameterSchema: [{ key: 'ron', label: 'Ron', type: 'string', defaultValue: '50' }],
    defaultParameters: { ron: '50' },
  },
  {
    id: 'switch_spdt',
    displayName: 'SPDT 2-Way Switch',
    shortName: 'SPDT',
    category: 'switches',
    deviceClass: 'switch',
    referencePrefix: 'S',
    description: 'Single-pole double-throw switched-capacitor analog switch',
    keywords: ['spdt', 'two way', 'mux switch'],
    spicePinOrder: ['COM', 'NO', 'NC'],
    bounds: { x: -40, y: -26, width: 80, height: 52 },
    labelAnchor: { x: 0, y: -28 },
    pins: [
      { name: 'COM', position: { x: -40, y: 0 }, direction: 'west', label: 'COM' },
      { name: 'NO', position: { x: 40, y: -20 }, direction: 'east', label: 'NO' },
      { name: 'NC', position: { x: 40, y: 20 }, direction: 'east', label: 'NC' },
    ],
    primitives: [
      { kind: 'line', x1: -40, y1: 0, x2: -15, y2: 0 },
      { kind: 'circle', cx: -12, cy: 0, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: -9.5, y1: -1.5, x2: 11, y2: -17, strokeWidth: 1.7 },
      { kind: 'circle', cx: 14, cy: -20, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: 17, y1: -20, x2: 40, y2: -20 },
      { kind: 'circle', cx: 14, cy: 20, r: 3, fill: '#FFFFFF' },
      { kind: 'line', x1: 17, y1: 20, x2: 40, y2: 20 },
    ],
    parameterSchema: [
      { key: 'control', label: 'Control Signal', type: 'string', defaultValue: '\\Phi_1' },
    ],
    defaultParameters: { control: '\\Phi_1' },
  },
];

export const LATCH_AND_SEQUENTIAL_SYMBOLS: ComponentDefinition[] = [
  makeBlockSymbol({
    id: 'cross_inv_latch',
    displayName: 'Cross-Coupled Inv Latch',
    shortName: 'XINV',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Back-to-back cross-coupled CMOS inverter latch (descend to edit transistor circuit)',
    keywords: ['cross coupled', 'inverter latch', 'bistable', 'sram'],
    badgeText: 'X-INV',
    subText: 'Latch',
    leftPins: ['Q'],
    rightPins: ['QB'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'cross_inv_latch',
  }),
  makeBlockSymbol({
    id: 'cmos_latch',
    displayName: 'CMOS Latch',
    shortName: 'CLATCH',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Static CMOS cross-coupled bistable latch (editable transistor-level cell)',
    keywords: ['cmos latch', 'bistable', 'storage'],
    badgeText: 'CMOS',
    subText: 'Latch',
    leftPins: ['D', 'EN'],
    rightPins: ['Q', 'QB'],
    subcircuitTemplateId: 'd_latch',
  }),
  makeBlockSymbol({
    id: 'sr_latch',
    displayName: 'SR Latch',
    shortName: 'SR',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Set-Reset (SR) asynchronous latch',
    keywords: ['sr latch', 'set reset', 'nor latch'],
    badgeText: 'SR',
    subText: 'Latch',
    leftPins: ['S', 'R'],
    rightPins: ['Q', 'QB'],
    subcircuitTemplateId: 'sr_latch',
  }),
  makeBlockSymbol({
    id: 'gated_sr_latch',
    displayName: 'Gated SR Latch',
    shortName: 'GSR',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Enable-gated Set-Reset latch (S, EN, R)',
    keywords: ['gated sr', 'clocked sr', 'latch'],
    badgeText: 'G-SR',
    subText: 'Latch',
    leftPins: ['S', 'EN', 'R'],
    rightPins: ['Q', 'QB'],
    subcircuitTemplateId: 'gated_sr_latch',
  }),
  makeBlockSymbol({
    id: 'd_latch',
    displayName: 'D Latch',
    shortName: 'DLATCH',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Level-sensitive transparent D Latch (D, EN -> Q, QB)',
    keywords: ['d latch', 'transparent latch'],
    badgeText: 'D',
    subText: 'Latch',
    leftPins: ['D', 'EN'],
    rightPins: ['Q', 'QB'],
    subcircuitTemplateId: 'd_latch',
  }),
  {
    id: 'dff',
    displayName: 'D Flip-Flop',
    shortName: 'DFF',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'FF',
    description: 'Positive-edge triggered D Flip-Flop with complementary outputs Q and QB',
    keywords: ['dff', 'flip flop', 'register', 'edge triggered'],
    spicePinOrder: ['D', 'CLK', 'Q', 'QB'],
    bounds: { x: -40, y: -36, width: 80, height: 72 },
    labelAnchor: { x: 0, y: -40 },
    pins: [
      { name: 'D', position: { x: -40, y: -20 }, direction: 'west', label: 'D' },
      { name: 'CLK', position: { x: -40, y: 20 }, direction: 'west', label: 'CLK' },
      { name: 'Q', position: { x: 40, y: -20 }, direction: 'east', label: 'Q' },
      { name: 'QB', position: { x: 40, y: 20 }, direction: 'east', label: 'QB' },
    ],
    primitives: [
      { kind: 'rect', x: -24, y: -34, width: 48, height: 68, fill: '#FFFFFF', rx: 2 },
      { kind: 'line', x1: -40, y1: -20, x2: -24, y2: -20 },
      { kind: 'line', x1: -40, y1: 20, x2: -24, y2: 20 },
      {
        kind: 'polyline',
        points: [
          { x: -24, y: 14 },
          { x: -16, y: 20 },
          { x: -24, y: 26 },
        ],
        fill: 'none',
        strokeWidth: 1.4,
      },
      { kind: 'line', x1: 24, y1: -20, x2: 40, y2: -20 },
      { kind: 'circle', cx: 28, cy: 20, r: 4, fill: '#FFFFFF' },
      { kind: 'line', x1: 32, y1: 20, x2: 40, y2: 20 },
      { kind: 'text', x: -15, y: -16, text: 'D', fontSize: 10.5, fontWeight: 'bold' },
      { kind: 'text', x: 14, y: -16, text: 'Q', fontSize: 10.5, fontWeight: 'bold' },
      { kind: 'text', x: 13, y: 24, text: 'Q', fontSize: 10.5, fontWeight: 'bold' },
      { kind: 'line', x1: 9.5, y1: 14.5, x2: 16.5, y2: 14.5, strokeWidth: 1.1 },
    ],
    parameterSchema: [{ key: 'model', label: 'Cell / Model', type: 'string', defaultValue: 'DFF_X1' }],
    defaultParameters: { model: 'DFF_X1' },
  },
  makeBlockSymbol({
    id: 'ms_dff',
    displayName: 'Master-Slave Flip-Flop',
    shortName: 'MS-FF',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'FF',
    description: 'Master-Slave D Flip-Flop with complementary clock inputs',
    keywords: ['master slave', 'flip flop', 'msff', 'sequential'],
    badgeText: 'M-S',
    subText: 'DFF',
    leftPins: ['D', 'CLK', 'RST'],
    rightPins: ['Q', 'QB'],
    extraPrimitives: [
      {
        kind: 'polyline',
        points: [
          { x: -40, y: -5 },
          { x: -33, y: 0 },
          { x: -40, y: 5 },
        ],
        fill: 'none',
        strokeWidth: 1.3,
      },
    ],
  }),
  makeBlockSymbol({
    id: 'set_reset_latch',
    displayName: 'Set-Reset Latch (S/R)',
    shortName: 'SRL',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Active-low NAND Set-Reset latch (SB, RB -> Q, QB)',
    keywords: ['set reset', 'nand latch', 'sb', 'rb'],
    badgeText: 'SET/RST',
    subText: 'Latch',
    leftPins: ['SB', 'RB'],
    rightPins: ['Q', 'QB'],
    subcircuitTemplateId: 'set_reset_latch',
  }),
  makeBlockSymbol({
    id: 'regen_latch',
    displayName: 'Regenerative Latch',
    shortName: 'REGEN',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Clocked regenerative sense latch (editable transistor-level circuit)',
    keywords: ['regenerative', 'sense latch', 'dynamic latch'],
    badgeText: 'REGEN',
    subText: 'Latch',
    leftPins: ['INP', 'INN'],
    rightPins: ['OUTP', 'OUTN'],
    bottomPins: ['CLK'],
  }),
  makeBlockSymbol({
    id: 'diff_latch',
    displayName: 'Differential Latch',
    shortName: 'DLAT',
    category: 'latches',
    deviceClass: 'latch',
    referencePrefix: 'L',
    description: 'Differential CML / CMOS clocked latch (editable transistor-level circuit)',
    keywords: ['differential latch', 'cml', 'high speed'],
    badgeText: 'DIFF',
    subText: 'Latch',
    leftPins: ['DP', 'DN'],
    rightPins: ['QP', 'QN'],
    topPins: ['VDD'],
    bottomPins: ['CLK'],
  }),
];

export const DRAM_RESEARCH_SYMBOLS: ComponentDefinition[] = [
  makeBlockSymbol({
    id: 'dram_blsa',
    displayName: 'Conventional BLSA',
    shortName: 'BLSA',
    category: 'dram',
    deviceClass: 'dram',
    referencePrefix: 'SA',
    description: 'Conventional DRAM Bit-Line Sense Amplifier (descend to edit full 6T circuit)',
    keywords: ['dram', 'blsa', 'sense amplifier', 'bitline', 'sram'],
    badgeText: 'BLSA',
    subText: 'Conv.',
    halfW: 40,
    leftPins: ['BL', 'SAE'],
    rightPins: ['BLB', 'SAEB'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
    subcircuitTemplateId: 'dram_blsa',
  }),
  makeBlockSymbol({
    id: 'dram_ocsa',
    displayName: 'Offset-Cancel SA (OCSA)',
    shortName: 'OCSA',
    category: 'dram',
    deviceClass: 'dram',
    referencePrefix: 'SA',
    description: 'Offset-Cancellation Bit-Line Sense Amplifier (editable internal transistor circuit)',
    keywords: ['dram', 'ocsa', 'offset cancellation', 'sense amplifier'],
    badgeText: 'OCSA',
    subText: 'Offset-C',
    halfW: 40,
    leftPins: ['BL', 'OC', 'ISO'],
    rightPins: ['BLB', 'SAE', 'SAEB'],
    topPins: ['VDD'],
    bottomPins: ['GND'],
  }),
  makeBlockSymbol({
    id: 'dram_precharge',
    displayName: 'Precharge Circuit',
    shortName: 'PRECH',
    category: 'dram',
    deviceClass: 'dram',
    referencePrefix: 'PC',
    description: 'Bit-line precharge to VBLP (editable 2-MOSFET circuit)',
    keywords: ['dram', 'precharge', 'vblp', 'bitline'],
    badgeText: 'PRE',
    subText: 'Charge',
    leftPins: ['BL'],
    rightPins: ['BLB'],
    topPins: ['VBLP'],
    bottomPins: ['EQ'],
    subcircuitTemplateId: 'dram_precharge',
  }),
  makeBlockSymbol({
    id: 'dram_eq',
    displayName: 'Equalization Circuit',
    shortName: 'EQ',
    category: 'dram',
    deviceClass: 'dram',
    referencePrefix: 'EQ',
    description: '3-transistor DRAM bit-line precharge & equalization circuit (editable internal cell)',
    keywords: ['dram', 'equalization', 'eq', 'precharge', 'bitline'],
    badgeText: 'EQ',
    subText: 'BL/BLB',
    leftPins: ['BL'],
    rightPins: ['BLB'],
    topPins: ['VBLP'],
    bottomPins: ['EQ'],
    subcircuitTemplateId: 'dram_eq',
  }),
  makeBlockSymbol({
    id: 'dram_1t1c',
    displayName: 'DRAM 1T1C Cell',
    shortName: '1T1C',
    category: 'dram',
    deviceClass: 'dram',
    referencePrefix: 'CELL',
    description: 'Standard 1-Transistor 1-Capacitor DRAM memory cell (WL, BL, VPL; editable internal cell)',
    keywords: ['dram', '1t1c', 'memory cell', 'wordline', 'ccell'],
    badgeText: '1T1C',
    subText: 'Cell',
    leftPins: ['BL'],
    rightPins: ['SN'],
    topPins: ['WL'],
    bottomPins: ['VPL'],
    subcircuitTemplateId: 'dram_1t1c',
  }),
];
