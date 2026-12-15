import { useEffect, useState } from 'react'
import TaskRow from './TaskRow'
import { useStore } from '../lib/store'
import { categoryClass } from './Pickers'
import { daysBetween, formatTime, fromKey, todayKey } from '../lib/dates'
import '../list.css'

const OPEN_KEY = 'acorn-open-groups-v1'

// Which category groups you've opened, remembered on this device.
function useOpenGroups() {
  const [open, setOpen] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(OPEN_KEY) || '[]'))
    } catch {
      return new Set()
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...open]))
    } catch {
      // private browsing: just don't remember
    }
  }, [open])
  const toggle = (key) =>
    setOpen((s) => {
      const next = new Set(s)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  return [open, toggle]
}

function dayHeading(key, today) {
  if (key === 'none') return 'No date'
  const diff = daysBetween(today, key)
  if (diff === 1) return 'Tomorrow'
  const d = fromKey(key)
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

// Tasks that share a category (2 or more in the same block) fold into one group row.
// The group sits where its first (highest-sorted) task would have been.
function withGroups(items) {
  const counts = {}
  items.forEach((it) => it.tag && (counts[it.tag] = (counts[it.tag] || 0) + 1))
  const seen = new Set()
  const entries = []
  items.forEach((it) => {
    if (it.tag && counts[it.tag] > 1) {
      if (seen.has(it.tag)) return
      seen.add(it.tag)
      entries.push({ type: 'group', tag: it.tag, items: items.filter((x) => x.tag === it.tag) })
    } else entries.push({ type: 'task', item: it })
  })
  return entries
}

// A section's tasks, all in one card. `byDay` adds small day headings (used for Soon).
export default function TaskList({ list, section, onDone, onEdit, onToday, byDay = false }) {
  const { categories } = useStore()
  const [open, toggle] = useOpenGroups()
  const today = todayKey()

  // Split into day blocks for Soon; everything else is one block.
  let blocks = [{ key: 'all', heading: null, items: list }]
  if (byDay) {
    const byKey = {}
    list.forEach((it) => (byKey[it.due_date || 'none'] ||= []).push(it))
    const keys = Object.keys(byKey).sort((a, b) => (a === 'none' ? 1 : b === 'none' ? -1 : a < b ? -1 : 1))
    blocks = keys.map((k) => ({ key: k, heading: dayHeading(k, today), items: byKey[k] }))
  }

  return (
    <ul className={`tlist tlist-${section}`}>
      {blocks.map((b) => (
        <li key={b.key} className="tblock">
          {b.heading && <p className="day-head">{b.heading}</p>}
          <ul>
            {withGroups(b.items).map((e) => {
              if (e.type === 'task')
                return <TaskRow key={e.item.id} item={e.item} onDone={onDone} onEdit={onEdit} onToday={onToday} timeOnly={byDay && b.key !== 'none'} />
              const cat = categories.find((c) => c.id === e.tag)
              const gkey = `${section}:${b.key}:${e.tag}`
              const isOpen = open.has(gkey)
              const firstTime = e.items.map((it) => it.due_time).filter(Boolean).sort()[0]
              return (
                <li key={gkey} className={`tgroup ${isOpen ? 'is-open' : ''}`}>
                  <button className="tgroup-head" onClick={() => toggle(gkey)} aria-expanded={isOpen}>
                    <span className={`gdot ${categoryClass(e.tag)}`} aria-hidden="true">
                      {e.items.length}
                    </span>
                    <span className="tgroup-text">
                      <b>{cat?.label || e.tag}</b>
                      <small>
                        {e.items.length} tasks{firstTime ? ` · from ${formatTime(firstTime)}` : ''}
                      </small>
                    </span>
                    <span className="chev" aria-hidden="true">
                      ›
                    </span>
                  </button>
                  {isOpen && (
                    <ul className="tgroup-items">
                      {e.items.map((it) => (
                        <TaskRow key={it.id} item={it} onDone={onDone} onEdit={onEdit} onToday={onToday} timeOnly={byDay && b.key !== 'none'} hideCategory />
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </li>
      ))}
    </ul>
  )
}
