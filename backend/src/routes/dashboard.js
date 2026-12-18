const express = require('express');
const { getDb } = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { calculateTaxForRegime } = require('../services/tdsEngine');

const router = express.Router();

router.use(authenticateToken, requireRole('admin'));

router.get('/', (req, res) => {
  const db = getDb();
  const employees = db.prepare('SELECT * FROM employees WHERE is_active = 1').all();
  const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
  const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();

  let totalAnnualCtc = 0;
  let totalMonthlyTds = 0;
  const regimeDistribution = { new: 0, old: 0 };
  const deptMap = {};

  for (const emp of employees) {
    totalAnnualCtc += Number(emp.annual_ctc);
    regimeDistribution[emp.regime] = (regimeDistribution[emp.regime] || 0) + 1;

    const rule = emp.regime === 'old' ? oldRule : newRule;
    const tax = calculateTaxForRegime(emp, rule);
    totalMonthlyTds += tax.monthlyTds;

    if (!deptMap[emp.department]) {
      deptMap[emp.department] = { department: emp.department, count: 0, totalCtc: 0, monthlyTds: 0 };
    }
    deptMap[emp.department].count += 1;
    deptMap[emp.department].totalCtc += Number(emp.annual_ctc);
    deptMap[emp.department].monthlyTds += tax.monthlyTds;
  }

  const recentRuns = db.prepare('SELECT * FROM payroll_runs ORDER BY year DESC, month DESC LIMIT 6').all();
  const finalizedRunsCount = db.prepare("SELECT COUNT(*) as cnt FROM payroll_runs WHERE status = 'finalized'").get().cnt;

  res.json({
    stats: {
      totalEmployees: employees.length,
      totalAnnualCtc,
      totalMonthlyGross: Math.round(totalAnnualCtc / 12),
      totalMonthlyTds,
      finalizedRunsCount,
    },
    regimeDistribution: [
      { name: 'New Regime', value: regimeDistribution.new },
      { name: 'Old Regime', value: regimeDistribution.old },
    ],
    departmentBreakdown: Object.values(deptMap),
    recentRuns: recentRuns.reverse(),
  });
});

module.exports = router;
