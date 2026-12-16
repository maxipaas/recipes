import { describe, expect, it } from 'vitest'
import { assignGradients, placeholderGradient } from './placeholder'

describe('assignGradients', () => {
  it('gibt Nachbarn nie denselben Verlauf', () => {
    const ids = Array.from({ length: 200 }, (_, i) => `rezept-${i}-${(i * 7919) % 1000}`)
    const map = assignGradients(ids)
    for (let i = 1; i < ids.length; i++) expect(map.get(ids[i])).not.toBe(map.get(ids[i - 1]))
  })
  it('bleibt für dasselbe Rezept gleich', () => {
    expect(placeholderGradient('abc')).toBe(placeholderGradient('abc'))
    expect(assignGradients(['x', 'abc']).get('abc')).toBe(assignGradients(['x', 'abc']).get('abc'))
  })
})
