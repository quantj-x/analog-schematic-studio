import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import {
  ComponentCategory,
  CustomSymbolSpec,
  PinDefinition,
  SymbolPrimitive,
} from '../model/types';
import {
  COMPONENT_CATEGORIES,
  customSpecToDefinition,
} from '../library/symbols';
import { downloadTextFile } from '../serializer/projectSerializer';
import { SymbolThumbnail } from './SymbolGraphic';

function parsePinList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildCustomBoxSpec(params: {
  displayName: string;
  shortName: string;
  prefix: string;
  category: ComponentCategory;
  description: string;
  leftPins: string[];
  rightPins: string[];
  topPins: string[];
  bottomPins: string[];
}): CustomSymbolSpec {
  const maxSide = Math.max(params.leftPins.length, params.rightPins.length, 1);
  const maxHoriz = Math.max(params.topPins.length, params.bottomPins.length, 1);
  // Snap half dimensions to clean 20-unit grid increments with comfortable label breathing room
  const halfH = Math.max(40, Math.ceil((maxSide * 20 + 20) / 40) * 20);
  const minHalfW = params.leftPins.length > 0 && params.rightPins.length > 0 ? 60 : 40;
  const halfW = Math.max(minHalfW, Math.ceil((maxHoriz * 20 + 40) / 40) * 20);
  const lead = 20;

  const pins: PinDefinition[] = [];
  const primitives: SymbolPrimitive[] = [
    {
      kind: 'rect',
      x: -halfW,
      y: -halfH,
      width: halfW * 2,
      height: halfH * 2,
      rx: 3,
      fill: '#FFFFFF',
      strokeWidth: 1.75,
    },
    {
      kind: 'text',
      x: 0,
      y: 4,
      text: params.shortName || 'BLK',
      fontSize: 11.5,
      fontWeight: 'bold',
    },
  ];

  const placeDistributed = (count: number): number[] => {
    if (count === 0) return [];
    if (count === 1) return [0];
    const start = -((count - 1) * 20) / 2;
    return Array.from({ length: count }, (_, i) => Math.round((start + i * 20) / 20) * 20);
  };

  placeDistributed(params.leftPins.length).forEach((y, idx) => {
    const name = params.leftPins[idx];
    pins.push({ name, position: { x: -halfW - lead, y }, direction: 'west' });
    primitives.push({ kind: 'line', x1: -halfW - lead, y1: y, x2: -halfW, y2: y });
    primitives.push({
      kind: 'text',
      x: -halfW + 6,
      y: y + 3,
      text: name,
      fontSize: 9,
      textAnchor: 'start',
    });
  });

  placeDistributed(params.rightPins.length).forEach((y, idx) => {
    const name = params.rightPins[idx];
    pins.push({ name, position: { x: halfW + lead, y }, direction: 'east' });
    primitives.push({ kind: 'line', x1: halfW, y1: y, x2: halfW + lead, y2: y });
    primitives.push({
      kind: 'text',
      x: halfW - 6,
      y: y + 3,
      text: name,
      fontSize: 9,
      textAnchor: 'end',
    });
  });

  placeDistributed(params.topPins.length).forEach((x, idx) => {
    const name = params.topPins[idx];
    pins.push({ name, position: { x, y: -halfH - lead }, direction: 'north' });
    primitives.push({ kind: 'line', x1: x, y1: -halfH - lead, x2: x, y2: -halfH });
  });

  placeDistributed(params.bottomPins.length).forEach((x, idx) => {
    const name = params.bottomPins[idx];
    pins.push({ name, position: { x, y: halfH + lead }, direction: 'south' });
    primitives.push({ kind: 'line', x1: x, y1: halfH, x2: x, y2: halfH + lead });
  });

  const slug = (params.shortName || 'custom')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  return {
    id: `custom_${slug || 'blk'}_${Date.now().toString(36)}`,
    displayName: params.displayName.trim() || 'Custom Block',
    shortName: params.shortName.trim() || 'BLK',
    category: params.category,
    referencePrefix: params.prefix.trim() || 'X',
    description: params.description.trim() || 'User-defined custom symbol',
    bounds: {
      x: -halfW - (params.leftPins.length ? lead : 0),
      y: -halfH - (params.topPins.length ? lead : 0),
      width: halfW * 2 + (params.leftPins.length ? lead : 0) + (params.rightPins.length ? lead : 0),
      height: halfH * 2 + (params.topPins.length ? lead : 0) + (params.bottomPins.length ? lead : 0),
    },
    labelAnchor: { x: 0, y: -halfH - (params.topPins.length ? lead + 10 : 10) },
    pins,
    primitives,
  };
}

