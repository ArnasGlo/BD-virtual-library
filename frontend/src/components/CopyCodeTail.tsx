import { Code, Text } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import classes from './CopyCodeTail.module.css'

type CopyCodeTailProps = {
  tail: string
}

// A reservation holds one specific copy, and only that copy can be borrowed. The tail is enough to find it on the
// shelf (labels print the code in groups of 4) but too little to borrow it from home by typing the code in.
function CopyCodeTail({ tail }: CopyCodeTailProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'copyCodeTail' })
  return (
    <Text size="sm" className={classes.root}>
      {t('hint')} <Code className={classes.tail}>{tail}</Code>
    </Text>
  )
}

export default CopyCodeTail
