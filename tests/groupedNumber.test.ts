import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatGroupedNumber,
  formatNumberInputWhileEditing,
  normalizeNumberInput
} from '../utils/groupedNumber.ts'

test('formats whole and decimal amounts with thousands separators', () => {
  assert.equal(formatGroupedNumber('16001'), '16,001')
  assert.equal(formatGroupedNumber(5800000.5), '5,800,000.5')
  assert.equal(formatGroupedNumber(''), '')
})

test('normalizes typed and pasted grouped values without changing their numeric meaning', () => {
  assert.equal(normalizeNumberInput('50,000'), '50000')
  assert.equal(normalizeNumberInput('1,234.50'), '1234.50')
  assert.equal(normalizeNumberInput('1.2.3'), '1.23')
  assert.equal(formatNumberInputWhileEditing('16001'), '16,001')
  assert.equal(formatNumberInputWhileEditing('1234.50'), '1,234.50')
  assert.equal(formatNumberInputWhileEditing(''), '')
})
