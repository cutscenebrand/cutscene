import { StrictMode, Component, ReactNode, ErrorInfo } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Handle direct URL path navigation for HashRouter (e.g. /telegram-app -> /#/telegram-app)
if (window.location.pathname && window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
  const currentPath = window.location.pathname;
  if (!window.location.hash || window.location.hash === '#/') {
    window.history.replaceState(null, '', '/' + '#' + currentPath + window.location.search);
  }
}

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught React Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#1A242A] text-white flex flex-col items-center justify-center p-6 text-center dir-rtl" dir="rtl">
          <div className="max-w-md bg-[#243038] p-8 rounded-2xl border border-red-500/30 shadow-2xl">
            <h1 className="text-2xl font-bold text-red-400 mb-4">حدث خطأ أدى لتوقف التطبيق</h1>
            <p className="text-gray-300 mb-6 text-sm">
              {this.state.error?.message || "حدث خطأ غير متوقع أثناء تحميل الصفحة."}
            </p>
            <button
              onClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
              className="px-6 py-2.5 bg-sky-500 hover:bg-sky-600 text-white font-medium rounded-xl transition shadow-lg"
            >
              إعادة تحميل الصفحة وتنظيف التخزين
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

