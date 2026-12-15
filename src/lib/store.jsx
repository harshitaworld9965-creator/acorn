import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { supabase, hasSupabase } from './supabase'
import { STARTER_CATEGORIES } from './constants'
import { nextOccurrence } from './repeat'
import { shiftDays } from './dates'

// Everything is saved on this device first, then copied to Supabase when signed in.
// Anything that hasn't reached Supabase yet is marked "_pending" and kept safe until it does,
// so nothing can disappear if the internet or Supabase has a hiccup.
const LOCAL_KEY = 'acorn-v1'
const GONE_KEY = 'acorn-deleted-v1'
const CATS_KEY = 'acorn-categories-v1'
const TABLE = 'acorn_items'
const StoreContext = createContext(null)

function loadLocal(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(saved)) return saved
  } catch {
    // ignore broken local data
  }
  return fallback
}

// Supabase sends times as "17:00:00"; the app uses "17:00".
const clean = ({ user_id, ...r }) => ({
  priority: null,
  deadline: null,
  status: null,
  repeat: null,
  next_id: null,
  archived_at: null,
  optional: false,
  ...r,
  notes: r.notes || '',
  due_time: r.due_time ? r.due_time.slice(0, 5) : null,
})
// What gets sent to Supabase (no local-only fields).
const toRow = ({ _pending, ...r }, userId) => ({ ...r, user_id: userId })

