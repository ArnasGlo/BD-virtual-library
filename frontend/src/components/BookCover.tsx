import { Image } from '@mantine/core'
import coverPlaceholder from '../assets/cover-placeholder.svg'
import classes from './BookCover.module.css'

type BookCoverProps = {
  // Null when there is no cover (a wishlist item without an ISBN): the placeholder is shown.
  coverUrl: string | null
  // Sets the size for the place it is used.
  className: string
}

// Open Library sometimes has no image for an ISBN, and a wishlist item may have none; the placeholder keeps rows even.
function BookCover({ coverUrl, className }: BookCoverProps) {
  return (
    <Image
      src={coverUrl ?? undefined}
      fallbackSrc={coverPlaceholder}
      alt=""
      radius="md"
      className={`${classes.cover} ${className}`}
    />
  )
}

export default BookCover
