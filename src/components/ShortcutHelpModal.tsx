import React from 'react';
import { X } from 'lucide-react';
import { DEFAULT_SHORTCUT_REFERENCE } from '../shortcuts/shortcutManager';
import { useEditorStore } from '../store/editorStore';

export const ShortcutHelpModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.shortcutHelpOpen);
  const closeShortcutHelp = useEditorStore((s) => s.closeShortcutHelp);

  if (!isOpen) return null;

  const categories = ['Virtuoso Commands', 'Transform & Edit', 'View & Project'] as const;

  return (
    <div className="modal-backdrop" onClick={closeShortcutHelp}>
      <div
        className="modal-card shortcut-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard Shortcuts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <strong>Cadence Virtuoso Keyboard Shortcuts</strong>
            <span className="modal-sub">
              Single-key canvas commands automatically pause while typing in input fields
            </span>
          </div>
          <button className="modal-close" onClick={closeShortcutHelp} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="shortcut-modal-body">
          {categories.map((cat) => (
            <section key={cat} className="shortcut-section">
              <h4>{cat}</h4>
              <div className="shortcut-table">
                {DEFAULT_SHORTCUT_REFERENCE.filter((s) => s.category === cat).map((item) => (
                  <div key={item.action} className="shortcut-row">
                    <kbd>{item.display}</kbd>
                    <div className="shortcut-info">
                      <strong>{item.label}</strong>
                      <span>{item.description}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
