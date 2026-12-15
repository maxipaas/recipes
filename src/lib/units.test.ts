import { describe, expect, it } from 'vitest'
import { formatQuantity, normalizeUnit, parseAmount, scaleAmount } from './units'

describe('parseAmount', () => {
  it.each([
    ['', null], ['  ', null], ['2', 2], ['1,5', 1.5], ['1.5', 1.5], ['1/2', 0.5],
    ['1 1/2', 1.5], ['½', 0.5], ['1½', 1.5], ['2 ¼', 2.25],
  ])('%s → %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected)
  })

  it.each(['etwas', '1-2', '1/0', 'abc 2'])('%s ist nicht lesbar', (input) => {
    expect(parseAmount(input)).toBeNaN()
  })
})

describe('normalizeUnit', () => {
  it.each([
    ['Esslöffel', 'EL'], ['tl', 'TL'], ['Gramm', 'g'], ['Zehen', 'Zehe'], ['Stk.', 'Stück'],
    ['', null], ['Spritzer', 'Spritzer'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeUnit(input)).toBe(expected)
  })
})

describe('scaleAmount', () => {
  it('rechnet auf andere Portionen um', () => {
    expect(scaleAmount(500, 2, 4)).toBe(1000)
    expect(scaleAmount(3, 4, 2)).toBe(1.5)
  })
  it('lässt Zutaten ohne Menge leer', () => {
    expect(scaleAmount(null, 2, 4)).toBeNull()
  })
})

describe('formatQuantity', () => {
  it.each([
    [500, 'g', '500 g'],
    [1500, 'g', '1,5 kg'],
    [1250, 'ml', '1,25 l'],
    [0.5, 'kg', '500 g'],
    [7.5, 'g', '7,5 g'],
    [33.33, 'g', '33 g'],
    [333.3, 'g', '335 g'],
    [0.5, 'TL', '½ TL'],
    [1.5, 'EL', '1½ EL'],
    [0.666, 'Stück', '⅔ Stück'],
    [2, 'Zehe', '2 Zehen'],
    [1, 'Zehe', '1 Zehe'],
    [2.9, 'Dose', '3 Dosen'],
    [0.1, 'Prise', '¼ Prise'],
    [12.4, 'Stück', '12 Stück'],
    [3, null, '3'],
    [null, 'Prise', 'Prise'],
    [null, null, ''],
  ])('%s %s → %s', (amount, unit, expected) => {
    expect(formatQuantity(amount, unit)).toBe(expected)
  })

  it('verdoppelt ein Rezept sinnvoll', () => {
    expect(formatQuantity(scaleAmount(1, 2, 3), 'Zwiebel')).toBe('1½ Zwiebel')
    expect(formatQuantity(scaleAmount(200, 4, 6), 'g')).toBe('300 g')
  })
})
