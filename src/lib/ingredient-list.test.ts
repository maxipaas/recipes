import { describe, expect, it } from 'vitest'
import { parseIngredientList, parseIngredientLine } from './ingredient-list'

const one = (s: string) => parseIngredientLine(s)

describe('parseIngredientLine', () => {
  it('liest Menge, Einheit und Name', () => {
    expect(one('500 g Gnocchi')).toEqual({ name: 'Gnocchi', amount: 500, unit: 'g', note: '' })
    expect(one('200g Feta')).toEqual({ name: 'Feta', amount: 200, unit: 'g', note: '' })
    expect(one('½ TL Salz')).toMatchObject({ name: 'Salz', amount: 0.5, unit: 'TL' })
    expect(one('1,5 kg Kartoffeln')).toMatchObject({ name: 'Kartoffeln', amount: 1.5, unit: 'kg' })
    expect(one('2 Eier')).toMatchObject({ name: 'Eier', amount: 2, unit: null })
  })
  it('trennt Hinweise ab', () => {
    expect(one('2 Zwiebeln, fein gehackt')).toMatchObject({ name: 'Zwiebeln', amount: 2, note: 'fein gehackt' })
    expect(one('1 Dose (400 g) gehackte Tomaten')).toMatchObject({ name: 'gehackte Tomaten', amount: 1, unit: 'Dose', note: '400 g' })
  })
  it('räumt Aufzählungszeichen und Emojis weg', () => {
    expect(one('- 100 ml Sahne')).toMatchObject({ name: 'Sahne', amount: 100, unit: 'ml' })
    expect(one('• 3 Knoblauchzehen 🧄')).toMatchObject({ name: 'Knoblauchzehen', amount: 3 })
    expect(one('1. 250 g Mehl')).toMatchObject({ name: 'Mehl', amount: 250, unit: 'g' })
  })
  it('nimmt bei Spannen die größere Menge', () => {
    expect(one('1-2 Zwiebeln')).toMatchObject({ name: 'Zwiebeln', amount: 2, note: '1–2' })
  })
  it('lässt Zutaten ohne Menge stehen', () => {
    expect(one('Salz und Pfeffer')).toEqual({ name: 'Salz und Pfeffer', amount: null, unit: null, note: '' })
  })
  it('überspringt Überschriften und leere Zeilen', () => {
    expect(one('Zutaten:')).toBeNull()
    expect(one('   ')).toBeNull()
  })
})

describe('parseIngredientList', () => {
  it('zerlegt eine kopierte Liste', () => {
    const list = parseIngredientList(`Zutaten (für 2 Personen):
🥔 500 g Gnocchi
- 200g Feta

• 1 Dose (400 g) Tomaten
Salz`)
    expect(list.map((i) => i.name)).toEqual(['Gnocchi', 'Feta', 'Tomaten', 'Salz'])
  })
})
