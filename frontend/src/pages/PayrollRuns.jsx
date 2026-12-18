import React, { useEffect, useState } from 'react';
import { Lock, Play, CheckCircle, Eye, Trash2, Download } from 'lucide-react';
import { apiFetch, formatINR } from '../utils/api';
import { useToast } from '../context/ToastContext';

export default function PayrollRuns() {
  const [runs, setRuns] = useState([]);
  const [month, setMonth] = useState(3);
  const [year, setYear] = useState(2026);
  const [selectedRun, setSelectedRun] = useState(null);
  const { addToast } = useToast();

  const loadRuns = () => {
    apiFetch('/payroll')
      .then((d) => setRuns(d.runs))
      .catch((err) => addToast(err.message, 'error'));
  };

  useEffect(() => {
    loadRuns();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/payroll', {
        method: 'POST',
        body: JSON.stringify({ month, year }),
      });
      addToast('Draft payroll run created', 'success');
      loadRuns();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleFinalize = async (id, label) => {
    if (!window.confirm(`Finalize payroll for ${label}? Once finalized, it will be locked and cannot be edited or deleted.`)) {
      return;
    }
    try {
      await apiFetch(`/payroll/${id}/finalize`, { method: 'POST' });
      addToast(`${label} finalized and locked`, 'success');
      loadRuns();
      if (selectedRun?.run?.id === id) {
        viewRun(id);
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this draft payroll run?')) return;
    try {
      await apiFetch(`/payroll/${id}`, { method: 'DELETE' });
      addToast('Draft payroll run deleted', 'info');
      if (selectedRun?.run?.id === id) setSelectedRun(null);
      loadRuns();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const viewRun = async (id) => {
    try {
      const data = await apiFetch(`/payroll/${id}`);
      setSelectedRun(data);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const exportCsv = () => {
    if (!selectedRun?.payslips?.length) return;
    const headers = ['Emp Code', 'Name', 'Department', 'PAN', 'Regime', 'Gross', 'PF', 'TDS', 'Net Pay'];
    const rows = selectedRun.payslips.map((p) => [
      p.emp_code,
      `"${p.employee_name}"`,
      `"${p.department}"`,
      p.pan,
      p.regime_used,
      p.gross_monthly,
      p.pf_monthly,
      p.tds_monthly,
      p.net_monthly,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taxdesk-payroll-${selectedRun.run.year}-${selectedRun.run.month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Payroll Runs</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Generate monthly payslips and lock finalized runs</p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
          >
            {[
              'January', 'February', 'March', 'April', 'May', 'June',
              'July', 'August', 'September', 'October', 'November', 'December',
            ].map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
          >
            <Play className="w-4 h-4" />
            Run Payroll
          </button>
        </form>
      </div>

      {/* Runs Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs uppercase text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Period</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4">Gross</th>
              <th className="py-3.5 px-4">TDS</th>
              <th className="py-3.5 px-4">Net Pay</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {runs.map((run) => (
              <tr key={run.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">{run.label}</td>
                <td className="py-3.5 px-4">
                  {run.status === 'finalized' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                      Draft
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4">{formatINR(run.total_gross)}</td>
                <td className="py-3.5 px-4 text-amber-600 dark:text-amber-400">{formatINR(run.total_tds)}</td>
                <td className="py-3.5 px-4 font-bold">{formatINR(run.total_net)}</td>
                <td className="py-3.5 px-4 text-right space-x-2">
                  <button
                    onClick={() => viewRun(run.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Payslips
                  </button>
                  {run.status === 'draft' && (
                    <>
                      <button
                        onClick={() => handleFinalize(run.id, run.label)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Finalize
                      </button>
                      <button
                        onClick={() => handleDelete(run.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        title="Delete Draft"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Selected Run Payslips */}
      {selectedRun && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Payslips — {selectedRun.run.label}
              </h2>
              {selectedRun.run.finalized_at && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  Finalized & locked on {new Date(selectedRun.run.finalized_at).toLocaleString('en-IN')}
                </p>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">{selectedRun.payslips.length} employees</span>
              <button
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Employee</th>
                  <th className="py-2.5 px-4">Regime</th>
                  <th className="py-2.5 px-4">Gross</th>
                  <th className="py-2.5 px-4">PF</th>
                  <th className="py-2.5 px-4">TDS</th>
                  <th className="py-2.5 pl-4 text-right">Net Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {selectedRun.payslips.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{p.employee_name}</p>
                      <p className="text-xs text-slate-500">{p.emp_code} • {p.department}</p>
                    </td>
                    <td className="py-3 px-4 capitalize">{p.regime_used}</td>
                    <td className="py-3 px-4">{formatINR(p.gross_monthly)}</td>
                    <td className="py-3 px-4">{formatINR(p.pf_monthly)}</td>
                    <td className="py-3 px-4 text-amber-600 dark:text-amber-400">{formatINR(p.tds_monthly)}</td>
                    <td className="py-3 pl-4 text-right font-bold">{formatINR(p.net_monthly)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
