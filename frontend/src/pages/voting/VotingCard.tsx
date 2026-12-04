import { useTranslation } from 'react-i18next'
import { Loader, Text } from '@mantine/core'
import { MdEvent, MdThumbUp } from 'react-icons/md'
import type { VotingItem } from '../../api/voting.ts'
import BookCover from '../../components/BookCover.tsx'
import { formatDate } from '../../components/formatDateTime.ts'
import classes from './VotingCard.module.css'

type VotingCardProps = {
  item: VotingItem
  mine: boolean
  disabled: boolean
  loading: boolean
  onToggle: () => void
}

// One book in this month's vote. The 👍 chip is the whole interaction: blue is your vote, a click on it takes the vote
// back, a click on another book's chip moves it there. The date is shown because it settles a tie.
function VotingCard({
  item,
  mine,
  disabled,
  loading,
  onToggle,
}: VotingCardProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'votingPage' })
  const label = t(mine ? 'withdrawFor' : 'voteFor', {
    title: item.title,
    count: item.votes,
  })

  return (
    <article aria-label={item.title}>
      <BookCover coverUrl={item.coverUrl} className={classes.cover} />
      <Text title={item.title} lineClamp={2} className={classes.title}>
        {item.title}
      </Text>
      <Text lineClamp={1} className={classes.author}>
        {item.author}
      </Text>
      <Text className={classes.date}>
        <MdEvent aria-hidden="true" />
        {t('proposed', { date: formatDate(item.createdAt) })}
      </Text>
      <button
        type="button"
        className={mine ? `${classes.votes} ${classes.voted}` : classes.votes}
        aria-pressed={mine}
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={onToggle}
      >
        {loading ? (
          <Loader size={14} color="currentColor" />
        ) : (
          <MdThumbUp size={16} aria-hidden="true" />
        )}
        <span>{item.votes}</span>
      </button>
    </article>
  )
}

export default VotingCard
