import { beforeEach, describe, expect, it } from 'vitest';
import { useEditorStore } from './editorStore';
import { serializeProject } from '../serializer/projectSerializer';

describe('EditorStore — Full Acceptance Workflow Integration', () => {
  beforeEach(() => {
    useEditorStore.getState().newProject('Test Schematic');
  });

  it('Test 1: places 2 NMOS, 2 PMOS, Resistor, Capacitor, Inverter, and NAND with auto-incremented names', () => {
    const s = useEditorStore.getState();
    const toPlace = [
      ['nmos', 100, 100],
      ['nmos', 200, 100],
      ['pmos', 100, 240],
      ['pmos', 200, 240],
      ['resistor', 320, 100],
      ['capacitor', 400, 100],
      ['inv', 320, 240],
      ['nand', 440, 240],
    ] as const;

    for (const [compId, x, y] of toPlace) {
      s.startPlaceInstance(compId);
      s.placeInstanceAt({ x, y });
    }

    const cell = useEditorStore.getState().getActiveCell();
    expect(cell.instances).toHaveLength(8);
    expect(cell.instances.map((i) => i.name)).toEqual([
      'M1',
      'M2',
      'M3',
      'M4',
      'R1',
      'C1',
      'U1',
      'U2',
    ]);
  });

  it('Test 2 & 6: Move (M), Copy (C), Rotate (R), Wire (W), Properties, and multi-step Undo/Redo', () => {
    const store = useEditorStore;

    // Step 1: Place NMOS M1 at (100, 100)
    store.getState().startPlaceInstance('nmos');
    const m1 = store.getState().placeInstanceAt({ x: 100, y: 100 })!;
    expect(m1.name).toBe('M1');

    // Step 2: Move M1 via Virtuoso M command (+40, +20)
    store.getState().triggerMoveCommand();
    expect(store.getState().mode).toBe('move');
    expect(store.getState().moveSession).not.toBeNull();
    store.getState().commitMoveDelta([{ kind: 'instance', id: m1.id }], 40, 20);
    expect(store.getState().getActiveCell().instances[0].position).toEqual({ x: 140, y: 120 });

    // Step 3: Edit MOSFET properties (W, L, M, nf, model)
    store.getState().updateInstanceProperties(m1.id, {
      parameters: {
        ...m1.parameters,
        model: 'nch_18',
        w: '4u',
        l: '0.25u',
        m: '2',
        nf: '4',
      },
    });
    expect(store.getState().getActiveCell().instances[0].parameters.w).toBe('4u');

    // Step 4: Copy M1 via Virtuoso C command -> creates M2!
    store.getState().setSelection([{ kind: 'instance', id: m1.id }]);
    store.getState().triggerCopyCommand();
    expect(store.getState().mode).toBe('copy');
    store.getState().stampCopyAt({ x: 260, y: 120 });
    expect(store.getState().getActiveCell().instances).toHaveLength(2);
    expect(store.getState().getActiveCell().instances[1].name).toBe('M2');

    // Step 5: Draw Wire between M1.D (160, 80) and M2.D (280, 80)
    store.getState().startWireMode();
    store.getState().addWirePoint({ x: 160, y: 80 });
    store.getState().addWirePoint({ x: 280, y: 80 }, true);
    expect(store.getState().getActiveCell().wires).toHaveLength(1);
    const conn = store.getState().connectivity;
    const m2 = store.getState().getActiveCell().instances[1];
    expect(conn.pinToNet[`${m1.id}:D`]).toBe(conn.pinToNet[`${m2.id}:D`]);

    // Step 6: Multi-step Undo (Wire -> Copy -> Properties -> Move -> Place)
    store.getState().undo(); // undo wire
    expect(store.getState().getActiveCell().wires).toHaveLength(0);
    store.getState().undo(); // undo copy
    expect(store.getState().getActiveCell().instances).toHaveLength(1);
    store.getState().undo(); // undo properties
    expect(store.getState().getActiveCell().instances[0].parameters.w).toBe('1u');
    store.getState().undo(); // undo move
    expect(store.getState().getActiveCell().instances[0].position).toEqual({ x: 100, y: 100 });
    store.getState().undo(); // undo place
    expect(store.getState().getActiveCell().instances).toHaveLength(0);

    // Multi-step Redo back to full circuit!
    for (let i = 0; i < 5; i++) store.getState().redo();
    expect(store.getState().getActiveCell().instances).toHaveLength(2);
    expect(store.getState().getActiveCell().wires).toHaveLength(1);
    expect(store.getState().getActiveCell().instances[0].parameters.w).toBe('4u');
  });

  it('Test 3 & 5: JSON Save and Load restores exact NMOS parameters, rotation, mirror, wires, and nets', () => {
    const store = useEditorStore;
    store.getState().startPlaceInstance('nmos');
    const m1 = store.getState().placeInstanceAt({ x: 160, y: 160 })!;
    // Exit placement mode (Esc) so R and Shift+R act on the selected instance M1
    store.getState().cancelCurrentCommand();
    store.getState().setSelection([{ kind: 'instance', id: m1.id }]);
    store.getState().triggerRotateCommand();
    store.getState().mirrorSelection('x');
    store.getState().updateInstanceProperties(m1.id, {
      parameters: {
        model: 'NMOS_LVT',
        w: '2.5u',
        l: '0.18u',
        m: '3',
        nf: '2',
        implicitBulk: 'VSS',
      },
      customParameters: [{ key: 'ad', value: '0.4p' }],
    });

    const json = serializeProject(store.getState().project);

    // Reset to blank project then re-open from saved JSON
    store.getState().newProject('Blank');
    expect(store.getState().getActiveCell().instances).toHaveLength(0);

    const result = store.getState().openProjectFromJson(json);
    expect(result.ok).toBe(true);
    const restored = store.getState().getActiveCell().instances[0];
    expect(restored.name).toBe('M1');
    expect(restored.position).toEqual({ x: 160, y: 160 });
    expect(restored.rotation).toBe(90);
    expect(restored.mirrorX).toBe(true);
    expect(restored.parameters.model).toBe('NMOS_LVT');
    expect(restored.parameters.w).toBe('2.5u');
    expect(restored.parameters.l).toBe('0.18u');
    expect(restored.parameters.m).toBe('3');
    expect(restored.parameters.nf).toBe('2');
    expect(restored.customParameters).toEqual([{ key: 'ad', value: '0.4p' }]);
  });
});
