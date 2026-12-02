import React from 'react';
import { AlertTriangle, Home, RotateCcw, Copy, Check } from 'lucide-react';
import { isChunkLoadError, reloadOnceForChunkError } from '../utils/lazyWithRetry';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught render error:', error, errorInfo);
    if (isChunkLoadError(error)) {
      reloadOnceForChunkError();
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null, copied: false });
    }
  }

  handleGoHome = () => {
    if (isChunkLoadError(this.state.error)) {
      window.location.assign('/');
      return;
    }
    this.setState({ hasError: false, error: null, copied: false });
    if (this.props.onGoHome) {
      this.props.onGoHome();
    }
  };

  handleCopyDetails = () => {
    const msg = this.state.error?.message || String(this.state.error || '');
    if (!msg || !navigator?.clipboard?.writeText) return;
    navigator.clipboard.writeText(msg).then(() => {
      this.setState({ copied: true });
      setTimeout(() => this.setState({ copied: false }), 2000);
    }).catch(() => {});
  };

  render() {
    if (this.state.hasError) {
      const chunkErr = isChunkLoadError(this.state.error);
      return (
        <div className="max-w-xl mx-auto my-12 px-4 font-trirong">
          <div className="rounded-[2rem] bg-white/95 backdrop-blur-xl border-2 border-white shadow-xl p-6 sm:p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-xs">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-xl font-extrabold font-prompt text-slate-900">
                {chunkErr
                  ? 'ระบบมีการอัปเดตเวอร์ชันใหม่'
                  : 'เกิดข้อผิดพลาดในการแสดงผลหน้านี้'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-sarabun leading-relaxed">
                {chunkErr
                  ? 'กรุณากดปุ่ม "โหลดหน้าใหม่" เพื่อดึงข้อมูลเวอร์ชันล่าสุดของระบบ (หรือตรวจสอบการเชื่อมต่ออินเทอร์เน็ต)'
                  : 'ระบบตรวจพบข้อผิดพลาดชั่วคราว คุณสามารถกลับไปยังหน้าหลักหรือโหลดหน้าใหม่อีกครั้งได้ทันที'}
              </p>
            </div>

            {this.state.error?.message && (
              <details className="text-left rounded-2xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
                <summary className="font-bold font-prompt cursor-pointer text-slate-700">
                  รายละเอียดทางเทคนิค
                </summary>
                <p className="mt-1.5 font-mono text-[11px] text-rose-700 break-words">
                  {this.state.error.message}
                </p>
                <button
                  type="button"
                  onClick={this.handleCopyDetails}
                  className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-bold font-prompt text-slate-700 cursor-pointer"
                >
                  {this.state.copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{this.state.copied ? 'คัดลอกแล้ว' : 'คัดลอกข้อความ Error'}</span>
                </button>
              </details>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {chunkErr ? (
                <>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>โหลดหน้าใหม่ (อัปเดตล่าสุด)</span>
                  </button>
                  <button
                    type="button"
                    onClick={this.handleGoHome}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt cursor-pointer transition-colors"
                  >
                    <Home className="w-4 h-4" />
                    <span>กลับหน้าหลัก</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={this.handleGoHome}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold font-prompt shadow-md cursor-pointer transition-colors"
                  >
                    <Home className="w-4 h-4" />
                    <span>กลับหน้าหลัก</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs sm:text-sm font-bold font-prompt cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>โหลดหน้าใหม่</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
