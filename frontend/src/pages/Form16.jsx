import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { apiFetch, formatINR } from '../utils/api';
import { useToast } from '../context/ToastContext';

export default function Form16() {
  const [data, setData] = useState(null);
  const { addToast } = useToast();

  useEffect(() => {
    apiFetch('/me/form16')
      .then(setData)
      .catch((err) => addToast(err.message, 'error'));
  }, [addToast]);

  if (!data) {
    return <div className="py-12 text-center text-slate-500">Loading Form 16...</div>;
  }

  const { financialYear, assessmentYear, employer, employee, taxComputation, ytd } = data;

  return (
    <div className="space-y-6">
      <div className="no-print flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Form 16 — {financialYear}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Annual TDS Certificate & Tax Computation ({assessmentYear})
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
        >
          <Printer className="w-4 h-4" />
          Print Form 16
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm space-y-6">
        <div className="text-center border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">FORM NO. 16</h2>
          <p className="text-xs text-slate-500">
            Certificate under section 203 of the Income-tax Act, 1961 for tax deducted at source on salary
          </p>
        </div>

        {/* Part A */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl">
          <div>
            <p className="text-slate-500 uppercase font-semibold">Employer</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1">{employer.name}</p>
            <p className="text-slate-500 mt-0.5">TAN: {employer.tan} • PAN: {employer.pan}</p>
          </div>
          <div>
            <p className="text-slate-500 uppercase font-semibold">Employee</p>
            <p className="font-bold text-slate-900 dark:text-white mt-1">
              {employee.name} ({employee.emp_code})
            </p>
            <p className="text-slate-500 mt-0.5">
              PAN: {employee.pan} • {financialYear} ({assessmentYear})
            </p>
          </div>
        </div>

        {/* Part B */}
        <div className="space-y-3 text-sm">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Part B — Details of Salary Paid & Tax Computation ({taxComputation.regime.toUpperCase()} Regime)
          </h3>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="flex justify-between px-4 py-2.5">
              <span>1. Gross Annual Salary (CTC)</span>
              <span className="font-semibold">{formatINR(taxComputation.grossAnnual)}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span>2. Standard Deduction u/s 16(ia)</span>
              <span className="text-emerald-600 dark:text-emerald-400">-{formatINR(taxComputation.standardDeduction)}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span>3. Chapter VI-A & HRA Exemptions</span>
              <span className="text-emerald-600 dark:text-emerald-400">-{formatINR(taxComputation.chapter6ADeductions)}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 font-semibold">
              <span>4. Total Taxable Income</span>
              <span>{formatINR(taxComputation.taxableIncome)}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span>5. Tax on Total Income (Slab Tax)</span>
              <span>{formatINR(taxComputation.baseTax)}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span>6. Rebate u/s 87A</span>
              <span className="text-emerald-600 dark:text-emerald-400">-{formatINR(taxComputation.rebate87A)}</span>
            </div>
            <div className="flex justify-between px-4 py-2.5">
              <span>7. Health & Education Cess (4%)</span>
              <span>{formatINR(taxComputation.cess)}</span>
            </div>
            <div className="flex justify-between px-4 py-3 bg-indigo-50 dark:bg-indigo-950/40 font-bold text-indigo-700 dark:text-indigo-300">
              <span>8. Total Annual Tax Liability</span>
              <span>{formatINR(taxComputation.totalAnnualTax)}</span>
            </div>
          </div>
        </div>

        {/* YTD Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-sm">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500">Payslips Processed</p>
            <p className="text-lg font-bold">{ytd.payslipCount}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500">YTD Gross Paid</p>
            <p className="text-lg font-bold">{formatINR(ytd.ytdGross)}</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50">
            <p className="text-xs text-slate-500">YTD TDS Deducted</p>
            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{formatINR(ytd.ytdTds)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
