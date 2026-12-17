/**
 * Einkaufsliste ohne Datenbank: Einheiten vereinheitlichen, Eingaben lesen,
 * Supermarkt-Gänge zuordnen, Beiträge zusammenrechnen, sortieren.
 */
import { normalizeUnit, parseAmount } from './units'

// ── Einheiten ───────────────────────────────────────────────────────────────

/**
 * Grundeinheit für die Liste: kg → g, l → ml, ohne Einheit → Stück.
 * So ergeben "1 kg Mehl" und "200 g Mehl" eine Zeile mit 1,2 kg.
 */
export function toBase(amount: number | null, unit: string | null): { amount: number | null; unit: string | null } {
  const u = normalizeUnit(unit)
  // Ohne Einheit zählt als Stück, damit "Spülmittel" und "2 Spülmittel" eine Zeile werden.
  if (amount == null || !isFinite(amount)) return { amount: null, unit: u ?? 'Stück' }
  if (u === 'kg') return { amount: amount * 1000, unit: 'g' }
  if (u === 'l') return { amount: amount * 1000, unit: 'ml' }
  if (!u) return { amount, unit: 'Stück' }
  return { amount, unit: u }
}

/** Kommt nicht auf die Liste: Wasser aus der Leitung. */
const SKIP = new Set(['wasser', 'warmes wasser', 'kaltes wasser', 'heißes wasser', 'lauwarmes wasser', 'leitungswasser', 'eiswasser'])

/**
 * Gewürze aus Rezepten kommen auch nicht auf die Liste: die hat man meist da.
 * Frische Kräuter (Basilikum, Petersilie …) bleiben drauf, die kauft man.
 */
const SPICES = [
  'salz', 'meersalz', 'pfeffer', 'paprikapulver', 'paprika edelsüß', 'paprika rosenscharf', 'geräuchertes paprikapulver',
  'chiliflocken', 'chilipulver', 'cayennepfeffer', 'kreuzkümmel', 'cumin', 'kurkuma', 'currypulver', 'curry', 'garam masala',
  'zimt', 'muskat', 'muskatnuss', 'nelken', 'kardamom', 'piment', 'lorbeer', 'lorbeerblatt', 'lorbeerblätter', 'koriander gemahlen',
  'knoblauchpulver', 'zwiebelpulver', 'ingwerpulver', 'oregano', 'getrockneter oregano', 'thymian getrocknet', 'getrockneter thymian',
  'majoran', 'italienische kräuter', 'kräuter der provence', 'gemüsebrühe pulver', 'brühpulver', 'vanillezucker', 'backpulver', 'natron',
]
const SPICE_SUFFIX = ['pulver', 'gewürz', 'gewürzmischung', 'flocken', 'salz', 'pfeffer']

/** Nudelwasser & Co.: entsteht beim Kochen, kauft man nicht. */
const COOKING_WATER = ['nudelwasser', 'pastawasser', 'kochwasser', 'kartoffelwasser', 'salzwasser']

export function skipOnList(name: string) {
  const n = name.trim().toLowerCase()
    .replace(/\(.*?\)/g, '')              // "Salz (Prise)"
    .split(/,| nach /)[0]                   // "Pfeffer, frisch gemahlen", "Salz nach Geschmack"
    .replace(/^(etwas|1 prise|prise|frisch gemahlener|frisch gemahlen|gemahlener|gemahlen|schwarzer|weißer|grobes|gemahlenes)\s+/g, '')
    .trim()
  if (!n) return false
  if (SKIP.has(n) || COOKING_WATER.some((w) => n.includes(w))) return true
  if (/^salz (und|&) pfeffer$/.test(n)) return true
  if (SPICES.includes(n)) return true
  // Zusammengesetzte Wörter wie "Chilipulver", "Hähnchengewürz", "Kräutersalz"
  return n.split(/\s+/).length <= 2 && SPICE_SUFFIX.some((s) => n.endsWith(s)) && !/(kakao|protein|puddingpulver|sahne)/.test(n)
}

