// Beispieldaten für die README-Screenshots. Keine echten Nutzerdaten.
// Bis auf den Auflauf (aus dem eigenen Rezeptbuch, Bild aus dem verlinkten Video) selbst geschriebene Rezepte.
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString()

export const USER = { id: 'demo-user', email: 'demo@example.com' }
export const HOUSEHOLD = { id: 'demo-household', name: 'Unser Haushalt' }
export const MEMBERS = [
  { user_id: 'demo-user', display_name: 'Max' },
  { user_id: 'demo-partner', display_name: 'Lea' },
]

export const CATEGORIES = [
  ['c-haupt', 'Hauptgericht'], ['c-veggie', 'Vegetarisch'], ['c-schnell', 'Schnell'],
  ['c-frueh', 'Frühstück'], ['c-backen', 'Backen'], ['c-suppe', 'Suppe'], ['c-kartoffeln', 'Kartoffeln'], ['c-fisch', 'Fisch'],
].map(([id, name], position) => ({ id, name, position }))

const ing = (amount, unit, name, note = null) => ({ amount, unit, name, note })

const RECIPES_SRC = [
  {
    id: 'r-auflauf', title: 'Kartoffel-Spinat-Auflauf mit Fischstäbchen', servings: 4, is_favorite: true,
    image_path: 'demo/kartoffel-spinat-auflauf.jpg', source_url: 'https://vm.tiktok.com/ZGd4vAmLN/',
    oven_temp: 200, oven_min: 20,
    cats: ['c-kartoffeln', 'c-fisch'],
    ingredients: [
      ing(1, 'kg', 'Kartoffeln'), ing(200, 'ml', 'Rama Cremefine 7 %'), ing(400, 'g', 'TK-Rahmspinat'), ing(14, 'Stück', 'Fischstäbchen'),
      ing(100, 'g', 'Light Gouda Streukäse'), ing(null, null, 'Salz'), ing(null, null, 'Pfeffer'), ing(null, null, 'Muskat'), ing(1, null, 'Zitrone', 'optional'),
    ],
    steps: [
      'Kartoffeln kochen, in eine Auflaufform geben und grob stampfen.',
      'TK-Rahmspinat darüber verteilen und mit Salz, Pfeffer und Muskat würzen.',
      'Light-Streukäse darübergeben und die Fischstäbchen darauf verteilen.',
      'Rama Cremefine darübergeben und alles für ca. 20 Minuten bei 200 °C in den Ofen geben.',
      'Wer mag, gibt anschließend noch etwas Zitronensaft darüber.',
    ],
  },
  {
    id: 'r-gnocchi', title: 'Ofen-Gnocchi mit Tomaten und Feta', servings: 2, is_favorite: true,
    prep_min: 10, cook_min: 25, oven_temp: 200, oven_mode: 'umluft', oven_rack: 'mitte', oven_min: 25,
    cats: ['c-haupt', 'c-veggie', 'c-schnell'],
    ingredients: [
      ing(500, 'g', 'Gnocchi', 'aus dem Kühlregal'), ing(250, 'g', 'Kirschtomaten'), ing(200, 'g', 'Feta'),
      ing(1, null, 'Zwiebel', 'rot'), ing(2, 'Zehe', 'Knoblauch'), ing(2, 'EL', 'Olivenöl'), ing(1, 'TL', 'Oregano', 'getrocknet'),
      ing(null, null, 'Basilikum', 'zum Servieren'),
    ],
    steps: [
      'Backofen auf 200 °C Umluft vorheizen.',
      'Tomaten halbieren, Zwiebel in Spalten schneiden und Knoblauch fein hacken.',
      'Gnocchi, Tomaten, Zwiebel und Knoblauch mit Olivenöl und Oregano in einer Auflaufform mischen.',
      'Feta im Ganzen in die Mitte legen und alles 25 Minuten backen.',
      'Feta zerdrücken, unterrühren und mit Basilikum servieren.',
    ],
  },
  {
    id: 'r-orzo', title: 'Zitronen-Orzo mit Spinat', servings: 2, is_favorite: false,
    prep_min: 5, cook_min: 15, cats: ['c-haupt', 'c-veggie', 'c-schnell'],
    ingredients: [ing(200, 'g', 'Orzo'), ing(100, 'g', 'Babyspinat'), ing(1, null, 'Zitrone', 'Abrieb und Saft'), ing(500, 'ml', 'Gemüsebrühe'), ing(40, 'g', 'Parmesan')],
    steps: ['Orzo in der Brühe garen, bis sie fast aufgesogen ist.', 'Spinat unterheben und zusammenfallen lassen.', 'Mit Zitrone und Parmesan abschmecken.'],
  },
  {
    id: 'r-shakshuka', title: 'Shakshuka', servings: 2, is_favorite: true,
    prep_min: 10, cook_min: 20, cats: ['c-frueh', 'c-veggie'],
    ingredients: [ing(4, null, 'Ei'), ing(400, 'g', 'Tomaten', 'aus der Dose'), ing(1, null, 'Paprika', 'rot'), ing(1, null, 'Zwiebel'), ing(1, 'TL', 'Kreuzkümmel')],
    steps: ['Zwiebel und Paprika anbraten.', 'Tomaten und Gewürze zugeben, 10 Minuten köcheln.', 'Mulden formen, Eier hineingeben und zugedeckt stocken lassen.'],
  },
  {
    id: 'r-kuerbis', title: 'Kürbissuppe mit Ingwer', servings: 4, is_favorite: false,
    prep_min: 15, cook_min: 25, cats: ['c-suppe', 'c-veggie'],
    ingredients: [ing(1, 'kg', 'Hokkaido'), ing(1, null, 'Zwiebel'), ing(20, 'g', 'Ingwer'), ing(400, 'ml', 'Kokosmilch'), ing(600, 'ml', 'Gemüsebrühe')],
    steps: ['Kürbis würfeln, Zwiebel und Ingwer hacken.', 'Alles anschwitzen, mit Brühe aufgießen und weich kochen.', 'Kokosmilch zugeben und fein pürieren.'],
  },
  {
    id: 'r-bananenbrot', title: 'Bananenbrot', servings: 12, is_favorite: false,
    prep_min: 15, oven_temp: 175, oven_mode: 'ober_unterhitze', oven_rack: 'mitte', oven_min: 55, cats: ['c-backen', 'c-frueh'],
    ingredients: [ing(3, null, 'Banane', 'sehr reif'), ing(250, 'g', 'Mehl'), ing(80, 'g', 'Zucker'), ing(2, null, 'Ei'), ing(80, 'ml', 'Öl'), ing(1, 'Pck', 'Backpulver')],
    steps: ['Bananen zerdrücken.', 'Mit den übrigen Zutaten zu einem Teig verrühren.', 'In eine Kastenform füllen und backen.'],
  },
  {
    id: 'r-oats', title: 'Overnight Oats mit Beeren', servings: 1, is_favorite: false,
    prep_min: 5, rest_min: 480, cats: ['c-frueh', 'c-schnell'],
    ingredients: [ing(50, 'g', 'Haferflocken'), ing(150, 'ml', 'Milch'), ing(100, 'g', 'Joghurt'), ing(80, 'g', 'Beeren')],
    steps: ['Haferflocken, Milch und Joghurt verrühren.', 'Über Nacht in den Kühlschrank stellen.', 'Mit Beeren servieren.'],
  },
  {
    id: 'r-curry', title: 'Rotes Linsen-Curry', servings: 4, is_favorite: true,
    prep_min: 10, cook_min: 25, cats: ['c-haupt', 'c-veggie'],
    ingredients: [ing(250, 'g', 'rote Linsen'), ing(400, 'ml', 'Kokosmilch'), ing(2, 'EL', 'Currypaste'), ing(1, null, 'Zwiebel'), ing(200, 'g', 'Reis')],
    steps: ['Zwiebel und Currypaste anrösten.', 'Linsen, Kokosmilch und Wasser zugeben und 20 Minuten köcheln.', 'Mit Reis servieren.'],
  },
  {
    id: 'r-halloumi', title: 'Ofengemüse mit Halloumi', servings: 2, is_favorite: false,
    oven_temp: 220, oven_mode: 'umluft', oven_min: 30, cats: ['c-haupt', 'c-veggie'],
    ingredients: [ing(1, null, 'Süßkartoffel'), ing(1, null, 'Zucchini'), ing(1, null, 'Paprika'), ing(225, 'g', 'Halloumi')],
    steps: ['Gemüse in Stücke schneiden und mit Öl mischen.', 'Halloumi dazulegen und backen.'],
  },
  {
    id: 'r-pfannkuchen', title: 'Pfannkuchen', servings: 4, is_favorite: false,
    cats: ['c-frueh'],
    ingredients: [ing(250, 'g', 'Mehl'), ing(500, 'ml', 'Milch'), ing(3, null, 'Ei'), ing(1, 'Prise', 'Salz')],
    steps: ['Alles zu einem glatten Teig verrühren.', 'Portionsweise in einer Pfanne ausbacken.'],
  },
]

