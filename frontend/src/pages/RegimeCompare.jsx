import React, { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatINR } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function RegimeCompare() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [employees, setEmployees] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [data, setData] = useState(null);

  useEffect(() => {
    if (user?.role === 'admin') {
      apiFetch('/employees')
        .then((d) => {
          setEmployees(d.employees);
          if (d.employees.length > 0) {
            setSelectedId(String(d.employees[0].id));
          }
        })
        .catch((err) => addToast(err.message, 'error'));
    } else {
      apiFetch('/me/regime-comparison')
        .then(setData)
        .catch((err) => addToast(err.message, 'error'));
    }
  }, [user, addToast]);

  useEffect(() => {
    if (user?.role === 'admin' && selectedId) {
      apiFetch(`/employees/${selectedId}/regime-comparison`)
        .then(setData)
        .catch((err) => addToast(err.message, 'error'));
    }
  }, [selectedId, user, addToast]);

  const renderCard = (title, regimeData, isRecommended, savings) => (
    <div
      className={`rounded-2xl border p-6 shadow-sm transition-all ${
        isRecommended
          ? 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-700 ring-2 ring-indigo-500/20'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">FY 2025-26</p>
        </div>
        {isRecommended && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-sm">
            <Sparkles className="w-3.5 h-3.5" />
            Save {formatINR(savings)}
          </span>
        )}
      </div>

      <div className="space-y-3 text-sm">
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Gross Annual CTC</span>
          <span className="font-semibold">{formatINR(regimeData.grossAnnual)}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Standard Deduction</span>
          <span className="text-emerald-600 dark:text-emerald-400">-{formatINR(regimeData.standardDeduction)}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Chapter VI-A & HRA</span>
          <span className="text-emerald-600 dark:text-emerald-400">-{formatINR(regimeData.chapter6ADeductions)}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="font-medium text-slate-700 dark:text-slate-300">Taxable Income</span>
          <span className="font-bold">{formatINR(regimeData.taxableIncome)}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Slab Tax</span>
          <span>{formatINR(regimeData.baseTax)}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">Section 87A Rebate</span>
          <span className="text-emerald-600 dark:text-emerald-400">-{formatINR(regimeData.rebate87A)}</span>
        </div>
        <div className="flex justify-between py-1.5 border-b border-slate-200/70 dark:border-slate-800">
          <span className="text-slate-500 dark:text-slate-400">4% Health & Edu Cess</span>
          <span>{formatINR(regimeData.cess)}</span>
        </div>
        <div className="flex justify-between pt-2 text-base font-bold text-slate-900 dark:text-white">
          <span>Total Annual Tax</span>
          <span className="text-indigo-600 dark:text-indigo-400">{formatINR(regimeData.totalAnnualTax)}</span>
        </div>
        <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Monthly TDS ({regimeData.effectiveTaxRate}% eff.)</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">{formatINR(regimeData.monthlyTds)}/mo</span>
        </div>
      </div>

      {isRecommended && (
        <div className="mt-4 pt-3 border-t border-indigo-200 dark:border-indigo-800/60 flex items-center gap-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          Recommended regime for maximum take-home pay
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Old vs New Regime Comparison</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Side-by-side FY 2025-26 tax liability analysis</p>
        </div>

        {user?.role === 'admin' && employees.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.emp_code} — {emp.name} ({formatINR(emp.annual_ctc)})
              </option>
            ))}
          </select>
        )}
      </div>

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {renderCard(
            'New Tax Regime',
            data.comparison.new,
            data.comparison.recommended === 'new',
            data.comparison.savings
          )}
          {renderCard(
            'Old Tax Regime',
            data.comparison.old,
            data.comparison.recommended === 'old',
            data.comparison.savings
          )}
        </div>
      )}
    </div>
  );
}
