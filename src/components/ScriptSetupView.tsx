import React, { useState } from 'react';
import { Copy, Check, Link2, CheckCircle2, AlertCircle } from 'lucide-react';
import codeJsSource from '../../code.js?raw';
import {
  getConfiguredScriptUrl,
  isManualConfigSet,
  isValidScriptUrl,
  saveOverrideScriptUrl,
  testScriptConnection,
} from '../services/sheetsApi';

interface ScriptSetupViewProps {
  onUrlUpdated: () => void;
}

export const ScriptSetupView: React.FC<ScriptSetupViewProps> = ({ onUrlUpdated }) => {
  const [urlInput, setUrlInput] = useState<string>(getConfiguredScriptUrl());
  const [copied, setCopied] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  const manualSet = isManualConfigSet();

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeJsSource);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setTestResult({ ok: false, text: 'Could not copy automatically. Please copy from /code.js directly.' });
    }
  };

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!isValidScriptUrl(cleaned)) {
      setTestResult({
        ok: false,
        text: 'Please enter a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).',
      });
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const res = await testScriptConnection(cleaned);
      if (res.success) {
        if (!manualSet) {
          saveOverrideScriptUrl(cleaned);
          onUrlUpdated();
        }
        setTestResult({
          ok: true,
          text: res.message || 'Connected successfully to Google Sheets.',
        });
      } else {
        setTestResult({
          ok: false,
          text: res.error || 'Connection test failed.',
        });
      }
    } catch (err) {
      setTestResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to reach Google Apps Script URL.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleClearOverride = () => {
    saveOverrideScriptUrl('');
    setUrlInput(getConfiguredScriptUrl());
    setTestResult(null);
    onUrlUpdated();
  };

  return (
    <div className="space-y-6">
      {/* Connection Configuration Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Google Apps Script Deployment URL
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Paste your deployed Web App URL manually in <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">src/config.ts</code> (<code className="font-mono text-xs">APPS_SCRIPT_URL</code>), or test and save it below for this browser.
          </p>
        </div>

        <form onSubmit={handleSaveAndTest} className="space-y-4">
          <div>
            <label htmlFor="script-url-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Web App Deploy URL
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="script-url-input"
                  type="url"
                  value={urlInput}
                  readOnly={manualSet}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className={`w-full pl-10 pr-3.5 py-2.5 text-sm font-mono rounded-lg border focus:outline-none focus:ring-2 ${
                    manualSet
                      ? 'bg-slate-100 border-slate-200 text-slate-700 cursor-not-allowed'
                      : 'bg-white border-slate-300 text-slate-900 focus:ring-blue-100 focus:border-blue-600'
                  }`}
                />
              </div>
              <button
                type="submit"
                disabled={testing}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {testing ? 'Testing...' : manualSet ? 'Test Connection' : 'Save & Test'}
              </button>
              {!manualSet && urlInput && (
                <button
                  type="button"
                  onClick={handleClearOverride}
                  className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
            {manualSet && (
              <p className="mt-1.5 text-xs text-emerald-700">
                Using manual URL configured in src/config.ts.
              </p>
            )}
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
                testResult.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span>{testResult.text}</span>
            </div>
          )}
        </form>
      </section>

      {/* Deployment Steps + code.js viewer */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Google Apps Script Source (code.js)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deploy as Web App · Execute as: Me · Who has access: Anyone
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied code.js' : 'Copy code.js'}</span>
          </button>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-4 text-xs text-slate-700">
          <div>
            <span className="font-semibold text-slate-900 block mb-1">1. Open Spreadsheet</span>
            Ensure tabs are named <code className="font-mono bg-white px-1 border border-slate-200 rounded">Master</code> and <code className="font-mono bg-white px-1 border border-slate-200 rounded">Data</code>.
          </div>
          <div>
            <span className="font-semibold text-slate-900 block mb-1">2. Paste code.js</span>
            Open Extensions → Apps Script and paste the code below into <code className="font-mono bg-white px-1 border border-slate-200 rounded">Code.gs</code>.
          </div>
          <div>
            <span className="font-semibold text-slate-900 block mb-1">3. Deploy Web App</span>
            Click Deploy → New deployment → Web app. Access: <strong>Anyone</strong>.
          </div>
          <div>
            <span className="font-semibold text-slate-900 block mb-1">4. Configure URL</span>
            Paste the Web App URL into <code className="font-mono bg-white px-1 border border-slate-200 rounded">src/config.ts</code>.
          </div>
        </div>

        <pre className="p-6 text-xs font-mono text-slate-800 bg-slate-50/50 overflow-x-auto max-h-[460px] leading-relaxed">
          <code>{codeJsSource}</code>
        </pre>
      </section>
    </div>
  );
};
