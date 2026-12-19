import React, { useState } from 'react';
import { Lock, RotateCcw, Save, CheckCircle2, Trash2 } from 'lucide-react';
import { ApplicationCardState } from '../types';
import {
  sanitizeApplicantName,
  sanitizeApplicationNo,
  validateApplicantName,
  validateApplicationNo,
} from '../utils/validation';

interface ApplicationCardProps {
  card: ApplicationCardState;
  canRemoveUnsaved: boolean;
  isDuplicate?: boolean;
  onChange: (localId: string, field: 'applicantName' | 'applicationNo', value: string) => void;
  onResetAutoAppNo: (localId: string) => void;
  onSubmitOrUpdate: (localId: string) => void;
  onRemoveUnsaved: (localId: string) => void;
}

export const ApplicationCard: React.FC<ApplicationCardProps> = ({
  card,
  canRemoveUnsaved,
  isDuplicate = false,
  onChange,
  onResetAutoAppNo,
  onSubmitOrUpdate,
  onRemoveUnsaved,
}) => {
  const [touched, setTouched] = useState<{ applicantName: boolean; applicationNo: boolean }>({
    applicantName: false,
    applicationNo: false,
  });

  const applicantError = validateApplicantName(card.applicantName);
  const applicationNoError =
    validateApplicationNo(card.applicationNo) ||
    (isDuplicate
      ? 'यह आवेदन संख्या पहले से मौजूद है — दो आवेदन संख्या समान नहीं हो सकतीं। (Duplicate application number not allowed.)'
      : null);

  const masterFieldsValid =
    Boolean(card.ehrmsCode.trim()) &&
    Boolean(card.employeeName.trim()) &&
    Boolean(card.designation.trim()) &&
    Boolean(card.workPlace.trim()) &&
    Boolean(card.nyayPanchayat.trim()) &&
    Boolean(card.mobile.trim());

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ applicantName: true, applicationNo: true });
    if (!masterFieldsValid || applicantError || applicationNoError) {
      return;
    }
    onSubmitOrUpdate(card.localId);
  };

  const isSaved = card.isSaved;

  return (
    <form
      onSubmit={handleFormSubmit}
      noValidate
      className={`rounded-2xl border overflow-hidden shadow-xs transition-colors ${
        isSaved
          ? 'bg-emerald-50/65 border-emerald-200'
          : 'bg-amber-50/75 border-amber-200'
      }`}
    >
      {/* Card Header - Coloured semantic band, zero pills */}
      <div
        className={`px-4 py-3.5 sm:px-6 border-b flex flex-wrap items-center justify-between gap-2 ${
          isSaved
            ? 'bg-emerald-100/80 border-emerald-200/80'
            : 'bg-amber-100/85 border-amber-200/80'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={`font-semibold ${isSaved ? 'text-emerald-950' : 'text-amber-950'}`}>
            Application Entry Details
          </span>
          <span aria-hidden="true" className={isSaved ? 'text-emerald-400' : 'text-amber-400'}>·</span>
          <span className={isSaved ? 'text-emerald-800 font-medium' : 'text-amber-900 font-medium'}>
            {isSaved ? 'Saved in Data Sheet' : 'New Entry (Unsaved)'}
          </span>
          {isSaved && card.dirty && (
            <>
              <span aria-hidden="true" className="text-emerald-400">·</span>
              <span className="text-amber-800 font-semibold">Modified</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className={`font-mono tabular-nums ${isSaved ? 'text-emerald-900' : 'text-amber-900'}`}>
            {card.timestamp ? `Created: ${card.timestamp}` : 'Timestamp: Recorded on submit'}
          </span>
          {!isSaved && canRemoveUnsaved && (
            <button
              type="button"
              onClick={() => onRemoveUnsaved(card.localId)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2 text-xs font-medium text-amber-900 hover:text-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Discard this unsaved card"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Discard
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-6 space-y-4">
        <p className={`text-xs font-semibold tracking-wide ${isSaved ? 'text-emerald-900' : 'text-amber-950'}`}>
          Application Entry Details (Mandatory · Uppercase English Alphabets Only)
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* आवेदिका का नाम */}
          <div>
            <label
              htmlFor={`applicant-${card.localId}`}
              className="block text-xs font-semibold text-slate-800 mb-1.5"
            >
              आवेदिका का नाम <span className="text-red-600">*</span>
            </label>
            <input
              id={`applicant-${card.localId}`}
              type="text"
              required
              value={card.applicantName}
              placeholder="E.G. SUNITA DEVI"
              onChange={(e) => {
                const cleaned = sanitizeApplicantName(e.target.value);
                onChange(card.localId, 'applicantName', cleaned);
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, applicantName: true }))}
              className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-medium uppercase tracking-wide rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-colors ${
                touched.applicantName && applicantError
                  ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                  : isSaved
                    ? 'border-emerald-300 focus:ring-emerald-100 focus:border-emerald-700'
                    : 'border-amber-300 focus:ring-blue-100 focus:border-blue-700'
              }`}
            />
            {touched.applicantName && applicantError ? (
              <p className="mt-1.5 text-xs text-red-700 font-medium">{applicantError}</p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-600">
                Only uppercase English letters (A-Z) allowed
              </p>
            )}
          </div>

          {/* आवेदन संख्या */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor={`appno-${card.localId}`}
                className="block text-xs font-semibold text-slate-800"
              >
                आवेदन संख्या <span className="text-red-600">*</span>
              </label>
              {!isSaved && (
                <button
                  type="button"
                  onClick={() => onResetAutoAppNo(card.localId)}
                  className="inline-flex items-center gap-1 min-h-[28px] px-2 text-xs font-semibold text-blue-800 hover:text-blue-900 bg-white/80 border border-amber-300 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  title="Insert next auto-incremented CMKAMAL number"
                >
                  <RotateCcw className="w-3 h-3" />
                  Auto
                </button>
              )}
            </div>
            <input
              id={`appno-${card.localId}`}
              type="text"
              required
              value={card.applicationNo}
              onChange={(e) => {
                const cleaned = sanitizeApplicationNo(e.target.value);
                onChange(card.localId, 'applicationNo', cleaned);
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, applicationNo: true }))}
              className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tabular-nums font-medium uppercase rounded-xl border bg-white text-slate-900 focus:outline-none focus:ring-2 transition-colors ${
                (isDuplicate || touched.applicationNo) && applicationNoError
                  ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                  : isSaved
                    ? 'border-emerald-300 focus:ring-emerald-100 focus:border-emerald-700'
                    : 'border-amber-300 focus:ring-blue-100 focus:border-blue-700'
              }`}
            />
            {(isDuplicate || touched.applicationNo) && applicationNoError ? (
              <p className="mt-1.5 text-xs text-red-700 font-medium">{applicationNoError}</p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-600">
                Prefix CMKAMAL followed by 13 digits
              </p>
            )}
          </div>

          {/* Timestamp (Creation Date & Time - Immutable) */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 mb-1.5">
              <Lock className="w-3 h-3 text-slate-500 shrink-0" />
              <span>Timestamp (Creation Date &amp; Time)</span>
            </label>
            <input
              type="text"
              readOnly
              aria-readonly="true"
              value={card.timestamp || 'Auto-recorded on submit'}
              className={`w-full min-h-[44px] px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-700 bg-white/80 rounded-xl border focus:outline-none cursor-not-allowed ${
                isSaved ? 'border-emerald-200' : 'border-amber-200'
              }`}
            />
            <p className="mt-1.5 text-xs text-slate-600">
              {isSaved
                ? 'Original creation time is preserved on update'
                : 'Date & time will be saved permanently on submit'}
            </p>
          </div>
        </div>
      </div>

      {/* Card Footer - Full-width touch CTA on mobile */}
      <div
        className={`px-4 py-3.5 sm:px-6 border-t flex items-center justify-end ${
          isSaved
            ? 'bg-emerald-100/50 border-emerald-200/80'
            : 'bg-amber-100/50 border-amber-200/80'
        }`}
      >
        <button
          type="submit"
          disabled={card.isSubmitting || !masterFieldsValid}
          className={`w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isSaved
              ? 'bg-emerald-700 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700'
              : 'bg-blue-700 hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700'
          }`}
        >
          {card.isSubmitting ? (
            <span>{isSaved ? 'Updating...' : 'Saving...'}</span>
          ) : isSaved ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Update</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>Submit</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
