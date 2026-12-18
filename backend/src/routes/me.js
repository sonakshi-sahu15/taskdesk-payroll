const express = require('express');
const { getDb } = require('../db/database');
const { authenticateToken } = require('../middleware/auth');
const { compareRegimes } = require('../services/tdsEngine');

const router = express.Router();

router.use(authenticateToken);

router.get('/payslips', (req, res) => {
  const employeeId = req.user.employeeId;
  if (!employeeId) {
    return res.status(404).json({ error: 'No employee profile linked to this account' });
  }

  const db = getDb();
  const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  const payslips = db.prepare(`
    SELECT p.*, pr.label as run_label, pr.status as run_status, pr.finalized_at
    FROM payslips p
    JOIN payroll_runs pr ON pr.id = p.payroll_run_id
    WHERE p.employee_id = ?
    ORDER BY p.year DESC, p.month DESC
  `).all(employeeId);

  return res.json({ employee, payslips });
});

router.get('/regime-comparison', (req, res) => {
  const employeeId = req.user.employeeId;
  if (!employeeId) {
    return res.status(404).json({ error: 'No employee profile linked to this account' });
  }

  const db = getDb();
  const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
  const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();

  const comparison = compareRegimes(employee, oldRule, newRule);
  return res.json({ employee, comparison });
});

router.put('/declarations', (req, res) => {
  const employeeId = req.user.employeeId;
  if (!employeeId) {
    return res.status(404).json({ error: 'No employee profile linked to this account' });
  }

  const {
    deduction_80c = 0,
    deduction_80d = 0,
    hra_exemption = 0,
    nps_80ccd1b = 0,
    regime,
  } = req.body;

  const db = getDb();
  const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  if (!existing) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  const nextRegime = regime === 'old' || regime === 'new' ? regime : existing.regime;

  db.prepare(`
    UPDATE employees
    SET deduction_80c = ?, deduction_80d = ?, hra_exemption = ?, nps_80ccd1b = ?, regime = ?
    WHERE id = ?
  `).run(
    Math.max(0, Number(deduction_80c) || 0),
    Math.max(0, Number(deduction_80d) || 0),
    Math.max(0, Number(hra_exemption) || 0),
    Math.max(0, Number(nps_80ccd1b) || 0),
    nextRegime,
    employeeId
  );

  const updated = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
  const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();
  const comparison = compareRegimes(updated, oldRule, newRule);

  return res.json({ employee: updated, comparison });
});

router.get('/form16', (req, res) => {
  const employeeId = req.user.employeeId;
  if (!employeeId) {
    return res.status(404).json({ error: 'No employee profile linked to this account' });
  }

  const db = getDb();
  const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(employeeId);
  const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
  const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();

  const comparison = compareRegimes(employee, oldRule, newRule);
  const activeTax = employee.regime === 'old' ? comparison.old : comparison.new;

  const payslips = db.prepare(`
    SELECT p.month, p.year, p.gross_monthly, p.tds_monthly, p.pf_monthly, p.net_monthly, pr.label
    FROM payslips p
    JOIN payroll_runs pr ON pr.id = p.payroll_run_id
    WHERE p.employee_id = ?
    ORDER BY p.year ASC, p.month ASC
  `).all(employeeId);

  const ytdTds = payslips.reduce((sum, p) => sum + Number(p.tds_monthly || 0), 0);
  const ytdGross = payslips.reduce((sum, p) => sum + Number(p.gross_monthly || 0), 0);

  return res.json({
    financialYear: 'FY 2025-26',
    assessmentYear: 'AY 2026-27',
    employer: {
      name: 'TaxDesk Technologies Pvt. Ltd.',
      tan: 'BLRT12345E',
      pan: 'AABCT1234F',
    },
    employee,
    taxComputation: activeTax,
    ytd: { ytdGross, ytdTds, payslipCount: payslips.length },
    payslips,
  });
});

module.exports = router;
