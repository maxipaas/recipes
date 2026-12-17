import { describe, expect, it } from 'vitest'
import { aisleFor, defaultUnit, groupItems, listName, parseItemInput, skipOnList, sumContributions, toBase } from './shopping-logic'

describe('toBase', () => {
  it('rechnet kg und l in g und ml um', () => {
    expect(toBase(1.5, 'kg')).toEqual({ amount: 1500, unit: 'g' })
    expect(toBase(0.5, 'Liter')).toEqual({ amount: 500, unit: 'ml' })
  })
  it('Menge ohne Einheit zählt als Stück', () => {
    expect(toBase(2, null)).toEqual({ amount: 2, unit: 'Stück' })
  })
  it('ohne Menge bleibt die Einheit, aber keine Zahl', () => {
    expect(toBase(null, 'Prise')).toEqual({ amount: null, unit: 'Prise' })
  })
  it('„Spülmittel“ und „2 Spülmittel“ landen in derselben Zeile (beide Stück)', () => {
    expect(toBase(null, null).unit).toBe(toBase(2, null).unit)
  })
  it('vereinheitlicht Schreibweisen', () => {
    expect(toBase(2, 'Esslöffel')).toEqual({ amount: 2, unit: 'EL' })
  })
})

describe('parseItemInput', () => {
  it('Menge vorne', () => {
    expect(parseItemInput('500 g Mehl')).toEqual({ name: 'Mehl', amount: 500, unit: 'g' })
    expect(parseItemInput('500g Mehl')).toEqual({ name: 'Mehl', amount: 500, unit: 'g' })
    expect(parseItemInput('1,5 kg Kartoffeln')).toEqual({ name: 'Kartoffeln', amount: 1.5, unit: 'kg' })
    expect(parseItemInput('½ Bund Petersilie')).toEqual({ name: 'Petersilie', amount: 0.5, unit: 'Bund' })
  })
  it('Menge ohne Einheit', () => {
    expect(parseItemInput('2 Zwiebeln')).toEqual({ name: 'Zwiebeln', amount: 2, unit: null })
    expect(parseItemInput('3 rote Paprika')).toEqual({ name: 'rote Paprika', amount: 3, unit: null })
  })
  it('Menge hinten', () => {
    expect(parseItemInput('Milch 1 l')).toEqual({ name: 'Milch', amount: 1, unit: 'l' })
    expect(parseItemInput('Eier 10')).toEqual({ name: 'Eier', amount: 10, unit: null })
  })
  it('ohne Menge', () => {
    expect(parseItemInput('Spülmittel')).toEqual({ name: 'Spülmittel', amount: null, unit: null })
    expect(parseItemInput('  Brot  ')).toEqual({ name: 'Brot', amount: null, unit: null })
    expect(parseItemInput('   ')).toBeNull()
  })
  it('Zahl im Namen bleibt Name', () => {
    expect(parseItemInput('7 Up')).toEqual({ name: 'Up', amount: 7, unit: null })
    expect(parseItemInput('Mehl Type 405')).toEqual({ name: 'Mehl Type 405', amount: null, unit: null })
  })
})

describe('aisleFor', () => {
  it('ordnet häufige Zutaten zu', () => {
    expect(aisleFor('Kirschtomaten')).toBe('obst_gemuese')
    expect(aisleFor('Rote Zwiebel')).toBe('obst_gemuese')
    expect(aisleFor('Feta')).toBe('kuehlregal')
    expect(aisleFor('Milch')).toBe('kuehlregal')
    expect(aisleFor('Hähnchenbrust')).toBe('fleisch_fisch')
    expect(aisleFor('Spülmittel')).toBe('drogerie')
    expect(aisleFor('Olivenöl')).toBe('gewuerze')
    expect(aisleFor('Eier')).toBe('kuehlregal')
  })
  it('Spezielles vor Allgemeinem', () => {
    expect(aisleFor('Kokosmilch')).toBe('trockenwaren')
    expect(aisleFor('Paprikapulver')).toBe('gewuerze')
    expect(aisleFor('Passierte Tomaten')).toBe('trockenwaren')
    expect(aisleFor('TK-Erbsen')).toBe('tiefkuehl')
    expect(aisleFor('Zahnpasta')).toBe('drogerie')
  })
  it('„Ei“ nur als ganzes Wort', () => {
    expect(aisleFor('Eisbergsalat')).toBe('obst_gemuese')
    expect(aisleFor('Weißwein')).toBe('getraenke')
  })
  it('Unbekanntes landet in Sonstiges', () => {
    expect(aisleFor('Geschenkpapier')).toBe('sonstiges')
  })
  it('gemerkte Zuordnung gewinnt', () => {
    expect(aisleFor('Feta', { feta: 'sonstiges' })).toBe('sonstiges')
  })
})

describe('sumContributions', () => {
  it('2 x 200 g Mehl = 400 g', () => {
    expect(sumContributions([{ amount: 200, list_recipe_id: 'a' }, { amount: 200, list_recipe_id: 'b' }])).toBe(400)
  })
  it('Handeintrag ohne Menge zählt nicht mit', () => {
    expect(sumContributions([{ amount: null, list_recipe_id: null }, { amount: 2, list_recipe_id: 'a' }])).toBe(2)
    expect(sumContributions([{ amount: null, list_recipe_id: null }])).toBeNull()
  })
  it('negative Korrektur von Hand', () => {
    expect(sumContributions([{ amount: 400, list_recipe_id: 'a' }, { amount: -100, list_recipe_id: null }])).toBe(300)
  })
  it('keine Rundungsfehler', () => {
    expect(sumContributions([{ amount: 0.1, list_recipe_id: 'a' }, { amount: 0.2, list_recipe_id: 'b' }])).toBe(0.3)
  })
})

