import React from 'react';
import { Lock } from 'lucide-react';
import { EmployeeMaster } from '../types';

interface EmployeeMasterCardProps {
  employee: EmployeeMaster;
  savedCount: number;
  unsavedCount: number;
}

export const EmployeeMasterCard: React.FC<EmployeeMasterCardProps> = ({
  employee,
  savedCount,
  unsavedCount,
}) => {
  return (
    <section className="bg-sky-50/75 border border-sky-200 rounded-2xl overflow-hidden shadow-xs">
      <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-sky-200/80 flex flex-wrap items-center justify-between gap-2 bg-sky-100/80">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <h2 className="font-semibold text-sky-950">
            Employee Master Details (Readonly)
          </h2>
          <span aria-hidden="true" className="text-sky-400">·</span>
          <span className="font-medium text-sky-900">{employee.employeeName}</span>
        </div>

        <div className="flex items-center gap-2 text-xs text-sky-900">
          <span className="font-mono tabular-nums font-medium">{savedCount} Saved</span>
          {unsavedCount > 0 && (
            <>
              <span aria-hidden="true" className="text-sky-400">·</span>
              <span className="text-amber-800 font-semibold tabular-nums">{unsavedCount} New</span>
            </>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-6 grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-sky-950 mb-1.5">
            <Lock className="w-3 h-3 text-sky-600 shrink-0" />
            <span>कर्मचारी का EHRMS कोड <span className="text-red-600">*</span></span>
          </label>
          <input
            type="text"
            readOnly
            value={employee.ehrmsCode}
            aria-readonly="true"
            className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums text-slate-800 bg-white/90 border border-sky-200 rounded-xl focus:outline-none cursor-not-allowed"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-sky-950 mb-1.5">
            <Lock className="w-3 h-3 text-sky-600 shrink-0" />
            <span>मोबाईल नं० <span className="text-red-600">*</span></span>
          </label>
          <input
            type="text"
            readOnly
            value={employee.mobile}
            aria-readonly="true"
            className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums text-slate-800 bg-white/90 border border-sky-200 rounded-xl focus:outline-none cursor-not-allowed"
          />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label className="flex items-center gap-1.5 text-xs font-medium text-sky-950 mb-1.5">
            <Lock className="w-3 h-3 text-sky-600 shrink-0" />
            <span>EMPLOYEE NAME <span className="text-red-600">*</span></span>
          </label>
          <input
            type="text"
            readOnly
            value={employee.employeeName}
            aria-readonly="true"
            className="w-full min-h-[44px] px-3 py-2 text-sm font-medium text-slate-800 bg-white/90 border border-sky-200 rounded-xl focus:outline-none cursor-not-allowed"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-sky-950 mb-1.5">
            <Lock className="w-3 h-3 text-sky-600 shrink-0" />
            <span>पदनाम <span className="text-red-600">*</span></span>
          </label>
          <input
            type="text"
            readOnly
            value={employee.designation}
            aria-readonly="true"
            className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-800 bg-white/90 border border-sky-200 rounded-xl focus:outline-none cursor-not-allowed"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-sky-950 mb-1.5">
            <Lock className="w-3 h-3 text-sky-600 shrink-0" />
            <span>न्याय पंचायत <span className="text-red-600">*</span></span>
          </label>
          <input
            type="text"
            readOnly
            value={employee.nyayPanchayat}
            aria-readonly="true"
            className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-800 bg-white/90 border border-sky-200 rounded-xl focus:outline-none cursor-not-allowed"
          />
        </div>

        <div className="col-span-2 lg:col-span-1">
          <label className="flex items-center gap-1.5 text-xs font-medium text-sky-950 mb-1.5">
            <Lock className="w-3 h-3 text-sky-600 shrink-0" />
            <span>कार्यरत स्थल का नाम <span className="text-red-600">*</span></span>
          </label>
          <input
            type="text"
            readOnly
            value={employee.workPlace}
            aria-readonly="true"
            className="w-full min-h-[44px] px-3 py-2 text-sm text-slate-800 bg-white/90 border border-sky-200 rounded-xl focus:outline-none cursor-not-allowed"
          />
        </div>
      </div>
    </section>
  );
};
