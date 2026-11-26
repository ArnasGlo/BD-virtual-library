import { Code, Text } from '@mantine/core'
import classes from './CopyCodeTail.module.css'

type CopyCodeTailProps = {
  tail: string
}

// A reservation holds one specific copy, and only that copy can be borrowed. The tail is enough to find it on the
// shelf (labels print the code in groups of 4) but too little to borrow it from home by typing the code in.
function CopyCodeTail({ tail }: CopyCodeTailProps) {
  return (
    <Text size="sm" className={classes.root}>
      Ieškokite lipduko, kurio kodas baigiasi{' '}
      <Code className={classes.tail}>{tail}</Code>
    </Text>
  )
}

export default CopyCodeTail
