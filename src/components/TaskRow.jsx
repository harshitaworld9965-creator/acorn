import { useState } from 'react'
import { deadlineInfo, dueLabel, isPast } from '../lib/dates'
import { PRIORITY, STATUS } from '../lib/constants'
import { repeatLabel } from '../lib/repeat'
import { useStore } from '../lib/store'
import { categoryClass } from './Pickers'
import { NotesView } from './Notes'

// One to-do. Tick the circle to finish it, tap the words to edit it.
export default function TaskRow({ item, onDone, onEdit, urgency }) {
  const { categories } = useStore()
  const [leaving, setLeaving] = useState(false)
  const due = dueLabel(item)
  const past = isPast(item)
  const cat = categories.find((c) => c.id === item.tag)
  const prio = PRIORITY.find((p) => p.id === item.priority)
  const status = item.status && item.status !== 'todo' ? STATUS.find((s) => s.id === item.status) : null
  const deadline = deadlineInfo(item)
  const repeat = repeatLabel(item.repeat)

  function tick() {
    setLeaving(true)
    setTimeout(() => onDone(item), 380)
  }

  return (
    <li className={`task u-${urgency} ${leaving ? 'is-leaving' : ''} ${item.status === 'waiting' ? 'is-waiting' : ''}`}>
      <button className="tick" onClick={tick} aria-label={`Mark "${item.title}" as done`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 12.5l4 4 8-9" />
        </svg>
      </button>
      <div className="task-body">
        <button className="task-title" onClick={() => onEdit(item)}>
          {prio && prio.id !== 'low' && (
            <span className={`prio prio-${prio.id}`} title={`${prio.label} priority`} aria-label={`${prio.label} priority`} />
          )}
          {item.title}
        </button>
        <NotesView text={item.notes} clamp />
      </div>
      <span className="tags">
        {status && <span className={`tag status-${status.id}`}>{status.label}</span>}
        {deadline && <span className={`tag deadline ${deadline.level}`}>{deadline.text}</span>}
        {due && <span className={`tag due ${past ? 'past' : ''}`}>{past && item.due_time ? `⏰ ${due}` : due}</span>}
        {repeat && (
          <span className="tag repeat" title={`Repeats: ${repeat}`}>
            ↻ {repeat}
          </span>
        )}
        {prio?.id === 'low' && <span className="tag prio-low-tag">Low</span>}
        {cat && <span className={`tag ${categoryClass(cat.id)}`}>{cat.label}</span>}
      </span>
    </li>
  )
}
