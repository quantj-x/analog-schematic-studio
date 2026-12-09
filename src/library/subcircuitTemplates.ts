/**
 * Editable Hierarchical Subcircuit Templates
 *
 * When a user opens (`E`) a functional block, Analog Schematic Studio instantiates a real,
 * editable transistor/gate-level Cell inside `project.cells[]` rather than a static image.
 *
 * Rigor rule: a block only links to a template that faithfully implements that block.
 * There is NO generic fallback — `createSubcircuitCellFromTemplate` returns `null` for
 * unknown template IDs so the UI can report that no internal schematic is defined.
 */

import { Cell, ComponentInstance, Junction, NetLabel, Rotation, Wire } from '../model/types';
import { createId } from '../model/id';
import { buildPageSettings } from '../model/projectFactory';
import { getComponentDefinition } from './symbols';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import {
  createConventionalBlsaExample,
  createCrossCoupledLatchExample,
} from '../examples/exampleCircuits';

function makeInst(
  id: string,
  name: string,
  componentId: string,
  x: number,
  y: number,
  opts: { rotation?: Rotation; mirrorX?: boolean; mirrorY?: boolean; params?: Record<string, string>; color?: string } = {},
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
    color: opts.color,
  };
}

function finalizeCell(
  name: string,
  instances: ComponentInstance[],
  wires: Wire[],
  junctions: Junction[],
  labels: NetLabel[],
): Cell {
  const cell: Cell = {
    id: createId('cell'),
    name,
    page: buildPageSettings('free', 'landscape'),
    viewport: { panX: -40, panY: -40, zoom: 1.15 },
    instances,
    wires,
    junctions,
    labels,
    nets: [],
  };
  cell.nets = computeConnectivity(cell, getComponentDefinition).nets;
  return cell;
}

/** Transistor-level CMOS Transmission Gate (NMOS + PMOS in parallel) */
export function buildTgateSubcircuitCell(cellName = 'tgate_cmos'): Cell {
  const instances = [
    makeInst('in_a', 'PORT_A', 'in_port', 60, 180, { params: { netName: 'A' } }),
    makeInst('out_b', 'PORT_B', 'out_port', 380, 180, { params: { netName: 'B' } }),
    // Top NMOS (rotated 90° CW -> G north (220,80), D east (260,140), S west (180,140))
    makeInst('mn', 'M_n', 'nmos', 220, 120, { rotation: 90, params: { model: 'NMOS', w: '1u', l: '0.18u' } }),
    // Bottom PMOS (rotated 270° CW -> G south (220,280), S west (180,220), D east (260,220))
    makeInst('mp', 'M_p', 'pmos', 220, 240, { rotation: 270, params: { model: 'PMOS', w: '2u', l: '0.18u' } }),
    makeInst('t_title', 'TXT1', 'text', 220, 20, { params: { text: 'CMOS Transmission Gate (Transistor-Level)', fontSize: '15' } }),
  ];

  // Verify pins:
  // mn rot90 @ (220,120): G local (-40,0) -> (0,-40) -> (220,80); D local (20,-40) -> (40,20) -> (260,140); S local (20,40) -> (-40,20) -> (180,140)
  // mp rot270 @ (220,240): G local (-40,0) -> (0,40) -> (220,280); S local (20,-40) -> (-40,-20) -> (180,220); D local (20,40) -> (40,-20) -> (260,220)
  const junctions: Junction[] = [
    { id: 'j_a', position: { x: 140, y: 180 }, explicit: true },
    { id: 'j_b', position: { x: 300, y: 180 }, explicit: true },
  ];

  const wires: Wire[] = [
    { id: 'w_a', points: [{ x: 80, y: 180 }, { x: 140, y: 180 }], startPin: { instanceId: 'in_a', pinName: 'P' }, endJunctionId: 'j_a' },
    { id: 'w_an', points: [{ x: 140, y: 180 }, { x: 140, y: 140 }, { x: 180, y: 140 }], startJunctionId: 'j_a', endPin: { instanceId: 'mn', pinName: 'S' } },
    { id: 'w_ap', points: [{ x: 140, y: 180 }, { x: 140, y: 220 }, { x: 180, y: 220 }], startJunctionId: 'j_a', endPin: { instanceId: 'mp', pinName: 'S' } },
    { id: 'w_bn', points: [{ x: 260, y: 140 }, { x: 300, y: 140 }, { x: 300, y: 180 }], startPin: { instanceId: 'mn', pinName: 'D' }, endJunctionId: 'j_b' },
    { id: 'w_bp', points: [{ x: 260, y: 220 }, { x: 300, y: 220 }, { x: 300, y: 180 }], startPin: { instanceId: 'mp', pinName: 'D' }, endJunctionId: 'j_b' },
    { id: 'w_b', points: [{ x: 300, y: 180 }, { x: 360, y: 180 }], startJunctionId: 'j_b', endPin: { instanceId: 'out_b', pinName: 'P' } },
    { id: 'w_en', points: [{ x: 220, y: 80 }, { x: 220, y: 60 }], startPin: { instanceId: 'mn', pinName: 'G' } },
    { id: 'w_enb', points: [{ x: 220, y: 280 }, { x: 220, y: 300 }], startPin: { instanceId: 'mp', pinName: 'G' } },
  ];

  const labels: NetLabel[] = [
    { id: 'lbl_en', name: 'EN', position: { x: 220, y: 60 }, rotation: 0 },
    { id: 'lbl_enb', name: '\\overline{EN}', position: { x: 220, y: 300 }, rotation: 0 },
  ];

  return finalizeCell(cellName, instances, wires, junctions, labels);
}

/** DRAM 1T1C Cell internal schematic (Access NMOS + Storage Capacitor C_cell) */
export function buildDram1t1cCell(cellName = 'dram_1t1c'): Cell {
  const instances = [
    makeInst('p_bl', 'PORT_BL', 'in_port', 60, 180, { params: { netName: 'BL' } }),
    makeInst('m_acc', 'M_1', 'nmos', 200, 160, { rotation: 90, params: { model: 'NMOS', w: '0.2u', l: '0.18u' } }),
    makeInst('c_cell', 'C_{cell}', 'capacitor', 300, 240, { params: { value: '30f' } }),
    makeInst('vpl', 'V_{PL}', 'vss', 300, 300, { params: { netName: 'V_{PL}' } }),
    makeInst('t1', 'TXT1', 'text', 200, 30, { params: { text: 'DRAM 1T1C Memory Cell', fontSize: '15' } }),
  ];
  // m_acc rot90 @ (200,160): G=(200,120), S=(160,180), D=(240,180)
  // c_cell @ (300,240): P=(300,200), N=(300,280); vpl @ (300,300): VSS=(300,280)
  const wires: Wire[] = [
    { id: 'w_bl', points: [{ x: 80, y: 180 }, { x: 160, y: 180 }], startPin: { instanceId: 'p_bl', pinName: 'P' }, endPin: { instanceId: 'm_acc', pinName: 'S' } },
    { id: 'w_sn', points: [{ x: 240, y: 180 }, { x: 300, y: 180 }, { x: 300, y: 200 }], startPin: { instanceId: 'm_acc', pinName: 'D' }, endPin: { instanceId: 'c_cell', pinName: 'P' } },
    { id: 'w_wl', points: [{ x: 200, y: 120 }, { x: 200, y: 80 }], startPin: { instanceId: 'm_acc', pinName: 'G' } },
  ];
  const labels: NetLabel[] = [
    { id: 'l_wl', name: 'WL', position: { x: 200, y: 80 }, rotation: 0 },
    { id: 'l_sn', name: 'SN', position: { x: 280, y: 180 }, rotation: 0 },
  ];
  return finalizeCell(cellName, instances, wires, [], labels);
}

