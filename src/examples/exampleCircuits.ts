import {
  Cell,
  ComponentInstance,
  CURRENT_SCHEMA_VERSION,
  Junction,
  NetLabel,
  Project,
  PROJECT_FORMAT,
  Rotation,
  Wire,
} from '../model/types';
import {
  buildPageSettings,
  createDefaultProjectSettings,
} from '../model/projectFactory';
import { getComponentDefinition } from '../library/symbols';
import { computeConnectivity } from '../connectivity/connectivityEngine';

function inst(
  id: string,
  name: string,
  componentId: string,
  x: number,
  y: number,
  opts: {
    rotation?: Rotation;
    mirrorX?: boolean;
    mirrorY?: boolean;
    params?: Record<string, string>;
    showParameters?: boolean;
    color?: string;
  } = {},
): ComponentInstance {
  const def = getComponentDefinition(componentId)!;
  return {
    id,
    name,
    componentId,
    position: { x, y },
    rotation: opts.rotation ?? 0,
    mirrorX: opts.mirrorX ?? false,
    mirrorY: opts.mirrorY ?? false,
    parameters: { ...def.defaultParameters, ...(opts.params ?? {}) },
    customParameters: [],
    showParameters: opts.showParameters,
    color: opts.color,
  };
}

function buildExampleProject(
  id: string,
  name: string,
  description: string,
  cellName: string,
  instances: ComponentInstance[],
  wires: Wire[],
  junctions: Junction[],
  labels: NetLabel[],
): Project {
  const cell: Cell = {
    id: `${id}_cell`,
    name: cellName,
    page: buildPageSettings('free', 'landscape'),
    viewport: { panX: -60, panY: -40, zoom: 1.1 },
    instances,
    wires,
    junctions,
    labels,
    nets: [],
  };
  const graph = computeConnectivity(cell, getComponentDefinition);
  cell.nets = graph.nets;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    format: PROJECT_FORMAT,
    id,
    name,
    description,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    activeCellId: cell.id,
    cells: [cell],
    customSymbols: [],
    settings: createDefaultProjectSettings(),
  };
}

/** 1. Classic Razavi CMOS Inverter */
export function createCmosInverterExample(): Project {
  const instances: ComponentInstance[] = [
    inst('m1', 'M1', 'pmos', 220, 140, { params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m2', 'M2', 'nmos', 220, 280, { params: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' } }),
    inst('vdd1', 'VDD1', 'vdd', 240, 80, { params: { netName: 'VDD' } }),
    inst('gnd1', 'GND1', 'gnd', 240, 340, { params: { netName: 'GND' } }),
    inst('in1', 'IN1', 'in_port', 60, 200, { params: { netName: 'VIN' } }),
    inst('out1', 'OUT1', 'out_port', 380, 200, { params: { netName: 'VOUT' } }),
    inst('t1', 'TXT1', 'text', 220, 20, { params: { text: 'CMOS Inverter', fontSize: '15' } }),
  ];

  const junctions: Junction[] = [
    { id: 'j_in', position: { x: 140, y: 200 }, explicit: true },
    { id: 'j_out', position: { x: 240, y: 200 }, explicit: true },
  ];

  const wires: Wire[] = [
    // Input VIN -> j_in -> M1.G and M2.G
    {
      id: 'w_in_src',
      points: [{ x: 80, y: 200 }, { x: 140, y: 200 }],
      startPin: { instanceId: 'in1', pinName: 'P' },
      endJunctionId: 'j_in',
    },
    {
      id: 'w_in_p',
      points: [{ x: 140, y: 200 }, { x: 140, y: 140 }, { x: 180, y: 140 }],
      startJunctionId: 'j_in',
      endPin: { instanceId: 'm1', pinName: 'G' },
    },
    {
      id: 'w_in_n',
      points: [{ x: 140, y: 200 }, { x: 140, y: 280 }, { x: 180, y: 280 }],
      startJunctionId: 'j_in',
      endPin: { instanceId: 'm2', pinName: 'G' },
    },
    // Output drain stack M1.D -> j_out -> M2.D & OUT1
    {
      id: 'w_out_p',
      points: [{ x: 240, y: 180 }, { x: 240, y: 200 }],
      startPin: { instanceId: 'm1', pinName: 'D' },
      endJunctionId: 'j_out',
    },
    {
      id: 'w_out_n',
      points: [{ x: 240, y: 200 }, { x: 240, y: 240 }],
      startJunctionId: 'j_out',
      endPin: { instanceId: 'm2', pinName: 'D' },
    },
    {
      id: 'w_out_port',
      points: [{ x: 240, y: 200 }, { x: 360, y: 200 }],
      startJunctionId: 'j_out',
      endPin: { instanceId: 'out1', pinName: 'P' },
    },
  ];

  return buildExampleProject(
    'ex_cmos_inverter',
    'CMOS Inverter',
    'Standard complementary CMOS inverter with PMOS pull-up (W=2u) and NMOS pull-down (W=1u).',
    'cmos_inverter',
    instances,
    wires,
    junctions,
    [],
  );
}

