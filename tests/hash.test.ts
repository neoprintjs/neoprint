import { describe, it, expect } from 'vitest'
import { murmurhash3, hashComponents } from '../src/core/hash'

describe('murmurhash3', () => {
  it('returns a 32-bit unsigned integer', () => {
    const result = murmurhash3('hello')
    expect(result).toBeTypeOf('number')
    expect(result).toBeGreaterThanOrEqual(0)
    expect(result).toBeLessThanOrEqual(0xffffffff)
  })

  it('is deterministic', () => {
    expect(murmurhash3('test')).toBe(murmurhash3('test'))
  })

  it('produces different hashes for different inputs', () => {
    expect(murmurhash3('foo')).not.toBe(murmurhash3('bar'))
  })

  it('respects seed parameter', () => {
    expect(murmurhash3('test', 0)).not.toBe(murmurhash3('test', 42))
  })

  it('handles empty string', () => {
    const result = murmurhash3('')
    expect(result).toBeTypeOf('number')
  })

  it('handles long strings', () => {
    const long = 'a'.repeat(10000)
    const result = murmurhash3(long)
    expect(result).toBeTypeOf('number')
    expect(result).toBeGreaterThanOrEqual(0)
  })

  it('matches reference MurmurHash3_x86_32 test vectors', () => {
    // Cross-verified against the SMHasher reference implementation
    // and published vectors (e.g. murmur3("hello", 0) === 0x248bfa47).
    const vectors: Array<[string, number, number]> = [
      ['', 0, 0x00000000],
      ['hello', 0, 0x248bfa47],
      ['hello', 42, 0xe2dbd2e1],
      ['abcdef', 0, 0x6181c085],
      ['The quick brown fox jumps over the lazy dog', 0, 0x2e4ff723],
      // All tail lengths (1, 2, 3 remainder bytes)
      ['a', 0, 0x3c2569b2],
      ['ab', 0, 0x9bbfd75f],
      ['abc', 0, 0xb3dd93fa],
      ['abcd', 0, 0x43ed676a],
      ['abcde', 0, 0xe89b9af6],
      ['abcdefg', 0, 0x883c9b06],
      // Multi-byte UTF-8 input
      ['héllo wörld ünïcode ✓', 0, 0x960445b9],
    ]

    for (const [input, seed, expected] of vectors) {
      expect(murmurhash3(input, seed)).toBe(expected)
    }
  })

  it('uses every character of the input', () => {
    // Regression: the body loop used to advance 4 chars per iteration while
    // reading only 2, silently ignoring every char at positions 2,3 mod 4 —
    // murmurhash3('abcdefgh') === murmurhash3('abZDefGH').
    const base = 'ABCDEFGHIJKLMNOPQRST'
    const baseHash = murmurhash3(base)
    for (let i = 0; i < base.length; i++) {
      const mutated = base.slice(0, i) + 'x' + base.slice(i + 1)
      expect(murmurhash3(mutated)).not.toBe(baseHash)
    }

    expect(murmurhash3('abcdefgh')).not.toBe(murmurhash3('abZDefGH'))
  })
})

describe('hashComponents', () => {
  it('returns a 32-char hex string', () => {
    const result = hashComponents({ a: 1, b: 'test' })
    expect(result).toMatch(/^[0-9a-f]{32}$/)
  })

  it('is deterministic', () => {
    const data = { x: 42, y: 'hello' }
    expect(hashComponents(data)).toBe(hashComponents(data))
  })

  it('produces different hashes for different data', () => {
    expect(hashComponents({ a: 1 })).not.toBe(hashComponents({ a: 2 }))
  })

  it('is order-independent (keys sorted)', () => {
    expect(hashComponents({ a: 1, b: 2 })).toBe(hashComponents({ b: 2, a: 1 }))
  })

  it('handles nested objects', () => {
    const result = hashComponents({ nested: { deep: { value: true } } })
    expect(result).toMatch(/^[0-9a-f]{32}$/)
  })

  it('handles null and undefined values', () => {
    const result = hashComponents({ a: null, b: undefined })
    expect(result).toMatch(/^[0-9a-f]{32}$/)
  })

  it('hashes nested object content', () => {
    // Regression: JSON.stringify's array-replacer (used for key sorting)
    // filters properties at every nesting level, so all nested content
    // serialized as {} — { a: { x: 1, y: 2 } } and { a: { x: 9, y: 8 } }
    // hashed identically.
    const h1 = hashComponents({ webgl: { vendor: 'Google Inc.', renderer: 'ANGLE Metal' } })
    const h2 = hashComponents({ webgl: { vendor: 'Google Inc.', renderer: 'ANGLE Vulkan' } })
    const h3 = hashComponents({ webgl: { vendor: 'Google Inc.', renderer: 'ANGLE Metal' } })
    expect(h1).not.toBe(h2)
    expect(h1).toBe(h3)
  })

  it('is order-independent for nested keys', () => {
    expect(hashComponents({ a: { x: 1, y: 2 } })).toBe(hashComponents({ a: { y: 2, x: 1 } }))
  })

  it('preserves array order (order is data)', () => {
    expect(hashComponents({ fonts: ['Arial', 'Times'] })).not.toBe(
      hashComponents({ fonts: ['Times', 'Arial'] }),
    )
  })
})
