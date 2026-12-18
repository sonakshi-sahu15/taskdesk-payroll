const { calculateTaxForRegime, compareRegimes, calculateMonthlyPayslip } = require('../src/services/tdsEngine');

const NEW_RULE_FY2526 = {
  financial_year: 'FY 2025-26',
  regime: 'new',
  standard_deduction: 75000,
  rebate_limit: 1200000,
  rebate_max: 60000,
  cess_rate: 0.04,
  slabs_json: [
    { min: 0, max: 400000, rate: 0 },
    { min: 400000, max: 800000, rate: 0.05 },
    { min: 800000, max: 1200000, rate: 0.10 },
    { min: 1200000, max: 1600000, rate: 0.15 },
    { min: 1600000, max: 2000000, rate: 0.20 },
    { min: 2000000, max: 2400000, rate: 0.25 },
    { min: 2400000, max: null, rate: 0.30 },
  ],
};

const OLD_RULE_FY2526 = {
  financial_year: 'FY 2025-26',
  regime: 'old',
  standard_deduction: 50000,
  rebate_limit: 500000,
  rebate_max: 12500,
  cess_rate: 0.04,
  slabs_json: [
    { min: 0, max: 250000, rate: 0 },
    { min: 250000, max: 500000, rate: 0.05 },
    { min: 500000, max: 1000000, rate: 0.20 },
    { min: 1000000, max: null, rate: 0.30 },
  ],
};

describe('TDS Engine - FY 2025-26', () => {
  test('1. New regime applies ₹75k standard deduction and 87A rebate for ₹12.75L CTC (zero tax)', () => {
    const emp = { annual_ctc: 1275000 };
    const result = calculateTaxForRegime(emp, NEW_RULE_FY2526);

    expect(result.standardDeduction).toBe(75000);
    expect(result.taxableIncome).toBe(1200000);
    expect(result.baseTax).toBe(60000);
    expect(result.rebate87A).toBe(60000);
    expect(result.totalAnnualTax).toBe(0);
    expect(result.monthlyTds).toBe(0);
  });

  test('2. Old regime caps 80C at ₹1.5L and NPS at ₹50k and computes 4% cess', () => {
    const emp = {
      annual_ctc: 1500000,
      deduction_80c: 200000, // should cap at 150000
      deduction_80d: 25000,
      hra_exemption: 120000,
      nps_80ccd1b: 75000, // should cap at 50000
    };
    const result = calculateTaxForRegime(emp, OLD_RULE_FY2526);

    // Total deductions = 50000 (std) + 150000 + 25000 + 120000 + 50000 = 395000
    expect(result.totalDeductions).toBe(395000);
    expect(result.taxableIncome).toBe(1105000);
    // Base tax: 2.5L@0 + 2.5L@5% (12500) + 5L@20% (100000) + 1.05L@30% (31500) = 144000
    expect(result.baseTax).toBe(144000);
    expect(result.cess).toBe(Math.round(144000 * 0.04));
    expect(result.totalAnnualTax).toBe(144000 + 5760);
  });

  test('3. compareRegimes recommends the regime with lower annual tax and reports exact savings', () => {
    const emp = {
      annual_ctc: 1800000,
      deduction_80c: 150000,
      deduction_80d: 25000,
      hra_exemption: 0,
      nps_80ccd1b: 0,
    };
    const comparison = compareRegimes(emp, OLD_RULE_FY2526, NEW_RULE_FY2526);

    expect(comparison.recommended).toBe('new');
    expect(comparison.savings).toBe(comparison.old.totalAnnualTax - comparison.new.totalAnnualTax);
    expect(comparison.savings).toBeGreaterThan(0);
  });

  test('4. calculateMonthlyPayslip computes net monthly pay after PF and TDS', () => {
    const emp = {
      annual_ctc: 2400000,
      basic_annual: 1200000,
      hra_annual: 480000,
    };
    const payslip = calculateMonthlyPayslip(emp, NEW_RULE_FY2526);

    expect(payslip.grossMonthly).toBe(200000);
    expect(payslip.basicMonthly).toBe(100000);
    expect(payslip.hraMonthly).toBe(40000);
    expect(payslip.pfMonthly).toBe(1800); // capped at 1800
    expect(payslip.netMonthly).toBe(payslip.grossMonthly - payslip.pfMonthly - payslip.tdsMonthly);
  });

  test('5. New regime applies 87A marginal relief just above ₹12L taxable income', () => {
    // ₹12,85,000 CTC -> ₹12,10,000 taxable income. Slab tax = ₹61,500, excess over ₹12L = ₹10,000
    const emp = { annual_ctc: 1285000 };
    const result = calculateTaxForRegime(emp, NEW_RULE_FY2526);

    expect(result.taxableIncome).toBe(1210000);
    expect(result.taxAfterRebate).toBe(10000);
    expect(result.cess).toBe(400);
    expect(result.totalAnnualTax).toBe(10400);
  });

  test('6. Old regime applies full 87A rebate at ₹5L taxable income (zero tax)', () => {
    const emp = { annual_ctc: 550000 }; // ₹50k std deduction -> ₹5,00,000 taxable
    const result = calculateTaxForRegime(emp, OLD_RULE_FY2526);

    expect(result.taxableIncome).toBe(500000);
    expect(result.baseTax).toBe(12500);
    expect(result.rebate87A).toBe(12500);
    expect(result.totalAnnualTax).toBe(0);
  });
});
