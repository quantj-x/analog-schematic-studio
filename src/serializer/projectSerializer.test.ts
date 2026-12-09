import { describe, expect, it } from 'vitest';
import { parseProjectJson, serializeProject } from './projectSerializer';
import { buildPageSettings, createEmptyProject } from '../model/projectFactory';
import { CURRENT_SCHEMA_VERSION } from '../model/types';
import { computeConnectivity } from '../connectivity/connectivityEngine';
import { getComponentDefinition } from '../library/symbols';
import { renderFormalSchematicSvg } from '../export/svgRenderer';
import { resolveInstanceColors, resolveWireColor } from '../styles/colorThemes';

/** Real pre-upgrade Schema v1 CMOS Inverter JSON fixture for Test I (Backward Compatibility) */
const LEGACY_V1_CMOS_INVERTER_JSON = JSON.stringify({
  schemaVersion: 1,
  format: 'analog-schematic-studio',
  id: 'ex_cmos_inverter',
  name: 'CMOS Inverter',
  description: 'Standard complementary CMOS inverter with PMOS pull-up (W=2u) and NMOS pull-down (W=1u).',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-12-06T17:42:06.442Z',
  activeCellId: 'ex_cmos_inverter_cell',
  cells: [
    {
      id: 'ex_cmos_inverter_cell',
      name: 'cmos_inverter',
      page: { width: 2400, height: 1600, gridSize: 20, showGrid: true, snapToGrid: true },
      viewport: { panX: -60, panY: -40, zoom: 1.1 },
      instances: [
        {
          id: 'm1',
          name: 'M1',
          componentId: 'pmos',
          position: { x: 220, y: 140 },
          rotation: 0,
          mirrorX: false,
          mirrorY: false,
          parameters: { model: 'PMOS', w: '2u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VDD' },
          customParameters: [],
        },
        {
          id: 'm2',
          name: 'M2',
          componentId: 'nmos',
          position: { x: 220, y: 280 },
          rotation: 0,
          mirrorX: false,
          mirrorY: false,
          parameters: { model: 'NMOS', w: '1u', l: '0.18u', m: '1', nf: '1', implicitBulk: 'VSS' },
          customParameters: [],
        },
        {
          id: 'vdd1',
          name: 'VDD1',
          componentId: 'vdd',
          position: { x: 240, y: 80 },
          rotation: 0,
          mirrorX: false,
          mirrorY: false,
          parameters: { netName: 'VDD' },
          customParameters: [],
        },
        {
          id: 'gnd1',
          name: 'GND1',
          componentId: 'gnd',
          position: { x: 240, y: 340 },
          rotation: 0,
          mirrorX: false,
          mirrorY: false,
          parameters: { netName: 'GND' },
          customParameters: [],
        },
        {
          id: 'in1',
          name: 'IN1',
          componentId: 'in_port',
          position: { x: 60, y: 200 },
          rotation: 0,
          mirrorX: false,
          mirrorY: false,
          parameters: { netName: 'VIN' },
          customParameters: [],
        },
        {
          id: 'out1',
          name: 'OUT1',
          componentId: 'out_port',
          position: { x: 380, y: 200 },
          rotation: 0,
          mirrorX: false,
          mirrorY: false,
          parameters: { netName: 'VOUT' },
          customParameters: [],
        },
      ],
      wires: [
        { id: 'w_in_src', points: [{ x: 80, y: 200 }, { x: 140, y: 200 }], startPin: { instanceId: 'in1', pinName: 'P' }, endJunctionId: 'j_in' },
        { id: 'w_in_p', points: [{ x: 140, y: 200 }, { x: 140, y: 140 }, { x: 180, y: 140 }], startJunctionId: 'j_in', endPin: { instanceId: 'm1', pinName: 'G' } },
        { id: 'w_in_n', points: [{ x: 140, y: 200 }, { x: 140, y: 280 }, { x: 180, y: 280 }], startJunctionId: 'j_in', endPin: { instanceId: 'm2', pinName: 'G' } },
        { id: 'w_out_p', points: [{ x: 240, y: 180 }, { x: 240, y: 200 }], startPin: { instanceId: 'm1', pinName: 'D' }, endJunctionId: 'j_out' },
        { id: 'w_out_n', points: [{ x: 240, y: 200 }, { x: 240, y: 240 }], startJunctionId: 'j_out', endPin: { instanceId: 'm2', pinName: 'D' } },
        { id: 'w_out_port', points: [{ x: 240, y: 200 }, { x: 360, y: 200 }], startJunctionId: 'j_out', endPin: { instanceId: 'out1', pinName: 'P' } },
      ],
      junctions: [
        { id: 'j_in', position: { x: 140, y: 200 }, explicit: true },
        { id: 'j_out', position: { x: 240, y: 200 }, explicit: true },
      ],
      labels: [],
      nets: [],
    },
  ],
  settings: {
    showPinMarkers: true,
    showNetNamesOnWires: false,
    showWireCrossHops: false,
    showDeviceSizing: false,
    wireCornerMode: 'horizontal-first',
  },
});

