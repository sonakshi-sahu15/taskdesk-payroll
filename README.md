# TaxDesk — Indian Payroll & TDS Management (FY 2025-26)

Full-stack Indian Payroll & TDS compliance SaaS built for **FY 2025-26 (AY 2026-27)**.

## Tech Stack
- **Backend**: Node.js, Express, SQLite (`better-sqlite3`), JWT (`jsonwebtoken`), `bcryptjs`, Jest
- **Frontend**: React (Vite), Tailwind CSS, React Router, Lucide Icons, Recharts

## FY 2025-26 TDS & Section 87A Logic
- **New Regime (FY 2025-26)**:
  - Standard Deduction: **₹75,000**
  - Slabs: 0–₹4L (0%), ₹4L–₹8L (5%), ₹8L–₹12L (10%), ₹12L–₹16L (15%), ₹16L–₹20L (20%), ₹20L–₹24L (25%), >₹24L (30%)
  - **Section 87A Rebate**: Full tax rebate up to **₹12,00,000** taxable income (zero tax up to ₹12.75L gross CTC), plus **marginal relief** just above ₹12L taxable income.
- **Old Regime (FY 2025-26)**:
  - Standard Deduction: **₹50,000**
  - Chapter VI-A & Exemptions: **80C** (capped at ₹1,50,000), **80D** (capped at ₹50,000), **HRA Exemption**, **NPS 80CCD(1B)** (capped at ₹50,000)
  - Slabs: 0–₹2.5L (0%), ₹2.5L–₹5L (5%), ₹5L–₹10L (20%), >₹10L (30%)
  - **Section 87A Rebate**: Up to **₹5,00,000** taxable income (max ₹12,500)
- **Health & Education Cess**: **4%** on tax after rebate.

## RBAC (Role-Based Access Control)
- **Admin**: Full access to Dashboard, Employee CRUD, Bulk CSV Import (PAN/CTC validation), Regime Comparison, and Payroll Runs (create, finalize with **403 lock**, CSV export).
- **Employee**: Self-service access using JWT `employeeId` only — My Payslips (printable), Investment Declarations (80C/80D/HRA/NPS + live TDS recalc), Regime Comparison, and Form 16 (printable).

## Run Commands
```bash
# Install all dependencies
npm install
npm --prefix backend install
npm --prefix frontend install

# Start API (port 5000) + Web (port 5173) concurrently
npm run dev

# Run backend Jest unit tests (6 tests)
npm test

# Build frontend for production
npm run build
```

## Demo Logins
- **Admin**: `admin@taxdesk.com` / `Admin@123`
- **Employee**: `aarav@taxdesk.com` / `Employee@123` (or `priya@taxdesk.com`, `rohan@taxdesk.com`)
