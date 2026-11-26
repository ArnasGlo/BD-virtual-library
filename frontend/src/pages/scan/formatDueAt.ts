// A loan is due at the exact moment it was borrowed, 30 days later, so the time is shown too: it turns overdue then,
// not at midnight. Vilnius time, as in the backend, so it doesn't depend on the reader's device.
const dueAtFormat = new Intl.DateTimeFormat('lt-LT', {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDueAt(dueAt: string) {
  return dueAtFormat.format(new Date(dueAt))
}
