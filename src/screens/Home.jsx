import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { URGENCY } from '../lib/constants'
import { todayKey, greeting, formatTime, isPast, calendarLink, dueLabel, daysBetween } from '../lib/dates'
import AddBar from '../components/AddBar'
import TaskList from '../components/TaskList'
import Cheer from '../components/Cheer'
import { NotesView } from '../components/Notes'
import { pushReady, pushSupported, needsHomeScreen, turnOn as turnOnPush, turnOff as turnOffPush, refresh as refreshPush, sendTest as sendTestPush } from '../lib/push'
import EditSheet from './EditSheet'
import DoneSheet from './DoneSheet'
import ArchiveSheet from './ArchiveSheet'

// Where a task shows up:
// - dated today or earlier, or deadline today or earlier → Now
// - a repeating task on any later day → Soon, then it moves into Now on its day
// - any other task dated in the next 7 days → Soon; further ahead → Someday
// - no date → wherever you put it
function effectiveUrgency(it, today) {
  if ((it.due_date && it.due_date <= today) || (it.deadline && it.deadline <= today)) return 'now'
  if (it.due_date && it.repeat) return 'soon'
  if (it.due_date) return daysBetween(today, it.due_date) <= 7 ? 'soon' : 'someday'
  return it.urgency
}

const PRIO_RANK = { high: 0, medium: 1, low: 3 }
const rank = (it) => PRIO_RANK[it.priority] ?? 2

// Sort: higher priority first, then things with a time (earliest first), then dated things, then newest added.
function byPriorityThenWhen(a, b) {
  return rank(a) - rank(b) || byWhen(a, b)
}

function byWhen(a, b) {
  const ka = `${a.due_date || '9999'} ${a.due_time || '99'}`
  const kb = `${b.due_date || '9999'} ${b.due_time || '99'}`
  if (ka !== kb) return ka < kb ? -1 : 1
  return a.created_at < b.created_at ? 1 : -1
}

