import { describe, expect, it } from 'vitest';
import {
  COMPONENT_CATEGORIES,
  COMPONENT_LIBRARY,
  filterPrimitivesForStyle,
  formatInstanceParamSummary,
  getAllComponentDefinitions,
  getComponentDefinition,
  hasMosStyleVariants,
  resolveComponentGeometry,
  resolveInstanceSymbolStyle,
  shouldShowInstanceParams,
  syncCustomSymbols,
} from './symbols';
import { APP_VERSION } from '../appInfo';
import pkg from '../../package.json';
import {
  createSubcircuitCellFromTemplate,
  SUBCIRCUIT_TEMPLATE_IDS,
} from './subcircuitTemplates';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import { parseRazaviLabel } from './razaviTypography';

describe('Component Symbol Library', () => {
  it('provides all required first-version analog and CMOS components', () => {
    const requiredIds = [
      'nmos',
      'pmos',
      'nmos4',
      'pmos4',
      'npn',
      'pnp',
      'opamp',
      'opamp_diff',
      'ota',
      'comparator',
      'tgate',
      'mixer',
      'summer',
      'resistor',
      'capacitor',
      'inductor',
      'var_resistor',
      'var_capacitor',
      'transformer',
      'inv',
      'nand',
      'nor',
      'and',
      'or',
      'xor',
      'xnor',
      'buf',
      'tri_inv',
      'schmitt_inv',
      'dff',
      'mux2',
      'vsource',
      'ac_source',
      'isource',
      'vcvs',
      'vccs',
      'gnd',
      'vdd',
      'vss',
      'diode',
      'zener',
      'schottky',
      'switch',
      'switch_spdt',
      'clock',
      'in_port',
      'out_port',
      'bidir_port',
      'text',
    ];
    for (const id of requiredIds) {
      expect(getComponentDefinition(id), `Missing component ${id}`).toBeDefined();
    }
  });

  it('places all component pins strictly on 20-unit grid multiples', () => {
    for (const comp of COMPONENT_LIBRARY) {
      const geo = resolveComponentGeometry(comp, comp.defaultParameters);
      for (const pin of geo.pins) {
        expect(Math.abs(pin.position.x % 20), `${comp.id}.${pin.name}.x`).toBe(0);
        expect(Math.abs(pin.position.y % 20), `${comp.id}.${pin.name}.y`).toBe(0);
      }
    }
  });

  it('dynamically adjusts logic gate pins for 2, 3, and 4 inputs on grid', () => {
    for (const gateId of ['nand', 'nor', 'and', 'or', 'xor']) {
      const def = getComponentDefinition(gateId)!;
      for (const n of ['2', '3', '4']) {
        const geo = resolveComponentGeometry(def, { ...def.defaultParameters, inputs: n });
        expect(geo.pins.length).toBe(Number(n) + 1);
        expect(geo.pins[geo.pins.length - 1].name).toBe('Y');
        for (const pin of geo.pins) {
          expect(Math.abs(pin.position.x % 20)).toBe(0);
          expect(Math.abs(pin.position.y % 20)).toBe(0);
        }
      }
    }
  });

  it('aligns PMOS drain and NMOS drain vertically for clean CMOS stacks', () => {
    const pmos = getComponentDefinition('pmos')!;
    const nmos = getComponentDefinition('nmos')!;
    const pDrain = pmos.pins.find((p) => p.name === 'D')!;
    const nDrain = nmos.pins.find((p) => p.name === 'D')!;
    const pGate = pmos.pins.find((p) => p.name === 'G')!;
    const nGate = nmos.pins.find((p) => p.name === 'G')!;
    expect(pDrain.position.x).toBe(nDrain.position.x);
    expect(pGate.position.x).toBe(nGate.position.x);
  });

  it('formats Razavi textbook labels and explicit W/L=... sizing only when enabled', () => {
    expect(parseRazaviLabel('M1')).toEqual({ base: 'M', subscript: '1', italicBase: true });
    expect(parseRazaviLabel('VDD')).toEqual({ base: 'V', subscript: 'DD', italicBase: true });
    expect(parseRazaviLabel('VIN')).toEqual({ base: 'V', subscript: 'in', italicBase: true });
    expect(parseRazaviLabel('C_S')).toEqual({ base: 'C', subscript: 'S', italicBase: true });

    const nmos = getComponentDefinition('nmos')!;
    expect(
      formatInstanceParamSummary(nmos, { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' }),
    ).toBe('W/L = 2u/0.18u');
    expect(
      formatInstanceParamSummary(nmos, { model: 'NMOS', w: '4u', l: '0.25u', m: '2', nf: '4' }),
    ).toBe('W/L = 4u/0.25u, m=2, nf=4');

    // Clean Razavi mode hides MOSFET sizing by default until toggled
    expect(shouldShowInstanceParams(nmos, undefined, false)).toBe(false);
    expect(shouldShowInstanceParams(nmos, undefined, true)).toBe(true);
    expect(shouldShowInstanceParams(nmos, true, false)).toBe(true);
  });

  it('provides expanded unified symbol library across all 11 categories with consistent MOSFET geometry (Test A & E)', () => {
    // Pin exact built-in symbol count and version sync with package.json so docs never drift
    expect(COMPONENT_LIBRARY.length).toBe(99);
    expect(APP_VERSION).toBe(pkg.version);
    for (const cat of COMPONENT_CATEGORIES) {
      const count = COMPONENT_LIBRARY.filter((c) => c.category === cat.id).length;
      expect(count, `Category ${cat.id} should be populated`).toBeGreaterThan(0);
    }

    // Deduplicated library: no redundant nmos_plain / pmos_bubble / pmos4_bubble entries in catalog
    expect(COMPONENT_LIBRARY.some((c) => c.id === 'nmos_plain')).toBe(false);
    expect(COMPONENT_LIBRARY.some((c) => c.id === 'pmos_bubble')).toBe(false);
    expect(COMPONENT_LIBRARY.some((c) => c.id === 'pmos4_bubble')).toBe(false);

    // Key new research & analog block symbols exist
    for (const id of [
      'dep_nmos',
      'dep_pmos',
      'jfet_n',
      'jfet_p',
      'potentiometer',
      'pol_capacitor',
      'led',
      'inst_amp',
      'inv_amp',
      'noninv_amp',
      'gm_amp',
      'diff_comparator',
      'regen_comparator',
      'latch_comparator',
      'blk_cs',
      'blk_cg',
      'blk_cd',
      'blk_sf',
      'blk_diff_pair',
      'blk_curr_mirror',
      'blk_cascode',
      'blk_folded_cascode',
      'tgate_cmos',
      'nmos_pass',
      'pmos_pass',
      'cross_inv_latch',
      'sr_latch',
      'd_latch',
      'diff_latch',
      'dram_blsa',
      'dram_ocsa',
      'dram_precharge',
      'dram_eq',
      'dram_1t1c',
      'math_text',
    ]) {
      expect(getComponentDefinition(id), `Missing expanded symbol ${id}`).toBeDefined();
    }

    // Unified geometry: NMOS and PMOS share identical body dimensions and pin span
    const nmos = getComponentDefinition('nmos')!;
    const pmos = getComponentDefinition('pmos')!;
    expect(nmos.bounds.width).toBe(pmos.bounds.width);
    expect(nmos.bounds.height).toBe(pmos.bounds.height);

    // Custom symbol registration & cleanup
    syncCustomSymbols([
      {
        id: 'custom_test_bgr',
        displayName: 'Test Bandgap',
        shortName: 'BGR',
        category: 'building_blocks',
        referencePrefix: 'X',
        description: 'Custom test bandgap symbol',
        bounds: { x: -60, y: -40, width: 120, height: 80 },
        labelAnchor: { x: 0, y: -48 },
        pins: [
          { name: 'EN', position: { x: -60, y: 0 }, direction: 'west' },
          { name: 'VREF', position: { x: 60, y: 0 }, direction: 'east' },
        ],
        primitives: [{ kind: 'rect', x: -40, y: -40, width: 80, height: 80, fill: '#FFFFFF' }],
      },
    ]);
    expect(getComponentDefinition('custom_test_bgr')?.displayName).toBe('Test Bandgap');
    expect(getAllComponentDefinitions().some((c) => c.id === 'custom_test_bgr')).toBe(true);
    syncCustomSymbols([]);
  });

  it('links every hierarchical block only to a faithful, fully connected internal schematic (Test E)', () => {
    const linked = COMPONENT_LIBRARY.filter((d) => d.subcircuitTemplateId);
    expect(linked.length).toBeGreaterThanOrEqual(20);
    for (const def of linked) {
      const subCell = createSubcircuitCellFromTemplate(def.subcircuitTemplateId!, 'X1');
      expect(subCell, `${def.id} -> ${def.subcircuitTemplateId} must resolve`).not.toBeNull();
      if (!subCell) continue;
      const graph = computeConnectivity(subCell, getComponentDefinition);
      const errors = graph.diagnostics.filter((d) => d.severity === 'error');
      const floating = graph.diagnostics.filter((d) => d.code === 'FLOATING_PIN');
      expect(errors, `${def.id} internal schematic errors`).toEqual([]);
      expect(floating, `${def.id} internal schematic floating pins`).toEqual([]);
    }
    for (const id of SUBCIRCUIT_TEMPLATE_IDS) {
      expect(createSubcircuitCellFromTemplate(id, 'X1'), id).not.toBeNull();
    }
    // No silent fallback: unknown templates must not fabricate a plausible-looking circuit
    expect(createSubcircuitCellFromTemplate('blk_folded_cascode', 'X1')).toBeNull();
    expect(createSubcircuitCellFromTemplate('dram_ocsa', 'X1')).toBeNull();
    expect(getComponentDefinition('blk_folded_cascode')?.subcircuitTemplateId).toBeUndefined();
    expect(getComponentDefinition('dram_ocsa')?.subcircuitTemplateId).toBeUndefined();
  });

  it('implements topologically correct SR, gated SR, D-latch and cascode internals', () => {
    const pinNet = (cell: ReturnType<typeof createSubcircuitCellFromTemplate>, inst: string, pin: string) => {
      const g = computeConnectivity(cell!, getComponentDefinition);
      return { g, net: g.pinToNet[`${inst}:${pin}`] };
    };

    // NOR SR latch: Q drives U2.A, Q-bar drives U1.B, feedback wires cross once without joining
    const sr = createSubcircuitCellFromTemplate('sr_latch', 'X1')!;
    expect(sr.instances.filter((i) => i.componentId === 'nor')).toHaveLength(2);
    const { g: srG } = pinNet(sr, 'g1', 'Y');
    expect(srG.pinToNet['g1:Y']).toBe(srG.pinToNet['g2:A']);
    expect(srG.pinToNet['g2:Y']).toBe(srG.pinToNet['g1:B']);
    expect(srG.pinToNet['g1:Y']).not.toBe(srG.pinToNet['g2:Y']);
    expect(srG.crossings).toHaveLength(1);

    // Set-reset latch uses NAND gates; gated SR uses four NAND gates sharing EN
    const srn = createSubcircuitCellFromTemplate('set_reset_latch', 'X1')!;
    expect(srn.instances.filter((i) => i.componentId === 'nand')).toHaveLength(2);
    const gsr = createSubcircuitCellFromTemplate('gated_sr_latch', 'X1')!;
    const gsrG = computeConnectivity(gsr, getComponentDefinition);
    expect(gsr.instances.filter((i) => i.componentId === 'nand')).toHaveLength(4);
    expect(gsrG.pinToNet['g3:B']).toBe(gsrG.pinToNet['g4:A']);
    expect(gsrG.pinToNet['g3:Y']).toBe(gsrG.pinToNet['g1:A']);
    expect(gsrG.pinToNet['g4:Y']).toBe(gsrG.pinToNet['g2:B']);

    // TG D latch: TG1 conducts on EN, TG2 on EN-bar; INV3 generates EN-bar
    const dl = createSubcircuitCellFromTemplate('d_latch', 'X1')!;
    const dlG = computeConnectivity(dl, getComponentDefinition);
    const en = dlG.pinToNet['inv3:A'];
    const enb = dlG.pinToNet['inv3:Y'];
    expect(en).not.toBe(enb);
    expect(dlG.pinToNet['tg1:EN']).toBe(en);
    expect(dlG.pinToNet['tg1:ENB']).toBe(enb);
    expect(dlG.pinToNet['tg2:EN']).toBe(enb);
    expect(dlG.pinToNet['tg2:ENB']).toBe(en);
    expect(dlG.pinToNet['tg1:B']).toBe(dlG.pinToNet['inv1:A']);
    expect(dlG.pinToNet['tg2:A']).toBe(dlG.pinToNet['inv1:A']);
    expect(dlG.pinToNet['inv1:Y']).toBe(dlG.pinToNet['inv2:A']);
    expect(dlG.pinToNet['inv2:Y']).toBe(dlG.pinToNet['tg2:B']);

    // Cascode: M2 source drives M1 drain; output at M2 drain
    const cas = createSubcircuitCellFromTemplate('blk_cascode', 'X1')!;
    const casG = computeConnectivity(cas, getComponentDefinition);
    expect(casG.pinToNet['m2:S']).toBe(casG.pinToNet['m1:D']);
    expect(casG.pinToNet['m2:D']).toBe(casG.pinToNet['vout:P']);
    expect(casG.pinToNet['m1:S']).toBe(casG.pinToNet['gnd:GND']);
  });

  it('switches canonical MOSFET symbols cleanly between analog arrows and digital bubble/plain styles with legacy alias support', () => {
    const nmos = getComponentDefinition('nmos')!;
    const pmos = getComponentDefinition('pmos')!;
    const pmos4 = getComponentDefinition('pmos4')!;
    const nmos4 = getComponentDefinition('nmos4')!;
    const resistor = getComponentDefinition('resistor')!;

    // Only style-variant MOSFETs expose per-instance symbolStyle override
    expect(hasMosStyleVariants(nmos)).toBe(true);
    expect(hasMosStyleVariants(pmos)).toBe(true);
    expect(hasMosStyleVariants(pmos4)).toBe(true);
    expect(hasMosStyleVariants(nmos4)).toBe(false);
    expect(hasMosStyleVariants(resistor)).toBe(false);

    // Per-instance style overrides project style when set, otherwise inherits
    expect(resolveInstanceSymbolStyle(undefined, 'arrow')).toBe('arrow');
    expect(resolveInstanceSymbolStyle(undefined, 'bubble')).toBe('bubble');
    expect(resolveInstanceSymbolStyle('bubble', 'arrow')).toBe('bubble');
    expect(resolveInstanceSymbolStyle('arrow', 'bubble')).toBe('arrow');

    // Legacy IDs resolve safely to canonical symbols so older schematics never fail lookup
    expect(getComponentDefinition('nmos_plain')?.id).toBe('nmos');
    expect(getComponentDefinition('pmos_bubble')?.id).toBe('pmos');
    expect(getComponentDefinition('pmos4_bubble')?.id).toBe('pmos4');

    // Project/instance pmosStyle switches canonical 3T NMOS and PMOS symmetrically:
    // - 'arrow': both have source arrows, no gate bubble
    // - 'bubble': digital pair — PMOS shows gate bubble without arrow, NMOS hides source arrow
    // - 'both': PMOS shows both bubble and arrow, NMOS shows source arrow
    const nmosArrow = filterPrimitivesForStyle(nmos.primitives, 'arrow');
    expect(nmosArrow.some((p) => p.kind === 'polygon')).toBe(true);
    const nmosBubbleMode = filterPrimitivesForStyle(nmos.primitives, 'bubble');
    expect(nmosBubbleMode.some((p) => p.kind === 'polygon')).toBe(false);
    const nmosBoth = filterPrimitivesForStyle(nmos.primitives, 'both');
    expect(nmosBoth.some((p) => p.kind === 'polygon')).toBe(true);

    const arrowPrims = filterPrimitivesForStyle(pmos.primitives, 'arrow');
    expect(arrowPrims.some((p) => p.kind === 'circle')).toBe(false);
    expect(arrowPrims.some((p) => p.kind === 'polygon')).toBe(true);

    const bubblePrims = filterPrimitivesForStyle(pmos.primitives, 'bubble');
    expect(bubblePrims.some((p) => p.kind === 'circle')).toBe(true);
    expect(bubblePrims.some((p) => p.kind === 'polygon')).toBe(false);

    const bothPrims = filterPrimitivesForStyle(pmos.primitives, 'both');
    expect(bothPrims.some((p) => p.kind === 'circle')).toBe(true);
    expect(bothPrims.some((p) => p.kind === 'polygon')).toBe(true);

    // 4T PMOS toggles gate bubble cleanly while keeping its bulk diode arrow
    const pmos4Arrow = filterPrimitivesForStyle(pmos4.primitives, 'arrow');
    expect(pmos4Arrow.some((p) => p.kind === 'circle')).toBe(false);
    expect(pmos4Arrow.some((p) => p.kind === 'polygon')).toBe(true);
    const pmos4Bubble = filterPrimitivesForStyle(pmos4.primitives, 'bubble');
    expect(pmos4Bubble.some((p) => p.kind === 'circle')).toBe(true);
    expect(pmos4Bubble.some((p) => p.kind === 'polygon')).toBe(true);
  });
});
