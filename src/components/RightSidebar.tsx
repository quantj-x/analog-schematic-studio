import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CornerDownRight,
  FlipHorizontal2,
  FlipVertical2,
  Info,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import {
  getComponentDefinition,
  hasMosStyleVariants,
  resolveComponentGeometry,
} from '../library/symbols';
import {
  DEFAULT_SCHEMATIC_INK,
  SCHEMATIC_COLOR_PALETTE,
} from '../library/razaviTypography';
import { COLOR_THEMES } from '../styles/colorThemes';
import {
  CanvasThemeId,
  ColorThemeId,
  MosfetDisplayMode,
  PageOrientation,
  PagePreset,
  PmosSymbolStyle,
  Rotation,
  TextAlign,
} from '../model/types';
import { LatexSvg } from './SymbolGraphic';

const ColorSwatchPicker: React.FC<{
  value?: string;
  onChange: (hex: string | undefined) => void;
}> = ({ value, onChange }) => {
  const activeHex = (value || DEFAULT_SCHEMATIC_INK).toUpperCase();
  return (
    <div className="color-picker-block">
      <div className="swatch-grid">
        {SCHEMATIC_COLOR_PALETTE.map((swatch) => {
          const isSelected = activeHex === swatch.hex.toUpperCase();
          return (
            <button
              key={swatch.hex}
              type="button"
              className={`swatch-chip ${isSelected ? 'active' : ''}`}
              style={{ backgroundColor: swatch.hex }}
              title={swatch.name}
              aria-label={`Color ${swatch.name}`}
              onClick={() =>
                onChange(swatch.hex === DEFAULT_SCHEMATIC_INK ? undefined : swatch.hex)
              }
            />
          );
        })}
        <label className="swatch-custom-wrap" title="Custom hex color">
          <input
            type="color"
            value={value || DEFAULT_SCHEMATIC_INK}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Custom color"
          />
          <span>+</span>
        </label>
      </div>
    </div>
  );
};

const LatexMiniPreview: React.FC<{ expression: string; color?: string }> = ({
  expression,
  color = DEFAULT_SCHEMATIC_INK,
}) => (
  <div className="latex-prop-preview" aria-label="Rendered LaTeX preview">
    <svg width="100%" height={28} viewBox="-110 -18 220 28">
      <LatexSvg x={0} y={0} text={expression || ' '} color={color} fontSize={13.5} textAnchor="middle" />
    </svg>
  </div>
);