export const RECIPE_ROWS = RECIPES_SRC.map((r, i) => ({
  id: r.id, title: r.title, servings: r.servings, image_path: r.image_path ?? null, source_url: r.source_url ?? null,
  prep_min: r.prep_min ?? null, cook_min: r.cook_min ?? null, rest_min: r.rest_min ?? null,
  oven_temp: r.oven_temp ?? null, oven_mode: r.oven_mode ?? null, oven_rack: r.oven_rack ?? null, oven_min: r.oven_min ?? null,
  steps: r.steps, is_favorite: r.is_favorite, created_at: ago(i * 30),
  recipe_ingredient: r.ingredients.map((x, position) => ({ position, ...x })),
  recipe_category: r.cats.map((category_id) => ({ category_id })),
}))

// ── Einkaufsliste ───────────────────────────────────────────────────────────
export const LISTS = [
  { id: 'l-food', name: 'Einkaufsliste', kind: 'lebensmittel', position: 0 },
  { id: 'l-drogerie', name: 'Drogerie', kind: 'custom', position: 100 },
]
export const LIST_RECIPES = [
  { id: 'lr-gnocchi', list_id: 'l-food', recipe_id: 'r-gnocchi', recipe_title: 'Ofen-Gnocchi mit Tomaten und Feta', servings: 4, added_by: 'demo-user' },
  { id: 'lr-shakshuka', list_id: 'l-food', recipe_id: 'r-shakshuka', recipe_title: 'Shakshuka', servings: 2, added_by: 'demo-partner' },
]
const item = (id, name, unit, aisle, contributions, checked = null) => ({
  id, list_id: 'l-food', name, unit, aisle, checked: !!checked, checked_by: checked, checked_at: checked ? ago(0.2) : null,
  created_at: ago(2), item_contribution: contributions,
})
const fromRecipe = (lr, amount, by = 'demo-user') => ({ amount, list_recipe_id: lr, created_by: by })
const manual = (amount, by) => ({ amount, list_recipe_id: null, created_by: by })
export const ITEMS = [
  item('i2', 'Zwiebeln', null, 'obst_gemuese', [fromRecipe('lr-gnocchi', 2), fromRecipe('lr-shakshuka', 1, 'demo-partner')]),
  item('i6', 'Eier', null, 'kuehlregal', [fromRecipe('lr-shakshuka', 4, 'demo-partner')]),
  item('i7', 'Hafermilch', 'ml', 'kuehlregal', [manual(1000, 'demo-partner')]),
  item('i10', 'Knoblauch', 'Zehe', 'obst_gemuese', [fromRecipe('lr-gnocchi', 4)], 'demo-partner'),
  item('i4', 'Gnocchi', 'g', 'kuehlregal', [fromRecipe('lr-gnocchi', 1000)], 'demo-user'),
  { ...item('i12', 'Zahnpasta', null, 'drogerie', [manual(null, 'demo-user')]), list_id: 'l-drogerie' },
]

