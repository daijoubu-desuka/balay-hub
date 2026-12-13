import { defineStore } from 'pinia'
import { calculateFinancing, type FinancingCalculation, type FinancingInputs } from '~/utils/financing'

export interface SavedFinancingEstimate {
  inputs: FinancingInputs
  calculation: FinancingCalculation
  savedAt: string
  property: { id: string; title: string; price: number } | null
}

const initialInputs = (): FinancingInputs => ({
  monthlyGrossIncome: 0,
  monthlyObligations: 0,
  downPayment: 0,
  termYears: 20,
  financingType: 'pagibig'
})

export const useFinancingStore = defineStore('financing', {
  state: () => ({
    inputs: initialInputs(),
    savedEstimate: null as SavedFinancingEstimate | null
  }),
  getters: {
    estimate: state => calculateFinancing(state.inputs),
    valid: state => state.inputs.monthlyGrossIncome > 0
      && state.inputs.monthlyObligations >= 0
      && state.inputs.downPayment >= 0
      && Number.isInteger(state.inputs.termYears)
      && state.inputs.termYears > 0
  },
  actions: {
    saveEstimate(property?: { id: string; title: string; price: number }) {
      this.savedEstimate = {
        inputs: { ...this.inputs },
        calculation: calculateFinancing(this.inputs, property?.price),
        savedAt: new Date().toISOString(),
        property: property || null
      }
    },
    clear() {
      this.inputs = initialInputs()
      this.savedEstimate = null
    }
  }
})
