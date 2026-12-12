import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured cleanly for fallback UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-studio-bg flex items-center justify-center p-5">
          <main className="stage-frame w-full max-w-sm rounded-2xl border border-ui-border p-6 text-center">
            <h1 className="m-0 font-serif-card text-title font-bold text-plum">
              Maaf, paparan menghadapi gangguan
            </h1>
            <p className="mt-2 mb-5 font-body-card text-ui text-muted">
              Sila muat semula halaman ini untuk meneruskan jemputan Walimatul Urus.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-plum px-5 font-sans text-caption font-semibold text-white transition hover:brightness-110 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Muat Semula Halaman</span>
            </button>
          </main>
        </div>
      );
    }

    return this.props.children;
  }
}
