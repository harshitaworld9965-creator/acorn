import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { todayKey, greeting, formatTime, isPast, calendarLink, dueLabel } from '../lib/dates'
import AddBar from '../components/AddBar'
import TaskList from '../components/TaskList'
import Cheer from '../components/Cheer'
import Sheet from '../components/Sheet'
import { NotesView } from '../components/Notes'
import { pushReady, pushSupported, needsHomeScreen, turnOn as turnOnPush, turnOff as turnOffPush, refresh as refreshPush, sendTest as sendTestPush } from '../lib/push'
import EditSheet from './EditSheet'
import DoneSheet from './DoneSheet'
import ArchiveSheet from './ArchiveSheet'

// How many things Today shows before folding the rest away.
const TODAY_CAP = 3
// Optional tasks nobody has touched for this long tuck themselves into the archive.
const OPTIONAL_FADE_DAYS = 14

const PRIO_RANK = { high: 0, medium: 1, low: 3 }
const rank = (it) => PRIO_RANK[it.priority] ?? 2

function byPriorityThenWhen(a, b) {
  return rank(a) - rank(b) || byWhen(a, b)
}

function byWhen(a, b) {
  const ka = `${a.due_date || '9999'} ${a.due_time || '99'}`
  const kb = `${b.due_date || '9999'} ${b.due_time || '99'}`
  if (ka !== kb) return ka < kb ? -1 : 1
  return a.created_at < b.created_at ? 1 : -1
}

// Where each open task lives:
// - optional: the "If I feel like it" drawer, whatever its date
// - a repeating task on its day (or missed): Routines
// - dated today or earlier, deadline today or earlier, or put in Today on purpose: Today
// - everything else: the Backpack
function placeOf(it, today) {
  if (it.optional) return 'optional'
  if (it.repeat) return it.due_date && it.due_date <= today ? 'routines' : 'backpack'
  if ((it.due_date && it.due_date <= today) || (it.deadline && it.deadline <= today)) return 'today'
  if (it.due_date) return 'backpack'
  return it.urgency === 'now' ? 'today' : 'backpack'
}

