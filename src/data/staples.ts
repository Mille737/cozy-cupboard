export type StapleItem = {
  id: string
  name: string
}

export type StapleCategory = {
  id: string
  label: string
  accent: string
  items: StapleItem[]
}

export const PALETTE = {
  frozenWater: '#b6e2dd',
  teaGreen: '#c8ddbb',
  custard: '#fbdf9d',
  peachGlow: '#fbc99d',
  powderBlush: '#fbb39d',
} as const

export const CATEGORY_ACCENTS = [
  PALETTE.teaGreen,
  PALETTE.powderBlush,
  PALETTE.frozenWater,
  PALETTE.custard,
  PALETTE.peachGlow,
]

export const DEFAULT_CATEGORY_ACCENTS: Record<string, string> = {
  produce: PALETTE.teaGreen,
  condiments: PALETTE.powderBlush,
  fridge: PALETTE.frozenWater,
  baking: PALETTE.custard,
  grains: PALETTE.peachGlow,
  canned: PALETTE.peachGlow,
  freezer: PALETTE.frozenWater,
  household: PALETTE.powderBlush,
}

const LEGACY_ACCENTS: Record<string, string> = {
  '#7c9a6a': PALETTE.teaGreen,
  '#c46a3a': PALETTE.powderBlush,
  '#6a8aa8': PALETTE.frozenWater,
  '#c28a4a': PALETTE.custard,
  '#b08968': PALETTE.peachGlow,
  '#a35d4a': PALETTE.peachGlow,
  '#6d8b9c': PALETTE.frozenWater,
  '#7a6a8a': PALETTE.powderBlush,
  '#8b4e2f': PALETTE.powderBlush,
  '#e9e5af': PALETTE.custard,
  '#fba09d': PALETTE.powderBlush,
}

export function refreshAccent(id: string, accent: string) {
  return (
    DEFAULT_CATEGORY_ACCENTS[id] ??
    LEGACY_ACCENTS[accent.toLowerCase()] ??
    (accent || PALETTE.peachGlow)
  )
}

const SEED: Array<{ id: string; label: string; accent: string; items: string[] }> = [
  {
    id: 'produce',
    label: 'Produce',
    accent: DEFAULT_CATEGORY_ACCENTS.produce,
    items: [
      'Onions',
      'Garlic',
      'Potatoes',
      'Lemon',
      'Tomatoes',
      'Carrots',
      'Cucumber',
      'Bananas',
      'Broccoli',
    ],
  },
  {
    id: 'condiments',
    label: 'Condiments',
    accent: DEFAULT_CATEGORY_ACCENTS.condiments,
    items: [
      'Ketchup',
      'Mayo',
      'Mustard',
      'Jam',
      'Pesto',
      'Remoulade',
      'Ristede løg',
      'Oil',
      'Vinegar',
      'Pickles',
    ],
  },
  {
    id: 'fridge',
    label: 'Fridge & Dairy',
    accent: DEFAULT_CATEGORY_ACCENTS.fridge,
    items: [
      'Milk',
      'Butter',
      'Eggs',
      'Greek Yogurt',
      'Gouda',
      'Parmesan',
      'Cream cheese',
      'Pålægschokolade',
    ],
  },
  {
    id: 'baking',
    label: 'Baking',
    accent: DEFAULT_CATEGORY_ACCENTS.baking,
    items: [
      'Flour',
      'Sugar',
      'Baking powder',
      'Baking soda',
      'Maple syrup',
      'Vanilla extract',
      'Yeast',
    ],
  },
  {
    id: 'grains',
    label: 'Grains & Pasta',
    accent: DEFAULT_CATEGORY_ACCENTS.grains,
    items: [
      'Spaghetti',
      'Pasta',
      'Rice',
      'Oats',
      'Tortillas',
      'Bread',
      'Cornflakes',
      'Noodles',
    ],
  },
  {
    id: 'canned',
    label: 'Canned Goods',
    accent: DEFAULT_CATEGORY_ACCENTS.canned,
    items: [
      'Tomatoes',
      'Tomato purée',
      'Black beans',
      'Corn',
      'Tuna',
      'Makrel',
      'Pineapple',
      'Coconut milk',
    ],
  },
  {
    id: 'freezer',
    label: 'Freezer',
    accent: DEFAULT_CATEGORY_ACCENTS.freezer,
    items: [
      'Veggies & Fruit',
      'Pizza',
      'Bagels',
      'Fries',
      'Garlic bread',
      'Soup',
    ],
  },
  {
    id: 'household',
    label: 'Household',
    accent: DEFAULT_CATEGORY_ACCENTS.household,
    items: [
      'Toilet paper',
      'Paper towels',
      'Soap',
      'Toothpaste',
      'Trash bags',
      'Dish soap',
      'Laundry detergent',
    ],
  },
]

export function defaultCategories(): StapleCategory[] {
  return SEED.map((category) => ({
    id: category.id,
    label: category.label,
    accent: category.accent,
    items: category.items.map((name) => ({
      id: `${category.id}:${name}`,
      name,
    })),
  }))
}

export function defaultStock(categories = defaultCategories()): Record<string, boolean> {
  const stock: Record<string, boolean> = {}
  for (const category of categories) {
    for (const item of category.items) {
      stock[item.id] = true
    }
  }
  return stock
}

export function nextAccent(count: number) {
  return CATEGORY_ACCENTS[count % CATEGORY_ACCENTS.length]
}

export function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const nextIndex = index + direction
  if (nextIndex < 0 || nextIndex >= list.length) return list
  const copy = [...list]
  const [entry] = copy.splice(index, 1)
  copy.splice(nextIndex, 0, entry)
  return copy
}
