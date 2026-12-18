require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { seedDatabase } = require('./db/seed');

const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employees');
const payrollRoutes = require('./routes/payroll');
const meRoutes = require('./routes/me');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Initialize & seed database on startup
seedDatabase();

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'taxdesk-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/me', meRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.listen(PORT, () => {
  console.log(`TaxDesk API running on http://localhost:${PORT}`);
});
