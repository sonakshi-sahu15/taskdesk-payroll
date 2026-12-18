/**
 * TaxDesk TDS Engine (FY 2025-26)
 * Computes annual income tax, Section 87A rebate, 4% Health & Education Cess,
 * and monthly TDS under both Old and New tax regimes.
 */

function computeSlabTax(taxableIncome, slabs) {
  if (taxableIncome <= 0) {
    return { baseTax: 0, slabBreakdown: [] };
  }

  let baseTax = 0;
  const slabBreakdown = [];

  for (const slab of slabs) {
    const min = slab.min;
    const max = slab.max === null ? Infinity : slab.max;
    if (taxableIncome > min) {
      const taxableInSlab = Math.min(taxableIncome, max) - min;
      const taxInSlab = taxableInSlab * slab.rate;
      baseTax += taxInSlab;
      slabBreakdown.push({
        range: slab.max === null ? `Above ₹${min.toLocaleString('en-IN')}` : `₹${min.toLocaleString('en-IN')} - ₹${slab.max.toLocaleString('en-IN')}`,
        rate: slab.rate,
        taxableAmount: Math.round(taxableInSlab),
        tax: Math.round(taxInSlab),
      });
    }
  }

  return { baseTax: Math.round(baseTax), slabBreakdown };
}

function calculateTaxForRegime(employee, taxRule) {
  const slabs = typeof taxRule.slabs_json === 'string'
    ? JSON.parse(taxRule.slabs_json)
    : taxRule.slabs_json;

  const grossAnnual = Number(employee.annual_ctc) || 0;
  const standardDeduction = Math.min(Number(taxRule.standard_deduction) || 0, grossAnnual);

  let chapter6ADeductions = 0;
  if (taxRule.regime === 'old') {
    const sec80c = Math.min(Number(employee.deduction_80c) || 0, 150000);
    const sec80d = Math.min(Number(employee.deduction_80d) || 0, 50000);
    const hraExemption = Math.max(Number(employee.hra_exemption) || 0, 0);
    const nps = Math.min(Number(employee.nps_80ccd1b) || 0, 50000);
    chapter6ADeductions = sec80c + sec80d + hraExemption + nps;
  }

  const totalDeductions = standardDeduction + chapter6ADeductions;
  const taxableIncome = Math.max(0, grossAnnual - totalDeductions);

  const { baseTax, slabBreakdown } = computeSlabTax(taxableIncome, slabs);

  let rebate87A = 0;
  let taxAfterRebate = baseTax;
  if (taxableIncome <= Number(taxRule.rebate_limit)) {
    rebate87A = Math.min(baseTax, Number(taxRule.rebate_max));
    taxAfterRebate = Math.max(0, baseTax - rebate87A);
  } else if (taxRule.regime === 'new' && taxableIncome > Number(taxRule.rebate_limit)) {
    // Marginal relief under New Regime (FY 2025-26): tax before cess cannot exceed income above ₹12,00,000
    const excessIncome = taxableIncome - Number(taxRule.rebate_limit);
    if (baseTax > excessIncome) {
      taxAfterRebate = excessIncome;
      rebate87A = baseTax - excessIncome;
    }
  }

  const cess = Math.round(taxAfterRebate * (Number(taxRule.cess_rate) || 0.04));
  const totalAnnualTax = taxAfterRebate + cess;
  const monthlyTds = Math.round(totalAnnualTax / 12);

  return {
    regime: taxRule.regime,
    grossAnnual,
    standardDeduction,
    chapter6ADeductions,
    totalDeductions,
    taxableIncome,
    baseTax,
    rebate87A,
    taxAfterRebate,
    cess,
    totalAnnualTax,
    monthlyTds,
    effectiveTaxRate: grossAnnual > 0 ? Number(((totalAnnualTax / grossAnnual) * 100).toFixed(2)) : 0,
    slabBreakdown,
  };
}

function compareRegimes(employee, oldRule, newRule) {
  const oldResult = calculateTaxForRegime(employee, oldRule);
  const newResult = calculateTaxForRegime(employee, newRule);

  const diff = oldResult.totalAnnualTax - newResult.totalAnnualTax;
  const recommended = diff >= 0 ? 'new' : 'old';
  const savings = Math.abs(diff);

  return {
    old: oldResult,
    new: newResult,
    recommended,
    savings,
  };
}

function calculateMonthlyPayslip(employee, taxRule) {
  const taxResult = calculateTaxForRegime(employee, taxRule);
  const grossMonthly = Math.round((Number(employee.annual_ctc) || 0) / 12);
  const basicMonthly = Math.round((Number(employee.basic_annual) || 0) / 12);
  const hraMonthly = Math.round((Number(employee.hra_annual) || 0) / 12);
  const otherAllowancesMonthly = Math.max(0, grossMonthly - basicMonthly - hraMonthly);

  // Standard EPF employee contribution: 12% of basic, capped at ₹1,800/month
  const pfMonthly = Math.min(Math.round(basicMonthly * 0.12), 1800);
  const tdsMonthly = taxResult.monthlyTds;
  const netMonthly = Math.max(0, grossMonthly - pfMonthly - tdsMonthly);

  return {
    regimeUsed: taxRule.regime,
    grossMonthly,
    basicMonthly,
    hraMonthly,
    otherAllowancesMonthly,
    pfMonthly,
    tdsMonthly,
    netMonthly,
    annualTaxProjected: taxResult.totalAnnualTax,
    breakdown: taxResult,
  };
}

module.exports = {
  calculateTaxForRegime,
  compareRegimes,
  calculateMonthlyPayslip,
};
