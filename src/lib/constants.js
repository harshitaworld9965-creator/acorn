export const URGENCY = [
  { id: 'now', label: 'Now', emoji: '🔥', hint: 'needs doing today' },
  { id: 'soon', label: 'Soon', emoji: '🌤', hint: 'this week' },
  { id: 'someday', label: 'Someday', emoji: '🌙', hint: 'no rush' },
]

// Work and Home are always there. Any category you make yourself is saved as its own name.
export const STARTER_CATEGORIES = [
  { id: 'work', label: 'Work' },
  { id: 'home', label: 'Home' },
]

export const PRIORITY = [
  { id: 'high', label: 'High', emoji: '🔴' },
  { id: 'medium', label: 'Medium', emoji: '🟡' },
  { id: 'low', label: 'Low', emoji: '🟢' },
]

// "Done" isn't here: ticking the circle is how a task gets done.
export const STATUS = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'In progress' },
  { id: 'waiting', label: 'Waiting' },
]

export const CHEERS = [
  'One less thing in the backpack!',
  'Look at you go.',
  'Done and dusted.',
  'Every little one counts.',
  'That was a good one.',
  'Tiny step, real progress.',
]
