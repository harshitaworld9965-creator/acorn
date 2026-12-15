import { useRef, useState } from 'react'
import { useStore, newItem } from '../lib/store'
import { todayKey, isTouch } from '../lib/dates'
import { NotesEditor } from './Notes'
import { firstDate } from '../lib/repeat'
import { CategoryPicker, ExtraFields } from './Pickers'

const NO_EXTRAS = { priority: null, status: null, deadline: null, repeat: null }

// One box for everything. Just type and Add: it goes into the backpack.
// A few small switches appear while typing; everything else hides behind "More".
export default function AddBar() {
  const { save } = useStore()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('task')
  const [where, setWhere] = useState('backpack') // backpack | today | optional
  const [more, setMore] = useState(false)
  const [tag, setTag] = useState(null)
  const [withDate, setWithDate] = useState(false)
  const [date, setDate] = useState(todayKey())
  const [time, setTime] = useState('')
  const [notes, setNotes] = useState('')
  const [extras, setExtras] = useState(NO_EXTRAS)
  const [flash, setFlash] = useState('')
  const input = useRef(null)
  const open = title.trim().length > 0

  function reset() {
    setTitle('')
    setKind('task')
    setWhere('backpack')
    setMore(false)
    setTag(null)
    setWithDate(false)
    setDate(todayKey())
    setTime('')
    setNotes('')
    setExtras(NO_EXTRAS)
  }

  function add(e) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return input.current?.focus()
    const isTask = kind === 'task'
    const ex = isTask && more ? extras : NO_EXTRAS
    const dueDate = isTask && more && withDate ? date : ex.repeat ? firstDate(ex.repeat) : null
    save(
      newItem({
        title: t,
        notes: more ? notes.replace(/\s+$/, '') : '',
        kind,
        urgency: !isTask ? 'someday' : where === 'today' ? 'now' : where === 'optional' ? 'someday' : 'soon',
        optional: isTask && where === 'optional',
        tag: isTask && more ? tag : null,
        due_date: dueDate,
        due_time: isTask && more && withDate && time ? time : null,
        ...ex,
      })
    )
    setFlash(
      !isTask ? 'Saved in the brain dump 💭' : where === 'today' ? 'Added to Today ☀️' : where === 'optional' ? 'Saved as optional 🌿' : 'Tucked into the backpack 🎒'
    )
    setTimeout(() => setFlash(''), 1800)
    reset()
    // On a laptop the box stays ready for the next one; on a phone or tablet the keyboard closes.
    if (isTouch()) input.current?.blur()
    else input.current?.focus()
  }

  const pick = (w) => setWhere(where === w ? 'backpack' : w)

  return (
    <form className={`add ${open ? 'is-open' : ''}`} onSubmit={add}>
      <div className="add-row">
        <input
          ref={input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Drop anything here…"
          aria-label="New task or thought"
          enterKeyHint="done"
        />
        <button className="btn-primary" type="submit">
          Add
        </button>
      </div>
      {flash && !open && <p className="add-flash">{flash}</p>}
      {open && (
        <div className="add-simple">
          {kind === 'task' ? (
            <>
              <button type="button" className={`chip ${where === 'today' ? 'on' : ''}`} aria-pressed={where === 'today'} onClick={() => pick('today')}>
                ☀️ Today
              </button>
              <button type="button" className={`chip ${where === 'optional' ? 'on' : ''}`} aria-pressed={where === 'optional'} onClick={() => pick('optional')}>
                🌿 Optional
              </button>
              <button type="button" className="chip ghost" onClick={() => setKind('thought')}>
                💭 It's a thought
              </button>
            </>
          ) : (
            <button type="button" className="chip on" onClick={() => setKind('task')}>
              💭 Thought · tap to make it a task
            </button>
          )}
          {kind === 'task' && (
            <button type="button" className="chip ghost" onClick={() => setMore((v) => !v)} aria-expanded={more}>
              {more ? 'Less' : 'More…'}
            </button>
          )}
          {kind === 'task' && where === 'backpack' && !more && <span className="hint">Goes into the backpack.</span>}
          {kind === 'task' && more && (
            <div className="add-more">
              <div className="field">
                <span>Category</span>
                <CategoryPicker value={tag} onChange={setTag} />
              </div>
              <div className="field">
                <span>Date &amp; time</span>
                {withDate ? (
                  <span className="date-pick">
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
                    <input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time (optional)" />
                    <button type="button" className="chip" onClick={() => setWithDate(false)} aria-label="Remove date">
                      ✕
                    </button>
                  </span>
                ) : (
                  <button type="button" className="chip ghost" onClick={() => setWithDate(true)}>
                    + Add a date
                  </button>
                )}
              </div>
              <ExtraFields value={extras} onChange={setExtras} date={withDate ? date : null} />
              <div className="field">
                <span>Notes</span>
                <NotesEditor value={notes} onChange={setNotes} />
              </div>
            </div>
          )}
        </div>
      )}
    </form>
  )
}