export const RightSidebar: React.FC = () => {
  const project = useEditorStore((s) => s.project);
  const connectivity = useEditorStore((s) => s.connectivity);
  const selection = useEditorStore((s) => s.selection);
  const rightPanelOpen = useEditorStore((s) => s.rightPanelOpen);
  const rightPanelTab = useEditorStore((s) => s.rightPanelTab);
  const propertiesFocusNonce = useEditorStore((s) => s.propertiesFocusNonce);
  const highlightedNetId = useEditorStore((s) => s.highlightedNetId);

  const primaryInputRef = useRef<HTMLInputElement>(null);
  const [newCustomKey, setNewCustomKey] = useState('');
  const [newCustomValue, setNewCustomValue] = useState('');

  const cell =
    project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];
  const settings = project.settings;

  useEffect(() => {
    if (propertiesFocusNonce > 0 && rightPanelOpen && rightPanelTab === 'properties') {
      requestAnimationFrame(() => {
        primaryInputRef.current?.focus();
        primaryInputRef.current?.select();
      });
    }
  }, [propertiesFocusNonce, rightPanelOpen, rightPanelTab]);

  const netNameById = useMemo(
    () => new Map(connectivity.nets.map((n) => [n.id, n.name])),
    [connectivity],
  );
  const instanceById = useMemo(
    () => new Map(cell.instances.map((i) => [i.id, i])),
    [cell.instances],
  );

  if (!rightPanelOpen) return null;

  const store = useEditorStore.getState();
  const singleItem = selection.length === 1 ? selection[0] : null;
  const selectedInstance =
    singleItem?.kind === 'instance'
      ? cell.instances.find((i) => i.id === singleItem.id)
      : undefined;
  const selectedDef = selectedInstance
    ? getComponentDefinition(selectedInstance.componentId)
    : undefined;
  const selectedLabel =
    singleItem?.kind === 'label'
      ? cell.labels.find((l) => l.id === singleItem.id)
      : undefined;
  const selectedWire =
    singleItem?.kind === 'wire'
      ? cell.wires.find((w) => w.id === singleItem.id)
      : undefined;

  return (
    <aside className="right-sidebar" aria-label="Properties and Connectivity Inspector">
      <div className="right-tabs">
        <button
          className={`right-tab ${rightPanelTab === 'properties' ? 'active' : ''}`}
          onClick={() => store.setRightPanelTab('properties')}
        >
          Properties
        </button>
        <button
          className={`right-tab ${rightPanelTab === 'nets' ? 'active' : ''}`}
          onClick={() => store.setRightPanelTab('nets')}
        >
          Nets ({connectivity.nets.length})
        </button>
      </div>

      {rightPanelTab === 'properties' ? (
        <div className="inspector-scroll">
          {/* SINGLE COMPONENT INSTANCE */}
          {selectedInstance && selectedDef ? (
            <div className="prop-section-stack">
              <div className="prop-header-card">
                <div className="prop-device-title">{selectedDef.displayName}</div>
                <div className="prop-device-sub">
                  Class: <code>{selectedDef.deviceClass}</code>
                </div>
                {(selectedDef.subcircuitTemplateId || selectedInstance.subcircuitCellId) && (
                  <button
                    type="button"
                    className="mini-btn active"
                    style={{ marginTop: 6, width: '100%' }}
                    onClick={() => store.descendIntoInstance(selectedInstance.id)}
                  >
                    <CornerDownRight size={13} /> Open Internal Circuit (E)
                  </button>
                )}
              </div>

              <div className="prop-group">
                <div className="prop-group-title">Identity & LaTeX Label</div>
                <label className="prop-field">
                  <span>Instance Name (LaTeX supported)</span>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    value={selectedInstance.name}
                    onChange={(e) =>
                      store.updateInstanceProperties(selectedInstance.id, {
                        name: e.target.value,
                      })
                    }
                  />
                </label>
                <LatexMiniPreview
                  expression={
                    selectedDef.isAnnotation
                      ? selectedInstance.parameters.text || ''
                      : selectedDef.isSupply || selectedDef.isPort
                        ? selectedInstance.parameters.netName || selectedInstance.name
                        : selectedInstance.name
                  }
                  color={selectedInstance.labelColor || selectedInstance.color}
                />

                <div className="prop-row-2">
                  <label className="prop-field">
                    <span>X</span>
                    <input
                      type="number"
                      step={cell.page.gridSize}
                      value={selectedInstance.position.x}
                      onChange={(e) => {
                        const x = Number(e.target.value);
                        if (Number.isFinite(x)) {
                          store.updateInstanceProperties(selectedInstance.id, {
                            position: { x, y: selectedInstance.position.y },
                          });
                        }
                      }}
                    />
                  </label>
                  <label className="prop-field">
                    <span>Y</span>
                    <input
                      type="number"
                      step={cell.page.gridSize}
                      value={selectedInstance.position.y}
                      onChange={(e) => {
                        const y = Number(e.target.value);
                        if (Number.isFinite(y)) {
                          store.updateInstanceProperties(selectedInstance.id, {
                            position: { x: selectedInstance.position.x, y },
                          });
                        }
                      }}
                    />
                  </label>
                </div>

                <div className="prop-row-2">
                  <label className="prop-field">
                    <span>Rotation</span>
                    <select
                      value={selectedInstance.rotation}
                      onChange={(e) =>
                        store.updateInstanceProperties(selectedInstance.id, {
                          rotation: Number(e.target.value) as Rotation,
                        })
                      }
                    >
                      <option value={0}>0°</option>
                      <option value={90}>90°</option>
                      <option value={180}>180°</option>
                      <option value={270}>270°</option>
                    </select>
                  </label>
                  <div className="prop-field">
                    <span>Orientation</span>
                    <div className="prop-btn-pair">
                      <button
                        type="button"
                        className={`mini-btn ${selectedInstance.mirrorX ? 'active' : ''}`}
                        title="Mirror Horizontal (Shift+R)"
                        onClick={() =>
                          store.updateInstanceProperties(selectedInstance.id, {
                            mirrorX: !selectedInstance.mirrorX,
                          })
                        }
                      >
                        <FlipHorizontal2 size={13} /> H
                      </button>
                      <button
                        type="button"
                        className={`mini-btn ${selectedInstance.mirrorY ? 'active' : ''}`}
                        title="Mirror Vertical (Shift+V)"
                        onClick={() =>
                          store.updateInstanceProperties(selectedInstance.id, {
                            mirrorY: !selectedInstance.mirrorY,
                          })
                        }
                      >
                        <FlipVertical2 size={13} /> V
                      </button>
                    </div>
                  </div>
                </div>

                {!selectedDef.isAnnotation && !selectedDef.isSupply && !selectedDef.isPort && (
                  <label className="prop-field">
                    <span>Display Mode</span>
                    <select
                      value={selectedInstance.displayMode ?? 'inherit'}
                      onChange={(e) => {
                        const v = e.target.value;
                        store.updateInstanceProperties(selectedInstance.id, {
                          displayMode:
                            v === 'inherit' ? undefined : (v as MosfetDisplayMode),
                          showParameters:
                            v === 'inherit' ? undefined : v !== 'minimal',
                        });
                      }}
                    >
                      <option value="inherit">Inherit Global ({settings.displayMode})</option>
                      <option value="minimal">Minimal (Name Only)</option>
                      <option value="annotated">Annotated (W/L = ...)</option>
                      <option value="full">Full Properties</option>
                    </select>
                  </label>
                )}

                {hasMosStyleVariants(selectedDef) && (
                  <label className="prop-field">
                    <span>MOSFET Symbol Style</span>
                    <select
                      value={selectedInstance.symbolStyle ?? 'inherit'}
                      onChange={(e) => {
                        const v = e.target.value;
                        store.updateInstanceProperties(selectedInstance.id, {
                          symbolStyle:
                            v === 'inherit' ? undefined : (v as PmosSymbolStyle),
                        });
                      }}
                    >
                      <option value="inherit">
                        Inherit Project (
                        {(settings.pmosStyle ?? 'arrow') === 'arrow'
                          ? 'Arrows'
                          : settings.pmosStyle === 'bubble'
                            ? '○ / Plain'
                            : 'Both'}
                        )
                      </option>
                      <option value="arrow">Source arrow (analog)</option>
                      <option value="bubble">Bubble / no arrow (digital)</option>
                      <option value="both">Arrow + bubble</option>
                    </select>
                  </label>
                )}

                <div className="prop-row-2">
                  <label className="prop-field">
                    <span>Label Size</span>
                    <input
                      type="number"
                      min={8}
                      max={32}
                      step={0.5}
                      value={selectedInstance.labelFontSize ?? 13.5}
                      onChange={(e) =>
                        store.updateInstanceProperties(selectedInstance.id, {
                          labelFontSize: Number(e.target.value) || 13.5,
                        })
                      }
                    />
                  </label>
                  <label className="prop-field">
                    <span>Align</span>
                    <select
                      value={selectedInstance.textAlign ?? 'center'}
                      onChange={(e) =>
                        store.updateInstanceProperties(selectedInstance.id, {
                          textAlign: e.target.value as TextAlign,
                        })
                      }
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </div>

                {selectedInstance.labelOffset && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() =>
                      store.updateInstanceProperties(selectedInstance.id, {
                        labelOffset: undefined,
                      })
                    }
                  >
                    <RotateCcw size={12} /> Reset Auto Label Position
                  </button>
                )}
              </div>

              {/* Independent Colors */}
              <div className="prop-group">
                <div className="prop-group-title">Colors</div>
                <div className="prop-field">
                  <span>Component Stroke Color</span>
                  <ColorSwatchPicker
                    value={selectedInstance.color}
                    onChange={(hex) =>
                      store.updateInstanceProperties(selectedInstance.id, { color: hex })
                    }
                  />
                </div>
                <div className="prop-field">
                  <span>Label Color (Independent)</span>
                  <ColorSwatchPicker
                    value={selectedInstance.labelColor}
                    onChange={(hex) =>
                      store.updateInstanceProperties(selectedInstance.id, { labelColor: hex })
                    }
                  />
                </div>
                {!selectedDef.isAnnotation && (
                  <div className="prop-field">
                    <span>Pin Label Color</span>
                    <ColorSwatchPicker
                      value={selectedInstance.pinLabelColor}
                      onChange={(hex) =>
                        store.updateInstanceProperties(selectedInstance.id, {
                          pinLabelColor: hex,
                        })
                      }
                    />
                  </div>
                )}
              </div>

              {/* Electrical / Device Parameters */}
              {selectedDef.parameterSchema.length > 0 && (
                <div className="prop-group">
                  <div className="prop-group-title">Device Parameters</div>
                  {selectedDef.parameterSchema.map((field) => {
                    const value = selectedInstance.parameters[field.key] ?? field.defaultValue;
                    return (
                      <label key={field.key} className="prop-field">
                        <span>{field.label}</span>
                        {field.type === 'select' && field.options ? (
                          <select
                            value={value}
                            onChange={(e) =>
                              store.updateInstanceProperties(selectedInstance.id, {
                                parameters: {
                                  ...selectedInstance.parameters,
                                  [field.key]: e.target.value,
                                },
                              })
                            }
                          >
                            {field.options.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={value}
                            placeholder={field.placeholder}
                            onChange={(e) =>
                              store.updateInstanceProperties(selectedInstance.id, {
                                parameters: {
                                  ...selectedInstance.parameters,
                                  [field.key]: e.target.value,
                                },
                              })
                            }
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Custom Parameters */}
              {!selectedDef.isAnnotation && (
                <div className="prop-group">
                  <div className="prop-group-title">Custom Parameters</div>
                  {selectedInstance.customParameters.map((cp, idx) => (
                    <div key={idx} className="custom-param-row">
                      <input
                        type="text"
                        value={cp.key}
                        placeholder="Key"
                        aria-label={`Custom parameter key ${idx + 1}`}
                        onChange={(e) => {
                          const next = selectedInstance.customParameters.map((item, i) =>
                            i === idx ? { ...item, key: e.target.value } : item,
                          );
                          store.updateInstanceProperties(selectedInstance.id, {
                            customParameters: next,
                          });
                        }}
                      />
                      <input
                        type="text"
                        value={cp.value}
                        placeholder="Value"
                        aria-label={`Custom parameter value ${idx + 1}`}
                        onChange={(e) => {
                          const next = selectedInstance.customParameters.map((item, i) =>
                            i === idx ? { ...item, value: e.target.value } : item,
                          );
                          store.updateInstanceProperties(selectedInstance.id, {
                            customParameters: next,
                          });
                        }}
                      />
                      <button
                        type="button"
                        className="icon-del-btn"
                        title="Remove parameter"
                        onClick={() => {
                          const next = selectedInstance.customParameters.filter(
                            (_, i) => i !== idx,
                          );
                          store.updateInstanceProperties(selectedInstance.id, {
                            customParameters: next,
                          });
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                  <div className="custom-param-add">
                    <input
                      type="text"
                      placeholder="param (e.g. ad)"
                      value={newCustomKey}
                      onChange={(e) => setNewCustomKey(e.target.value)}
                    />
                    <input
                      type="text"
                      placeholder="value"
                      value={newCustomValue}
                      onChange={(e) => setNewCustomValue(e.target.value)}
                    />
                    <button
                      type="button"
                      className="mini-btn"
                      title="Add custom parameter"
                      onClick={() => {
                        if (!newCustomKey.trim()) return;
                        store.updateInstanceProperties(selectedInstance.id, {
                          customParameters: [
                            ...selectedInstance.customParameters,
                            { key: newCustomKey.trim(), value: newCustomValue.trim() },
                          ],
                        });
                        setNewCustomKey('');
                        setNewCustomValue('');
                      }}
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>
              )}

              {/* Live Pin-to-Net Connectivity Table */}
              {(() => {
                const geo = resolveComponentGeometry(selectedDef, selectedInstance.parameters);
                if (geo.pins.length === 0) return null;
                return (
                  <div className="prop-group">
                    <div className="prop-group-title">Pin Connectivity</div>
                    <div className="pin-table">
                      {geo.pins.map((pin) => {
                        const netId =
                          connectivity.pinToNet[`${selectedInstance.id}:${pin.name}`];
                        const netName = netId ? netNameById.get(netId) ?? 'NC' : 'NC';
                        return (
                          <div key={pin.name} className="pin-row">
                            <span className="pin-badge">{pin.name}</span>
                            <button
                              type="button"
                              className={`pin-net-btn ${highlightedNetId === netId ? 'active' : ''}`}
                              onClick={() =>
                                store.setHighlightedNetId(
                                  highlightedNetId === netId ? null : netId ?? null,
                                )
                              }
                            >
                              {netName}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : selectedLabel ? (
            /* SINGLE NET LABEL */
            <div className="prop-section-stack">
              <div className="prop-header-card">
                <div className="prop-device-title">Net Label (LaTeX)</div>
                <div className="prop-device-sub">
                  Supports V_&#123;DD&#125;, C_&#123;cell&#125;, \Delta V_&#123;th&#125;, \overline&#123;BL&#125;
                </div>
              </div>
              <div className="prop-group">
                <label className="prop-field">
                  <span>Net Name / LaTeX</span>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    value={selectedLabel.name}
                    onChange={(e) =>
                      store.updateLabelProperties(selectedLabel.id, { name: e.target.value })
                    }
                  />
                </label>
                <LatexMiniPreview expression={selectedLabel.name} color={selectedLabel.color} />

                <div className="prop-row-2">
                  <label className="prop-field">
                    <span>Font Size</span>
                    <input
                      type="number"
                      min={8}
                      max={28}
                      step={0.5}
                      value={selectedLabel.fontSize ?? 13}
                      onChange={(e) =>
                        store.updateLabelProperties(selectedLabel.id, {
                          fontSize: Number(e.target.value) || 13,
                        })
                      }
                    />
                  </label>
                  <label className="prop-field">
                    <span>Align</span>
                    <select
                      value={selectedLabel.textAlign ?? 'center'}
                      onChange={(e) =>
                        store.updateLabelProperties(selectedLabel.id, {
                          textAlign: e.target.value as TextAlign,
                        })
                      }
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </div>

                {selectedLabel.labelOffset && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() =>
                      store.updateLabelProperties(selectedLabel.id, { labelOffset: undefined })
                    }
                  >
                    <RotateCcw size={12} /> Reset Auto Placement
                  </button>
                )}

                <div className="prop-row-2">
                  <label className="prop-field">
                    <span>X</span>
                    <input
                      type="number"
                      step={cell.page.gridSize}
                      value={selectedLabel.position.x}
                      onChange={(e) =>
                        store.updateLabelProperties(selectedLabel.id, {
                          position: {
                            x: Number(e.target.value) || 0,
                            y: selectedLabel.position.y,
                          },
                        })
                      }
                    />
                  </label>
                  <label className="prop-field">
                    <span>Y</span>
                    <input
                      type="number"
                      step={cell.page.gridSize}
                      value={selectedLabel.position.y}
                      onChange={(e) =>
                        store.updateLabelProperties(selectedLabel.id, {
                          position: {
                            x: selectedLabel.position.x,
                            y: Number(e.target.value) || 0,
                          },
                        })
                      }
                    />
                  </label>
                </div>
                <div className="prop-field">
                  <span>Label Color</span>
                  <ColorSwatchPicker
                    value={selectedLabel.color}
                    onChange={(hex) =>
                      store.updateLabelProperties(selectedLabel.id, { color: hex })
                    }
                  />
                </div>
              </div>
            </div>
          ) : selectedWire ? (
            /* SINGLE WIRE */
            <div className="prop-section-stack">
              <div className="prop-header-card">
                <div className="prop-device-title">Wire ({selectedWire.routingMode ?? 'orthogonal'})</div>
                <div className="prop-device-sub">
                  Segments: {Math.max(0, selectedWire.points.length - 1)}
                </div>
              </div>
              {(() => {
                const netId = connectivity.wireToNet[selectedWire.id];
                const net = connectivity.nets.find((n) => n.id === netId);
                return (
                  <div className="prop-group">
                    <div className="prop-group-title">Electrical Net</div>
                    <div className="wire-net-summary">
                      <strong>{net?.name ?? 'Unnamed'}</strong>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() =>
                          store.startPlaceLabel(net?.isNamed ? net.name : 'V_{out}')
                        }
                      >
                        + Attach Label
                      </button>
                    </div>
                    <div className="prop-field" style={{ marginTop: 6 }}>
                      <span>Wire Color</span>
                      <ColorSwatchPicker
                        value={selectedWire.color}
                        onChange={(hex) =>
                          store.updateWireProperties(selectedWire.id, { color: hex })
                        }
                      />
                    </div>
                    <div className="prop-group-title" style={{ marginTop: 10 }}>
                      Connected Terminals ({net?.pinRefs.length ?? 0})
                    </div>
                    <ul className="net-pin-list">
                      {(net?.pinRefs ?? []).map((pr, idx) => (
                        <li key={idx}>
                          <code>
                            {instanceById.get(pr.instanceId)?.name ?? pr.instanceId}.{pr.pinName}
                          </code>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}
            </div>
          ) : selection.length > 1 ? (
            /* MULTI-SELECTION */
            <div className="prop-section-stack">
              <div className="prop-header-card">
                <div className="prop-device-title">{selection.length} Objects Selected</div>
                <div className="prop-device-sub">Batch transform & alignment tools</div>
              </div>
              <div className="prop-group">
                <div className="prop-group-title">Batch Color</div>
                <ColorSwatchPicker
                  value={undefined}
                  onChange={(hex) => store.setSelectionColor(hex)}
                />
                {selection.some(
                  (s) =>
                    s.kind === 'instance' &&
                    hasMosStyleVariants(
                      getComponentDefinition(instanceById.get(s.id)?.componentId ?? ''),
                    ),
                ) && (
                  <label className="prop-field" style={{ marginTop: 8 }}>
                    <span>MOSFET Symbol Style</span>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) return;
                        store.setSelectionSymbolStyle(
                          v === 'inherit' ? undefined : (v as PmosSymbolStyle),
                        );
                        e.target.value = '';
                      }}
                    >
                      <option value="" disabled>
                        Apply style to selected MOSFETs…
                      </option>
                      <option value="inherit">Inherit Project Convention</option>
                      <option value="arrow">Source arrow (analog)</option>
                      <option value="bubble">Bubble / no arrow (digital)</option>
                      <option value="both">Arrow + bubble</option>
                    </select>
                  </label>
                )}
                <div className="prop-group-title" style={{ marginTop: 6 }}>
                  Quick Actions
                </div>
                <div className="prop-action-grid">
                  <button className="mini-btn" onClick={() => store.triggerRotateCommand()}>
                    <RotateCw size={13} /> Rotate (R)
                  </button>
                  <button className="mini-btn" onClick={() => store.mirrorSelection('x')}>
                    <FlipHorizontal2 size={13} /> Flip H
                  </button>
                  <button className="mini-btn" onClick={() => store.mirrorSelection('y')}>
                    <FlipVertical2 size={13} /> Flip V
                  </button>
                  <button className="mini-btn" onClick={() => store.triggerMoveCommand()}>
                    Move (M)
                  </button>
                  <button className="mini-btn" onClick={() => store.triggerCopyCommand()}>
                    Copy (C)
                  </button>
                  <button className="mini-btn danger" onClick={() => store.deleteSelection()}>
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* NO SELECTION — PROJECT, THEMES, PAGE & PUBLICATION SETTINGS */
            <div className="prop-section-stack">
              <div className="prop-header-card">
                <div className="prop-device-title">Schematic & Style</div>
                <div className="prop-device-sub">
                  Cell: <code>{cell.name}</code>
                </div>
              </div>

              <div className="prop-group">
                <div className="prop-group-title">Project & Display</div>
                <label className="prop-field">
                  <span>Project Name</span>
                  <input
                    ref={primaryInputRef}
                    type="text"
                    value={project.name}
                    onChange={(e) => store.setProjectName(e.target.value)}
                  />
                </label>
                <label className="prop-field">
                  <span>MOSFET Display Mode</span>
                  <select
                    value={settings.displayMode}
                    onChange={(e) => store.setDisplayMode(e.target.value as MosfetDisplayMode)}
                  >
                    <option value="minimal">Minimal (Name Only — Razavi)</option>
                    <option value="annotated">Annotated (W/L = ...)</option>
                    <option value="full">Full Properties</option>
                  </select>
                </label>
                <label className="prop-field">
                  <span>MOSFET Symbol Convention</span>
                  <select
                    value={settings.pmosStyle ?? 'arrow'}
                    onChange={(e) => store.setPmosStyle(e.target.value as PmosSymbolStyle)}
                  >
                    <option value="arrow">Source arrows (analog)</option>
                    <option value="bubble">Bubble / no arrow (digital)</option>
                    <option value="both">Arrow + bubble</option>
                  </select>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.showPinNames}
                    onChange={() => store.togglePinNames()}
                  />
                  <span>Show Pin Names on Devices</span>
                </label>
                <label className="prop-checkbox">
                  <input
                    type="checkbox"
                    checked={settings.publicationMode}
                    onChange={() => store.togglePublicationMode()}
                  />
                  <span>Publication Mode (Shift+P)</span>
                </label>
                {settings.publicationMode && (
                  <label className="prop-checkbox">
                    <input
                      type="checkbox"
                      checked={settings.publicationMonochrome}
                      onChange={() => store.togglePublicationMonochrome()}
                    />
                    <span>Publication Monochrome (B&W)</span>
                  </label>
                )}
              </div>

              <div className="prop-group">
                <div className="prop-group-title">Color Theme & Canvas</div>
                <label className="prop-field">
                  <span>Global Color Theme</span>
                  <select
                    value={settings.colorTheme}
                    onChange={(e) => store.setColorTheme(e.target.value as ColorThemeId)}
                  >
                    {COLOR_THEMES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>

                {settings.colorTheme === 'custom' && (
                  <div className="custom-theme-grid">
                    {(
                      [
                        ['device', 'Devices'],
                        ['wire', 'Wires'],
                        ['label', 'Net Labels'],
                        ['pinLabel', 'Pin Names'],
                        ['annotation', 'Notes'],
                      ] as const
                    ).map(([role, label]) => (
                      <label key={role} className="custom-theme-row">
                        <span>{label}</span>
                        <input
                          type="color"
                          value={settings.customTheme[role]}
                          onChange={(e) => store.setCustomTheme({ [role]: e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                )}

                <label className="prop-field">
                  <span>Canvas Surface</span>
                  <select
                    value={settings.canvasTheme}
                    onChange={(e) => store.setCanvasTheme(e.target.value as CanvasThemeId)}
                  >
                    <option value="white-paper">White Paper</option>
                    <option value="light-grid">Light Drafting Grid</option>
                    <option value="dark-canvas">Dark Canvas</option>
                  </select>
                </label>
              </div>

              <div className="prop-group">
                <div className="prop-group-title">Page Size & Grid</div>
                <div className="prop-row-2">
                  <label className="prop-field">
                    <span>Page Preset</span>
                    <select
                      value={cell.page.preset}
                      onChange={(e) =>
                        store.setPageConfig(
                          e.target.value as PagePreset,
                          cell.page.orientation,
                          cell.page.physicalWidthMm,
                          cell.page.physicalHeightMm,
                        )
                      }
                    >
                      <option value="free">Free Canvas</option>
                      <option value="A4">A4</option>
                      <option value="A3">A3</option>
                      <option value="Letter">US Letter</option>
                      <option value="custom">Custom (mm)</option>
                    </select>
                  </label>
                  <label className="prop-field">
                    <span>Orientation</span>
                    <select
                      value={cell.page.orientation}
                      onChange={(e) =>
                        store.setPageConfig(
                          cell.page.preset,
                          e.target.value as PageOrientation,
                          cell.page.physicalWidthMm,
                          cell.page.physicalHeightMm,
                        )
                      }
                    >
                      <option value="landscape">Landscape</option>
                      <option value="portrait">Portrait</option>
                    </select>
                  </label>
                </div>

                {cell.page.preset === 'custom' && (
                  <div className="prop-row-2">
                    <label className="prop-field">
                      <span>Width (mm)</span>
                      <input
                        type="number"
                        min={50}
                        max={1200}
                        value={cell.page.physicalWidthMm}
                        onChange={(e) =>
                          store.setPageConfig(
                            'custom',
                            cell.page.orientation,
                            Number(e.target.value) || 297,
                            cell.page.physicalHeightMm,
                          )
                        }
                      />
                    </label>
                    <label className="prop-field">
                      <span>Height (mm)</span>
                      <input
                        type="number"
                        min={50}
                        max={1200}
                        value={cell.page.physicalHeightMm}
                        onChange={(e) =>
                          store.setPageConfig(
                            'custom',
                            cell.page.orientation,
                            cell.page.physicalWidthMm,
                            Number(e.target.value) || 210,
                          )
                        }
                      />
                    </label>
                  </div>
                )}

                <label className="prop-field">
                  <span>Grid Pitch (units)</span>
                  <select
                    value={cell.page.gridSize}
                    onChange={(e) => store.setGridSize(Number(e.target.value))}
                  >
                    <option value={10}>10 (Fine)</option>
                    <option value={20}>20 (Standard)</option>
                    <option value={40}>40 (Coarse)</option>
                  </select>
                </label>
              </div>

              <div className="prop-group">
                <div className="prop-group-title">Circuit Summary</div>
                <div className="summary-grid">
                  <span>Instances</span>
                  <strong>{cell.instances.length}</strong>
                  <span>Wires</span>
                  <strong>{cell.wires.length}</strong>
                  <span>Junctions</span>
                  <strong>{connectivity.junctionDotPoints.length}</strong>
                  <span>Crossings (Non-Conn)</span>
                  <strong>{connectivity.crossings.length}</strong>
                  <span>Resolved Nets</span>
                  <strong>{connectivity.nets.length}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* NETS & ERC EXPLORER TAB */
        <div className="inspector-scroll">
          <div className="prop-group">
            <div className="prop-group-title">Electrical Nets (click to highlight)</div>
            {connectivity.nets.length === 0 ? (
              <div className="empty-hint">
                No electrical nets yet. Place components and wire them.
              </div>
            ) : (
              <div className="net-list">
                {connectivity.nets.map((net) => {
                  const isHi = highlightedNetId === net.id;
                  return (
                    <button
                      key={net.id}
                      className={`net-list-item ${isHi ? 'active' : ''}`}
                      onClick={() => store.setHighlightedNetId(isHi ? null : net.id)}
                    >
                      <div className="net-item-top">
                        <span className="net-item-name">{net.name}</span>
                        <span className="net-item-meta">
                          {net.pinRefs.length} pin{net.pinRefs.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="net-item-pins">
                        {net.pinRefs
                          .map((pr) => `${instanceById.get(pr.instanceId)?.name ?? '?'}.${pr.pinName}`)
                          .join(', ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="prop-group">
            <div className="prop-group-title">
              Diagnostics ({connectivity.diagnostics.length})
            </div>
            {connectivity.diagnostics.length === 0 ? (
              <div className="empty-hint ok">No connectivity issues detected.</div>
            ) : (
              <div className="diag-list">
                {connectivity.diagnostics.slice(0, 30).map((d, idx) => (
                  <div key={idx} className={`diag-item ${d.severity}`}>
                    {d.severity === 'error' ? (
                      <AlertCircle size={13} />
                    ) : d.severity === 'warning' ? (
                      <AlertTriangle size={13} />
                    ) : (
                      <Info size={13} />
                    )}
                    <span>{d.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
