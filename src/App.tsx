import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  moveItem,
  nextAccent,
  type StapleCategory,
  type StapleItem,
} from './data/staples'
import {
  BasketIcon,
  CategoryIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CupboardIcon,
  ForkIcon,
  PencilIcon,
  PlusIcon,
} from './icons'
import { cloudConfigured, fetchCloudState, pushCloudState, type SyncStatus } from './cloud'
import {
  getOrCreateHouseholdId,
  householdShareUrl,
  loadState,
  normalizeState,
  saveState,
  uid,
  type DinnerIdea,
  type ExtraItem,
} from './storage'

type Tab = 'cupboard' | 'shop' | 'dinners'

function App() {
  const [tab, setTab] = useState<Tab>('cupboard')
  const [editing, setEditing] = useState(false)
  const [categories, setCategories] = useState<StapleCategory[]>([])
  const [inStock, setInStock] = useState<Record<string, boolean>>({})
  const [extras, setExtras] = useState<ExtraItem[]>([])
  const [dinners, setDinners] = useState<DinnerIdea[]>([])
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [ready, setReady] = useState(false)
  const [leavingIds, setLeavingIds] = useState<string[]>([])
  const [householdId] = useState(() => getOrCreateHouseholdId())
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    cloudConfigured ? 'loading' : 'offline',
  )
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function boot() {
      const local = loadState()
      if (!cloudConfigured) {
        if (cancelled) return
        setCategories(local.categories)
        setInStock(local.inStock)
        setExtras(local.extras)
        setDinners(local.dinners)
        setCollapsed(local.collapsed)
        setSyncStatus('offline')
        setReady(true)
        return
      }

      try {
        const remote = await fetchCloudState(householdId)
        if (cancelled) return
        const next = remote ? normalizeState(remote) : local
        setCategories(next.categories)
        setInStock(next.inStock)
        setExtras(next.extras)
        setDinners(next.dinners)
        setCollapsed(next.collapsed)
        saveState(next)
        if (!remote) {
          await pushCloudState(householdId, next)
        }
        setSyncStatus('saved')
      } catch {
        if (cancelled) return
        setCategories(local.categories)
        setInStock(local.inStock)
        setExtras(local.extras)
        setDinners(local.dinners)
        setCollapsed(local.collapsed)
        setSyncStatus('error')
      } finally {
        if (!cancelled) setReady(true)
      }
    }

    void boot()
    return () => {
      cancelled = true
    }
  }, [householdId])

  useEffect(() => {
    if (!ready) return
    const state = { categories, inStock, extras, dinners, collapsed }
    saveState(state)

    if (!cloudConfigured) return

    setSyncStatus('saving')
    const timer = window.setTimeout(() => {
      void pushCloudState(householdId, state)
        .then(() => setSyncStatus('saved'))
        .catch(() => setSyncStatus('error'))
    }, 500)

    return () => window.clearTimeout(timer)
  }, [ready, categories, inStock, extras, dinners, collapsed, householdId])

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
    setCollapsed((current) => current.filter((entry) => entry !== id))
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

  function toggleCollapsed(id: string) {
    setCollapsed((current) =>
      current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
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
          </div>
        </div>
        <button
          type="button"
          className={`edit-toggle${editing ? ' is-on' : ''}`}
          onClick={() => setEditing((current) => !current)}
        >
          {editing ? <CheckIcon /> : <PencilIcon />}
          {editing ? 'Done' : 'Edit'}
        </button>
      </header>

      {editing && (
        <p className="edit-banner">
          Edit mode: add, rename, or remove sections and items. Stock checkmarks wait until you tap
          Done.
        </p>
      )}

      <p className={`sync-line sync-${syncStatus}`} aria-live="polite">
        {syncStatus === 'offline' && 'Local only — add cloud keys to sync anywhere.'}
        {syncStatus === 'loading' && 'Loading your cupboard…'}
        {syncStatus === 'saving' && 'Saving to the cloud…'}
        {syncStatus === 'saved' && 'Synced to the cloud.'}
        {syncStatus === 'error' && 'Couldn’t reach the cloud — changes stay on this phone.'}
      </p>

      {cloudConfigured && (
        <button
          type="button"
          className="share-sync"
          onClick={() => {
            const link = householdShareUrl(householdId)
            void navigator.clipboard.writeText(link).then(() => {
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1800)
            })
          }}
        >
          {copied ? 'Link copied' : 'Copy sync link for other devices'}
        </button>
      )}

      <main className="screen">
        {tab === 'cupboard' && (
          <Cupboard
            editing={editing}
            categories={categories}
            inStock={inStock}
            collapsed={collapsed}
            onToggle={toggleStaple}
            onToggleCollapsed={toggleCollapsed}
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
      </nav>
    </div>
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
  collapsed,
  onToggle,
  onToggleCollapsed,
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
  collapsed: string[]
  onToggle: (id: string) => void
  onToggleCollapsed: (id: string) => void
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
        const isOpen = !collapsed.includes(category.id)
        const panelId = `category-panel-${category.id}`
        return (
          <article className={`category${isOpen ? '' : ' is-folded'}`} key={category.id}>
            <header className="category-head">
              <button
                type="button"
                className="category-toggle"
                onClick={() => onToggleCollapsed(category.id)}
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
