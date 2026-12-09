import { describe, expect, it } from 'vitest';
import {
  addWireWithTopology,
  buildOctilinearPath,
  buildOrthogonalPath,
  buildRoutedPath,
  dragWireSegment,
  simplifyOrthogonalPolyline,
  toggleJunctionAtPoint,
  updateWiresForTransformedInstances,
} from './wireEngine';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import { buildPageSettings } from '../model/projectFactory';
import { getComponentDefinition } from '../library/symbols';
import { ComponentInstance, Wire } from '../model/types';

function makeInst(
  id: string,
  name: string,
  componentId: string,
  x: number,
  y: number,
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
  };
}

describe('WireEngine', () => {
  it('builds orthogonal paths and simplifies collinear/duplicate vertices', () => {
    expect(buildOrthogonalPath({ x: 0, y: 0 }, { x: 100, y: 60 }, 'horizontal-first')).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 60 },
    ]);
    expect(buildOrthogonalPath({ x: 0, y: 0 }, { x: 100, y: 60 }, 'vertical-first')).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 60 },
      { x: 100, y: 60 },
    ]);

    expect(
      simplifyOrthogonalPolyline([
        { x: 0, y: 0 },
        { x: 40, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 80 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
    ]);
  });

  it('splits existing wire and creates explicit T-junction on tap, but NOT on crossing', () => {
    const baseWire: Wire = {
      id: 'w1',
      points: [
        { x: 0, y: 100 },
        { x: 200, y: 100 },
      ],
    };

    // Case A: Crossing over baseWire without stopping on it -> NO junction, baseWire untouched
    const crossRes = addWireWithTopology(
      { instances: [], wires: [baseWire], junctions: [] },
      [
        { x: 100, y: 0 },
        { x: 100, y: 200 },
      ],
      getComponentDefinition,
    )!;
    expect(crossRes.junctions).toHaveLength(0);
    expect(crossRes.wires).toHaveLength(2);

    // Case B: T-junction starting strictly on baseWire -> splits baseWire into 2 + creates Junction
    const tapRes = addWireWithTopology(
      { instances: [], wires: [baseWire], junctions: [] },
      [
        { x: 100, y: 100 },
        { x: 100, y: 200 },
      ],
      getComponentDefinition,
    )!;
    expect(tapRes.junctions).toHaveLength(1);
    expect(tapRes.junctions[0].position).toEqual({ x: 100, y: 100 });
    expect(tapRes.wires).toHaveLength(3);
  });

  it('toggles an explicit 4-way junction at a crossing and merges wires back on removal', () => {
    const wH: Wire = { id: 'wH', points: [{ x: 0, y: 100 }, { x: 200, y: 100 }] };
    const wV: Wire = { id: 'wV', points: [{ x: 100, y: 0 }, { x: 100, y: 200 }] };

    const added = toggleJunctionAtPoint({ wires: [wH, wV], junctions: [] }, { x: 100, y: 100 });
    expect(added.action).toBe('added');
    expect(added.junctions).toHaveLength(1);
    expect(added.wires).toHaveLength(4);

    const removed = toggleJunctionAtPoint(
      { wires: added.wires, junctions: added.junctions },
      { x: 100, y: 100 },
    );
    expect(removed.action).toBe('removed');
    expect(removed.junctions).toHaveLength(0);
    expect(removed.wires).toHaveLength(2);
  });

  it('rubber-bands boundary wires orthogonally when a connected component moves', () => {
    const m1 = makeInst('m1', 'M1', 'nmos', 100, 100); // D=(120, 60)
    const r1 = makeInst('r1', 'R1', 'resistor', 200, 0); // N=(200, 40)
    const wire: Wire = {
      id: 'w1',
      points: [
        { x: 120, y: 60 },
        { x: 200, y: 60 },
        { x: 200, y: 40 },
      ],
      startPin: { instanceId: 'm1', pinName: 'D' },
      endPin: { instanceId: 'r1', pinName: 'N' },
    };

    const m1Moved: ComponentInstance = { ...m1, position: { x: 140, y: 120 } }; // D=(160, 80)
    const res = updateWiresForTransformedInstances(
      [m1, r1],
      [m1Moved, r1],
      [wire],
      [],
      getComponentDefinition,
      { movedIds: new Set(['m1']), dx: 40, dy: 20 },
    );

    const updatedPts = res.wires[0].points;
    expect(updatedPts[0]).toEqual({ x: 160, y: 80 });
    expect(updatedPts[updatedPts.length - 1]).toEqual({ x: 200, y: 40 });
    // Verify strict orthogonality of every segment
    for (let i = 0; i < updatedPts.length - 1; i++) {
      const dx = Math.abs(updatedPts[i].x - updatedPts[i + 1].x);
      const dy = Math.abs(updatedPts[i].y - updatedPts[i + 1].y);
      expect(dx === 0 || dy === 0).toBe(true);
    }
  });

  it('drags a wire segment perpendicular while preserving fixed pin attachments', () => {
    const wire: Wire = {
      id: 'w1',
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      startPin: { instanceId: 'a', pinName: 'P' },
      endPin: { instanceId: 'b', pinName: 'N' },
    };
    const dragged = dragWireSegment(wire, 0, { x: 50, y: 40 }, 20);
    expect(dragged.points[0]).toEqual({ x: 0, y: 0 });
    expect(dragged.points[dragged.points.length - 1]).toEqual({ x: 100, y: 0 });
    expect(dragged.points).toContainEqual({ x: 0, y: 40 });
    expect(dragged.points).toContainEqual({ x: 100, y: 40 });
  });

  it('routes Orthogonal (90°), 45° Octilinear, and Straight Line wires accurately (Test C)', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 100, y: 60 };

    // Orthogonal
    expect(buildRoutedPath(a, b, 'orthogonal', 'horizontal-first')).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 60 },
    ]);

    // Straight Line (free angle)
    expect(buildRoutedPath(a, b, 'straight')).toEqual([a, b]);

    // 45° Octilinear: 45° diagonal leg (60,60) + horizontal leg to (100,60) or vice-versa
    const oct = buildOctilinearPath(a, b, 'horizontal-first');
    expect(oct[0]).toEqual(a);
    expect(oct[oct.length - 1]).toEqual(b);
    for (let i = 0; i < oct.length - 1; i++) {
      const dx = Math.abs(oct[i + 1].x - oct[i].x);
      const dy = Math.abs(oct[i + 1].y - oct[i].y);
      // Every segment is strictly 0°, 90°, or 45°!
      expect(dx === 0 || dy === 0 || Math.abs(dx - dy) < 0.01).toBe(true);
    }
  });

  it('keeps crossing diagonal/45° wires isolated unless an explicit Junction is added (Test C)', () => {
    // Two crossing diagonal wires: (0,0)->(120,120) and (0,120)->(120,0), crossing at (60,60)
    const w1: Wire = {
      id: 'w1',
      routingMode: 'straight',
      points: [{ x: 0, y: 0 }, { x: 120, y: 120 }],
    };
    const w2: Wire = {
      id: 'w2',
      routingMode: 'straight',
      points: [{ x: 0, y: 120 }, { x: 120, y: 0 }],
    };

    const baseCell = {
      id: 'c_diag',
      name: 'diag',
      page: buildPageSettings('free', 'landscape'),
      viewport: { panX: 0, panY: 0, zoom: 1 },
      instances: [],
      wires: [w1, w2],
      junctions: [],
      labels: [],
      nets: [],
    };

    // Without explicit junction: crossing detected, 2 distinct electrical nets!
    const gIsolated = computeConnectivity(baseCell, getComponentDefinition);
    expect(gIsolated.crossings).toHaveLength(1);
    expect(gIsolated.crossings[0]).toEqual({ x: 60, y: 60 });
    expect(gIsolated.wireToNet['w1']).not.toBe(gIsolated.wireToNet['w2']);

    // Add explicit junction at (60, 60) -> splits & joins into 1 electrical net!
    const joined = toggleJunctionAtPoint({ wires: [w1, w2], junctions: [] }, { x: 60, y: 60 });
    expect(joined.action).toBe('added');
    const gJoined = computeConnectivity(
      { ...baseCell, wires: joined.wires, junctions: joined.junctions },
      getComponentDefinition,
    );
    expect(gJoined.nets).toHaveLength(1);
    expect(gJoined.crossings).toHaveLength(0);
    expect(gJoined.junctionDotPoints).toContainEqual({ x: 60, y: 60 });
  });
});
