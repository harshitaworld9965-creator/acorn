import { useState } from 'react'
import Sheet from '../components/Sheet'
import Chips from '../components/Chips'
import { NotesEditor } from '../components/Notes'
import { useStore } from '../lib/store'
import { CategoryPicker, ExtraFields } from '../components/Pickers'
import { firstDate } from '../lib/repeat'
import { todayKey, isTouch } from '../lib/dates'

const PLACES = [
  { id: 'today', label: 'Today', emoji: '☀️' },
  { id: 'backpack', label: 'Backpack', emoji: '🎒' },
  { id: 'optional', label: 'Optional', emoji: '🌿' },
]

const KINDS = [
  { id: 'task', label: 'Task' },
  { id: 'thought', label: 'Thought' },
]

export default function EditSheet({ item, onClose }) {
  const { save, remove, archive } = useStore()
  const [title, setTitle] = useState(item.title)
  const [kind, setKind] = useState(item.kind)
  const [urgency, setUrgency] = useState(item.urgency)
  const [tag, setTag] = useState(item.tag)
  const [date, setDate] = useState(item.due_date || '')
  const [time, setTime] = useState(item.due_time || '')
  const [notes, setNotes] = useState(item.notes || '')
  const [extras, setExtras] = useState({
    priority: item.priority || null,
    status: item.status || null,
    deadline: item.deadline || null,
    repeat: item.repeat || null,
  })
  const [optional, setOptional] = useState(Boolean(item.optional))
  const [sure, setSure] = useState(false)

  function submit(e) {
    e.preventDefault()
    if (!title.trim()) return
    const isTask = kind === 'task'
    const ex = isTask ? extras : { priority: null, status: null, deadline: null, repeat: null }
    save({
      ...item,
      title: title.trim(),
      notes: notes.replace(/\s+$/, ''),
      kind,
      // Optional things live in their own drawer, never in Today.
      urgency: kind === 'task' && optional && urgency === 'now' ? 'someday' : urgency,
      optional: kind === 'task' && optional,
      tag: kind === 'task' ? tag : null,
      due_date: isTask && date ? date : ex.repeat ? firstDate(ex.repeat) : null,
      due_time: isTask && date && time ? time : null,
      ...ex,
    })
    onClose()
  }

  return (
    <Sheet title="Edit" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" autoFocus={!isTouch()} />
        <div className="field">
          <span>Notes (optional)</span>
          <NotesEditor value={notes} onChange={setNotes} />
        </div>
        <div className="field">
          <span>Type</span>
          <Chips label="Type" options={KINDS} value={kind} onChange={setKind} />
        </div>
        {kind === 'task' && (
          <>
            <div className="field">
              <span>Where it lives</span>
              <Chips
                label="Where it lives"
                options={PLACES}
                value={optional ? 'optional' : urgency === 'now' ? 'today' : 'backpack'}
                onChange={(p) => {
                  setOptional(p === 'optional')
                  setUrgency(p === 'today' ? 'now' : p === 'optional' ? 'someday' : 'soon')
                }}
              />
            </div>
            <div className="field">
              <span>Category</span>
              <CategoryPicker value={tag} onChange={setTag} />
            </div>
            <div className="field">
              <span>Date &amp; time (optional)</span>
              <div className="date-pick">
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} disabled={!date} aria-label="Time" />
                {date ? (
                  <button type="button" className="chip" onClick={() => (setDate(''), setTime(''))}>
                    Clear
                  </button>
                ) : (
                  <button type="button" className="chip ghost" onClick={() => setDate(todayKey())}>
                    Today
                  </button>
                )}
              </div>
            </div>
            <ExtraFields value={extras} onChange={setExtras} date={date || null} />
          </>
        )}
        <button className="btn-primary big">Save</button>
        {sure ? (
          <div className="confirm">
            <span>Delete this for good?</span>
            <button type="button" className="chip danger" onClick={() => (remove(item.id), onClose())}>
              Yes, delete
            </button>
            <button type="button" className="chip" onClick={() => setSure(false)}>
              Keep it
            </button>
          </div>
        ) : (
          <div className="edit-actions">
            <button type="button" className="link-btn" onClick={() => (archive(item), onClose())}>
              📦 Archive
            </button>
            <button type="button" className="link-btn" onClick={() => setSure(true)}>
              Delete
            </button>
          </div>
        )}
      </form>
    </Sheet>
  )
}
