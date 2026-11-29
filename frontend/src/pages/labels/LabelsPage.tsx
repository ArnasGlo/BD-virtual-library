import {
  Alert,
  Anchor,
  Button,
  Group,
  Loader,
  Text,
  Title,
} from '@mantine/core'
import { MdArrowBack, MdPrint } from 'react-icons/md'
import { Link, useParams, useSearchParams } from 'react-router'
import { getBookCopies } from '../../api/adminBooks.ts'
import { ApiError } from '../../api/client.ts'
import { formatCopyCode } from '../../components/copyCode.ts'
import { useApiData } from '../../hooks/useApiData.ts'
import QrCode from './QrCode.tsx'
import classes from './LabelsPage.module.css'

// 5 × 7 labels of 38 mm fit an A4 sheet with room for the printer's margins.
const labelsPerSheet = 35

const text = {
  back: 'Atgal į knygą',
  title: 'QR lipdukai',
  count: (n: number) => `${n} lipd.`,
  hint: 'Spausdinkite A4 lape be mastelio keitimo (100 %).',
  print: 'Spausdinti',
  loadFailed: 'Nepavyko įkelti egzempliorių',
  empty: 'Pasirinktuose padaliniuose nėra egzempliorių.',
  notFound: 'Knyga nerasta',
}

// A print-only page outside the app shell, so the sheets are all that prints.
function LabelsPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const branchIds = searchParams.getAll('branch').map(Number)
  // Set by the staff copies list to reprint single labels or print just the copies added.
  const copyIds = searchParams.getAll('copy').map(Number)
  const { data, error } = useApiData(
    (signal) => getBookCopies(Number(id), signal),
    [id],
  )

  const backLink = (
    <Anchor component={Link} to={`/books/${id}`} className={classes.back}>
      <MdArrowBack size={16} aria-hidden="true" />
      {text.back}
    </Anchor>
  )

  if (error) {
    return (
      <div className={classes.toolbar}>
        {backLink}
        {/* A non-numeric id fails the API's {bookId:int} route, so it is "not found" too. */}
        {error instanceof ApiError && error.status === 404 ? (
          <Title order={1} size="h3" mt="md">
            {text.notFound}
          </Title>
        ) : (
          <Alert color="red" title={text.loadFailed} mt="md">
            {error.message}
          </Alert>
        )}
      </div>
    )
  }

  if (!data) {
    return (
      <div className={classes.toolbar}>
        <Loader />
      </div>
    )
  }

  // A Lost copy is on no shelf; a borrowed one comes back and keeps its label.
  const labels = data.copies.filter(
    (copy) =>
      copy.state !== 'Lost' &&
      (branchIds.length === 0 || branchIds.includes(copy.branchId)) &&
      (copyIds.length === 0 || copyIds.includes(copy.id)),
  )
  const sheets = Array.from(
    { length: Math.ceil(labels.length / labelsPerSheet) },
    (_, i) => labels.slice(i * labelsPerSheet, (i + 1) * labelsPerSheet),
  )

  return (
    <>
      <div className={classes.toolbar}>
        {backLink}
        <Group justify="space-between" align="flex-end" mt="md">
          <div>
            <Title order={1} size="h3">
              {text.title}: {data.title}
            </Title>
            <Text size="sm" c="dimmed">
              {text.count(labels.length)} · {text.hint}
            </Text>
          </div>
          <Button
            leftSection={<MdPrint size={18} aria-hidden="true" />}
            onClick={() => window.print()}
            disabled={labels.length === 0}
          >
            {text.print}
          </Button>
        </Group>
        {labels.length === 0 && <Text mt="lg">{text.empty}</Text>}
      </div>
      <div className={classes.sheets}>
        {sheets.map((sheet, i) => (
          <section key={i} className={classes.sheet}>
            {sheet.map((copy) => (
              <article key={copy.id} className={classes.label}>
                <QrCode value={copy.code} className={classes.qr} />
                <div className={classes.code}>{formatCopyCode(copy.code)}</div>
                <div className={classes.branch}>{copy.branchNameLt}</div>
                <div className={classes.bookTitle}>{data.title}</div>
              </article>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}

export default LabelsPage
