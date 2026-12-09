import React from 'react';
import { FilePlus2, FolderOpen, ShieldCheck, X } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { APP_NAME, APP_TAGLINE } from '../appInfo';
import { BrandMark } from './BrandMark';

interface WelcomeModalProps {
  onOpenFile: () => void;
  onAfterLoad: () => void;
}

const FEATURED_EXAMPLES: Array<{ id: string; title: string; note: string }> = [
  { id: 'cmos-inverter', title: 'CMOS Inverter', note: 'Two-transistor basics' },
  { id: 'cmos-differential-pair', title: 'Differential Pair', note: 'Active current-mirror load' },
  { id: 'cross-coupled-latch', title: 'Cross-Coupled Latch', note: 'Crossings vs. junctions' },
  { id: 'conventional-blsa', title: 'DRAM Bit-Line Sense Amp', note: 'SAE / SAEB enabled latch' },
];

const KEY_HINTS: Array<[string, string]> = [
  ['I', 'Instance'],
  ['W', 'Wire'],
  ['M', 'Move'],
  ['C', 'Copy'],
  ['R', 'Rotate'],
  ['Q', 'Properties'],
  ['Esc', 'Cancel'],
  ['F', 'Fit'],
];

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ onOpenFile, onAfterLoad }) => {
  const isOpen = useEditorStore((s) => s.welcomeOpen);
  const closeWelcome = useEditorStore((s) => s.closeWelcome);
  if (!isOpen) return null;

  const store = useEditorStore.getState;

  return (
    <div className="modal-backdrop" onClick={closeWelcome}>
      <div
        className="modal-card welcome-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Welcome"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close welcome-close" onClick={closeWelcome} aria-label="Close">
          <X size={16} />
        </button>

        <div className="welcome-hero">
          <BrandMark size={40} />
          <div>
            <h2>{APP_NAME}</h2>
            <p>{APP_TAGLINE}. Textbook-style symbols, Virtuoso-style commands, real connectivity.</p>
          </div>
        </div>

        <div className="welcome-grid">
          <div className="welcome-col">
            <div className="welcome-col-title">Start</div>
            <button
              type="button"
              className="welcome-action"
              onClick={() => {
                closeWelcome();
                store().newProject();
              }}
            >
              <FilePlus2 size={16} />
              <span>
                <strong>New blank schematic</strong>
                <small>Empty canvas, default settings</small>
              </span>
            </button>
            <button
              type="button"
              className="welcome-action"
              onClick={() => {
                closeWelcome();
                onOpenFile();
              }}
            >
              <FolderOpen size={16} />
              <span>
                <strong>Open project file…</strong>
                <small>.analog.json saved from this app</small>
              </span>
            </button>
            <button type="button" className="welcome-action subtle" onClick={closeWelcome}>
              <span>
                <strong>Continue where I left off</strong>
                <small>Keep the current (autosaved) schematic</small>
              </span>
            </button>
          </div>

          <div className="welcome-col">
            <div className="welcome-col-title">Open an example</div>
            {FEATURED_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                type="button"
                className="welcome-example"
                onClick={() => {
                  closeWelcome();
                  store().loadExampleById(ex.id);
                  onAfterLoad();
                }}
              >
                <strong>{ex.title}</strong>
                <small>{ex.note}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="welcome-keys" aria-label="Essential shortcuts">
          {KEY_HINTS.map(([k, label]) => (
            <span key={k} className="welcome-key">
              <kbd>{k}</kbd>
              {label}
            </span>
          ))}
          <span className="welcome-key muted">
            <kbd>?</kbd>All shortcuts
          </span>
        </div>

        <div className="welcome-foot">
          <ShieldCheck size={13} />
          <span>Runs entirely in your browser — projects are never uploaded.</span>
        </div>
      </div>
    </div>
  );
};
