<script setup lang="ts">
import {
  formatGroupedNumber,
  formatNumberInputWhileEditing,
  normalizeNumberInput
} from '~/utils/groupedNumber'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ modelValue?: string | number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const field = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const displayValue = ref(formatGroupedNumber(props.modelValue))

watch(() => props.modelValue, value => {
  if (!focused.value) displayValue.value = formatGroupedNumber(value)
})

function moveCaret(position: number) {
  nextTick(() => field.value?.setSelectionRange(position, position))
}

function caretAfterFormatting(value: string, cursor: number, formatted: string): number {
  const significantCharacters = normalizeNumberInput(value.slice(0, cursor)).length
  let position = 0
  let count = 0
  while (position < formatted.length && count < significantCharacters) {
    if (/[\d.]/.test(formatted[position])) count += 1
    position += 1
  }
  return position
}

function focus() {
  focused.value = true
}

function input(event: Event) {
  const element = event.target as HTMLInputElement
  const value = element.value
  const caret = element.selectionStart ?? value.length
  const normalized = normalizeNumberInput(value)
  const formatted = formatNumberInputWhileEditing(normalized)
  displayValue.value = formatted
  emit('update:modelValue', normalized)
  moveCaret(caretAfterFormatting(value, caret, formatted))
}

function blur() {
  focused.value = false
  displayValue.value = formatGroupedNumber(displayValue.value)
}
</script>

<template>
  <input
    ref="field"
    v-bind="$attrs"
    type="text"
    inputmode="decimal"
    :value="displayValue"
    @focus="focus"
    @input="input"
    @blur="blur"
  />
</template>
