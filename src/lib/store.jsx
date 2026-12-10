import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase, hasSupabase } from './supabase'

// Everything is saved on this device first, then copied to Supabase when signed in.
const LOCAL_KEY = 'acorn-v1'
const TABLE = 'acorn_items'
const StoreContext = createContext(null)

function loadLocal() {
  try {
    const saved = JSON.parse(localStorage.getItem(LOCAL_KEY))
    if (Array.isArray(saved)) return saved
  } catch {
    // ignore broken local data
  }
  return []
}

// Supabase sends times as "17:00:00"; the app uses "17:00".
const clean = ({ user_id, ...r }) => ({ ...r, notes: r.notes || '', due_time: r.due_time ? r.due_time.slice(0, 5) : null })

export function StoreProvider({ session, children }) {
  const [items, setItems] = useState(loadLocal)
  const [loading, setLoading] = useState(Boolean(session))
  const userId = session?.user?.id
  const itemsRef = useRef(items)
  itemsRef.current = items

  useEffect(() => {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(items))
  }, [items])

  useEffect(() => {
    if (!supabase || !userId) return
    let cancelled = false
    async function load() {
      setLoading(true)
      const { data, error } = await supabase.from(TABLE).select('*')
      if (cancelled) return
      if (error) {
        console.error(error)
        setLoading(false)
        return
      }
      // First sign-in on a device that already has things: copy them up.
      const local = itemsRef.current
      if (data.length === 0 && local.length > 0) {
        await supabase.from(TABLE).insert(local.map((r) => ({ ...r, user_id: userId })))
        setLoading(false)
        return
      }
      setItems(data.map(clean))
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [userId])

  const save = useCallback(
    (item) => {
      const next = { ...item, updated_at: new Date().toISOString() }
      setItems((list) => (list.some((r) => r.id === next.id) ? list.map((r) => (r.id === next.id ? next : r)) : [...list, next]))
      if (supabase && userId) {
        supabase.from(TABLE).upsert({ ...next, user_id: userId }).then(({ error }) => error && console.error(error))
      }
    },
    [userId]
  )

  const remove = useCallback(
    (id) => {
      setItems((list) => list.filter((r) => r.id !== id))
      if (supabase && userId) {
        supabase.from(TABLE).delete().eq('id', id).then(({ error }) => error && console.error(error))
      }
    },
    [userId]
  )

  return <StoreContext.Provider value={{ items, loading, save, remove }}>{children}</StoreContext.Provider>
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
    notes: '',
    due_date: null,
    due_time: null,
    done_at: null,
    created_at: now,
    updated_at: now,
    ...fields,
  }
}
