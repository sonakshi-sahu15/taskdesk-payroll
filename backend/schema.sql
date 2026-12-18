-- TaxDesk SQLite Schema (FY 2025-26)

CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  emp_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  department TEXT NOT NULL,
  designation TEXT NOT NULL,
  pan TEXT NOT NULL,
  annual_ctc REAL NOT NULL,
  basic_annual REAL NOT NULL,
  hra_annual REAL NOT NULL DEFAULT 0,
  other_allowances_annual REAL NOT NULL DEFAULT 0,
  deduction_80c REAL NOT NULL DEFAULT 0,
  deduction_80d REAL NOT NULL DEFAULT 0,
  hra_exemption REAL NOT NULL DEFAULT 0,
  nps_80ccd1b REAL NOT NULL DEFAULT 0,
  regime TEXT NOT NULL DEFAULT 'new' CHECK (regime IN ('old', 'new')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'employee')),
  employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tax_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  financial_year TEXT NOT NULL,
  regime TEXT NOT NULL CHECK (regime IN ('old', 'new')),
  standard_deduction REAL NOT NULL,
  rebate_limit REAL NOT NULL,
  rebate_max REAL NOT NULL,
  cess_rate REAL NOT NULL DEFAULT 0.04,
  slabs_json TEXT NOT NULL,
  UNIQUE(financial_year, regime)
);

CREATE TABLE IF NOT EXISTS payroll_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'finalized')),
  total_gross REAL NOT NULL DEFAULT 0,
  total_tds REAL NOT NULL DEFAULT 0,
  total_net REAL NOT NULL DEFAULT 0,
  finalized_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(month, year)
);

CREATE TABLE IF NOT EXISTS payslips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  payroll_run_id INTEGER NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  regime_used TEXT NOT NULL CHECK (regime_used IN ('old', 'new')),
  gross_monthly REAL NOT NULL,
  basic_monthly REAL NOT NULL,
  hra_monthly REAL NOT NULL,
  other_allowances_monthly REAL NOT NULL,
  tds_monthly REAL NOT NULL,
  pf_monthly REAL NOT NULL,
  net_monthly REAL NOT NULL,
  annual_tax_projected REAL NOT NULL,
  breakdown_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(payroll_run_id, employee_id)
);
