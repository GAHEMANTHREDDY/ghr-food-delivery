import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) friendly = parsed.error;
      } catch {
        // non-JSON message
      }
      return (
        <div className="min-h-screen bg-[#09090B] text-[#F5F2EB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#111115] border border-[#C9A24B]/30 rounded-2xl p-8 text-center">
            <AlertTriangle className="w-10 h-10 text-[#C9A24B] mx-auto mb-4" />
            <h1 className="font-display text-2xl font-semibold mb-2">Something interrupted service</h1>
            <p className="text-sm text-[#C8C1B4] mb-6 leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A24B] text-[#09090B] text-sm font-semibold hover:bg-[#E5C77B] transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