export function StoreProvider({ session, children }) {
  const [items, setItems] = useState(() => loadLocal(LOCAL_KEY, []))
  const [gone, setGone] = useState(() => loadLocal(GONE_KEY, [])) // deletions not yet sent
  const [loading, setLoading] = useState(Boolean(session))
  const [syncError, setSyncError] = useState('')
  const userId = session?.user?.id
  const itemsRef = useRef(items)
  itemsRef.current = items
  const goneRef = useRef(gone)
  goneRef.current = gone

  useEffect(() => localStorage.setItem(LOCAL_KEY, JSON.stringify(items)), [items])
  useEffect(() => localStorage.setItem(GONE_KEY, JSON.stringify(gone)), [gone])

  const markSynced = (id, updatedAt) =>
    setItems((list) => list.map((r) => (r.id === id && r.updated_at === updatedAt ? { ...r, _pending: false } : r)))

  const push = useCallback(
    async (item) => {
      if (!supabase || !userId) return
      const { error } = await supabase.from(TABLE).upsert(toRow(item, userId))
      if (error) {
        console.error(error)
        setSyncError(error.message)
      } else {
        markSynced(item.id, item.updated_at)
      }
    },
    [userId]
  )

  const pushDelete = useCallback(
    async (id) => {
      if (!supabase || !userId) return
      const { error } = await supabase.from(TABLE).delete().eq('id', id)
      if (error) {
        console.error(error)
        setSyncError(error.message)
      } else {
        setGone((g) => g.filter((x) => x !== id))
      }
    },
    [userId]
  )

  // Send anything that is still waiting (after a failed save, or when coming back online).
  const retry = useCallback(async () => {
    if (!supabase || !userId) return
    setSyncError('')
    await Promise.all([...itemsRef.current.filter((r) => r._pending).map(push), ...goneRef.current.map(pushDelete)])
  }, [userId, push, pushDelete])

  // Load from Supabase after signing in, and merge with anything waiting on this device.
  useEffect(() => {
    if (!supabase || !userId) return
    let cancelled = false
    async function load() {
      setLoading(true)
      const { data, error } = await supabase.from(TABLE).select('*')
      if (cancelled) return
      if (error) {
        console.error(error)
        setSyncError(error.message)
        setLoading(false)
        return
      }
      const server = data.map(clean).filter((r) => !goneRef.current.includes(r.id))
      const serverIds = new Set(server.map((r) => r.id))
      const local = itemsRef.current
      const firstTime = data.length === 0 && local.length > 0 && !local.some((r) => r._pending === false)
      // Keep: everything on the server (newer local edits win) + local things that never made it up.
      const waiting = local.filter((r) => firstTime || r._pending || r._pending === undefined)
      const merged = server.map((r) => {
        const mine = waiting.find((w) => w.id === r.id)
        return mine && mine.updated_at > r.updated_at ? mine : { ...r, _pending: false }
      })
      waiting.forEach((w) => !serverIds.has(w.id) && merged.push({ ...w, _pending: true }))
      setItems(merged)
      setLoading(false)
      merged.filter((r) => r._pending).forEach(push)
      goneRef.current.forEach(pushDelete)
    }
    load()
    window.addEventListener('online', retry)
    return () => {
      cancelled = true
      window.removeEventListener('online', retry)
    }
  }, [userId, push, pushDelete, retry])

  const save = useCallback(
    (item) => {
      const next = { ...item, updated_at: new Date().toISOString(), _pending: true }
      setItems((list) => (list.some((r) => r.id === next.id) ? list.map((r) => (r.id === next.id ? next : r)) : [...list, next]))
      push(next)
    },
    [push]
  )

  const remove = useCallback(
    (id) => {
      setItems((list) => list.filter((r) => r.id !== id))
      if (supabase && userId) {
        setGone((g) => [...g, id])
        pushDelete(id)
      }
    },
    [userId, pushDelete]
  )

  // Ticking a task. A repeating one is marked done and the next one appears with its next date.
  const finish = useCallback(
    (item) => {
      const doneAt = new Date().toISOString()
      if (item.kind === 'task' && item.repeat) {
        const date = nextOccurrence(item)
        if (date) {
          const next = newItem({
            title: item.title,
            notes: item.notes,
            kind: 'task',
            urgency: item.urgency,
            tag: item.tag,
            priority: item.priority,
            repeat: item.repeat,
            due_date: date,
            due_time: item.due_time,
            deadline: shiftDays(item.deadline, item.due_date || date, date),
          })
          save({ ...item, done_at: doneAt, next_id: next.id })
          save(next)
          return next
        }
      }
      save({ ...item, done_at: doneAt })
      return null
    },
    [save]
  )

  // Un-ticking. If ticking it had made the next repeat, that next one is taken away again
  // (unless you've already done it too).
  const undoFinish = useCallback(
    (item) => {
      const next = item.next_id && itemsRef.current.find((r) => r.id === item.next_id)
      if (next && !next.done_at) remove(next.id)
      save({ ...item, done_at: null, next_id: null })
    },
    [save, remove]
  )

  // Archiving tucks tasks away without finishing or deleting them. Restoring brings them back as they were.
  const archive = useCallback((list) => {
    const at = new Date().toISOString()
    ;(Array.isArray(list) ? list : [list]).forEach((it) => save({ ...it, archived_at: at }))
  }, [save])
  const restore = useCallback((list) => {
    ;(Array.isArray(list) ? list : [list]).forEach((it) => save({ ...it, archived_at: null }))
  }, [save])

  // Categories: Work and Home, any you've made, and any already used on a task.
  const [madeCats, setMadeCats] = useState(() => loadLocal(CATS_KEY, []))
  useEffect(() => localStorage.setItem(CATS_KEY, JSON.stringify(madeCats)), [madeCats])
  const categories = useMemo(() => {
    const seen = new Set(STARTER_CATEGORIES.map((c) => c.id))
    const extra = []
    ;[...madeCats, ...items.map((r) => r.tag)].forEach((name) => {
      if (name && !seen.has(name.toLowerCase()) && !seen.has(name)) {
        seen.add(name)
        seen.add(name.toLowerCase())
        extra.push({ id: name, label: name })
      }
    })
    return [...STARTER_CATEGORIES, ...extra]
  }, [madeCats, items])
  const addCategory = useCallback(
    (name) => {
      const label = name.trim().slice(0, 24)
      if (!label) return null
      const found = categories.find((c) => c.label.toLowerCase() === label.toLowerCase())
      if (found) return found.id
      setMadeCats((list) => [...list, label])
      return label
    },
    [categories]
  )

  const value = {
    items,
    loading,
    save,
    remove,
    finish,
    undoFinish,
    archive,
    restore,
    categories,
    addCategory,
    syncError,
    retry,
    userId,
    synced: hasSupabase && Boolean(userId),
  }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  return useContext(StoreContext)
}

export function newItem(fields) {
  const now = new Date().toISOString()
  return {
    id: crypto.randomUUID(),
    title: '',
    kind: 'task',
    urgency: 'now',
    tag: null,
    priority: null,
    deadline: null,
    status: null,
    repeat: null,
    next_id: null,
    archived_at: null,
    optional: false,
    notes: '',
    due_date: null,
    due_time: null,
    done_at: null,
    created_at: now,
    updated_at: now,
    ...fields,
  }
}