export const CustomSymbolModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.customSymbolModalOpen);
  const closeModal = useEditorStore((s) => s.closeCustomSymbolModal);
  const customSymbols = useEditorStore((s) => s.project.customSymbols) ?? [];
  const addCustomSymbol = useEditorStore((s) => s.addCustomSymbol);
  const deleteCustomSymbol = useEditorStore((s) => s.deleteCustomSymbol);
  const startPlaceInstance = useEditorStore((s) => s.startPlaceInstance);

  const [tab, setTab] = useState<'create' | 'manage'>('create');
  const [displayName, setDisplayName] = useState('Bandgap Reference');
  const [shortName, setShortName] = useState('BGR');
  const [prefix, setPrefix] = useState('X');
  const [category, setCategory] = useState<ComponentCategory>('building_blocks');
  const [description, setDescription] = useState('Custom user-defined schematic symbol');
  const [leftPins, setLeftPins] = useState('EN, VBIAS');
  const [rightPins, setRightPins] = useState('VREF');
  const [topPins, setTopPins] = useState('VDD');
  const [bottomPins, setBottomPins] = useState('GND');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const previewSpec = useMemo(
    () =>
      buildCustomBoxSpec({
        displayName,
        shortName,
        prefix,
        category,
        description,
        leftPins: parsePinList(leftPins),
        rightPins: parsePinList(rightPins),
        topPins: parsePinList(topPins),
        bottomPins: parsePinList(bottomPins),
      }),
    [displayName, shortName, prefix, category, description, leftPins, rightPins, topPins, bottomPins],
  );

  const previewDef = useMemo(() => customSpecToDefinition(previewSpec), [previewSpec]);

  if (!isOpen) return null;

  const handleCreate = () => {
    addCustomSymbol(previewSpec);
    startPlaceInstance(previewSpec.id);
    closeModal();
  };

  const handleImportJson = () => {
    setImportError(null);
    try {
      const parsed = JSON.parse(importText) as CustomSymbolSpec;
      if (!parsed || typeof parsed.displayName !== 'string' || !Array.isArray(parsed.pins)) {
        throw new Error('JSON must contain displayName, shortName, pins[], and primitives[].');
      }
      const spec: CustomSymbolSpec = {
        ...parsed,
        id: parsed.id || `custom_import_${Date.now().toString(36)}`,
        shortName: parsed.shortName || parsed.displayName.slice(0, 6),
        category: parsed.category || 'building_blocks',
        referencePrefix: parsed.referencePrefix || 'X',
        bounds: parsed.bounds || { x: -60, y: -40, width: 120, height: 80 },
        labelAnchor: parsed.labelAnchor || { x: 0, y: -48 },
        primitives: Array.isArray(parsed.primitives) ? parsed.primitives : [],
      };
      addCustomSymbol(spec);
      setImportText('');
      setTab('manage');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div className="modal-backdrop" onClick={closeModal}>
      <div
        className="modal-card custom-symbol-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Custom Symbol Creator"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <strong>Custom Symbol Studio</strong>
            <span className="modal-sub">
              Create grid-aligned custom circuit blocks or import/export reusable symbol JSON
            </span>
          </div>
          <button className="modal-close" onClick={closeModal} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="right-tabs">
          <button
            type="button"
            className={`right-tab ${tab === 'create' ? 'active' : ''}`}
            onClick={() => setTab('create')}
          >
            Create Symbol
          </button>
          <button
            type="button"
            className={`right-tab ${tab === 'manage' ? 'active' : ''}`}
            onClick={() => setTab('manage')}
          >
            Import & Manage ({customSymbols.length})
          </button>
        </div>

        {tab === 'create' ? (
          <div className="custom-sym-body">
            <div className="custom-sym-preview">
              <div className="export-preview-label">Grid-Aligned Preview (20u Grid)</div>
              <div className="custom-sym-thumb-box">
                <SymbolThumbnail definition={previewDef} />
              </div>
              <div className="modal-sub" style={{ textAlign: 'center' }}>
                {previewSpec.pins.length} pins · Saved inside project JSON
              </div>
            </div>

            <div className="custom-sym-form">
              <div className="prop-row-2">
                <label className="prop-field">
                  <span>Symbol Name</span>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                  />
                </label>
                <label className="prop-field">
                  <span>Short Code</span>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                  />
                </label>
              </div>
              <div className="prop-row-2">
                <label className="prop-field">
                  <span>Ref Prefix</span>
                  <input
                    type="text"
                    value={prefix}
                    onChange={(e) => setPrefix(e.target.value)}
                  />
                </label>
                <label className="prop-field">
                  <span>Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComponentCategory)}
                  >
                    {COMPONENT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="prop-field">
                <span>Left Pins (comma separated)</span>
                <input
                  type="text"
                  value={leftPins}
                  onChange={(e) => setLeftPins(e.target.value)}
                  placeholder="INP, INN"
                />
              </label>
              <label className="prop-field">
                <span>Right Pins (comma separated)</span>
                <input
                  type="text"
                  value={rightPins}
                  onChange={(e) => setRightPins(e.target.value)}
                  placeholder="OUT"
                />
              </label>
              <div className="prop-row-2">
                <label className="prop-field">
                  <span>Top Pins</span>
                  <input
                    type="text"
                    value={topPins}
                    onChange={(e) => setTopPins(e.target.value)}
                    placeholder="VDD"
                  />
                </label>
                <label className="prop-field">
                  <span>Bottom Pins</span>
                  <input
                    type="text"
                    value={bottomPins}
                    onChange={(e) => setBottomPins(e.target.value)}
                    placeholder="GND"
                  />
                </label>
              </div>
              <label className="prop-field">
                <span>Description</span>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="custom-sym-manage">
            <div className="prop-group">
              <div className="prop-group-title">Import Custom Symbol JSON</div>
              <textarea
                className="custom-sym-textarea"
                rows={4}
                placeholder='Paste CustomSymbolSpec JSON ({"displayName":"...", "shortName":"...", "pins":[...], "primitives":[...]})'
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />
              {importError && <div className="export-error-banner">{importError}</div>}
              <button type="button" className="mini-btn active" onClick={handleImportJson}>
                <Upload size={13} /> Import Symbol JSON
              </button>
            </div>

            <div className="prop-group">
              <div className="prop-group-title">Project Custom Symbols ({customSymbols.length})</div>
              {customSymbols.length === 0 ? (
                <div className="empty-hint">No custom symbols saved in this project yet.</div>
              ) : (
                <div className="custom-sym-list">
                  {customSymbols.map((sym) => (
                    <div key={sym.id} className="pin-row">
                      <span>
                        <strong>{sym.displayName}</strong> ({sym.shortName}) · {sym.pins.length} pins
                      </span>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => {
                            startPlaceInstance(sym.id);
                            closeModal();
                          }}
                        >
                          Place
                        </button>
                        <button
                          type="button"
                          className="mini-btn"
                          title="Export symbol JSON"
                          onClick={() =>
                            downloadTextFile(
                              `${sym.shortName.toLowerCase()}.symbol.json`,
                              JSON.stringify(sym, null, 2),
                              'application/json;charset=utf-8',
                            )
                          }
                        >
                          <Download size={12} />
                        </button>
                        <button
                          type="button"
                          className="icon-del-btn"
                          title="Delete custom symbol"
                          onClick={() => deleteCustomSymbol(sym.id)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="modal-footer">
          <button type="button" className="mini-btn" onClick={closeModal}>
            Close
          </button>
          {tab === 'create' && (
            <button type="button" className="mini-btn active" onClick={handleCreate}>
              <Plus size={13} /> Add to Library & Place
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
