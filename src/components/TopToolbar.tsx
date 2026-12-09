import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  Copy,
  Download,
  Eye,
  FileOutput,
  FilePlus,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Info,
  Keyboard,
  MousePointer2,
  Move,
  Palette,
  PanelRight,
  Redo2,
  RotateCw,
  Save,
  Spline,
  Tag,
  Trash2,
  Undo2,
  Waypoints,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { EXAMPLE_CIRCUITS } from '../examples/exampleCircuits';
import { SCHEMATIC_COLOR_PALETTE } from '../library/razaviTypography';
import { COLOR_THEMES } from '../styles/colorThemes';
import {
  CanvasThemeId,
  MosfetDisplayMode,
  PagePreset,
  PmosSymbolStyle,
  WireRoutingMode,
} from '../model/types';
import { BrandMark } from './BrandMark';
import {
  exportSchematicToPdf,
  exportSchematicToPng,
  exportSchematicToSvg,
} from '../export/exportEngine';

interface TopToolbarProps {
  canvasSizeRef: React.MutableRefObject<{ width: number; height: number }>;
  onOpenFileClick: () => void;
  onOpenNetlistPreview: () => void;
}

type MenuId = 'file' | 'edit' | 'view' | 'place' | 'wire' | 'tools' | 'help' | null;

