const bcrypt = require('bcryptjs');
const { getDb } = require('./database');
const { calculateMonthlyPayslip } = require('../services/tdsEngine');

function seedDatabase() {
  const db = getDb();

  // 1. Seed FY 2025-26 tax rules
  const insertRule = db.prepare(`
    INSERT OR IGNORE INTO tax_rules (financial_year, regime, standard_deduction, rebate_limit, rebate_max, cess_rate, slabs_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertRule.run(
    'FY 2025-26',
    'new',
    75000,
    1200000,
    60000,
    0.04,
    JSON.stringify([
      { min: 0, max: 400000, rate: 0 },
      { min: 400000, max: 800000, rate: 0.05 },
      { min: 800000, max: 1200000, rate: 0.10 },
      { min: 1200000, max: 1600000, rate: 0.15 },
      { min: 1600000, max: 2000000, rate: 0.20 },
      { min: 2000000, max: 2400000, rate: 0.25 },
      { min: 2400000, max: null, rate: 0.30 },
    ])
  );

  insertRule.run(
    'FY 2025-26',
    'old',
    50000,
    500000,
    12500,
    0.04,
    JSON.stringify([
      { min: 0, max: 250000, rate: 0 },
      { min: 250000, max: 500000, rate: 0.05 },
      { min: 500000, max: 1000000, rate: 0.20 },
      { min: 1000000, max: null, rate: 0.30 },
    ])
  );

  // 2. Seed Admin User
  const adminExists = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@taxdesk.com');
  if (!adminExists) {
    const adminHash = bcrypt.hashSync('Admin@123', 10);
    db.prepare('INSERT INTO users (email, password_hash, role, employee_id) VALUES (?, ?, ?, NULL)')
      .run('admin@taxdesk.com', adminHash, 'admin');
  }

  // 3. Seed 3 Demo Employees
  const demoEmployees = [
    {
      emp_code: 'EMP001',
      name: 'Aarav Sharma',
      email: 'aarav@taxdesk.com',
      department: 'Engineering',
      designation: 'Staff Engineer',
      pan: 'ABCDE1234F',
      annual_ctc: 2400000,
      basic_annual: 1200000,
      hra_annual: 480000,
      other_allowances_annual: 720000,
      deduction_80c: 150000,
      deduction_80d: 25000,
      hra_exemption: 180000,
      nps_80ccd1b: 50000,
      regime: 'new',
    },
    {
      emp_code: 'EMP002',
      name: 'Priya Nair',
      email: 'priya@taxdesk.com',
      department: 'Product',
      designation: 'Product Manager',
      pan: 'FGHIJ5678K',
      annual_ctc: 1800000,
      basic_annual: 900000,
      hra_annual: 360000,
      other_allowances_annual: 540000,
      deduction_80c: 150000,
      deduction_80d: 50000,
      hra_exemption: 240000,
      nps_80ccd1b: 50000,
      regime: 'old',
    },
    {
      emp_code: 'EMP003',
      name: 'Rohan Verma',
      email: 'rohan@taxdesk.com',
      department: 'Design',
      designation: 'Senior UI/UX Designer',
      pan: 'KLMNO9012P',
      annual_ctc: 1150000,
      basic_annual: 575000,
      hra_annual: 230000,
      other_allowances_annual: 345000,
      deduction_80c: 100000,
      deduction_80d: 15000,
      hra_exemption: 90000,
      nps_80ccd1b: 0,
      regime: 'new',
    },
  ];

  const insertEmp = db.prepare(`
    INSERT OR IGNORE INTO employees (
      emp_code, name, email, department, designation, pan,
      annual_ctc, basic_annual, hra_annual, other_allowances_annual,
      deduction_80c, deduction_80d, hra_exemption, nps_80ccd1b, regime
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const empHash = bcrypt.hashSync('Employee@123', 10);
  const insertEmpUser = db.prepare(`
    INSERT OR IGNORE INTO users (email, password_hash, role, employee_id)
    VALUES (?, ?, 'employee', ?)
  `);

  for (const emp of demoEmployees) {
    insertEmp.run(
      emp.emp_code, emp.name, emp.email, emp.department, emp.designation, emp.pan,
      emp.annual_ctc, emp.basic_annual, emp.hra_annual, emp.other_allowances_annual,
      emp.deduction_80c, emp.deduction_80d, emp.hra_exemption, emp.nps_80ccd1b, emp.regime
    );
    const row = db.prepare('SELECT id FROM employees WHERE email = ?').get(emp.email);
    if (row) {
      insertEmpUser.run(emp.email, empHash, row.id);
    }
  }

  // 4. Seed 1 finalized payroll run (February 2026) if no runs exist
  const runCount = db.prepare('SELECT COUNT(*) as cnt FROM payroll_runs').get().cnt;
  if (runCount === 0) {
    const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
    const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();
    const employees = db.prepare('SELECT * FROM employees WHERE is_active = 1').all();

    let totalGross = 0;
    let totalTds = 0;
    let totalNet = 0;

    const runResult = db.prepare(`
      INSERT INTO payroll_runs (month, year, label, status, finalized_at)
      VALUES (2, 2026, 'February 2026', 'finalized', datetime('now'))
    `).run();

    const runId = runResult.lastInsertRowid;

    const insertPayslip = db.prepare(`
      INSERT INTO payslips (
        payroll_run_id, employee_id, month, year, regime_used,
        gross_monthly, basic_monthly, hra_monthly, other_allowances_monthly,
        tds_monthly, pf_monthly, net_monthly, annual_tax_projected, breakdown_json
      ) VALUES (?, ?, 2, 2026, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const emp of employees) {
      const rule = emp.regime === 'old' ? oldRule : newRule;
      const calc = calculateMonthlyPayslip(emp, rule);
      totalGross += calc.grossMonthly;
      totalTds += calc.tdsMonthly;
      totalNet += calc.netMonthly;

      insertPayslip.run(
        runId, emp.id, calc.regimeUsed,
        calc.grossMonthly, calc.basicMonthly, calc.hraMonthly, calc.otherAllowancesMonthly,
        calc.tdsMonthly, calc.pfMonthly, calc.netMonthly, calc.annualTaxProjected,
        JSON.stringify(calc.breakdown)
      );
    }

    db.prepare('UPDATE payroll_runs SET total_gross = ?, total_tds = ?, total_net = ? WHERE id = ?')
      .run(totalGross, totalTds, totalNet, runId);
  }
}

if (require.main === module) {
  seedDatabase();
  console.log('TaxDesk database seeded successfully.');
}

module.exports = { seedDatabase };
