import React from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';
import {
  AUTOSAVE_RECOVERY_KEY,
  AUTOSAVE_STORAGE_KEY,
  readRawAutosave,
} from '../serializer/projectSerializer';
import { APP_NAME, APP_VERSION } from '../appInfo';

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Last line of defence: if rendering throws, show a recovery screen instead of a blank page,
 * and let the user download the autosaved project before resetting anything.
 */
export class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`${APP_NAME} crashed:`, error, info.componentStack);
  }

  private downloadRecovery = () => {
    const raw = readRawAutosave();
    if (!raw) return;
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'recovered-schematic.analog.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  private resetWorkspace = () => {
    const ok = window.confirm(
      'Clear the autosaved project from this browser and start a new empty schematic?\n\nDownload the recovered JSON first if you want to keep it.',
    );
    if (!ok) return;
    try {
      const raw = window.localStorage.getItem(AUTOSAVE_STORAGE_KEY);
      if (raw) window.localStorage.setItem(AUTOSAVE_RECOVERY_KEY, raw);
      window.localStorage.removeItem(AUTOSAVE_STORAGE_KEY);
    } catch {
      // storage unavailable — reloading is still the best we can do
    }
    window.location.reload();
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const hasAutosave = Boolean(readRawAutosave());
    return (
      <div className="crash-screen" role="alert">
        <div className="crash-card">
          <div className="crash-title">
            <AlertTriangle size={18} />
            <span>{APP_NAME} hit an unexpected error</span>
          </div>
          <p className="crash-text">
            Your last autosave is still stored in this browser. Download it first, then reload or
            reset the workspace.
          </p>
          <pre className="crash-detail">{error.message || String(error)}</pre>
          <div className="crash-actions">
            <button type="button" className="mini-btn active" disabled={!hasAutosave} onClick={this.downloadRecovery}>
              <Download size={13} /> Download recovered project
            </button>
            <button type="button" className="mini-btn" onClick={() => window.location.reload()}>
              <RotateCcw size={13} /> Reload
            </button>
            <button type="button" className="mini-btn danger" onClick={this.resetWorkspace}>
              Reset workspace
            </button>
          </div>
          <div className="crash-foot">Version {APP_VERSION}</div>
        </div>
      </div>
    );
  }
}
