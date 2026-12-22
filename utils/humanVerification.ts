export interface CodeChallenge {
  mode: 'code'
  code: string
  glyphs: Array<{ char: string; x: number; y: number; rotate: number; size: number }>
  lines: Array<{ x1: number; y1: number; x2: number; y2: number; opacity: number }>
}

export interface MathChallenge {
  mode: 'math'
  left: number
  right: number
  op: '+' | '-'
}

export type HumanChallenge = CodeChallenge | MathChallenge

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function createCodeChallenge(random: () => number = Math.random, length = 5): CodeChallenge {
  const safeLength = Math.max(4, Math.min(8, Math.floor(length)))
  const glyphs: CodeChallenge['glyphs'] = []
  let code = ''
  const step = 160 / safeLength

  for (let i = 0; i < safeLength; i++) {
    const char = CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length) % CODE_ALPHABET.length]
    code += char
    glyphs.push({
      char,
      x: Math.round(18 + i * step + step * 0.35 + (random() - 0.5) * 6),
      y: Math.round(33 + (random() - 0.5) * 8),
      rotate: Math.round((random() - 0.5) * 26),
      size: Math.round(23 + random() * 5)
    })
  }

  const lines: CodeChallenge['lines'] = Array.from({ length: 4 }, () => ({
    x1: Math.round(random() * 40),
    y1: Math.round(8 + random() * 38),
    x2: Math.round(150 + random() * 42),
    y2: Math.round(8 + random() * 38),
    opacity: Number((0.18 + random() * 0.2).toFixed(2))
  }))

  return { mode: 'code', code, glyphs, lines }
}

export function createMathChallenge(random: () => number = Math.random): MathChallenge {
  const useSubtract = random() >= 0.65
  if (useSubtract) {
    const left = Math.floor(random() * 9) + 10
    const right = Math.floor(random() * 7) + 2
    return { mode: 'math', left, right, op: '-' }
  }
  return {
    mode: 'math',
    left: Math.floor(random() * 8) + 2,
    right: Math.floor(random() * 8) + 1,
    op: '+'
  }
}

export function isHumanAnswerCorrect(challenge: HumanChallenge, answer: string): boolean {
  const cleaned = answer.trim()
  if (!cleaned) return false
  if (challenge.mode === 'code') {
    return cleaned.replace(/\s+/g, '').toUpperCase() === challenge.code.toUpperCase()
  }
  if (!/^-?\d+$/.test(cleaned)) return false
  const expected = challenge.op === '+' ? challenge.left + challenge.right : challenge.left - challenge.right
  return Number(cleaned) === expected
}
