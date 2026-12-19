import React, { useEffect, useState } from 'react';
import { FileDown, Lock, Eye, EyeOff, X, AlertCircle } from 'lucide-react';
import { fetchMasterReport } from '../services/sheetsApi';
import { MasterReportFilter } from '../types';
import { downloadMasterReportPdf } from '../utils/pdfReport';

interface MasterReportModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const FILTER_OPTIONS: { value: MasterReportFilter; label: string; hint: string; description: string }[] = [
  { value: 'lt1', label: 'Less than 1', hint: '0 applications', description: 'fewer than 1' },
  { value: 'gt1_lt6', label: '> 1 and < 6', hint: '2–5 applications', description: 'between 2 and 5' },
  { value: 'gt5_lt10', label: '> 5 and < 10', hint: '6–9 applications', description: 'between 6 and 9' },
];

export const MasterReportModal: React.FC<MasterReportModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<MasterReportFilter>('lt1');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setStatus(null);
    setPassword('');
    setShowPassword(false);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isGenerating) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, isGenerating]);

  if (!open) return null;

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('कृपया एडमिन पासवर्ड दर्ज करें (Please enter admin password).');
      return;
    }

    setError(null);
    setIsGenerating(true);
    setStatus('Verifying password & fetching Master sheet...');

    try {
      const response = await fetchMasterReport({
        password,
        filter: selectedFilter,
      });

      if (!response.success || !response.report) {
        setError(response.error || 'Could not generate report.');
        setStatus(null);
        return;
      }

      setStatus(`Generating PDF (${response.report.filteredCount} employees)...`);
      const fileName = await downloadMasterReportPdf(response.report);
      const selectedMeta = FILTER_OPTIONS.find((opt) => opt.value === selectedFilter);

      setPassword('');
      setStatus(null);
      onClose();
      onSuccess(
        `Downloaded ${fileName} with ${response.report.filteredCount} employee(s) having ${selectedMeta?.description || 'matching'} application(s).`
      );
    } catch (err) {
      setStatus(null);
      setError(err instanceof Error ? err.message : 'Failed to download PDF report.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="master-report-title"
    >
      <form
        onSubmit={handleDownload}
        className="w-full max-w-md bg-white border border-indigo-200 rounded-2xl shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FileDown className="w-5 h-5 text-indigo-700 shrink-0" />
            <h2 id="master-report-title" className="text-base font-semibold text-indigo-950">
              Download Master Sheet PDF
            </h2>
          </div>
          <button
            type="button"
            disabled={isGenerating}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Filter Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Filter Employees by Total Applications
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FILTER_OPTIONS.map((opt) => {
                const active = selectedFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setSelectedFilter(opt.value)}
                    className={`min-h-[56px] px-2.5 py-2 rounded-xl border text-center transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-indigo-700 border-indigo-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-indigo-50 hover:border-indigo-200'
                    }`}
                  >
                    <span className="block text-xs font-semibold whitespace-nowrap">
                      {opt.label}
                    </span>
                    <span
                      className={`block text-[11px] mt-0.5 tabular-nums ${
                        active ? 'text-indigo-100' : 'text-slate-500'
                      }`}
                    >
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-report-password"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              <span>Admin Password <span className="text-red-600">*</span></span>
            </label>
            <div className="relative">
              <input
                id="admin-report-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="off"
                autoFocus
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Enter admin password"
                className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {status && !error && (
            <p className="text-xs font-medium text-indigo-700">{status}</p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isGenerating}
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isGenerating}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="w-4 h-4" />
            <span>{isGenerating ? 'Preparing...' : 'Download PDF'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