// ── Eingabe "500 g Mehl", "Milch 1 l", "2 Zwiebeln", "Spülmittel" ──────────

const NUM = String.raw`(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|\d*[½¼¾⅓⅔⅛]|\d+\s+\d+\s*\/\s*\d+)`
const WORD = String.raw`([A-Za-zÄÖÜäöüß]+\.?)`
const FRONT = new RegExp(String.raw`^${NUM}\s*${WORD}?\s+(.+)$`)
const BACK = new RegExp(String.raw`^(.+?)\s+${NUM}\s*${WORD}?$`)

const isUnit = (w: string | undefined) => !!w && normalizeUnit(w) !== w.trim() || ['g', 'EL', 'TL', 'Stück', 'Zehe', 'Bund', 'Dose', 'Packung', 'Becher', 'Scheibe', 'Tasse', 'Handvoll', 'Prise', 'ml', 'kg', 'l'].includes((w ?? '').trim())

export type ParsedItem = { name: string; amount: number | null; unit: string | null }

export function parseItemInput(input: string): ParsedItem | null {
  const s = input.trim().replace(/\s+/g, ' ')
  if (!s) return null
  const front = s.match(FRONT)
  if (front) {
    const amount = parseAmount(front[1])
    if (amount != null && !isNaN(amount)) {
      if (isUnit(front[2])) return { name: front[3], amount, unit: normalizeUnit(front[2]) }
      return { name: front[2] ? `${front[2]} ${front[3]}` : front[3], amount, unit: null }
    }
  }
  const back = s.match(BACK)
  if (back) {
    const amount = parseAmount(back[2])
    // "Eier 10" ja, "Mehl Type 405" nein: ohne Einheit nur kleine ganze Zahlen hinten.
    const plausible = back[3] !== undefined ? isUnit(back[3]) : amount != null && Number.isInteger(amount) && amount < 100
    if (amount != null && !isNaN(amount) && plausible) {
      return { name: back[1], amount, unit: normalizeUnit(back[3]) }
    }
  }
  return { name: s, amount: null, unit: null }
}

// ── Supermarkt-Gänge ────────────────────────────────────────────────────────

export const AISLES = [
  ['obst_gemuese', 'Obst und Gemüse'],
  ['brot', 'Brot und Backwaren'],
  ['kuehlregal', 'Kühlregal'],
  ['fleisch_fisch', 'Fleisch und Fisch'],
  ['tiefkuehl', 'Tiefkühl'],
  ['trockenwaren', 'Trockenwaren und Konserven'],
  ['gewuerze', 'Gewürze und Öl'],
  ['suesses', 'Süßes und Snacks'],
  ['getraenke', 'Getränke'],
  ['drogerie', 'Drogerie und Haushalt'],
  ['sonstiges', 'Sonstiges'],
] as const

export type Aisle = (typeof AISLES)[number][0]
export const AISLE_LABEL = Object.fromEntries(AISLES) as Record<Aisle, string>
const AISLE_ORDER = Object.fromEntries(AISLES.map(([id], i) => [id, i])) as Record<string, number>

