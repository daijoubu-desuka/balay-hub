import assert from 'node:assert/strict'
import test from 'node:test'
import { createCodeChallenge, createMathChallenge, isHumanAnswerCorrect } from '../utils/humanVerification.ts'

test('creates a visual verification code with glyphs and guide lines', () => {
  const challenge = createCodeChallenge(() => 0.1, 5)
  assert.equal(challenge.mode, 'code')
  assert.equal(challenge.code.length, 5)
  assert.equal(challenge.glyphs.length, 5)
  assert.equal(challenge.lines.length, 4)
})

test('accepts visual code answers case-insensitively and rejects mismatches', () => {
  const challenge = createCodeChallenge(() => 0.25, 5)
  assert.equal(isHumanAnswerCorrect(challenge, challenge.code.toLowerCase()), true)
  assert.equal(isHumanAnswerCorrect(challenge, ` ${challenge.code} `), true)
  assert.equal(isHumanAnswerCorrect(challenge, 'WRONG'), false)
  assert.equal(isHumanAnswerCorrect(challenge, ''), false)
})

test('creates bounded math challenges and validates numeric answers only', () => {
  const add = createMathChallenge(() => 0)
  assert.equal(add.mode, 'math')
  assert.deepEqual({ left: add.left, right: add.right, op: add.op }, { left: 2, right: 1, op: '+' })
  assert.equal(isHumanAnswerCorrect(add, '3'), true)
  assert.equal(isHumanAnswerCorrect(add, '4'), false)
  assert.equal(isHumanAnswerCorrect(add, '3abc'), false)

  const sub = createMathChallenge(() => 0.9)
  assert.equal(sub.op, '-')
  assert.equal(isHumanAnswerCorrect(sub, String(sub.left - sub.right)), true)
})
