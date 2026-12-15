import { useState } from 'react'
import Sheet from '../components/Sheet'
import { useStore } from '../lib/store'
import { dueLabel } from '../lib/dates'

// Tasks you've tucked away. Bring one back, bring them all back, or delete one for good.
export default function ArchiveSheet({ list, onClose }) {
  const { restore, remove } = useStore()
  const [sure, setSure] = useState(null) // id of the one being deleted
  const sorted = [...list].sort((a, b) => (a.archived_at < b.archived_at ? 1 : -1))

  return (
    <Sheet title="Archived" onClose={onClose}>
      {sorted.length === 0 ? (
        <p className="muted">Nothing archived. Everything is out in the open.</p>
      ) : (
        <>
          <p className="muted small archive-intro">
            These are tucked away, not done. Restore brings one back exactly as it was.
          </p>
          <ul className="archive-list">
            {sorted.map((it) => (
              <li key={it.id}>
                <div className="archive-text">
                  <span className="archive-title">{it.title}</span>
                  {dueLabel(it) && <small>{dueLabel(it)}</small>}
                </div>
                {sure === it.id ? (
                  <span className="archive-actions">
                    <button className="chip danger" onClick={() => (remove(it.id), setSure(null))}>
                      Delete
                    </button>
                    <button className="chip" onClick={() => setSure(null)}>
                      Keep
                    </button>
                  </span>
                ) : (
                  <span className="archive-actions">
                    <button className="chip" onClick={() => restore(it)}>
                      Restore
                    </button>
                    <button className="link-btn small" onClick={() => setSure(it.id)} aria-label={`Delete "${it.title}" for good`}>
                      ✕
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <button className="btn-primary restore-all" onClick={() => (restore(sorted), onClose())}>
            Restore all ({sorted.length})
          </button>
        </>
      )}
    </Sheet>
  )
}
