import { useTranslation } from 'react-i18next'
import { useLocalized } from '../../i18n/useLocalized.ts'
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Skeleton,
  Text,
  Title,
} from '@mantine/core'
import { useState } from 'react'
import { MdArrowBack, MdEdit } from 'react-icons/md'
import { Link, useParams } from 'react-router'
import { getBook } from '../../api/books.ts'
import { ApiError } from '../../api/client.ts'
import { staffRoles } from '../../auth/roles.ts'
import { useAuth } from '../../auth/useAuth.ts'
import type { QueueEntry, Reservation } from '../../api/reservations.ts'
import BookCover from '../../components/BookCover.tsx'
import { useLabels } from '../../i18n/useLabels.ts'
import { getMyHolds } from '../../components/myHolds.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import { useSelectedBranch } from '../../hooks/useSelectedBranch.ts'
import BranchCopiesList from './BranchCopiesList.tsx'
import HoldAction from './HoldAction.tsx'
import QrLabelsButton from './QrLabelsButton.tsx'
import classes from './BookDetailsPage.module.css'

function BookDetailsPage() {
  const { t } = useTranslation(undefined, { keyPrefix: 'bookDetailsPage' })
  const labels = useLabels()
  const localized = useLocalized()
  const { id } = useParams()
  const { user } = useAuth()
  const [homeBranchId] = useSelectedBranch()
  const [chosenBranchId, setChosenBranchId] = useState<number | null>(null)
  // A non-numeric id becomes NaN; the API's {id:int} route answers 404, shown as "not found".
  const {
    data: book,
    error,
    setData: setBook,
    reload: reloadBook,
  } = useApiData((signal) => getBook(Number(id), signal), [id])
  const {
    data: mine,
    error: mineError,
    setData: setMine,
    reload: reloadMine,
  } = useApiData((signal) => getMyHolds(signal), [])

  const backLink = (
    <Anchor component={Link} to="/catalog" className={classes.back}>
      <MdArrowBack size={16} aria-hidden="true" />
      {t('back')}
    </Anchor>
  )

  if (error instanceof ApiError && error.status === 404) {
    return (
      <>
        {backLink}
        <Title order={1}>{t('notFound')}</Title>
        <Text c="dimmed" mt="sm">
          {t('notFoundHint')}
        </Text>
      </>
    )
  }

  if (error) {
    return (
      <>
        {backLink}
        <Alert color="red" title={t('loadFailed')}>
          {error.message}
        </Alert>
      </>
    )
  }

  if (!book) {
    return (
      <>
        {backLink}
        <div className={classes.layout}>
          <Skeleton className={classes.cover} />
          <div className={classes.info}>
            <Skeleton height={32} width="80%" />
            <Skeleton height={16} width="40%" mt={16} />
            <Skeleton height={120} mt={32} />
          </div>
        </div>
      </>
    )
  }

  const facts = [
    { label: t('language'), value: labels.bookLanguage(book.language) },
    { label: t('year'), value: book.year },
    { label: t('isbn'), value: book.isbn },
  ].filter((fact) => fact.value !== null)

  // The clicked card, else your branch, else the first. A choice made on another book falls through.
  const branch =
    book.branches.find((b) => b.branchId === chosenBranchId) ??
    book.branches.find((b) => b.branchId === homeBranchId) ??
    book.branches[0]

  // Arrow functions, not declarations: only they keep the "book is loaded" narrowing from above.
  const handleReserved = (reservation: Reservation) => {
    if (mine) {
      setMine({ ...mine, reservations: [...mine.reservations, reservation] })
    }
    // The reserved copy is no longer free.
    setBook({
      ...book,
      branches: book.branches.map((b) =>
        b.branchId === reservation.branchId
          ? { ...b, freeCopies: b.freeCopies - 1 }
          : b,
      ),
    })
  }

  const handleQueued = (entry: QueueEntry) => {
    if (mine) {
      setMine({ ...mine, queue: [...mine.queue, entry] })
    }
  }

  return (
    <>
      {backLink}
      <div className={classes.layout}>
        <BookCover coverUrl={book.coverUrl} className={classes.cover} />
        <div className={classes.info}>
          <Title order={1} className={classes.title}>
            {book.title}
          </Title>
          <Text className={classes.author}>{book.author}</Text>
          <Badge variant="outline" color="gray" radius="sm" mt={16}>
            {localized(book.category.nameLt, book.category.nameEn)}
          </Badge>
          {book.description && (
            <Text className={classes.description}>{book.description}</Text>
          )}
          <Title order={2} className={classes.sectionTitle}>
            {t('details')}
          </Title>
          <dl className={classes.facts}>
            {facts.map((fact) => (
              <div key={fact.label} className={classes.fact}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={classes.branches}>
          <BranchCopiesList
            branches={book.branches}
            homeBranchId={homeBranchId}
            value={branch?.branchId ?? null}
            onChange={setChosenBranchId}
          />
          {/* Keyed by branch, so an error from one branch isn't shown under another. */}
          <HoldAction
            key={branch?.branchId}
            bookId={book.id}
            branch={branch}
            mine={mine}
            mineError={mineError}
            onReserved={handleReserved}
            onQueued={handleQueued}
            onRefused={() => {
              reloadBook()
              reloadMine()
            }}
          />
          {staffRoles.includes(user.role) && book.branches.length > 0 && (
            <QrLabelsButton bookId={book.id} branches={book.branches} />
          )}
          {staffRoles.includes(user.role) && (
            <Button
              component={Link}
              to={`/admin/books/${book.id}`}
              variant="default"
              fullWidth
              mt="md"
              leftSection={<MdEdit size={18} aria-hidden="true" />}
            >
              {t('edit')}
            </Button>
          )}
        </div>
      </div>
    </>
  )
}

export default BookDetailsPage