/** Reihenfolge zählt: Spezielles zuerst ("kokosmilch" vor "milch", "paprikapulver" vor "paprika"). */
const KEYWORDS: [string, Aisle][] = [
  ['tiefkühl', 'tiefkuehl'], ['tk-', 'tiefkuehl'], ['tk ', 'tiefkuehl'], ['eiswürfel', 'tiefkuehl'], ['speiseeis', 'tiefkuehl'], ['erbsen tk', 'tiefkuehl'],
  ['zahnpasta', 'drogerie'], ['zahnbürste', 'drogerie'],
  ['kokosmilch', 'trockenwaren'], ['erdnussbutter', 'trockenwaren'], ['tomatenmark', 'trockenwaren'], ['passierte', 'trockenwaren'],
  ['gehackte tomaten', 'trockenwaren'], ['dosentomaten', 'trockenwaren'], ['getrocknete tomaten', 'trockenwaren'], ['kichererbsen', 'trockenwaren'],
  ['kidneybohnen', 'trockenwaren'], ['weiße bohnen', 'trockenwaren'], ['linsen', 'trockenwaren'], ['mais', 'trockenwaren'], ['brühe', 'trockenwaren'], ['fond', 'trockenwaren'],
  ['nudel', 'trockenwaren'], ['pasta', 'trockenwaren'], ['spaghetti', 'trockenwaren'], ['penne', 'trockenwaren'], ['fusilli', 'trockenwaren'], ['lasagne', 'trockenwaren'],
  ['reis', 'trockenwaren'], ['couscous', 'trockenwaren'], ['bulgur', 'trockenwaren'], ['quinoa', 'trockenwaren'], ['haferflocken', 'trockenwaren'], ['müsli', 'trockenwaren'],
  ['mehl', 'trockenwaren'], ['zucker', 'trockenwaren'], ['backpulver', 'trockenwaren'], ['natron', 'trockenwaren'], ['hefe', 'kuehlregal'], ['vanille', 'trockenwaren'],
  ['speisestärke', 'trockenwaren'], ['stärke', 'trockenwaren'], ['kakao', 'trockenwaren'], ['honig', 'trockenwaren'], ['sirup', 'trockenwaren'], ['marmelade', 'trockenwaren'],
  ['nüsse', 'trockenwaren'], ['mandeln', 'trockenwaren'], ['walnüsse', 'trockenwaren'], ['cashew', 'trockenwaren'], ['pinienkerne', 'trockenwaren'], ['sesam', 'trockenwaren'],
  ['kerne', 'trockenwaren'], ['rosinen', 'trockenwaren'], ['sojasauce', 'gewuerze'], ['sojasoße', 'gewuerze'], ['ketchup', 'gewuerze'], ['senf', 'gewuerze'], ['mayo', 'gewuerze'],
  ['essig', 'gewuerze'], ['öl', 'gewuerze'], ['salz', 'gewuerze'], ['pfeffer', 'gewuerze'], ['pulver', 'gewuerze'], ['gewürz', 'gewuerze'], ['curry', 'gewuerze'],
  ['zimt', 'gewuerze'], ['kreuzkümmel', 'gewuerze'], ['kümmel', 'gewuerze'], ['oregano', 'gewuerze'], ['chiliflocken', 'gewuerze'], ['muskat', 'gewuerze'], ['getrocknet', 'gewuerze'],
  ['brötchen', 'brot'], ['toast', 'brot'], ['baguette', 'brot'], ['wraps', 'brot'], ['tortilla', 'brot'], ['brot', 'brot'], ['blätterteig', 'kuehlregal'], ['pizzateig', 'kuehlregal'],
  ['milch', 'kuehlregal'], ['butter', 'kuehlregal'], ['sahne', 'kuehlregal'], ['schmand', 'kuehlregal'], ['crème fraîche', 'kuehlregal'], ['creme fraiche', 'kuehlregal'],
  ['joghurt', 'kuehlregal'], ['quark', 'kuehlregal'], ['skyr', 'kuehlregal'], ['käse', 'kuehlregal'], ['feta', 'kuehlregal'], ['mozzarella', 'kuehlregal'], ['parmesan', 'kuehlregal'],
  ['ricotta', 'kuehlregal'], ['mascarpone', 'kuehlregal'], ['frischkäse', 'kuehlregal'], ['halloumi', 'kuehlregal'], ['ei', 'kuehlregal'], ['tofu', 'kuehlregal'], ['gnocchi', 'kuehlregal'],
  ['hähnchen', 'fleisch_fisch'], ['huhn', 'fleisch_fisch'], ['pute', 'fleisch_fisch'], ['rind', 'fleisch_fisch'], ['schwein', 'fleisch_fisch'], ['hack', 'fleisch_fisch'],
  ['speck', 'fleisch_fisch'], ['schinken', 'fleisch_fisch'], ['wurst', 'fleisch_fisch'], ['salami', 'fleisch_fisch'], ['chorizo', 'fleisch_fisch'], ['lachs', 'fleisch_fisch'],
  ['thunfisch', 'trockenwaren'], ['fisch', 'fleisch_fisch'], ['garnelen', 'fleisch_fisch'], ['fleisch', 'fleisch_fisch'], ['steak', 'fleisch_fisch'],
  ['tomate', 'obst_gemuese'], ['zwiebel', 'obst_gemuese'], ['knoblauch', 'obst_gemuese'], ['kartoffel', 'obst_gemuese'], ['karotte', 'obst_gemuese'], ['möhre', 'obst_gemuese'],
  ['paprika', 'obst_gemuese'], ['zucchini', 'obst_gemuese'], ['aubergine', 'obst_gemuese'], ['gurke', 'obst_gemuese'], ['salat', 'obst_gemuese'], ['spinat', 'obst_gemuese'],
  ['brokkoli', 'obst_gemuese'], ['blumenkohl', 'obst_gemuese'], ['kohl', 'obst_gemuese'], ['lauch', 'obst_gemuese'], ['porree', 'obst_gemuese'], ['sellerie', 'obst_gemuese'],
  ['pilz', 'obst_gemuese'], ['champignon', 'obst_gemuese'], ['kürbis', 'obst_gemuese'], ['süßkartoffel', 'obst_gemuese'], ['avocado', 'obst_gemuese'], ['ingwer', 'obst_gemuese'],
  ['chili', 'obst_gemuese'], ['petersilie', 'obst_gemuese'], ['basilikum', 'obst_gemuese'], ['koriander', 'obst_gemuese'], ['schnittlauch', 'obst_gemuese'], ['minze', 'obst_gemuese'],
  ['dill', 'obst_gemuese'], ['rosmarin', 'obst_gemuese'], ['thymian', 'obst_gemuese'], ['zitrone', 'obst_gemuese'], ['limette', 'obst_gemuese'], ['orange', 'obst_gemuese'],
  ['apfel', 'obst_gemuese'], ['äpfel', 'obst_gemuese'], ['banane', 'obst_gemuese'], ['beeren', 'obst_gemuese'], ['erdbeer', 'obst_gemuese'], ['heidelbeer', 'obst_gemuese'],
  ['himbeer', 'obst_gemuese'], ['birne', 'obst_gemuese'], ['mango', 'obst_gemuese'], ['ananas', 'obst_gemuese'], ['trauben', 'obst_gemuese'], ['frühlingszwiebel', 'obst_gemuese'],
  ['schokolade', 'suesses'], ['kekse', 'suesses'], ['chips', 'suesses'], ['gummibärchen', 'suesses'],
  ['saft', 'getraenke'], ['mineralwasser', 'getraenke'], ['sprudel', 'getraenke'], ['bier', 'getraenke'], ['wein', 'getraenke'], ['cola', 'getraenke'], ['kaffee', 'getraenke'], ['tee', 'getraenke'],
  ['spülmittel', 'drogerie'], ['waschmittel', 'drogerie'], ['klopapier', 'drogerie'], ['toilettenpapier', 'drogerie'], ['küchenrolle', 'drogerie'], ['zahnpasta', 'drogerie'],
  ['shampoo', 'drogerie'], ['duschgel', 'drogerie'], ['seife', 'drogerie'], ['müllbeutel', 'drogerie'], ['alufolie', 'drogerie'], ['backpapier', 'drogerie'], ['frischhaltefolie', 'drogerie'],
  ['schwamm', 'drogerie'], ['reiniger', 'drogerie'],
]

