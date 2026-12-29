import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  moveItem,
  nextAccent,
  type StapleCategory,
  type StapleItem,
} from './data/staples'
import {
  BasketIcon,
  CategoryIcon,
  ChecklistIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CupboardIcon,
  ForkIcon,
  PencilIcon,
  PlusIcon,
} from './icons'
import {
  cloudConfigured,
  createHousehold,
  fetchCloudState,
  joinHousehold,
  pushCloudState,
  type HouseholdSession,
} from './cloud'
import {
  clearSession,
  loadSession,
  loadState,
  normalizeState,
  saveSession,
  saveState,
  uid,
  type CupboardState,
  type DinnerIdea,
  type ExtraItem,
  type TodoList,
} from './storage'

type Tab = 'cupboard' | 'shop' | 'dinners' | 'todos'

function stateFingerprint(state: CupboardState) {
  return JSON.stringify(state)
}

function App() {
  const [tab, setTab] = useState<Tab>('cupboard')
  const [editing, setEditing] = useState(false)
  const [categories, setCategories] = useState<StapleCategory[]>([])
  const [inStock, setInStock] = useState<Record<string, boolean>>({})
  const [extras, setExtras] = useState<ExtraItem[]>([])
  const [dinners, setDinners] = useState<DinnerIdea[]>([])
  const [todoLists, setTodoLists] = useState<TodoList[]>([])
  const [expanded, setExpanded] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [leavingIds, setLeavingIds] = useState<string[]>([])
  const [session, setSession] = useState<HouseholdSession | null>(() => loadSession())
  const [gateBusy, setGateBusy] = useState(false)
  const [gateError, setGateError] = useState('')
  const skipNextPush = useRef(false)
  const latestState = useRef<CupboardState>(loadState())
  const pushTimer = useRef<number | null>(null)
  const pushInFlight = useRef(false)
  const editingRef = useRef(editing)
  editingRef.current = editing

  function applyCupboard(next: CupboardState, opts?: { skipPush?: boolean }) {
    if (opts?.skipPush) skipNextPush.current = true
    latestState.current = next
    setCategories(next.categories)
    setInStock(next.inStock)
    setExtras(next.extras)
    setDinners(next.dinners)
    setTodoLists(next.todoLists)
    setExpanded(next.expanded)
    saveState(next)
  }

  function isTypingInField() {
    const el = document.activeElement
    if (!el || !(el instanceof HTMLElement)) return false
    const tag = el.tagName
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      el.isContentEditable
    )
  }

  function shouldPauseRemotePull() {
    // Don't clobber in-progress typing, edit mode, or a save that hasn't landed yet.
    return (
      editingRef.current ||
      isTypingInField() ||
      pushInFlight.current ||
      pushTimer.current !== null
    )
  }

  useEffect(() => {
    let cancelled = false

    async function boot() {
      const local = loadState()
      if (!cloudConfigured) {
        if (cancelled) return
        applyCupboard(local, { skipPush: true })
        setReady(true)
        return
      }

      if (!session) {
        if (cancelled) return
        applyCupboard(local, { skipPush: true })
        setReady(true)
        return
      }

      try {
        const remote = await fetchCloudState(session)
        if (cancelled) return
        const next = remote ? normalizeState(remote) : local
        applyCupboard(next, { skipPush: Boolean(remote) })
        if (!remote) {
          await pushCloudState(session, next)
        }
      } catch {
        if (cancelled) return
        applyCupboard(local, { skipPush: true })
      } finally {
        if (!cancelled) setReady(true)
      }
    }

    void boot()
    return () => {
      cancelled = true
    }
  }, [session])

  useEffect(() => {
    if (!ready) return
    const state = { categories, inStock, extras, dinners, todoLists, expanded }
    latestState.current = state
    saveState(state)

    if (!cloudConfigured || !session) return
    if (skipNextPush.current) {
      skipNextPush.current = false
      return
    }

    if (pushTimer.current !== null) {
      window.clearTimeout(pushTimer.current)
    }

    pushTimer.current = window.setTimeout(() => {
      pushTimer.current = null
      pushInFlight.current = true
      void pushCloudState(session, state)
        .catch(() => {})
        .finally(() => {
          pushInFlight.current = false
        })
    }, 500)

    return () => {
      if (pushTimer.current !== null) {
        window.clearTimeout(pushTimer.current)
        pushTimer.current = null
      }
    }
  }, [ready, categories, inStock, extras, dinners, todoLists, expanded, session])

  useEffect(() => {
    if (!cloudConfigured || !session || !ready) return

    let cancelled = false

    async function pullRemote() {
      if (document.visibilityState === 'hidden') return
      if (shouldPauseRemotePull()) return
      try {
        const remote = await fetchCloudState(session!)
        if (cancelled || !remote) return
        if (shouldPauseRemotePull()) return
        const next = normalizeState(remote)
        if (stateFingerprint(next) === stateFingerprint(latestState.current)) return
        applyCupboard(next, { skipPush: true })
      } catch {
        // Keep local edits if the cloud is briefly unreachable.
      }
    }

    const timer = window.setInterval(() => {
      void pullRemote()
    }, 4000)

    const onVisible = () => {
      void pullRemote()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [session, ready])

  async function handleCreateHousehold(name: string, password: string) {
    setGateBusy(true)
    setGateError('')
    try {
      const nextSession = await createHousehold(name, password)
      const local = loadState()
      await pushCloudState(nextSession, local)
      saveSession(nextSession)
      setSession(nextSession)
    } catch (error) {
      setGateError(error instanceof Error ? error.message : 'Could not create household')
    } finally {
      setGateBusy(false)
    }
  }

  async function handleJoinHousehold(name: string, password: string) {
    setGateBusy(true)
    setGateError('')
    try {
      const nextSession = await joinHousehold(name, password)
      const remote = await fetchCloudState(nextSession)
      const next = remote ? normalizeState(remote) : loadState()
      applyCupboard(next, { skipPush: Boolean(remote) })
      if (!remote) await pushCloudState(nextSession, next)
      saveSession(nextSession)
      setSession(nextSession)
    } catch (error) {
      setGateError(error instanceof Error ? error.message : 'Could not join household')
    } finally {
      setGateBusy(false)
    }
  }

  function handleLeaveHousehold() {
    if (!window.confirm('Leave this household on this device? Lists stay saved in the cloud.')) {
      return
    }
    clearSession()
    setSession(null)
    setEditing(false)
  }

  const needByCategory = useMemo(() => {
    return categories
      .map((category) => ({
        ...category,
        needed: category.items.filter((item) => !inStock[item.id]),
      }))
      .filter((category) => category.needed.length > 0)
  }, [categories, inStock])

  const needCount = needByCategory.reduce((sum, category) => sum + category.needed.length, 0)
  const shopCount = needCount + extras.length
  const todoOpenCount = useMemo(
    () =>
      todoLists.reduce(
        (sum, list) => sum + list.items.filter((item) => !item.done).length,
        0,
      ),
    [todoLists],
  )

  function toggleStaple(id: string) {
    setInStock((current) => ({ ...current, [id]: !current[id] }))
  }

  function addExtra(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    setExtras((current) => [...current, { id: uid(), name: trimmed }])
  }

  function renameExtra(id: string, name: string) {
    setExtras((current) =>
      current.map((item) => (item.id === id ? { ...item, name } : item)),
    )
  }

  function removeExtra(id: string) {
    setExtras((current) => current.filter((item) => item.id !== id))
  }

  function checkExtra(id: string) {
    setLeavingIds((current) => [...current, id])
    window.setTimeout(() => {
      setExtras((current) => current.filter((item) => item.id !== id))
      setLeavingIds((current) => current.filter((leaving) => leaving !== id))
    }, 280)
  }

  function addDinner(title: string, notes: string) {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) return
    setDinners((current) => [
      { id: uid(), title: trimmedTitle, notes: notes.trim() },
      ...current,
    ])
  }

  function updateDinner(id: string, patch: Partial<DinnerIdea>) {
    setDinners((current) =>
      current.map((idea) => (idea.id === id ? { ...idea, ...patch } : idea)),
    )
  }

  function removeDinner(id: string) {
    setDinners((current) => current.filter((idea) => idea.id !== id))
  }

  function addCategory(label: string) {
    const trimmed = label.trim()
    if (!trimmed) return
    setCategories((current) => [
      ...current,
      {
        id: uid(),
        label: trimmed,
        accent: nextAccent(current.length),
        items: [],
      },
    ])
  }

  function updateCategory(id: string, label: string) {
    setCategories((current) =>
      current.map((category) =>
        category.id === id ? { ...category, label } : category,
      ),
    )
  }

  function removeCategory(id: string) {
    const category = categories.find((entry) => entry.id === id)
    if (!category) return
    const message =
      category.items.length === 0
        ? `Remove the “${category.label}” section?`
        : `Remove “${category.label}” and its ${category.items.length} staples?`
    if (!window.confirm(message)) return
    const removedIds = new Set(category.items.map((item) => item.id))
    setCategories((current) => current.filter((entry) => entry.id !== id))
    setExpanded((current) => current.filter((entry) => entry !== id))
    setInStock((current) => {
      const next = { ...current }
      for (const itemId of removedIds) delete next[itemId]
      return next
    })
  }

  function moveCategory(index: number, direction: -1 | 1) {
    setCategories((current) => moveItem(current, index, direction))
  }

  function addStaple(categoryId: string, name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    const itemId = uid()
    setCategories((current) =>
      current.map((category) =>
        category.id === categoryId
          ? { ...category, items: [...category.items, { id: itemId, name: trimmed }] }
          : category,
      ),
    )
    setInStock((current) => ({ ...current, [itemId]: true }))
  }

  function renameStaple(categoryId: string, itemId: string, name: string) {
    setCategories((current) =>
      current.map((category) =>
        category.id === categoryId
          ? {
              ...category,
              items: category.items.map((item) =>
                item.id === itemId ? { ...item, name } : item,
              ),
            }
          : category,
      ),
    )
  }

  function removeStaple(categoryId: string, itemId: string) {
    setCategories((current) =>
      current.map((category) =>
        category.id === categoryId
          ? { ...category, items: category.items.filter((item) => item.id !== itemId) }
          : category,
      ),
    )
    setInStock((current) => {
      const next = { ...current }
      delete next[itemId]
      return next
    })
  }

  function moveStaple(categoryId: string, index: number, direction: -1 | 1) {
    setCategories((current) =>
      current.map((category) =>
        category.id === categoryId
          ? { ...category, items: moveItem(category.items, index, direction) }
          : category,
      ),
    )
  }

  function toggleExpanded(id: string) {
    setExpanded((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
    )
  }

  function addTodoList(name: string) {
    const trimmed = name.trim()
    if (!trimmed) return
    const listId = uid()
    setTodoLists((current) => [
      {
        id: listId,
        name: trimmed,
        accent: nextAccent(current.length),
        items: [],
      },
      ...current,
    ])
    setExpanded((current) =>
      current.includes(`todo:${listId}`) ? current : [...current, `todo:${listId}`],
    )
  }

  function renameTodoList(listId: string, name: string) {
    setTodoLists((current) =>
      current.map((list) => (list.id === listId ? { ...list, name } : list)),
    )
  }

  function removeTodoList(listId: string) {
    setTodoLists((current) => current.filter((list) => list.id !== listId))
    setExpanded((current) => current.filter((entry) => entry !== `todo:${listId}`))
  }

  function moveTodoList(index: number, direction: -1 | 1) {
    setTodoLists((current) => moveItem(current, index, direction))
  }

  function addTodoItem(listId: string, text: string) {
    const trimmed = text.trim()
    if (!trimmed) return
    setTodoLists((current) =>
      current.map((list) =>
        list.id === listId
          ? {
              ...list,
              items: [...list.items, { id: uid(), text: trimmed, done: false }],
            }
          : list,
      ),
    )
  }

  function toggleTodoItem(listId: string, itemId: string) {
    setTodoLists((current) =>
      current.map((list) =>
        list.id === listId
          ? {
              ...list,
              items: list.items.map((item) =>
                item.id === itemId ? { ...item, done: !item.done } : item,
              ),
            }
          : list,
      ),
    )
  }

  function renameTodoItem(listId: string, itemId: string, text: string) {
    setTodoLists((current) =>
      current.map((list) =>
        list.id === listId
          ? {
              ...list,
              items: list.items.map((item) =>
                item.id === itemId ? { ...item, text } : item,
              ),
            }
          : list,
      ),
    )
  }

  function removeTodoItem(listId: string, itemId: string) {
    setTodoLists((current) =>
      current.map((list) =>
        list.id === listId
          ? { ...list, items: list.items.filter((item) => item.id !== itemId) }
          : list,
      ),
    )
  }

  function moveTodoItem(listId: string, index: number, direction: -1 | 1) {
    setTodoLists((current) =>
      current.map((list) =>
        list.id === listId
          ? { ...list, items: moveItem(list.items, index, direction) }
          : list,
      ),
    )
  }

  return (
    <div className={`app${editing ? ' is-editing' : ''}`}>
      <div className="paper-grain" aria-hidden="true" />
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <CupboardIcon />
          </span>
          <div>
            <h1>Cozy Cupboard</h1>
            {session && <p className="household-label">{session.name}</p>}
          </div>
        </div>
        {session || !cloudConfigured ? (
          <button
            type="button"
            className={`edit-toggle${editing ? ' is-on' : ''}`}
            onClick={() => setEditing((current) => !current)}
          >
            {editing ? <CheckIcon /> : <PencilIcon />}
            {editing ? 'Done' : 'Edit'}
          </button>
        ) : (
          <span />
        )}
      </header>

      {cloudConfigured && !session && (
        <HouseholdGate
          busy={gateBusy}
          error={gateError}
          onCreate={handleCreateHousehold}
          onJoin={handleJoinHousehold}
        />
      )}

      {(session || !cloudConfigured) && (
        <>
          {editing && (
            <p className="edit-banner">
              Edit mode: add, rename, or remove sections and items. Stock checkmarks wait until you
              tap Done.
            </p>
          )}

          {session && editing && (
            <button type="button" className="leave-household" onClick={handleLeaveHousehold}>
              Leave household on this device
            </button>
          )}

          <main className="screen">
            {tab === 'cupboard' && (
              <Cupboard
                editing={editing}
                categories={categories}
                inStock={inStock}
                expanded={expanded}
                onToggle={toggleStaple}
                onToggleExpanded={toggleExpanded}
                needCount={needCount}
                onAddCategory={addCategory}
                onRenameCategory={updateCategory}
                onRemoveCategory={removeCategory}
                onMoveCategory={moveCategory}
                onAddStaple={addStaple}
                onRenameStaple={renameStaple}
                onRemoveStaple={removeStaple}
                onMoveStaple={moveStaple}
              />
            )}
            {tab === 'shop' && (
              <Shop
                editing={editing}
                needByCategory={needByCategory}
                extras={extras}
                leavingIds={leavingIds}
                onAddExtra={addExtra}
                onRenameExtra={renameExtra}
                onRemoveExtra={removeExtra}
                onCheckExtra={checkExtra}
                onRestock={(id) => {
                  setInStock((current) => ({ ...current, [id]: true }))
                }}
              />
            )}
            {tab === 'dinners' && (
              <Dinners
                editing={editing}
                dinners={dinners}
                onAdd={addDinner}
                onUpdate={updateDinner}
                onRemove={removeDinner}
              />
            )}
            {tab === 'todos' && (
              <Todos
                editing={editing}
                lists={todoLists}
                expanded={expanded}
                openCount={todoOpenCount}
                onToggleExpanded={toggleExpanded}
                onAddList={addTodoList}
                onRenameList={renameTodoList}
                onRemoveList={removeTodoList}
                onMoveList={moveTodoList}
                onAddItem={addTodoItem}
                onToggleItem={toggleTodoItem}
                onRenameItem={renameTodoItem}
                onRemoveItem={removeTodoItem}
                onMoveItem={moveTodoItem}
              />
            )}
          </main>

          <nav className="dock" aria-label="Main">
            <TabButton
              active={tab === 'cupboard'}
              onClick={() => setTab('cupboard')}
              icon={<CupboardIcon />}
              label="Cupboard"
            />
            <TabButton
              active={tab === 'shop'}
              onClick={() => setTab('shop')}
              icon={<BasketIcon />}
              label="Shop"
              badge={shopCount}
            />
            <TabButton
              active={tab === 'dinners'}
              onClick={() => setTab('dinners')}
              icon={<ForkIcon />}
              label="Dinners"
            />
            <TabButton
              active={tab === 'todos'}
              onClick={() => setTab('todos')}
              icon={<ChecklistIcon />}
              label="To-do"
              badge={todoOpenCount}
            />
          </nav>
        </>
      )}
    </div>
  )
}

function HouseholdGate({
  busy,
  error,
  onCreate,
  onJoin,
}: {
  busy: boolean
  error: string
  onCreate: (name: string, password: string) => Promise<void>
  onJoin: (name: string, password: string) => Promise<void>
}) {
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (mode === 'create') await onCreate(name, password)
    else await onJoin(name, password)
  }

  return (
    <section className="household-gate">
      <h2>{mode === 'create' ? 'Create your household' : 'Join your household'}</h2>
      <p>
        {mode === 'create'
          ? 'Pick a name and password. Other devices use the same details to sync automatically.'
          : 'Enter the household name and password to sync this device.'}
      </p>
      <div className="gate-tabs" role="tablist" aria-label="Household access">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'create'}
          className={mode === 'create' ? 'is-active' : undefined}
          onClick={() => setMode('create')}
          disabled={busy}
        >
          Create
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'join'}
          className={mode === 'join' ? 'is-active' : undefined}
          onClick={() => setMode('join')}
          disabled={busy}
        >
          Join
        </button>
      </div>
      <form className="gate-form" onSubmit={(event) => void handleSubmit(event)}>
        <label>
          Household name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="organization"
            placeholder="e.g. Camille’s kitchen"
            required
            minLength={2}
            disabled={busy}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
            required
            minLength={4}
            disabled={busy}
          />
        </label>
        {error && <p className="gate-error">{error}</p>}
        <button type="submit" className="gate-submit" disabled={busy}>
          {busy ? 'Working…' : mode === 'create' ? 'Create household' : 'Join household'}
        </button>
      </form>
    </section>
  )
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  badge = 0,
}: {
  active: boolean
  onClick: () => void
  icon: ReactNode
  label: string
  badge?: number
}) {
  return (
    <button
      type="button"
      className={`dock-btn${active ? ' is-active' : ''}`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
    >
      <span className="dock-icon">
        {icon}
        {badge > 0 && <span className="badge">{badge}</span>}
      </span>
      {label}
    </button>
  )
}

function Cupboard({
  editing,
  categories,
  inStock,
  expanded,
  onToggle,
  onToggleExpanded,
  needCount,
  onAddCategory,
  onRenameCategory,
  onRemoveCategory,
  onMoveCategory,
  onAddStaple,
  onRenameStaple,
  onRemoveStaple,
  onMoveStaple,
}: {
  editing: boolean
  categories: StapleCategory[]
  inStock: Record<string, boolean>
  expanded: string[]
  onToggle: (id: string) => void
  onToggleExpanded: (id: string) => void
  needCount: number
  onAddCategory: (label: string) => void
  onRenameCategory: (id: string, label: string) => void
  onRemoveCategory: (id: string) => void
  onMoveCategory: (index: number, direction: -1 | 1) => void
  onAddStaple: (categoryId: string, name: string) => void
  onRenameStaple: (categoryId: string, itemId: string, name: string) => void
  onRemoveStaple: (categoryId: string, itemId: string) => void
  onMoveStaple: (categoryId: string, index: number, direction: -1 | 1) => void
}) {
  const [newSection, setNewSection] = useState('')

  function submitSection(event: FormEvent) {
    event.preventDefault()
    onAddCategory(newSection)
    setNewSection('')
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Staple groceries</h2>
        <p className="status-line">
          {needCount === 0
            ? 'Everything looks stocked.'
            : `${needCount} staple${needCount === 1 ? '' : 's'} to pick up.`}
        </p>
      </div>

      {categories.map((category, categoryIndex) => {
        const missing = category.items.filter((item) => !inStock[item.id]).length
        const isOpen = expanded.includes(category.id)
        const panelId = `category-panel-${category.id}`
        return (
          <article className={`category${isOpen ? '' : ' is-folded'}`} key={category.id}>
            <header className="category-head">
              <button
                type="button"
                className="category-toggle"
                onClick={() => onToggleExpanded(category.id)}
                aria-expanded={isOpen}
                aria-controls={panelId}
              >
                <span
                  className="category-icon"
                  style={{ background: category.accent, color: 'var(--ink)' }}
                >
                  <CategoryIcon id={category.id} />
                </span>
                <div className="category-title">
                  {editing ? (
                    <input
                      className="inline-edit title-edit"
                      value={category.label}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => onRenameCategory(category.id, event.target.value)}
                      aria-label="Section name"
                    />
                  ) : (
                    <h3>{category.label}</h3>
                  )}
                  <p>
                    {missing === 0 ? 'All here' : `${missing} to buy`}
                  </p>
                </div>
                <span className={`fold-chevron${isOpen ? ' is-open' : ''}`} aria-hidden="true">
                  <ChevronIcon />
                </span>
              </button>
              {editing && (
                <div className="row-actions">
                  <MoveButtons
                    label={category.label}
                    onUp={() => onMoveCategory(categoryIndex, -1)}
                    onDown={() => onMoveCategory(categoryIndex, 1)}
                    disableUp={categoryIndex === 0}
                    disableDown={categoryIndex === categories.length - 1}
                  />
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => onRemoveCategory(category.id)}
                    aria-label={`Remove ${category.label}`}
                  >
                    <CloseIcon />
                  </button>
                </div>
              )}
            </header>
            {isOpen && (
              <div id={panelId}>
                <ul className="staple-list">
                  {category.items.map((item, itemIndex) => {
                    const have = inStock[item.id] ?? true
                    return (
                      <li key={item.id}>
                        {editing ? (
                          <div className="staple is-edit">
                            <span className="edit-item-name">{item.name || 'Untitled'}</span>
                            <input
                              className="inline-edit"
                              value={item.name}
                              onChange={(event) =>
                                onRenameStaple(category.id, item.id, event.target.value)
                              }
                              aria-label={`Rename ${item.name || 'staple'}`}
                            />
                            <div className="row-actions">
                              <MoveButtons
                                label={item.name}
                                onUp={() => onMoveStaple(category.id, itemIndex, -1)}
                                onDown={() => onMoveStaple(category.id, itemIndex, 1)}
                                disableUp={itemIndex === 0}
                                disableDown={itemIndex === category.items.length - 1}
                              />
                              <button
                                type="button"
                                className="icon-btn danger"
                                onClick={() => onRemoveStaple(category.id, item.id)}
                                aria-label={`Remove ${item.name}`}
                              >
                                <CloseIcon />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label className={`staple${have ? ' is-have' : ' is-need'}`}>
                            <input
                              type="checkbox"
                              checked={have}
                              onChange={() => onToggle(item.id)}
                            />
                            <span className="box" aria-hidden="true" />
                            <span className="staple-name">{item.name}</span>
                            {!have && <span className="need-pill">buy</span>}
                          </label>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {editing && (
                  <AddRow
                    placeholder="Add a staple…"
                    label={`Add staple to ${category.label}`}
                    onAdd={(name) => onAddStaple(category.id, name)}
                  />
                )}
              </div>
            )}
          </article>
        )
      })}

      {editing && (
        <form className="sheet add-section" onSubmit={submitSection}>
          <h3>New section</h3>
          <div className="add-row">
            <input
              value={newSection}
              onChange={(event) => setNewSection(event.target.value)}
              placeholder="Snacks, spices, drinks…"
              aria-label="New section name"
            />
            <button type="submit" className="add-btn" aria-label="Add section">
              <PlusIcon />
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

function Shop({
  editing,
  needByCategory,
  extras,
  leavingIds,
  onAddExtra,
  onRenameExtra,
  onRemoveExtra,
  onCheckExtra,
  onRestock,
}: {
  editing: boolean
  needByCategory: Array<StapleCategory & { needed: StapleItem[] }>
  extras: ExtraItem[]
  leavingIds: string[]
  onAddExtra: (name: string) => void
  onRenameExtra: (id: string, name: string) => void
  onRemoveExtra: (id: string) => void
  onCheckExtra: (id: string) => void
  onRestock: (id: string) => void
}) {
  return (
    <section className="panel">
      <article className="sheet">
        <h3>Staples to restock</h3>
        {needByCategory.length === 0 ? (
          <p className="empty">The cupboard looks well stocked. Nothing staple-wise to fetch.</p>
        ) : (
          needByCategory.map((category) => (
            <div className="shop-group" key={category.id}>
              <p className="shop-group-label" style={{ color: category.accent }}>
                {category.label}
              </p>
              <ul className="staple-list">
                {category.needed.map((item) => (
                  <li key={item.id}>
                    <label className="staple is-need">
                      <input
                        type="checkbox"
                        checked={false}
                        onChange={() => onRestock(item.id)}
                        disabled={editing}
                      />
                      <span className="box" aria-hidden="true" />
                      <span className="staple-name">{item.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </article>

      <article className="sheet">
        <h3>Extra items</h3>
        <AddRow
          placeholder="Chocolate, flowers, a nice bread…"
          label="Add extra item"
          onAdd={onAddExtra}
        />
        {extras.length === 0 ? (
          <p className="empty">Nothing extra on the list. Add a one-off whenever it pops into mind.</p>
        ) : (
          <ul className="staple-list">
            {extras.map((item) => (
              <li key={item.id} className={leavingIds.includes(item.id) ? 'is-leaving' : ''}>
                {editing ? (
                  <div className="staple is-edit">
                    <span className="edit-item-name">{item.name || 'Untitled'}</span>
                    <input
                      className="inline-edit"
                      value={item.name}
                      onChange={(event) => onRenameExtra(item.id, event.target.value)}
                      aria-label={`Rename ${item.name || 'extra item'}`}
                    />
                    <div className="row-actions">
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => onRemoveExtra(item.id)}
                        aria-label={`Remove ${item.name}`}
                      >
                        <CloseIcon />
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="staple is-need extra-row">
                    <input
                      type="checkbox"
                      checked={leavingIds.includes(item.id)}
                      onChange={() => onCheckExtra(item.id)}
                    />
                    <span className="box" aria-hidden="true" />
                    <span className="staple-name">{item.name}</span>
                  </label>
                )}
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  )
}

function Dinners({
  editing,
  dinners,
  onAdd,
  onUpdate,
  onRemove,
}: {
  editing: boolean
  dinners: DinnerIdea[]
  onAdd: (title: string, notes: string) => void
  onUpdate: (id: string, patch: Partial<DinnerIdea>) => void
  onRemove: (id: string) => void
}) {
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    onAdd(title, notes)
    setTitle('')
    setNotes('')
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <p>
          A little lined notebook for dinners you want to cook. Nothing fancy — just a place to catch
          the thought before it wanders off.
        </p>
      </div>

      <form className="sheet dinner-form" onSubmit={submit}>
        <label>
          Tonight, or someday
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Pasta with pesto, soup from the freezer…"
          />
        </label>
        <label>
          Notes
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            placeholder="Use the broccoli, maybe garlic bread on the side"
          />
        </label>
        <button type="submit" className="save-idea">
          Tuck this idea away
        </button>
      </form>

      {dinners.length === 0 ? (
        <p className="empty notebook-empty">
          The notebook is still blank. Write down something cozy for later.
        </p>
      ) : (
        <ul className="idea-list">
          {dinners.map((idea) => (
            <li className="idea-card" key={idea.id}>
              {editing ? (
                <div className="idea-edit">
                  <input
                    className="inline-edit title-edit"
                    value={idea.title}
                    onChange={(event) => onUpdate(idea.id, { title: event.target.value })}
                    aria-label="Dinner title"
                  />
                  <textarea
                    className="inline-edit"
                    value={idea.notes}
                    onChange={(event) => onUpdate(idea.id, { notes: event.target.value })}
                    rows={3}
                    aria-label="Dinner notes"
                  />
                </div>
              ) : (
                <div>
                  <h3>{idea.title}</h3>
                  {idea.notes && <p>{idea.notes}</p>}
                </div>
              )}
              <button
                type="button"
                className="ghost-x"
                onClick={() => onRemove(idea.id)}
                aria-label={`Remove ${idea.title}`}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Todos({
  editing,
  lists,
  expanded,
  openCount,
  onToggleExpanded,
  onAddList,
  onRenameList,
  onRemoveList,
  onMoveList,
  onAddItem,
  onToggleItem,
  onRenameItem,
  onRemoveItem,
  onMoveItem,
}: {
  editing: boolean
  lists: TodoList[]
  expanded: string[]
  openCount: number
  onToggleExpanded: (id: string) => void
  onAddList: (name: string) => void
  onRenameList: (listId: string, name: string) => void
  onRemoveList: (listId: string) => void
  onMoveList: (index: number, direction: -1 | 1) => void
  onAddItem: (listId: string, text: string) => void
  onToggleItem: (listId: string, itemId: string) => void
  onRenameItem: (listId: string, itemId: string, text: string) => void
  onRemoveItem: (listId: string, itemId: string) => void
  onMoveItem: (listId: string, index: number, direction: -1 | 1) => void
}) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  function handleRequestDelete(list: TodoList) {
    if (list.items.length === 0) {
      onRemoveList(list.id)
      return
    }
    setConfirmDeleteId(list.id)
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>To-do lists</h2>
        <p className="status-line">
          {lists.length === 0
            ? 'Start a list for errands, chores, or anything else.'
            : openCount === 0
              ? 'Everything on your lists is ticked off.'
              : `${openCount} thing${openCount === 1 ? '' : 's'} left across ${lists.length} list${lists.length === 1 ? '' : 's'}.`}
        </p>
      </div>

      <article className="sheet todo-add-sheet">
        <h3>New list</h3>
        <AddRow
          placeholder="Weekend chores, packing list…"
          label="New list name"
          onAdd={onAddList}
        />
      </article>

      {lists.length === 0 ? (
        <p className="empty">
          No lists yet. Give one a name above and start adding things to it.
        </p>
      ) : (
        lists.map((list, listIndex) => {
          const expandKey = `todo:${list.id}`
          const isOpen = expanded.includes(expandKey)
          const panelId = `todo-panel-${list.id}`
          const left = list.items.filter((item) => !item.done).length
          const isConfirming = confirmDeleteId === list.id

          return (
            <article
              className={`category todo-card${isOpen ? '' : ' is-folded'}`}
              key={list.id}
            >
              <header className="category-head">
                <button
                  type="button"
                  className="category-toggle"
                  onClick={() => onToggleExpanded(expandKey)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                >
                  <span
                    className="category-icon"
                    style={{ background: list.accent, color: 'var(--ink)' }}
                  >
                    <ChecklistIcon />
                  </span>
                  <div className="category-title">
                    {editing ? (
                      <input
                        className="inline-edit title-edit"
                        value={list.name}
                        onClick={(event) => event.stopPropagation()}
                        onChange={(event) => onRenameList(list.id, event.target.value)}
                        aria-label="List name"
                      />
                    ) : (
                      <h3>{list.name}</h3>
                    )}
                    <p>
                      {list.items.length === 0
                        ? 'Empty list'
                        : left === 0
                          ? 'All done'
                          : `${left} of ${list.items.length} left`}
                    </p>
                  </div>
                  <span className={`fold-chevron${isOpen ? ' is-open' : ''}`} aria-hidden="true">
                    <ChevronIcon />
                  </span>
                </button>
                {editing ? (
                  <div className="row-actions">
                    <MoveButtons
                      label={list.name}
                      onUp={() => onMoveList(listIndex, -1)}
                      onDown={() => onMoveList(listIndex, 1)}
                      disableUp={listIndex === 0}
                      disableDown={listIndex === lists.length - 1}
                    />
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => handleRequestDelete(list)}
                      aria-label={`Remove ${list.name}`}
                    >
                      <CloseIcon />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="ghost-x"
                    onClick={() => handleRequestDelete(list)}
                    aria-label={`Remove ${list.name}`}
                  >
                    <CloseIcon />
                  </button>
                )}
              </header>

              {isConfirming && (
                <div className="inline-confirm" role="alert">
                  <span>
                    Remove “{list.name}” and its {list.items.length} item
                    {list.items.length === 1 ? '' : 's'}?
                  </span>
                  <div className="inline-confirm-actions">
                    <button
                      type="button"
                      className="confirm-keep"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      className="confirm-remove"
                      onClick={() => {
                        setConfirmDeleteId(null)
                        onRemoveList(list.id)
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}

              {isOpen && (
                <div id={panelId}>
                  <AddRow
                    placeholder="Add something to do…"
                    label={`Add item to ${list.name}`}
                    onAdd={(text) => onAddItem(list.id, text)}
                  />
                  {list.items.length === 0 ? (
                    <p className="empty todo-empty">Nothing on this list yet.</p>
                  ) : (
                    <ul className="staple-list">
                      {list.items.map((item, itemIndex) => (
                        <li key={item.id}>
                          {editing ? (
                            <div className="staple is-edit">
                              <span className="edit-item-name">{item.text || 'Untitled'}</span>
                              <input
                                className="inline-edit"
                                value={item.text}
                                onChange={(event) =>
                                  onRenameItem(list.id, item.id, event.target.value)
                                }
                                aria-label={`Rename ${item.text || 'to-do item'}`}
                              />
                              <div className="row-actions">
                                <MoveButtons
                                  label={item.text}
                                  onUp={() => onMoveItem(list.id, itemIndex, -1)}
                                  onDown={() => onMoveItem(list.id, itemIndex, 1)}
                                  disableUp={itemIndex === 0}
                                  disableDown={itemIndex === list.items.length - 1}
                                />
                                <button
                                  type="button"
                                  className="icon-btn danger"
                                  onClick={() => onRemoveItem(list.id, item.id)}
                                  aria-label={`Remove ${item.text}`}
                                >
                                  <CloseIcon />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className={`staple todo-row${item.done ? ' is-have' : ''}`}>
                              <label className="todo-check">
                                <input
                                  type="checkbox"
                                  checked={item.done}
                                  onChange={() => onToggleItem(list.id, item.id)}
                                />
                                <span className="box" aria-hidden="true" />
                                <span className="staple-name todo-text">{item.text}</span>
                              </label>
                              <button
                                type="button"
                                className="ghost-x todo-remove"
                                onClick={() => onRemoveItem(list.id, item.id)}
                                aria-label={`Remove ${item.text}`}
                              >
                                <CloseIcon />
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          )
        })
      )}
    </section>
  )
}

function AddRow({
  placeholder,
  label,
  onAdd,
}: {
  placeholder: string
  label: string
  onAdd: (value: string) => void
}) {
  const [draft, setDraft] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    onAdd(draft)
    setDraft('')
  }

  return (
    <form className="add-row" onSubmit={submit}>
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
      />
      <button type="submit" className="add-btn" aria-label={label}>
        <PlusIcon />
      </button>
    </form>
  )
}

function MoveButtons({
  label,
  onUp,
  onDown,
  disableUp,
  disableDown,
}: {
  label: string
  onUp: () => void
  onDown: () => void
  disableUp: boolean
  disableDown: boolean
}) {
  return (
    <>
      <button
        type="button"
        className="icon-btn"
        onClick={onUp}
        disabled={disableUp}
        aria-label={`Move ${label} up`}
      >
        ↑
      </button>
      <button
        type="button"
        className="icon-btn"
        onClick={onDown}
        disabled={disableDown}
        aria-label={`Move ${label} down`}
      >
        ↓
      </button>
    </>
  )
}

export default App
