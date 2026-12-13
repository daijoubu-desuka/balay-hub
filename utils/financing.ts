export type FinancingType = 'pagibig' | 'bank' | 'in-house'

export interface FinancingInputs {
  monthlyGrossIncome: number
  monthlyObligations: number
  downPayment: number
  termYears: number
  financingType: FinancingType
}

export interface FinancingCalculation {
  annualRate: number
  paymentCap: number
  availableMonthlyPayment: number
  estimatedMaximumLoan: number
  estimatedMaximumPrice: number
  monthlyAmortization: number | null
  totalMonthlyObligations: number | null
  debtToIncomeRatio: number | null
  affordable: boolean | null
}

export const FINANCING_ASSUMPTIONS: Record<FinancingType, { label: string; annualRate: number }> = {
  pagibig: { label: 'Pag-IBIG', annualRate: 0.065 },
  bank: { label: 'Bank', annualRate: 0.08 },
  'in-house': { label: 'In-house', annualRate: 0.12 }
}

export const MONTHLY_PAYMENT_CAP = 0.35

export function calculateFinancing(
  inputs: FinancingInputs,
  propertyPrice?: number
): FinancingCalculation {
  const { annualRate } = FINANCING_ASSUMPTIONS[inputs.financingType]
  const months = inputs.termYears * 12
  const monthlyRate = annualRate / 12
  const paymentCap = inputs.monthlyGrossIncome * MONTHLY_PAYMENT_CAP
  const availableMonthlyPayment = Math.max(0, paymentCap - inputs.monthlyObligations)
  const loanFactor = monthlyRate === 0
    ? months
    : (1 - (1 + monthlyRate) ** -months) / monthlyRate
  const estimatedMaximumLoan = availableMonthlyPayment * loanFactor
  const estimatedMaximumPrice = estimatedMaximumLoan + inputs.downPayment

  if (propertyPrice === undefined) {
    return {
      annualRate,
      paymentCap,
      availableMonthlyPayment,
      estimatedMaximumLoan,
      estimatedMaximumPrice,
      monthlyAmortization: null,
      totalMonthlyObligations: null,
      debtToIncomeRatio: null,
      affordable: null
    }
  }

  const principal = Math.max(0, propertyPrice - inputs.downPayment)
  const monthlyAmortization = principal === 0
    ? 0
    : principal / loanFactor
  const totalMonthlyObligations = inputs.monthlyObligations + monthlyAmortization
  const debtToIncomeRatio = inputs.monthlyGrossIncome > 0
    ? totalMonthlyObligations / inputs.monthlyGrossIncome
    : 0

  return {
    annualRate,
    paymentCap,
    availableMonthlyPayment,
    estimatedMaximumLoan,
    estimatedMaximumPrice,
    monthlyAmortization,
    totalMonthlyObligations,
    debtToIncomeRatio,
    affordable: totalMonthlyObligations <= paymentCap
  }
}

export function isValidFinancingInput(inputs: FinancingInputs): boolean {
  return Number.isFinite(inputs.monthlyGrossIncome)
    && inputs.monthlyGrossIncome > 0
    && Number.isFinite(inputs.monthlyObligations)
    && inputs.monthlyObligations >= 0
    && Number.isFinite(inputs.downPayment)
    && inputs.downPayment >= 0
    && Number.isInteger(inputs.termYears)
    && inputs.termYears > 0
    && Object.prototype.hasOwnProperty.call(FINANCING_ASSUMPTIONS, inputs.financingType)
}
