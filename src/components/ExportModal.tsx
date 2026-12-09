import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download, FileImage, FileText, Layers, X } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { ExportConfig } from '../model/types';

type ExportFormat = ExportConfig['format'];
type ExportBackground = ExportConfig['background'];
type ExportArea = ExportConfig['area'];
import {
  renderFormalSchematicSvg,
  resolveExportGeometry,
} from '../export/svgRenderer';
import {
  buildSvgRenderOptionsFromConfig,
  executeConfiguredExport,
} from '../export/exportEngine';

const PPI_PRESETS = [150, 300, 600, 1200, 2400];

export const ExportModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.exportModalOpen);
  const closeExportModal = useEditorStore((s) => s.closeExportModal);
  const project = useEditorStore((s) => s.project);
  const connectivity = useEditorStore((s) => s.connectivity);
  const selection = useEditorStore((s) => s.selection);

  const [format, setFormat] = useState<ExportFormat>('png');
  const [ppi, setPpi] = useState<number>(600);
  const [customPpiMode, setCustomPpiMode] = useState(false);
  const [background, setBackground] = useState<ExportBackground>('white');
  const [customBg, setCustomBg] = useState('#FFFFFF');
  const [area, setArea] = useState<ExportArea>('entire');
  const [includeLabels, setIncludeLabels] = useState(true);
  const [includeComponentNames, setIncludeComponentNames] = useState(true);
  const [includePinNames, setIncludePinNames] = useState(false);
  const [includeAnnotations, setIncludeAnnotations] = useState(true);
  const [includeGrid, setIncludeGrid] = useState(false);
  const [publicationMode, setPublicationMode] = useState(true);
  const [monochrome, setMonochrome] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cell =
    project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];

  const config: ExportConfig = useMemo(
    () => ({
      format,
      ppi: Math.max(72, Math.min(2400, Math.round(ppi || 300))),
      background,
      customBackgroundColor: customBg,
      area: area === 'selection' && selection.length === 0 ? 'entire' : area,
      includeLabels,
      includeComponentNames,
      includePinNames,
      includeAnnotations,
      includeGrid,
      publicationMode,
      monochrome,
    }),
    [
      format,
      ppi,
      background,
      customBg,
      area,
      selection.length,
      includeLabels,
      includeComponentNames,
      includePinNames,
      includeAnnotations,
      includeGrid,
      publicationMode,
      monochrome,
    ],
  );

  const geom = useMemo(
    () => resolveExportGeometry(cell, config, selection),
    [cell, config, selection],
  );

  const previewSvg = useMemo(() => {
    if (!isOpen) return '';
    const opts = buildSvgRenderOptionsFromConfig(
      config,
      project.settings,
      selection,
      geom.viewBox,
    );
    const { svg } = renderFormalSchematicSvg(cell, connectivity, opts);
    return svg;
  }, [isOpen, config, project.settings, selection, geom.viewBox, cell, connectivity]);

  if (!isOpen) return null;

  const megapixels = (geom.pixelWidth * geom.pixelHeight) / 1_000_000;
  const usesTiledStreaming =
    format === 'png' &&
    (geom.pixelWidth > 12000 || geom.pixelHeight > 12000 || geom.pixelWidth * geom.pixelHeight > 80_000_000);
  const isVeryLargePng = format === 'png' && megapixels > 100;

  const handleExport = async () => {
    setExporting(true);
    setProgress(0.05);
    setErrorMsg(null);
    try {
      const res = await executeConfiguredExport(
        cell,
        connectivity,
        project.name,
        config,
        project.settings,
        selection,
        (frac) => setProgress(frac),
      );
      const toastText =
        config.format === 'png'
          ? `Exported ${config.ppi} PPI PNG (${res.pixelWidth}×${res.pixelHeight} px)`
          : config.format === 'svg'
            ? 'Exported Publication Vector SVG'
            : `Exported Vector PDF (${geom.physicalWidthMm}×${geom.physicalHeightMm} mm)`;
      useEditorStore.getState().showToast(toastText);
      closeExportModal();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
      setProgress(0);
    }
  };

  return (
    <div className="modal-backdrop" onClick={exporting ? undefined : closeExportModal}>
      <div
        className="modal-card export-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Export Schematic Studio"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <strong>Publication Export Studio</strong>
            <span className="modal-sub">
              Vector SVG, Vector PDF, and Ultra-High-Resolution PNG (150 – 2400 PPI with exact DPI metadata)
            </span>
          </div>
          <button
            className="modal-close"
            disabled={exporting}
            onClick={closeExportModal}
            aria-label="Close export dialog"
          >
            <X size={16} />
          </button>
        </div>

        <div className="export-layout">
          {/* Left: Live Vector Preview & Exact Output Specification */}
          <div className="export-preview-pane">
            <div className="export-preview-label">Live Publication Preview</div>
            <div
              className={`export-preview-stage ${background === 'transparent' ? 'checkerboard' : ''}`}
              dangerouslySetInnerHTML={{ __html: previewSvg }}
            />
            <div className="export-spec-card">
              <div className="export-spec-row">
                <span>Physical Size</span>
                <strong>
                  {geom.physicalWidthMm} × {geom.physicalHeightMm} mm
                </strong>
              </div>
              {format === 'png' && (
                <>
                  <div className="export-spec-row">
                    <span>Output Pixels ({config.ppi} PPI)</span>
                    <strong>
                      {geom.pixelWidth.toLocaleString()} × {geom.pixelHeight.toLocaleString()} px
                    </strong>
                  </div>
                  <div className="export-spec-row">
                    <span>Raster Engine</span>
                    <strong>
                      {megapixels.toFixed(1)} MP ·{' '}
                      {usesTiledStreaming ? 'Tiled Streaming PNG + pHYs' : 'Direct Canvas + pHYs'}
                    </strong>
                  </div>
                </>
              )}
              {format !== 'png' && (
                <div className="export-spec-row">
                  <span>Output Engine</span>
                  <strong>
                    {format === 'svg'
                      ? 'Pure Vector XML SVG (Resolution Independent)'
                      : 'Pure Vector PDF (72 pt/in exact mm geometry)'}
                  </strong>
                </div>
              )}
            </div>

            {isVeryLargePng && (
              <div className="export-warning-banner">
                <AlertTriangle size={14} />
                <span>
                  Ultra-high-res image ({megapixels.toFixed(0)} MP). Uses tiled streaming PNG encoding to stay within browser canvas limits; generation may take several seconds.
                </span>
              </div>
            )}

            {errorMsg && <div className="export-error-banner">{errorMsg}</div>}
          </div>

          {/* Right: Export Controls */}
          <div className="export-controls-pane">
            <div className="export-section">
              <div className="export-section-title">Format</div>
              <div className="export-format-grid">
                <button
                  type="button"
                  className={`export-choice-btn ${format === 'png' ? 'active' : ''}`}
                  onClick={() => setFormat('png')}
                >
                  <FileImage size={14} />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  className={`export-choice-btn ${format === 'svg' ? 'active' : ''}`}
                  onClick={() => setFormat('svg')}
                >
                  <Layers size={14} />
                  <span>SVG</span>
                </button>
                <button
                  type="button"
                  className={`export-choice-btn ${format === 'pdf' ? 'active' : ''}`}
                  onClick={() => setFormat('pdf')}
                >
                  <FileText size={14} />
                  <span>PDF</span>
                </button>
              </div>
            </div>

            {format === 'png' && (
              <div className="export-section">
                <div className="export-section-title">Resolution (PPI / DPI)</div>
                <div className="export-ppi-grid">
                  {PPI_PRESETS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      className={`export-ppi-btn ${!customPpiMode && ppi === val ? 'active' : ''}`}
                      onClick={() => {
                        setCustomPpiMode(false);
                        setPpi(val);
                      }}
                    >
                      {val}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`export-ppi-btn ${customPpiMode ? 'active' : ''}`}
                    onClick={() => setCustomPpiMode(true)}
                  >
                    Custom
                  </button>
                </div>
                {customPpiMode && (
                  <label className="prop-field" style={{ marginTop: 6 }}>
                    <span>Custom PPI (72 – 2400)</span>
                    <input
                      type="number"
                      min={72}
                      max={2400}
                      step={10}
                      value={ppi}
                      onChange={(e) => setPpi(Number(e.target.value) || 300)}
                    />
                  </label>
                )}
              </div>
            )}

            <div className="export-section">
              <div className="export-section-title">Export Area</div>
              <div className="export-format-grid">
                <button
                  type="button"
                  className={`export-choice-btn ${area === 'entire' ? 'active' : ''}`}
                  onClick={() => setArea('entire')}
                >
                  Entire Circuit
                </button>
                <button
                  type="button"
                  className={`export-choice-btn ${area === 'selection' ? 'active' : ''}`}
                  disabled={selection.length === 0}
                  onClick={() => setArea('selection')}
                >
                  Selection ({selection.length})
                </button>
                <button
                  type="button"
                  className={`export-choice-btn ${area === 'page' ? 'active' : ''}`}
                  onClick={() => setArea('page')}
                >
                  Page ({cell.page.preset === 'free' ? 'A4' : cell.page.preset})
                </button>
              </div>
            </div>

            <div className="export-section">
              <div className="export-section-title">Background</div>
              <div className="export-format-grid">
                <button
                  type="button"
                  className={`export-choice-btn ${background === 'white' ? 'active' : ''}`}
                  onClick={() => setBackground('white')}
                >
                  White
                </button>
                <button
                  type="button"
                  className={`export-choice-btn ${background === 'transparent' ? 'active' : ''}`}
                  disabled={format === 'pdf'}
                  onClick={() => setBackground('transparent')}
                >
                  Transparent
                </button>
                <button
                  type="button"
                  className={`export-choice-btn ${background === 'custom' ? 'active' : ''}`}
                  onClick={() => setBackground('custom')}
                >
                  Custom
                </button>
              </div>
              {background === 'custom' && (
                <div className="custom-theme-row" style={{ marginTop: 6 }}>
                  <span>Background Color</span>
                  <input
                    type="color"
                    value={customBg}
                    onChange={(e) => setCustomBg(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="export-section">
              <div className="export-section-title">Layers & Publication Styling</div>
              <div className="export-check-grid">
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={includeComponentNames}
                    onChange={(e) => setIncludeComponentNames(e.target.checked)}
                  />
                  <span>Component Names</span>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={includeLabels}
                    onChange={(e) => setIncludeLabels(e.target.checked)}
                  />
                  <span>Net Labels</span>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={includePinNames}
                    onChange={(e) => setIncludePinNames(e.target.checked)}
                  />
                  <span>Pin Names</span>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={includeAnnotations}
                    onChange={(e) => setIncludeAnnotations(e.target.checked)}
                  />
                  <span>Annotations / Notes</span>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={includeGrid}
                    onChange={(e) => setIncludeGrid(e.target.checked)}
                  />
                  <span>Include Grid</span>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={publicationMode}
                    onChange={(e) => setPublicationMode(e.target.checked)}
                  />
                  <span>Publication Mode</span>
                </label>
                {publicationMode && (
                  <label className="prop-checkbox">
                    <input
                      type="checkbox"
                      checked={monochrome}
                      onChange={(e) => setMonochrome(e.target.checked)}
                    />
                    <span>Monochrome (B&W Paper)</span>
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer export-footer">
          {exporting && (
            <div className="export-progress-wrap">
              <div className="export-progress-track">
                <div
                  className="export-progress-fill"
                  style={{ width: `${Math.round(progress * 100)}%` }}
                />
              </div>
              <span className="export-progress-text">{Math.round(progress * 100)}%</span>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <button
              type="button"
              className="mini-btn"
              disabled={exporting}
              onClick={closeExportModal}
            >
              Cancel
            </button>
            <button
              type="button"
              className="mini-btn active"
              disabled={exporting}
              onClick={() => void handleExport()}
            >
              <Download size={13} />
              <span>
                {exporting
                  ? 'Rendering…'
                  : format === 'png'
                    ? `Export ${config.ppi} PPI PNG`
                    : `Export ${format.toUpperCase()}`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
