import { useTranslation } from 'react-i18next'
import {
  Alert,
  Box,
  Center,
  Loader,
  SimpleGrid,
  Title,
  UnstyledButton,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useState } from 'react'
import { MdAdd, MdBalance, MdEvent, MdHowToVote } from 'react-icons/md'
import { ApiError } from '../../api/client.ts'
import {
  getCurrentRound,
  getWinners,
  vote,
  withdrawVote,
} from '../../api/voting.ts'
import type { VotingRound, VotingWinner } from '../../api/voting.ts'
import EmptyState from '../../components/EmptyState.tsx'
import SuggestBookModal from '../../components/SuggestBookModal.tsx'
import { useApiData } from '../../hooks/useApiData.ts'
import { roundEnd, roundTitle, withVote } from './round.ts'
import VotingCard from './VotingCard.tsx'
import WinnerCard from './WinnerCard.tsx'
import classes from './VotingPage.module.css'

type VotingData = { round: VotingRound; winners: VotingWinner[] }

// Same columns as the catalog grid.
const gridCols = { base: 2, xs: 3, md: 4, lg: 5, xl: 6 }

function VotingPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'votingPage' })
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

  // withdraw: back to no vote; itemId is still the card, for its loading state.
  async function handleVote(itemId: number, withdraw: boolean) {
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
      <Title order={1} mb="sm">
        {t('title', { month: roundTitle(round.month) })}
      </Title>
      <div className={classes.rules}>
        <span className={classes.rule}>
          <MdHowToVote aria-hidden="true" />
          {t('ruleOneVote')}
        </span>
        <span className={classes.rule}>
          <MdEvent aria-hidden="true" />
          {t('ruleUntil', { end: roundEnd(round.month) })}
        </span>
        <span className={classes.rule}>
          <MdBalance aria-hidden="true" />
          {t('ruleTie')}
        </span>
      </div>

      <div className={classes.alerts}>
        {suggestedTitle && (
          <Alert
            color="green"
            withCloseButton
            onClose={() => setSuggestedTitle(null)}
          >
            {t('suggested', { title: suggestedTitle })}
          </Alert>
        )}
        {!round.isOpen && <Alert color="yellow">{t('closed')}</Alert>}
        {voteError && (
          <Alert color="red" title={t('voteFailed')}>
            {voteError}
          </Alert>
        )}
      </div>

      <SimpleGrid cols={gridCols} spacing={20} verticalSpacing={40}>
        <UnstyledButton className={classes.addTile} onClick={suggest.open}>
          <MdAdd size={28} aria-hidden="true" />
          {t('suggest')}
        </UnstyledButton>
        {round.items.map((item) => {
          const mine = item.id === round.myVoteItemId
          return (
            <VotingCard
              key={item.id}
              item={item}
              mine={mine}
              // One at a time: each answer updates the counts the next click starts from.
              disabled={!round.isOpen || votingId !== null}
              loading={votingId === item.id}
              onToggle={() => handleVote(item.id, mine)}
            />
          )
        })}
      </SimpleGrid>
      {round.items.length === 0 && (
        <Box mt="lg">
          <EmptyState icon={MdHowToVote}>{t('empty')}</EmptyState>
        </Box>
      )}

      {winners.length > 0 && (
        <>
          <Title order={2} mt={56} mb="lg">
            {t('winners')}
          </Title>
          <SimpleGrid cols={gridCols} spacing={20} verticalSpacing={40}>
            {winners.map((winner) => (
              <WinnerCard key={winner.month} winner={winner} />
            ))}
          </SimpleGrid>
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
