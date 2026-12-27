import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Lightweight global ErrorBoundary that prevents a blank white screen
 * on unexpected runtime render errors and offers a clean Persian reload UI.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log minimal diagnostic info for debugging in dev/monitoring
    console.error('Portal render error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-lg">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-xl font-bold text-red-600">
              !
            </div>
            <h1 className="text-base font-extrabold text-slate-900">
              خطای غیرمنتظره در نمایش صفحه
            </h1>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              در بارگذاری این بخش مشکلی پیش آمد. با کلیک روی دکمه زیر، سامانه دوباره بارگذاری
              می‌شود.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-slate-900 px-6 py-2.5 text-xs font-bold text-white transition hover:bg-blue-900"
            >
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
