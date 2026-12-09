import React, { useMemo } from 'react';
import { Copy, X } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { extractNetlistIR } from '../connectivity/connectivityEngine';
import { getComponentDefinition } from '../library/symbols';

interface NetlistPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NetlistPreviewModal: React.FC<NetlistPreviewModalProps> = ({
  isOpen,
  onClose,
}) => {
  const project = useEditorStore((s) => s.project);
  const connectivity = useEditorStore((s) => s.connectivity);

  const cell =
    project.cells.find((c) => c.id === project.activeCellId) ?? project.cells[0];

  const previewText = useMemo(() => {
    if (!isOpen) return '';
    const ir = extractNetlistIR(cell, connectivity, getComponentDefinition);
    const lines: string[] = [
      `* Analog Schematic Studio — Structural Netlist Preview (SPICE-ready IR)`,
      `* Project: ${project.name}`,
      `.subckt ${ir.cellName} ${ir.ports.join(' ')}`,
    ];

    for (const dev of ir.devices) {
      const nodes = dev.terminals.map((t) => t.net).join(' ');
      if (dev.deviceClass === 'mos') {
        const paramStr = ['w', 'l', 'm', 'nf']
          .filter((k) => dev.parameters[k])
          .map((k) => `${k}=${dev.parameters[k]}`)
          .join(' ');
        lines.push(`${dev.name} ${nodes} ${dev.model} ${paramStr}`);
      } else if (
        dev.deviceClass === 'resistor' ||
        dev.deviceClass === 'capacitor' ||
        dev.deviceClass === 'inductor' ||
        dev.deviceClass === 'vsource' ||
        dev.deviceClass === 'isource'
      ) {
        lines.push(`${dev.name} ${nodes} ${dev.parameters.value || ''}`);
      } else {
        lines.push(`${dev.name} ${nodes} ${dev.model}`);
      }
    }

    lines.push(`.ends ${ir.cellName}`);
    return lines.join('\n');
  }, [isOpen, cell, connectivity, project.name]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card netlist-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Structural Netlist Preview"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <strong>Structural Netlist IR Preview</strong>
            <span className="modal-sub">
              Generated directly from the Connectivity Engine (ready for future SPICE/Spectre flows)
            </span>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <pre className="netlist-code">{previewText}</pre>

        <div className="modal-footer">
          <button
            className="mini-btn"
            onClick={() => {
              void navigator.clipboard?.writeText(previewText);
              useEditorStore.getState().showToast('Copied netlist preview to clipboard');
            }}
          >
            <Copy size={13} /> Copy Text
          </button>
          <button className="mini-btn active" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
