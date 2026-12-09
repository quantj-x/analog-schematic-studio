import React, { useEffect, useRef, useState } from 'react';
import { TopToolbar } from './components/TopToolbar';
import { LeftSidebar } from './components/LeftSidebar';
import { SchematicCanvas } from './components/SchematicCanvas';
import { RightSidebar } from './components/RightSidebar';
import { StatusBar } from './components/StatusBar';
import { QuickInsertModal } from './components/QuickInsertModal';
import { ShortcutHelpModal } from './components/ShortcutHelpModal';
import { NetlistPreviewModal } from './components/NetlistPreviewModal';
import { ExportModal } from './components/ExportModal';
import { CustomSymbolModal } from './components/CustomSymbolModal';
import { AboutModal } from './components/AboutModal';
import { WelcomeModal } from './components/WelcomeModal';
import { useEditorStore } from './store/editorStore';
import { isEditableTarget, resolveShortcutAction } from './shortcuts/shortcutManager';

export const App: React.FC = () => {
  const canvasSizeRef = useRef({ width: 1000, height: 700 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [netlistPreviewOpen, setNetlistPreviewOpen] = useState(false);
  const [narrowNoticeDismissed, setNarrowNoticeDismissed] = useState(false);

  const toastMessage = useEditorStore((s) => s.toastMessage);
  const publicationMode = useEditorStore((s) => s.project.settings.publicationMode);

  // Global Cadence Virtuoso Keyboard Shortcut Manager
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const store = useEditorStore.getState();

      // Modal Esc priority
      if (store.quickInsertOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          store.closeQuickInsert();
        }
        return;
      }

      if (store.exportModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          store.closeExportModal();
        }
        return;
      }

      if (store.customSymbolModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          store.closeCustomSymbolModal();
        }
        return;
      }

      if (store.shortcutHelpOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          store.closeShortcutHelp();
        }
        return;
      }

      if (store.aboutOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          store.closeAbout();
        }
        return;
      }

      // The welcome guide never blocks work: Esc closes it, and any command key
      // dismisses it and is then executed normally.
      if (store.welcomeOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          store.closeWelcome();
          return;
        }
        if (!resolveShortcutAction(e, { isEditingText: isEditableTarget(e.target) })) return;
        store.closeWelcome();
      }

      if (netlistPreviewOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setNetlistPreviewOpen(false);
        }
        return;
      }

      const editingText = isEditableTarget(e.target);

      // Enter finishes open wire draft when in wire mode
      if (!editingText && e.key === 'Enter' && store.mode === 'wire' && store.wireDraft.length >= 2) {
        e.preventDefault();
        store.finishWireDraft();
        return;
      }

      const action = resolveShortcutAction(e, { isEditingText: editingText });
      if (!action) return;

      // Escape while inside an input blurs the input cleanly before returning to canvas
      if (action === 'cancel' && editingText) {
        (e.target as HTMLElement)?.blur?.();
        return;
      }

      // Space in select mode is reserved for Space+Drag pan (handled by canvas)
      if (action === 'flip-wire-corner' && store.mode !== 'wire') {
        return;
      }

      e.preventDefault();

      switch (action) {
        case 'instance':
          store.openQuickInsert();
          break;
        case 'wire':
          store.startWireMode();
          break;
        case 'cycle-wire-mode':
          store.cycleWireRoutingMode();
          break;
        case 'move':
          store.triggerMoveCommand();
          break;
        case 'copy':
          store.triggerCopyCommand();
          break;
        case 'properties':
          store.openPropertiesPanel();
          break;
        case 'rotate':
          store.triggerRotateCommand();
          break;
        case 'mirror-x':
          store.mirrorSelection('x');
          break;
        case 'mirror-y':
          store.mirrorSelection('y');
          break;
        case 'label':
          store.startPlaceLabel();
          break;
        case 'junction':
          store.startPlaceJunction();
          break;
        case 'descend-cell':
          store.descendIntoInstance();
          break;
        case 'return-parent':
          store.returnToParentCell();
          break;
        case 'delete':
          store.deleteSelection();
          break;
        case 'cancel':
          if (
            store.project.settings.publicationMode &&
            store.mode === 'select' &&
            !store.armedVerb
          ) {
            store.togglePublicationMode();
          } else {
            store.cancelCurrentCommand();
          }
          break;
        case 'undo':
          store.undo();
          break;
        case 'redo':
          store.redo();
          break;
        case 'save':
          store.saveProjectNow();
          break;
        case 'export-dialog':
          store.openExportModal();
          break;
        case 'fit-screen':
          store.fitToScreen(canvasSizeRef.current.width, canvasSizeRef.current.height);
          break;
        case 'fit-selection':
          store.fitToSelection(canvasSizeRef.current.width, canvasSizeRef.current.height);
          break;
        case 'toggle-grid':
          store.toggleGrid();
          break;
        case 'toggle-publication':
          store.togglePublicationMode();
          break;
        case 'flip-wire-corner':
          store.flipWireCornerMode();
          break;
        case 'help':
          store.openShortcutHelp();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [netlistPreviewOpen]);

  const handleOpenFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = useEditorStore.getState().openProjectFromJson(text);
      if (res.ok) {
        setTimeout(() => {
          useEditorStore
            .getState()
            .fitToScreen(canvasSizeRef.current.width, canvasSizeRef.current.height);
        }, 0);
      }
    } catch (err) {
      useEditorStore
        .getState()
        .showToast(`Failed to read file: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className={`studio-shell ${publicationMode ? 'is-publication' : ''}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.analog.json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => void handleOpenFileChange(e)}
      />

      <TopToolbar
        canvasSizeRef={canvasSizeRef}
        onOpenFileClick={() => fileInputRef.current?.click()}
        onOpenNetlistPreview={() => setNetlistPreviewOpen(true)}
      />

      <main className="studio-workspace">
        {!publicationMode && <LeftSidebar />}
        <SchematicCanvas canvasSizeRef={canvasSizeRef} />
        {!publicationMode && <RightSidebar />}
      </main>

      {!publicationMode && <StatusBar />}

      <QuickInsertModal />
      <ShortcutHelpModal />
      <ExportModal />
      <CustomSymbolModal />
      <AboutModal />
      <WelcomeModal
        onOpenFile={() => fileInputRef.current?.click()}
        onAfterLoad={() =>
          setTimeout(
            () =>
              useEditorStore
                .getState()
                .fitToScreen(canvasSizeRef.current.width, canvasSizeRef.current.height),
            0,
          )
        }
      />
      <NetlistPreviewModal
        isOpen={netlistPreviewOpen}
        onClose={() => setNetlistPreviewOpen(false)}
      />

      {!narrowNoticeDismissed && (
        <div className="narrow-viewport-notice" role="note">
          <span>
            Analog Schematic Studio is designed for desktop browsers (at least 1024 px wide) with a
            mouse and keyboard.
          </span>
          <button type="button" onClick={() => setNarrowNoticeDismissed(true)}>
            Continue anyway
          </button>
        </div>
      )}

      {toastMessage && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
};
