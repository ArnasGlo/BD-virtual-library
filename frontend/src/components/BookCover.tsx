import { Image } from '@mantine/core'
import coverPlaceholder from '../assets/cover-placeholder.svg'
import classes from './BookCover.module.css'

type BookCoverProps = {
  coverUrl: string
  // Sets the size for the place it is used.
  className: string
}

// Open Library sometimes has no image for an ISBN; the placeholder keeps the grid even.
function BookCover({ coverUrl, className }: BookCoverProps) {
  return (
    <Image
      src={coverUrl}
      fallbackSrc={coverPlaceholder}
      alt=""
      radius="md"
      className={`${classes.cover} ${className}`}
    />
  )
}

export default BookCover