/** "Ei" nur als ganzes Wort, sonst landet "Eisbergsalat" oder "Weißwein" im Kühlregal. */
const WHOLE_WORD = new Set(['ei', 'öl', 'tee', 'mais', 'reis', 'hack', 'fond', 'dill', 'tk '])

/** Gang für eine Zutat. `remembered`: von euch einmal geänderte Zuordnungen (Name klein geschrieben → Gang). */
export function aisleFor(name: string, remembered: Record<string, string> = {}): Aisle {
  const key = name.trim().toLowerCase()
  if (remembered[key] && remembered[key] in AISLE_ORDER) return remembered[key] as Aisle
  const words = key.split(/[\s,()-]+/)
  for (const [kw, aisle] of KEYWORDS) {
    if (WHOLE_WORD.has(kw)) {
      const k = kw.trim()
      if (words.includes(k) || (k === 'ei' && words.includes('eier')) || (k === 'öl' && words.some((w) => w.endsWith('öl')))) return aisle
    } else if (key.includes(kw)) return aisle
  }
  return 'sonstiges'
}

// ── Zusammenrechnen und Sortieren ───────────────────────────────────────────

export type Contribution = { amount: number | null; list_recipe_id: string | null }

/** Summe der Beiträge; null, wenn nichts Zählbares dabei ist (z. B. "Spülmittel"). */
export function sumContributions(cs: Contribution[]): number | null {
  const counted = cs.filter((c) => c.amount != null)
  if (!counted.length) return null
  const sum = counted.reduce((s, c) => s + (c.amount as number), 0)
  return sum > 0 ? Math.round(sum * 1000) / 1000 : null
}

