import { useLayoutEffect, useRef, useState } from 'react'

const BULLET = /^\s*[-•*]\s+/
const NUMBER = /^\s*(\d+)[.)]\s+/

// Turns plain text into paragraphs, bullet lists and numbered lists.
//   "- milk"  or "• milk"  → bullet
//   "1. call bank"         → numbered
function toBlocks(text) {
  const blocks = []
  text.split('\n').forEach((line) => {
    const last = blocks[blocks.length - 1]
    if (BULLET.test(line)) {
      const item = line.replace(BULLET, '')
      last?.type === 'ul' ? last.items.push(item) : blocks.push({ type: 'ul', items: [item] })
    } else if (NUMBER.test(line)) {
      const item = line.replace(NUMBER, '')
      last?.type === 'ol' ? last.items.push(item) : blocks.push({ type: 'ol', start: Number(line.match(NUMBER)[1]), items: [item] })
    } else if (line.trim()) {
      blocks.push({ type: 'p', text: line })
    }
  })
  return blocks
}

export function NotesView({ text, clamp = false }) {
  const [open, setOpen] = useState(false)
  const [tall, setTall] = useState(false)
  const box = useRef(null)

  useLayoutEffect(() => {
    if (clamp && box.current) setTall(box.current.scrollHeight > box.current.clientHeight + 4)
  }, [text, clamp])

  if (!text?.trim()) return null
  return (
    <div className="notes-wrap">
      <div ref={box} className={`notes ${clamp && !open ? 'is-clamped' : ''} ${clamp && !open && tall ? 'is-cut' : ''}`}>
        {toBlocks(text).map((b, i) =>
          b.type === 'p' ? (
            <p key={i}>{b.text}</p>
          ) : b.type === 'ul' ? (
            <ul key={i}>
              {b.items.map((t, j) => (
                <li key={j}>{t}</li>
              ))}
            </ul>
          ) : (
            <ol key={i} start={b.start}>
              {b.items.map((t, j) => (
                <li key={j}>{t}</li>
              ))}
            </ol>
          )
        )}
      </div>
      {clamp && (tall || open) && (
        <button className="more-btn" onClick={() => setOpen(!open)}>
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}

// A text box with two helper buttons. Enter keeps the list going; Enter on an empty item ends it.
export function NotesEditor({ value, onChange, autoFocus }) {
  const ref = useRef(null)
  const caretAfter = useRef(null)

  // Grow with the text, and put the cursor back in the right place straight after a list change.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight + 2, 360)}px`
    if (caretAfter.current !== null) {
      el.focus()
      el.setSelectionRange(caretAfter.current, caretAfter.current)
      caretAfter.current = null
    }
  }, [value])

  function setText(next, caret) {
    caretAfter.current = caret
    onChange(next)
  }

  // Add (or remove) "- " or "1. " at the start of the selected lines.
  function makeList(kind) {
    const el = ref.current
    const start = value.lastIndexOf('\n', el.selectionStart - 1) + 1
    let end = value.indexOf('\n', el.selectionEnd)
    if (end === -1) end = value.length
    const lines = value.slice(start, end).split('\n')
    const already = lines.every((l) => (kind === 'ul' ? BULLET : NUMBER).test(l))
    const next = lines.map((l, i) => {
      const bare = l.replace(BULLET, '').replace(NUMBER, '')
      if (already) return bare
      return kind === 'ul' ? `- ${bare}` : `${i + 1}. ${bare}`
    })
    const block = next.join('\n')
    setText(value.slice(0, start) + block + value.slice(end), start + block.length)
  }

  function onKeyDown(e) {
    if (e.key !== 'Enter' || e.shiftKey) return
    const el = ref.current
    const pos = el.selectionStart
    const lineStart = value.lastIndexOf('\n', pos - 1) + 1
    const line = value.slice(lineStart, pos)
    const b = line.match(BULLET)
    const n = line.match(NUMBER)
    if (!b && !n) return
    e.preventDefault()
    const marker = b ? b[0] : n[0]
    if (line.trim() === marker.trim()) {
      // Empty item: end the list.
      setText(value.slice(0, lineStart) + value.slice(pos), lineStart)
      return
    }
    const nextMarker = b ? '- ' : `${Number(n[1]) + 1}. `
    const insert = `\n${nextMarker}`
    setText(value.slice(0, pos) + insert + value.slice(pos), pos + insert.length)
  }

  return (
    <div className="notes-editor">
      <div className="notes-tools">
        <button type="button" className="chip" onClick={() => makeList('ul')}>
          • Bullets
        </button>
        <button type="button" className="chip" onClick={() => makeList('ol')}>
          1. Numbers
        </button>
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Add notes, steps or details… (optional)"
        aria-label="Notes"
        rows={3}
        autoFocus={autoFocus}
      />
    </div>
  )
}
