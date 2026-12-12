// Repeating tasks.
// A rule is a short piece of text saved with the task:
//   "daily"          every day
//   "weekdays"       Monday to Friday
//   "weekly:1,3"     chosen days of the week (0 = Sunday, 1 = Monday … 6 = Saturday)
//   "monthly:15"     the same date every month (a short month uses its last day)
//   "every:3"        every 3 days
// When you tick a repeating task, it's marked done and the next one appears with the next date.

import { addDays, fromKey, toKey, todayKey } from './dates'

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function parseRule(rule) {
  if (!rule) return null
  const [type, arg = ''] = rule.split(':')
  if (type === 'weekly') {
    const days = arg.split(',').filter(Boolean).map(Number).filter((n) => n >= 0 && n <= 6)
    return days.length ? { type, days: [...new Set(days)].sort() } : null
  }
  if (type === 'monthly') return { type, day: Math.min(31, Math.max(1, Number(arg) || 1)) }
  if (type === 'every') return { type, n: Math.max(1, Math.min(365, Number(arg) || 1)) }
  if (type === 'daily' || type === 'weekdays') return { type }
  return null
}

export function makeRule(r) {
  if (!r) return null
  if (r.type === 'weekly') return r.days.length ? `weekly:${[...r.days].sort().join(',')}` : null
  if (r.type === 'monthly') return `monthly:${r.day}`
  if (r.type === 'every') return `every:${r.n}`
  return r.type
}

// The first date after `key` that the rule lands on.
export function nextDate(rule, key) {
  const r = parseRule(rule)
  if (!r) return null
  if (r.type === 'daily') return addDays(key, 1)
  if (r.type === 'every') return addDays(key, r.n)
  if (r.type === 'weekdays' || r.type === 'weekly') {
    const days = r.type === 'weekdays' ? [1, 2, 3, 4, 5] : r.days
    let k = key
    for (let i = 0; i < 7; i++) {
      k = addDays(k, 1)
      if (days.includes(fromKey(k).getDay())) return k
    }
    return null
  }
  // monthly
  const d = fromKey(key)
  for (let step = 0; step < 3; step++) {
    const y = d.getFullYear()
    const m = d.getMonth() + step
    const last = new Date(y, m + 1, 0).getDate()
    const candidate = toKey(new Date(y, m, Math.min(r.day, last)))
    if (candidate > key) return candidate
  }
  return null
}

// When a repeating task is ticked: the next date is after whichever is later, its own date or today.
// So ticking a daily task late doesn't bring it straight back for today.
export function nextOccurrence(item, today = todayKey()) {
  const from = item.due_date && item.due_date > today ? item.due_date : today
  return nextDate(item.repeat, from)
}

const ordinal = (n) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'
  return `${n}${s}`
}

export function repeatLabel(rule) {
  const r = parseRule(rule)
  if (!r) return ''
  if (r.type === 'daily') return 'Daily'
  if (r.type === 'weekdays') return 'Weekdays'
  if (r.type === 'every') return r.n === 1 ? 'Daily' : `Every ${r.n} days`
  if (r.type === 'monthly') return `Monthly, ${ordinal(r.day)}`
  if (r.days.length === 7) return 'Daily'
  return r.days.length === 1 ? `Every ${DAY_SHORT[r.days[0]]}` : r.days.map((d) => DAY_SHORT[d]).join(', ')
}

// The first date a new repeating task lands on, counting today.
export function firstDate(rule, today = todayKey()) {
  const r = parseRule(rule)
  if (!r) return null
  const dow = fromKey(today).getDay()
  if (r.type === 'weekdays' && dow >= 1 && dow <= 5) return today
  if (r.type === 'weekly' && r.days.includes(dow)) return today
  if (r.type === 'monthly') {
    const d = fromKey(today)
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    if (d.getDate() === Math.min(r.day, last)) return today
  }
  if (r.type === 'daily' || r.type === 'every') return today
  return nextDate(rule, today)
}