export default function Home() {
  const { items, save, remove, finish: finishItem, archive, syncError, retry, loading } = useStore()
  const [editing, setEditing] = useState(null)
  const [sheet, setSheet] = useState(null) // backpack | optional | reminders | thoughts | done | archive
  // Calm shows only a little; Full lays everything out. Remembered on this device.
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem('acorn-mode') === 'full' ? 'full' : 'calm'
    } catch {
      return 'calm'
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('acorn-mode', mode)
    } catch {
      // private browsing: just don't remember
    }
  }, [mode])
  const full = mode === 'full'
  const [showAllToday, setShowAllToday] = useState(false)
  const [openRoutines, setOpenRoutines] = useState(false)
  const [sureArchiveAll, setSureArchiveAll] = useState(false)
  const [cheer, setCheer] = useState(null)
  const [, tickClock] = useState(0)
  const today = todayKey()

  // Re-check the time every 30 seconds so "time's up" shows without reloading.
  useEffect(() => {
    const t = setInterval(() => tickClock((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [])

  const groups = useMemo(() => {
    const open = items.filter((it) => !it.done_at && !it.archived_at && it.kind === 'task')
    const g = { today: [], routines: [], backpack: [], optional: [] }
    open.forEach((it) => g[placeOf(it, today)].push(it))
    Object.values(g).forEach((list) => list.sort(byPriorityThenWhen))
    return g
  }, [items, today])

  // Optional things left untouched for two weeks quietly tuck themselves away.
  useEffect(() => {
    if (loading) return
    const cutoff = Date.now() - OPTIONAL_FADE_DAYS * 86400000
    const stale = groups.optional.filter((it) => new Date(it.updated_at || it.created_at).getTime() < cutoff)
    if (stale.length) archive(stale)
  }, [groups.optional, archive, loading])

  const thoughts = useMemo(
    () => items.filter((it) => it.kind === 'thought' && !it.done_at && !it.archived_at).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [items]
  )
  const reminders = useMemo(
    () => items.filter((it) => !it.done_at && !it.archived_at && !it.optional && it.kind === 'task' && it.due_date && it.due_date <= today).sort(byWhen),
    [items, today]
  )
  // Only reminders still to come today count on the button, so it doesn't shout about past ones.
  const upcoming = reminders.filter((it) => it.due_date === today && it.due_time && !isPast(it)).length
  const archived = useMemo(() => items.filter((it) => it.archived_at && !it.done_at), [items])
  const doneToday = useMemo(
    () => items.filter((it) => it.done_at && new Date(it.done_at).toDateString() === new Date().toDateString()),
    [items, today]
  )

  const finish = useCallback(
    (it) => {
      const next = finishItem(it)
      setCheer(next ? { key: Date.now(), words: `Done! Next one: ${dueLabel(next)} ↻` } : { key: Date.now() })
    },
    [finishItem]
  )
  // Bring something into Today. A future date moves to today so it actually shows up.
  const toToday = useCallback(
    (it) => save({ ...it, urgency: 'now', optional: false, due_date: it.due_date && it.due_date > today ? today : it.due_date }),
    [save, today]
  )

  useReminderNudges(reminders, setCheer)

  const todayCount = groups.today.length
  const hero =
    todayCount === 0
      ? { pose: 'sleepy', line: groups.routines.length ? 'Just your routines today. Nothing else needed.' : 'Nothing for today. Rest is allowed.' }
      : { pose: 'waving', line: `${todayCount} ${todayCount === 1 ? 'thing' : 'things'} for today. Everything else is safe in the backpack.` }
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  const shownToday = full || showAllToday ? groups.today : groups.today.slice(0, TODAY_CAP)
  const hiddenToday = groups.today.length - shownToday.length
  const allOpen = [...groups.today, ...groups.routines, ...groups.backpack, ...groups.optional]

  return (
    <div className="calm">
      <section className="hero">
        <img src={`/hedgehog/${hero.pose}.webp`} alt="" key={hero.pose} />
        <div>
          <p className="eyebrow">{date}</p>
          <h1>{greeting()}, Harshita</h1>
          <p className="muted">{hero.line}</p>
        </div>
        <div className="mode-switch" role="radiogroup" aria-label="How much to show">
          <button role="radio" aria-checked={!full} className={!full ? 'on' : ''} onClick={() => setMode('calm')}>
            🌙 Calm
          </button>
          <button role="radio" aria-checked={full} className={full ? 'on' : ''} onClick={() => setMode('full')}>
            ⚡ Full
          </button>
        </div>
      </section>

      {syncError && (
        <div className="sync-note" role="alert">
          <p>
            <b>Couldn't save to the cloud yet.</b> Your things are safe on this device and will be sent once this is fixed.
            <small>{syncError}</small>
          </p>
          <button className="chip" onClick={retry}>
            Try again
          </button>
        </div>
      )}

      <AddBar />

      {/* Today: only a few things, on purpose. */}
      <section className="sec">
        <div className="sec-head">
          <h2>☀️ Today</h2>
          <span className="muted">just these</span>
        </div>
        {todayCount === 0 ? (
          <p className="empty">Nothing for today. Pick something from the backpack when you're ready, or rest.</p>
        ) : (
          <>
            <TaskList list={shownToday} section="now" onDone={finish} onEdit={setEditing} />
            {!full && groups.today.length > TODAY_CAP && (
              <button className="link-btn more-today" onClick={() => setShowAllToday((v) => !v)}>
                {showAllToday ? 'Show fewer' : `+ ${hiddenToday} more for today`}
              </button>
            )}
          </>
        )}
      </section>

      {/* Routines: repeating things due today, folded into one row. */}
      {groups.routines.length > 0 && (
        <section className={`routines ${openRoutines || full ? 'is-open' : ''}`}>
          <button className="routines-head" onClick={() => setOpenRoutines((v) => !v)} aria-expanded={openRoutines}>
            <span className="routines-icon" aria-hidden="true">↻</span>
            <span className="tgroup-text">
              <b>Routines</b>
              <small>
                {groups.routines.length} for today · tick them as you go
              </small>
            </span>
            <span className="chev" aria-hidden="true">›</span>
          </button>
          {(openRoutines || full) && <TaskList list={groups.routines} section="routines" onDone={finish} onEdit={setEditing} />}
        </section>
      )}

      {full && (
        <>
          <FullSection title="🎒 Backpack" hint="not for today">
            {groups.backpack.length === 0 ? (
              <p className="empty">The backpack is empty.</p>
            ) : (
              <TaskList list={groups.backpack} section="soon" onDone={finish} onEdit={setEditing} onToday={toToday} byDay />
            )}
          </FullSection>
          <FullSection title="🌿 If I feel like it" hint="no pressure">
            {groups.optional.length === 0 ? (
              <p className="empty">Nothing optional right now.</p>
            ) : (
              <TaskList list={groups.optional} section="someday" onDone={finish} onEdit={setEditing} onToday={toToday} />
            )}
          </FullSection>
          <div className="full-pair">
            <FullSection title="⏰ Reminders" hint="today" card>
              <Reminders list={reminders} onEdit={setEditing} />
            </FullSection>
            <FullSection title="💭 Brain dump" hint="to sort" card>
              <BrainDump list={thoughts} save={save} remove={remove} onEdit={setEditing} />
            </FullSection>
          </div>
        </>
      )}

      {/* Calm: everything else sits behind small buttons. */}
      <nav className={`quick ${full ? 'quick-full' : ''}`} aria-label="More">
        {!full && (
          <>
        <button className="quick-btn" onClick={() => setSheet('backpack')}>
          <span aria-hidden="true">🎒</span> Backpack <b>{groups.backpack.length}</b>
        </button>
        <button className="quick-btn" onClick={() => setSheet('optional')}>
          <span aria-hidden="true">🌿</span> If I feel like it <b>{groups.optional.length}</b>
        </button>
        <button className="quick-btn" onClick={() => setSheet('reminders')}>
          <span aria-hidden="true">⏰</span> Reminders {upcoming > 0 && <b>{upcoming} later</b>}
        </button>
        <button className="quick-btn" onClick={() => setSheet('thoughts')}>
          <span aria-hidden="true">💭</span> Brain dump <b>{thoughts.length}</b>
        </button>
          </>
        )}
        <button className="quick-btn done" onClick={() => setSheet('done')}>
          <span aria-hidden="true">✓</span> Done today <b>{doneToday.length}</b>
        </button>
      </nav>

      <div className="archive-bar">
        {sureArchiveAll ? (
          <div className="confirm">
            <span>Archive all {allOpen.length} to-dos? They'll be tucked away, and you can bring them back any time.</span>
            <button className="chip danger" onClick={() => (archive(allOpen), setSureArchiveAll(false))}>
              Archive all
            </button>
            <button className="chip" onClick={() => setSureArchiveAll(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <>
            {allOpen.length > 0 && (
              <button className="link-btn small muted-link" onClick={() => setSureArchiveAll(true)}>
                Archive all to-dos
              </button>
            )}
            {archived.length > 0 && (
              <button className="link-btn small muted-link" onClick={() => setSheet('archive')}>
                📦 Archived ({archived.length})
              </button>
            )}
          </>
        )}
      </div>

      {sheet === 'backpack' && (
        <Sheet title="🎒 Backpack" onClose={() => setSheet(null)}>
          <p className="muted small sheet-intro">Everything that isn't for today. Tap "Today" to bring one out.</p>
          {groups.backpack.length === 0 ? (
            <p className="empty">The backpack is empty.</p>
          ) : (
            <TaskList list={groups.backpack} section="soon" onDone={finish} onEdit={setEditing} onToday={toToday} byDay />
          )}
        </Sheet>
      )}
      {sheet === 'optional' && (
        <Sheet title="🌿 If I feel like it" onClose={() => setSheet(null)}>
          <p className="muted small sheet-intro">
            No pressure here: nothing turns red and nothing pings you. Things left untouched for {OPTIONAL_FADE_DAYS} days tuck themselves into the archive.
          </p>
          {groups.optional.length === 0 ? (
            <p className="empty">Nothing optional right now. Tap 🌿 Optional when adding a task.</p>
          ) : (
            <TaskList list={groups.optional} section="someday" onDone={finish} onEdit={setEditing} onToday={toToday} />
          )}
        </Sheet>
      )}
      {sheet === 'reminders' && (
        <Sheet title="⏰ Reminders" onClose={() => setSheet(null)}>
          <Reminders list={reminders} onEdit={setEditing} />
        </Sheet>
      )}
      {sheet === 'thoughts' && (
        <Sheet title="💭 Brain dump" onClose={() => setSheet(null)}>
          <BrainDump list={thoughts} save={save} remove={remove} onEdit={setEditing} />
        </Sheet>
      )}
      {sheet === 'done' && <DoneSheet done={doneToday} onClose={() => setSheet(null)} />}
      {sheet === 'archive' && <ArchiveSheet list={archived} onClose={() => setSheet(null)} />}
      {editing && <EditSheet item={editing} onClose={() => setEditing(null)} />}
      {cheer && <Cheer key={cheer.key} pose={cheer.pose} words={cheer.words} onDone={() => setCheer(null)} />}
    </div>
  )
}

function FullSection({ title, hint, card = false, children }) {
  return (
    <section className={`sec ${card ? 'full-card' : ''}`}>
      <div className="sec-head">
        <h2>{title}</h2>
        <span className="muted">{hint}</span>
      </div>
      {children}
    </section>
  )
}

function Reminders({ list, onEdit }) {
  return (
    <div className="sheet-section">
      <p className="muted small">{pushReady ? 'Things with a time ping you when it arrives.' : 'Tap 📅 to add one to your calendar, so your phone reminds you.'}</p>
      {list.length === 0 ? (
        <p className="empty">Nothing with a date today.</p>
      ) : (
        <ul className="rem-list">
          {list.map((it) => {
            const past = isPast(it)
            const label = it.due_date < todayKey() ? dueLabel(it) : it.due_time ? formatTime(it.due_time) : 'today'
            return (
              <li key={it.id} className={past && it.due_time ? 'is-up' : ''}>
                <button className="rem-title" onClick={() => onEdit(it)}>
                  {it.title}
                </button>
                <span className="rem-time">{past && it.due_time ? "time's up" : label}</span>
                <a className="cal" href={calendarLink(it)} target="_blank" rel="noreferrer" aria-label={`Add "${it.title}" to Google Calendar`}>
                  📅
                </a>
              </li>
            )
          })}
        </ul>
      )}
      <Notify />
    </div>
  )
}

// Turn real notifications on or off for this device.
function Notify() {
  const [state, setState] = useState('checking') // checking | off | on | blocked | busy
  const [note, setNote] = useState('')
  const hasNotification = typeof Notification !== 'undefined'

  useEffect(() => {
    if (!pushReady || !pushSupported) return setState('off')
    if (Notification.permission === 'denied') return setState('blocked')
    refreshPush().then((on) => setState(on ? 'on' : 'off'))
  }, [])

  // Without the Supabase sender set up yet, fall back to nudges while Acorn is open.
  if (!pushReady) {
    if (!hasNotification || Notification.permission !== 'default') return null
    return (
      <button className="link-btn small" onClick={() => Notification.requestPermission().then(() => setState('off'))}>
        Ping me while Acorn is open
      </button>
    )
  }
  if (needsHomeScreen) return <p className="notify-note">To get notifications on iPhone or iPad, add Acorn to your Home Screen first (Share → Add to Home Screen), then open it from there.</p>
  if (!pushSupported) return <p className="notify-note">This browser can't show notifications.</p>
  if (state === 'checking') return null
  if (state === 'blocked') return <p className="notify-note">Notifications are blocked for Acorn. Allow them in this browser's site settings, then reload.</p>

  async function on() {
    setState('busy')
    setNote('')
    try {
      await turnOnPush()
      setState('on')
      setNote('Notifications are on for this device.')
    } catch (e) {
      setState(e.message === 'blocked' ? 'blocked' : 'off')
      if (e.message !== 'blocked' && e.message !== 'not-now') setNote(`Couldn't turn them on: ${e.message}`)
    }
  }
  async function off() {
    setState('busy')
    await turnOffPush().catch(() => {})
    setState('off')
    setNote('')
  }
  async function test() {
    setNote('Sending…')
    try {
      const r = await sendTestPush()
      setNote(r?.sent ? 'Sent! It should pop up in a moment.' : "Nothing was sent. Try turning notifications off and on again.")
    } catch (e) {
      setNote(`The test didn't go through: ${e.message}`)
    }
  }

  return (
    <div className="notify">
      {state === 'on' ? (
        <>
          <p className="notify-on">🔔 On for this device</p>
          <div className="notify-actions">
            <button className="chip" onClick={test}>
              Send a test
            </button>
            <button className="link-btn small" onClick={off}>
              Turn off
            </button>
          </div>
        </>
      ) : (
        <button className="chip notify-btn" onClick={on} disabled={state === 'busy'}>
          🔔 {state === 'busy' ? 'Turning on…' : 'Notify me on this device'}
        </button>
      )}
      {note && <p className="notify-note">{note}</p>}
    </div>
  )
}

function BrainDump({ list, save, remove, onEdit }) {
  const [sorting, setSorting] = useState(null)
  return (
    <div className="sheet-section">
      <p className="muted small">Thoughts waiting to be sorted. "Sort" turns one into a task.</p>
      {list.length === 0 ? (
        <p className="empty">Your head is clear for now.</p>
      ) : (
        <ul className="thoughts">
          {list.map((it) => (
            <li key={it.id}>
              <div className="thought-row">
                <div className="task-body">
                  <button className="thought-title" onClick={() => onEdit(it)}>
                    {it.title}
                  </button>
                  <NotesView text={it.notes} clamp />
                </div>
                <button className="sort-btn" onClick={() => setSorting(sorting === it.id ? null : it.id)}>
                  {sorting === it.id ? 'Close' : 'Sort ›'}
                </button>
              </div>
              {sorting === it.id && (
                <div className="sort-row">
                  <button className="chip" onClick={() => (save({ ...it, kind: 'task', urgency: 'now' }), setSorting(null))}>
                    ☀️ Today
                  </button>
                  <button className="chip" onClick={() => (save({ ...it, kind: 'task', urgency: 'soon' }), setSorting(null))}>
                    🎒 Backpack
                  </button>
                  <button className="chip" onClick={() => (save({ ...it, kind: 'task', urgency: 'someday', optional: true }), setSorting(null))}>
                    🌿 Optional
                  </button>
                  <button className="chip danger" onClick={() => remove(it.id)}>
                    Let it go
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// While Acorn is open, a gentle nudge appears when a reminder's time arrives.
function useReminderNudges(reminders, setCheer) {
  const told = useRef(new Set())
  useEffect(() => {
    const check = () => {
      reminders.forEach((it) => {
        if (!it.due_time || it.due_date !== todayKey() || !isPast(it) || told.current.has(it.id)) return
        told.current.add(it.id)
        // Only nudge for things whose time arrived in the last 10 minutes.
        const [h, m] = it.due_time.split(':').map(Number)
        const due = new Date()
        due.setHours(h, m, 0, 0)
        if (Date.now() - due.getTime() > 10 * 60 * 1000) return
        setCheer({ key: Date.now(), pose: 'clock', words: `It's time: ${it.title}` })
        // With push set up, Supabase sends the real notification, so only the hedgehog pops up here.
        if (!pushReady && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Acorn 🌰', { body: it.title, icon: '/icons/icon-192.png' })
          } catch {
            // some browsers only allow notifications from the service worker
          }
        }
      })
    }
    check()
    const t = setInterval(check, 30000)
    return () => clearInterval(t)
  }, [reminders, setCheer])
}