export type SortableItem = { name: string; aisle: string; checked: boolean; checked_at: string | null }

/** Offene nach Gang und Name, darunter Erledigte (zuletzt abgehakt zuerst). */
export function groupItems<T extends SortableItem>(items: T[]) {
  const open = items.filter((i) => !i.checked)
  const done = items.filter((i) => i.checked).sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? ''))
  const groups = new Map<string, T[]>()
  for (const i of [...open].sort((a, b) =>
    (AISLE_ORDER[a.aisle] ?? 99) - (AISLE_ORDER[b.aisle] ?? 99) || a.name.localeCompare(b.name, 'de'))) {
    const g = groups.get(i.aisle) ?? []
    g.push(i)
    groups.set(i.aisle, g)
  }
  return {
    groups: [...groups].map(([aisle, list]) => ({ aisle, label: AISLE_LABEL[aisle as Aisle] ?? 'Sonstiges', items: list })),
    done,
  }
}

// ── Einzahl und Mehrzahl zusammenführen ─────────────────────────────────────

/**
 * Häufige Zutaten, die mal in Einzahl, mal in Mehrzahl in Rezepten stehen.
 * Auf der Liste steht immer die Mehrzahl ("Zwiebeln", "Eier"), so landet beides in einer Zeile.
 * Greift auch am Ende zusammengesetzter Wörter: "Kirschtomate" → "Kirschtomaten".
 */
const PLURALS: [string, string][] = [
  ['zwiebel', 'zwiebeln'], ['tomate', 'tomaten'], ['kartoffel', 'kartoffeln'], ['karotte', 'karotten'], ['möhre', 'möhren'],
  ['zitrone', 'zitronen'], ['limette', 'limetten'], ['orange', 'orangen'], ['banane', 'bananen'], ['apfel', 'äpfel'],
  ['birne', 'birnen'], ['gurke', 'gurken'], ['aubergine', 'auberginen'], ['champignon', 'champignons'], ['pilz', 'pilze'],
  ['schalotte', 'schalotten'], ['chilischote', 'chilischoten'], ['schote', 'schoten'], ['avocado', 'avocados'], ['mango', 'mangos'],
  ['zehe', 'zehen'], ['tortilla', 'tortillas'], ['wrap', 'wraps'], ['nudel', 'nudeln'], ['erbse', 'erbsen'], ['bohne', 'bohnen'],
  ['olive', 'oliven'], ['nuss', 'nüsse'], ['mandel', 'mandeln'], ['beere', 'beeren'], ['dattel', 'datteln'], ['feige', 'feigen'],
  ['paprikaschote', 'paprikaschoten'], ['lauchstange', 'lauchstangen'], ['stange', 'stangen'], ['blatt', 'blätter'],
  ['knolle', 'knollen'], ['rübe', 'rüben'], ['radieschen', 'radieschen'], ['brötchen', 'brötchen'],
]
/** Diese nur als ganzes Wort, sonst würde "Brei" zu "Breier". */
const WHOLE_PLURALS: Record<string, string> = { ei: 'eier' }

