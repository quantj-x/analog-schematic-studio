import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { App } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useEditorStore } from './store/editorStore';

// Minimal ResizeObserver polyfill for jsdom
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

describe('App UI, Virtuoso Shortcuts & Bulletproof Esc Cancellation (Tests C, D, E)', () => {
  beforeEach(() => {
    useEditorStore.getState().newProject('UI Test Project');
  });

  it('activates I, W, Shift+W, M, C, Q, R, E, Shift+E, Ctrl+E, Shift+P, Ctrl+Z, Ctrl+S and guards text inputs', () => {
    render(<App />);

    // I -> opens Quick Insert modal, Esc closes
    fireEvent.keyDown(window, { key: 'i' });
    expect(screen.getByRole('dialog', { name: 'Add Instance' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Add Instance' })).toBeNull();

    // W -> Wire mode, Shift+W cycles routing mode: orthogonal -> octilinear -> straight -> orthogonal
    fireEvent.keyDown(window, { key: 'w' });
    expect(useEditorStore.getState().mode).toBe('wire');
    expect(useEditorStore.getState().project.settings.wireRoutingMode).toBe('orthogonal');
    fireEvent.keyDown(window, { key: 'W', shiftKey: true });
    expect(useEditorStore.getState().project.settings.wireRoutingMode).toBe('octilinear');
    fireEvent.keyDown(window, { key: 'W', shiftKey: true });
    expect(useEditorStore.getState().project.settings.wireRoutingMode).toBe('straight');
    fireEvent.keyDown(window, { key: 'W', shiftKey: true });
    expect(useEditorStore.getState().project.settings.wireRoutingMode).toBe('orthogonal');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().mode).toBe('select');

    // Place NMOS then test M, C, R, Q, Ctrl+Z, Ctrl+S
    act(() => {
      useEditorStore.getState().startPlaceInstance('nmos');
      useEditorStore.getState().placeInstanceAt({ x: 120, y: 120 });
    });
    fireEvent.keyDown(window, { key: 'Escape' });

    // M -> Move mode + Esc restores original position cleanly
    fireEvent.keyDown(window, { key: 'm' });
    expect(useEditorStore.getState().mode).toBe('move');
    expect(useEditorStore.getState().moveSession).not.toBeNull();
    act(() => {
      const s = useEditorStore.getState();
      s.previewMoveDelta(s.moveSession!.items, 80, 40, s.moveSession!.originCell);
    });
    expect(useEditorStore.getState().getActiveCell().instances[0].position).toEqual({
      x: 200,
      y: 160,
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().mode).toBe('select');
    expect(useEditorStore.getState().getActiveCell().instances[0].position).toEqual({
      x: 120,
      y: 120,
    });

    // C -> Copy mode + Esc stamps nothing
    fireEvent.keyDown(window, { key: 'c' });
    expect(useEditorStore.getState().mode).toBe('copy');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().getActiveCell().instances).toHaveLength(1);

    // R -> rotates selected M1 to 90 deg
    fireEvent.keyDown(window, { key: 'r' });
    expect(useEditorStore.getState().getActiveCell().instances[0].rotation).toBe(90);

    // Q -> opens/focuses Properties panel
    act(() => {
      useEditorStore.getState().setRightPanelOpen(false);
    });
    fireEvent.keyDown(window, { key: 'q' });
    expect(useEditorStore.getState().rightPanelOpen).toBe(true);

    // Guard check: typing 'c' or 'm' inside an <input> must NOT trigger Copy/Move!
    const projectInput = screen.getByLabelText('Project name');
    fireEvent.keyDown(projectInput, { key: 'c' });
    fireEvent.keyDown(projectInput, { key: 'm' });
    expect(useEditorStore.getState().mode).toBe('select');

    // Ctrl+E -> opens Export Studio modal, Esc closes cleanly
    fireEvent.keyDown(window, { key: 'e', ctrlKey: true });
    expect(screen.getByRole('dialog', { name: 'Export Schematic Studio' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Export Schematic Studio' })).toBeNull();

    // Shift+P -> Publication Mode, Esc exits Publication Mode
    fireEvent.keyDown(window, { key: 'P', shiftKey: true });
    expect(useEditorStore.getState().project.settings.publicationMode).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().project.settings.publicationMode).toBe(false);

    // Ctrl+Z -> undoes Rotate (back to 0 deg)
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true });
    expect(useEditorStore.getState().getActiveCell().instances[0].rotation).toBe(0);

    // Ctrl+S -> saves project and clears dirty flag
    fireEvent.keyDown(window, { key: 's', ctrlKey: true });
    expect(useEditorStore.getState().isDirty).toBe(false);
  });

  it('safely cancels every active command with Esc without damaging existing circuits (Test D)', () => {
    render(<App />);
    act(() => {
      useEditorStore.getState().loadExampleById('cmos-inverter');
    });
    const baselineInstCount = useEditorStore.getState().getActiveCell().instances.length;
    const baselineWireCount = useEditorStore.getState().getActiveCell().wires.length;

    // 1. Esc cancels mid-wire draft without touching existing wires
    fireEvent.keyDown(window, { key: 'w' });
    act(() => {
      useEditorStore.getState().addWirePoint({ x: 40, y: 40 });
      useEditorStore.getState().addWirePoint({ x: 100, y: 40 });
    });
    expect(useEditorStore.getState().wireDraft.length).toBeGreaterThan(0);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().mode).toBe('select');
    expect(useEditorStore.getState().wireDraft).toHaveLength(0);
    expect(useEditorStore.getState().getActiveCell().wires).toHaveLength(baselineWireCount);

    // 2. Esc cancels Place Instance mode without adding a device
    act(() => {
      useEditorStore.getState().startPlaceInstance('resistor');
    });
    expect(useEditorStore.getState().mode).toBe('place-instance');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().mode).toBe('select');
    expect(useEditorStore.getState().placingComponentId).toBeNull();
    expect(useEditorStore.getState().getActiveCell().instances).toHaveLength(baselineInstCount);

    // 3. Esc cancels armed Rotate verb, Place Label, and Place Junction cleanly
    act(() => {
      useEditorStore.getState().clearSelection();
    });
    fireEvent.keyDown(window, { key: 'r' });
    expect(useEditorStore.getState().armedVerb).toBe('rotate');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().armedVerb).toBeNull();

    fireEvent.keyDown(window, { key: 'l' });
    expect(useEditorStore.getState().mode).toBe('place-label');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().mode).toBe('select');

    fireEvent.keyDown(window, { key: 'j' });
    expect(useEditorStore.getState().mode).toBe('place-junction');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useEditorStore.getState().mode).toBe('select');

    // 4. Descend into hierarchical CMOS Transmission Gate (E) and return (Shift+E)
    act(() => {
      useEditorStore.getState().startPlaceInstance('tgate_cmos');
      useEditorStore.getState().placeInstanceAt({ x: 480, y: 200 });
      useEditorStore.getState().cancelCurrentCommand();
    });
    const topCellId = useEditorStore.getState().project.activeCellId;
    fireEvent.keyDown(window, { key: 'e' });
    expect(useEditorStore.getState().cellStack).toContain(topCellId);
    expect(useEditorStore.getState().project.activeCellId).not.toBe(topCellId);
    fireEvent.keyDown(window, { key: 'E', shiftKey: true });
    expect(useEditorStore.getState().project.activeCellId).toBe(topCellId);
    expect(useEditorStore.getState().cellStack).toHaveLength(0);
  });

  it('opens and closes About & Welcome modals cleanly and renders ErrorBoundary recovery on crash', () => {
    render(<App />);
    act(() => {
      useEditorStore.getState().openAbout();
    });
    expect(screen.getByRole('dialog', { name: /About Analog Schematic Studio/i })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: /About Analog Schematic Studio/i })).toBeNull();

    act(() => {
      useEditorStore.getState().openWelcome();
    });
    expect(screen.getByRole('dialog', { name: 'Welcome' })).toBeTruthy();
    // Pressing a command key ('w') while welcome is open dismisses welcome AND activates Wire mode
    fireEvent.keyDown(window, { key: 'w' });
    expect(screen.queryByRole('dialog', { name: 'Welcome' })).toBeNull();
    expect(useEditorStore.getState().mode).toBe('wire');
    fireEvent.keyDown(window, { key: 'Escape' });

    // ErrorBoundary renders recovery screen instead of blank page on render exception
    const Boom = () => {
      throw new Error('simulated crash');
    };
    const origError = console.error;
    console.error = () => {};
    try {
      render(
        <ErrorBoundary>
          <Boom />
        </ErrorBoundary>,
      );
      expect(screen.getByRole('alert')).toBeTruthy();
      expect(screen.getByText(/simulated crash/i)).toBeTruthy();
    } finally {
      console.error = origError;
    }
  });
});
