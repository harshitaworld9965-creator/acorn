import { useState } from 'react'
import Chips from './Chips'
import { useStore } from '../lib/store'
import { PRIORITY, STATUS } from '../lib/constants'
import { DAY_SHORT, makeRule, parseRule } from '../lib/repeat'
import { fromKey, todayKey } from '../lib/dates'

// Each category gets its own soft colour. Work and Home keep theirs; new ones pick from a small set.
export function categoryClass(id) {
  if (!id) return ''
  if (id === 'work' || id === 'home') return `tag-${id}`
  let h = 0
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return `tag-c${h % 5}`
}

// Category chips, plus "+ New" to make your own.
export function CategoryPicker({ value, onChange }) {
  const { categories, addCategory } = useStore()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')

  function make() {
    const id = addCategory(name)
    if (id) onChange(id)
    setName('')
    setAdding(false)
  }

  return (
    <div className="chips" role="radiogroup" aria-label="Category">
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          role="radio"
          aria-checked={value === c.id}
          className={`chip ${value === c.id ? 'on' : ''}`}
          onClick={() => onChange(value === c.id ? null : c.id)}
        >
          {c.label}
        </button>
      ))}
      {adding ? (
        <span className="new-cat">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.preventDefault(), make())
              if (e.key === 'Escape') (e.stopPropagation(), setAdding(false))
            }}
            placeholder="New category"
            aria-label="New category name"
            maxLength={24}
          />
          <button type="button" className="chip on" onClick={make}>
            Add
          </button>
        </span>
      ) : (
        <button type="button" className="chip ghost" onClick={() => setAdding(true)}>
          + New
        </button>
      )}
    </div>
  )
}

const REPEAT_TYPES = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekdays', label: 'Weekdays' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'every', label: 'Every few days' },
]
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] // Monday first

// Choose how a task repeats. `date` is the task's date (or today), used to fill sensible defaults.
export function RepeatPicker({ value, onChange, date }) {
  const r = parseRule(value)
  const base = fromKey(date || todayKey())

  function pickType(type) {
    if (!type) return onChange(null)
    if (type === 'weekly') return onChange(makeRule({ type, days: [base.getDay()] }))
    if (type === 'monthly') return onChange(makeRule({ type, day: base.getDate() }))
    if (type === 'every') return onChange(makeRule({ type, n: 2 }))
    onChange(type)
  }

  function toggleDay(d) {
    const days = r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d]
    if (days.length) onChange(makeRule({ type: 'weekly', days }))
  }

  return (
    <div className="repeat-pick">
      <Chips label="Repeat" options={REPEAT_TYPES} value={r?.type || null} onChange={pickType} allowNone />
      {r?.type === 'weekly' && (
        <div className="days" role="group" aria-label="Repeat on these days">
          {WEEK_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={r.days.includes(d)}
              className={`day ${r.days.includes(d) ? 'on' : ''}`}
              onClick={() => toggleDay(d)}
              aria-label={DAY_SHORT[d]}
            >
              {DAY_SHORT[d][0]}
            </button>
          ))}
        </div>
      )}
      {r?.type === 'every' && (
        <label className="inline-num">
          Every
          <input
            type="number"
            min="1"
            max="365"
            value={r.n}
            onChange={(e) => onChange(makeRule({ type: 'every', n: Number(e.target.value) || 1 }))}
          />
          days
        </label>
      )}
      {r?.type === 'monthly' && (
        <label className="inline-num">
          On day
          <input
            type="number"
            min="1"
            max="31"
            value={r.day}
            onChange={(e) => onChange(makeRule({ type: 'monthly', day: Math.min(31, Math.max(1, Number(e.target.value) || 1)) }))}
          />
          of each month
        </label>
      )}
    </div>
  )
}

// Priority, status, deadline and repeat, all optional.
// `value` holds { priority, status, deadline, repeat }; `date` is the task's date, if any.
export function ExtraFields({ value, onChange, date }) {
  const set = (key) => (v) => onChange({ ...value, [key]: v })
  return (
    <div className="extras">
      <div className="field">
        <span>Priority</span>
        <Chips label="Priority" options={PRIORITY} value={value.priority} onChange={set('priority')} allowNone />
      </div>
      <div className="field">
        <span>Status</span>
        <Chips label="Status" options={STATUS} value={value.status} onChange={set('status')} allowNone />
      </div>
      <div className="field">
        <span>Deadline</span>
        <div className="date-pick">
          <input type="date" value={value.deadline || ''} onChange={(e) => set('deadline')(e.target.value || null)} aria-label="Deadline" />
          {value.deadline && (
            <button type="button" className="chip" onClick={() => set('deadline')(null)}>
              Clear
            </button>
          )}
        </div>
      </div>
      <div className="field">
        <span>Repeat</span>
        <RepeatPicker value={value.repeat} onChange={set('repeat')} date={date} />
        {value.repeat && !date && <small className="hint">Starts on its next day. Tick it and the next one appears.</small>}
        {value.repeat && date && <small className="hint">Tick it and the next one appears.</small>}
      </div>
    </div>
  )
}
