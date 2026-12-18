import React, { useEffect, useState } from 'react';
import { Printer, FileText, Lock } from 'lucide-react';
import { apiFetch, formatINR } from '../utils/api';
import { useToast } from '../context/ToastContext';

export default function MyPayslips() {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const { addToast } = useToast();

  useEffect(() => {
    apiFetch('/me/payslips')
      .then((res) => {
        setData(res);
        if (res.payslips?.length > 0) {
          setSelected(res.payslips[0]);
        }
      })
      .catch((err) => addToast(err.message, 'error'));
  }, [addToast]);

  if (!data) {
    return <div className="py-12 text-center text-slate-500">Loading payslips...</div>;
  }

  const { employee, payslips } = data;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Payslips</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {employee?.name} ({employee?.emp_code}) • PAN: {employee?.pan}
          </p>
        </div>
        {selected && (
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
          >
            <Printer className="w-4 h-4" />
            Print Payslip
          </button>
        )}
      </div>

      {payslips.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center text-slate-500">
          No payslips generated yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Payslip Selector */}
          <div className="no-print space-y-2">
            {payslips.map((p) => (
              <button
                key={p.id}
                onClick={() => setSelected(p)}
                className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between ${
                  selected?.id === p.id
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-700'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">{p.run_label}</p>
                    <p className="text-xs text-slate-500 capitalize">{p.regime_used} Regime</p>
                  </div>
                </div>
                <span className="font-bold text-sm">{formatINR(p.net_monthly)}</span>
              </button>
            ))}
          </div>

          {/* Printable Payslip */}
          {selected && (
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-6 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">TaxDesk Technologies Pvt. Ltd.</h2>
                  <p className="text-xs text-slate-500 mt-1">Payslip for {selected.run_label}</p>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                    <Lock className="w-3 h-3" />
                    {selected.run_status === 'finalized' ? 'Finalized' : 'Draft'}
                  </span>
                  <p className="text-xs text-slate-500 mt-1 uppercase">{selected.regime_used} Regime</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6 text-xs bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl">
                <div>
                  <p className="text-slate-500">Employee Name</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{employee.name}</p>
                </div>
                <div>
                  <p className="text-slate-500">Employee Code</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{employee.emp_code}</p>
                </div>
                <div>
                  <p className="text-slate-500">Department</p>
                  <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{employee.department}</p>
                </div>
                <div>
                  <p className="text-slate-500">PAN</p>
                  <p className="font-mono font-semibold text-slate-900 dark:text-white mt-0.5">{employee.pan}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm mb-6">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Earnings</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Basic Salary</span>
                      <span className="font-medium">{formatINR(selected.basic_monthly)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">HRA</span>
                      <span className="font-medium">{formatINR(selected.hra_monthly)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Other Allowances</span>
                      <span className="font-medium">{formatINR(selected.other_allowances_monthly)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold">
                      <span>Gross Earnings</span>
                      <span>{formatINR(selected.gross_monthly)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Deductions</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Provident Fund (EPF)</span>
                      <span className="font-medium">{formatINR(selected.pf_monthly)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600 dark:text-slate-400">Income Tax (TDS)</span>
                      <span className="font-medium text-amber-600 dark:text-amber-400">{formatINR(selected.tds_monthly)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold">
                      <span>Total Deductions</span>
                      <span>{formatINR(selected.pf_monthly + selected.tds_monthly)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    Net Take-Home Pay
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Projected Annual Tax: {formatINR(selected.annual_tax_projected)}
                  </p>
                </div>
                <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                  {formatINR(selected.net_monthly)}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
