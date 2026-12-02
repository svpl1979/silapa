import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Info,
  X,
  HelpCircle,
  Trash2,
  MessageSquare,
} from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    container: 'bg-white/95 border-emerald-200/90 text-slate-800 shadow-emerald-900/10',
    accent: 'bg-emerald-500',
    iconWrap: 'bg-emerald-100 text-emerald-600',
    Icon: CheckCircle2,
    label: 'สำเร็จ',
    labelColor: 'text-emerald-700',
  },
  error: {
    container: 'bg-white/95 border-rose-200/90 text-slate-800 shadow-rose-900/10',
    accent: 'bg-rose-500',
    iconWrap: 'bg-rose-100 text-rose-600',
    Icon: AlertCircle,
    label: 'เกิดข้อผิดพลาด',
    labelColor: 'text-rose-700',
  },
  warning: {
    container: 'bg-white/95 border-amber-200/90 text-slate-800 shadow-amber-900/10',
    accent: 'bg-amber-500',
    iconWrap: 'bg-amber-100 text-amber-600',
    Icon: AlertTriangle,
    label: 'แจ้งเตือน',
    labelColor: 'text-amber-700',
  },
  info: {
    container: 'bg-white/95 border-sky-200/90 text-slate-800 shadow-sky-900/10',
    accent: 'bg-blue-500',
    iconWrap: 'bg-sky-100 text-blue-600',
    Icon: Info,
    label: 'ข้อมูลระบบ',
    labelColor: 'text-blue-700',
  },
};