describe('groupItems', () => {
  const item = (name: string, aisle: string, checked = false, checked_at: string | null = null) => ({ name, aisle, checked, checked_at })
  it('Gänge in Ladenreihenfolge, Erledigte unten', () => {
    const { groups, done } = groupItems([
      item('Milch', 'kuehlregal'), item('Zwiebel', 'obst_gemuese'), item('Apfel', 'obst_gemuese'),
      item('Gnocchi', 'kuehlregal', true, '2026-12-16T10:00'), item('Feta', 'kuehlregal', true, '2026-12-16T11:00'),
    ])
    expect(groups.map((g) => g.label)).toEqual(['Obst und Gemüse', 'Kühlregal'])
    expect(groups[0].items.map((i) => i.name)).toEqual(['Apfel', 'Zwiebel'])
    expect(done.map((i) => i.name)).toEqual(['Feta', 'Gnocchi'])
  })
})

describe('skipOnList', () => {
  it('Wasser kommt nicht auf die Liste', () => {
    expect(skipOnList('Wasser')).toBe(true)
    expect(skipOnList('lauwarmes Wasser')).toBe(true)
    expect(skipOnList('Mineralwasser')).toBe(false)
  })
  it('lässt Gewürze und Nudelwasser weg', () => {
    for (const n of ['Salz', 'Pfeffer, frisch gemahlen', 'Salz und Pfeffer', 'Salz nach Geschmack', 'Paprikapulver', 'geräuchertes Paprikapulver',
      'Chiliflocken', 'Kreuzkümmel', 'Zimt', 'Muskatnuss', 'Oregano', 'Knoblauchpulver', 'Kräutersalz', 'Hähnchengewürz', 'Italienische Kräuter',
      'Nudelwasser', 'etwas Nudelwasser', 'Pastawasser', 'Backpulver']) expect(skipOnList(n), n).toBe(true)
  })
  it('behält frische Kräuter und normale Zutaten', () => {
    for (const n of ['Basilikum', 'Petersilie', 'Paprika', 'rote Paprika', 'Chili', 'Ingwer', 'Kakaopulver', 'Zucker', 'Pfefferminztee', 'Spinat', 'Knoblauch'])
      expect(skipOnList(n), n).toBe(false)
  })
})

describe('listName', () => {
  it('macht aus Einzahl und Mehrzahl denselben Namen', () => {
    expect(listName('Zwiebel')).toBe('Zwiebeln')
    expect(listName('Zwiebeln')).toBe('Zwiebeln')
    expect(listName('Ei')).toBe('Eier')
    expect(listName('Eier')).toBe('Eier')
    expect(listName('Tomate')).toBe('Tomaten')
    expect(listName('Apfel')).toBe('Äpfel')
  })
  it('wirkt am Wortende und behält Beiwörter', () => {
    expect(listName('rote Zwiebel')).toBe('rote Zwiebeln')
    expect(listName('Kirschtomate')).toBe('Kirschtomaten')
    expect(listName('Frühlingszwiebel')).toBe('Frühlingszwiebeln')
    expect(listName('Knoblauchzehe')).toBe('Knoblauchzehen')
  })
  it('ignoriert Größe und Frische', () => {
    expect(listName('große Zwiebel')).toBe('Zwiebeln')
    expect(listName('1 kleine Zwiebel'.slice(2))).toBe('Zwiebeln')
    expect(listName('mittelgroße Zwiebeln')).toBe('Zwiebeln')
    expect(listName('frische Petersilie')).toBe('Petersilie')
    expect(listName('große rote Zwiebel')).toBe('rote Zwiebeln')
    expect(listName('reife Tomate')).toBe('Tomaten')
  })
  it('lässt alles andere in Ruhe', () => {
    expect(listName('Mehl')).toBe('Mehl')
    expect(listName('Brei')).toBe('Brei')
    expect(listName('Mangold')).toBe('Mangold')
    expect(listName('Tomatenmark')).toBe('Tomatenmark')
    expect(listName('Eigelb')).toBe('Eigelb')
    expect(listName('Spülmittel')).toBe('Spülmittel')
  })
})

describe('defaultUnit', () => {
  it('gibt Flüssigem ml und Abgewogenem g', () => {
    expect(defaultUnit('Milch')).toBe('ml')
    expect(defaultUnit('Hafermilch')).toBe('ml')
    expect(defaultUnit('Olivenöl')).toBe('ml')
    expect(defaultUnit('Kochsahne')).toBe('ml')
    expect(defaultUnit('Mehl')).toBe('g')
    expect(defaultUnit('Vollkornmehl')).toBe('g')
    expect(defaultUnit('Frischkäse')).toBe('g')
    expect(defaultUnit('Rinderhack')).toBe('g')
  })
  it('lässt Gezähltes ohne Einheit', () => {
    expect(defaultUnit('Eier')).toBeNull()
    expect(defaultUnit('Zwiebeln')).toBeNull()
    expect(defaultUnit('Spülmittel')).toBeNull()
    expect(defaultUnit('Zahnpasta')).toBeNull()
    expect(defaultUnit('Paprika')).toBeNull()
  })
})
