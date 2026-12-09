import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { searchComponents } from '../library/symbols';
import { useEditorStore } from '../store/editorStore';
import { SymbolThumbnail } from './SymbolGraphic';

export const QuickInsertModal: React.FC = () => {
  const isOpen = useEditorStore((s) => s.quickInsertOpen);
  const customSymbols = useEditorStore((s) => s.project.customSymbols);
  const pmosStyle = useEditorStore((s) => s.project.settings.pmosStyle);
  const closeQuickInsert = useEditorStore((s) => s.closeQuickInsert);
  const startPlaceInstance = useEditorStore((s) => s.startPlaceInstance);

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    void customSymbols;
    return searchComponents(query);
  }, [query, customSymbols]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIdx(0);
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 20);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!isOpen) return null;

  const pick = (id: string) => {
    startPlaceInstance(id);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(matches.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && matches[activeIdx]) {
      e.preventDefault();
      pick(matches[activeIdx].id);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      closeQuickInsert();
    }
  };

  return (
    <div className="modal-backdrop" onClick={closeQuickInsert}>
      <div
        className="modal-card quick-insert-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Add Instance"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="modal-header">
          <div>
            <strong>Add Instance ({matches.length} symbols)</strong>
            <span className="modal-sub">Virtuoso I — Search NMOS, OTA, T-Gate, BLSA, Latch, LaTeX…</span>
          </div>
          <button className="modal-close" onClick={closeQuickInsert} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="quick-search-bar">
          <Search size={14} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type NMOS, PMOS, OTA, T-Gate, BLSA, OCSA, Latch..."
            aria-label="Filter components"
          />
        </div>

        <div className="quick-insert-list">
          {matches.map((comp, idx) => (
            <button
              key={comp.id}
              className={`quick-insert-row ${idx === activeIdx ? 'active' : ''}`}
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => pick(comp.id)}
            >
              <div className="qi-thumb">
                <SymbolThumbnail definition={comp} pmosStyle={pmosStyle} />
              </div>
              <div className="qi-meta">
                <div className="qi-name">{comp.displayName}</div>
                <div className="qi-desc">{comp.description}</div>
              </div>
              <span className="qi-cat">{comp.shortName}</span>
            </button>
          ))}
          {matches.length === 0 && (
            <div className="empty-hint" style={{ padding: 16 }}>
              No matching component found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
