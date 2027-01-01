import React from 'react';
import { RefreshCcw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let displayMsg = error.message || 'An unexpected system error occurred.';
    try {
      const parsed = JSON.parse(displayMsg) as { error?: string; path?: string; operationType?: string };
      if (parsed && parsed.error) {
        displayMsg = `${parsed.error}${parsed.path ? ` (${parsed.operationType || 'op'} ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: displayMsg };
  }

  componentDidCatch(error: Error) {
    console.error('System ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050811] text-[#e6eeff] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl system-panel p-6 space-y-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-xl border border-rose-400/40 bg-rose-500/15 flex items-center justify-center">
              <ShieldAlert className="w-6 h-6 text-rose-300" />
            </div>
            <div>
              <h1 className="font-[var(--font-display)] text-2xl font-extrabold tracking-wide text-white">
                SYSTEM ERROR
              </h1>
              <p className="mt-2 text-xs text-[#9cb0d8] leading-relaxed break-words">
                {this.state.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#2b9cff] hover:bg-[#52b0ff] text-[#040a16] text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <RefreshCcw className="w-4 h-4" />
              <span>Reload System</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
