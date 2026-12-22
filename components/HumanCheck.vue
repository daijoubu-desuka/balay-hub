<script setup lang="ts">
import {
  createCodeChallenge,
  createMathChallenge,
  isHumanAnswerCorrect,
  type HumanChallenge
} from '~/utils/humanVerification'

const props = defineProps<{ modelValue: boolean; error?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const open = ref(false)
const verifying = ref(false)
const mode = ref<'code' | 'math'>('code')
const challenge = ref<HumanChallenge | null>(null)
const answer = ref('')
const feedback = ref('')
let verifyTimer: ReturnType<typeof setTimeout> | null = null

function clearTimer() {
  if (verifyTimer) {
    clearTimeout(verifyTimer)
    verifyTimer = null
  }
}

function generate(targetMode: 'code' | 'math' = mode.value) {
  mode.value = targetMode
  challenge.value = targetMode === 'code' ? createCodeChallenge() : createMathChallenge()
  answer.value = ''
  feedback.value = ''
}

function reset() {
  clearTimer()
  open.value = false
  verifying.value = false
  challenge.value = null
  answer.value = ''
  feedback.value = ''
  emit('update:modelValue', false)
}

function onToggle() {
  if (props.modelValue) {
    reset()
    return
  }
  if (open.value) {
    open.value = false
    challenge.value = null
    answer.value = ''
    feedback.value = ''
    return
  }
  verifying.value = true
  clearTimer()
  verifyTimer = setTimeout(() => {
    verifying.value = false
    open.value = true
    generate(mode.value)
  }, 260)
}

function verifyAnswer() {
  if (!challenge.value) return
  if (isHumanAnswerCorrect(challenge.value, answer.value)) {
    open.value = false
    feedback.value = ''
    emit('update:modelValue', true)
    return
  }
  feedback.value = mode.value === 'code'
    ? 'That code does not match. Please try again.'
    : 'Incorrect answer. Please try again.'
  generate(mode.value)
}

function switchMode() {
  generate(mode.value === 'code' ? 'math' : 'code')
}

onBeforeUnmount(clearTimer)
defineExpose({ reset })
</script>

<template>
  <div class="human-check" :class="{ 'is-verified': modelValue, 'has-error': !!error || !!feedback }">
    <div class="human-check-bar">
      <button
        type="button"
        class="human-check-toggle"
        role="checkbox"
        :aria-checked="modelValue"
        :aria-expanded="open"
        @click="onToggle"
      >
        <span class="human-check-box" :class="{ spinning: verifying, checked: modelValue }" aria-hidden="true">
          <span v-if="verifying" class="human-check-spinner" />
          <Icon v-else-if="modelValue" name="check" />
        </span>
        <span>{{ modelValue ? 'Verification complete' : 'I’m not a robot' }}</span>
      </button>
      <div class="human-check-badge" aria-hidden="true">
        <Icon name="shield" />
        <span>Security Check</span>
      </div>
    </div>

    <div v-if="open && challenge && !modelValue" class="human-check-panel">
      <div v-if="challenge.mode === 'code'" class="human-check-visual">
        <svg viewBox="0 0 192 52" class="human-check-svg" role="img" aria-label="Security verification code image">
          <defs>
            <linearGradient id="hc-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#f1f5fb" />
              <stop offset="100%" stop-color="#e3eaf5" />
            </linearGradient>
          </defs>
          <rect width="192" height="52" rx="8" fill="url(#hc-bg)" />
          <line
            v-for="(line, idx) in challenge.lines"
            :key="idx"
            :x1="line.x1"
            :y1="line.y1"
            :x2="line.x2"
            :y2="line.y2"
            stroke="#0b2a4a"
            stroke-width="1.3"
            :stroke-opacity="line.opacity"
          />
          <text
            v-for="(g, idx) in challenge.glyphs"
            :key="idx"
            :x="g.x"
            :y="g.y"
            :font-size="g.size"
            :transform="`rotate(${g.rotate} ${g.x} ${g.y})`"
            fill="#0b2a4a"
            font-weight="800"
            font-family="monospace, sans-serif"
            text-anchor="middle"
            style="user-select:none"
          >{{ g.char }}</text>
        </svg>
        <div class="human-check-tools">
          <button type="button" class="human-check-tool" title="Get a new code" @click="generate('code')">Refresh</button>
          <button type="button" class="human-check-tool" title="Switch to math verification" @click="switchMode">Math check</button>
        </div>
      </div>

      <div v-else class="human-check-math">
        <label for="human-math-input" class="human-check-prompt">
          What is <b>{{ challenge.left }} {{ challenge.op === '+' ? '+' : '−' }} {{ challenge.right }}</b>?
        </label>
        <div class="human-check-tools">
          <button type="button" class="human-check-tool" title="Get a new question" @click="generate('math')">Refresh</button>
          <button type="button" class="human-check-tool" title="Switch to code verification" @click="switchMode">Code check</button>
        </div>
      </div>

      <div class="human-check-input-row">
        <input
          :id="challenge.mode === 'code' ? 'human-code-input' : 'human-math-input'"
          v-model="answer"
          class="input"
          type="text"
          :inputmode="challenge.mode === 'math' ? 'numeric' : 'text'"
          :placeholder="challenge.mode === 'code' ? 'Enter characters shown' : 'Enter answer'"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          @keydown.enter.prevent="verifyAnswer"
        />
        <button type="button" class="btn btn-navy btn-sm" @click="verifyAnswer">Verify</button>
      </div>
    </div>

    <p v-if="feedback" class="err" role="alert">{{ feedback }}</p>
    <p v-else-if="error && !modelValue" class="err" role="alert">{{ error }}</p>
  </div>
</template>
