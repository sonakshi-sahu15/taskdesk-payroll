import React, { useEffect, useState } from 'react';
import { Save, Calculator } from 'lucide-react';
import { apiFetch, formatINR } from '../utils/api';
import { useToast } from '../context/ToastContext';

export default function Declarations() {
  const [form, setForm] = useState({
    deduction_80c: 0,
    deduction_80d: 0,
    hra_exemption: 0,
    nps_80ccd1b: 0,
    regime: 'new',
  });
  const [comparison, setComparison] = useState(null);
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    apiFetch('/me/regime-comparison')
      .then((res) => {
        const e = res.employee;
        setForm({
          deduction_80c: e.deduction_80c || 0,
          deduction_80d: e.deduction_80d || 0,
          hra_exemption: e.hra_exemption || 0,
          nps_80ccd1b: e.nps_80ccd1b || 0,
          regime: e.regime || 'new',
        });
        setComparison(res.comparison);
      })
      .catch((err) => addToast(err.message, 'error'));
  }, [addToast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/me/declarations', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setComparison(res.comparison);
      addToast('Investment declarations saved & TDS recalculated', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Investment Declarations</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Declare Chapter VI-A & HRA exemptions for FY 2025-26 to recalculate Old Regime TDS
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Section 80C (Max ₹1,50,000)</label>
              <input
                type="number"
                min="0"
                value={form.deduction_80c}
                onChange={(e) => setForm({ ...form, deduction_80c: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Section 80D Medical (Max ₹50,000)</label>
              <input
                type="number"
                min="0"
                value={form.deduction_80d}
                onChange={(e) => setForm({ ...form, deduction_80d: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">HRA Exemption (₹)</label>
              <input
                type="number"
                min="0"
                value={form.hra_exemption}
                onChange={(e) => setForm({ ...form, hra_exemption: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">NPS 80CCD(1B) (Max ₹50,000)</label>
              <input
                type="number"
                min="0"
                value={form.nps_80ccd1b}
                onChange={(e) => setForm({ ...form, nps_80ccd1b: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-500 mb-1">Selected Tax Regime</label>
              <select
                value={form.regime}
                onChange={(e) => setForm({ ...form, regime: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="new">New Tax Regime (FY 2025-26)</option>
                <option value="old">Old Tax Regime (FY 2025-26)</option>
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold shadow-sm"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save & Recalculate TDS'}
            </button>
          </div>
        </form>

        {comparison && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Calculator className="w-5 h-5" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Recalculated TDS</h2>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <p className="text-xs text-slate-500">Old Regime Annual Tax</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {formatINR(comparison.old.totalAnnualTax)}
                </p>
                <p className="text-xs text-slate-500">Monthly TDS: {formatINR(comparison.old.monthlyTds)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                <p className="text-xs text-slate-500">New Regime Annual Tax</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white">
                  {formatINR(comparison.new.totalAnnualTax)}
                </p>
                <p className="text-xs text-slate-500">Monthly TDS: {formatINR(comparison.new.monthlyTds)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase">
                  Recommended: {comparison.recommended} Regime
                </p>
                <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                  Saves {formatINR(comparison.savings)} / year
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