/** Größe und Frische ändern nichts am Einkauf: "1 große Zwiebel" ist eine Zwiebel. */
const SIZE_WORDS = /^(?:(?:sehr|ganz)\s+)?(?:groß|klein|mittelgroß|mittel|mittler|frisch|reif|halb|ganz)(?:e|er|es|en)?\s+/i

export function listName(name: string): string {
  let trimmed = name.trim().replace(/\s+/g, ' ')
  while (SIZE_WORDS.test(trimmed) && trimmed.replace(SIZE_WORDS, '').trim()) trimmed = trimmed.replace(SIZE_WORDS, '')
  const m = trimmed.match(/^(.*?)(\S+)$/)
  if (!m) return trimmed
  const [, head, word] = m
  const lower = word.toLowerCase()
  const keep = (plural: string, prefixLen: number) => {
    const prefix = word.slice(0, prefixLen)
    let rest = plural
    // Groß-/Kleinschreibung vom Original übernehmen, wenn die Ersetzung das ganze Wort ist.
    if (!prefix && word[0] === word[0].toUpperCase()) rest = plural[0].toUpperCase() + plural.slice(1)
    return head + prefix + rest
  }
  if (WHOLE_PLURALS[lower]) return keep(WHOLE_PLURALS[lower], 0)
  for (const [singular, plural] of PLURALS) {
    if (lower.endsWith(singular)) return keep(plural, word.length - singular.length)
  }
  return trimmed
}

// ── Passende Einheit, wenn keine angegeben ist ──────────────────────────────

/** Flüssiges in ml (angezeigt ab 1000 als l), Abgewogenes in g (ab 1000 als kg). Gezählt wird der Rest. */
const LIQUID = ['milch', 'sahne', 'saft', 'öl', 'brühe', 'fond', 'essig', 'sirup', 'wein', 'bier', 'wasser', 'limonade', 'cola', 'smoothie', 'drink']
const WEIGHED = [
  'mehl', 'zucker', 'reis', 'nudeln', 'pasta', 'spaghetti', 'penne', 'fusilli', 'tagliatelle', 'orzo', 'gnocchi', 'couscous', 'bulgur', 'quinoa',
  'linsen', 'haferflocken', 'müsli', 'granola', 'quark', 'joghurt', 'skyr', 'käse', 'parmesan', 'feta', 'mozzarella', 'halloumi', 'butter', 'margarine',
  'hack', 'hackfleisch', 'fleisch', 'hähnchen', 'hähnchenbrust', 'lachs', 'thunfisch', 'speck', 'schinken', 'kaffee', 'nüsse', 'mandeln', 'schokolade',
  'kartoffeln', 'tomatenmark', 'salz', 'grieß', 'stärke', 'kakao', 'rosinen', 'spinat', 'erbsen', 'mais', 'beeren', 'trauben',
]

/** Sehen aus wie Lebensmittel, sind aber keine. */
const NOT_WEIGHED = new Set(['zahnpasta', 'zahncreme', 'babyöl', 'körperöl', 'duschöl', 'massageöl'])

/** Einheit für "Milch" oder "Mehl" ohne Angabe; null = einfach zählen (Stück). */
export function defaultUnit(name: string): 'g' | 'ml' | null {
  const last = name.trim().toLowerCase().split(/[\s,()-]+/).filter(Boolean).pop() ?? ''
  if (!last || NOT_WEIGHED.has(last)) return null
  if (LIQUID.some((w) => last.endsWith(w))) return 'ml'
  if (WEIGHED.some((w) => last.endsWith(w))) return 'g'
  return null
}
