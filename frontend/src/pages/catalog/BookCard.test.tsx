import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { BookListItem } from '../../api/books.ts'
import { renderWithRouter } from '../../test/renderWithRouter.tsx'
import BookCard from './BookCard.tsx'

const book: BookListItem = {
  id: 7,
  title: 'Altorių šešėly',
  author: 'Vincas Mykolaitis-Putinas',
  coverUrl: 'https://example.com/cover.jpg',
  language: 'Lt',
  categoryId: 1,
  freeCopies: 2,
}

test('shows the free copies and links to the book', () => {
  renderWithRouter(<BookCard book={book} />)

  expect(screen.getByText('Laisva: 2')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Altorių šešėly/ })).toHaveAttribute(
    'href',
    '/books/7',
  )
})

test('says when no copy is free', () => {
  renderWithRouter(<BookCard book={{ ...book, freeCopies: 0 }} />)

  expect(screen.getByText('Nėra laisvų')).toBeInTheDocument()
})