/** 2. CMOS 2-Input NAND Gate */
export function createCmosNandExample(): Project {
  const instances: ComponentInstance[] = [
    // Parallel PMOS pull-up
    inst('m1', 'M1', 'pmos', 180, 120, { params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m2', 'M2', 'pmos', 340, 120, { params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    // Series NMOS pull-down
    inst('m3', 'M3', 'nmos', 240, 260, { params: { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m4', 'M4', 'nmos', 240, 360, { params: { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    // Supplies & Ports
    inst('vdd1', 'VDD1', 'vdd', 260, 40, { params: { netName: 'VDD' } }),
    inst('gnd1', 'GND1', 'gnd', 260, 420, { params: { netName: 'GND' } }),
    inst('in_a', 'IN_A', 'in_port', 60, 120, { params: { netName: 'A' } }),
    inst('in_b', 'IN_B', 'in_port', 60, 360, { params: { netName: 'B' } }),
    inst('out_y', 'OUT_Y', 'out_port', 460, 200, { params: { netName: 'Y' } }),
    inst('t1', 'TXT1', 'text', 260, 0, { params: { text: 'CMOS 2-Input NAND Gate', fontSize: '15' } }),
  ];

  const junctions: Junction[] = [
    { id: 'j_vdd', position: { x: 260, y: 60 }, explicit: true },
    { id: 'j_a', position: { x: 100, y: 120 }, explicit: true },
    { id: 'j_y1', position: { x: 260, y: 200 }, explicit: true },
    { id: 'j_y2', position: { x: 360, y: 200 }, explicit: true },
  ];

  const wires: Wire[] = [
    // VDD rail to M1.S (200,80) and M2.S (360,80)
    {
      id: 'w_vdd_l',
      points: [{ x: 260, y: 60 }, { x: 200, y: 60 }, { x: 200, y: 80 }],
      startJunctionId: 'j_vdd',
      endPin: { instanceId: 'm1', pinName: 'S' },
    },
    {
      id: 'w_vdd_r',
      points: [{ x: 260, y: 60 }, { x: 360, y: 60 }, { x: 360, y: 80 }],
      startJunctionId: 'j_vdd',
      endPin: { instanceId: 'm2', pinName: 'S' },
    },
    // Input A -> M1.G (140,120) and M3.G (200,260)
    {
      id: 'w_a_in',
      points: [{ x: 80, y: 120 }, { x: 100, y: 120 }],
      startPin: { instanceId: 'in_a', pinName: 'P' },
      endJunctionId: 'j_a',
    },
    {
      id: 'w_a_m1',
      points: [{ x: 100, y: 120 }, { x: 140, y: 120 }],
      startJunctionId: 'j_a',
      endPin: { instanceId: 'm1', pinName: 'G' },
    },
    {
      id: 'w_a_m3',
      points: [{ x: 100, y: 120 }, { x: 100, y: 260 }, { x: 200, y: 260 }],
      startJunctionId: 'j_a',
      endPin: { instanceId: 'm3', pinName: 'G' },
    },
    // Input B -> M4.G (200,360) and label B on M2.G (300,120)
    {
      id: 'w_b_m4',
      points: [{ x: 80, y: 360 }, { x: 200, y: 360 }],
      startPin: { instanceId: 'in_b', pinName: 'P' },
      endPin: { instanceId: 'm4', pinName: 'G' },
    },
    {
      id: 'w_b_m2',
      points: [{ x: 280, y: 120 }, { x: 300, y: 120 }],
      endPin: { instanceId: 'm2', pinName: 'G' },
    },
    // Output Y bus: M1.D (200,160), M2.D (360,160), M3.D (260,220), OUT_Y (440,200)
    {
      id: 'w_y_m1',
      points: [{ x: 200, y: 160 }, { x: 200, y: 200 }, { x: 260, y: 200 }],
      startPin: { instanceId: 'm1', pinName: 'D' },
      endJunctionId: 'j_y1',
    },
    {
      id: 'w_y_m3',
      points: [{ x: 260, y: 200 }, { x: 260, y: 220 }],
      startJunctionId: 'j_y1',
      endPin: { instanceId: 'm3', pinName: 'D' },
    },
    {
      id: 'w_y_mid',
      points: [{ x: 260, y: 200 }, { x: 360, y: 200 }],
      startJunctionId: 'j_y1',
      endJunctionId: 'j_y2',
    },
    {
      id: 'w_y_m2',
      points: [{ x: 360, y: 160 }, { x: 360, y: 200 }],
      startPin: { instanceId: 'm2', pinName: 'D' },
      endJunctionId: 'j_y2',
    },
    {
      id: 'w_y_out',
      points: [{ x: 360, y: 200 }, { x: 440, y: 200 }],
      startJunctionId: 'j_y2',
      endPin: { instanceId: 'out_y', pinName: 'P' },
    },
    // Series NMOS link M3.S (260,300) -> M4.D (260,320)
    {
      id: 'w_n_series',
      points: [{ x: 260, y: 300 }, { x: 260, y: 320 }],
      startPin: { instanceId: 'm3', pinName: 'S' },
      endPin: { instanceId: 'm4', pinName: 'D' },
    },
  ];

  const labels: NetLabel[] = [
    { id: 'lbl_b_m2', name: 'B', position: { x: 280, y: 120 }, rotation: 0, wireId: 'w_b_m2' },
  ];

  return buildExampleProject(
    'ex_cmos_nand',
    'CMOS 2-Input NAND',
    'Static CMOS 2-input NAND gate with parallel PMOS pull-up and series NMOS pull-down.',
    'cmos_nand2',
    instances,
    wires,
    junctions,
    labels,
  );
}

/** 3. CMOS 2-Input NOR Gate */
export function createCmosNorExample(): Project {
  const instances: ComponentInstance[] = [
    // Series PMOS pull-up
    inst('m1', 'M1', 'pmos', 240, 100, { params: { model: 'PMOS', w: '4u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m2', 'M2', 'pmos', 240, 200, { params: { model: 'PMOS', w: '4u', l: '0.18u', m: '1', nf: '1' } }),
    // Parallel NMOS pull-down
    inst('m3', 'M3', 'nmos', 180, 340, { params: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m4', 'M4', 'nmos', 340, 340, { params: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' } }),
    // Supplies & Ports
    inst('vdd1', 'VDD1', 'vdd', 260, 40, { params: { netName: 'VDD' } }),
    inst('gnd1', 'GND1', 'gnd', 260, 420, { params: { netName: 'GND' } }),
    inst('in_a', 'IN_A', 'in_port', 60, 100, { params: { netName: 'A' } }),
    inst('in_b', 'IN_B', 'in_port', 60, 200, { params: { netName: 'B' } }),
    inst('out_y', 'OUT_Y', 'out_port', 460, 260, { params: { netName: 'Y' } }),
    inst('t1', 'TXT1', 'text', 260, 0, { params: { text: 'CMOS 2-Input NOR Gate', fontSize: '15' } }),
  ];

  const junctions: Junction[] = [
    { id: 'j_a', position: { x: 100, y: 100 }, explicit: true },
    { id: 'j_y1', position: { x: 260, y: 260 }, explicit: true },
    { id: 'j_y2', position: { x: 360, y: 260 }, explicit: true },
    { id: 'j_gnd', position: { x: 260, y: 400 }, explicit: true },
  ];

  const wires: Wire[] = [
    // Series PMOS link M1.D (260,140) -> M2.S (260,160)
    {
      id: 'w_p_series',
      points: [{ x: 260, y: 140 }, { x: 260, y: 160 }],
      startPin: { instanceId: 'm1', pinName: 'D' },
      endPin: { instanceId: 'm2', pinName: 'S' },
    },
    // Input A -> M1.G (200,100) and M3.G (140,340)
    {
      id: 'w_a_in',
      points: [{ x: 80, y: 100 }, { x: 100, y: 100 }],
      startPin: { instanceId: 'in_a', pinName: 'P' },
      endJunctionId: 'j_a',
    },
    {
      id: 'w_a_m1',
      points: [{ x: 100, y: 100 }, { x: 200, y: 100 }],
      startJunctionId: 'j_a',
      endPin: { instanceId: 'm1', pinName: 'G' },
    },
    {
      id: 'w_a_m3',
      points: [{ x: 100, y: 100 }, { x: 100, y: 340 }, { x: 140, y: 340 }],
      startJunctionId: 'j_a',
      endPin: { instanceId: 'm3', pinName: 'G' },
    },
    // Input B -> M2.G (200,200) and label B on M4.G (300,340)
    {
      id: 'w_b_m2',
      points: [{ x: 80, y: 200 }, { x: 200, y: 200 }],
      startPin: { instanceId: 'in_b', pinName: 'P' },
      endPin: { instanceId: 'm2', pinName: 'G' },
    },
    {
      id: 'w_b_m4',
      points: [{ x: 280, y: 340 }, { x: 300, y: 340 }],
      endPin: { instanceId: 'm4', pinName: 'G' },
    },
    // Output Y bus: M2.D (260,240), M3.D (200,300), M4.D (360,300), OUT_Y (440,260)
    {
      id: 'w_y_m2',
      points: [{ x: 260, y: 240 }, { x: 260, y: 260 }],
      startPin: { instanceId: 'm2', pinName: 'D' },
      endJunctionId: 'j_y1',
    },
    {
      id: 'w_y_m3',
      points: [{ x: 200, y: 300 }, { x: 200, y: 260 }, { x: 260, y: 260 }],
      startPin: { instanceId: 'm3', pinName: 'D' },
      endJunctionId: 'j_y1',
    },
    {
      id: 'w_y_mid',
      points: [{ x: 260, y: 260 }, { x: 360, y: 260 }],
      startJunctionId: 'j_y1',
      endJunctionId: 'j_y2',
    },
    {
      id: 'w_y_m4',
      points: [{ x: 360, y: 300 }, { x: 360, y: 260 }],
      startPin: { instanceId: 'm4', pinName: 'D' },
      endJunctionId: 'j_y2',
    },
    {
      id: 'w_y_out',
      points: [{ x: 360, y: 260 }, { x: 440, y: 260 }],
      startJunctionId: 'j_y2',
      endPin: { instanceId: 'out_y', pinName: 'P' },
    },
    // GND rail to M3.S (200,380) and M4.S (360,380)
    {
      id: 'w_gnd_l',
      points: [{ x: 200, y: 380 }, { x: 200, y: 400 }, { x: 260, y: 400 }],
      startPin: { instanceId: 'm3', pinName: 'S' },
      endJunctionId: 'j_gnd',
    },
    {
      id: 'w_gnd_r',
      points: [{ x: 260, y: 400 }, { x: 360, y: 400 }, { x: 360, y: 380 }],
      startJunctionId: 'j_gnd',
      endPin: { instanceId: 'm4', pinName: 'S' },
    },
  ];

  const labels: NetLabel[] = [
    { id: 'lbl_b_m4', name: 'B', position: { x: 280, y: 340 }, rotation: 0, wireId: 'w_b_m4' },
  ];

  return buildExampleProject(
    'ex_cmos_nor',
    'CMOS 2-Input NOR',
    'Static CMOS 2-input NOR gate with series PMOS pull-up and parallel NMOS pull-down.',
    'cmos_nor2',
    instances,
    wires,
    junctions,
    labels,
  );
}

/** 4. Cross-Coupled CMOS Latch (Razavi Textbook Symmetry) */
export function createCrossCoupledLatchExample(): Project {
  const instances: ComponentInstance[] = [
    // Left inverter (mirrored horizontally so gates face inward!)
    inst('m1', 'M1', 'pmos', 180, 140, { mirrorX: true, params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m2', 'M2', 'nmos', 180, 300, { mirrorX: true, params: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' } }),
    // Right inverter (standard orientation so gates face inward!)
    inst('m3', 'M3', 'pmos', 380, 140, { params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m4', 'M4', 'nmos', 380, 300, { params: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' } }),
    // Shared rails
    inst('vdd1', 'VDD1', 'vdd', 280, 60, { params: { netName: 'VDD' } }),
    inst('gnd1', 'GND1', 'gnd', 280, 380, { params: { netName: 'GND' } }),
    // Output ports Q (left) and QB (right)
    inst('out_q', 'OUT_Q', 'out_port', 80, 220, { mirrorX: true, params: { netName: 'Q' } }),
    inst('out_qb', 'OUT_QB', 'out_port', 480, 220, { params: { netName: 'QB' } }),
    inst('t1', 'TXT1', 'text', 280, 10, { params: { text: 'Cross-Coupled CMOS Latch', fontSize: '15' } }),
  ];

  // Key pin coordinates:
  // M1 (mirrorX @ 180,140): G=(220,140), S=(160,100), D=(160,180)
  // M2 (mirrorX @ 180,300): G=(220,300), D=(160,260), S=(160,340)
  // M3 (normal  @ 380,140): G=(340,140), S=(400,100), D=(400,180)
  // M4 (normal  @ 380,300): G=(340,300), D=(400,260), S=(400,340)
  // OUT_Q (mirrorX @ 80,220): P=(100,220)
  // OUT_QB (normal @ 480,220): P=(460,220)

  const junctions: Junction[] = [
    { id: 'j_vdd', position: { x: 280, y: 80 }, explicit: true },
    { id: 'j_gnd', position: { x: 280, y: 360 }, explicit: true },
    { id: 'j_q_cross', position: { x: 160, y: 200 }, explicit: true },
    { id: 'j_q_port', position: { x: 160, y: 220 }, explicit: true },
    { id: 'j_qb_port', position: { x: 400, y: 220 }, explicit: true },
    { id: 'j_qb_cross', position: { x: 400, y: 240 }, explicit: true },
    { id: 'j_gl', position: { x: 240, y: 240 }, explicit: true },
    { id: 'j_gr', position: { x: 320, y: 200 }, explicit: true },
  ];

  const wires: Wire[] = [
    // VDD rail
    {
      id: 'w_vdd_l',
      points: [{ x: 280, y: 80 }, { x: 160, y: 80 }, { x: 160, y: 100 }],
      startJunctionId: 'j_vdd',
      endPin: { instanceId: 'm1', pinName: 'S' },
    },
    {
      id: 'w_vdd_r',
      points: [{ x: 280, y: 80 }, { x: 400, y: 80 }, { x: 400, y: 100 }],
      startJunctionId: 'j_vdd',
      endPin: { instanceId: 'm3', pinName: 'S' },
    },
    // GND rail
    {
      id: 'w_gnd_l',
      points: [{ x: 160, y: 340 }, { x: 160, y: 360 }, { x: 280, y: 360 }],
      startPin: { instanceId: 'm2', pinName: 'S' },
      endJunctionId: 'j_gnd',
    },
    {
      id: 'w_gnd_r',
      points: [{ x: 280, y: 360 }, { x: 400, y: 360 }, { x: 400, y: 340 }],
      startJunctionId: 'j_gnd',
      endPin: { instanceId: 'm4', pinName: 'S' },
    },
    // Left drain column Q (x=160)
    {
      id: 'w_q_top',
      points: [{ x: 160, y: 180 }, { x: 160, y: 200 }],
      startPin: { instanceId: 'm1', pinName: 'D' },
      endJunctionId: 'j_q_cross',
    },
    {
      id: 'w_q_mid',
      points: [{ x: 160, y: 200 }, { x: 160, y: 220 }],
      startJunctionId: 'j_q_cross',
      endJunctionId: 'j_q_port',
    },
    {
      id: 'w_q_bot',
      points: [{ x: 160, y: 220 }, { x: 160, y: 260 }],
      startJunctionId: 'j_q_port',
      endPin: { instanceId: 'm2', pinName: 'D' },
    },
    {
      id: 'w_q_out',
      points: [{ x: 160, y: 220 }, { x: 100, y: 220 }],
      startJunctionId: 'j_q_port',
      endPin: { instanceId: 'out_q', pinName: 'P' },
    },
    // Right drain column QB (x=400)
    {
      id: 'w_qb_top',
      points: [{ x: 400, y: 180 }, { x: 400, y: 220 }],
      startPin: { instanceId: 'm3', pinName: 'D' },
      endJunctionId: 'j_qb_port',
    },
    {
      id: 'w_qb_mid',
      points: [{ x: 400, y: 220 }, { x: 400, y: 240 }],
      startJunctionId: 'j_qb_port',
      endJunctionId: 'j_qb_cross',
    },
    {
      id: 'w_qb_bot',
      points: [{ x: 400, y: 240 }, { x: 400, y: 260 }],
      startJunctionId: 'j_qb_cross',
      endPin: { instanceId: 'm4', pinName: 'D' },
    },
    {
      id: 'w_qb_out',
      points: [{ x: 400, y: 220 }, { x: 460, y: 220 }],
      startJunctionId: 'j_qb_port',
      endPin: { instanceId: 'out_qb', pinName: 'P' },
    },
    // Left gate column (x=240): M1.G (220,140) <-> j_gl (240,240) <-> M2.G (220,300)
    {
      id: 'w_gl_top',
      points: [{ x: 220, y: 140 }, { x: 240, y: 140 }, { x: 240, y: 240 }],
      startPin: { instanceId: 'm1', pinName: 'G' },
      endJunctionId: 'j_gl',
    },
    {
      id: 'w_gl_bot',
      points: [{ x: 240, y: 240 }, { x: 240, y: 300 }, { x: 220, y: 300 }],
      startJunctionId: 'j_gl',
      endPin: { instanceId: 'm2', pinName: 'G' },
    },
    // Right gate column (x=320): M3.G (340,140) <-> j_gr (320,200) <-> M4.G (340,300)
    {
      id: 'w_gr_top',
      points: [{ x: 340, y: 140 }, { x: 320, y: 140 }, { x: 320, y: 200 }],
      startPin: { instanceId: 'm3', pinName: 'G' },
      endJunctionId: 'j_gr',
    },
    {
      id: 'w_gr_bot',
      points: [{ x: 320, y: 200 }, { x: 320, y: 300 }, { x: 340, y: 300 }],
      startJunctionId: 'j_gr',
      endPin: { instanceId: 'm4', pinName: 'G' },
    },
    // Cross-coupling wires (pure non-connecting crossings at (240,200) and (320,240)!)
    {
      id: 'w_cross_q_to_gr',
      points: [{ x: 160, y: 200 }, { x: 320, y: 200 }],
      startJunctionId: 'j_q_cross',
      endJunctionId: 'j_gr',
    },
    {
      id: 'w_cross_qb_to_gl',
      points: [{ x: 400, y: 240 }, { x: 240, y: 240 }],
      startJunctionId: 'j_qb_cross',
      endJunctionId: 'j_gl',
    },
  ];

  return buildExampleProject(
    'ex_cross_coupled_latch',
    'Cross-Coupled CMOS Latch',
    'Symmetric back-to-back CMOS latch with mirrored input stage and non-connecting cross-coupled feedback lines.',
    'cross_coupled_latch',
    instances,
    wires,
    junctions,
    [],
  );
}

/** 5. Conventional BLSA (Voltage-Latched Bit-Line Sense Amplifier) */
export function createConventionalBlsaExample(): Project {
  const instances: ComponentInstance[] = [
    // PMOS Header Switch M5 (enable SAEB)
    inst('m5', 'M5', 'pmos', 260, 80, { params: { model: 'PMOS', w: '4u', l: '0.18u', m: '1', nf: '1' } }),
    inst('vdd1', 'VDD1', 'vdd', 280, 20, { params: { netName: 'VDD' } }),
    inst('in_saeb', 'IN_SAEB', 'in_port', 160, 80, { params: { netName: 'SAEB' } }),

    // Cross-Coupled Latch Core (M1/M2 PMOS, M3/M4 NMOS)
    inst('m1', 'M1', 'pmos', 180, 200, { mirrorX: true, params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m2', 'M2', 'pmos', 380, 200, { params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m3', 'M3', 'nmos', 180, 360, { mirrorX: true, params: { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),
    inst('m4', 'M4', 'nmos', 380, 360, { params: { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' } }),

    // NMOS Tail Footer Switch M6 (enable SAE)
    inst('m6', 'M6', 'nmos', 260, 480, { params: { model: 'NMOS', w: '4u', l: '0.18u', m: '1', nf: '1' } }),
    inst('gnd1', 'GND1', 'gnd', 280, 540, { params: { netName: 'GND' } }),
    inst('in_sae', 'IN_SAE', 'in_port', 160, 480, { params: { netName: 'SAE' } }),

    // Bitline Ports BL & BLB
    inst('port_bl', 'PORT_BL', 'out_port', 80, 280, { mirrorX: true, params: { netName: 'BL' } }),
    inst('port_blb', 'PORT_BLB', 'out_port', 480, 280, { params: { netName: 'BLB' } }),

    // Title Annotation
    inst('t1', 'TXT1', 'text', 280, -30, {
      params: { text: 'Conventional Bit-Line Sense Amplifier (BLSA)', fontSize: '15' },
    }),
  ];

  // Key pin coordinates:
  // M5 @ (260,80):  G=(220,80), S=(280,40) abuts VDD1, D=(280,120) -> SAP
  // M1 (mirrorX @ 180,200): G=(220,200), S=(160,160), D=(160,240)
  // M2 (normal  @ 380,200): G=(340,200), S=(400,160), D=(400,240)
  // M3 (mirrorX @ 180,360): G=(220,360), D=(160,320), S=(160,400)
  // M4 (normal  @ 380,360): G=(340,360), D=(400,320), S=(400,400)
  // M6 @ (260,480): G=(220,480), D=(280,440) -> SAN, S=(280,520) abuts GND1

  const junctions: Junction[] = [
    { id: 'j_sap', position: { x: 280, y: 140 }, explicit: true },
    { id: 'j_san', position: { x: 280, y: 420 }, explicit: true },
    { id: 'j_bl_cross', position: { x: 160, y: 260 }, explicit: true },
    { id: 'j_bl_port', position: { x: 160, y: 280 }, explicit: true },
    { id: 'j_blb_port', position: { x: 400, y: 280 }, explicit: true },
    { id: 'j_blb_cross', position: { x: 400, y: 300 }, explicit: true },
    { id: 'j_gl', position: { x: 240, y: 300 }, explicit: true },
    { id: 'j_gr', position: { x: 320, y: 260 }, explicit: true },
  ];

  const wires: Wire[] = [
    // SAEB & SAE enable gates
    {
      id: 'w_saeb',
      points: [{ x: 180, y: 80 }, { x: 220, y: 80 }],
      startPin: { instanceId: 'in_saeb', pinName: 'P' },
      endPin: { instanceId: 'm5', pinName: 'G' },
    },
    {
      id: 'w_sae',
      points: [{ x: 180, y: 480 }, { x: 220, y: 480 }],
      startPin: { instanceId: 'in_sae', pinName: 'P' },
      endPin: { instanceId: 'm6', pinName: 'G' },
    },
    // SAP virtual rail (M5.D -> j_sap -> M1.S & M2.S)
    {
      id: 'w_sap_src',
      points: [{ x: 280, y: 120 }, { x: 280, y: 140 }],
      startPin: { instanceId: 'm5', pinName: 'D' },
      endJunctionId: 'j_sap',
    },
    {
      id: 'w_sap_l',
      points: [{ x: 280, y: 140 }, { x: 160, y: 140 }, { x: 160, y: 160 }],
      startJunctionId: 'j_sap',
      endPin: { instanceId: 'm1', pinName: 'S' },
    },
    {
      id: 'w_sap_r',
      points: [{ x: 280, y: 140 }, { x: 400, y: 140 }, { x: 400, y: 160 }],
      startJunctionId: 'j_sap',
      endPin: { instanceId: 'm2', pinName: 'S' },
    },
    // SAN virtual rail (M6.D -> j_san -> M3.S & M4.S)
    {
      id: 'w_san_src',
      points: [{ x: 280, y: 440 }, { x: 280, y: 420 }],
      startPin: { instanceId: 'm6', pinName: 'D' },
      endJunctionId: 'j_san',
    },
    {
      id: 'w_san_l',
      points: [{ x: 160, y: 400 }, { x: 160, y: 420 }, { x: 280, y: 420 }],
      startPin: { instanceId: 'm3', pinName: 'S' },
      endJunctionId: 'j_san',
    },
    {
      id: 'w_san_r',
      points: [{ x: 280, y: 420 }, { x: 400, y: 420 }, { x: 400, y: 400 }],
      startJunctionId: 'j_san',
      endPin: { instanceId: 'm4', pinName: 'S' },
    },
    // Left Bitline column BL (x=160)
    {
      id: 'w_bl_top',
      points: [{ x: 160, y: 240 }, { x: 160, y: 260 }],
      startPin: { instanceId: 'm1', pinName: 'D' },
      endJunctionId: 'j_bl_cross',
    },
    {
      id: 'w_bl_mid',
      points: [{ x: 160, y: 260 }, { x: 160, y: 280 }],
      startJunctionId: 'j_bl_cross',
      endJunctionId: 'j_bl_port',
    },
    {
      id: 'w_bl_bot',
      points: [{ x: 160, y: 280 }, { x: 160, y: 320 }],
      startJunctionId: 'j_bl_port',
      endPin: { instanceId: 'm3', pinName: 'D' },
    },
    {
      id: 'w_bl_out',
      points: [{ x: 160, y: 280 }, { x: 100, y: 280 }],
      startJunctionId: 'j_bl_port',
      endPin: { instanceId: 'port_bl', pinName: 'P' },
    },
    // Right Bitline column BLB (x=400)
    {
      id: 'w_blb_top',
      points: [{ x: 400, y: 240 }, { x: 400, y: 280 }],
      startPin: { instanceId: 'm2', pinName: 'D' },
      endJunctionId: 'j_blb_port',
    },
    {
      id: 'w_blb_mid',
      points: [{ x: 400, y: 280 }, { x: 400, y: 300 }],
      startJunctionId: 'j_blb_port',
      endJunctionId: 'j_blb_cross',
    },
    {
      id: 'w_blb_bot',
      points: [{ x: 400, y: 300 }, { x: 400, y: 320 }],
      startJunctionId: 'j_blb_cross',
      endPin: { instanceId: 'm4', pinName: 'D' },
    },
    {
      id: 'w_blb_out',
      points: [{ x: 400, y: 280 }, { x: 460, y: 280 }],
      startJunctionId: 'j_blb_port',
      endPin: { instanceId: 'port_blb', pinName: 'P' },
    },
    // Left gate column (x=240)
    {
      id: 'w_gl_top',
      points: [{ x: 220, y: 200 }, { x: 240, y: 200 }, { x: 240, y: 300 }],
      startPin: { instanceId: 'm1', pinName: 'G' },
      endJunctionId: 'j_gl',
    },
    {
      id: 'w_gl_bot',
      points: [{ x: 240, y: 300 }, { x: 240, y: 360 }, { x: 220, y: 360 }],
      startJunctionId: 'j_gl',
      endPin: { instanceId: 'm3', pinName: 'G' },
    },
    // Right gate column (x=320)
    {
      id: 'w_gr_top',
      points: [{ x: 340, y: 200 }, { x: 320, y: 200 }, { x: 320, y: 260 }],
      startPin: { instanceId: 'm2', pinName: 'G' },
      endJunctionId: 'j_gr',
    },
    {
      id: 'w_gr_bot',
      points: [{ x: 320, y: 260 }, { x: 320, y: 360 }, { x: 340, y: 360 }],
      startJunctionId: 'j_gr',
      endPin: { instanceId: 'm4', pinName: 'G' },
    },
    // Cross-coupling lines
    {
      id: 'w_bl_to_gr',
      points: [{ x: 160, y: 260 }, { x: 320, y: 260 }],
      startJunctionId: 'j_bl_cross',
      endJunctionId: 'j_gr',
    },
    {
      id: 'w_blb_to_gl',
      points: [{ x: 400, y: 300 }, { x: 240, y: 300 }],
      startJunctionId: 'j_blb_cross',
      endJunctionId: 'j_gl',
    },
  ];

  const labels: NetLabel[] = [
    { id: 'lbl_sap', name: 'SAP', position: { x: 220, y: 140 }, rotation: 0 },
    { id: 'lbl_san', name: 'SAN', position: { x: 220, y: 420 }, rotation: 0 },
  ];

  return buildExampleProject(
    'ex_conventional_blsa',
    'Conventional BLSA',
    'Conventional voltage-latched Bit-Line Sense Amplifier (BLSA) with PMOS header (SAEB), NMOS footer (SAE), and cross-coupled sense core.',
    'conventional_blsa',
    instances,
    wires,
    junctions,
    labels,
  );
}

/** 6. Switched-Capacitor Op-Amp Stage (Demonstrates Op-Amp, Transmission Gate & Razavi Color Highlights) */
export function createSwitchedCapOpampExample(): Project {
  const instances: ComponentInstance[] = [
    inst('in_vin', 'IN1', 'in_port', 40, 220, { params: { netName: 'VIN' } }),
    inst('tg1', 'TG1', 'tgate', 120, 220, { color: '#7C3AED' }),
    inst('cs', 'C_S', 'capacitor', 220, 220, {
      rotation: 90,
      params: { value: '1p' },
      color: '#1D4ED8',
    }),
    inst('a1', 'A1', 'opamp', 340, 200, { mirrorY: true }),
    inst('cf', 'C_F', 'capacitor', 340, 120, {
      rotation: 90,
      params: { value: '2p' },
      color: '#1D4ED8',
    }),
    inst('gnd1', 'GND1', 'gnd', 280, 260, { params: { netName: 'GND' } }),
    inst('out_vout', 'OUT1', 'out_port', 460, 200, { params: { netName: 'VOUT' } }),
    inst('t1', 'TXT1', 'text', 250, 40, {
      params: { text: 'Switched-Capacitor Op-Amp Integrator', fontSize: '15' },
    }),
  ];

  // Key pin coordinates:
  // IN1 @ (40,220): P=(60,220)
  // TG1 @ (120,220): A=(80,220), B=(160,220), EN=(120,180), ENB=(120,260)
  // C_S (rot 90 @ 220,220): P=(260,220), N=(180,220)
  // A1 (mirrorY @ 340,200): INP=(300,220) [+ bottom], INN=(300,180) [- top], OUT=(380,200)
  //   Wait: let's check mirrorY on opamp: INP local=(-40,-20) -> world=(300,220); INN local=(-40,+20) -> world=(300,180)!
  //   So INN (-) is at (300, 180) and INP (+) is at (300, 220)!
  //   We want signal -> C_S -> INN (inverting input at (300,180)) and INP (+) at (300,220) grounded!
  //   Let's check C_F (rot 90 @ 340,120): P=(380,120), N=(300,120)!
  //   GND1 @ (280,260): GND=(280,240) -> wire to INP (300,220) via (280,220)->(300,220)
  //   OUT1 @ (460,200): P=(440,200)

  const junctions: Junction[] = [
    { id: 'j_vx', position: { x: 280, y: 180 }, explicit: true },
    { id: 'j_vo', position: { x: 400, y: 200 }, explicit: true },
  ];

  const wires: Wire[] = [
    // VIN -> TG1.A
    {
      id: 'w_vin_tg',
      points: [{ x: 60, y: 220 }, { x: 80, y: 220 }],
      startPin: { instanceId: 'in_vin', pinName: 'P' },
      endPin: { instanceId: 'tg1', pinName: 'A' },
    },
    // TG1.B -> C_S.N
    {
      id: 'w_tg_cs',
      points: [{ x: 160, y: 220 }, { x: 180, y: 220 }],
      startPin: { instanceId: 'tg1', pinName: 'B' },
      endPin: { instanceId: 'cs', pinName: 'N' },
    },
    // C_S.P (260,220) -> j_vx (280,180)
    {
      id: 'w_cs_vx',
      points: [{ x: 260, y: 220 }, { x: 260, y: 180 }, { x: 280, y: 180 }],
      startPin: { instanceId: 'cs', pinName: 'P' },
      endJunctionId: 'j_vx',
      color: '#1D4ED8',
    },
    // j_vx -> A1.INN (300,180)
    {
      id: 'w_vx_inn',
      points: [{ x: 280, y: 180 }, { x: 300, y: 180 }],
      startJunctionId: 'j_vx',
      endPin: { instanceId: 'a1', pinName: 'INN' },
    },
    // Feedback path: j_vx (280,180) -> C_F.N (300,120)
    {
      id: 'w_fb_l',
      points: [{ x: 280, y: 180 }, { x: 280, y: 120 }, { x: 300, y: 120 }],
      startJunctionId: 'j_vx',
      endPin: { instanceId: 'cf', pinName: 'N' },
      color: '#1D4ED8',
    },
    // Feedback path: C_F.P (380,120) -> j_vo (400,200)
    {
      id: 'w_fb_r',
      points: [{ x: 380, y: 120 }, { x: 400, y: 120 }, { x: 400, y: 200 }],
      startPin: { instanceId: 'cf', pinName: 'P' },
      endJunctionId: 'j_vo',
      color: '#1D4ED8',
    },
    // A1.OUT (380,200) -> j_vo -> OUT1 (440,200)
    {
      id: 'w_a_out',
      points: [{ x: 380, y: 200 }, { x: 400, y: 200 }],
      startPin: { instanceId: 'a1', pinName: 'OUT' },
      endJunctionId: 'j_vo',
    },
    {
      id: 'w_vo_port',
      points: [{ x: 400, y: 200 }, { x: 440, y: 200 }],
      startJunctionId: 'j_vo',
      endPin: { instanceId: 'out_vout', pinName: 'P' },
    },
    // Ground to A1.INP (300,220)
    {
      id: 'w_gnd_inp',
      points: [{ x: 280, y: 240 }, { x: 280, y: 220 }, { x: 300, y: 220 }],
      startPin: { instanceId: 'gnd1', pinName: 'GND' },
      endPin: { instanceId: 'a1', pinName: 'INP' },
    },
    // Short clean lead for CLKB label clear of TG1 bottom stem
    {
      id: 'w_clkb_stub',
      points: [{ x: 120, y: 260 }, { x: 140, y: 260 }],
      startPin: { instanceId: 'tg1', pinName: 'ENB' },
      color: '#7C3AED',
    },
  ];

  const labels: NetLabel[] = [
    { id: 'lbl_clk', name: 'CLK', position: { x: 120, y: 180 }, rotation: 0, color: '#7C3AED' },
    { id: 'lbl_clkb', name: 'CLKB', position: { x: 140, y: 260 }, rotation: 0, wireId: 'w_clkb_stub', color: '#7C3AED' },
  ];

  return buildExampleProject(
    'ex_switched_cap_opamp',
    'Switched-Cap Op-Amp Stage',
    'Switched-capacitor inverting integrator featuring Op-Amp, CMOS Transmission Gate, and color-coded signal paths.',
    'switched_cap_integrator',
    instances,
    wires,
    junctions,
    labels,
  );
}

/** 7. Razavi CMOS Differential Pair with Active Current-Mirror Load */
export function createCmosDifferentialPairExample(): Project {
  const instances: ComponentInstance[] = [
    inst('m3', 'M3', 'pmos', 260, 140, {
      mirrorX: true,
      params: { model: 'PMOS', w: '4u', l: '0.18u', m: '1', nf: '1' },
    }),
    inst('m4', 'M4', 'pmos', 420, 140, {
      params: { model: 'PMOS', w: '4u', l: '0.18u', m: '1', nf: '1' },
    }),
    inst('m1', 'M1', 'nmos', 220, 260, {
      params: { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' },
    }),
    inst('m2', 'M2', 'nmos', 460, 260, {
      mirrorX: true,
      params: { model: 'NMOS', w: '2u', l: '0.18u', m: '1', nf: '1' },
    }),
    inst('m5', 'M5', 'nmos', 320, 380, {
      params: { model: 'NMOS', w: '4u', l: '0.36u', m: '1', nf: '1' },
    }),
    inst('vdd1', 'VDD1', 'vdd', 340, 80, { params: { netName: 'V_{DD}' } }),
    inst('gnd1', 'GND1', 'gnd', 340, 440, { params: { netName: 'GND' } }),
    inst('in_p', 'INP', 'in_port', 120, 260, { params: { netName: 'V_{in+}' } }),
    inst('in_n', 'INN', 'in_port', 560, 260, {
      mirrorX: true,
      params: { netName: 'V_{in-}' },
    }),
    inst('in_vb', 'VB', 'in_port', 200, 380, { params: { netName: 'V_{bias}' } }),
    inst('out1', 'OUT1', 'out_port', 560, 200, { params: { netName: 'V_{out}' } }),
    inst('t1', 'TXT1', 'text', 340, 22, {
      params: { text: 'CMOS Differential Pair with Active Load', fontSize: '15' },
    }),
  ];

  const junctions: Junction[] = [
    { id: 'j_vdd', position: { x: 340, y: 100 }, explicit: true },
    { id: 'j_pmos_g', position: { x: 300, y: 140 }, explicit: true },
    { id: 'j_dn1', position: { x: 240, y: 200 }, explicit: true },
    { id: 'j_vout', position: { x: 440, y: 200 }, explicit: true },
    { id: 'j_tail', position: { x: 340, y: 320 }, explicit: true },
  ];

  const wires: Wire[] = [
    // VDD rail -> M3.S (240,100) and M4.S (440,100)
    {
      id: 'w_vdd_l',
      points: [{ x: 340, y: 100 }, { x: 240, y: 100 }],
      startJunctionId: 'j_vdd',
      endPin: { instanceId: 'm3', pinName: 'S' },
    },
    {
      id: 'w_vdd_r',
      points: [{ x: 340, y: 100 }, { x: 440, y: 100 }],
      startJunctionId: 'j_vdd',
      endPin: { instanceId: 'm4', pinName: 'S' },
    },
    // PMOS active mirror gate tie & diode connection
    {
      id: 'w_pmos_g',
      points: [{ x: 300, y: 140 }, { x: 380, y: 140 }],
      startJunctionId: 'j_pmos_g',
      endPin: { instanceId: 'm4', pinName: 'G' },
    },
    {
      id: 'w_m3_diode',
      points: [{ x: 300, y: 140 }, { x: 300, y: 200 }, { x: 240, y: 200 }],
      startJunctionId: 'j_pmos_g',
      endJunctionId: 'j_dn1',
    },
    // Left branch drains
    {
      id: 'w_m3_d',
      points: [{ x: 240, y: 180 }, { x: 240, y: 200 }],
      startPin: { instanceId: 'm3', pinName: 'D' },
      endJunctionId: 'j_dn1',
    },
    {
      id: 'w_m1_d',
      points: [{ x: 240, y: 200 }, { x: 240, y: 220 }],
      startJunctionId: 'j_dn1',
      endPin: { instanceId: 'm1', pinName: 'D' },
    },
    // Right branch drains & Vout
    {
      id: 'w_m4_d',
      points: [{ x: 440, y: 180 }, { x: 440, y: 200 }],
      startPin: { instanceId: 'm4', pinName: 'D' },
      endJunctionId: 'j_vout',
    },
    {
      id: 'w_m2_d',
      points: [{ x: 440, y: 200 }, { x: 440, y: 220 }],
      startJunctionId: 'j_vout',
      endPin: { instanceId: 'm2', pinName: 'D' },
    },
    {
      id: 'w_vout',
      points: [{ x: 440, y: 200 }, { x: 540, y: 200 }],
      startJunctionId: 'j_vout',
      endPin: { instanceId: 'out1', pinName: 'P' },
    },
    // Inputs & Bias
    {
      id: 'w_inp',
      points: [{ x: 140, y: 260 }, { x: 180, y: 260 }],
      startPin: { instanceId: 'in_p', pinName: 'P' },
      endPin: { instanceId: 'm1', pinName: 'G' },
    },
    {
      id: 'w_inn',
      points: [{ x: 500, y: 260 }, { x: 540, y: 260 }],
      startPin: { instanceId: 'm2', pinName: 'G' },
      endPin: { instanceId: 'in_n', pinName: 'P' },
    },
    {
      id: 'w_vb',
      points: [{ x: 220, y: 380 }, { x: 280, y: 380 }],
      startPin: { instanceId: 'in_vb', pinName: 'P' },
      endPin: { instanceId: 'm5', pinName: 'G' },
    },
    // Tail node
    {
      id: 'w_tail_l',
      points: [{ x: 240, y: 300 }, { x: 240, y: 320 }, { x: 340, y: 320 }],
      startPin: { instanceId: 'm1', pinName: 'S' },
      endJunctionId: 'j_tail',
    },
    {
      id: 'w_tail_r',
      points: [{ x: 440, y: 300 }, { x: 440, y: 320 }, { x: 340, y: 320 }],
      startPin: { instanceId: 'm2', pinName: 'S' },
      endJunctionId: 'j_tail',
    },
    {
      id: 'w_tail_m5',
      points: [{ x: 340, y: 320 }, { x: 340, y: 340 }],
      startJunctionId: 'j_tail',
      endPin: { instanceId: 'm5', pinName: 'D' },
    },
  ];

  const labels: NetLabel[] = [
    { id: 'lbl_tail', name: 'V_{P}', position: { x: 340, y: 320 }, rotation: 0 },
  ];

  return buildExampleProject(
    'ex_cmos_diff_pair',
    'CMOS Differential Pair',
    'Razavi textbook NMOS differential pair with PMOS active current-mirror load and tail current source.',
    'cmos_diff_pair',
    instances,
    wires,
    junctions,
    labels,
  );
}

/** 8. Transistor-Level CMOS Transmission Gate with Load Capacitor */
export function createCmosTransmissionGateExample(): Project {
  const instances: ComponentInstance[] = [
    inst('m1', 'M1', 'pmos', 240, 140, {
      rotation: 90,
      params: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1' },
    }),
    inst('m2', 'M2', 'nmos', 240, 260, {
      rotation: 270,
      params: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1' },
    }),
    inst('in1', 'IN1', 'in_port', 80, 200, { params: { netName: 'V_{in}' } }),
    inst('out1', 'OUT1', 'out_port', 440, 200, { params: { netName: 'V_{out}' } }),
    inst('cl', 'C_{L}', 'capacitor', 360, 260, {
      params: { value: '100f' },
      color: '#1D4ED8',
    }),
    inst('gnd1', 'GND1', 'gnd', 360, 320, { params: { netName: 'GND' } }),
    inst('t1', 'TXT1', 'text', 260, 26, {
      params: { text: 'CMOS Transmission Gate', fontSize: '15' },
    }),
  ];

  const junctions: Junction[] = [
    { id: 'j_in', position: { x: 160, y: 200 }, explicit: true },
    { id: 'j_out', position: { x: 320, y: 200 }, explicit: true },
    { id: 'j_cl', position: { x: 360, y: 200 }, explicit: true },
  ];

  const wires: Wire[] = [
    {
      id: 'w_in',
      points: [{ x: 100, y: 200 }, { x: 160, y: 200 }],
      startPin: { instanceId: 'in1', pinName: 'P' },
      endJunctionId: 'j_in',
    },
    {
      id: 'w_in_p',
      points: [{ x: 160, y: 200 }, { x: 160, y: 160 }, { x: 200, y: 160 }],
      startJunctionId: 'j_in',
      endPin: { instanceId: 'm1', pinName: 'D' },
    },
    {
      id: 'w_in_n',
      points: [{ x: 160, y: 200 }, { x: 160, y: 240 }, { x: 200, y: 240 }],
      startJunctionId: 'j_in',
      endPin: { instanceId: 'm2', pinName: 'D' },
    },
    {
      id: 'w_out_p',
      points: [{ x: 280, y: 160 }, { x: 320, y: 160 }, { x: 320, y: 200 }],
      startPin: { instanceId: 'm1', pinName: 'S' },
      endJunctionId: 'j_out',
    },
    {
      id: 'w_out_n',
      points: [{ x: 280, y: 240 }, { x: 320, y: 240 }, { x: 320, y: 200 }],
      startPin: { instanceId: 'm2', pinName: 'S' },
      endJunctionId: 'j_out',
    },
    {
      id: 'w_out_mid',
      points: [{ x: 320, y: 200 }, { x: 360, y: 200 }],
      startJunctionId: 'j_out',
      endJunctionId: 'j_cl',
    },
    {
      id: 'w_out_port',
      points: [{ x: 360, y: 200 }, { x: 420, y: 200 }],
      startJunctionId: 'j_cl',
      endPin: { instanceId: 'out1', pinName: 'P' },
    },
    {
      id: 'w_cl_top',
      points: [{ x: 360, y: 200 }, { x: 360, y: 220 }],
      startJunctionId: 'j_cl',
      endPin: { instanceId: 'cl', pinName: 'P' },
      color: '#1D4ED8',
    },
    // Complementary clock gates
    {
      id: 'w_phib',
      points: [{ x: 240, y: 100 }, { x: 240, y: 80 }],
      startPin: { instanceId: 'm1', pinName: 'G' },
      color: '#7C3AED',
    },
    {
      id: 'w_phi',
      points: [{ x: 240, y: 300 }, { x: 240, y: 320 }],
      startPin: { instanceId: 'm2', pinName: 'G' },
      color: '#7C3AED',
    },
  ];

  const labels: NetLabel[] = [
    {
      id: 'lbl_phib',
      name: '\\overline{\\phi}',
      position: { x: 240, y: 80 },
      rotation: 0,
      wireId: 'w_phib',
      color: '#7C3AED',
    },
    {
      id: 'lbl_phi',
      name: '\\phi',
      position: { x: 240, y: 320 },
      rotation: 0,
      wireId: 'w_phi',
      color: '#7C3AED',
    },
  ];

  return buildExampleProject(
    'ex_cmos_tgate',
    'CMOS Transmission Gate',
    'Transistor-level complementary CMOS transmission gate with NMOS+PMOS pass pair, complementary clocks, and load capacitor.',
    'cmos_transmission_gate',
    instances,
    wires,
    junctions,
    labels,
  );
}

export interface ExampleCircuitEntry {
  id: string;
  name: string;
  filename: string;
  description: string;
  create: () => Project;
}

export const EXAMPLE_CIRCUITS: ExampleCircuitEntry[] = [
  {
    id: 'cmos-inverter',
    name: 'CMOS Inverter',
    filename: 'cmos-inverter.json',
    description: 'Classic 2-transistor complementary CMOS inverter',
    create: createCmosInverterExample,
  },
  {
    id: 'cmos-nand',
    name: 'CMOS 2-Input NAND',
    filename: 'cmos-nand.json',
    description: 'Parallel PMOS pull-up, series NMOS pull-down NAND2',
    create: createCmosNandExample,
  },
  {
    id: 'cmos-nor',
    name: 'CMOS 2-Input NOR',
    filename: 'cmos-nor.json',
    description: 'Series PMOS pull-up, parallel NMOS pull-down NOR2',
    create: createCmosNorExample,
  },
  {
    id: 'cmos-differential-pair',
    name: 'CMOS Differential Pair',
    filename: 'cmos-differential-pair.json',
    description: 'Razavi NMOS differential pair with PMOS active current-mirror load',
    create: createCmosDifferentialPairExample,
  },
  {
    id: 'cmos-transmission-gate',
    name: 'CMOS Transmission Gate',
    filename: 'cmos-transmission-gate.json',
    description: 'Transistor-level complementary CMOS transmission gate with load cap',
    create: createCmosTransmissionGateExample,
  },
  {
    id: 'cross-coupled-latch',
    name: 'Cross-Coupled CMOS Latch',
    filename: 'cross-coupled-latch.json',
    description: 'Symmetric back-to-back CMOS inverter latch',
    create: createCrossCoupledLatchExample,
  },
  {
    id: 'conventional-blsa',
    name: 'Conventional BLSA',
    filename: 'conventional-blsa.json',
    description: 'Voltage-latched Bit-Line Sense Amplifier with SAE/SAEB switches',
    create: createConventionalBlsaExample,
  },
  {
    id: 'switched-cap-opamp',
    name: 'Switched-Cap Op-Amp Stage',
    filename: 'switched-cap-opamp.json',
    description: 'Op-Amp + CMOS Transmission Gate switched-capacitor integrator with color highlights',
    create: createSwitchedCapOpampExample,
  },
];
