import { localeTag } from '../i18n/index.ts'
// Same zone as Library:TimeZone in the backend, so the date doesn't depend on the reader's device.
const lastPickupDay: Intl.DateTimeFormatOptions = {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}

// ExpiresAt is Vilnius midnight after the last pickup day; one millisecond earlier is still that day.
export function formatPickupDeadline(expiresAt: string) {
  return new Intl.DateTimeFormat(localeTag(), lastPickupDay).format(
    new Date(Date.parse(expiresAt) - 1),
  )
}
