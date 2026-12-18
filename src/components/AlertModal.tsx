import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { AlertModalState } from '../types';

interface AlertModalProps {
  alert: AlertModalState;
  onClose: () => void;
}

export const AlertModal: React.FC<AlertModalProps> = ({ alert, onClose }) => {
  useEffect(() => {
    if (!alert.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [alert.open, onClose]);

  if (!alert.open) return null;

  const isError = alert.type === 'error';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alert-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {isError ? (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            )}
            <h2 id="alert-modal-title" className="text-base font-semibold text-slate-900">
              {alert.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alert"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed">{alert.message}</p>

          {(alert.applicantName || alert.applicationNo || alert.timestamp) && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
              {alert.applicantName && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-500">आवेदिका का नाम</span>
                  <span className="font-semibold text-slate-900">{alert.applicantName}</span>
                </div>
              )}
              {alert.applicationNo && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-500">आवेदन संख्या</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {alert.applicationNo}
                  </span>
                </div>
              )}
              {alert.timestamp && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-500">Timestamp</span>
                  <span className="font-mono tabular-nums text-slate-700">{alert.timestamp}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className={`px-5 py-2 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isError ? 'bg-red-700 hover:bg-red-800' : 'bg-blue-700 hover:bg-blue-800'
            }`}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};
