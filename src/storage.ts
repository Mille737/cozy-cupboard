import {
  defaultCategories,
  defaultStock,
  refreshAccent,
  type StapleCategory,
  type StapleItem,
} from './data/staples'

export type ExtraItem = {
  id: string
  name: string
}

export type DinnerIdea = {
  id: string
  title: string
  notes: string
}

export type CupboardState = {
  categories: StapleCategory[]
  inStock: Record<string, boolean>
  extras: ExtraItem[]
  dinners: DinnerIdea[]
  collapsed: string[]
}

const KEY = 'cozy-cupboard:v2'
const LEGACY_KEY = 'cozy-cupboard:v1'
const HOUSEHOLD_KEY = 'cozy-cupboard:household'

export function emptyState(): CupboardState {
  return {
    categories: defaultCategories(),
    inStock: defaultStock(),
    extras: [],
    dinners: [],
    collapsed: [],
  }
}

function asCategories(value: unknown): StapleCategory[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  const categories: StapleCategory[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Partial<StapleCategory>
    if (typeof row.id !== 'string' || typeof row.label !== 'string') continue
    const items: StapleItem[] = Array.isArray(row.items)
      ? row.items.flatMap((item) => {
          if (!item || typeof item !== 'object') return []
          const staple = item as Partial<StapleItem>
          if (typeof staple.id !== 'string' || typeof staple.name !== 'string') return []
          return [{ id: staple.id, name: staple.name }]
        })
      : []
    categories.push({
      id: row.id,
      label: row.label,
      accent: refreshAccent(row.id, typeof row.accent === 'string' ? row.accent : ''),
      items,
    })
  }
  return categories.length ? categories : null
}

export function normalizeState(parsed: Partial<CupboardState> | null | undefined): CupboardState {
  const fallback = emptyState()
  if (!parsed) return fallback
  const categories = asCategories(parsed.categories) ?? fallback.categories
  return {
    categories,
    inStock: { ...defaultStock(categories), ...parsed.inStock },
    extras: Array.isArray(parsed.extras) ? parsed.extras : [],
    dinners: Array.isArray(parsed.dinners) ? parsed.dinners : [],
    collapsed: Array.isArray(parsed.collapsed)
      ? parsed.collapsed.filter((id): id is string => typeof id === 'string')
      : [],
  }
}

export function loadState(): CupboardState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY)
    if (!raw) return emptyState()
    return normalizeState(JSON.parse(raw) as Partial<CupboardState>)
  } catch {
    return emptyState()
  }
}

export function saveState(state: CupboardState) {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function getOrCreateHouseholdId() {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('h')?.trim()
    if (fromUrl) {
      localStorage.setItem(HOUSEHOLD_KEY, fromUrl)
      const clean = new URL(window.location.href)
      clean.searchParams.delete('h')
      window.history.replaceState({}, '', clean.pathname + clean.hash)
      return fromUrl
    }
    const existing = localStorage.getItem(HOUSEHOLD_KEY)
    if (existing) return existing
    const created =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : uid()
    localStorage.setItem(HOUSEHOLD_KEY, created)
    return created
  } catch {
    return uid()
  }
}

export function householdShareUrl(householdId: string) {
  const url = new URL(window.location.href)
  url.searchParams.set('h', householdId)
  return url.toString()
}

export function setHouseholdId(id: string) {
  const trimmed = id.trim()
  if (!trimmed) return
  localStorage.setItem(HOUSEHOLD_KEY, trimmed)
}

export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
