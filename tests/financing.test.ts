import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateFinancing, isValidFinancingInput } from '../utils/financing.ts'

const inputs = {
  monthlyGrossIncome: 60_000,
  monthlyObligations: 5_000,
  downPayment: 300_000,
  termYears: 20,
  financingType: 'pagibig' as const
}

test('calculates maximum price and monthly obligations from the stated assumptions', () => {
  const maximum = calculateFinancing(inputs)
  assert.equal(maximum.paymentCap, 21_000)
  assert.equal(maximum.availableMonthlyPayment, 16_000)
  assert.equal(maximum.estimatedMaximumPrice, maximum.estimatedMaximumLoan + inputs.downPayment)

  const atMaximum = calculateFinancing(inputs, maximum.estimatedMaximumPrice)
  assert.equal(atMaximum.monthlyAmortization, 16_000)
  assert.equal(atMaximum.totalMonthlyObligations, 21_000)
  assert.equal(atMaximum.debtToIncomeRatio, 0.35)
  assert.equal(atMaximum.affordable, true)
})

test('marks a price above the maximum estimate as not affordable', () => {
  const maximum = calculateFinancing(inputs).estimatedMaximumPrice
  const overBudget = calculateFinancing(inputs, maximum + 100_000)
  assert.equal(overBudget.affordable, false)
  assert.ok((overBudget.debtToIncomeRatio ?? 0) > 0.35)
})

test('rejects invalid income, obligations, down payment, or loan term', () => {
  assert.equal(isValidFinancingInput({ ...inputs, monthlyGrossIncome: 0 }), false)
  assert.equal(isValidFinancingInput({ ...inputs, monthlyObligations: -1 }), false)
  assert.equal(isValidFinancingInput({ ...inputs, downPayment: -1 }), false)
  assert.equal(isValidFinancingInput({ ...inputs, termYears: 0 }), false)
})