export default function Home() {
  const { items, save, remove, finish: finishItem, archive, syncError, retry } = useStore()
  const [editing, setEditing] = useState(null)
  const [showDone, setShowDone] = useState(false)
  const [showArchive, setShowArchive] = useState(false)
  const [sureArchiveAll, setSureArchiveAll] = useState(false)
  const [openSomeday, setOpenSomeday] = useState(false)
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
    const g = { now: [], soon: [], someday: [] }
    open.forEach((it) => g[effectiveUrgency(it, today)].push(it))
    Object.values(g).forEach((list) => list.sort(byPriorityThenWhen))
    return g
  }, [items, today])

  const thoughts = useMemo(
    () => items.filter((it) => it.kind === 'thought' && !it.done_at && !it.archived_at).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [items]
  )
  const reminders = useMemo(
    () => items.filter((it) => !it.done_at && !it.archived_at && it.kind === 'task' && it.due_date && it.due_date <= today).sort(byWhen),
    [items, today]
  )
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

  useReminderNudges(reminders, setCheer)

  // Which hedgehog says hello depends on the day.
  const nowCount = groups.now.length
  const total = nowCount + groups.soon.length + groups.someday.length
  const hero =
    total === 0
      ? { pose: 'sleepy', line: 'Nothing waiting. Rest is allowed.' }
      : nowCount === 0
        ? { pose: 'sleepy', line: 'Nothing urgent today. Everything is safe in the backpack.' }
        : nowCount > 5
          ? { pose: 'busy', line: `Busy day, ${nowCount} things for now. One at a time, we've got this.` }
          : { pose: 'waving', line: `${nowCount} ${nowCount === 1 ? 'thing' : 'things'} for now. Everything else is safe in the backpack.` }

  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
  const [now, soon, someday] = URGENCY

  return (
    <div className="home">
      <main className="main">
        <section className="hero">
          <img src={`/hedgehog/${hero.pose}.webp`} alt="" key={hero.pose} />
          <div>
            <p className="eyebrow">{date}</p>
            <h1>{greeting()}, Harshita</h1>
            <p className="muted">{hero.line}</p>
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

        <div className="archive-bar">
          {sureArchiveAll ? (
            <div className="confirm">
              <span>
                Archive all {total} to-dos? They'll be tucked away, and you can bring them back any time.
              </span>
              <button className="chip danger" onClick={() => (archive([...groups.now, ...groups.soon, ...groups.someday]), setSureArchiveAll(false))}>
                Archive all
              </button>
              <button className="chip" onClick={() => setSureArchiveAll(false)}>
                Cancel
              </button>
            </div>
          ) : (
            <>
              {total > 0 && (
                <button className="link-btn small" onClick={() => setSureArchiveAll(true)}>
                  Archive all to-dos
                </button>
              )}
              {archived.length > 0 && (
                <button className="link-btn small muted-link" onClick={() => setShowArchive(true)}>
                  📦 Archived ({archived.length})
                </button>
              )}
            </>
          )}
        </div>

        <Section u={now} list={groups.now} onDone={finish} onEdit={setEditing} empty="Nothing for right now. Breathe." />

        <div className="pair">
          <Section u={soon} list={groups.soon} onDone={finish} onEdit={setEditing} empty="Nothing for this week yet." byDay />
          <section className="sec">
            <div className="sec-head">
              <h2>
                {someday.emoji} {someday.label}
              </h2>
              <span className="muted">{someday.hint}</span>
            </div>
            {groups.someday.length === 0 ? (
              <p className="empty">Nothing parked here.</p>
            ) : openSomeday ? (
              <>
                <TaskList list={groups.someday} section="someday" onDone={finish} onEdit={setEditing} />
                <button className="link-btn" onClick={() => setOpenSomeday(false)}>
                  Fold away
                </button>
              </>
            ) : (
              <button className="parked" onClick={() => setOpenSomeday(true)}>
                <span>
                  {groups.someday.length} {groups.someday.length === 1 ? 'thing' : 'things'} parked safely
                </span>
                <span className="muted">Show ›</span>
              </button>
            )}
          </section>
        </div>
      </main>

      <aside className="side">
        <Reminders list={reminders} onEdit={setEditing} />
        <BrainDump list={thoughts} save={save} remove={remove} onEdit={setEditing} />
        <button className="done-card" onClick={() => setShowDone(true)}>
          <img src="/hedgehog/cheering.webp" alt="" />
          <span>
            <b>
              {doneToday.length} done today
            </b>
            <small>{doneToday.length ? 'Every little one counts. Tap to see.' : 'No pressure. Tick one when you can.'}</small>
          </span>
        </button>
      </aside>

      {editing && <EditSheet item={editing} onClose={() => setEditing(null)} />}
      {showArchive && <ArchiveSheet list={archived} onClose={() => setShowArchive(false)} />}
      {showDone && <DoneSheet done={doneToday} onClose={() => setShowDone(false)} />}
      {cheer && <Cheer key={cheer.key} pose={cheer.pose} words={cheer.words} onDone={() => setCheer(null)} />}
    </div>
  )
}

function Section({ u, list, onDone, onEdit, empty, byDay = false }) {
  return (
    <section className={`sec sec-${u.id}`}>
      <div className="sec-head">
        <h2>
          {u.emoji} {u.label}
        </h2>
        <span className="muted">{u.hint}</span>
      </div>
      {list.length === 0 ? (
        <p className="empty">{empty}</p>
      ) : (
        <TaskList list={list} section={u.id} onDone={onDone} onEdit={onEdit} byDay={byDay} />
      )}
    </section>
  )
}

function Reminders({ list, onEdit }) {
  return (
    <section className="card">
      <img className="card-art" src="/hedgehog/clock.webp" alt="" />
      <h3>Reminders today</h3>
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
    </section>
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
    <section className="card">
      <img className="card-art" src="/hedgehog/thinking.webp" alt="" />
      <h3>Brain dump</h3>
      <p className="muted small">Thoughts waiting to be sorted</p>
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
                  {URGENCY.map((u) => (
                    <button key={u.id} className="chip" onClick={() => (save({ ...it, kind: 'task', urgency: u.id }), setSorting(null))}>
                      {u.emoji} {u.label}
                    </button>
                  ))}
                  <button className="chip danger" onClick={() => remove(it.id)}>
                    Let it go
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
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
