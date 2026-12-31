/**
 * MurmurHash3 (x86, 32-bit) — fast, non-cryptographic hash with excellent distribution.
 *
 * Operates on the UTF-8 encoding of the input, byte-for-byte equivalent to the
 * reference C implementation (SMHasher, MurmurHash3_x86_32).
 */

const encoder = new TextEncoder()

export function murmurhash3(input: string, seed: number = 0): number {
  const data = encoder.encode(input)
  const len = data.length
  let h = seed >>> 0

  // Body: process 4-byte blocks
  const blockCount = len >>> 2
  for (let i = 0; i < blockCount; i++) {
    const offset = i << 2
    let k =
      data[offset] |
      (data[offset + 1] << 8) |
      (data[offset + 2] << 16) |
      (data[offset + 3] << 24)
    k = Math.imul(k, 0xcc9e2d51)
    k = (k << 15) | (k >>> 17)
    k = Math.imul(k, 0x1b873593)
    h ^= k
    h = (h << 13) | (h >>> 19)
    h = Math.imul(h, 5) + 0xe6546b64
  }

  // Tail: remaining 1-3 bytes
  const tailOffset = blockCount << 2
  let k = 0
  switch (len & 3) {
    case 3:
      k ^= data[tailOffset + 2] << 16
    // falls through
    case 2:
      k ^= data[tailOffset + 1] << 8
    // falls through
    case 1:
      k ^= data[tailOffset]
      k = Math.imul(k, 0xcc9e2d51)
      k = (k << 15) | (k >>> 17)
      k = Math.imul(k, 0x1b873593)
      h ^= k
  }

  // Finalization
  h ^= len
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16

  return h >>> 0
}

/**
 * Hash any value into a hex string via MurmurHash3.
 */
export function hashComponents(components: Record<string, unknown>): string {
  const json = stableStringify(components)
  const h1 = murmurhash3(json, 0)
  const h2 = murmurhash3(json, h1)
  const h3 = murmurhash3(json, h2)
  const h4 = murmurhash3(json, h3)
  return [h1, h2, h3, h4].map((h) => h.toString(16).padStart(8, '0')).join('')
}

/**
 * Deterministic JSON serialization: object keys are sorted recursively so the
 * output depends only on the data, not on property insertion order.
 *
 * `JSON.stringify(value, keys)` is deliberately not used here: an array
 * replacer filters properties at EVERY nesting level, silently dropping all
 * nested content (e.g. `{ webgl: { vendor: 'X' } }` serializes as
 * `{"webgl":{}}`).
 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    const json = JSON.stringify(value)
    return json === undefined ? 'null' : json
  }

  // Objects with a toJSON() method (Date, ...) follow JSON.stringify semantics
  if (typeof (value as { toJSON?: () => unknown }).toJSON === 'function') {
    return stableStringify((value as { toJSON: () => unknown }).toJSON())
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }

  const record = value as Record<string, unknown>
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()

  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`
}
