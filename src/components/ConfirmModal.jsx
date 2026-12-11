import { AlertTriangle, Trash2, CheckCircle2 } from 'lucide-react';

export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger', // 'danger' | 'primary' | 'warning'
  busy = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const isDanger = variant === 'danger';
  const isWarning = variant === 'warning';

  const iconBg = isDanger
    ? 'bg-red-50 border-red-200 text-red-600'
    : isWarning
    ? 'bg-amber-50 border-amber-200 text-amber-600'
    : 'bg-stone-100 border-stone-200 text-stone-800';

  const confirmBtnClass = isDanger
    ? 'bg-red-600 hover:bg-red-700 text-white'
    : isWarning
    ? 'bg-amber-600 hover:bg-amber-700 text-white'
    : 'btn-brand';

  return (
    <div className="fixed inset-0 z-[95] bg-stone-900/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xs w-full p-6 space-y-4 shadow-xl border border-stone-200 text-center">
        <div
          className={`w-11 h-11 rounded-full border flex items-center justify-center mx-auto ${iconBg}`}
        >
          {isDanger ? (
            <Trash2 className="w-5 h-5" />
          ) : isWarning ? (
            <AlertTriangle className="w-5 h-5" />
          ) : (
            <CheckCircle2 className="w-5 h-5" />
          )}
        </div>
        <div>
          <h3 className="font-bold text-stone-900 text-base">{title}</h3>
          {message && <p className="text-xs text-stone-500 mt-1 leading-relaxed">{message}</p>}
        </div>
        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-xs font-semibold hover:bg-stone-50 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`flex-1 py-2.5 rounded-xl text-xs font-semibold disabled:opacity-50 ${confirmBtnClass}`}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
