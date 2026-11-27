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
import { getCurrentRound, getWinners, vote } from '../../api/voting.ts'
import type {
  VotingRound,
  VotingWinner,
  WishlistStatus,
} from '../../api/voting.ts'
import BookCover from '../../components/BookCover.tsx'
import { formatDate } from '../../components/formatDateTime.ts'
import SuggestBookModal from '../../components/SuggestBookModal.tsx'
import { useApiData } from '../../hooks/useApiData.ts'
import { roundEnd, roundTitle, withVote } from './round.ts'
import classes from './VotingPage.module.css'

const text = {
  title: (month: string) => `Balsavimas: ${roundTitle(month)}`,
  rules: (month: string) =>
    `Turite vieną balsą šiame rate; jį galite pakeisti iki ${roundEnd(month)} imtinai. Laimi daugiausiai balsų surinkusi knyga, o lygiųjų atveju – anksčiau pasiūlyta.`,
  closed: 'Balsavimas šiam mėnesiui baigtas, rezultatai netrukus.',
  loadFailed: 'Nepavyko įkelti balsavimo',
  voteFailed: 'Nepavyko balsuoti',
  empty: 'Šiuo metu balsuoti nėra už ką. Trūksta knygos? Pasiūlykite ją.',
  suggest: 'Pasiūlyti knygą',
  suggested: (title: string) =>
    `Ačiū! Pasiūlymą „${title}“ peržiūrės bibliotekininkai. Jo būseną matysite puslapyje „Mano knygos“.`,
  book: 'Knyga',
  votes: 'Balsai',
  info: 'Informacija',
  proposed: (date: string) => `Pasiūlyta ${date}`,
  myVote: 'Jūsų balsas',
  vote: 'Balsuoti',
  winners: 'Ankstesnių ratų laimėtojai',
  round: 'Ratas',
  status: 'Būsena',
  toCatalog: 'Žiūrėti kataloge',
}

const statusLabels: Record<WishlistStatus, { label: string; color: string }> = {
  Proposed: { label: 'Balsuojama', color: 'gray' },
  Won: { label: 'Laimėjo', color: 'brand' },
  Ordered: { label: 'Užsakyta', color: 'yellow' },
  InLibrary: { label: 'Bibliotekoje', color: 'green' },
}

type VotingData = { round: VotingRound; winners: VotingWinner[] }

function VotingPage() {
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

  async function handleVote(itemId: number) {
    if (!data) {
      return
    }
    setVotingId(itemId)
    setVoteError(null)
    try {
      await vote(itemId)
      setData({ ...data, round: withVote(data.round, itemId) })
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
      <Alert color="red" title={text.loadFailed}>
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
        <Title order={1}>{text.title(round.month)}</Title>
        <Button variant="outline" onClick={suggest.open}>
          {text.suggest}
        </Button>
      </Group>
      <Text c="dimmed" mb="xl">
        {text.rules(round.month)}
      </Text>

      {suggestedTitle && (
        <Alert
          color="green"
          mb="md"
          withCloseButton
          onClose={() => setSuggestedTitle(null)}
        >
          {text.suggested(suggestedTitle)}
        </Alert>
      )}
      {!round.isOpen && (
        <Alert color="yellow" mb="md">
          {text.closed}
        </Alert>
      )}
      {voteError && (
        <Alert color="red" title={text.voteFailed} mb="md">
          {voteError}
        </Alert>
      )}

      {round.items.length === 0 ? (
        <Text c="dimmed">{text.empty}</Text>
      ) : (
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="md" className={classes.table}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{text.book}</Table.Th>
                <Table.Th>{text.votes}</Table.Th>
                <Table.Th>{text.info}</Table.Th>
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
                      {text.proposed(formatDate(item.createdAt))}
                      {mine && ` · ${text.myVote.toLowerCase()}`}
                    </Table.Td>
                    <Table.Td className={classes.actions}>
                      {mine ? (
                        <Badge color="green" variant="light">
                          {text.myVote}
                        </Badge>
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
                            {text.vote}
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
            {text.winners}
          </Title>
          <Table.ScrollContainer minWidth={640}>
            <Table verticalSpacing="md" className={classes.table}>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{text.round}</Table.Th>
                  <Table.Th>{text.book}</Table.Th>
                  <Table.Th>{text.status}</Table.Th>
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
                        color={statusLabels[winner.status].color}
                        variant="light"
                      >
                        {statusLabels[winner.status].label}
                      </Badge>
                      {winner.bookId !== null && (
                        <Anchor
                          component={Link}
                          to={`/books/${winner.bookId}`}
                          size="sm"
                          display="block"
                          mt={4}
                        >
                          {text.toCatalog}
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