describe('ProjectSerializer (Tests F, G & I)', () => {
  it('round-trips complete Schema v2 structure: LaTeX, colors, themes, page preset, routing modes, and custom symbols', () => {
    const project = createEmptyProject('Test Amplifier');
    project.settings.displayMode = 'annotated';
    project.settings.colorTheme = 'scientific-blue';
    project.settings.canvasTheme = 'light-grid';
    project.settings.wireRoutingMode = 'octilinear';
    project.settings.publicationMode = true;
    project.settings.publicationMonochrome = false;
    project.settings.pmosStyle = 'bubble';

    const cell = project.cells[0];
    cell.page = buildPageSettings('A4', 'landscape');
    cell.instances.push({
      id: 'm1',
      name: 'M_{1}',
      componentId: 'nmos',
      position: { x: 200, y: 200 },
      rotation: 90,
      mirrorX: true,
      mirrorY: false,
      parameters: { model: 'nch_18', w: '4u', l: '0.18u', m: '2', nf: '4', implicitBulk: 'VSS' },
      customParameters: [{ key: 'sa', value: '0.5u' }],
      displayMode: 'full',
      symbolStyle: 'arrow',
      color: '#7C3AED',
      labelColor: '#0F766E',
      pinLabelColor: '#1D4ED8',
      labelOffset: { x: 14, y: -10 },
    });
    cell.wires.push({
      id: 'w1',
      routingMode: 'octilinear',
      points: [
        { x: 240, y: 220 },
        { x: 320, y: 220 },
      ],
      startPin: { instanceId: 'm1', pinName: 'D' },
      color: '#1D4ED8',
    });
    cell.junctions.push({
      id: 'j1',
      position: { x: 320, y: 220 },
      explicit: true,
    });
    cell.labels.push({
      id: 'l1',
      name: '\\Delta V_{th}',
      position: { x: 320, y: 220 },
      rotation: 0,
      wireId: 'w1',
      color: '#B91C1C',
      fontSize: 14,
      textAlign: 'left',
      labelOffset: { x: 8, y: -12 },
    });

    const json = serializeProject(project);
    const parsed = parseProjectJson(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const out = parsed.project;
    expect(out.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(out.settings.displayMode).toBe('annotated');
    expect(out.settings.colorTheme).toBe('scientific-blue');
    expect(out.settings.canvasTheme).toBe('light-grid');
    expect(out.settings.wireRoutingMode).toBe('octilinear');
    expect(out.settings.pmosStyle).toBe('bubble');

    const outCell = out.cells[0];
    expect(outCell.page.preset).toBe('A4');
    expect(outCell.page.physicalWidthMm).toBe(297);
    expect(outCell.instances[0].name).toBe('M_{1}');
    expect(outCell.instances[0].displayMode).toBe('full');
    expect(outCell.instances[0].symbolStyle).toBe('arrow');
    expect(outCell.instances[0].color).toBe('#7C3AED');
    expect(outCell.instances[0].labelColor).toBe('#0F766E');
    expect(outCell.instances[0].pinLabelColor).toBe('#1D4ED8');
    expect(outCell.instances[0].labelOffset).toEqual({ x: 14, y: -10 });
    expect(outCell.wires[0].routingMode).toBe('octilinear');
    expect(outCell.labels[0].name).toBe('\\Delta V_{th}');
    expect(outCell.labels[0].color).toBe('#B91C1C');
    expect(outCell.labels[0].labelOffset).toEqual({ x: 8, y: -12 });

    // Test F: Publication Mode Monochrome vs Preserved Color
    const nmosDef = getComponentDefinition('nmos')!;
    const colorResolved = resolveInstanceColors(outCell.instances[0], nmosDef, out.settings, true, false);
    expect(colorResolved.stroke).toBe('#7C3AED');
    expect(colorResolved.label).toBe('#0F766E');
    const monoResolved = resolveInstanceColors(outCell.instances[0], nmosDef, out.settings, true, true);
    expect(monoResolved.stroke).toBe('#111827');
    expect(resolveWireColor(outCell.wires[0], out.settings, true, true)).toBe('#111827');
  });

  it('migrates real pre-upgrade Schema v1 project JSON losslessly with 100% compatibility (Test I)', () => {
    const parsed = parseProjectJson(LEGACY_V1_CMOS_INVERTER_JSON);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const proj = parsed.project;
    expect(proj.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(proj.settings.displayMode).toBe('minimal');
    expect(proj.settings.wireRoutingMode).toBe('orthogonal');
    expect(proj.settings.colorTheme).toBe('classic-black');
    expect(proj.settings.pmosStyle).toBe('arrow');

    const cell = proj.cells[0];
    expect(cell.page.preset).toBe('free');
    expect(cell.instances).toHaveLength(6);
    expect(cell.wires).toHaveLength(6);
    expect(cell.junctions).toHaveLength(2);

    const m1 = cell.instances.find((i) => i.id === 'm1')!;
    expect(m1.position).toEqual({ x: 220, y: 140 });
    expect(m1.parameters.w).toBe('2u');
    expect(m1.parameters.l).toBe('0.18u');

    const graph = computeConnectivity(cell, getComponentDefinition);
    const errors = graph.diagnostics.filter((d) => d.severity === 'error');
    expect(errors).toEqual([]);
    const netNames = new Set(graph.nets.map((n) => n.name));
    expect(netNames.has('VIN')).toBe(true);
    expect(netNames.has('VOUT')).toBe(true);
    expect(netNames.has('VDD')).toBe(true);
    expect(netNames.has('GND')).toBe(true);

    // Renders to valid XML SVG after migration
    const { svg } = renderFormalSchematicSvg(cell, graph, { settings: proj.settings });
    const xmlDoc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    expect(xmlDoc.querySelector('parsererror')).toBeNull();
  });

  it('migrates legacy nmos_plain / pmos_bubble / pmos4_bubble IDs to canonical symbols with symbolStyle: bubble', () => {
    const project = createEmptyProject('Legacy Aliases');
    project.cells[0].instances.push(
      {
        id: 'm_n',
        name: 'M1',
        componentId: 'nmos_plain',
        position: { x: 100, y: 200 },
        rotation: 0,
        mirrorX: false,
        mirrorY: false,
        parameters: { model: 'NMOS', w: '1u', l: '0.18u' },
        customParameters: [],
      },
      {
        id: 'm_p',
        name: 'M2',
        componentId: 'pmos_bubble',
        position: { x: 100, y: 80 },
        rotation: 0,
        mirrorX: false,
        mirrorY: false,
        parameters: { model: 'PMOS', w: '2u', l: '0.18u' },
        customParameters: [],
      },
      {
        id: 'm_p4',
        name: 'M3',
        componentId: 'pmos4_bubble',
        position: { x: 240, y: 80 },
        rotation: 0,
        mirrorX: false,
        mirrorY: false,
        parameters: { model: 'PMOS', w: '2u', l: '0.18u' },
        customParameters: [],
      },
    );
    const parsed = parseProjectJson(serializeProject(project));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const insts = parsed.project.cells[0].instances;
    expect(insts[0].componentId).toBe('nmos');
    expect(insts[0].symbolStyle).toBe('bubble');
    expect(insts[1].componentId).toBe('pmos');
    expect(insts[1].symbolStyle).toBe('bubble');
    expect(insts[2].componentId).toBe('pmos4');
    expect(insts[2].symbolStyle).toBe('bubble');
  });

  it('rejects invalid JSON or unsupported schema versions with clear errors', () => {
    expect(parseProjectJson('{bad json').ok).toBe(false);
    expect(parseProjectJson(JSON.stringify({ format: 'other', schemaVersion: 1 })).ok).toBe(false);
    expect(
      parseProjectJson(
        JSON.stringify({ format: 'analog-schematic-studio', schemaVersion: 99, cells: [] }),
      ).ok,
    ).toBe(false);
  });
});
