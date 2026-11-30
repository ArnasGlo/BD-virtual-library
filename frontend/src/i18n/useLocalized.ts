import { useTranslation } from 'react-i18next'

// Names stored in both languages (categories, branches) as the backend sends them: nameLt/nameEn or branchNameLt/En.
export function useLocalized() {
  const { i18n } = useTranslation()
  return (lt: string, en: string) => (i18n.language === 'en' ? en : lt)
}
