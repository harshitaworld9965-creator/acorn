import Sheet from '../components/Sheet'
import { useStore } from '../lib/store'

// Things you finished today. "Undo" puts one back if you ticked it by mistake.
export default function DoneSheet({ done, onClose }) {
  const { save } = useStore()
  return (
    <Sheet title="Done today" onClose={onClose}>
      {done.length === 0 ? (
        <p className="muted">Nothing ticked yet, and that's okay.</p>
      ) : (
        <ul className="done-list">
          {done.map((it) => (
            <li key={it.id}>
              <span className="done-check" aria-hidden="true">✓</span>
              <span className="done-title">{it.title}</span>
              <button className="chip" onClick={() => save({ ...it, done_at: null })}>
                Undo
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
