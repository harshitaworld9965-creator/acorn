import { useState } from 'react'
import { dueLabel, isPast } from '../lib/dates'
import { TAGS } from '../lib/constants'
import { NotesView } from './Notes'

// One to-do. Tick the circle to finish it, tap the words to edit it.
export default function TaskRow({ item, onDone, onEdit, urgency }) {
  const [leaving, setLeaving] = useState(false)
  const due = dueLabel(item)
  const past = isPast(item)
  const tag = TAGS.find((t) => t.id === item.tag)

  function tick() {
    setLeaving(true)
    setTimeout(() => onDone(item), 380)
  }

  return (
    <li className={`task u-${urgency} ${leaving ? 'is-leaving' : ''}`}>
      <button className="tick" onClick={tick} aria-label={`Mark "${item.title}" as done`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 12.5l4 4 8-9" />
        </svg>
      </button>
      <div className="task-body">
        <button className="task-title" onClick={() => onEdit(item)}>
          {item.title}
        </button>
        <NotesView text={item.notes} clamp />
      </div>
      <span className="tags">
        {due && <span className={`tag due ${past ? 'past' : ''}`}>{past && item.due_time ? `⏰ ${due}` : due}</span>}
        {tag && <span className={`tag tag-${tag.id}`}>{tag.label}</span>}
      </span>
    </li>
  )
}
