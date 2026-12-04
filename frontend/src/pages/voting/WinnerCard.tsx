import { useTranslation } from 'react-i18next'
import { Anchor, Text } from '@mantine/core'
import { MdEmojiEvents } from 'react-icons/md'
import { Link } from 'react-router'
import type { VotingWinner } from '../../api/voting.ts'
import BookCover from '../../components/BookCover.tsx'
import StatusBadge from '../../components/StatusBadge.tsx'
import { wishlistStatusLooks } from '../../components/statusLooks.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import { roundTitle } from './round.ts'
import classes from './VotingCard.module.css'

type WinnerCardProps = {
  winner: VotingWinner
}

// A past round's winner: which month, and how far the library got with buying it.
function WinnerCard({ winner }: WinnerCardProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'votingPage' })
  const labels = useLabels()

  return (
    <article aria-label={winner.title}>
      <BookCover coverUrl={winner.coverUrl} className={classes.cover} />
      <Text title={winner.title} lineClamp={2} className={classes.title}>
        {winner.title}
      </Text>
      <Text lineClamp={1} className={classes.author}>
        {winner.author}
      </Text>
      <Text className={classes.month}>
        <MdEmojiEvents aria-hidden="true" />
        {roundTitle(winner.month)}
      </Text>
      <StatusBadge
        {...wishlistStatusLooks[winner.status]}
        className={classes.winnerStatus}
      >
        {labels.wishlistStatus(winner.status)}
      </StatusBadge>
      {winner.bookId !== null && (
        <Anchor
          component={Link}
          to={`/books/${winner.bookId}`}
          size="sm"
          display="block"
          mt={4}
        >
          {t('toCatalog')}
        </Anchor>
      )}
    </article>
  )
}

export default WinnerCard