/** DRAM 3-Transistor Precharge & Equalization internal circuit */
export function buildDramEqCell(cellName = 'dram_eq'): Cell {
  const instances = [
    makeInst('p_bl', 'PORT_BL', 'in_port', 60, 220, { params: { netName: 'BL' } }),
    makeInst('p_blb', 'PORT_BLB', 'out_port', 420, 220, { params: { netName: 'BLB' } }),
    makeInst('m_eq', 'M_{EQ}', 'nmos', 240, 200, { rotation: 90 }),
    makeInst('m_p1', 'M_{P1}', 'nmos', 160, 120, { rotation: 90 }),
    makeInst('m_p2', 'M_{P2}', 'nmos', 320, 120, { rotation: 90 }),
    makeInst('vblp', 'V_{BLP}', 'vdd', 240, 60, { params: { netName: 'V_{BLP}' } }),
    makeInst('t1', 'TXT1', 'text', 240, 10, { params: { text: 'DRAM Bit-Line Equalization & Precharge', fontSize: '15' } }),
  ];
  // m_eq rot90 @ (240,200): G=(240,160), S=(200,220), D=(280,220)
  // m_p1 rot90 @ (160,120): G=(160,80), S=(120,140), D=(200,140)
  // m_p2 rot90 @ (320,120): G=(320,80), S=(280,140), D=(360,140)
  // vblp @ (240,60): VDD=(240,80) -> wait avoid G at y=80, let's route VBLP down to (240,140)!
  const junctions: Junction[] = [
    { id: 'j_bl', position: { x: 120, y: 220 }, explicit: true },
    { id: 'j_blb', position: { x: 360, y: 220 }, explicit: true },
    { id: 'j_vblp', position: { x: 240, y: 140 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w1', points: [{ x: 80, y: 220 }, { x: 120, y: 220 }], startPin: { instanceId: 'p_bl', pinName: 'P' }, endJunctionId: 'j_bl' },
    { id: 'w2', points: [{ x: 120, y: 220 }, { x: 200, y: 220 }], startJunctionId: 'j_bl', endPin: { instanceId: 'm_eq', pinName: 'S' } },
    { id: 'w3', points: [{ x: 120, y: 220 }, { x: 120, y: 140 }], startJunctionId: 'j_bl', endPin: { instanceId: 'm_p1', pinName: 'S' } },
    { id: 'w4', points: [{ x: 280, y: 220 }, { x: 360, y: 220 }], startPin: { instanceId: 'm_eq', pinName: 'D' }, endJunctionId: 'j_blb' },
    { id: 'w5', points: [{ x: 360, y: 220 }, { x: 400, y: 220 }], startJunctionId: 'j_blb', endPin: { instanceId: 'p_blb', pinName: 'P' } },
    { id: 'w6', points: [{ x: 360, y: 220 }, { x: 360, y: 140 }], startJunctionId: 'j_blb', endPin: { instanceId: 'm_p2', pinName: 'D' } },
    { id: 'w7', points: [{ x: 200, y: 140 }, { x: 240, y: 140 }], startPin: { instanceId: 'm_p1', pinName: 'D' }, endJunctionId: 'j_vblp' },
    { id: 'w8', points: [{ x: 240, y: 140 }, { x: 280, y: 140 }], startJunctionId: 'j_vblp', endPin: { instanceId: 'm_p2', pinName: 'S' } },
    { id: 'w9', points: [{ x: 240, y: 80 }, { x: 240, y: 140 }], startPin: { instanceId: 'vblp', pinName: 'VDD' }, endJunctionId: 'j_vblp' },
  ];
  const labels: NetLabel[] = [
    { id: 'l_eq1', name: 'EQ', position: { x: 160, y: 80 }, rotation: 0 },
    { id: 'l_eq2', name: 'EQ', position: { x: 320, y: 80 }, rotation: 0 },
    { id: 'l_eq3', name: 'EQ', position: { x: 240, y: 160 }, rotation: 0 },
  ];
  return finalizeCell(cellName, instances, wires, junctions, labels);
}

/** Common-Source Amplifier internal stage */
export function buildCommonSourceCell(cellName = 'common_source'): Cell {
  const instances = [
    makeInst('m1', 'M_1', 'nmos', 200, 240, { params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('rd', 'R_D', 'resistor', 220, 120, { params: { value: '5k' } }),
    makeInst('vdd', 'VDD1', 'vdd', 220, 60, { params: { netName: 'V_{DD}' } }),
    makeInst('gnd', 'GND1', 'gnd', 220, 300, { params: { netName: 'GND' } }),
    makeInst('in1', 'IN1', 'in_port', 80, 240, { params: { netName: 'V_{in}' } }),
    makeInst('out1', 'OUT1', 'out_port', 340, 180, { params: { netName: 'V_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 210, 20, { params: { text: 'Common-Source Amplifier Stage', fontSize: '15' } }),
  ];
  const junctions: Junction[] = [{ id: 'j_out', position: { x: 220, y: 180 }, explicit: true }];
  const wires: Wire[] = [
    { id: 'w_in', points: [{ x: 100, y: 240 }, { x: 160, y: 240 }], startPin: { instanceId: 'in1', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
    { id: 'w_rd', points: [{ x: 220, y: 160 }, { x: 220, y: 180 }], startPin: { instanceId: 'rd', pinName: 'N' }, endJunctionId: 'j_out' },
    { id: 'w_md', points: [{ x: 220, y: 180 }, { x: 220, y: 200 }], startJunctionId: 'j_out', endPin: { instanceId: 'm1', pinName: 'D' } },
    { id: 'w_out', points: [{ x: 220, y: 180 }, { x: 320, y: 180 }], startJunctionId: 'j_out', endPin: { instanceId: 'out1', pinName: 'P' } },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** Basic NMOS Current Mirror internal stage */
export function buildCurrentMirrorCell(cellName = 'current_mirror'): Cell {
  const instances = [
    makeInst('m1', 'M_1', 'nmos', 160, 220, { mirrorX: true }),
    makeInst('m2', 'M_2', 'nmos', 320, 220),
    makeInst('iref', 'I_{REF}', 'isource', 140, 100, { params: { value: '100u' } }),
    makeInst('vdd', 'VDD1', 'vdd', 140, 40, { params: { netName: 'V_{DD}' } }),
    makeInst('gnd', 'GND1', 'gnd', 240, 300, { params: { netName: 'GND' } }),
    makeInst('out1', 'OUT1', 'out_port', 420, 160, { params: { netName: 'I_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 240, 10, { params: { text: 'Basic NMOS Current Mirror', fontSize: '15' } }),
  ];
  // m1 mirrorX @ (160,220): G=(200,220), D=(140,180), S=(140,260)
  // m2 normal  @ (320,220): G=(280,220), D=(340,180), S=(340,260)
  // iref @ (140,100): P=(140,60), N=(140,140)
  const junctions: Junction[] = [
    { id: 'j_diode', position: { x: 140, y: 160 }, explicit: true },
    { id: 'j_gate', position: { x: 220, y: 220 }, explicit: true },
    { id: 'j_gnd', position: { x: 240, y: 280 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w1', points: [{ x: 140, y: 140 }, { x: 140, y: 160 }], startPin: { instanceId: 'iref', pinName: 'N' }, endJunctionId: 'j_diode' },
    { id: 'w2', points: [{ x: 140, y: 160 }, { x: 140, y: 180 }], startJunctionId: 'j_diode', endPin: { instanceId: 'm1', pinName: 'D' } },
    { id: 'w3', points: [{ x: 140, y: 160 }, { x: 220, y: 160 }, { x: 220, y: 220 }], startJunctionId: 'j_diode', endJunctionId: 'j_gate' },
    { id: 'w4', points: [{ x: 200, y: 220 }, { x: 220, y: 220 }], startPin: { instanceId: 'm1', pinName: 'G' }, endJunctionId: 'j_gate' },
    { id: 'w5', points: [{ x: 220, y: 220 }, { x: 280, y: 220 }], startJunctionId: 'j_gate', endPin: { instanceId: 'm2', pinName: 'G' } },
    { id: 'w6', points: [{ x: 340, y: 180 }, { x: 340, y: 160 }, { x: 400, y: 160 }], startPin: { instanceId: 'm2', pinName: 'D' }, endPin: { instanceId: 'out1', pinName: 'P' } },
    { id: 'w7', points: [{ x: 140, y: 260 }, { x: 140, y: 280 }, { x: 240, y: 280 }], startPin: { instanceId: 'm1', pinName: 'S' }, endJunctionId: 'j_gnd' },
    { id: 'w8', points: [{ x: 240, y: 280 }, { x: 340, y: 280 }, { x: 340, y: 260 }], startJunctionId: 'j_gnd', endPin: { instanceId: 'm2', pinName: 'S' } },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** CMOS Differential Pair internal transistor-level circuit */
export function buildDifferentialPairCell(cellName = 'cmos_diff_pair'): Cell {
  const instances = [
    makeInst('rd1', 'R_{D1}', 'resistor', 180, 120, { params: { value: '5k' } }),
    makeInst('rd2', 'R_{D2}', 'resistor', 340, 120, { params: { value: '5k' } }),
    makeInst('vdd', 'VDD1', 'vdd', 260, 40, { params: { netName: 'V_{DD}' } }),
    makeInst('m1', 'M_1', 'nmos', 160, 240, { params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('m2', 'M_2', 'nmos', 360, 240, { mirrorX: true, params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('iss', 'I_{SS}', 'isource', 260, 360, { params: { value: '200u' } }),
    makeInst('gnd', 'GND1', 'gnd', 260, 420, { params: { netName: 'GND' } }),
    makeInst('inp', 'INP', 'in_port', 60, 240, { params: { netName: 'V_{in+}' } }),
    makeInst('inn', 'INN', 'in_port', 460, 240, { mirrorX: true, params: { netName: 'V_{in-}' } }),
    makeInst('outn', 'OUTN', 'out_port', 80, 180, { mirrorX: true, params: { netName: 'V_{out-}' } }),
    makeInst('outp', 'OUTP', 'out_port', 440, 180, { params: { netName: 'V_{out+}' } }),
    makeInst('t1', 'TXT1', 'text', 260, -10, { params: { text: 'CMOS Differential Pair', fontSize: '15' } }),
  ];

  // Key pin coordinates:
  // rd1 @ (180,120): P=(180,80), N=(180,160); rd2 @ (340,120): P=(340,80), N=(340,160)
  // vdd @ (260,40): VDD=(260,60)
  // m1 normal @ (160,240): G=(120,240), D=(180,200), S=(180,280)
  // m2 mirrorX @ (360,240): G=(400,240), D=(340,200), S=(340,280)
  // iss @ (260,360): P=(260,320), N=(260,400) abuts gnd @ (260,420)
  // inp @ (60,240): P=(80,240); inn mirrorX @ (460,240): P=(440,240)
  // outn mirrorX @ (80,180): P=(100,180); outp @ (440,180): P=(420,180)
  const junctions: Junction[] = [
    { id: 'j_vdd', position: { x: 260, y: 60 }, explicit: true },
    { id: 'j_on', position: { x: 180, y: 180 }, explicit: true },
    { id: 'j_op', position: { x: 340, y: 180 }, explicit: true },
    { id: 'j_tail', position: { x: 260, y: 300 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w_vdd_l', points: [{ x: 260, y: 60 }, { x: 180, y: 60 }, { x: 180, y: 80 }], startJunctionId: 'j_vdd', endPin: { instanceId: 'rd1', pinName: 'P' } },
    { id: 'w_vdd_r', points: [{ x: 260, y: 60 }, { x: 340, y: 60 }, { x: 340, y: 80 }], startJunctionId: 'j_vdd', endPin: { instanceId: 'rd2', pinName: 'P' } },
    { id: 'w_on1', points: [{ x: 180, y: 160 }, { x: 180, y: 180 }], startPin: { instanceId: 'rd1', pinName: 'N' }, endJunctionId: 'j_on' },
    { id: 'w_on2', points: [{ x: 180, y: 180 }, { x: 180, y: 200 }], startJunctionId: 'j_on', endPin: { instanceId: 'm1', pinName: 'D' } },
    { id: 'w_on3', points: [{ x: 180, y: 180 }, { x: 100, y: 180 }], startJunctionId: 'j_on', endPin: { instanceId: 'outn', pinName: 'P' } },
    { id: 'w_op1', points: [{ x: 340, y: 160 }, { x: 340, y: 180 }], startPin: { instanceId: 'rd2', pinName: 'N' }, endJunctionId: 'j_op' },
    { id: 'w_op2', points: [{ x: 340, y: 180 }, { x: 340, y: 200 }], startJunctionId: 'j_op', endPin: { instanceId: 'm2', pinName: 'D' } },
    { id: 'w_op3', points: [{ x: 340, y: 180 }, { x: 420, y: 180 }], startJunctionId: 'j_op', endPin: { instanceId: 'outp', pinName: 'P' } },
    { id: 'w_inp', points: [{ x: 80, y: 240 }, { x: 120, y: 240 }], startPin: { instanceId: 'inp', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
    { id: 'w_inn', points: [{ x: 440, y: 240 }, { x: 400, y: 240 }], startPin: { instanceId: 'inn', pinName: 'P' }, endPin: { instanceId: 'm2', pinName: 'G' } },
    { id: 'w_t1', points: [{ x: 180, y: 280 }, { x: 180, y: 300 }, { x: 260, y: 300 }], startPin: { instanceId: 'm1', pinName: 'S' }, endJunctionId: 'j_tail' },
    { id: 'w_t2', points: [{ x: 260, y: 300 }, { x: 340, y: 300 }, { x: 340, y: 280 }], startJunctionId: 'j_tail', endPin: { instanceId: 'm2', pinName: 'S' } },
    { id: 'w_t3', points: [{ x: 260, y: 300 }, { x: 260, y: 320 }], startJunctionId: 'j_tail', endPin: { instanceId: 'iss', pinName: 'P' } },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** Common-Gate stage: input at the source (biased by I_1), gate at V_b, resistive load R_D. */
export function buildCommonGateCell(cellName = 'common_gate'): Cell {
  const instances = [
    makeInst('rd', 'R_D', 'resistor', 220, 120, { params: { value: '5k' } }),
    makeInst('vdd', 'VDD1', 'vdd', 220, 60, { params: { netName: 'V_{DD}' } }),
    makeInst('m1', 'M_1', 'nmos', 200, 240, { params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('i1', 'I_1', 'isource', 220, 360, { params: { value: '100u' } }),
    makeInst('gnd', 'GND1', 'gnd', 220, 420, { params: { netName: 'GND' } }),
    makeInst('vb', 'VB', 'in_port', 80, 240, { params: { netName: 'V_{b}' } }),
    makeInst('vin', 'IN1', 'in_port', 80, 300, { params: { netName: 'V_{in}' } }),
    makeInst('vout', 'OUT1', 'out_port', 340, 180, { params: { netName: 'V_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 220, 20, { params: { text: 'Common-Gate Stage', fontSize: '15' } }),
  ];
  // rd: P=(220,80) abuts VDD pin, N=(220,160); m1: G=(160,240) D=(220,200) S=(220,280)
  // i1: P=(220,320) N=(220,400) abuts GND pin
  const junctions: Junction[] = [
    { id: 'j_out', position: { x: 220, y: 180 }, explicit: true },
    { id: 'j_s', position: { x: 220, y: 300 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w_rd', points: [{ x: 220, y: 160 }, { x: 220, y: 180 }], startPin: { instanceId: 'rd', pinName: 'N' }, endJunctionId: 'j_out' },
    { id: 'w_d', points: [{ x: 220, y: 180 }, { x: 220, y: 200 }], startJunctionId: 'j_out', endPin: { instanceId: 'm1', pinName: 'D' } },
    { id: 'w_out', points: [{ x: 220, y: 180 }, { x: 320, y: 180 }], startJunctionId: 'j_out', endPin: { instanceId: 'vout', pinName: 'P' } },
    { id: 'w_vb', points: [{ x: 100, y: 240 }, { x: 160, y: 240 }], startPin: { instanceId: 'vb', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
    { id: 'w_s', points: [{ x: 220, y: 280 }, { x: 220, y: 300 }], startPin: { instanceId: 'm1', pinName: 'S' }, endJunctionId: 'j_s' },
    { id: 'w_i1', points: [{ x: 220, y: 300 }, { x: 220, y: 320 }], startJunctionId: 'j_s', endPin: { instanceId: 'i1', pinName: 'P' } },
    { id: 'w_in', points: [{ x: 100, y: 300 }, { x: 220, y: 300 }], startPin: { instanceId: 'vin', pinName: 'P' }, endJunctionId: 'j_s' },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** Source follower (common-drain) stage biased by current source I_1. */
export function buildSourceFollowerCell(cellName = 'source_follower'): Cell {
  const instances = [
    makeInst('vdd', 'VDD1', 'vdd', 220, 100, { params: { netName: 'V_{DD}' } }),
    makeInst('m1', 'M_1', 'nmos', 200, 160, { params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('i1', 'I_1', 'isource', 220, 280, { params: { value: '100u' } }),
    makeInst('gnd', 'GND1', 'gnd', 220, 340, { params: { netName: 'GND' } }),
    makeInst('vin', 'IN1', 'in_port', 80, 160, { params: { netName: 'V_{in}' } }),
    makeInst('vout', 'OUT1', 'out_port', 340, 220, { params: { netName: 'V_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 220, 50, { params: { text: 'Source Follower (Common Drain)', fontSize: '15' } }),
  ];
  // m1: G=(160,160) D=(220,120) abuts VDD pin, S=(220,200); i1: P=(220,240) N=(220,320) abuts GND
  const junctions: Junction[] = [{ id: 'j_out', position: { x: 220, y: 220 }, explicit: true }];
  const wires: Wire[] = [
    { id: 'w_in', points: [{ x: 100, y: 160 }, { x: 160, y: 160 }], startPin: { instanceId: 'vin', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
    { id: 'w_s', points: [{ x: 220, y: 200 }, { x: 220, y: 220 }], startPin: { instanceId: 'm1', pinName: 'S' }, endJunctionId: 'j_out' },
    { id: 'w_i1', points: [{ x: 220, y: 220 }, { x: 220, y: 240 }], startJunctionId: 'j_out', endPin: { instanceId: 'i1', pinName: 'P' } },
    { id: 'w_out', points: [{ x: 220, y: 220 }, { x: 320, y: 220 }], startJunctionId: 'j_out', endPin: { instanceId: 'vout', pinName: 'P' } },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** Telescopic cascode stage: input device M_1, cascode device M_2 (gate V_b), load R_D. */
export function buildCascodeCell(cellName = 'cascode'): Cell {
  const instances = [
    makeInst('rd', 'R_D', 'resistor', 220, 120, { params: { value: '10k' } }),
    makeInst('vdd', 'VDD1', 'vdd', 220, 60, { params: { netName: 'V_{DD}' } }),
    makeInst('m2', 'M_2', 'nmos', 200, 240, { params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('m1', 'M_1', 'nmos', 200, 360, { params: { model: 'NMOS', w: '4u', l: '0.18u' } }),
    makeInst('gnd', 'GND1', 'gnd', 220, 420, { params: { netName: 'GND' } }),
    makeInst('vb', 'VB', 'in_port', 80, 240, { params: { netName: 'V_{b}' } }),
    makeInst('vin', 'IN1', 'in_port', 80, 360, { params: { netName: 'V_{in}' } }),
    makeInst('vout', 'OUT1', 'out_port', 340, 180, { params: { netName: 'V_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 220, 20, { params: { text: 'Cascode Stage', fontSize: '15' } }),
  ];
  // m2: G=(160,240) D=(220,200) S=(220,280); m1: G=(160,360) D=(220,320) S=(220,400) abuts GND
  const junctions: Junction[] = [{ id: 'j_out', position: { x: 220, y: 180 }, explicit: true }];
  const wires: Wire[] = [
    { id: 'w_rd', points: [{ x: 220, y: 160 }, { x: 220, y: 180 }], startPin: { instanceId: 'rd', pinName: 'N' }, endJunctionId: 'j_out' },
    { id: 'w_d2', points: [{ x: 220, y: 180 }, { x: 220, y: 200 }], startJunctionId: 'j_out', endPin: { instanceId: 'm2', pinName: 'D' } },
    { id: 'w_out', points: [{ x: 220, y: 180 }, { x: 320, y: 180 }], startJunctionId: 'j_out', endPin: { instanceId: 'vout', pinName: 'P' } },
    { id: 'w_x', points: [{ x: 220, y: 280 }, { x: 220, y: 320 }], startPin: { instanceId: 'm2', pinName: 'S' }, endPin: { instanceId: 'm1', pinName: 'D' } },
    { id: 'w_vb', points: [{ x: 100, y: 240 }, { x: 160, y: 240 }], startPin: { instanceId: 'vb', pinName: 'P' }, endPin: { instanceId: 'm2', pinName: 'G' } },
    { id: 'w_in', points: [{ x: 100, y: 360 }, { x: 160, y: 360 }], startPin: { instanceId: 'vin', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** PMOS current source: source at V_DD, gate at V_b, drain delivers I_out. */
export function buildPmosCurrentSourceCell(cellName = 'current_source'): Cell {
  const instances = [
    makeInst('vdd', 'VDD1', 'vdd', 220, 100, { params: { netName: 'V_{DD}' } }),
    makeInst('m1', 'M_1', 'pmos', 200, 160, { params: { model: 'PMOS', w: '4u', l: '0.5u' } }),
    makeInst('vb', 'VB', 'in_port', 80, 160, { params: { netName: 'V_{b}' } }),
    makeInst('iout', 'OUT1', 'out_port', 340, 220, { params: { netName: 'I_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 220, 50, { params: { text: 'PMOS Current Source', fontSize: '15' } }),
  ];
  // m1 (pmos): G=(160,160) S=(220,120) abuts VDD pin, D=(220,200)
  const wires: Wire[] = [
    { id: 'w_vb', points: [{ x: 100, y: 160 }, { x: 160, y: 160 }], startPin: { instanceId: 'vb', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
    { id: 'w_out', points: [{ x: 220, y: 200 }, { x: 220, y: 220 }, { x: 320, y: 220 }], startPin: { instanceId: 'm1', pinName: 'D' }, endPin: { instanceId: 'iout', pinName: 'P' } },
  ];
  return finalizeCell(cellName, instances, wires, [], []);
}

/** NMOS current sink: source at ground, gate at V_b, drain sinks I_out. */
export function buildNmosCurrentSinkCell(cellName = 'current_sink'): Cell {
  const instances = [
    makeInst('m1', 'M_1', 'nmos', 200, 200, { params: { model: 'NMOS', w: '2u', l: '0.5u' } }),
    makeInst('gnd', 'GND1', 'gnd', 220, 260, { params: { netName: 'GND' } }),
    makeInst('vb', 'VB', 'in_port', 80, 200, { params: { netName: 'V_{b}' } }),
    makeInst('iout', 'OUT1', 'out_port', 340, 140, { params: { netName: 'I_{out}' } }),
    makeInst('t1', 'TXT1', 'text', 220, 70, { params: { text: 'NMOS Current Sink', fontSize: '15' } }),
  ];
  // m1: G=(160,200) D=(220,160) S=(220,240) abuts GND pin
  const wires: Wire[] = [
    { id: 'w_vb', points: [{ x: 100, y: 200 }, { x: 160, y: 200 }], startPin: { instanceId: 'vb', pinName: 'P' }, endPin: { instanceId: 'm1', pinName: 'G' } },
    { id: 'w_out', points: [{ x: 220, y: 160 }, { x: 220, y: 140 }, { x: 320, y: 140 }], startPin: { instanceId: 'm1', pinName: 'D' }, endPin: { instanceId: 'iout', pinName: 'P' } },
  ];
  return finalizeCell(cellName, instances, wires, [], []);
}

/** PMOS current-mirror active load (diode-connected M_3, mirror M_4). */
export function buildPmosActiveLoadCell(cellName = 'active_load'): Cell {
  const instances = [
    makeInst('vdd', 'VDD1', 'vdd', 240, 80, { params: { netName: 'V_{DD}' } }),
    makeInst('m3', 'M_3', 'pmos', 180, 140, { mirrorX: true, params: { model: 'PMOS', w: '4u', l: '0.18u' } }),
    makeInst('m4', 'M_4', 'pmos', 300, 140, { params: { model: 'PMOS', w: '4u', l: '0.18u' } }),
    makeInst('d1', 'D1', 'bidir_port', 60, 200, { mirrorX: true, params: { netName: 'D_1' } }),
    makeInst('d2', 'D2', 'bidir_port', 420, 200, { params: { netName: 'D_2' } }),
    makeInst('t1', 'TXT1', 'text', 240, 30, { params: { text: 'PMOS Active Load (Current Mirror)', fontSize: '15' } }),
  ];
  // m3 (pmos, mirrorX): G=(220,140) S=(160,100) D=(160,180)
  // m4 (pmos):          G=(260,140) S=(320,100) D=(320,180)
  // d1 (bidir, mirrorX) P=(80,200); d2 (bidir) P=(400,200); VDD pin=(240,100)
  const junctions: Junction[] = [
    { id: 'j_vdd', position: { x: 240, y: 100 }, explicit: true },
    { id: 'j_g', position: { x: 240, y: 140 }, explicit: true },
    { id: 'j_d1', position: { x: 160, y: 200 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w_s3', points: [{ x: 240, y: 100 }, { x: 160, y: 100 }], startJunctionId: 'j_vdd', endPin: { instanceId: 'm3', pinName: 'S' } },
    { id: 'w_s4', points: [{ x: 240, y: 100 }, { x: 320, y: 100 }], startJunctionId: 'j_vdd', endPin: { instanceId: 'm4', pinName: 'S' } },
    { id: 'w_g3', points: [{ x: 220, y: 140 }, { x: 240, y: 140 }], startPin: { instanceId: 'm3', pinName: 'G' }, endJunctionId: 'j_g' },
    { id: 'w_g4', points: [{ x: 240, y: 140 }, { x: 260, y: 140 }], startJunctionId: 'j_g', endPin: { instanceId: 'm4', pinName: 'G' } },
    { id: 'w_diode', points: [{ x: 240, y: 140 }, { x: 240, y: 200 }, { x: 160, y: 200 }], startJunctionId: 'j_g', endJunctionId: 'j_d1' },
    { id: 'w_d3', points: [{ x: 160, y: 180 }, { x: 160, y: 200 }], startPin: { instanceId: 'm3', pinName: 'D' }, endJunctionId: 'j_d1' },
    { id: 'w_p1', points: [{ x: 160, y: 200 }, { x: 80, y: 200 }], startJunctionId: 'j_d1', endPin: { instanceId: 'd1', pinName: 'P' } },
    { id: 'w_p2', points: [{ x: 320, y: 180 }, { x: 320, y: 200 }, { x: 400, y: 200 }], startPin: { instanceId: 'm4', pinName: 'D' }, endPin: { instanceId: 'd2', pinName: 'P' } },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/**
 * Cross-coupled two-gate SR latch.
 * - NOR form (active-high S, R):  Q = NOR(R, Q̄),  Q̄ = NOR(S, Q)
 * - NAND form (active-low S̄, R̄): Q = NAND(S̄, Q̄), Q̄ = NAND(R̄, Q)
 * The two feedback wires cross once without connecting.
 */
function buildTwoGateSrLatchCell(
  cellName: string,
  gate: 'nor' | 'nand',
  topInput: string,
  bottomInput: string,
  title: string,
): Cell {
  const instances = [
    makeInst('g1', 'U_1', gate, 200, 120),
    makeInst('g2', 'U_2', gate, 200, 280),
    makeInst('in_top', 'IN1', 'in_port', 80, 100, { params: { netName: topInput } }),
    makeInst('in_bot', 'IN2', 'in_port', 80, 300, { params: { netName: bottomInput } }),
    makeInst('out_q', 'OUT1', 'out_port', 380, 120, { params: { netName: 'Q' } }),
    makeInst('out_qb', 'OUT2', 'out_port', 380, 280, { params: { netName: '\\overline{Q}' } }),
    makeInst('t1', 'TXT1', 'text', 220, 40, { params: { text: title, fontSize: '15' } }),
  ];
  // g1: A=(160,100) B=(160,140) Y=(240,120); g2: A=(160,260) B=(160,300) Y=(240,280)
  const junctions: Junction[] = [
    { id: 'j_q', position: { x: 260, y: 120 }, explicit: true },
    { id: 'j_qb', position: { x: 280, y: 280 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w_top', points: [{ x: 100, y: 100 }, { x: 160, y: 100 }], startPin: { instanceId: 'in_top', pinName: 'P' }, endPin: { instanceId: 'g1', pinName: 'A' } },
    { id: 'w_bot', points: [{ x: 100, y: 300 }, { x: 160, y: 300 }], startPin: { instanceId: 'in_bot', pinName: 'P' }, endPin: { instanceId: 'g2', pinName: 'B' } },
    { id: 'w_q', points: [{ x: 240, y: 120 }, { x: 260, y: 120 }], startPin: { instanceId: 'g1', pinName: 'Y' }, endJunctionId: 'j_q' },
    { id: 'w_q_out', points: [{ x: 260, y: 120 }, { x: 360, y: 120 }], startJunctionId: 'j_q', endPin: { instanceId: 'out_q', pinName: 'P' } },
    {
      id: 'w_q_fb',
      points: [{ x: 260, y: 120 }, { x: 260, y: 200 }, { x: 140, y: 200 }, { x: 140, y: 260 }, { x: 160, y: 260 }],
      startJunctionId: 'j_q',
      endPin: { instanceId: 'g2', pinName: 'A' },
    },
    { id: 'w_qb', points: [{ x: 240, y: 280 }, { x: 280, y: 280 }], startPin: { instanceId: 'g2', pinName: 'Y' }, endJunctionId: 'j_qb' },
    { id: 'w_qb_out', points: [{ x: 280, y: 280 }, { x: 360, y: 280 }], startJunctionId: 'j_qb', endPin: { instanceId: 'out_qb', pinName: 'P' } },
    {
      id: 'w_qb_fb',
      points: [{ x: 280, y: 280 }, { x: 280, y: 220 }, { x: 120, y: 220 }, { x: 120, y: 140 }, { x: 160, y: 140 }],
      startJunctionId: 'j_qb',
      endPin: { instanceId: 'g1', pinName: 'B' },
    },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/** Gated SR latch: two input NAND gates (S·EN, R·EN) driving a NAND S̄R̄ latch. */
export function buildGatedSrLatchCell(cellName = 'gated_sr_latch'): Cell {
  const instances = [
    makeInst('g3', 'U_3', 'nand', 200, 100),
    makeInst('g4', 'U_4', 'nand', 200, 300),
    makeInst('g1', 'U_1', 'nand', 360, 120),
    makeInst('g2', 'U_2', 'nand', 360, 280),
    makeInst('in_s', 'IN1', 'in_port', 40, 80, { params: { netName: 'S' } }),
    makeInst('in_en', 'IN2', 'in_port', 40, 200, { params: { netName: 'EN' } }),
    makeInst('in_r', 'IN3', 'in_port', 40, 320, { params: { netName: 'R' } }),
    makeInst('out_q', 'OUT1', 'out_port', 540, 120, { params: { netName: 'Q' } }),
    makeInst('out_qb', 'OUT2', 'out_port', 540, 280, { params: { netName: '\\overline{Q}' } }),
    makeInst('t1', 'TXT1', 'text', 300, 30, { params: { text: 'Gated SR Latch (NAND)', fontSize: '15' } }),
  ];
  // g3: A=(160,80) B=(160,120) Y=(240,100); g4: A=(160,280) B=(160,320) Y=(240,300)
  // g1: A=(320,100) B=(320,140) Y=(400,120); g2: A=(320,260) B=(320,300) Y=(400,280)
  const junctions: Junction[] = [
    { id: 'j_en', position: { x: 120, y: 200 }, explicit: true },
    { id: 'j_q', position: { x: 420, y: 120 }, explicit: true },
    { id: 'j_qb', position: { x: 440, y: 280 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w_s', points: [{ x: 60, y: 80 }, { x: 160, y: 80 }], startPin: { instanceId: 'in_s', pinName: 'P' }, endPin: { instanceId: 'g3', pinName: 'A' } },
    { id: 'w_r', points: [{ x: 60, y: 320 }, { x: 160, y: 320 }], startPin: { instanceId: 'in_r', pinName: 'P' }, endPin: { instanceId: 'g4', pinName: 'B' } },
    { id: 'w_en', points: [{ x: 60, y: 200 }, { x: 120, y: 200 }], startPin: { instanceId: 'in_en', pinName: 'P' }, endJunctionId: 'j_en' },
    { id: 'w_en_t', points: [{ x: 120, y: 200 }, { x: 120, y: 120 }, { x: 160, y: 120 }], startJunctionId: 'j_en', endPin: { instanceId: 'g3', pinName: 'B' } },
    { id: 'w_en_b', points: [{ x: 120, y: 200 }, { x: 120, y: 280 }, { x: 160, y: 280 }], startJunctionId: 'j_en', endPin: { instanceId: 'g4', pinName: 'A' } },
    { id: 'w_sb', points: [{ x: 240, y: 100 }, { x: 320, y: 100 }], startPin: { instanceId: 'g3', pinName: 'Y' }, endPin: { instanceId: 'g1', pinName: 'A' } },
    { id: 'w_rb', points: [{ x: 240, y: 300 }, { x: 320, y: 300 }], startPin: { instanceId: 'g4', pinName: 'Y' }, endPin: { instanceId: 'g2', pinName: 'B' } },
    { id: 'w_q', points: [{ x: 400, y: 120 }, { x: 420, y: 120 }], startPin: { instanceId: 'g1', pinName: 'Y' }, endJunctionId: 'j_q' },
    { id: 'w_q_out', points: [{ x: 420, y: 120 }, { x: 520, y: 120 }], startJunctionId: 'j_q', endPin: { instanceId: 'out_q', pinName: 'P' } },
    {
      id: 'w_q_fb',
      points: [{ x: 420, y: 120 }, { x: 420, y: 200 }, { x: 300, y: 200 }, { x: 300, y: 260 }, { x: 320, y: 260 }],
      startJunctionId: 'j_q',
      endPin: { instanceId: 'g2', pinName: 'A' },
    },
    { id: 'w_qb', points: [{ x: 400, y: 280 }, { x: 440, y: 280 }], startPin: { instanceId: 'g2', pinName: 'Y' }, endJunctionId: 'j_qb' },
    { id: 'w_qb_out', points: [{ x: 440, y: 280 }, { x: 520, y: 280 }], startJunctionId: 'j_qb', endPin: { instanceId: 'out_qb', pinName: 'P' } },
    {
      id: 'w_qb_fb',
      points: [{ x: 440, y: 280 }, { x: 440, y: 220 }, { x: 280, y: 220 }, { x: 280, y: 140 }, { x: 320, y: 140 }],
      startJunctionId: 'j_qb',
      endPin: { instanceId: 'g1', pinName: 'B' },
    },
  ];
  return finalizeCell(cellName, instances, wires, junctions, []);
}

/**
 * Static CMOS D latch (transmission-gate type).
 * EN = 1: TG_1 conducts, Q follows D.  EN = 0: TG_2 closes the INV_1/INV_2 loop and holds Q.
 * \overline{EN} is generated locally by INV_3 and distributed with net labels.
 */
export function buildTgDLatchCell(cellName = 'd_latch'): Cell {
  const instances = [
    makeInst('in_en', 'IN1', 'in_port', 60, 40, { params: { netName: 'EN' } }),
    makeInst('inv3', 'U_3', 'inv', 200, 40),
    makeInst('in_d', 'IN2', 'in_port', 80, 140, { params: { netName: 'D' } }),
    makeInst('tg1', 'TG_1', 'tgate', 200, 140),
    makeInst('inv1', 'U_1', 'inv', 340, 140),
    makeInst('inv2', 'U_2', 'inv', 340, 280, { mirrorX: true }),
    makeInst('tg2', 'TG_2', 'tgate', 280, 200, { rotation: 90 }),
    makeInst('out_qb', 'OUT1', 'out_port', 520, 140, { params: { netName: '\\overline{Q}' } }),
    makeInst('out_q', 'OUT2', 'out_port', 520, 320, { params: { netName: 'Q' } }),
    makeInst('t1', 'TXT1', 'text', 300, -10, { params: { text: 'CMOS D Latch (Transmission-Gate)', fontSize: '15' } }),
  ];
  // inv3: A=(160,40) Y=(240,40); tg1: A=(160,140) B=(240,140) EN=(200,100) ENB=(200,180)
  // inv1: A=(300,140) Y=(380,140); inv2 (mirrorX): A=(380,280) Y=(300,280)
  // tg2 (rot 90): A=(280,160) B=(280,240) EN=(320,200) ENB=(240,200)
  const junctions: Junction[] = [
    { id: 'j_x', position: { x: 280, y: 140 }, explicit: true },
    { id: 'j_qb', position: { x: 420, y: 140 }, explicit: true },
    { id: 'j_q', position: { x: 280, y: 280 }, explicit: true },
  ];
  const wires: Wire[] = [
    { id: 'w_en', points: [{ x: 80, y: 40 }, { x: 160, y: 40 }], startPin: { instanceId: 'in_en', pinName: 'P' }, endPin: { instanceId: 'inv3', pinName: 'A' } },
    { id: 'w_enb', points: [{ x: 240, y: 40 }, { x: 280, y: 40 }], startPin: { instanceId: 'inv3', pinName: 'Y' } },
    { id: 'w_d', points: [{ x: 100, y: 140 }, { x: 160, y: 140 }], startPin: { instanceId: 'in_d', pinName: 'P' }, endPin: { instanceId: 'tg1', pinName: 'A' } },
    { id: 'w_tg1_en', points: [{ x: 200, y: 100 }, { x: 200, y: 80 }], startPin: { instanceId: 'tg1', pinName: 'EN' } },
    { id: 'w_tg1_enb', points: [{ x: 200, y: 180 }, { x: 200, y: 200 }], startPin: { instanceId: 'tg1', pinName: 'ENB' } },
    { id: 'w_x1', points: [{ x: 240, y: 140 }, { x: 280, y: 140 }], startPin: { instanceId: 'tg1', pinName: 'B' }, endJunctionId: 'j_x' },
    { id: 'w_x2', points: [{ x: 280, y: 140 }, { x: 300, y: 140 }], startJunctionId: 'j_x', endPin: { instanceId: 'inv1', pinName: 'A' } },
    { id: 'w_x3', points: [{ x: 280, y: 140 }, { x: 280, y: 160 }], startJunctionId: 'j_x', endPin: { instanceId: 'tg2', pinName: 'A' } },
    { id: 'w_qb1', points: [{ x: 380, y: 140 }, { x: 420, y: 140 }], startPin: { instanceId: 'inv1', pinName: 'Y' }, endJunctionId: 'j_qb' },
    { id: 'w_qb_out', points: [{ x: 420, y: 140 }, { x: 500, y: 140 }], startJunctionId: 'j_qb', endPin: { instanceId: 'out_qb', pinName: 'P' } },
    { id: 'w_qb_fb', points: [{ x: 420, y: 140 }, { x: 420, y: 280 }, { x: 380, y: 280 }], startJunctionId: 'j_qb', endPin: { instanceId: 'inv2', pinName: 'A' } },
    { id: 'w_q1', points: [{ x: 300, y: 280 }, { x: 280, y: 280 }], startPin: { instanceId: 'inv2', pinName: 'Y' }, endJunctionId: 'j_q' },
    { id: 'w_q2', points: [{ x: 280, y: 280 }, { x: 280, y: 240 }], startJunctionId: 'j_q', endPin: { instanceId: 'tg2', pinName: 'B' } },
    { id: 'w_q_out', points: [{ x: 280, y: 280 }, { x: 280, y: 320 }, { x: 500, y: 320 }], startJunctionId: 'j_q', endPin: { instanceId: 'out_q', pinName: 'P' } },
    { id: 'w_tg2_en', points: [{ x: 320, y: 200 }, { x: 340, y: 200 }], startPin: { instanceId: 'tg2', pinName: 'EN' } },
    { id: 'w_tg2_enb', points: [{ x: 240, y: 200 }, { x: 240, y: 220 }], startPin: { instanceId: 'tg2', pinName: 'ENB' } },
  ];
  const labels: NetLabel[] = [
    { id: 'l_enb_src', name: '\\overline{EN}', position: { x: 280, y: 40 }, rotation: 0, wireId: 'w_enb' },
    { id: 'l_tg1_en', name: 'EN', position: { x: 200, y: 80 }, rotation: 0, wireId: 'w_tg1_en' },
    { id: 'l_tg1_enb', name: '\\overline{EN}', position: { x: 200, y: 200 }, rotation: 0, wireId: 'w_tg1_enb' },
    { id: 'l_tg2_en', name: '\\overline{EN}', position: { x: 340, y: 200 }, rotation: 0, wireId: 'w_tg2_en' },
    { id: 'l_tg2_enb', name: 'EN', position: { x: 240, y: 220 }, rotation: 0, wireId: 'w_tg2_enb' },
  ];
  return finalizeCell(cellName, instances, wires, junctions, labels);
}

/** Template IDs that have a faithful internal schematic. */
export const SUBCIRCUIT_TEMPLATE_IDS = [
  'tgate_cmos',
  'dram_1t1c',
  'dram_eq',
  'dram_precharge',
  'dram_blsa',
  'blk_cs',
  'blk_cg',
  'blk_cd',
  'blk_sf',
  'blk_cascode',
  'blk_diff_pair',
  'blk_curr_mirror',
  'blk_active_load',
  'blk_curr_source',
  'blk_curr_sink',
  'cross_inv_latch',
  'sr_latch',
  'set_reset_latch',
  'gated_sr_latch',
  'd_latch',
] as const;

function cloneExampleCell(cell: Cell, name: string): Cell {
  return { ...JSON.parse(JSON.stringify(cell)), id: createId('cell'), name } as Cell;
}

export function createSubcircuitCellFromTemplate(
  templateId: string,
  instanceName: string,
): Cell | null {
  const cleanName = `${templateId}_${instanceName}`.replace(/[^A-Za-z0-9_]/g, '_');
  switch (templateId) {
    case 'tgate_cmos':
      return buildTgateSubcircuitCell(cleanName);
    case 'dram_1t1c':
      return buildDram1t1cCell(cleanName);
    case 'dram_eq':
    case 'dram_precharge':
      return buildDramEqCell(cleanName);
    case 'dram_blsa':
      return cloneExampleCell(createConventionalBlsaExample().cells[0], cleanName);
    case 'blk_cs':
      return buildCommonSourceCell(cleanName);
    case 'blk_cg':
      return buildCommonGateCell(cleanName);
    case 'blk_cd':
    case 'blk_sf':
      return buildSourceFollowerCell(cleanName);
    case 'blk_cascode':
      return buildCascodeCell(cleanName);
    case 'blk_diff_pair':
      return buildDifferentialPairCell(cleanName);
    case 'blk_curr_mirror':
      return buildCurrentMirrorCell(cleanName);
    case 'blk_active_load':
      return buildPmosActiveLoadCell(cleanName);
    case 'blk_curr_source':
      return buildPmosCurrentSourceCell(cleanName);
    case 'blk_curr_sink':
      return buildNmosCurrentSinkCell(cleanName);
    case 'cross_inv_latch':
      return cloneExampleCell(createCrossCoupledLatchExample().cells[0], cleanName);
    case 'sr_latch':
      return buildTwoGateSrLatchCell(cleanName, 'nor', 'R', 'S', 'SR Latch (Cross-Coupled NOR)');
    case 'set_reset_latch':
      return buildTwoGateSrLatchCell(
        cleanName,
        'nand',
        '\\overline{S}',
        '\\overline{R}',
        'Set-Reset Latch (Cross-Coupled NAND)',
      );
    case 'gated_sr_latch':
      return buildGatedSrLatchCell(cleanName);
    case 'd_latch':
      return buildTgDLatchCell(cleanName);
    default:
      return null;
  }
}
