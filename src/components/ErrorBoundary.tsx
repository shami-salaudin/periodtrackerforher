import React from 'react';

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
    let readable = 'Something went wrong while loading this view.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        if (String(parsed.error).includes('Quota exceeded')) {
          readable = 'Daily database limit reached. Please try again tomorrow after midnight Pacific.';
        } else {
          readable = `We hit a sync issue (${parsed.operationType || 'data'}). Please refresh and try again.`;
        }
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF6F1] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E8DFD5] rounded-2xl p-8 text-center">
            <h2 className="font-display text-2xl text-[#2B2420] mb-3">We paused to protect your data</h2>
            <p className="text-sm text-[#6B5F56] leading-relaxed mb-6">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] transition-colors"
            >
              Reload Thuli
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
