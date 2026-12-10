import { useRef, useState } from 'react'
import { useStore, newItem } from '../lib/store'
import { URGENCY, TAGS } from '../lib/constants'
import { todayKey } from '../lib/dates'
import Chips from './Chips'
import { NotesEditor } from './Notes'

const KINDS = [
  { id: 'task', label: 'Task' },
  { id: 'thought', label: 'Thought' },
]

// One box for everything. The extra options only show up once you start typing.
export default function AddBar() {
  const { save } = useStore()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState('task')
  const [urgency, setUrgency] = useState('now')
  const [tag, setTag] = useState(null)
  const [withDate, setWithDate] = useState(false)
  const [date, setDate] = useState(todayKey())
  const [time, setTime] = useState('')
  const [withNotes, setWithNotes] = useState(false)
  const [notes, setNotes] = useState('')
  const [flash, setFlash] = useState('')
  const input = useRef(null)
  const open = title.trim().length > 0

  function add(e) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return input.current?.focus()
    const isTask = kind === 'task'
    save(
      newItem({
        title: t,
        notes: withNotes ? notes.replace(/\s+$/, '') : '',
        kind,
        urgency: isTask ? urgency : 'someday',
        tag: isTask ? tag : null,
        due_date: isTask && withDate ? date : null,
        due_time: isTask && withDate && time ? time : null,
      })
    )
    setTitle('')
    setKind('task')
    setUrgency('now')
    setTag(null)
    setWithDate(false)
    setWithNotes(false)
    setNotes('')
    setTime('')
    setDate(todayKey())
    setFlash(isTask ? 'Added 🌰' : 'Saved in the brain dump')
    setTimeout(() => setFlash(''), 1600)
    input.current?.focus()
  }

  return (
    <form className={`add ${open ? 'is-open' : ''}`} onSubmit={add}>
      <div className="add-row">
        <input
          ref={input}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Drop anything here… a task, a reminder, a thought"
          aria-label="New task or thought"
          enterKeyHint="done"
        />
        <button className="btn-primary" type="submit">
          Add
        </button>
      </div>
      {flash && !open && <p className="add-flash">{flash}</p>}
      {open && (
        <div className="add-options">
          <Chips label="Type" options={KINDS} value={kind} onChange={setKind} />
          {kind === 'task' && (
            <>
              <span className="divider" aria-hidden="true" />
              <Chips label="How urgent" options={URGENCY} value={urgency} onChange={setUrgency} />
              <span className="divider" aria-hidden="true" />
              <Chips label="Tag" options={TAGS} value={tag} onChange={setTag} allowNone />
              <span className="divider" aria-hidden="true" />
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
                  + Date &amp; time
                </button>
              )}
            </>
          )}
          {kind === 'thought' && <span className="hint">Thoughts wait in the brain dump until you sort them.</span>}
          {!withNotes && (
            <button type="button" className="chip ghost" onClick={() => setWithNotes(true)}>
              + Notes
            </button>
          )}
          {withNotes && (
            <div className="add-notes">
              <NotesEditor value={notes} onChange={setNotes} autoFocus />
              <button type="button" className="link-btn small" onClick={() => (setWithNotes(false), setNotes(''))}>
                Remove notes
              </button>
            </div>
          )}
        </div>
      )}
    </form>
  )
}
