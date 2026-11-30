import { SegmentedControl } from '@mantine/core'
import { useTranslation } from 'react-i18next'

function LanguageSwitch() {
  const { t, i18n } = useTranslation()

  return (
    <SegmentedControl
      size="xs"
      aria-label={t('language.switch')}
      value={i18n.language === 'en' ? 'en' : 'lt'}
      onChange={(language) => void i18n.changeLanguage(language)}
      data={[
        { value: 'lt', label: t('language.lt') },
        { value: 'en', label: t('language.en') },
      ]}
    />
  )
}

export default LanguageSwitch
