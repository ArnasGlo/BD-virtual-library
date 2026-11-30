import type { VotingRound } from '../../api/voting.ts'
import { localeTag } from '../../i18n/index.ts'

// month is the round's first day, YYYY-MM-DD. Read in UTC, so the device's zone can't move it to another month.
const monthTitle: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: 'long',
  timeZone: 'UTC',
}
const day: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'UTC',
}

// "2026 m. lapkritis" / "November 2026"
export function roundTitle(month: string) {
  return new Intl.DateTimeFormat(localeTag(), monthTitle).format(
    new Date(`${month}T00:00:00Z`),
  )
}

// The last day of the round's month: day 0 of the next month.
export function roundEnd(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(localeTag(), day).format(
    new Date(Date.UTC(year, monthNumber, 0)),
  )
}

// The round after your vote moved to itemId. The rows keep their order until the next load, so the row you just
// clicked doesn't jump away under the pointer.
// itemId null: the vote was withdrawn.
export function withVote(
  round: VotingRound,
  itemId: number | null,
): VotingRound {
  const previous = round.myVoteItemId
  return {
    ...round,
    myVoteItemId: itemId,
    items: round.items.map((item) => {
      if (item.id === itemId && item.id !== previous) {
        return { ...item, votes: item.votes + 1 }
      }
      if (item.id === previous && item.id !== itemId) {
        return { ...item, votes: item.votes - 1 }
      }
      return item
    }),
  }
}
