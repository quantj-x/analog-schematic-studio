import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import {
  APP_LICENSE,
  APP_NAME,
  APP_REPOSITORY_URL,
  APP_TAGLINE,
  APP_VERSION,
  THIRD_PARTY_NOTICES,
} from '../appInfo';
import { BrandMark } from './BrandMark';

export const AboutModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.aboutOpen);
  const closeAbout = useEditorStore((s) => s.closeAbout);
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={closeAbout}>
      <div
        className="modal-card about-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`About ${APP_NAME}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <div className="about-head">
            <BrandMark size={30} />
            <div>
              <strong>{APP_NAME}</strong>
              <span className="modal-sub">
                Version {APP_VERSION} · {APP_TAGLINE}
              </span>
            </div>
          </div>
          <button className="modal-close" onClick={closeAbout} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="about-body">
          <section className="about-section about-privacy">
            <ShieldCheck size={16} />
            <div>
              <strong>Your work stays on your device.</strong>
              <p>
                Editing, connectivity analysis, autosave and every export run locally in this
                browser. Projects are stored in this browser&apos;s local storage and in files you
                export yourself; nothing is uploaded to a server.
              </p>
            </div>
          </section>

          <section className="about-section">
            <h4>License</h4>
            <p>
              Released under the {APP_LICENSE} License. Symbols, rendering engines and documentation
              are an independent implementation; drawing conventions follow common analog-IC
              textbook practice and no third-party figures are reproduced.
            </p>
            {APP_REPOSITORY_URL && (
              <a className="about-link" href={APP_REPOSITORY_URL} target="_blank" rel="noreferrer">
                Source code <ExternalLink size={12} />
              </a>
            )}
          </section>

          <section className="about-section">
            <h4>Third-party software</h4>
            <table className="about-table">
              <tbody>
                {THIRD_PARTY_NOTICES.map((n) => (
                  <tr key={n.name}>
                    <td>{n.name}</td>
                    <td>
                      <code>{n.license}</code>
                    </td>
                    <td>{n.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="about-section">
            <h4>Scope</h4>
            <p>
              A schematic capture and documentation tool. It does not simulate circuits; the
              structural netlist preview is intended for inspection and future SPICE export.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
