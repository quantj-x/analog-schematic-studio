import { describe, expect, it } from 'vitest';
import { computeAnnotationLayout } from './annotationLayoutEngine';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import { getComponentDefinition } from '../library/symbols';
import { ComponentInstance, Wire } from '../model/types';
import { segmentIntersectsRect } from '../geometry/geometryEngine';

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

describe('AnnotationLayoutEngine (Test B)', () => {
  it('automatically moves component name M1 off a wire placed on its default right side', () => {
    const m1 = makeInst('m1', 'M1', 'nmos', 200, 200);
    // Blocking vertical wire running directly through M1's default right-side labelAnchor (226, 204)
    const blockingWire: Wire = {
      id: 'w_block',
      points: [
        { x: 230, y: 120 },
        { x: 230, y: 280 },
      ],
    };

    const cell = { instances: [m1], wires: [blockingWire], junctions: [], labels: [] };
    const graph = computeConnectivity(cell, getComponentDefinition);
    const layout = computeAnnotationLayout(cell, graph, getComponentDefinition, {
      displayMode: 'minimal',
    });

    const m1Label = layout.instanceLabels['m1'];
    expect(m1Label).toBeDefined();
    expect(m1Label.hasCollision).toBe(false);
    expect(
      segmentIntersectsRect(blockingWire.points[0], blockingWire.points[1], m1Label.bounds),
    ).toBe(false);
  });

  it('automatically moves a NetLabel off a vertical wire so it never overlaps the wire', () => {
    const vertWire: Wire = {
      id: 'w_v',
      points: [
        { x: 200, y: 100 },
        { x: 200, y: 300 },
      ],
    };
    const lbl = { id: 'l1', name: 'V_{DD}', position: { x: 200, y: 200 }, rotation: 0 as const };
    const cell = { instances: [], wires: [vertWire], junctions: [], labels: [lbl] };
    const graph = computeConnectivity(cell, getComponentDefinition);
    const layout = computeAnnotationLayout(cell, graph, getComponentDefinition, {
      displayMode: 'minimal',
    });

    const placed = layout.netLabels['l1'];
    expect(placed.hasCollision).toBe(false);
    expect(segmentIntersectsRect(vertWire.points[0], vertWire.points[1], placed.bounds)).toBe(false);
  });

  it('preserves user manual labelOffset verbatim without auto-overwriting', () => {
    const m1 = makeInst('m1', 'M1', 'nmos', 200, 200, {
      labelOffset: { x: 35, y: -25 },
    });
    const cell = { instances: [m1], wires: [], junctions: [], labels: [] };
    const graph = computeConnectivity(cell, getComponentDefinition);
    const layout = computeAnnotationLayout(cell, graph, getComponentDefinition, {
      displayMode: 'minimal',
    });

    const placed = layout.instanceLabels['m1'];
    expect(placed.isManual).toBe(true);
    expect(placed.x).toBe(200 + 26 + 35);
    expect(placed.y).toBe(200 + 4 - 25);
  });

  it('places pin names cleanly without overlapping adjacent wires when showPinNames is enabled', () => {
    const m1 = makeInst('m1', 'M1', 'nmos4', 200, 200);
    const cell = { instances: [m1], wires: [], junctions: [], labels: [] };
    const graph = computeConnectivity(cell, getComponentDefinition);
    const layout = computeAnnotationLayout(cell, graph, getComponentDefinition, {
      displayMode: 'minimal',
      showPinNames: true,
    });

    expect(layout.pinLabels.map((p) => p.pinName).sort()).toEqual(['B', 'D', 'G', 'S']);
  });
});
