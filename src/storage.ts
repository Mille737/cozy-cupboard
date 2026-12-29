import {
  defaultCategories,
  defaultStock,
  refreshAccent,
  type StapleCategory,
  type StapleItem,
} from './data/staples'
import type { HouseholdSession } from './cloud'

export type ExtraItem = {
  id: string
  name: string
}

export type DinnerIdea = {
  id: string
  title: string
  notes: string
}

export type TodoItem = {
  id: string
  text: string
  done: boolean
}

export type TodoList = {
  id: string
  name: string
  accent: string
  items: TodoItem[]
}

export type CupboardState = {
  categories: StapleCategory[]
  inStock: Record<string, boolean>
  extras: ExtraItem[]
  dinners: DinnerIdea[]
  todoLists: TodoList[]
  /** Section ids that are open; missing ids stay collapsed. */
  expanded: string[]
}

const KEY = 'cozy-cupboard:v2'
const LEGACY_KEY = 'cozy-cupboard:v1'
const HOUSEHOLD_KEY = 'cozy-cupboard:household'
const SESSION_KEY = 'cozy-cupboard:session'

export function emptyState(): CupboardState {
  return {
    categories: defaultCategories(),
    inStock: defaultStock(),
    extras: [],
    dinners: [],
    todoLists: [],
    expanded: [],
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

function asExpanded(
  parsed: Partial<CupboardState> & { collapsed?: unknown },
  categories: StapleCategory[],
): string[] {
  if (Array.isArray(parsed.expanded)) {
    return parsed.expanded.filter((id): id is string => typeof id === 'string')
  }
  // Legacy: `collapsed` listed folded ids; empty meant everything open.
  // New default is everything folded, so only preserve partial fold prefs.
  if (Array.isArray(parsed.collapsed) && parsed.collapsed.length > 0) {
    const folded = new Set(
      parsed.collapsed.filter((id): id is string => typeof id === 'string'),
    )
    return categories.map((category) => category.id).filter((id) => !folded.has(id))
  }
  return []
}

function asTodoLists(value: unknown): TodoList[] {
  if (!Array.isArray(value)) return []
  const lists: TodoList[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Partial<TodoList>
    if (typeof row.id !== 'string' || typeof row.name !== 'string') continue
    const items: TodoItem[] = Array.isArray(row.items)
      ? row.items.flatMap((item) => {
          if (!item || typeof item !== 'object') return []
          const todo = item as Partial<TodoItem>
          if (typeof todo.id !== 'string' || typeof todo.text !== 'string') return []
          return [{ id: todo.id, text: todo.text, done: Boolean(todo.done) }]
        })
      : []
    lists.push({
      id: row.id,
      name: row.name,
      accent: refreshAccent(row.id, typeof row.accent === 'string' ? row.accent : ''),
      items,
    })
  }
  return lists
}

export function normalizeState(
  parsed: (Partial<CupboardState> & { collapsed?: unknown }) | null | undefined,
): CupboardState {
  const fallback = emptyState()
  if (!parsed) return fallback
  const categories = asCategories(parsed.categories) ?? fallback.categories
  return {
    categories,
    inStock: { ...defaultStock(categories), ...parsed.inStock },
    extras: Array.isArray(parsed.extras) ? parsed.extras : [],
    dinners: Array.isArray(parsed.dinners) ? parsed.dinners : [],
    todoLists: asTodoLists(parsed.todoLists),
    expanded: asExpanded(parsed, categories),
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

export function loadSession(): HouseholdSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<HouseholdSession>
    if (
      typeof parsed.id !== 'string' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.accessToken !== 'string'
    ) {
      return null
    }
    return {
      id: parsed.id,
      name: parsed.name,
      accessToken: parsed.accessToken,
    }
  } catch {
    return null
  }
}

export function saveSession(session: HouseholdSession) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  localStorage.setItem(HOUSEHOLD_KEY, session.id)
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY)
  localStorage.removeItem(HOUSEHOLD_KEY)
}

export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}
