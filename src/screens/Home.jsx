// Small date helpers. Dates are "YYYY-MM-DD", times are "HH:MM", all in your own time zone.

const pad = (n) => String(n).padStart(2, '0')
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const todayKey = () => toKey(new Date())
export const fromKey = (k) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (k, n) => {
  const d = fromKey(k)
  d.setDate(d.getDate() + n)
  return toKey(d)
}
export const daysBetween = (a, b) => Math.round((fromKey(b) - fromKey(a)) / 86400000)

export function formatTime(t) {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ap = h >= 12 ? 'pm' : 'am'
  return `${h % 12 || 12}:${pad(m)} ${ap}`
}

// "5:00 pm", "Tomorrow", "Sat 4 pm", "14 Dec" or "from Tue" for things that have passed.
export function dueLabel(item) {
  if (!item.due_date) return ''
  const today = todayKey()
  const diff = daysBetween(today, item.due_date)
  const d = fromKey(item.due_date)
  const time = item.due_time ? formatTime(item.due_time) : ''
  const weekday = d.toLocaleDateString('en-IN', { weekday: 'short' })
  const dayMonth = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  let day
  if (diff === 0) day = time ? '' : 'Today'
  else if (diff === 1) day = 'Tomorrow'
  else if (diff === -1) day = 'from yesterday'
  else if (diff < 0) day = diff > -7 ? `from ${weekday}` : `from ${dayMonth}`
  else day = diff < 7 ? weekday : dayMonth
  return [day, diff >= 0 ? time : ''].filter(Boolean).join(' ')
}

export function isPast(item) {
  if (!item.due_date) return false
  const today = todayKey()
  if (item.due_date < today) return true
  if (item.due_date > today || !item.due_time) return false
  const now = new Date()
  return item.due_time <= `${pad(now.getHours())}:${pad(now.getMinutes())}`
}

// A link that opens Google Calendar with the event filled in, so your phone can remind you.
export function calendarLink(item) {
  const base = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
  const text = encodeURIComponent(item.title)
  const ymd = item.due_date.replaceAll('-', '')
  let dates
  if (item.due_time) {
    const [h, m] = item.due_time.split(':').map(Number)
    const end = new Date(fromKey(item.due_date))
    end.setHours(h, m + 30)
    dates = `${ymd}T${pad(h)}${pad(m)}00/${toKey(end).replaceAll('-', '')}T${pad(end.getHours())}${pad(end.getMinutes())}00`
  } else {
    dates = `${ymd}/${addDays(item.due_date, 1).replaceAll('-', '')}`
  }
  return `${base}&text=${text}&dates=${dates}&details=${encodeURIComponent('From Acorn 🌰')}`
}

export function greeting() {
  const h = new Date().getHours()
  if (h >= 5 && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 22) return 'Good evening'
  return 'Still up'
}

// Deadline pill: "Overdue, 9 Dec", "Due today", "Due tomorrow", "Due Fri", "Due 20 Dec".
export function deadlineInfo(item) {
  if (!item.deadline) return null
  const diff = daysBetween(todayKey(), item.deadline)
  const d = fromKey(item.deadline)
  const dayMonth = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  if (diff < 0) return { text: `Overdue, ${dayMonth}`, level: 'over' }
  if (diff === 0) return { text: 'Due today', level: 'today' }
  if (diff === 1) return { text: 'Due tomorrow', level: 'soon' }
  if (diff < 7) return { text: `Due ${d.toLocaleDateString('en-IN', { weekday: 'short' })}`, level: 'soon' }
  return { text: `Due ${dayMonth}`, level: '' }
}

export const shiftDays = (key, from, to) => (key ? addDays(key, daysBetween(from, to)) : null)

// True on phones and tablets (touch screens), where focusing a box pops the keyboard up.
export const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches