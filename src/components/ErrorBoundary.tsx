import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    return { hasError: true, message: error.message || 'خطای غیرمنتظره رخ داد.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#060b14] text-slate-100 flex items-center justify-center p-6 text-right">
          <div className="max-w-md w-full rounded bg-[#0b1526] border border-red-500/50 p-6 space-y-4">
            <div className="flex items-center gap-2 text-red-400">
              <AlertTriangle className="w-5 h-5" />
              <h2 className="text-base font-bold">خطا در ارتباط یا اجرای برنامه</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {this.state.message.includes('permission')
                ? 'دسترسی به پایگاه داده رد شد. لطفاً با حساب کاربری وارد شوید یا دوباره تلاش کنید.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center justify-center gap-2 w-full py-2 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
            >
              <RotateCcw className="w-4 h-4" />
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