// ── Einlesen: Ergebnis der Edge Function ────────────────────────────────────
export const EXTRACT_TEXT = `Cremige Pilz-Pasta für 2
250 g Tagliatelle
300 g braune Champignons
1 Schalotte
200 ml Kochsahne
30 g Parmesan
Petersilie

Pilze in Scheiben schneiden und scharf anbraten. Schalotte dazu, mit Sahne ablöschen und 5 Minuten einköcheln. Mit der Pasta und Parmesan mischen. Zubereitung insgesamt ca. 20 Minuten.`

export const EXTRACT_RESULT = {
  recipe: {
    title: 'Cremige Pilz-Pasta', servings: 2, prep_min: null, cook_min: 20, rest_min: null,
    oven_temp: null, oven_mode: null, oven_rack: null, oven_min: null,
    ingredients: [
      ing(250, 'g', 'Tagliatelle'), ing(300, 'g', 'Champignons', 'braun'), ing(1, null, 'Schalotte'),
      ing(200, 'ml', 'Kochsahne'), ing(30, 'g', 'Parmesan'), ing(null, null, 'Petersilie'),
    ],
    steps: [
      'Pilze in Scheiben schneiden und scharf anbraten.',
      'Schalotte dazugeben, mit Sahne ablöschen und 5 Minuten einköcheln lassen.',
      'Mit der Pasta und dem Parmesan mischen.',
    ],
  },
}
