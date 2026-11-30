import { localeTag } from '../i18n/index.ts'
// Date and time in Vilnius, as in the backend, so it doesn't depend on the reader's device. Used for moments that
// matter to the minute: a loan is due exactly 30 days after borrowing, not at midnight.
const dateTimeFormat: Intl.DateTimeFormatOptions = {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat(localeTag(), dateTimeFormat).format(
    new Date(value),
  )
}

const dateFormat: Intl.DateTimeFormatOptions = {
  timeZone: 'Europe/Vilnius',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}

// The day only (2026-11-30 in Lithuanian, 30/11/2026 in English), for when something was proposed or suggested.
export function formatDate(value: string) {
  return new Intl.DateTimeFormat(localeTag(), dateFormat).format(
    new Date(value),
  )
}
