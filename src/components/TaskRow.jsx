import { useState } from 'react'
import { deadlineInfo, dueLabel, formatTime, isPast } from '../lib/dates'
import { PRIORITY, STATUS } from '../lib/constants'
import { repeatLabel } from '../lib/repeat'
import { useStore } from '../lib/store'
import { categoryClass } from './Pickers'
import { NotesView } from './Notes'

// One to-do, as a slim row: the title, then one small line of details underneath.
// Tick the circle to finish it, tap the words to edit it.
// `timeOnly` is used under a day heading (like "Tomorrow"), so the day isn't repeated.
// `hideCategory` is used inside a category group, where the category is already the heading.
export default function TaskRow({ item, onDone, onEdit, onToday, timeOnly = false, hideCategory = false }) {
  const { categories } = useStore()
  const [leaving, setLeaving] = useState(false)
  // Optional things never look late or urgent.
  const gentle = item.optional
  const past = !gentle && isPast(item)
  const cat = categories.find((c) => c.id === item.tag)
  const prio = PRIORITY.find((p) => p.id === item.priority)
  const status = item.status && item.status !== 'todo' ? STATUS.find((s) => s.id === item.status) : null
  const deadlineRaw = deadlineInfo(item)
  const deadline = deadlineRaw && gentle ? { ...deadlineRaw, level: '' } : deadlineRaw
  const repeat = repeatLabel(item.repeat)
  const when = timeOnly ? (item.due_time ? formatTime(item.due_time) : '') : dueLabel(item)

  function tick() {
    setLeaving(true)
    setTimeout(() => onDone(item), 380)
  }

  // The small details line. Each part only shows when it has something to say.
  const parts = []
  if (when) parts.push(<span key="when" className={past ? 'm-late' : ''}>{past && item.due_time ? `⏰ ${when}` : when}</span>)
  if (deadline) parts.push(<span key="dl" className={`m-deadline ${deadline.level}`}>{deadline.text}</span>)
  if (status) parts.push(<span key="st" className={`m-status ${status.id}`}>{status.label}</span>)
  if (repeat) parts.push(<span key="rp">↻ {repeat}</span>)
  if (prio?.id === 'low') parts.push(<span key="low">Low</span>)
  if (cat && !hideCategory)
    parts.push(
      <span key="cat" className="m-cat">
        <i className={`cdot ${categoryClass(cat.id)}`} aria-hidden="true" />
        {cat.label}
      </span>
    )

  return (
    <li className={`trow ${leaving ? 'is-leaving' : ''} ${item.status === 'waiting' ? 'is-waiting' : ''}`}>
      <button className="tick" onClick={tick} aria-label={`Mark "${item.title}" as done`}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 12.5l4 4 8-9" />
        </svg>
      </button>
      <div className="trow-body">
        <button className="trow-title" onClick={() => onEdit(item)}>
          {prio && prio.id !== 'low' && (
            <span className={`prio prio-${prio.id}`} title={`${prio.label} priority`} aria-label={`${prio.label} priority`} />
          )}
          {item.title}
        </button>
        {parts.length > 0 && (
          <p className="trow-meta">
            {parts.map((p, i) => (
              <span key={i} className="m-part">
                {i > 0 && <span className="m-sep" aria-hidden="true">·</span>}
                {p}
              </span>
            ))}
          </p>
        )}
        <NotesView text={item.notes} clamp />
      </div>
      {onToday && !item.repeat && (
        <button className="to-today" onClick={() => onToday(item)} aria-label={`Move "${item.title}" to Today`}>
          ☀️ Today
        </button>
      )}
    </li>
  )
}