const DIALOG_VARIANTS = {
  danger: {
    iconWrap: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/25',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    confirmBtn: 'bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 text-white shadow-md shadow-rose-500/25',
    DefaultIcon: Trash2,
  },
  warning: {
    iconWrap: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-amber-500/25',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    confirmBtn: 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-amber-500/25',
    DefaultIcon: AlertTriangle,
  },
  primary: {
    iconWrap: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-blue-500/25',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    confirmBtn: 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/25',
    DefaultIcon: HelpCircle,
  },
  success: {
    iconWrap: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    confirmBtn: 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-500/25',
    DefaultIcon: CheckCircle2,
  },
  info: {
    iconWrap: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/25',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    confirmBtn: 'bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 text-white shadow-md shadow-blue-500/25',
    DefaultIcon: Info,
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [activeDialog, setActiveDialog] = useState(null);
  const [promptValue, setPromptValue] = useState('');
  const dialogQueueRef = useRef([]);
  const inputRef = useRef(null);

  const addToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openNextDialog = useCallback(() => {
    if (dialogQueueRef.current.length === 0) {
      setActiveDialog(null);
      return;
    }
    const next = dialogQueueRef.current.shift();
    setPromptValue(next.defaultValue || '');
    setActiveDialog(next);
  }, []);

  const enqueueDialog = useCallback(
    (config) =>
      new Promise((resolve) => {
        const entry = { ...config, resolve };
        setActiveDialog((current) => {
          if (!current) {
            setPromptValue(entry.defaultValue || '');
            return entry;
          }
          dialogQueueRef.current.push(entry);
          return current;
        });
      }),
    []
  );

  const closeActiveDialog = useCallback(
    (result) => {
      setActiveDialog((current) => {
        if (current?.resolve) {
          current.resolve(result);
        }
        return null;
      });
      setTimeout(() => {
        if (dialogQueueRef.current.length > 0) {
          openNextDialog();
        }
      }, 0);
    },
    [openNextDialog]
  );

  const confirmDialog = useCallback(
    (optionsOrMessage) => {
      const opts =
        typeof optionsOrMessage === 'string'
          ? { message: optionsOrMessage }
          : (optionsOrMessage || {});
      return enqueueDialog({
        kind: 'confirm',
        title: opts.title || 'ยืนยันการดำเนินการ',
        message: opts.message || '',
        confirmText: opts.confirmText || 'ยืนยัน',
        cancelText: opts.cancelText || 'ยกเลิก',
        variant: opts.variant || 'danger',
      });
    },
    [enqueueDialog]
  );

  const promptDialog = useCallback(
    (optionsOrMessage, fallbackDefault = '') => {
      const opts =
        typeof optionsOrMessage === 'string'
          ? { message: optionsOrMessage, defaultValue: fallbackDefault }
          : (optionsOrMessage || {});
      return enqueueDialog({
        kind: 'prompt',
        title: opts.title || 'ระบุรายละเอียดเพิ่มเติม',
        message: opts.message || '',
        placeholder: opts.placeholder || 'พิมพ์ข้อความที่นี่...',
        defaultValue: opts.defaultValue ?? fallbackDefault ?? '',
        confirmText: opts.confirmText || 'บันทึกข้อมูล',
        cancelText: opts.cancelText || 'ยกเลิก',
        variant: opts.variant || 'warning',
      });
    },
    [enqueueDialog]
  );

  const alertDialog = useCallback(
    (optionsOrMessage) => {
      const opts =
        typeof optionsOrMessage === 'string'
          ? { message: optionsOrMessage }
          : (optionsOrMessage || {});
      return enqueueDialog({
        kind: 'alert',
        title: opts.title || 'แจ้งเตือนจากระบบ',
        message: opts.message || '',
        confirmText: opts.buttonText || opts.confirmText || 'รับทราบ',
        variant: opts.variant || 'info',
      });
    },
    [enqueueDialog]
  );

  useEffect(() => {
    if (!activeDialog) return undefined;
    if (activeDialog.kind === 'prompt') {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 40);
      const onKey = (e) => {
        if (e.key === 'Escape') {
          closeActiveDialog(null);
        }
      };
      window.addEventListener('keydown', onKey);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('keydown', onKey);
      };
    }

    const onKey = (e) => {
      if (e.key === 'Escape') {
        closeActiveDialog(activeDialog.kind === 'confirm' ? false : undefined);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDialog, closeActiveDialog]);

  const toastNode = (
    <div className="fixed top-20 right-3 sm:right-5 z-[300] flex flex-col gap-2.5 max-w-sm sm:max-w-md w-[calc(100vw-1.5rem)] pointer-events-none no-print">
      {toasts.map((toast) => {
        const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const ToastIcon = style.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 px-4 py-3.5 rounded-2xl border-2 backdrop-blur-xl shadow-[0_18px_45px_-12px_rgba(15,23,42,0.22)] animate-in fade-in slide-in-from-top-2 duration-200 ${style.container}`}
          >
            <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${style.accent}`} aria-hidden="true" />
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ml-1 ${style.iconWrap}`}>
              <ToastIcon className="w-4.5 h-4.5 shrink-0" />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-[11px] font-extrabold font-prompt leading-none mb-1 ${style.labelColor}`}>
                {style.label}
              </p>
              <p className="text-xs sm:text-sm font-medium font-sarabun text-slate-700 leading-snug whitespace-pre-line break-words">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="ปิดการแจ้งเตือน"
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );

  const dialogNode = activeDialog
    ? (() => {
        const theme = DIALOG_VARIANTS[activeDialog.variant] || DIALOG_VARIANTS.primary;
        const HeaderIcon =
          activeDialog.kind === 'prompt' ? MessageSquare : theme.DefaultIcon;

        const handleCancel = () => {
          if (activeDialog.kind === 'confirm') closeActiveDialog(false);
          else if (activeDialog.kind === 'prompt') closeActiveDialog(null);
          else closeActiveDialog(undefined);
        };

        const handleConfirm = (e) => {
          e?.preventDefault?.();
          if (activeDialog.kind === 'confirm') closeActiveDialog(true);
          else if (activeDialog.kind === 'prompt') closeActiveDialog(promptValue);
          else closeActiveDialog(undefined);
        };

        return (
          <div
            className="fixed inset-0 z-[250] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto no-print animate-in fade-in duration-150"
            onClick={handleCancel}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="bg-white/98 backdrop-blur-xl rounded-[2rem] border-2 border-white shadow-[0_28px_70px_-15px_rgba(15,23,42,0.35)] max-w-md w-full my-auto max-h-[90dvh] overflow-y-auto p-6 sm:p-7 space-y-4 font-trirong"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md ${theme.iconWrap}`}>
                    <HeaderIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-extrabold font-prompt text-slate-900 leading-snug">
                      {activeDialog.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancel}
                  aria-label="ปิดหน้าต่าง"
                  className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Message Body */}
              {activeDialog.message && (
                <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-3.5 sm:p-4 text-xs sm:text-sm text-slate-700 font-sarabun leading-relaxed whitespace-pre-line">
                  {activeDialog.message}
                </div>
              )}

              {/* Prompt Input or Simple Actions */}
              {activeDialog.kind === 'prompt' ? (
                <form onSubmit={handleConfirm} className="space-y-4">
                  <textarea
                    ref={inputRef}
                    rows={3}
                    value={promptValue}
                    onChange={(e) => setPromptValue(e.target.value)}
                    placeholder={activeDialog.placeholder}
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-800 text-xs sm:text-sm font-sarabun focus:outline-none focus:border-blue-500 focus:bg-white resize-y"
                  />
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold font-prompt transition-colors cursor-pointer"
                    >
                      {activeDialog.cancelText}
                    </button>
                    <button
                      type="submit"
                      className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold font-prompt transition-all cursor-pointer ${theme.confirmBtn}`}
                    >
                      {activeDialog.confirmText}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-end gap-2 pt-1">
                  {activeDialog.kind === 'confirm' && (
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold font-prompt transition-colors cursor-pointer"
                    >
                      {activeDialog.cancelText}
                    </button>
                  )}
                  <button
                    type="button"
                    autoFocus
                    onClick={handleConfirm}
                    className={`px-5 py-2 rounded-full text-xs sm:text-sm font-bold font-prompt transition-all cursor-pointer ${theme.confirmBtn}`}
                  >
                    {activeDialog.confirmText}
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()
    : null;

  return (
    <ToastContext.Provider
      value={{
        addToast,
        showToast: addToast,
        confirmDialog,
        promptDialog,
        alertDialog,
      }}
    >
      {children}
      {typeof document !== 'undefined' ? createPortal(toastNode, document.body) : toastNode}
      {typeof document !== 'undefined' && dialogNode ? createPortal(dialogNode, document.body) : dialogNode}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
};
