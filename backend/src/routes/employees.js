const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../db/database');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { compareRegimes } = require('../services/tdsEngine');

const router = express.Router();
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

router.use(authenticateToken, requireRole('admin'));

router.get('/', (req, res) => {
  const db = getDb();
  const employees = db.prepare('SELECT * FROM employees ORDER BY id DESC').all();
  res.json({ employees });
});

router.post('/', (req, res) => {
  const {
    emp_code, name, email, department, designation, pan,
    annual_ctc, basic_annual, hra_annual = 0, other_allowances_annual = 0,
    deduction_80c = 0, deduction_80d = 0, hra_exemption = 0, nps_80ccd1b = 0,
    regime = 'new',
  } = req.body;

  if (!emp_code || !name || !email || !department || !designation || !pan || !annual_ctc) {
    return res.status(400).json({ error: 'Missing required employee fields' });
  }
  if (!PAN_REGEX.test(pan.trim().toUpperCase())) {
    return res.status(400).json({ error: 'Invalid PAN format (expected e.g. ABCDE1234F)' });
  }
  if (Number(annual_ctc) <= 0) {
    return res.status(400).json({ error: 'Annual CTC must be greater than 0' });
  }

  const db = getDb();
  const computedBasic = basic_annual || Math.round(Number(annual_ctc) * 0.5);
  const computedHra = hra_annual || Math.round(computedBasic * 0.4);
  const computedOther = other_allowances_annual || Math.max(0, Number(annual_ctc) - computedBasic - computedHra);

  try {
    const result = db.prepare(`
      INSERT INTO employees (
        emp_code, name, email, department, designation, pan,
        annual_ctc, basic_annual, hra_annual, other_allowances_annual,
        deduction_80c, deduction_80d, hra_exemption, nps_80ccd1b, regime
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      emp_code.trim(), name.trim(), email.trim().toLowerCase(),
      department.trim(), designation.trim(), pan.trim().toUpperCase(),
      Number(annual_ctc), Number(computedBasic), Number(computedHra), Number(computedOther),
      Number(deduction_80c), Number(deduction_80d), Number(hra_exemption), Number(nps_80ccd1b),
      regime === 'old' ? 'old' : 'new'
    );

    const empId = result.lastInsertRowid;
    const hash = bcrypt.hashSync('Employee@123', 10);
    db.prepare('INSERT OR IGNORE INTO users (email, password_hash, role, employee_id) VALUES (?, ?, ?, ?)')
      .run(email.trim().toLowerCase(), hash, 'employee', empId);

    const created = db.prepare('SELECT * FROM employees WHERE id = ?').get(empId);
    return res.status(201).json({ employee: created });
  } catch (err) {
    if (err.message.includes('UNIQUE')) {
      return res.status(409).json({ error: 'Employee code or email already exists' });
    }
    return res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  const {
    emp_code = existing.emp_code,
    name = existing.name,
    email = existing.email,
    department = existing.department,
    designation = existing.designation,
    pan = existing.pan,
    annual_ctc = existing.annual_ctc,
    basic_annual = existing.basic_annual,
    hra_annual = existing.hra_annual,
    other_allowances_annual = existing.other_allowances_annual,
    deduction_80c = existing.deduction_80c,
    deduction_80d = existing.deduction_80d,
    hra_exemption = existing.hra_exemption,
    nps_80ccd1b = existing.nps_80ccd1b,
    regime = existing.regime,
    is_active = existing.is_active,
  } = req.body;

  try {
    db.prepare(`
      UPDATE employees SET
        emp_code = ?, name = ?, email = ?, department = ?, designation = ?, pan = ?,
        annual_ctc = ?, basic_annual = ?, hra_annual = ?, other_allowances_annual = ?,
        deduction_80c = ?, deduction_80d = ?, hra_exemption = ?, nps_80ccd1b = ?,
        regime = ?, is_active = ?
      WHERE id = ?
    `).run(
      emp_code, name, email.toLowerCase(), department, designation, pan.toUpperCase(),
      Number(annual_ctc), Number(basic_annual), Number(hra_annual), Number(other_allowances_annual),
      Number(deduction_80c), Number(deduction_80d), Number(hra_exemption), Number(nps_80ccd1b),
      regime === 'old' ? 'old' : 'new', Number(is_active), req.params.id
    );

    const updated = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
    return res.json({ employee: updated });
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Employee not found' });
  }
  db.prepare('DELETE FROM users WHERE employee_id = ?').run(req.params.id);
  db.prepare('DELETE FROM employees WHERE id = ?').run(req.params.id);
  return res.json({ message: 'Employee deleted' });
});

router.get('/:id/regime-comparison', (req, res) => {
  const db = getDb();
  const employee = db.prepare('SELECT * FROM employees WHERE id = ?').get(req.params.id);
  if (!employee) {
    return res.status(404).json({ error: 'Employee not found' });
  }

  const oldRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'old'").get();
  const newRule = db.prepare("SELECT * FROM tax_rules WHERE financial_year = 'FY 2025-26' AND regime = 'new'").get();

  const comparison = compareRegimes(employee, oldRule, newRule);
  return res.json({ employee, comparison });
});

router.post('/bulk', (req, res) => {
  const { employees } = req.body;
  if (!Array.isArray(employees) || employees.length === 0) {
    return res.status(400).json({ error: 'employees array is required' });
  }

  const db = getDb();
  const hash = bcrypt.hashSync('Employee@123', 10);
  const insertEmp = db.prepare(`
    INSERT INTO employees (
      emp_code, name, email, department, designation, pan,
      annual_ctc, basic_annual, hra_annual, other_allowances_annual,
      deduction_80c, deduction_80d, hra_exemption, nps_80ccd1b, regime
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertUser = db.prepare(
    'INSERT OR IGNORE INTO users (email, password_hash, role, employee_id) VALUES (?, ?, ?, ?)'
  );

  let insertedCount = 0;
  const errors = [];

  const tx = db.transaction(() => {
    employees.forEach((row, idx) => {
      const rowNum = idx + 1;
      const emp_code = String(row.emp_code || '').trim();
      const name = String(row.name || '').trim();
      const email = String(row.email || '').trim().toLowerCase();
      const department = String(row.department || 'Engineering').trim();
      const designation = String(row.designation || 'Associate').trim();
      const pan = String(row.pan || '').trim().toUpperCase();
      const annual_ctc = Number(row.annual_ctc);

      if (!emp_code || !name || !email || !pan || !annual_ctc) {
        errors.push({ row: rowNum, error: 'Missing required fields (emp_code, name, email, pan, annual_ctc)' });
        return;
      }
      if (!PAN_REGEX.test(pan)) {
        errors.push({ row: rowNum, error: `Invalid PAN "${pan}"` });
        return;
      }
      if (annual_ctc <= 0 || Number.isNaN(annual_ctc)) {
        errors.push({ row: rowNum, error: 'Annual CTC must be > 0' });
        return;
      }

      const basic = Math.round(annual_ctc * 0.5);
      const hra = Math.round(basic * 0.4);
      const other = Math.max(0, annual_ctc - basic - hra);
      const regime = row.regime === 'old' ? 'old' : 'new';

      try {
        const result = insertEmp.run(
          emp_code, name, email, department, designation, pan,
          annual_ctc, basic, hra, other,
          Number(row.deduction_80c || 0),
          Number(row.deduction_80d || 0),
          Number(row.hra_exemption || 0),
          Number(row.nps_80ccd1b || 0),
          regime
        );
        insertUser.run(email, hash, 'employee', result.lastInsertRowid);
        insertedCount += 1;
      } catch (err) {
        errors.push({ row: rowNum, error: err.message.includes('UNIQUE') ? 'Duplicate emp_code or email' : err.message });
      }
    });
  });

  tx();
  return res.status(insertedCount > 0 ? 201 : 400).json({ insertedCount, errors });
});

module.exports = router;
