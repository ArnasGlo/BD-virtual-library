import { useTranslation } from 'react-i18next'
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Center,
  Group,
  Loader,
  Table,
  Text,
  Title,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client.ts'
import {
  getCurrentRound,
  getWinners,
  vote,
  withdrawVote,
} from '../../api/voting.ts'
import type { VotingRound, VotingWinner } from '../../api/voting.ts'
import BookCover from '../../components/BookCover.tsx'
import { formatDate } from '../../components/formatDateTime.ts'
import { wishlistStatusColors } from '../../components/statusColors.ts'
import { useLabels } from '../../i18n/useLabels.ts'
import SuggestBookModal from '../../components/SuggestBookModal.tsx'
import { useApiData } from '../../hooks/useApiData.ts'
import { roundEnd, roundTitle, withVote } from './round.ts'
import classes from './VotingPage.module.css'

type VotingData = { round: VotingRound; winners: VotingWinner[] }

function VotingPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'votingPage' })
  const labels = useLabels()
  const { data, error, setData, reload } = useApiData<VotingData>(
    async (signal) => {
      const [round, winners] = await Promise.all([
        getCurrentRound(signal),
        getWinners(signal),
      ])
      return { round, winners }
    },
    [],
  )
  const [votingId, setVotingId] = useState<number | null>(null)
  const [voteError, setVoteError] = useState<string | null>(null)
  const [suggestedTitle, setSuggestedTitle] = useState<string | null>(null)
  const [suggestOpened, suggest] = useDisclosure(false)

  // withdraw: back to no vote; itemId is still the row, for its loading state.
  async function handleVote(itemId: number, withdraw = false) {
    if (!data) {
      return
    }
    setVotingId(itemId)
    setVoteError(null)
    try {
      await (withdraw ? withdrawVote() : vote(itemId))
      setData({
        ...data,
        round: withVote(data.round, withdraw ? null : itemId),
      })
    } catch (err) {
      setVoteError((err as Error).message)
      // The round closed or the book left voting since the page loaded: show the list as it is now.
      if (err instanceof ApiError && err.status === 409) {
        reload()
      }
    } finally {
      setVotingId(null)
    }
  }

  if (error) {
    return (
      <Alert color="red" title={t('loadFailed')}>
        {error.message}
      </Alert>
    )
  }
  if (!data) {
    return (
      <Center py="xl">
        <Loader />
      </Center>
    )
  }

  const { round, winners } = data
  return (
    <>
      <Group justify="space-between" align="flex-start" mb="xs">
        <Title order={1}>
          {t('title', { month: roundTitle(round.month) })}
        </Title>
        <Button variant="outline" onClick={suggest.open}>
          {t('suggest')}
        </Button>
      </Group>
      <Text c="dimmed" mb="xl">
        {t('rules', { end: roundEnd(round.month) })}
      </Text>

      {suggestedTitle && (
        <Alert
          color="green"
          mb="md"
          withCloseButton
          onClose={() => setSuggestedTitle(null)}
        >
          {t('suggested', { title: suggestedTitle })}
        </Alert>
      )}
      {!round.isOpen && (
        <Alert color="yellow" mb="md">
          {t('closed')}
        </Alert>
      )}
      {voteError && (
        <Alert color="red" title={t('voteFailed')} mb="md">
          {voteError}
        </Alert>
      )}

      {round.items.length === 0 ? (
        <Text c="dimmed">{t('empty')}</Text>
      ) : (
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="md" className={classes.table}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('book')}</Table.Th>
                <Table.Th>{t('votes')}</Table.Th>
                <Table.Th>{t('info')}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {round.items.map((item) => {
                const mine = item.id === round.myVoteItemId
                return (
                  <Table.Tr key={item.id}>
                    <Table.Td>
                      <div className={classes.book}>
                        <BookCover
                          coverUrl={item.coverUrl}
                          className={classes.cover}
                        />
                        <div>
                          <Text fw={600}>{item.title}</Text>
                          <Text size="sm" c="dimmed">
                            {item.author}
                          </Text>
                        </div>
                      </div>
                    </Table.Td>
                    <Table.Td className={classes.votes}>{item.votes}</Table.Td>
                    <Table.Td>
                      {t('proposed', { date: formatDate(item.createdAt) })}
                      {mine && ` · ${t('myVote').toLowerCase()}`}
                    </Table.Td>
                    <Table.Td className={classes.actions}>
                      {mine ? (
                        <Group gap="xs" justify="flex-end" wrap="nowrap">
                          <Badge color="green" variant="light">
                            {t('myVote')}
                          </Badge>
                          {round.isOpen && (
                            <Button
                              variant="subtle"
                              color="gray"
                              size="xs"
                              loading={votingId === item.id}
                              disabled={votingId !== null}
                              onClick={() => handleVote(item.id, true)}
                            >
                              {t('withdraw')}
                            </Button>
                          )}
                        </Group>
                      ) : (
                        round.isOpen && (
                          <Button
                            variant="default"
                            size="xs"
                            loading={votingId === item.id}
                            // One at a time: each answer updates the counts the next click starts from.
                            disabled={votingId !== null}
                            onClick={() => handleVote(item.id)}
                          >
                            {t('vote')}
                          </Button>
                        )
                      )}
                    </Table.Td>
                  </Table.Tr>
                )
              })}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}

      {winners.length > 0 && (
        <>
          <Title order={2} mt={48} mb="md">
            {t('winners')}
          </Title>
          <Table.ScrollContainer minWidth={640}>
            <Table verticalSpacing="md" className={classes.table}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('round')}</Table.Th>
                  <Table.Th>{t('book')}</Table.Th>
                  <Table.Th>{t('status')}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {winners.map((winner) => (
                  <Table.Tr key={winner.month}>
                    <Table.Td>{winner.month.slice(0, 7)}</Table.Td>
                    <Table.Td>
                      <div className={classes.book}>
                        <BookCover
                          coverUrl={winner.coverUrl}
                          className={classes.cover}
                        />
                        <div>
                          <Text fw={600}>{winner.title}</Text>
                          <Text size="sm" c="dimmed">
                            {winner.author}
                          </Text>
                        </div>
                      </div>
                    </Table.Td>
                    <Table.Td>
                      <Badge
                        color={wishlistStatusColors[winner.status]}
                        variant="light"
                      >
                        {labels.wishlistStatus(winner.status)}
                      </Badge>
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
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </>
      )}

      <SuggestBookModal
        opened={suggestOpened}
        onClose={suggest.close}
        onSuggested={(suggestion) => {
          setSuggestedTitle(suggestion.title)
          suggest.close()
        }}
      />
    </>
  )
}

export default VotingPage
