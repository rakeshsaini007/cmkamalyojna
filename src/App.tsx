import React, { useMemo, useState } from 'react';
import { Search, Plus, AlertCircle, FileDown } from 'lucide-react';
import { AlertModal } from './components/AlertModal';
import { ApplicationCard } from './components/ApplicationCard';
import { EmployeeMasterCard } from './components/EmployeeMasterCard';
import { MasterReportModal } from './components/MasterReportModal';
import { ScriptSetupView } from './components/ScriptSetupView';
import {
  getConfiguredScriptUrl,
  lookupEmployeeAndData,
  saveNewRecord,
  updateExistingRecord,
} from './services/sheetsApi';
import { AlertModalState, ApplicationCardState, EmployeeMaster } from './types';
import { computeNextApplicationNo } from './utils/validation';

type ActiveTab = 'workspace' | 'setup';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [, setConfigVersion] = useState(0);

  const [ehrmsInput, setEhrmsInput] = useState('');
  const [lastFetchedEhrms, setLastFetchedEhrms] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [employee, setEmployee] = useState<EmployeeMaster | null>(null);
  const [cards, setCards] = useState<ApplicationCardState[]>([]);
  const [serverNextAppNo, setServerNextAppNo] = useState<string>('CMKAMAL0000000000001');

  const [alertModal, setAlertModal] = useState<AlertModalState>({
    open: false,
    type: 'save',
    title: '',
    message: '',
  });
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const configuredUrl = getConfiguredScriptUrl();

  const createNewBlankCard = (emp: EmployeeMaster): ApplicationCardState => ({
    localId: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isSaved: false,
    ehrmsCode: emp.ehrmsCode,
    employeeName: emp.employeeName,
    designation: emp.designation,
    workPlace: emp.workPlace,
    nyayPanchayat: emp.nyayPanchayat,
    mobile: emp.mobile,
    applicantName: '',
    applicationNo: '',
    timestamp: '',
    isSubmitting: false,
    dirty: false,
  });

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = ehrmsInput.trim();
    if (!cleaned) {
      setLookupError('कृपया EHRMS कोड दर्ज करें (Please enter EHRMS Code).');
      return;
    }

    setLastFetchedEhrms(cleaned);
    setIsLookingUp(true);
    setLookupError(null);

    try {
      const response = await lookupEmployeeAndData(cleaned);
      if (!response.success || !response.employee) {
        setEmployee(null);
        setCards([]);
        setLookupError(response.error || 'Employee record not found in Master sheet.');
        return;
      }

      const emp = response.employee;
      const existingRecords = response.records || [];
      const nextAppNo = response.nextApplicationNo || 'CMKAMAL0000000000001';

      setEmployee(emp);
      setServerNextAppNo(nextAppNo);

      if (existingRecords.length > 0) {
        const mappedCards: ApplicationCardState[] = existingRecords
          .slice()
          .reverse()
          .map((rec) => ({
            localId: `row-${rec.rowIndex}-${rec.applicationNo}`,
            isSaved: true,
            rowIndex: rec.rowIndex,
            originalApplicationNo: rec.applicationNo,
            ehrmsCode: rec.ehrmsCode || emp.ehrmsCode,
            employeeName: rec.employeeName || emp.employeeName,
            designation: rec.designation || emp.designation,
            workPlace: rec.workPlace || emp.workPlace,
            nyayPanchayat: rec.nyayPanchayat || emp.nyayPanchayat,
            mobile: rec.mobile || emp.mobile,
            applicantName: rec.applicantName,
            applicationNo: rec.applicationNo,
            timestamp: rec.timestamp,
            isSubmitting: false,
            dirty: false,
          }));
        setCards(mappedCards);
      } else {
        setCards([createNewBlankCard(emp)]);
      }
    } catch (err) {
      setEmployee(null);
      setCards([]);
      setLookupError(err instanceof Error ? err.message : 'Failed to fetch data from Google Sheets.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleAddNewCard = () => {
    if (!employee) return;
    setCards((prev) => [createNewBlankCard(employee), ...prev]);
  };

  const handleCardFieldChange = (
    localId: string,
    field: 'applicantName' | 'applicationNo',
    value: string
  ) => {
    setCards((prev) =>
      prev.map((card) =>
        card.localId === localId
          ? {
              ...card,
              [field]: value,
              dirty: true,
            }
          : card
      )
    );
  };

  const handleResetAutoAppNo = (localId: string) => {
    const otherCards = cards.filter((c) => c.localId !== localId);
    const nextNo = computeNextApplicationNo(serverNextAppNo, otherCards);
    setCards((prev) =>
      prev.map((card) =>
        card.localId === localId
          ? { ...card, applicationNo: nextNo, dirty: true }
          : card
      )
    );
  };

  const handleRemoveUnsavedCard = (localId: string) => {
    setCards((prev) => prev.filter((card) => card.localId !== localId));
  };

  const handleSubmitOrUpdate = async (localId: string) => {
    const target = cards.find((c) => c.localId === localId);
    if (!target) return;

    const normalizedTargetAppNo = target.applicationNo.replace(/\s+/g, '').toUpperCase();
    const hasLocalDuplicate = cards.some(
      (c) =>
        c.localId !== localId &&
        c.applicationNo.replace(/\s+/g, '').toUpperCase() === normalizedTargetAppNo
    );

    if (hasLocalDuplicate) {
      setAlertModal({
        open: true,
        type: 'error',
        title: 'Duplicate आवेदन संख्या',
        message: `आवेदन संख्या '${normalizedTargetAppNo}' पहले से किसी अन्य कार्ड में दर्ज है। दो आवेदन संख्या समान नहीं हो सकतीं।`,
      });
      return;
    }

    setCards((prev) =>
      prev.map((c) => (c.localId === localId ? { ...c, isSubmitting: true } : c))
    );

    try {
      if (!target.isSaved) {
        const res = await saveNewRecord({
          ehrmsCode: target.ehrmsCode,
          applicantName: target.applicantName,
          applicationNo: target.applicationNo,
        });

        if (!res.success || !res.record) {
          throw new Error(res.error || 'Failed to save data.');
        }

        const saved = res.record;
        if (res.nextApplicationNo) {
          setServerNextAppNo(res.nextApplicationNo);
        }

        setCards((prev) =>
          prev.map((c) =>
            c.localId === localId
              ? {
                  ...c,
                  isSaved: true,
                  rowIndex: saved.rowIndex,
                  originalApplicationNo: saved.applicationNo,
                  applicantName: saved.applicantName,
                  applicationNo: saved.applicationNo,
                  timestamp: saved.timestamp,
                  isSubmitting: false,
                  dirty: false,
                }
              : c
          )
        );

        setAlertModal({
          open: true,
          type: 'save',
          title: 'Data Saved Successfully',
          message: 'New application record has been saved to the Data sheet.',
          applicantName: saved.applicantName,
          applicationNo: saved.applicationNo,
          timestamp: saved.timestamp,
        });
      } else {
        const res = await updateExistingRecord({
          rowIndex: target.rowIndex,
          originalApplicationNo: target.originalApplicationNo,
          ehrmsCode: target.ehrmsCode,
          applicantName: target.applicantName,
          applicationNo: target.applicationNo,
        });

        if (!res.success || !res.record) {
          throw new Error(res.error || 'Failed to update data.');
        }

        const updated = res.record;
        if (res.nextApplicationNo) {
          setServerNextAppNo(res.nextApplicationNo);
        }

        setCards((prev) =>
          prev.map((c) =>
            c.localId === localId
              ? {
                  ...c,
                  isSaved: true,
                  rowIndex: updated.rowIndex,
                  originalApplicationNo: updated.applicationNo,
                  applicantName: updated.applicantName,
                  applicationNo: updated.applicationNo,
                  // Preserve existing timestamp from sheet
                  timestamp: updated.timestamp || c.timestamp,
                  isSubmitting: false,
                  dirty: false,
                }
              : c
          )
        );

        setAlertModal({
          open: true,
          type: 'update',
          title: 'Data Updated Successfully',
          message: 'Record updated in the Data sheet. Original creation timestamp was preserved.',
          applicantName: updated.applicantName,
          applicationNo: updated.applicationNo,
          timestamp: updated.timestamp || target.timestamp,
        });
      }
    } catch (err) {
      setCards((prev) =>
        prev.map((c) => (c.localId === localId ? { ...c, isSubmitting: false } : c))
      );
      setAlertModal({
        open: true,
        type: 'error',
        title: target.isSaved ? 'Update Failed' : 'Save Failed',
        message: err instanceof Error ? err.message : 'An unexpected error occurred.',
      });
    }
  };

  const savedCount = useMemo(() => cards.filter((c) => c.isSaved).length, [cards]);
  const unsavedCount = useMemo(() => cards.filter((c) => !c.isSaved).length, [cards]);
  const duplicateAppNos = useMemo(() => {
    const counts = new Map<string, number>();
    for (const card of cards) {
      const norm = card.applicationNo.replace(/\s+/g, '').toUpperCase();
      if (norm) {
        counts.set(norm, (counts.get(norm) || 0) + 1);
      }
    }
    const dups = new Set<string>();
    counts.forEach((count, key) => {
      if (count > 1) dups.add(key);
    });
    return dups;
  }, [cards]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Compact Mobile-First Header */}
      <header className="bg-indigo-950 text-white border-b border-indigo-900 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('workspace')}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            CMKAMAL Portal
          </button>

          <button
            type="button"
            onClick={() => setReportModalOpen(true)}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-indigo-950 bg-white hover:bg-indigo-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 shrink-0" />
            <span>Download PDF</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 py-4 sm:px-8 sm:py-8 space-y-5">
        {/* Setup notice when APPS_SCRIPT_URL is not configured yet */}
        {!configuredUrl && activeTab === 'workspace' && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900">
                <span className="font-semibold">Google Apps Script URL not configured yet.</span>{' '}
                Add your deployed Web App URL in <code className="font-mono text-xs bg-amber-100 px-1.5 py-0.5 rounded">src/config.ts</code> or test it in Script Settings before fetching EHRMS data.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('setup')}
              className="px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-200/80 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Setup Guide
            </button>
          </div>
        )}

        {activeTab === 'setup' ? (
          <ScriptSetupView onUrlUpdated={() => setConfigVersion((v) => v + 1)} />
        ) : (
          <>
            {/* Page Heading & EHRMS Lookup Card */}
            <section className="bg-white border border-indigo-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="px-4 py-4 sm:px-6 bg-indigo-50/90 border-b border-indigo-100">
                <h1 className="text-lg sm:text-2xl font-bold text-indigo-950 tracking-tight text-balance">
                  EHRMS Employee Lookup &amp; Application Entry
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-indigo-900/80">
                  Enter employee EHRMS Code to auto-fetch Master details and view or submit Data sheet entries.
                </p>
              </div>

              <div className="p-4 sm:p-6 space-y-4">
                <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1">
                    <label htmlFor="ehrms-lookup-input" className="sr-only">
                      कर्मचारी का EHRMS कोड (EHRMS Code)
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-indigo-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="ehrms-lookup-input"
                        type="text"
                        value={ehrmsInput}
                        onChange={(e) => setEhrmsInput(e.target.value)}
                        onBlur={() => {
                          const cleaned = ehrmsInput.trim();
                          if (configuredUrl && cleaned && cleaned !== lastFetchedEhrms && !isLookingUp) {
                            void handleLookup();
                          }
                        }}
                        placeholder="Enter EHRMS Code (e.g. 475817)"
                        className="w-full min-h-[44px] pl-10 pr-4 py-2.5 text-sm font-mono tabular-nums bg-slate-50/60 border border-indigo-200 rounded-xl text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 focus:border-indigo-600"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isLookingUp}
                    className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded-xl transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    {isLookingUp ? 'Fetching...' : 'Fetch Employee'}
                  </button>
                </form>

                {lookupError && (
                  <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                    <span>{lookupError}</span>
                  </div>
                )}
              </div>
            </section>

            {/* Populated Employee Master Details (Once) & Application Entry Cards (All, New Above) */}
            {employee && (
              <section className="space-y-5">
                <EmployeeMasterCard
                  employee={employee}
                  savedCount={savedCount}
                  unsavedCount={unsavedCount}
                />

                {/* Action Bar above Application Entry Cards */}
                <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3.5 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
                  <div className="space-y-0.5">
                    <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                      Application Entry Details
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="tabular-nums">{cards.length} Total Entries</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-700 font-medium tabular-nums">{savedCount} Saved</span>
                      {unsavedCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium tabular-nums">{unsavedCount} New Above</span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddNewCard}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-950 hover:bg-indigo-900 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Card</span>
                  </button>
                </div>

                {/* Cards List - New Entries Displayed Above */}
                <div className="space-y-5">
                  {cards.map((card) => {
                    const normAppNo = card.applicationNo.replace(/\s+/g, '').toUpperCase();
                    return (
                      <ApplicationCard
                        key={card.localId}
                        card={card}
                        canRemoveUnsaved={cards.length > 1}
                        isDuplicate={Boolean(normAppNo && duplicateAppNos.has(normAppNo))}
                        onChange={handleCardFieldChange}
                        onResetAutoAppNo={handleResetAutoAppNo}
                        onSubmitOrUpdate={handleSubmitOrUpdate}
                        onRemoveUnsaved={handleRemoveUnsavedCard}
                      />
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <MasterReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSuccess={(message) =>
          setAlertModal({
            open: true,
            type: 'save',
            title: 'PDF Downloaded',
            message,
          })
        }
      />

      <AlertModal
        alert={alertModal}
        onClose={() => setAlertModal((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
