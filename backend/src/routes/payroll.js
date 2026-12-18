const express = require('express');
const { getDb } = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { calculateMonthlyPayslip } = require('../services/tdsEngine');

const router = express.Router();

router.use(authenticateToken, requireRole('admin'));

const MONTH_NAMES = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

router.get('/', (req, res) => {
  const db = getDb();
  const runs = db.prepare('SELECT * FROM payroll_runs ORDER BY year DESC, month DESC').all();
  res.json({ runs });
});

router.get('/:id', (req, res) => {
  const db = getDb();
  const run = db.prepare('SELECT * FROM payroll_runs WHERE id = ?').get(req.params.id);
  if (!run) {
    return res.status(404).json({ error: 'Payroll run not found' });
  }

  const payslips = db.prepare(`
    SELECT p.*, e.emp_code, e.name as employee_name, e.department, e.designation, e.pan
    FROM payslips p
    JOIN employees e ON e.id = p.employee_id
    WHERE p.payroll_run_id = ?
    ORDER BY e.emp_code ASC
  `).all(req.params.id);

  return res.json({ run, payslips });
});

router.post('/', (req, res) => {
  const { month, year } = req.body;
  const m = Number(month);
  const y = Number(year);

  if (!m || m < 1 || m > 12 || !y || y < 2020) {
    return res.status(400).json({ error: 'Valid month (1-12) and year are required' });
  }

  const db = getDb();
  const existing = db.prepare('SELECT id FROM payroll_runs WHERE month = ? AND year = ?').get(m, y);
  if (existing) {
    return res.status(409).json({ error: `Payroll run for ${MONTH_NAMES[m]} ${y} already exists` });
  }

  const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
  const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();
  const employees = db.prepare('SELECT * FROM employees WHERE is_active = 1').all();

  if (employees.length === 0) {
    return res.status(400).json({ error: 'No active employees found to run payroll' });
  }

  const label = `${MONTH_NAMES[m]} ${y}`;
  let totalGross = 0;
  let totalTds = 0;
  let totalNet = 0;

  const insertRun = db.prepare(`
    INSERT INTO payroll_runs (month, year, label, status)
    VALUES (?, ?, ?, 'draft')
  `);

  const insertPayslip = db.prepare(`
    INSERT INTO payslips (
      payroll_run_id, employee_id, month, year, regime_used,
      gross_monthly, basic_monthly, hra_monthly, other_allowances_monthly,
      tds_monthly, pf_monthly, net_monthly, annual_tax_projected, breakdown_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    const runRes = insertRun.run(m, y, label);
    const runId = runRes.lastInsertRowid;

    for (const emp of employees) {
      const rule = emp.regime === 'old' ? oldRule : newRule;
      const calc = calculateMonthlyPayslip(emp, rule);
      totalGross += calc.grossMonthly;
      totalTds += calc.tdsMonthly;
      totalNet += calc.netMonthly;

      insertPayslip.run(
        runId, emp.id, m, y, calc.regimeUsed,
        calc.grossMonthly, calc.basicMonthly, calc.hraMonthly, calc.otherAllowancesMonthly,
        calc.tdsMonthly, calc.pfMonthly, calc.netMonthly, calc.annualTaxProjected,
        JSON.stringify(calc.breakdown)
      );
    }

    db.prepare('UPDATE payroll_runs SET total_gross = ?, total_tds = ?, total_net = ? WHERE id = ?')
      .run(totalGross, totalTds, totalNet, runId);

    return runId;
  });

  const runId = tx();
  const run = db.prepare('SELECT * FROM payroll_runs WHERE id = ?').get(runId);
  return res.status(201).json({ run });
});

router.post('/:id/finalize', (req, res) => {
  const db = getDb();
  const run = db.prepare('SELECT * FROM payroll_runs WHERE id = ?').get(req.params.id);
  if (!run) {
    return res.status(404).json({ error: 'Payroll run not found' });
  }
  if (run.status === 'finalized') {
    return res.status(403).json({ error: 'Payroll run is already finalized and locked' });
  }

  db.prepare("UPDATE payroll_runs SET status = 'finalized', finalized_at = datetime('now') WHERE id = ?")
    .run(req.params.id);

  const updated = db.prepare('SELECT * FROM payroll_runs WHERE id = ?').get(req.params.id);
  return res.json({ run: updated });
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  const run = db.prepare('SELECT * FROM payroll_runs WHERE id = ?').get(req.params.id);
  if (!run) {
    return res.status(404).json({ error: 'Payroll run not found' });
  }
  if (run.status === 'finalized') {
    return res.status(403).json({ error: 'Cannot delete a finalized payroll run' });
  }

  db.prepare('DELETE FROM payroll_runs WHERE id = ?').run(req.params.id);
  return res.json({ message: 'Draft payroll run deleted' });
});

module.exports = router;
