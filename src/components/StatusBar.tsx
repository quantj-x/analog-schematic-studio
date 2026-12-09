import React from 'react';
import { useEditorStore } from '../store/editorStore';
import { snapPoint } from '../geometry/geometryEngine';

export const StatusBar: React.FC = () => {
  const project = useEditorStore((s) => s.project);
  const connectivity = useEditorStore((s) => s.connectivity);
  const mode = useEditorStore((s) => s.mode);
  const armedVerb = useEditorStore((s) => s.armedVerb);
  const cursorWorld = useEditorStore((s) => s.cursorWorld);
  const selection = useEditorStore((s) => s.selection);
  const isDirty = useEditorStore((s) => s.isDirty);
  const lastSavedAt = useEditorStore((s) => s.lastSavedAt);

  const cell =
    project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];
  const settings = project.settings;

  const snapped = cell.page.snapToGrid
    ? snapPoint(cursorWorld, cell.page.gridSize)
    : { x: Math.round(cursorWorld.x), y: Math.round(cursorWorld.y) };

  const routeShort =
    settings.wireRoutingMode === 'orthogonal'
      ? '90°'
      : settings.wireRoutingMode === 'octilinear'
        ? '45°'
        : 'Straight';

  const commandLabel = (() => {
    if (armedVerb) return `COMMAND: ${armedVerb.toUpperCase()} MODE`;
    switch (mode) {
      case 'select':
        return 'SELECT MODE';
      case 'wire':
        return `WIRE MODE (${routeShort})`;
      case 'place-instance':
        return 'INSTANCE MODE';
      case 'place-label':
        return 'LABEL MODE';
      case 'place-junction':
        return 'JUNCTION MODE';
      case 'move':
        return 'MOVE MODE';
      case 'copy':
        return 'COPY MODE';
    }
  })();

  return (
    <footer className="status-bar" aria-label="Editor Status">
      <div className="status-item status-mode">{commandLabel}</div>
      <div className="status-sep" />
      <div className="status-item">
        XY:{' '}
        <strong>
          {snapped.x}, {snapped.y}
        </strong>
      </div>
      <div className="status-sep" />
      <div className="status-item">
        Zoom: <strong>{Math.round(cell.viewport.zoom * 100)}%</strong>
      </div>
      <div className="status-sep" />
      <div className="status-item">
        Page:{' '}
        <strong>
          {cell.page.preset === 'free'
            ? 'Free'
            : `${cell.page.preset} ${cell.page.orientation === 'landscape' ? 'L' : 'P'}`}
        </strong>
      </div>
      <div className="status-sep" />
      <div className="status-item">
        Display: <strong>{settings.displayMode}</strong>
      </div>
      <div className="status-sep" />
      <div className="status-item">
        Selected: <strong>{selection.length}</strong>
      </div>
      <div className="status-sep" />
      <div className="status-item">
        Devices: <strong>{cell.instances.length}</strong> · Nets:{' '}
        <strong>{connectivity.nets.length}</strong>
      </div>
      <div className="status-spacer" />
      <div className="status-item status-save">
        {isDirty
          ? 'Modified (Auto-saving...)'
          : lastSavedAt
            ? `Saved ${new Date(lastSavedAt).toLocaleTimeString()}`
            : 'Ready'}
      </div>
    </footer>
  );
};
