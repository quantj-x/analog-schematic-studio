import { describe, expect, it } from 'vitest';
import { EXAMPLE_CIRCUITS } from './exampleCircuits';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import { getComponentDefinition } from '../library/symbols';
import { parseProjectJson, serializeProject } from '../serializer/projectSerializer';
import { renderFormalSchematicSvg } from '../export/svgRenderer';
import { computeAnnotationLayout } from '../layout/annotationLayoutEngine';

describe('Example Circuits Electrical & Serialization Verification', () => {
  for (const entry of EXAMPLE_CIRCUITS) {
    it(`verifies ${entry.name}: zero floating pins, zero errors, valid JSON round-trip & SVG export`, () => {
      const proj = entry.create();
      const cell = proj.cells[0];
      const graph = computeConnectivity(cell, getComponentDefinition);

      // No electrical errors (no shorted supplies, no duplicate names, no floating pins!)
      const errors = graph.diagnostics.filter((d) => d.severity === 'error');
      const floating = graph.diagnostics.filter((d) => d.code === 'FLOATING_PIN');
      expect(errors, `${entry.name} errors`).toEqual([]);
      expect(floating, `${entry.name} floating pins`).toEqual([]);

      // Serialize & round-trip JSON cleanly
      const json = serializeProject(proj);
      const parsed = parseProjectJson(json);
      expect(parsed.ok).toBe(true);

      // Formal SVG render succeeds with strictly valid XML (no parsererror, no backslash-escaped quotes)
      const { svg, width, height } = renderFormalSchematicSvg(cell, graph, {
        settings: proj.settings,
      });
      expect(svg).toContain('<svg ');
      expect(svg).not.toContain('\\"');
      const xmlDoc = new DOMParser().parseFromString(svg, 'image/svg+xml');
      expect(xmlDoc.querySelector('parsererror')).toBeNull();
      expect(width).toBeGreaterThan(100);
      expect(height).toBeGreaterThan(100);

      // Annotation Layout Engine verifies zero label collisions in default minimal Razavi mode!
      const layout = computeAnnotationLayout(cell, graph, getComponentDefinition, {
        displayMode: 'minimal',
      });
      expect(layout.collisionCount, `${entry.name} label collisions`).toBe(0);
    });
  }

  it('verifies Cross-Coupled Latch has distinct Q and QB nets with 2 non-connecting crossings', () => {
    const proj = EXAMPLE_CIRCUITS.find((e) => e.id === 'cross-coupled-latch')!.create();
    const cell = proj.cells[0];
    const graph = computeConnectivity(cell, getComponentDefinition);

    // M1/M2 drains are Q and drive M3/M4 gates
    expect(graph.pinToNet['m1:D']).toBe(graph.pinToNet['m2:D']);
    expect(graph.pinToNet['m1:D']).toBe(graph.pinToNet['m3:G']);
    expect(graph.pinToNet['m1:D']).toBe(graph.pinToNet['m4:G']);

    // M3/M4 drains are QB and drive M1/M2 gates
    expect(graph.pinToNet['m3:D']).toBe(graph.pinToNet['m4:D']);
    expect(graph.pinToNet['m3:D']).toBe(graph.pinToNet['m1:G']);
    expect(graph.pinToNet['m3:D']).toBe(graph.pinToNet['m2:G']);

    // Q and QB MUST remain separate nets despite crossing wires!
    expect(graph.pinToNet['m1:D']).not.toBe(graph.pinToNet['m3:D']);
    expect(graph.crossings.length).toBe(2);
  });

  it('verifies Conventional BLSA isolates BL, BLB, SAP, SAN, VDD, GND, SAE, SAEB cleanly', () => {
    const proj = EXAMPLE_CIRCUITS.find((e) => e.id === 'conventional-blsa')!.create();
    const cell = proj.cells[0];
    const graph = computeConnectivity(cell, getComponentDefinition);

    const netNames = new Set(graph.nets.map((n) => n.name));
    for (const expected of ['VDD', 'GND', 'SAP', 'SAN', 'BL', 'BLB', 'SAE', 'SAEB']) {
      expect(netNames.has(expected), `BLSA missing net ${expected}`).toBe(true);
    }
    expect(graph.pinToNet['m1:D']).not.toBe(graph.pinToNet['m2:D']);
    expect(graph.pinToNet['m1:S']).toBe(graph.pinToNet['m5:D']); // SAP
    expect(graph.pinToNet['m3:S']).toBe(graph.pinToNet['m6:D']); // SAN
  });
});
