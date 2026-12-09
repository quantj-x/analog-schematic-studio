import { describe, expect, it } from 'vitest';
import { computeConnectivity, extractNetlistIR } from './connectivityEngine';
import {
  addWireWithTopology,
  toggleJunctionAtPoint,
  updateWiresForTransformedInstances,
} from '../wire/wireEngine';
import { getComponentDefinition } from '../library/symbols';
import { Cell, ComponentInstance, Wire } from '../model/types';

function makeInst(
  id: string,
  name: string,
  componentId: string,
  x: number,
  y: number,
  overrides: Partial<ComponentInstance> = {},
): ComponentInstance {
  const def = getComponentDefinition(componentId)!;
  return {
    id,
    name,
    componentId,
    position: { x, y },
    rotation: 0,
    mirrorX: false,
    mirrorY: false,
    parameters: { ...def.defaultParameters },
    customParameters: [],
    ...overrides,
  };
}

describe('ConnectivityEngine — Acceptance Test 4 Scenarios', () => {
  it('1. connects two pins directly via wire', () => {
    const r1 = makeInst('r1', 'R1', 'resistor', 100, 100); // P=(100,60), N=(100,140)
    const c1 = makeInst('c1', 'C1', 'capacitor', 200, 100); // P=(200,60), N=(200,140)
    const res = addWireWithTopology(
      { instances: [r1, c1], wires: [], junctions: [] },
      [
        { x: 100, y: 60 },
        { x: 200, y: 60 },
      ],
      getComponentDefinition,
    )!;

    const graph = computeConnectivity(
      { instances: [r1, c1], wires: res.wires, junctions: res.junctions, labels: [] },
      getComponentDefinition,
    );

    expect(graph.pinToNet['r1:P']).toBeDefined();
    expect(graph.pinToNet['r1:P']).toBe(graph.pinToNet['c1:P']);
    expect(graph.pinToNet['r1:N']).not.toBe(graph.pinToNet['r1:P']);
  });

  it('2 & 3. connects multiple pins via T-junction into one unified net with a junction dot', () => {
    const p1 = makeInst('p1', 'M1', 'pmos', 100, 60); // D=(120,100)
    const n1 = makeInst('n1', 'M2', 'nmos', 100, 180); // D=(120,140)
    const c1 = makeInst('c1', 'C1', 'capacitor', 220, 160); // P=(220,120)

    const step1 = addWireWithTopology(
      { instances: [p1, n1, c1], wires: [], junctions: [] },
      [
        { x: 120, y: 100 },
        { x: 120, y: 140 },
      ],
      getComponentDefinition,
    )!;
    // Tap T-junction at (120, 120) to C1.P (220, 120)
    const step2 = addWireWithTopology(
      { instances: [p1, n1, c1], wires: step1.wires, junctions: step1.junctions },
      [
        { x: 120, y: 120 },
        { x: 220, y: 120 },
      ],
      getComponentDefinition,
    )!;

    const graph = computeConnectivity(
      { instances: [p1, n1, c1], wires: step2.wires, junctions: step2.junctions, labels: [] },
      getComponentDefinition,
    );

    expect(graph.pinToNet['p1:D']).toBe(graph.pinToNet['n1:D']);
    expect(graph.pinToNet['p1:D']).toBe(graph.pinToNet['c1:P']);
    expect(graph.junctionDotPoints).toContainEqual({ x: 120, y: 120 });
  });

  it('4. keeps crossing wires electrically SEPARATE when no junction exists', () => {
    const r1 = makeInst('r1', 'R1', 'resistor', 0, 140); // P=(0,100)
    const r2 = makeInst('r2', 'R2', 'resistor', 200, 140); // P=(200,100)
    const c1 = makeInst('c1', 'C1', 'capacitor', 100, -40); // N=(100,0)
    const c2 = makeInst('c2', 'C2', 'capacitor', 100, 240); // P=(100,200)

    const wH: Wire = {
      id: 'wH',
      points: [
        { x: 0, y: 100 },
        { x: 200, y: 100 },
      ],
      startPin: { instanceId: 'r1', pinName: 'P' },
      endPin: { instanceId: 'r2', pinName: 'P' },
    };
    const wV: Wire = {
      id: 'wV',
      points: [
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ],
      startPin: { instanceId: 'c1', pinName: 'N' },
      endPin: { instanceId: 'c2', pinName: 'P' },
    };

    const graph = computeConnectivity(
      { instances: [r1, r2, c1, c2], wires: [wH, wV], junctions: [], labels: [] },
      getComponentDefinition,
    );

    expect(graph.pinToNet['r1:P']).toBe(graph.pinToNet['r2:P']);
    expect(graph.pinToNet['c1:N']).toBe(graph.pinToNet['c2:P']);
    // CRITICAL: Crossing wires are NOT electrically connected!
    expect(graph.pinToNet['r1:P']).not.toBe(graph.pinToNet['c1:N']);
    expect(graph.crossings).toContainEqual({ x: 100, y: 100 });
    expect(graph.junctionDotPoints).toHaveLength(0);
  });

  it('5. electrically CONNECTS crossing wires when an explicit Junction is added', () => {
    const r1 = makeInst('r1', 'R1', 'resistor', 0, 140);
    const r2 = makeInst('r2', 'R2', 'resistor', 200, 140);
    const c1 = makeInst('c1', 'C1', 'capacitor', 100, -40);
    const c2 = makeInst('c2', 'C2', 'capacitor', 100, 240);

    const wH: Wire = {
      id: 'wH',
      points: [
        { x: 0, y: 100 },
        { x: 200, y: 100 },
      ],
      startPin: { instanceId: 'r1', pinName: 'P' },
      endPin: { instanceId: 'r2', pinName: 'P' },
    };
    const wV: Wire = {
      id: 'wV',
      points: [
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ],
      startPin: { instanceId: 'c1', pinName: 'N' },
      endPin: { instanceId: 'c2', pinName: 'P' },
    };

    const joined = toggleJunctionAtPoint({ wires: [wH, wV], junctions: [] }, { x: 100, y: 100 });
    const graph = computeConnectivity(
      { instances: [r1, r2, c1, c2], wires: joined.wires, junctions: joined.junctions, labels: [] },
      getComponentDefinition,
    );

    expect(graph.pinToNet['r1:P']).toBe(graph.pinToNet['c1:N']);
    expect(graph.pinToNet['r2:P']).toBe(graph.pinToNet['c2:P']);
    expect(graph.crossings).toHaveLength(0);
    expect(graph.junctionDotPoints).toContainEqual({ x: 100, y: 100 });
  });

  it('6, 7 & 8. preserves connectivity after moving, rotating, and mirroring MOSFETs', () => {
    const m1 = makeInst('m1', 'M1', 'nmos', 100, 100); // G=(60,100), D=(120,60), S=(120,140)
    const r1 = makeInst('r1', 'R1', 'resistor', 240, 100); // P=(240,60)
    const step = addWireWithTopology(
      { instances: [m1, r1], wires: [], junctions: [] },
      [
        { x: 120, y: 60 },
        { x: 240, y: 60 },
      ],
      getComponentDefinition,
    )!;

    // Rotate M1 90° and MirrorX
    const m1Transformed: ComponentInstance = { ...m1, rotation: 90, mirrorX: true };
    const updated = updateWiresForTransformedInstances(
      [m1, r1],
      [m1Transformed, r1],
      step.wires,
      step.junctions,
      getComponentDefinition,
    );

    const graph = computeConnectivity(
      { instances: [m1Transformed, r1], wires: updated.wires, junctions: updated.junctions, labels: [] },
      getComponentDefinition,
    );

    expect(graph.pinToNet['m1:D']).toBe(graph.pinToNet['r1:P']);
  });

  it('merges separate clusters via matching NetLabels & extracts SPICE-ready Netlist IR', () => {
    const m1 = makeInst('m1', 'M1', 'nmos', 100, 140); // G=(60,140), D=(120,100), S=(120,180)
    const p1 = makeInst('p1', 'M2', 'pmos', 100, 20); // G=(60,20), S=(120,-20), D=(120,60)
    const vdd = makeInst('vdd1', 'VDD1', 'vdd', 120, -40); // VDD=(120,-20) abuts M2.S!
    const gnd = makeInst('gnd1', 'GND1', 'gnd', 120, 200); // GND=(120,180) abuts M1.S!

    const wDrain: Wire = {
      id: 'wOut',
      points: [
        { x: 120, y: 60 },
        { x: 120, y: 100 },
      ],
      startPin: { instanceId: 'p1', pinName: 'D' },
      endPin: { instanceId: 'm1', pinName: 'D' },
    };

    const labels = [
      { id: 'l1', name: 'VIN', position: { x: 60, y: 20 }, rotation: 0 as const },
      { id: 'l2', name: 'VIN', position: { x: 60, y: 140 }, rotation: 0 as const },
      { id: 'l3', name: 'VOUT', position: { x: 120, y: 80 }, rotation: 0 as const },
    ];

    const cell: Cell = {
      id: 'c1',
      name: 'inverter',
      page: {
        preset: 'free',
        orientation: 'landscape',
        width: 1200,
        height: 800,
        physicalWidthMm: 297,
        physicalHeightMm: 210,
        gridSize: 20,
        showGrid: true,
        snapToGrid: true,
      },
      viewport: { panX: 0, panY: 0, zoom: 1 },
      instances: [m1, p1, vdd, gnd],
      wires: [wDrain],
      junctions: [],
      labels,
      nets: [],
    };

    const graph = computeConnectivity(cell, getComponentDefinition);
    // Both gates merged into single VIN net via NetLabels
    expect(graph.pinToNet['m1:G']).toBe(graph.pinToNet['p1:G']);
    const vinNet = graph.nets.find((n) => n.id === graph.pinToNet['m1:G'])!;
    expect(vinNet.name).toBe('VIN');

    // Drains on VOUT
    const voutNet = graph.nets.find((n) => n.id === graph.pinToNet['m1:D'])!;
    expect(voutNet.name).toBe('VOUT');

    // Extract Netlist IR
    const ir = extractNetlistIR(cell, graph, getComponentDefinition);
    const nmosIr = ir.devices.find((d) => d.name === 'M1')!;
    expect(nmosIr.terminals).toEqual([
      { pin: 'D', net: 'VOUT' },
      { pin: 'G', net: 'VIN' },
      { pin: 'S', net: 'GND' },
      { pin: 'B', net: 'VSS' }, // 3T implicit bulk preserved for SPICE!
    ]);
  });
});
