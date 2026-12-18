import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './ui';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'An unexpected interface error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{ backgroundColor: 'var(--edv-bg)', color: 'var(--edv-text)' }}
          className="min-h-screen flex items-center justify-center p-6"
        >
          <div className="glass-card rounded-xl p-8 max-w-md w-full text-center space-y-4">
            <div className="mx-auto w-11 h-11 rounded-lg border border-[#F27685]/30 bg-[#F27685]/10 flex items-center justify-center text-[#F27685]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold font-display text-white">Interface Recovery</h1>
            <p className="text-xs text-slate-400 leading-relaxed">{this.state.message}</p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/dashboard';
              }}
            >
              <RefreshCw className="h-4 w-4" /> Reload Workspace
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
