import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type, message) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      setTimeout(() => {
        removeToast(id);
      }, 4200);
    },
    [removeToast]
  );

  const toast = {
    success: (msg) => pushToast('success', msg),
    error: (msg) => pushToast('error', msg),
    info: (msg) => pushToast('info', msg),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* Clean Toast Stack (top-right on desktop, top-center on mobile) */}
      <div className="fixed top-4 right-0 sm:right-4 left-0 sm:left-auto z-[100] flex flex-col gap-2.5 w-full sm:max-w-sm pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const isError = t.type === 'error';
          const isSuccess = t.type === 'success';
          return (
            <div
              key={t.id}
              role="alert"
              className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl shadow-xl border bg-white text-stone-900 border-l-4 ${
                isError
                  ? 'border-stone-200 border-l-red-600'
                  : isSuccess
                  ? 'border-stone-200 border-l-emerald-600'
                  : 'border-stone-200 border-l-stone-700'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                  isError
                    ? 'bg-red-50 text-red-600'
                    : isSuccess
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-stone-100 text-stone-700'
                }`}
              >
                {isError ? (
                  <AlertCircle className="w-4 h-4" />
                ) : isSuccess ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <Info className="w-4 h-4" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-stone-900">
                  {isError ? 'Error' : isSuccess ? 'Success' : 'Notice'}
                </div>
                <div className="text-xs text-stone-600 leading-snug mt-0.5 break-words">
                  {t.message}
                </div>
              </div>
              <button
                onClick={() => removeToast(t.id)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg hover:bg-stone-100 shrink-0"
                aria-label="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
