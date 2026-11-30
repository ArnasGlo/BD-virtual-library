import { Text, UnstyledButton } from '@mantine/core'
import { Link } from 'react-router'
import classes from './Dashboard.module.css'

type KpiTileProps = {
  label: string
  value: number
  caption?: string
  // Draws the value in the warning colour, e.g. books due soon.
  highlighted?: boolean
  // The page where these items are handled; the whole tile becomes a link.
  to?: string
}

function KpiTile({ label, value, caption, highlighted, to }: KpiTileProps) {
  const content = (
    <>
      <Text className={classes.label}>{label}</Text>
      <Text
        className={
          highlighted
            ? `${classes.value} ${classes.highlighted}`
            : classes.value
        }
      >
        {value}
      </Text>
      {caption && <Text className={classes.label}>{caption}</Text>}
    </>
  )

  return to ? (
    <UnstyledButton
      component={Link}
      to={to}
      className={`${classes.tile} ${classes.link}`}
    >
      {content}
    </UnstyledButton>
  ) : (
    <div className={classes.tile}>{content}</div>
  )
}

export default KpiTile