export const TopToolbar: React.FC<TopToolbarProps> = ({
  canvasSizeRef,
  onOpenFileClick,
  onOpenNetlistPreview,
}) => {
  const [openMenu, setOpenMenu] = useState<MenuId>(null);
  const menuBarRef = useRef<HTMLDivElement>(null);

  const project = useEditorStore((s) => s.project);
  const connectivity = useEditorStore((s) => s.connectivity);
  const history = useEditorStore((s) => s.history);
  const selection = useEditorStore((s) => s.selection);
  const mode = useEditorStore((s) => s.mode);
  const isDirty = useEditorStore((s) => s.isDirty);
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen);

  const cell =
    project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];
  const settings = project.settings;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuBarRef.current && !menuBarRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const closeAnd = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  const store = useEditorStore.getState;
  const selectedInstanceCount = selection.filter((s) => s.kind === 'instance').length;

  const handleExportSvg = () => {
    exportSchematicToSvg(cell, connectivity, project.name, {
      settings,
      displayMode: settings.displayMode,
      showWireCrossHops: settings.showWireCrossHops,
      includePinNames: settings.showPinNames,
      monochrome: settings.publicationMode && settings.publicationMonochrome,
    });
    store().showToast('Exported vector SVG');
  };

  const handleExportPng = async () => {
    try {
      const res = await exportSchematicToPng(cell, connectivity, project.name, 300, settings);
      store().showToast(`Exported 300 PPI PNG (${res.pixelWidth}×${res.pixelHeight} px)`);
    } catch (err) {
      store().showToast(`PNG export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExportPdf = async () => {
    try {
      await exportSchematicToPdf(cell, connectivity, project.name, {
        settings,
        displayMode: settings.displayMode,
        showWireCrossHops: settings.showWireCrossHops,
        includePinNames: settings.showPinNames,
        monochrome: settings.publicationMode && settings.publicationMonochrome,
      });
      store().showToast('Exported Vector PDF');
    } catch (err) {
      store().showToast(`PDF export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const wireModes: Array<{ id: WireRoutingMode; label: string; short: string }> = [
    { id: 'orthogonal', label: 'Orthogonal (90°)', short: '90°' },
    { id: 'octilinear', label: '45° Octilinear', short: '45°' },
    { id: 'straight', label: 'Straight Line', short: 'Line' },
  ];

  const displayModes: Array<{ id: MosfetDisplayMode; label: string; short: string }> = [
    { id: 'minimal', label: 'Minimal (Razavi)', short: 'Min' },
    { id: 'annotated', label: 'Annotated (W/L=...)', short: 'W/L' },
    { id: 'full', label: 'Full Properties', short: 'Full' },
  ];

  return (
    <header className="top-chrome">
      {/* Classic EDA Menu Bar */}
      <div className="menu-bar" ref={menuBarRef}>
        <div className="app-brand">
          <BrandMark size={18} />
          <span className="brand-title">Analog Schematic Studio</span>
        </div>

        <nav className="menu-list" aria-label="Main Menu">
          {/* FILE */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'file' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'file' ? null : 'file')}
            >
              File
            </button>
            {openMenu === 'file' && (
              <div className="menu-dropdown">
                <button onClick={() => closeAnd(() => store().newProject())}>
                  <span>New Project</span>
                </button>
                <button onClick={() => closeAnd(onOpenFileClick)}>
                  <span>Open / Import JSON…</span>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().saveProjectNow())}>
                  <span>Save Project</span>
                  <kbd>Ctrl+S</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().exportProjectAsJson())}>
                  <span>Save As / Export JSON…</span>
                </button>
                <div className="menu-sep" />
                <div className="menu-section-label">Example Circuits</div>
                {EXAMPLE_CIRCUITS.map((ex) => (
                  <button
                    key={ex.id}
                    onClick={() =>
                      closeAnd(() => {
                        store().loadExampleById(ex.id);
                        setTimeout(
                          () =>
                            store().fitToScreen(
                              canvasSizeRef.current.width,
                              canvasSizeRef.current.height,
                            ),
                          0,
                        );
                      })
                    }
                  >
                    <span>{ex.name}</span>
                  </button>
                ))}
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().openExportModal())}>
                  <span>Export Studio (PNG 150–2400 PPI / SVG / PDF)…</span>
                  <kbd>Ctrl+E</kbd>
                </button>
                <button onClick={() => closeAnd(handleExportSvg)}>
                  <span>Quick Export SVG (Vector)</span>
                </button>
                <button onClick={() => closeAnd(() => void handleExportPng())}>
                  <span>Quick Export PNG (300 PPI)</span>
                </button>
                <button onClick={() => closeAnd(() => void handleExportPdf())}>
                  <span>Quick Export PDF (Vector)</span>
                </button>
              </div>
            )}
          </div>

          {/* EDIT */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'edit' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'edit' ? null : 'edit')}
            >
              Edit
            </button>
            {openMenu === 'edit' && (
              <div className="menu-dropdown">
                <button
                  disabled={history.past.length === 0}
                  onClick={() => closeAnd(() => store().undo())}
                >
                  <span>Undo</span>
                  <kbd>Ctrl+Z</kbd>
                </button>
                <button
                  disabled={history.future.length === 0}
                  onClick={() => closeAnd(() => store().redo())}
                >
                  <span>Redo</span>
                  <kbd>Ctrl+Y</kbd>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().triggerMoveCommand())}>
                  <span>Move</span>
                  <kbd>M</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().triggerCopyCommand())}>
                  <span>Copy</span>
                  <kbd>C</kbd>
                </button>
                <button
                  disabled={selection.length === 0}
                  onClick={() => closeAnd(() => store().deleteSelection())}
                >
                  <span>Delete</span>
                  <kbd>Del</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().selectAll())}>
                  <span>Select All</span>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().triggerRotateCommand())}>
                  <span>Rotate 90° CW</span>
                  <kbd>R</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().mirrorSelection('x'))}>
                  <span>Flip Horizontal</span>
                  <kbd>Shift+R</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().mirrorSelection('y'))}>
                  <span>Flip Vertical</span>
                  <kbd>Shift+V</kbd>
                </button>
                <div className="menu-sep" />
                <div className="menu-section-label">Align & Distribute</div>
                <button
                  disabled={selectedInstanceCount < 2}
                  onClick={() => closeAnd(() => store().alignSelection('left'))}
                >
                  <span>Align Left</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 2}
                  onClick={() => closeAnd(() => store().alignSelection('center-x'))}
                >
                  <span>Align Center X</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 2}
                  onClick={() => closeAnd(() => store().alignSelection('right'))}
                >
                  <span>Align Right</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 2}
                  onClick={() => closeAnd(() => store().alignSelection('top'))}
                >
                  <span>Align Top</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 2}
                  onClick={() => closeAnd(() => store().alignSelection('center-y'))}
                >
                  <span>Align Middle Y</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 2}
                  onClick={() => closeAnd(() => store().alignSelection('bottom'))}
                >
                  <span>Align Bottom</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 3}
                  onClick={() => closeAnd(() => store().alignSelection('distribute-h'))}
                >
                  <span>Distribute Horizontally</span>
                </button>
                <button
                  disabled={selectedInstanceCount < 3}
                  onClick={() => closeAnd(() => store().alignSelection('distribute-v'))}
                >
                  <span>Distribute Vertically</span>
                </button>
              </div>
            )}
          </div>

          {/* VIEW */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'view' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'view' ? null : 'view')}
            >
              View
            </button>
            {openMenu === 'view' && (
              <div className="menu-dropdown menu-dropdown-wide">
                <button
                  onClick={() =>
                    closeAnd(() =>
                      store().fitToScreen(
                        canvasSizeRef.current.width,
                        canvasSizeRef.current.height,
                      ),
                    )
                  }
                >
                  <span>Fit to Screen</span>
                  <kbd>F</kbd>
                </button>
                <button
                  onClick={() =>
                    closeAnd(() =>
                      store().fitToSelection(
                        canvasSizeRef.current.width,
                        canvasSizeRef.current.height,
                      ),
                    )
                  }
                >
                  <span>Fit Selection</span>
                  <kbd>Shift+F</kbd>
                </button>
                <div className="menu-sep" />
                <div className="menu-section-label">MOSFET Display Mode</div>
                {displayModes.map((dm) => (
                  <button key={dm.id} onClick={() => closeAnd(() => store().setDisplayMode(dm.id))}>
                    <span>
                      {settings.displayMode === dm.id ? '● ' : '○ '}
                      {dm.label}
                    </span>
                  </button>
                ))}
                <div className="menu-sep" />
                <div className="menu-section-label">MOSFET Symbol Convention</div>
                {(
                  [
                    ['arrow', 'Source arrows (analog textbook)'],
                    ['bubble', 'Bubble PMOS / plain NMOS (digital)'],
                    ['both', 'Arrow + bubble'],
                  ] as Array<[PmosSymbolStyle, string]>
                ).map(([style, label]) => (
                  <button key={style} onClick={() => closeAnd(() => store().setPmosStyle(style))}>
                    <span>
                      {(settings.pmosStyle ?? 'arrow') === style ? '● ' : '○ '}
                      {label}
                    </span>
                  </button>
                ))}
                <div className="menu-sep" />
                <div className="menu-section-label">Global Color Theme</div>
                {COLOR_THEMES.map((t) => (
                  <button key={t.id} onClick={() => closeAnd(() => store().setColorTheme(t.id))}>
                    <span>
                      {settings.colorTheme === t.id ? '● ' : '○ '}
                      {t.label}
                    </span>
                  </button>
                ))}
                <div className="menu-sep" />
                <div className="menu-section-label">Canvas Surface</div>
                {(
                  [
                    ['white-paper', 'White Paper'],
                    ['light-grid', 'Light Drafting Grid'],
                    ['dark-canvas', 'Dark Canvas'],
                  ] as Array<[CanvasThemeId, string]>
                ).map(([id, label]) => (
                  <button key={id} onClick={() => closeAnd(() => store().setCanvasTheme(id))}>
                    <span>
                      {settings.canvasTheme === id ? '● ' : '○ '}
                      {label}
                    </span>
                  </button>
                ))}
                <div className="menu-sep" />
                <div className="menu-section-label">Drawing Page Preset</div>
                {(
                  [
                    ['free', 'Infinite Free Canvas'],
                    ['A4', 'A4 (297 × 210 mm)'],
                    ['A3', 'A3 (420 × 297 mm)'],
                    ['Letter', 'US Letter (279 × 216 mm)'],
                  ] as Array<[PagePreset, string]>
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    onClick={() =>
                      closeAnd(() => store().setPageConfig(preset, cell.page.orientation))
                    }
                  >
                    <span>
                      {cell.page.preset === preset ? '● ' : '○ '}
                      {label}
                    </span>
                  </button>
                ))}
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().togglePublicationMode())}>
                  <span>{settings.publicationMode ? '✓ ' : ''}Publication Mode</span>
                  <kbd>Shift+P</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().togglePublicationMonochrome())}>
                  <span>
                    {settings.publicationMonochrome ? '✓ ' : ''}Publication Monochrome (B&W)
                  </span>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().toggleGrid())}>
                  <span>{cell.page.showGrid ? '✓ ' : ''}Show Grid</span>
                  <kbd>G</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().togglePinMarkers())}>
                  <span>{settings.showPinMarkers ? '✓ ' : ''}Open Pin Circles</span>
                </button>
                <button onClick={() => closeAnd(() => store().togglePinNames())}>
                  <span>{settings.showPinNames ? '✓ ' : ''}Show Pin Names</span>
                </button>
                <button onClick={() => closeAnd(() => store().toggleWireCrossHops())}>
                  <span>{settings.showWireCrossHops ? '✓ ' : ''}Crossing Bridge Hops</span>
                </button>
                <button onClick={() => closeAnd(() => store().toggleNetNamesOnWires())}>
                  <span>{settings.showNetNamesOnWires ? '✓ ' : ''}Net Names on Wires</span>
                </button>
                <button onClick={() => closeAnd(() => store().setRightPanelOpen(!rightPanelOpen))}>
                  <span>{rightPanelOpen ? '✓ ' : ''}Properties Inspector</span>
                  <kbd>Q</kbd>
                </button>
              </div>
            )}
          </div>

          {/* PLACE */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'place' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'place' ? null : 'place')}
            >
              Place
            </button>
            {openMenu === 'place' && (
              <div className="menu-dropdown">
                <button onClick={() => closeAnd(() => store().openQuickInsert())}>
                  <span>Instance Picker…</span>
                  <kbd>I</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().openCustomSymbolModal())}>
                  <span>Create / Import Custom Symbol…</span>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().startPlaceInstance('nmos'))}>
                  <span>NMOS (3-Terminal)</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('pmos'))}>
                  <span>PMOS (3-Terminal)</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('nmos4'))}>
                  <span>NMOS (4-Terminal)</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('pmos4'))}>
                  <span>PMOS (4-Terminal)</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('opamp'))}>
                  <span>Op-Amp / OTA</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('tgate_cmos'))}>
                  <span>CMOS Transmission Gate</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('dram_blsa'))}>
                  <span>Conventional BLSA</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('dram_1t1c'))}>
                  <span>DRAM 1T1C Cell</span>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().startPlaceLabel())}>
                  <span>Net Label (LaTeX)</span>
                  <kbd>L</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('math_text'))}>
                  <span>LaTeX Math Formula</span>
                </button>
                <button onClick={() => closeAnd(() => store().startPlaceInstance('text'))}>
                  <span>Text Annotation</span>
                </button>
              </div>
            )}
          </div>

          {/* WIRE */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'wire' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'wire' ? null : 'wire')}
            >
              Wire
            </button>
            {openMenu === 'wire' && (
              <div className="menu-dropdown">
                <button onClick={() => closeAnd(() => store().startWireMode())}>
                  <span>Start Wire Tool</span>
                  <kbd>W</kbd>
                </button>
                <div className="menu-sep" />
                <div className="menu-section-label">Wire Routing Mode (Shift+W)</div>
                {wireModes.map((wm) => (
                  <button
                    key={wm.id}
                    onClick={() =>
                      closeAnd(() => {
                        store().setWireRoutingMode(wm.id);
                        store().startWireMode();
                      })
                    }
                  >
                    <span>
                      {settings.wireRoutingMode === wm.id ? '● ' : '○ '}
                      {wm.label}
                    </span>
                  </button>
                ))}
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().startPlaceJunction())}>
                  <span>Toggle Junction at Crossing</span>
                  <kbd>J</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().flipWireCornerMode())}>
                  <span>
                    Corner Style:{' '}
                    {settings.wireCornerMode === 'horizontal-first' ? 'H-First' : 'V-First'}
                  </span>
                  <kbd>Space</kbd>
                </button>
              </div>
            )}
          </div>

          {/* TOOLS */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'tools' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'tools' ? null : 'tools')}
            >
              Tools
            </button>
            {openMenu === 'tools' && (
              <div className="menu-dropdown">
                <button onClick={() => closeAnd(() => store().descendIntoInstance())}>
                  <span>Open Selected Subcircuit</span>
                  <kbd>E</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().returnToParentCell())}>
                  <span>Return to Parent Cell</span>
                  <kbd>Shift+E</kbd>
                </button>
                <div className="menu-sep" />
                <button
                  onClick={() =>
                    closeAnd(() => {
                      store().setRightPanelOpen(true);
                      store().setRightPanelTab('nets');
                    })
                  }
                >
                  <span>Connectivity & Net Explorer</span>
                </button>
                <button onClick={() => closeAnd(onOpenNetlistPreview)}>
                  <span>Structural Netlist IR Preview</span>
                </button>
              </div>
            )}
          </div>

          {/* HELP */}
          <div className="menu-item-wrap">
            <button
              className={`menu-trigger ${openMenu === 'help' ? 'active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'help' ? null : 'help')}
            >
              Help
            </button>
            {openMenu === 'help' && (
              <div className="menu-dropdown">
                <button onClick={() => closeAnd(() => store().openShortcutHelp())}>
                  <span>Virtuoso Keyboard Shortcuts</span>
                  <kbd>?</kbd>
                </button>
                <button onClick={() => closeAnd(() => store().openWelcome())}>
                  <span>Welcome Guide</span>
                </button>
                <div className="menu-sep" />
                <button onClick={() => closeAnd(() => store().openAbout())}>
                  <span>About Analog Schematic Studio</span>
                </button>
              </div>
            )}
          </div>
        </nav>

        <div className="project-title-wrap">
          <input
            type="text"
            className="project-name-input"
            value={project.name}
            onChange={(e) => store().setProjectName(e.target.value)}
            aria-label="Project name"
            title="Click to rename project"
          />
          {isDirty && (
            <span className="dirty-badge" title="Unsaved changes">
              ●
            </span>
          )}
        </div>
      </div>

      {/* Main EDA Icon Toolbar */}
      <div className="icon-toolbar" role="toolbar" aria-label="Schematic Tools">
        <div className="tb-group">
          <button className="tb-btn" title="New Project" onClick={() => store().newProject()}>
            <FilePlus size={15} />
          </button>
          <button className="tb-btn" title="Open Project JSON" onClick={onOpenFileClick}>
            <FolderOpen size={15} />
          </button>
          <button
            className="tb-btn"
            title="Save Project (Ctrl+S)"
            onClick={() => store().saveProjectNow()}
          >
            <Save size={15} />
          </button>
          <button
            className="tb-btn"
            title="Export Project JSON"
            onClick={() => store().exportProjectAsJson()}
          >
            <Download size={15} />
            <span className="tb-label">JSON</span>
          </button>
        </div>

        <div className="tb-divider" />

        <div className="tb-group">
          <button
            className="tb-btn"
            title="Undo (Ctrl+Z)"
            disabled={history.past.length === 0}
            onClick={() => store().undo()}
          >
            <Undo2 size={15} />
          </button>
          <button
            className="tb-btn"
            title="Redo (Ctrl+Y)"
            disabled={history.future.length === 0}
            onClick={() => store().redo()}
          >
            <Redo2 size={15} />
          </button>
        </div>

        <div className="tb-divider" />

        <div className="tb-group">
          <button
            className={`tb-btn ${mode === 'select' ? 'active' : ''}`}
            title="Select (Esc)"
            onClick={() => store().setMode('select')}
          >
            <MousePointer2 size={15} />
          </button>
          <button
            className={`tb-btn ${mode === 'wire' ? 'active' : ''}`}
            title="Wire (W)"
            onClick={() => store().startWireMode()}
          >
            <Spline size={15} />
            <span className="tb-label">Wire</span>
          </button>

          {/* Compact 3-mode Wire Routing Segmented Switcher */}
          <div className="tb-segmented" role="group" aria-label="Wire Routing Mode">
            {wireModes.map((wm) => (
              <button
                key={wm.id}
                type="button"
                className={`tb-seg-btn ${settings.wireRoutingMode === wm.id ? 'active' : ''}`}
                title={`${wm.label} (Shift+W)`}
                onClick={() => store().setWireRoutingMode(wm.id)}
              >
                {wm.short}
              </button>
            ))}
          </div>

          <button
            className={`tb-btn ${mode === 'place-junction' ? 'active' : ''}`}
            title="Toggle Junction (J)"
            onClick={() => store().startPlaceJunction()}
          >
            <Waypoints size={15} />
          </button>
          <button
            className={`tb-btn ${mode === 'place-label' ? 'active' : ''}`}
            title="Net Label (L) — LaTeX supported"
            onClick={() => store().startPlaceLabel()}
          >
            <Tag size={15} />
          </button>
        </div>

        <div className="tb-divider" />

        <div className="tb-group">
          <button
            className={`tb-btn ${mode === 'move' ? 'active' : ''}`}
            title="Move (M)"
            onClick={() => store().triggerMoveCommand()}
          >
            <Move size={15} />
          </button>
          <button
            className={`tb-btn ${mode === 'copy' ? 'active' : ''}`}
            title="Copy (C)"
            onClick={() => store().triggerCopyCommand()}
          >
            <Copy size={15} />
          </button>
          <button
            className="tb-btn"
            title="Rotate 90° CW (R)"
            onClick={() => store().triggerRotateCommand()}
          >
            <RotateCw size={15} />
          </button>
          <button
            className="tb-btn"
            title="Flip Horizontal (Shift+R)"
            onClick={() => store().mirrorSelection('x')}
          >
            <FlipHorizontal2 size={15} />
          </button>
          <button
            className="tb-btn"
            title="Flip Vertical (Shift+V)"
            onClick={() => store().mirrorSelection('y')}
          >
            <FlipVertical2 size={15} />
          </button>
          <button
            className="tb-btn"
            title="Delete Selection (Del)"
            disabled={selection.length === 0}
            onClick={() => store().deleteSelection()}
          >
            <Trash2 size={15} />
          </button>
        </div>

        {selectedInstanceCount >= 2 && (
          <>
            <div className="tb-divider" />
            <div className="tb-group">
              <button
                className="tb-btn"
                title="Align Left"
                onClick={() => store().alignSelection('left')}
              >
                <AlignStartVertical size={15} />
              </button>
              <button
                className="tb-btn"
                title="Align Center X"
                onClick={() => store().alignSelection('center-x')}
              >
                <AlignCenterVertical size={15} />
              </button>
              <button
                className="tb-btn"
                title="Align Right"
                onClick={() => store().alignSelection('right')}
              >
                <AlignEndVertical size={15} />
              </button>
              <button
                className="tb-btn"
                title="Align Top"
                onClick={() => store().alignSelection('top')}
              >
                <AlignStartHorizontal size={15} />
              </button>
              <button
                className="tb-btn"
                title="Align Middle Y"
                onClick={() => store().alignSelection('center-y')}
              >
                <AlignCenterHorizontal size={15} />
              </button>
              <button
                className="tb-btn"
                title="Align Bottom"
                onClick={() => store().alignSelection('bottom')}
              >
                <AlignEndHorizontal size={15} />
              </button>
            </div>
          </>
        )}

        <div className="tb-divider" />

        {/* Display Mode & Publication Controls (zoom / fit / grid live in the canvas HUD) */}
        <div className="tb-group">
          {/* 3-Mode MOSFET Display Mode Segmented Switcher */}
          <div className="tb-segmented" role="group" aria-label="MOSFET Display Mode">
            {displayModes.map((dm) => (
              <button
                key={dm.id}
                type="button"
                className={`tb-seg-btn ${settings.displayMode === dm.id ? 'active' : ''}`}
                title={dm.label}
                onClick={() => store().setDisplayMode(dm.id)}
              >
                {dm.short}
              </button>
            ))}
          </div>

          <button
            className={`tb-btn ${settings.publicationMode ? 'active' : ''}`}
            title="Publication Mode (Shift+P) — Clean textbook/paper view"
            onClick={() => store().togglePublicationMode()}
          >
            <Eye size={14} />
            <span className="tb-label">Pub</span>
          </button>
        </div>

        {selection.length > 0 && (
          <>
            <div className="tb-divider" />
            <SelectionColorMenu onPick={(hex) => store().setSelectionColor(hex)} />
          </>
        )}

        <div className="tb-spacer" />

        <div className="tb-group">
          <button
            className="tb-btn tb-export-primary"
            title="Export Studio — PNG (150–2400 PPI), vector SVG & PDF (Ctrl+E)"
            onClick={() => store().openExportModal()}
          >
            <FileOutput size={14} />
            <span className="tb-label">Export</span>
          </button>
          <button
            className="tb-btn"
            title="Keyboard Shortcuts (?)"
            onClick={() => store().openShortcutHelp()}
          >
            <Keyboard size={15} />
          </button>
          <button
            className={`tb-btn ${rightPanelOpen ? 'active' : ''}`}
            title="Toggle Properties Panel (Q)"
            onClick={() => store().setRightPanelOpen(!rightPanelOpen)}
          >
            <PanelRight size={15} />
          </button>
          <button className="tb-btn" title="About" onClick={() => store().openAbout()}>
            <Info size={15} />
          </button>
        </div>
      </div>
    </header>
  );
};

/** Compact colour picker for the current selection (fixed-positioned so toolbar scroll never clips it). */
const SelectionColorMenu: React.FC<{ onPick: (hex: string | undefined) => void }> = ({ onPick }) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 68, left: 600 });
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setCoords({
        top: Math.round(rect.bottom + 6),
        left: Math.max(8, Math.min(Math.round(rect.left), window.innerWidth - 208)),
      });
    }
    setOpen((v) => !v);
  };

  return (
    <div className="tb-group tb-popover-wrap" ref={ref}>
      <button
        ref={btnRef}
        type="button"
        className={`tb-btn ${open ? 'active' : ''}`}
        title="Colour of selected objects"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={toggleOpen}
      >
        <Palette size={15} />
      </button>
      {open && (
        <div
          className="tb-popover"
          role="menu"
          aria-label="Selection colour"
          style={{ top: coords.top, left: coords.left }}
        >
          <div className="tb-popover-swatches">
            {SCHEMATIC_COLOR_PALETTE.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                className="tb-swatch-btn"
                title={swatch.name}
                aria-label={`Set colour ${swatch.name}`}
                style={{ backgroundColor: swatch.hex }}
                onClick={() => {
                  onPick(swatch.hex);
                  setOpen(false);
                }}
              />
            ))}
          </div>
          <div className="tb-popover-row">
            <label className="tb-popover-custom">
              <input
                type="color"
                defaultValue="#1D4ED8"
                onChange={(e) => onPick(e.target.value)}
                aria-label="Custom colour"
              />
              <span>Custom…</span>
            </label>
            <button
              type="button"
              className="tb-popover-reset"
              onClick={() => {
                onPick(undefined);
                setOpen(false);
              }}
            >
              Reset to theme
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
